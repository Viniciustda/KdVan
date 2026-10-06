-- ============ 1. Horários reais de embarque e entrega ============
alter table trip_stops add column picked_at timestamptz, add column dropped_at timestamptz;
update trip_stops set picked_at = completed_at where status = 'picked_up';
update trip_stops set dropped_at = completed_at, picked_at = coalesce(picked_at, completed_at) where status = 'dropped_off';

create or replace function private.stamp_stop_times() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.status = 'picked_up' and old.status is distinct from 'picked_up' then
    new.picked_at := coalesce(new.completed_at, now());
  elsif new.status = 'dropped_off' and old.status is distinct from 'dropped_off' then
    new.dropped_at := coalesce(new.completed_at, now());
    new.picked_at := coalesce(new.picked_at, new.dropped_at);
  end if;
  return new;
end $$;
revoke execute on function private.stamp_stop_times() from public, anon, authenticated;
create trigger trip_stop_stamp before update of status on trip_stops
  for each row execute function private.stamp_stop_times();

-- ============ 2. Preferências de aviso ============
create table notification_prefs (
  user_id uuid primary key references profiles(id) on delete cascade,
  mute_trip_start boolean not null default false,
  mute_near boolean not null default false,
  mute_status boolean not null default false,
  mute_presence boolean not null default false,
  quiet_from time,
  quiet_to time,
  updated_at timestamptz not null default now(),
  constraint prefs_quiet_both check ((quiet_from is null) = (quiet_to is null))
);
alter table notification_prefs enable row level security;
create policy "own prefs read" on notification_prefs for select to authenticated using (user_id = (select auth.uid()));
create policy "own prefs insert" on notification_prefs for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own prefs update" on notification_prefs for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Avisos importantes (alertas, avisos do motorista, dia sem transporte) nunca são silenciados.
create or replace function private.should_push(p_user uuid, p_kind text, p_at timestamptz default now())
returns boolean language plpgsql stable security definer set search_path = public, private as $$
declare pr notification_prefs; t time;
begin
  if p_kind in ('alert', 'notice', 'closure') then return true; end if;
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
revoke execute on function private.should_push(uuid, text, timestamptz) from public, anon;
grant execute on function private.should_push(uuid, text, timestamptz) to authenticated;

drop function private.send_notification(uuid, text, text, jsonb);
create function private.send_notification(p_user uuid, p_title text, p_body text, p_data jsonb default null, p_kind text default 'info')
returns void language plpgsql security definer set search_path = public, private, extensions as $$
declare v_tokens jsonb;
begin
  -- o aviso sempre fica na lista do app; o push respeita as preferências
  insert into notifications (user_id, title, body, data)
  values (p_user, p_title, p_body, coalesce(p_data, '{}'::jsonb) || jsonb_build_object('kind', p_kind));
  if not private.should_push(p_user, p_kind) then return; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
           'to', token, 'title', p_title, 'body', p_body, 'sound', 'default', 'data', coalesce(p_data, '{}'::jsonb))), '[]'::jsonb)
    into v_tokens from push_tokens where user_id = p_user;
  if jsonb_array_length(v_tokens) > 0 then
    perform net.http_post(url := 'https://exp.host/--/api/v2/push/send', body := v_tokens, headers := '{"Content-Type":"application/json"}'::jsonb);
  end if;
exception when others then
  null; -- falha no push nunca pode quebrar a operação principal
end $$;
revoke execute on function private.send_notification(uuid, text, text, jsonb, text) from public, anon, authenticated;

