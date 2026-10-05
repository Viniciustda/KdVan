-- Vários responsáveis por aluno. students.guardian_id passa a ser o "dono" (cadastrou o aluno).
create table student_guardians (
  student_id uuid not null references students(id) on delete cascade,
  guardian_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (student_id, guardian_id)
);
alter table student_guardians enable row level security;
create policy "see own links" on student_guardians for select using (guardian_id = auth.uid());

insert into student_guardians (student_id, guardian_id) select id, guardian_id from students;

create or replace function add_owner_as_guardian() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into student_guardians (student_id, guardian_id) values (new.id, new.guardian_id) on conflict do nothing;
  return new;
end $$;
create trigger student_owner_link after insert on students for each row execute function add_owner_as_guardian();

create table student_invites (
  code text primary key default substr(md5(random()::text || clock_timestamp()::text), 1, 8),
  student_id uuid not null references students(id) on delete cascade,
  created_by uuid not null references profiles(id) on delete cascade,
  expires_at timestamptz not null default now() + interval '7 days',
  used_by uuid references profiles(id) on delete set null
);
alter table student_invites enable row level security;
-- sem policies: só via funções

-- Funções de acesso passam a considerar todos os responsáveis
create or replace function is_guardian_of_student(p_student uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from student_guardians where student_id = p_student and guardian_id = auth.uid())
$$;

create or replace function has_child_in_van(p_van uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from students s join student_guardians g on g.student_id = s.id
                 where s.van_id = p_van and g.guardian_id = auth.uid())
$$;

create or replace function can_see_live_van(p_van uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from trips t join students s on s.van_id = t.van_id
                   join student_guardians g on g.student_id = s.id
                 where t.van_id = p_van and t.status = 'in_progress' and g.guardian_id = auth.uid())
$$;

create or replace function can_see_school(p_school uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from students s left join vans v on v.id = s.van_id
      left join student_guardians g on g.student_id = s.id and g.guardian_id = auth.uid()
     where s.school_id = p_school and (g.guardian_id is not null or v.driver_id = auth.uid()))
$$;

create or replace function is_my_driver(p_profile uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from vans v join students s on s.van_id = v.id
                   join student_guardians g on g.student_id = s.id
                 where v.driver_id = p_profile and g.guardian_id = auth.uid())
$$;

create or replace function is_my_guardian(p_profile uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from student_guardians g join students s on s.id = g.student_id
                   join vans v on v.id = s.van_id
                 where g.guardian_id = p_profile and v.driver_id = auth.uid())
$$;

-- responsáveis do mesmo aluno veem o perfil um do outro
create or replace function shares_student_with(p_profile uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from student_guardians a join student_guardians b on a.student_id = b.student_id
                 where a.guardian_id = auth.uid() and b.guardian_id = p_profile)
$$;
revoke execute on function shares_student_with(uuid) from public, anon;
create policy "co-guardian sees profile" on profiles for select using (shares_student_with(id));

-- students: qualquer responsável lê; só o dono altera/remove
drop policy "guardian manages own students" on students;
create policy "guardians read students" on students for select using (is_guardian_of_student(id));
create policy "owner inserts students" on students for insert with check (guardian_id = auth.uid());
create policy "owner updates students" on students for update using (guardian_id = auth.uid());
create policy "owner deletes students" on students for delete using (guardian_id = auth.uid());

-- Convite para outro responsável
create or replace function create_guardian_invite(p_student uuid) returns text
language plpgsql security definer set search_path = public as $$
declare v_code text;
begin
  if not exists (select 1 from students where id = p_student and guardian_id = auth.uid()) then
    raise exception 'Só quem cadastrou o aluno pode convidar outro responsável';
  end if;
  insert into student_invites (student_id, created_by) values (p_student, auth.uid()) returning code into v_code;
  return v_code;
end $$;

