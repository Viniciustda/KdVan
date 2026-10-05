drop function if exists roster_for(uuid, date);
create function roster_for(p_van uuid, p_date date)
returns table (student_id uuid, name text, home_address text, home_lat double precision,
               home_lng double precision, to_school boolean, to_home boolean,
               guardian_name text, guardian_phone text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_driver_of_van(p_van) then raise exception 'Sem acesso'; end if;
  return query
    select s.id, s.name, s.home_address, s.home_lat, s.home_lng,
           student_attends(s.id, p_date, 'to_school'),
           student_attends(s.id, p_date, 'to_home'),
           g.full_name, g.phone
    from students s join profiles g on g.id = s.guardian_id
    where s.van_id = p_van order by s.name;
end $$;

-- Motorista remove um aluno da van
create or replace function remove_student_from_my_van(p_student_id uuid)
returns void language sql security definer set search_path = public as $$
  update students set van_id = null
   where id = p_student_id and van_id in (select id from vans where driver_id = auth.uid());
$$;
