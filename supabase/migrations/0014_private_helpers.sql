-- Funções auxiliares das regras de acesso e dos gatilhos saem do schema exposto pela API.
create schema if not exists private;
grant usage on schema private to authenticated;

alter function public.is_driver_of_van(uuid)            set schema private;
alter function public.has_child_in_van(uuid)            set schema private;
alter function public.is_driver_of_student(uuid)        set schema private;
alter function public.is_driver_of_trip(uuid)           set schema private;
alter function public.is_guardian_of_student(uuid)      set schema private;
alter function public.is_my_driver(uuid)                set schema private;
alter function public.is_my_guardian(uuid)              set schema private;
alter function public.can_see_live_van(uuid)            set schema private;
alter function public.can_see_school(uuid)              set schema private;
alter function public.shares_student_with(uuid)         set schema private;
alter function public.my_role()                         set schema private;
alter function public.distance_m(double precision, double precision, double precision, double precision) set schema private;
alter function public.add_owner_as_guardian()           set schema private;
alter function public.handle_new_user()                 set schema private;
alter function public.sync_stops_on_override()          set schema private;
alter function public.notify_guardian_on_stop()         set schema private;
alter function public.notify_driver_on_override()       set schema private;
alter function public.notify_van_near()                 set schema private;
alter function public.check_code_rate()                 set schema private;
alter function public.send_notification(uuid, text, text, jsonb) set schema private;

-- As funções movidas/restantes encontram umas às outras pelo search_path
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname in ('public', 'private') and p.prosecdef
  loop
    execute format('alter function %s set search_path = public, private, extensions', f.sig);
  end loop;
end $$;
alter function private.distance_m(double precision, double precision, double precision, double precision) set search_path = '';

-- Anônimo nunca executa nada disso; usuários logados só o necessário para as regras de acesso
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'private'
  loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;
-- internas de gatilho/notificação: nem o usuário logado precisa executar diretamente
revoke execute on function private.send_notification(uuid, text, text, jsonb) from authenticated;
revoke execute on function private.check_code_rate() from authenticated;
revoke execute on function private.add_owner_as_guardian() from authenticated;
revoke execute on function private.handle_new_user() from authenticated;
revoke execute on function private.sync_stops_on_override() from authenticated;
revoke execute on function private.notify_guardian_on_stop() from authenticated;
revoke execute on function private.notify_driver_on_override() from authenticated;
revoke execute on function private.notify_van_near() from authenticated;

-- RPCs públicas do app: nunca para anônimo
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prosecdef
  loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;

-- Desempenho: auth.uid() avaliado uma vez por consulta, não por linha
drop policy "own profile" on profiles;
create policy "own profile" on profiles for select using (id = (select auth.uid()));
drop policy "update own profile" on profiles;
create policy "update own profile" on profiles for update
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()) and role = private.my_role());
drop policy "driver manages van" on vans;
create policy "driver manages van" on vans for all using (driver_id = (select auth.uid()));
drop policy "own tokens" on push_tokens;
create policy "own tokens" on push_tokens for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy "own notifications read" on notifications;
create policy "own notifications read" on notifications for select using (user_id = (select auth.uid()));
drop policy "own notifications update" on notifications;
create policy "own notifications update" on notifications for update using (user_id = (select auth.uid()));
drop policy "see own links" on student_guardians;
create policy "see own links" on student_guardians for select using (guardian_id = (select auth.uid()));
drop policy "owner inserts students" on students;
create policy "owner inserts students" on students for insert with check (guardian_id = (select auth.uid()));
drop policy "owner updates students" on students;
create policy "owner updates students" on students for update using (guardian_id = (select auth.uid()));
drop policy "owner deletes students" on students;
create policy "owner deletes students" on students for delete using (guardian_id = (select auth.uid()));