-- Quem chama passa o tipo do aviso
create or replace function private.notify_guardian_on_stop() returns trigger
language plpgsql security definer set search_path = public, private as $$
declare v_name text; v_dir trip_direction; v_title text; v_body text; r record;
begin
  select s.name into v_name from students s where s.id = new.student_id;
  select direction into v_dir from trips where id = new.trip_id;
  if tg_op = 'INSERT' then
    if new.status = 'pending' then
      for r in select guardian_id from student_guardians where student_id = new.student_id loop
        perform private.send_notification(r.guardian_id, 'Viagem iniciada',
          'A van iniciou a ' || case when v_dir = 'to_school' then 'ida' else 'volta' end || ' e ' || v_name || ' é uma das paradas.',
          jsonb_build_object('student_id', new.student_id), 'trip_start');
      end loop;
    end if;
    return new;
  end if;
  if new.status is not distinct from old.status then return new; end if;
  if new.status = 'picked_up' and v_dir = 'to_school' then v_title := v_name || ' foi buscado(a)'; v_body := 'Está a caminho da escola.';
  elsif new.status = 'picked_up' and v_dir = 'to_home' then v_title := v_name || ' saiu da escola'; v_body := 'Está a caminho de casa.';
  elsif new.status = 'dropped_off' and v_dir = 'to_school' then v_title := v_name || ' chegou na escola'; v_body := 'Entrega confirmada pelo motorista.';
  elsif new.status = 'dropped_off' and v_dir = 'to_home' then v_title := v_name || ' chegou em casa'; v_body := 'Entrega confirmada pelo motorista.';
  elsif new.status = 'skipped' then v_title := v_name || ' não vai nesta viagem'; v_body := 'A parada foi removida da rota.';
  else return new; end if;
  for r in select guardian_id from student_guardians where student_id = new.student_id loop
    perform private.send_notification(r.guardian_id, v_title, v_body, jsonb_build_object('student_id', new.student_id), 'status');
  end loop;
  return new;
end $$;
revoke execute on function private.notify_guardian_on_stop() from public, anon, authenticated;

create or replace function private.notify_van_near() returns trigger
language plpgsql security definer set search_path = public, private as $$
declare r record; g record;
begin
  for r in
    select ts.id, s.name, s.id as student_id, t.direction
      from trips t join trip_stops ts on ts.trip_id = t.id join students s on s.id = ts.student_id
     where t.van_id = new.van_id and t.status = 'in_progress' and not ts.notified_near
       and ((t.direction = 'to_school' and ts.status = 'pending') or (t.direction = 'to_home' and ts.status = 'picked_up'))
       and private.distance_m(new.lat, new.lng, s.home_lat, s.home_lng) < 400
  loop
    update trip_stops set notified_near = true where id = r.id;
    for g in select guardian_id from student_guardians where student_id = r.student_id loop
      perform private.send_notification(g.guardian_id, 'Van chegando',
        case when r.direction = 'to_school' then 'A van está perto: prepare ' || r.name || ' para embarcar.'
             else 'A van está perto de casa com ' || r.name || '.' end,
        jsonb_build_object('student_id', r.student_id), 'near');
    end loop;
  end loop;
  return new;
end $$;
revoke execute on function private.notify_van_near() from public, anon, authenticated;

create or replace function private.notify_driver_on_override() returns trigger
language plpgsql security definer set search_path = public, private, extensions as $$
declare v_name text; v_driver uuid; v_when text; v_title text; v_body text;
begin
  select s.name, v.driver_id into v_name, v_driver from students s join vans v on v.id = s.van_id where s.id = new.student_id;
  if v_driver is null then return new; end if;
  v_when := case when new.date = private.local_today() then 'hoje' else to_char(new.date, 'DD/MM') end;
  v_body := case when new.direction = 'to_school' then 'Ida' else 'Volta' end || ' · aviso do responsável.';
  if new.attending and new.alt_lat is not null then v_title := v_name || ': local diferente ' || v_when; v_body := v_body || ' Local: ' || new.alt_label;
  elsif new.attending then v_title := v_name || ' vai ' || v_when;
  else v_title := v_name || ' não vai ' || v_when; end if;
  perform private.send_notification(v_driver, v_title, v_body, jsonb_build_object('student_id', new.student_id), 'presence');
  return new;
end $$;
revoke execute on function private.notify_driver_on_override() from public, anon, authenticated;

create or replace function private.close_trip(p_trip uuid) returns void
language plpgsql security definer set search_path = public, private, extensions as $$
declare v_van uuid; r record; g record;
begin
  update trips set status = 'completed', ended_at = now() where id = p_trip and status <> 'completed' returning van_id into v_van;
  if v_van is null then return; end if;
  for r in select ts.student_id, ts.status, s.name from trip_stops ts join students s on s.id = ts.student_id
            where ts.trip_id = p_trip and ts.status in ('pending', 'picked_up') loop
    for g in select guardian_id from student_guardians where student_id = r.student_id loop
      perform private.send_notification(g.guardian_id, 'Atenção: viagem encerrada sem confirmação',
        case when r.status = 'picked_up'
             then 'A viagem foi encerrada, mas a entrega de ' || r.name || ' não foi confirmada. Entre em contato com o motorista.'
             else 'A viagem foi encerrada sem confirmar o embarque de ' || r.name || '. Entre em contato com o motorista.' end,
        jsonb_build_object('student_id', r.student_id, 'alert', true), 'alert');
    end loop;
  end loop;
  if not exists (select 1 from trips where van_id = v_van and status = 'in_progress') then delete from van_locations where van_id = v_van; end if;
