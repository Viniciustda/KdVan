-- Exclusão de conta (LGPD): remover usuário apaga seus dados em cascata
alter table students drop constraint students_guardian_id_fkey,
  add constraint students_guardian_id_fkey foreign key (guardian_id) references profiles(id) on delete cascade;
alter table students drop constraint students_van_id_fkey,
  add constraint students_van_id_fkey foreign key (van_id) references vans(id) on delete set null;
alter table vans drop constraint vans_driver_id_fkey,
  add constraint vans_driver_id_fkey foreign key (driver_id) references profiles(id) on delete cascade;
alter table trips drop constraint trips_van_id_fkey,
  add constraint trips_van_id_fkey foreign key (van_id) references vans(id) on delete cascade;
alter table trip_stops drop constraint trip_stops_student_id_fkey,
  add constraint trip_stops_student_id_fkey foreign key (student_id) references students(id) on delete cascade;
alter table schedule_overrides drop constraint schedule_overrides_created_by_fkey,
  add constraint schedule_overrides_created_by_fkey foreign key (created_by) references profiles(id) on delete cascade;
alter table schools drop constraint schools_created_by_fkey,
  add constraint schools_created_by_fkey foreign key (created_by) references profiles(id) on delete set null;

create or replace function delete_my_account() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Não autenticado'; end if;
  delete from auth.users where id = auth.uid(); -- profiles e o resto saem em cascata
end $$;
revoke execute on function delete_my_account() from public, anon;

-- Localização só existe durante a viagem: apagada ao finalizar
create or replace function finish_trip(p_trip uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_van uuid;
begin
  if not is_driver_of_trip(p_trip) then raise exception 'Sem acesso'; end if;
  update trip_stops set status = 'dropped_off', completed_at = now()
   where trip_id = p_trip and status = 'picked_up';
  update trips set status = 'completed', ended_at = now() where id = p_trip returning van_id into v_van;
  if not exists (select 1 from trips where van_id = v_van and status = 'in_progress') then
    delete from van_locations where van_id = v_van;
  end if;
end $$;
revoke execute on function finish_trip(uuid) from public, anon;

-- Motorista avisa os responsáveis da viagem (ex.: atraso)
create or replace function notify_trip_guardians(p_trip uuid, p_message text)
returns int language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  if not is_driver_of_trip(p_trip) then raise exception 'Sem acesso'; end if;
  if length(trim(coalesce(p_message, ''))) = 0 or length(p_message) > 200 then
    raise exception 'Mensagem inválida';
  end if;
  for r in select distinct s.guardian_id from trip_stops ts join students s on s.id = ts.student_id
            where ts.trip_id = p_trip and ts.status in ('pending', 'picked_up') loop
    perform send_notification(r.guardian_id, 'Aviso do motorista', trim(p_message));
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function notify_trip_guardians(uuid, text) from public, anon;
