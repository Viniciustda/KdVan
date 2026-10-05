-- Local alternativo por dia: "hoje busque/entregue na casa da vovó" (substitui a casa naquele dia)
alter table schedule_overrides
  add column alt_label text, add column alt_lat double precision, add column alt_lng double precision,
  add constraint overrides_alt_all_or_none check (
    (alt_lat is null and alt_lng is null and alt_label is null)
    or (alt_lat is not null and alt_lng is not null and alt_label is not null
        and alt_lat between -90 and 90 and alt_lng between -180 and 180 and char_length(alt_label) <= 300));
alter table trip_stops
  add column alt_label text, add column alt_lat double precision, add column alt_lng double precision;

create or replace function start_trip(p_van uuid, p_date date, p_dir trip_direction)
returns uuid language plpgsql security definer set search_path = public, private, extensions as $$
declare v_trip uuid;
begin
  if not is_driver_of_van(p_van) then raise exception 'Sem acesso'; end if;
  if exists (select 1 from van_closures where van_id = p_van and date = p_date) then
    raise exception 'Este dia está marcado como sem transporte';
  end if;

  insert into trips (van_id, date, direction, status, started_at)
  values (p_van, p_date, p_dir, 'in_progress', now())
  on conflict (van_id, date, direction)
  do update set status = 'in_progress', ended_at = null,
                started_at = coalesce(trips.started_at, now())
  returning id into v_trip;

  insert into trip_stops (trip_id, student_id, position, status, alt_label, alt_lat, alt_lng)
  select v_trip, s.id,
         coalesce((select max(position) from trip_stops where trip_id = v_trip), 0)
           + row_number() over (order by s.name),
         'pending', o.alt_label, o.alt_lat, o.alt_lng
  from students s
  left join schedule_overrides o on o.student_id = s.id and o.date = p_date and o.direction = p_dir
  where s.van_id = p_van
    and student_attends(s.id, p_date, p_dir)
    and not exists (select 1 from trip_stops ts where ts.trip_id = v_trip and ts.student_id = s.id);
  return v_trip;
end $$;
revoke execute on function start_trip(uuid, date, trip_direction) from public, anon;
grant execute on function start_trip(uuid, date, trip_direction) to authenticated;

create or replace function private.sync_stops_on_override() returns trigger
language plpgsql security definer set search_path = public, private as $$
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
    -- local alternativo (ou volta ao endereço de casa) vale só para quem ainda não foi atendido
    update trip_stops set alt_label = new.alt_label, alt_lat = new.alt_lat, alt_lng = new.alt_lng
     where trip_id = v_trip and student_id = new.student_id and status in ('pending', 'picked_up');
  else
    update trip_stops set status = 'skipped'
     where trip_id = v_trip and student_id = new.student_id and status = 'pending';
  end if;
  return new;
end $$;
revoke execute on function private.sync_stops_on_override() from public, anon, authenticated;

drop trigger schedule_override_sync on schedule_overrides;
create trigger schedule_override_sync
  after insert or update on schedule_overrides
  for each row execute function private.sync_stops_on_override();

create or replace function private.notify_driver_on_override() returns trigger
language plpgsql security definer set search_path = public, private, extensions as $$
declare v_name text; v_driver uuid; v_when text; v_title text; v_body text;
begin
  select s.name, v.driver_id into v_name, v_driver
    from students s join vans v on v.id = s.van_id where s.id = new.student_id;
  if v_driver is null then return new; end if;
  v_when := case when new.date = private.local_today() then 'hoje' else to_char(new.date, 'DD/MM') end;
  v_body := case when new.direction = 'to_school' then 'Ida' else 'Volta' end || ' · aviso do responsável.';
  if new.attending and new.alt_lat is not null then
    v_title := v_name || ': local diferente ' || v_when;
    v_body := v_body || ' Local: ' || new.alt_label;
  elsif new.attending then
    v_title := v_name || ' vai ' || v_when;
  else
    v_title := v_name || ' não vai ' || v_when;
  end if;
  perform private.send_notification(v_driver, v_title, v_body, jsonb_build_object('student_id', new.student_id));
  return new;
end $$;
revoke execute on function private.notify_driver_on_override() from public, anon, authenticated;

drop trigger override_notify_driver on schedule_overrides;
create trigger override_notify_driver
  after insert or update of attending, alt_lat, alt_lng on schedule_overrides
  for each row execute function private.notify_driver_on_override();
