create or replace function my_role() returns user_role
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid()
$$;
revoke execute on function my_role() from public, anon;

-- O usuário edita nome e telefone do próprio perfil, nunca o papel
create policy "update own profile" on profiles for update
  using (id = auth.uid())
  with check (id = auth.uid() and role = my_role());
