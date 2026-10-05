-- Várias escolas por van: cada aluno tem a sua escola.

alter table schools add column address text, add column created_by uuid references profiles(id);
alter table trip_stops add column drop_position int, add column dropoff_eta timestamptz;

-- Migra a escola única de cada van para os alunos dela
do $$
declare v record; v_school uuid;
begin
  for v in select * from vans where school_name is not null and school_lat is not null loop
    insert into schools (name, address, lat, lng, created_by)
    values (v.school_name, v.school_address, v.school_lat, v.school_lng, v.driver_id)
    returning id into v_school;
    update students set school_id = v_school where van_id = v.id and school_id is null;
  end loop;
end $$;

alter table vans drop column school_name, drop column school_address,
                 drop column school_lat, drop column school_lng;

-- Visibilidade das escolas: só de quem tem aluno nela
drop policy "schools readable" on schools;
create or replace function can_see_school(p_school uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from students s left join vans v on v.id = s.van_id
     where s.school_id = p_school and (s.guardian_id = auth.uid() or v.driver_id = auth.uid()))
$$;
create policy "schools visible to related users" on schools for select using (can_see_school(id));

-- Reaproveita a escola se já existir (mesmo nome e a menos de 200 m)
create or replace function get_or_create_school(p_name text, p_address text, p_lat double precision, p_lng double precision)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Não autenticado'; end if;
  select id into v_id from schools
   where lower(trim(name)) = lower(trim(p_name)) and distance_m(lat, lng, p_lat, p_lng) < 200 limit 1;
  if v_id is null then
    insert into schools (name, address, lat, lng, created_by)
    values (trim(p_name), p_address, p_lat, p_lng, auth.uid()) returning id into v_id;
  end if;
  return v_id;
end $$;
revoke execute on function get_or_create_school(text, text, double precision, double precision) from public, anon;
revoke execute on function can_see_school(uuid) from public, anon;

-- Roster com escola
drop function if exists roster_for(uuid, date);
create function roster_for(p_van uuid, p_date date)
returns table (student_id uuid, name text, home_address text, home_lat double precision,
               home_lng double precision, to_school boolean, to_home boolean,
               guardian_name text, guardian_phone text, school_name text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_driver_of_van(p_van) then raise exception 'Sem acesso'; end if;
  return query
    select s.id, s.name, s.home_address, s.home_lat, s.home_lng,
           student_attends(s.id, p_date, 'to_school'),
           student_attends(s.id, p_date, 'to_home'),
           g.full_name, g.phone, sc.name
    from students s join profiles g on g.id = s.guardian_id
    left join schools sc on sc.id = s.school_id
    where s.van_id = p_van order by s.name;
end $$;
revoke execute on function roster_for(uuid, date) from public, anon;

-- Todas as paradas começam pendentes (busca); depois a bordo; depois entregue.
create or replace function start_trip(p_van uuid, p_date date, p_dir trip_direction)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_trip uuid;
begin
  if not is_driver_of_van(p_van) then raise exception 'Sem acesso'; end if;

  insert into trips (van_id, date, direction, status, started_at)
  values (p_van, p_date, p_dir, 'in_progress', now())
  on conflict (van_id, date, direction)
  do update set status = 'in_progress', ended_at = null,
                started_at = coalesce(trips.started_at, now())
  returning id into v_trip;

  insert into trip_stops (trip_id, student_id, position, status)
  select v_trip, s.id,
         coalesce((select max(position) from trip_stops where trip_id = v_trip), 0)
           + row_number() over (order by s.name),
         'pending'
  from students s
  where s.van_id = p_van
    and student_attends(s.id, p_date, p_dir)
    and not exists (select 1 from trip_stops ts where ts.trip_id = v_trip and ts.student_id = s.id);
  return v_trip;
end $$;
revoke execute on function start_trip(uuid, date, trip_direction) from public, anon;

create or replace function finish_trip(p_trip uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_driver_of_trip(p_trip) then raise exception 'Sem acesso'; end if;
  update trip_stops set status = 'dropped_off', completed_at = now()
   where trip_id = p_trip and status = 'picked_up';
  update trips set status = 'completed', ended_at = now() where id = p_trip;
end $$;
revoke execute on function finish_trip(uuid) from public, anon;

create or replace function sync_stops_on_override() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_trip uuid; v_van uuid;
begin
  select van_id into v_van from students where id = new.student_id;
  select id into v_trip from trips
   where van_id = v_van and date = new.date and direction = new.direction
     and status in ('scheduled', 'in_progress');
  if v_trip is null then return new; end if;

  if new.attending then
    update trip_stops set status = 'pending'
     where trip_id = v_trip and student_id = new.student_id and status = 'skipped';
    if not exists (select 1 from trip_stops where trip_id = v_trip and student_id = new.student_id) then
      insert into trip_stops (trip_id, student_id, position, status)
      values (v_trip, new.student_id,
              coalesce((select max(position) from trip_stops where trip_id = v_trip), 0) + 1, 'pending');
    end if;
  else
    update trip_stops set status = 'skipped'
     where trip_id = v_trip and student_id = new.student_id and status = 'pending';
  end if;
  return new;
end $$;

create or replace function notify_guardian_on_stop() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_name text; v_guardian uuid; v_dir trip_direction; v_title text; v_body text;
begin
  select s.name, s.guardian_id into v_name, v_guardian from students s where s.id = new.student_id;
  select direction into v_dir from trips where id = new.trip_id;

  if tg_op = 'INSERT' then
    if new.status = 'pending' then
      perform send_notification(v_guardian, 'Viagem iniciada',
        'A van iniciou a ' || case when v_dir = 'to_school' then 'ida' else 'volta' end
        || ' e ' || v_name || ' é uma das paradas.', jsonb_build_object('student_id', new.student_id));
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
  perform send_notification(v_guardian, v_title, v_body, jsonb_build_object('student_id', new.student_id));
  return new;
end $$;

-- Dados de teste antigos usavam a semântica anterior de status
delete from trip_stops; delete from trips;