create or replace function accept_guardian_invite(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v record;
begin
  if (select role from profiles where id = auth.uid()) <> 'guardian' then
    raise exception 'Só responsáveis podem aceitar convites';
  end if;
  select * into v from student_invites
   where code = lower(trim(p_code)) and used_by is null and expires_at > now() for update;
  if not found then raise exception 'Convite inválido ou expirado'; end if;
  insert into student_guardians (student_id, guardian_id) values (v.student_id, auth.uid()) on conflict do nothing;
  update student_invites set used_by = auth.uid() where code = v.code;
  return v.student_id;
end $$;

-- Dono remove outro responsável; qualquer um pode sair (menos o dono)
create or replace function remove_guardian(p_student uuid, p_guardian uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_owner uuid;
begin
  select guardian_id into v_owner from students where id = p_student;
  if p_guardian = v_owner then raise exception 'O responsável principal não pode ser removido'; end if;
  if auth.uid() <> v_owner and auth.uid() <> p_guardian then raise exception 'Sem acesso'; end if;
  delete from student_guardians where student_id = p_student and guardian_id = p_guardian;
end $$;

create or replace function list_guardians(p_student uuid)
returns table (guardian_id uuid, full_name text, phone text, is_owner boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_guardian_of_student(p_student) then raise exception 'Sem acesso'; end if;
  return query select g.guardian_id, p.full_name, p.phone, g.guardian_id = s.guardian_id
    from student_guardians g join profiles p on p.id = g.guardian_id join students s on s.id = g.student_id
   where g.student_id = p_student order by 4 desc, 2;
end $$;

revoke execute on function create_guardian_invite(uuid) from public, anon;
revoke execute on function accept_guardian_invite(text) from public, anon;
revoke execute on function remove_guardian(uuid, uuid) from public, anon;
revoke execute on function list_guardians(uuid) from public, anon;

-- Avisos vão para todos os responsáveis
create or replace function notify_guardian_on_stop() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_name text; v_dir trip_direction; v_title text; v_body text; r record;
begin
  select s.name into v_name from students s where s.id = new.student_id;
  select direction into v_dir from trips where id = new.trip_id;

  if tg_op = 'INSERT' then
    if new.status = 'pending' then
      for r in select guardian_id from student_guardians where student_id = new.student_id loop
        perform send_notification(r.guardian_id, 'Viagem iniciada',
          'A van iniciou a ' || case when v_dir = 'to_school' then 'ida' else 'volta' end
          || ' e ' || v_name || ' é uma das paradas.', jsonb_build_object('student_id', new.student_id));
      end loop;
    end if;
    return new;
  end if;

  if new.status is not distinct from old.status then return new; end if;

  if new.status = 'picked_up' and v_dir = 'to_school' then
    v_title := v_name || ' foi buscado(a)'; v_body := 'Está a caminho da escola.';
  elsif new.status = 'picked_up' and v_dir = 'to_home' then
    v_title := v_name || ' saiu da escola'; v_body := 'Está a caminho de casa.';
  elsif new.status = 'dropped_off' and v_dir = 'to_school' then
    v_title := v_name || ' chegou na escola'; v_body := 'Entrega confirmada pelo motorista.';
  elsif new.status = 'dropped_off' and v_dir = 'to_home' then
    v_title := v_name || ' chegou em casa'; v_body := 'Entrega confirmada pelo motorista.';
  elsif new.status = 'skipped' then
    v_title := v_name || ' não vai nesta viagem'; v_body := 'A parada foi removida da rota.';
  else
    return new;
  end if;
  for r in select guardian_id from student_guardians where student_id = new.student_id loop
    perform send_notification(r.guardian_id, v_title, v_body, jsonb_build_object('student_id', new.student_id));
  end loop;
  return new;
end $$;

create or replace function notify_van_near() returns trigger
language plpgsql security definer set search_path = public as $$
declare r record; g record;
begin
  for r in
    select ts.id, s.name, s.id as student_id, t.direction
      from trips t
      join trip_stops ts on ts.trip_id = t.id
      join students s on s.id = ts.student_id
     where t.van_id = new.van_id and t.status = 'in_progress' and not ts.notified_near
       and ((t.direction = 'to_school' and ts.status = 'pending')
         or (t.direction = 'to_home' and ts.status = 'picked_up'))
       and distance_m(new.lat, new.lng, s.home_lat, s.home_lng) < 400
  loop
    update trip_stops set notified_near = true where id = r.id;
    for g in select guardian_id from student_guardians where student_id = r.student_id loop
      perform send_notification(g.guardian_id, 'Van chegando',
        case when r.direction = 'to_school' then 'A van está perto: prepare ' || r.name || ' para embarcar.'
             else 'A van está perto de casa com ' || r.name || '.' end,
        jsonb_build_object('student_id', r.student_id));
    end loop;
  end loop;
  return new;
end $$;

create or replace function notify_trip_guardians(p_trip uuid, p_message text)
returns int language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  if not is_driver_of_trip(p_trip) then raise exception 'Sem acesso'; end if;
  if length(trim(coalesce(p_message, ''))) = 0 or length(p_message) > 200 then
    raise exception 'Mensagem inválida';
  end if;
  for r in select distinct g.guardian_id from trip_stops ts join student_guardians g on g.student_id = ts.student_id
            where ts.trip_id = p_trip and ts.status in ('pending', 'picked_up') loop
    perform send_notification(r.guardian_id, 'Aviso do motorista', trim(p_message));
    n := n + 1;
  end loop;
  return n;
end $$;

-- Aviso ao motorista: sem mudanças. Triggers continuam funcionando.
