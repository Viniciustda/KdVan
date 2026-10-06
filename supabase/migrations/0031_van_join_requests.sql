-- Novo fluxo de vínculo: o responsável cadastra o filho e entra na van por
--   (a) código de convite de 8 caracteres (entra direto), ou
--   (b) ID do motorista de 6 caracteres (envia um PEDIDO que o motorista aceita ou recusa).

-- ============ 1. ID público do motorista (estável, curto, fácil de ditar) ============
alter table vans add column public_id text;
do $$
declare r record; v text;
begin
  for r in select id from vans where public_id is null loop
    loop
      v := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
      exit when not exists (select 1 from vans where public_id = v);
    end loop;
    update vans set public_id = v where id = r.id;
  end loop;
end $$;
alter table vans alter column public_id set not null;
alter table vans add constraint vans_public_id_key unique (public_id);

create or replace function private.new_van_public_id() returns trigger
language plpgsql set search_path = public as $$
declare v text;
begin
  if new.public_id is null or new.public_id = '' then
    loop
      v := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
      exit when not exists (select 1 from vans where public_id = v);
    end loop;
    new.public_id := v;
  end if;
  return new;
end $$;
revoke execute on function private.new_van_public_id() from public, anon, authenticated;
alter table vans alter column public_id drop not null; -- o gatilho preenche antes da verificação
create trigger vans_public_id before insert on vans for each row execute function private.new_van_public_id();
alter table vans alter column public_id set not null;

-- ============ 2. Pedidos para entrar na van ============
create type join_status as enum ('pending', 'approved', 'rejected', 'cancelled');

