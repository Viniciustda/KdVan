-- Corrige "infinite recursion detected in policy": vans <-> students se consultavam.
-- As checagens cruzadas passam a usar funções security definer (ignoram RLS).

create or replace function is_driver_of_van(p_van uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from vans where id = p_van and driver_id = auth.uid())
$$;

create or replace function has_child_in_van(p_van uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from students where van_id = p_van and guardian_id = auth.uid())
$$;

create or replace function is_guardian_of_student(p_student uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from students where id = p_student and guardian_id = auth.uid())
$$;

create or replace function is_driver_of_student(p_student uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from students s join vans v on v.id = s.van_id
                 where s.id = p_student and v.driver_id = auth.uid())
$$;

create or replace function is_driver_of_trip(p_trip uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from trips t join vans v on v.id = t.van_id
                 where t.id = p_trip and v.driver_id = auth.uid())
$$;

create or replace function is_my_driver(p_profile uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from vans v join students s on s.van_id = v.id
                 where v.driver_id = p_profile and s.guardian_id = auth.uid())
$$;

create or replace function is_my_guardian(p_profile uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from students s join vans v on v.id = s.van_id
                 where s.guardian_id = p_profile and v.driver_id = auth.uid())
$$;

create or replace function can_see_live_van(p_van uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from trips t join students s on s.van_id = t.van_id
                 where t.van_id = p_van and t.status = 'in_progress' and s.guardian_id = auth.uid())
$$;

drop policy "guardian sees child van" on vans;
create policy "guardian sees child van" on vans for select using (has_child_in_van(id));

drop policy "driver sees van students" on students;
create policy "driver sees van students" on students for select using (is_driver_of_van(van_id));

drop policy "guardian manages schedules" on schedules;
create policy "guardian manages schedules" on schedules for all using (is_guardian_of_student(student_id));
drop policy "driver reads schedules" on schedules;
create policy "driver reads schedules" on schedules for select using (is_driver_of_student(student_id));

drop policy "guardian manages overrides" on schedule_overrides;
create policy "guardian manages overrides" on schedule_overrides for all using (is_guardian_of_student(student_id));
drop policy "driver reads overrides" on schedule_overrides;
create policy "driver reads overrides" on schedule_overrides for select using (is_driver_of_student(student_id));

drop policy "driver manages trips" on trips;
create policy "driver manages trips" on trips for all using (is_driver_of_van(van_id));
drop policy "guardian sees trips" on trips;
create policy "guardian sees trips" on trips for select using (has_child_in_van(van_id));

drop policy "driver manages stops" on trip_stops;
create policy "driver manages stops" on trip_stops for all using (is_driver_of_trip(trip_id));
drop policy "guardian sees own child stops" on trip_stops;
create policy "guardian sees own child stops" on trip_stops for select using (is_guardian_of_student(student_id));

drop policy "driver writes location" on van_locations;
create policy "driver writes location" on van_locations for all using (is_driver_of_van(van_id));
drop policy "guardian sees live van" on van_locations;
create policy "guardian sees live van" on van_locations for select using (can_see_live_van(van_id));

drop policy "guardian sees driver profile" on profiles;
create policy "guardian sees driver profile" on profiles for select using (is_my_driver(id));
drop policy "driver sees guardian profile" on profiles;
create policy "driver sees guardian profile" on profiles for select using (is_my_guardian(id));