end $$;
revoke execute on function private.close_trip(uuid) from public, anon, authenticated;

create or replace function notify_trip_guardians(p_trip uuid, p_message text)
returns int language plpgsql security definer set search_path = public, private, extensions as $$
declare r record; n int := 0;
begin
  if not is_driver_of_trip(p_trip) then raise exception 'Sem acesso'; end if;
  if length(trim(coalesce(p_message, ''))) = 0 or length(p_message) > 200 then raise exception 'Mensagem inválida'; end if;
  if (select count(*) from trip_notices where trip_id = p_trip) >= 6 then raise exception 'Limite de avisos desta viagem atingido'; end if;
  insert into trip_notices (trip_id) values (p_trip);
  for r in select distinct g.guardian_id from trip_stops ts join student_guardians g on g.student_id = ts.student_id
            where ts.trip_id = p_trip and ts.status in ('pending', 'picked_up') loop
    perform private.send_notification(r.guardian_id, 'Aviso do motorista', trim(p_message), null, 'notice');
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function notify_trip_guardians(uuid, text) from public, anon;
grant execute on function notify_trip_guardians(uuid, text) to authenticated;

create or replace function set_van_closure(p_van uuid, p_date date, p_closed boolean, p_reason text default null)
returns int language plpgsql security definer set search_path = public, private, extensions as $$
declare r record; n int := 0; v_msg text; v_reason text; v_prev record;
begin
  if not is_driver_of_van(p_van) then raise exception 'Sem acesso'; end if;
  if p_date < private.local_today() then raise exception 'Data no passado'; end if;
  if not p_closed then delete from van_closures where van_id = p_van and date = p_date; return 0; end if;
  v_reason := nullif(trim(coalesce(p_reason, '')), '');
  select * into v_prev from van_closures where van_id = p_van and date = p_date;
  if found and v_prev.reason is not distinct from v_reason then return 0; end if;
  insert into van_closures (van_id, date, reason) values (p_van, p_date, v_reason)
  on conflict (van_id, date) do update set reason = excluded.reason;
  delete from trips where van_id = p_van and date = p_date and status in ('scheduled');
  v_msg := 'Não haverá transporte em ' || to_char(p_date, 'DD/MM') || coalesce(': ' || v_reason, '.');
  for r in select distinct g.guardian_id from students s join student_guardians g on g.student_id = s.id where s.van_id = p_van loop
    perform private.send_notification(r.guardian_id, 'Sem transporte', v_msg, null, 'closure');
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function set_van_closure(uuid, date, boolean, text) from public, anon;
grant execute on function set_van_closure(uuid, date, boolean, text) to authenticated;

-- ============ 3. Código da van regenerável ============
create or replace function regenerate_van_code(p_van uuid) returns text
language plpgsql security definer set search_path = public, private as $$
declare v_code text;
begin
  if not is_driver_of_van(p_van) then raise exception 'Sem acesso'; end if;
  update vans set invite_code = substr(md5(random()::text || clock_timestamp()::text), 1, 8)
   where id = p_van returning invite_code into v_code;
  return v_code;
end $$;
revoke execute on function regenerate_van_code(uuid) from public, anon;
grant execute on function regenerate_van_code(uuid) to authenticated;

-- ============ 4. "Faltam N paradas antes da sua" ============
create or replace function stops_before_me(p_trip uuid, p_student uuid) returns int
language plpgsql stable security definer set search_path = public, private as $$
declare mine int;
begin
  if not is_guardian_of_student(p_student) then raise exception 'Sem acesso'; end if;
  select position into mine from trip_stops where trip_id = p_trip and student_id = p_student and status = 'pending';
  if mine is null then return null; end if;
  return (select count(distinct position) from trip_stops where trip_id = p_trip and status = 'pending' and position < mine);
end $$;
revoke execute on function stops_before_me(uuid, uuid) from public, anon;
grant execute on function stops_before_me(uuid, uuid) to authenticated;