create table van_join_requests (
  id uuid primary key default gen_random_uuid(),
  van_id uuid not null references vans(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  requested_by uuid not null references profiles(id) on delete cascade,
  status join_status not null default 'pending',
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create unique index van_join_requests_one_pending on van_join_requests (student_id, van_id) where status = 'pending';
create index van_join_requests_van on van_join_requests (van_id, status);
create index van_join_requests_student on van_join_requests (student_id, created_at desc);
alter table van_join_requests enable row level security;

create policy "guardian reads own join requests" on van_join_requests for select to authenticated
  using (private.is_guardian_of_student(student_id));
create policy "driver reads van join requests" on van_join_requests for select to authenticated
  using (private.is_driver_of_van(van_id));
-- escrita só pelas funções abaixo

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'van_join_requests') then
    alter publication supabase_realtime add table public.van_join_requests;
  end if;
end $$;

-- avisos de pedido nunca ficam presos pelo horário de silêncio
create or replace function private.should_push(p_user uuid, p_kind text, p_at timestamptz default now())
returns boolean language plpgsql stable security definer set search_path = public, private as $$
declare pr notification_prefs; t time;
begin
  if p_kind in ('alert', 'notice', 'closure', 'join_request', 'join_answer') then return true; end if;
  select * into pr from notification_prefs where user_id = p_user;
  if not found then return true; end if;
  if (p_kind = 'trip_start' and pr.mute_trip_start) or (p_kind = 'near' and pr.mute_near)
     or (p_kind = 'status' and pr.mute_status) or (p_kind = 'presence' and pr.mute_presence) then
    return false;
  end if;
  if pr.quiet_from is not null and pr.quiet_to is not null then
    t := (p_at at time zone 'America/Sao_Paulo')::time;
    if pr.quiet_from <= pr.quiet_to then
      if t >= pr.quiet_from and t <= pr.quiet_to then return false; end if;
    elsif t >= pr.quiet_from or t <= pr.quiet_to then
      return false;
    end if;
  end if;
  return true;
end $$;

-- ============ 3. Funções ============
-- Responsável envia o pedido usando o ID do motorista. ID inexistente devolve NULL (conta como tentativa errada).
create or replace function request_van_join(p_student uuid, p_driver_id text) returns uuid
language plpgsql security definer set search_path = public, private, extensions as $$
declare v record; v_req uuid; v_student text;
begin
  if (select role from profiles where id = auth.uid()) <> 'guardian' then
    raise exception 'Só responsáveis podem pedir para entrar em uma van';
  end if;
  perform private.check_code_rate();
  select id, driver_id, name into v from vans where public_id = upper(trim(p_driver_id));
  if not found then
    insert into code_attempts (user_id) values (auth.uid());
    return null;
  end if;
  select name into v_student from students where id = p_student and guardian_id = auth.uid();
  if not found then raise exception 'Aluno não encontrado'; end if;
  if exists (select 1 from students where id = p_student and van_id = v.id) then
    raise exception 'Seu filho já está nesta van';
  end if;
  select id into v_req from van_join_requests where student_id = p_student and van_id = v.id and status = 'pending';
  if found then return v_req; end if;
  if (select count(*) from van_join_requests where student_id = p_student and van_id = v.id and created_at > now() - interval '24 hours') >= 3 then
    raise exception 'Você já enviou pedidos demais para esta van hoje. Tente amanhã ou use o código de convite.';
  end if;
  insert into van_join_requests (van_id, student_id, requested_by) values (v.id, p_student, auth.uid()) returning id into v_req;
  perform private.send_notification(v.driver_id, 'Pedido para entrar na van',
    v_student || ' quer entrar na ' || v.name || '. Abra o app para aceitar ou recusar.',
    jsonb_build_object('request_id', v_req), 'join_request');
  return v_req;
end $$;

-- Motorista aceita ou recusa
create or replace function answer_join_request(p_request uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = public, private, extensions as $$
declare r record; g record;
begin
  select q.id, q.van_id, q.student_id, v.driver_id, v.name as van_name, s.name as student_name
    into r from van_join_requests q join vans v on v.id = q.van_id join students s on s.id = q.student_id
   where q.id = p_request and q.status = 'pending' for update of q;
  if not found then raise exception 'Pedido não encontrado ou já respondido'; end if;
  if r.driver_id <> auth.uid() then raise exception 'Sem acesso'; end if;
  update van_join_requests set status = case when p_approve then 'approved'::join_status else 'rejected'::join_status end, decided_at = now()
   where id = p_request;
  if p_approve then
    update students set van_id = r.van_id where id = r.student_id;
    update van_join_requests set status = 'cancelled', decided_at = now() where student_id = r.student_id and status = 'pending';
  end if;
  for g in select guardian_id from student_guardians where student_id = r.student_id loop
    perform private.send_notification(g.guardian_id,
      case when p_approve then r.student_name || ' entrou na van' else 'Pedido recusado' end,
      case when p_approve then 'O motorista da ' || r.van_name || ' aceitou o pedido.' else 'O motorista da ' || r.van_name || ' não aceitou o pedido de ' || r.student_name || '.' end,
      jsonb_build_object('student_id', r.student_id), 'join_answer');
  end loop;
end $$;

-- Responsável desiste do pedido
create or replace function cancel_join_request(p_request uuid) returns void
language plpgsql security definer set search_path = public, private as $$
begin
  update van_join_requests set status = 'cancelled', decided_at = now()
   where id = p_request and status = 'pending' and requested_by = auth.uid();
  if not found then raise exception 'Pedido não encontrado'; end if;
end $$;

-- Pedidos pendentes da van, com o que o motorista precisa para decidir
create or replace function join_requests_for(p_van uuid)
returns table (request_id uuid, student_id uuid, student_name text, home_address text, school_name text,
               guardian_name text, guardian_phone text, created_at timestamptz)
language plpgsql stable security definer set search_path = public, private, extensions as $$
begin
  if not is_driver_of_van(p_van) then raise exception 'Sem acesso'; end if;
  return query
    select q.id, s.id, s.name, s.home_address, sc.name, g.full_name, g.phone, q.created_at
      from van_join_requests q
      join students s on s.id = q.student_id
      join profiles g on g.id = q.requested_by
      left join schools sc on sc.id = s.school_id
     where q.van_id = p_van and q.status = 'pending'
     order by q.created_at;
end $$;

-- Pedidos de um filho (nome da van e do motorista, sem expor mais nada)
create or replace function my_join_requests(p_student uuid)
returns table (request_id uuid, status join_status, van_name text, created_at timestamptz, decided_at timestamptz)
language plpgsql stable security definer set search_path = public, private, extensions as $$
begin
  if not private.is_guardian_of_student(p_student) then raise exception 'Sem acesso'; end if;
  return query
    select q.id, q.status, v.name, q.created_at, q.decided_at
      from van_join_requests q join vans v on v.id = q.van_id
     where q.student_id = p_student and q.created_at > now() - interval '7 days'
     order by q.created_at desc limit 5;
end $$;

do $$
declare f text;
begin
  foreach f in array array[
    'request_van_join(uuid, text)', 'answer_join_request(uuid, boolean)', 'cancel_join_request(uuid)',
    'join_requests_for(uuid)', 'my_join_requests(uuid)'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
