-- Cria o profile automaticamente no cadastro, lendo role e nome dos metadados
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, role, full_name, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'role', 'guardian')::user_role,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    new.raw_user_meta_data->>'phone'
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- Pai vincula o filho à van usando o código de convite do motorista
create or replace function link_student_to_van(p_student_id uuid, p_code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_van uuid;
begin
  select id into v_van from vans where invite_code = lower(trim(p_code));
  if v_van is null then raise exception 'Código de convite inválido'; end if;
  update students set van_id = v_van
   where id = p_student_id and guardian_id = auth.uid();
  if not found then raise exception 'Aluno não encontrado'; end if;
  return v_van;
end $$;

-- Pai vê o nome do motorista da van do filho; motorista vê o nome dos pais
create policy "guardian sees driver profile" on profiles for select using (
  exists (select 1 from vans v join students s on s.van_id = v.id
          where v.driver_id = profiles.id and s.guardian_id = auth.uid())
);
create policy "driver sees guardian profile" on profiles for select using (
  exists (select 1 from students s join vans v on v.id = s.van_id
          where s.guardian_id = profiles.id and v.driver_id = auth.uid())
);
