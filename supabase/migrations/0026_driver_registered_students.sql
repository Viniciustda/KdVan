-- Aluno cadastrado pelo motorista (responsável ainda sem o app). O responsável resgata depois por um código.
alter table students alter column guardian_id drop not null;
alter table students
  add column pre_registered_by uuid references profiles(id) on delete cascade,
  add column claim_code text unique,
  add column contact_name text check (contact_name is null or char_length(contact_name) <= 100),
  add column contact_phone text check (contact_phone is null or char_length(contact_phone) <= 30),
  add constraint students_unclaimed_has_code check (guardian_id is not null or (claim_code is not null and pre_registered_by is not null));

create or replace function private.add_owner_as_guardian() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.guardian_id is not null then
    insert into student_guardians (student_id, guardian_id) values (new.id, new.guardian_id) on conflict do nothing;
  end if;
  return new;
end $$;
revoke execute on function private.add_owner_as_guardian() from public, anon, authenticated;

-- O motorista edita e remove apenas alunos que ele cadastrou e ainda não foram resgatados
create policy "driver updates unclaimed" on students for update to authenticated
  using (guardian_id is null and private.is_driver_of_van(van_id))
  with check (guardian_id is null and private.is_driver_of_van(van_id));
create policy "driver deletes unclaimed" on students for delete to authenticated
  using (guardian_id is null and private.is_driver_of_van(van_id));

create or replace function driver_add_student(
  p_van uuid, p_name text, p_address text, p_lat double precision, p_lng double precision,
  p_school uuid, p_school_start time, p_school_end time,
  p_contact_name text, p_contact_phone text, p_weekdays int[]
) returns text language plpgsql security definer set search_path = public, private, extensions as $$
declare v_id uuid; v_code text; d int;
begin
  if not is_driver_of_van(p_van) then raise exception 'Sem acesso'; end if;
  if (select count(*) from students where van_id = p_van and guardian_id is null) >= 100 then
    raise exception 'Limite de alunos pendentes atingido';
  end if;
  insert into students (van_id, school_id, name, home_address, home_lat, home_lng, school_start, school_end,
                        pre_registered_by, claim_code, contact_name, contact_phone)
  values (p_van, p_school, trim(p_name), trim(p_address), p_lat, p_lng, p_school_start, p_school_end,
          auth.uid(), substr(md5(random()::text || clock_timestamp()::text), 1, 8),
          nullif(trim(coalesce(p_contact_name, '')), ''), nullif(trim(coalesce(p_contact_phone, '')), ''))
  returning id, claim_code into v_id, v_code;
  foreach d in array coalesce(p_weekdays, '{}') loop
    if d between 0 and 6 then
      insert into schedules (student_id, weekday, to_school, to_home) values (v_id, d, true, true) on conflict do nothing;
    end if;
  end loop;
  return v_code;
end $$;

-- Motorista controla a presença de aluno ainda sem responsável no app
create or replace function driver_set_attendance(p_student uuid, p_date date, p_dir trip_direction, p_attending boolean)
returns void language plpgsql security definer set search_path = public, private, extensions as $$
begin
  if not exists (select 1 from students s where s.id = p_student and s.guardian_id is null and is_driver_of_van(s.van_id)) then
    raise exception 'Sem acesso';
  end if;
  insert into schedule_overrides (student_id, date, direction, attending, created_by)
  values (p_student, p_date, p_dir, p_attending, auth.uid())
  on conflict (student_id, date, direction) do update set attending = excluded.attending;
end $$;

-- Remover da van: aluno sem responsável é apagado de vez (ficaria órfão)
create or replace function remove_student_from_my_van(p_student_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from students where id = p_student_id and guardian_id is null
     and van_id in (select id from vans where driver_id = auth.uid());
  update students set van_id = null
   where id = p_student_id and guardian_id is not null
     and van_id in (select id from vans where driver_id = auth.uid());
end $$;

-- Lista da van: inclui alunos sem responsável (contato informado pelo motorista) e o código de resgate
drop function if exists roster_for(uuid, date);
create function roster_for(p_van uuid, p_date date)
returns table (student_id uuid, name text, home_address text, home_lat double precision,
               home_lng double precision, to_school boolean, to_home boolean,
               guardian_name text, guardian_phone text, school_name text,
               unclaimed boolean, claim_code text)
language plpgsql stable security definer set search_path = public, private, extensions as $$
begin
  if not is_driver_of_van(p_van) then raise exception 'Sem acesso'; end if;
  return query
    select s.id, s.name, s.home_address, s.home_lat, s.home_lng,
           student_attends(s.id, p_date, 'to_school'),
           student_attends(s.id, p_date, 'to_home'),
           coalesce(g.full_name, s.contact_name), coalesce(g.phone, s.contact_phone), sc.name,
           s.guardian_id is null, s.claim_code
    from students s
    left join profiles g on g.id = s.guardian_id
    left join schools sc on sc.id = s.school_id
    where s.van_id = p_van order by s.name;
end $$;

-- Resgate de código: assume aluno cadastrado pelo motorista OU aceita convite de outro responsável
create or replace function redeem_code(p_code text) returns uuid
language plpgsql security definer set search_path = public, private, extensions as $$
declare v_student uuid; v record; v_code text := lower(trim(p_code));
begin
  if (select role from profiles where id = auth.uid()) <> 'guardian' then
    raise exception 'Só responsáveis podem usar este código';
  end if;
  perform private.check_code_rate();

  select id into v_student from students where claim_code = v_code and guardian_id is null for update;
  if found then
    update students set guardian_id = auth.uid(), claim_code = null, pre_registered_by = null,
                        contact_name = null, contact_phone = null where id = v_student;
    insert into student_guardians (student_id, guardian_id) values (v_student, auth.uid()) on conflict do nothing;
    return v_student;
  end if;

  select * into v from student_invites where code = v_code and used_by is null and expires_at > now() for update;
  if found then
    insert into student_guardians (student_id, guardian_id) values (v.student_id, auth.uid()) on conflict do nothing;
    update student_invites set used_by = auth.uid() where code = v.code;
    return v.student_id;
  end if;

  insert into code_attempts (user_id) values (auth.uid());
  return null;
end $$;

do $$
declare f text;
begin
  foreach f in array array[
    'driver_add_student(uuid, text, text, double precision, double precision, uuid, time, time, text, text, int[])',
    'driver_set_attendance(uuid, date, trip_direction, boolean)',
    'remove_student_from_my_van(uuid)', 'roster_for(uuid, date)', 'redeem_code(text)'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
