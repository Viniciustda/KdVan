-- Registro do aceite dos Termos de Uso e da Política de Privacidade (LGPD)
alter table profiles add column consented_at timestamptz, add column consent_version text;

create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, role, full_name, phone, consented_at, consent_version)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'role', 'guardian')::user_role,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    new.raw_user_meta_data->>'phone',
    case when new.raw_user_meta_data->>'consent_version' is not null then now() end,
    new.raw_user_meta_data->>'consent_version'
  );
  return new;
end $$;
revoke execute on function private.handle_new_user() from public, anon, authenticated;
