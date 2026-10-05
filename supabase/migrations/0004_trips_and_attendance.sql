-- A van atende uma escola (MVP)
alter table vans
  add column school_name text,
  add column school_address text,
  add column school_lat double precision,
  add column school_lng double precision;

-- Exceções sempre por sentido (ida/volta)
delete from schedule_overrides where direction is null;
alter table schedule_overrides alter column direction set not null;

-- O aluno vai neste dia/sentido? Exceção do dia vence a rotina semanal.
create or replace function student_attends(p_student uuid, p_date date, p_dir trip_direction)
returns boolean language plpgsql stable security definer set search_path = public as $$
begin
  if not (is_guardian_of_student(p_student) or is_driver_of_student(p_student)) then
    return false;
  end if;
  return coalesce(
    (select attending from schedule_overrides
      where student_id = p_student and date = p_date and direction = p_dir),
    (select case when p_dir = 'to_school' then to_school else to_home end
       from schedules where student_id = p_student and weekday = extract(dow from p_date)::int),
    false);
end $$;

-- Lista da van para o motorista em um dia
create or replace function roster_for(p_van uuid, p_date date)
returns table (student_id uuid, name text, home_address text, home_lat double precision,
               home_lng double precision, to_school boolean, to_home boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_driver_of_van(p_van) then raise exception 'Sem acesso'; end if;
  return query
    select s.id, s.name, s.home_address, s.home_lat, s.home_lng,
           student_attends(s.id, p_date, 'to_school'),
           student_attends(s.id, p_date, 'to_home')
    from students s where s.van_id = p_van order by s.name;
end $$;

-- Motorista inicia (ou retoma) a viagem; cria paradas só para quem vai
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
         case when p_dir = 'to_home' then 'picked_up'::stop_status else 'pending'::stop_status end
  from students s
  where s.van_id = p_van
    and student_attends(s.id, p_date, p_dir)
    and not exists (select 1 from trip_stops ts where ts.trip_id = v_trip and ts.student_id = s.id);

  update van_locations set updated_at = now() where van_id = p_van;
  return v_trip;
end $$;

-- Finaliza: na ida, quem estava a bordo é entregue na escola
create or replace function finish_trip(p_trip uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_dir trip_direction;
begin
  if not is_driver_of_trip(p_trip) then raise exception 'Sem acesso'; end if;
  select direction into v_dir from trips where id = p_trip;
  if v_dir = 'to_school' then
    update trip_stops set status = 'dropped_off', completed_at = now()
     where trip_id = p_trip and status = 'picked_up';
  end if;
  update trips set status = 'completed', ended_at = now() where id = p_trip;
end $$;

-- Pai muda a presença com a viagem em andamento: a parada some (ou volta) em tempo real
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
    update trip_stops set status = case when new.direction = 'to_home' then 'picked_up' else 'pending' end::stop_status
     where trip_id = v_trip and student_id = new.student_id and status = 'skipped';
    if not exists (select 1 from trip_stops where trip_id = v_trip and student_id = new.student_id) then
      insert into trip_stops (trip_id, student_id, position, status)
      values (v_trip, new.student_id,
              coalesce((select max(position) from trip_stops where trip_id = v_trip), 0) + 1,
              case when new.direction = 'to_home' then 'picked_up'::stop_status else 'pending'::stop_status end);
    end if;
  else
    update trip_stops set status = 'skipped'
     where trip_id = v_trip and student_id = new.student_id
       and status in ('pending', 'picked_up') and not (new.direction = 'to_school' and status = 'picked_up');
  end if;
  return new;
end $$;

create trigger schedule_override_sync
  after insert or update on schedule_overrides
  for each row execute function sync_stops_on_override();

-- Pai também precisa ver a posição final da van para o ETA e a escola da van
-- (já coberto por has_child_in_van em vans). Realtime já publicado em 0001.
