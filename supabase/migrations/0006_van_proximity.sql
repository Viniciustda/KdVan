alter table trip_stops add column notified_near boolean not null default false;

create or replace function distance_m(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
returns double precision language sql immutable as $$
  select 2 * 6371000 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) +
    cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)))
$$;

-- Avisa o pai quando a van chega perto de casa (ida: antes de buscar; volta: antes de entregar)
create or replace function notify_van_near() returns trigger
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in
    select ts.id, s.name, s.guardian_id, s.id as student_id, t.direction
      from trips t
      join trip_stops ts on ts.trip_id = t.id
      join students s on s.id = ts.student_id
     where t.van_id = new.van_id and t.status = 'in_progress' and not ts.notified_near
       and ((t.direction = 'to_school' and ts.status = 'pending')
         or (t.direction = 'to_home' and ts.status = 'picked_up'))
       and distance_m(new.lat, new.lng, s.home_lat, s.home_lng) < 400
  loop
    update trip_stops set notified_near = true where id = r.id;
    perform send_notification(r.guardian_id, 'Van chegando',
      case when r.direction = 'to_school' then 'A van está perto: prepare ' || r.name || ' para embarcar.'
           else 'A van está perto de casa com ' || r.name || '.' end,
      jsonb_build_object('student_id', r.student_id));
  end loop;
  return new;
end $$;

create trigger van_location_near
  after insert or update of lat, lng on van_locations
  for each row execute function notify_van_near();

-- Responsável pode desvincular o filho da van
create or replace function unlink_student_from_van(p_student_id uuid)
returns void language sql security definer set search_path = public as $$
  update students set van_id = null where id = p_student_id and guardian_id = auth.uid();
$$;
