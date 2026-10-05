-- Índices nas chaves estrangeiras mais consultadas
create index if not exists idx_trip_stops_trip on trip_stops (trip_id);
create index if not exists idx_trip_stops_student on trip_stops (student_id);
create index if not exists idx_students_van on students (van_id);
create index if not exists idx_students_guardian on students (guardian_id);
create index if not exists idx_students_school on students (school_id);
create index if not exists idx_schedules_student on schedules (student_id);
create index if not exists idx_student_guardians_guardian on student_guardians (guardian_id);
create index if not exists idx_student_invites_student on student_invites (student_id);
create index if not exists idx_push_tokens_user on push_tokens (user_id);
create index if not exists idx_schools_created_by on schools (created_by);

-- Registro de falhas do app (quem opera o serviço consulta; usuário só grava as próprias)
create table client_errors (
  id bigint generated always as identity primary key,
  user_id uuid references profiles(id) on delete set null,
  message text not null check (char_length(message) <= 1000),
  context text check (context is null or char_length(context) <= 2000),
  platform text check (platform is null or char_length(platform) <= 30),
  app_version text check (app_version is null or char_length(app_version) <= 30),
  created_at timestamptz not null default now()
);
alter table client_errors enable row level security;
create policy "insert own errors" on client_errors for insert to authenticated
  with check (user_id = (select auth.uid()));
-- sem policy de select: só o painel/serviço lê
create index idx_client_errors_created on client_errors (created_at desc);

-- Dia sem transporte (feriado, van na oficina…): todos os responsáveis da van são avisados
create table van_closures (
  van_id uuid not null references vans(id) on delete cascade,
  date date not null,
  reason text check (reason is null or char_length(reason) <= 200),
  created_at timestamptz not null default now(),
  primary key (van_id, date)
);
alter table van_closures enable row level security;
create policy "driver manages closures" on van_closures for all to authenticated
  using (private.is_driver_of_van(van_id)) with check (private.is_driver_of_van(van_id));
create policy "guardians see closures" on van_closures for select to authenticated
  using (private.has_child_in_van(van_id));
alter publication supabase_realtime add table van_closures;

create or replace function set_van_closure(p_van uuid, p_date date, p_closed boolean, p_reason text default null)
returns int language plpgsql security definer set search_path = public, private, extensions as $$
declare r record; n int := 0; v_msg text;
begin
  if not is_driver_of_van(p_van) then raise exception 'Sem acesso'; end if;
  if p_date < private.local_today() then raise exception 'Data no passado'; end if;

  if not p_closed then
    delete from van_closures where van_id = p_van and date = p_date;
    return 0;
  end if;

  insert into van_closures (van_id, date, reason) values (p_van, p_date, nullif(trim(coalesce(p_reason, '')), ''))
  on conflict (van_id, date) do update set reason = excluded.reason;

  -- viagens agendadas/abertas desse dia deixam de existir
  delete from trips where van_id = p_van and date = p_date and status in ('scheduled');
  v_msg := 'Não haverá transporte em ' || to_char(p_date, 'DD/MM')
           || coalesce(': ' || nullif(trim(coalesce(p_reason, '')), ''), '.');
  for r in select distinct g.guardian_id from students s join student_guardians g on g.student_id = s.id where s.van_id = p_van loop
    perform private.send_notification(r.guardian_id, 'Sem transporte', v_msg);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function set_van_closure(uuid, date, boolean, text) from public, anon;
grant execute on function set_van_closure(uuid, date, boolean, text) to authenticated;

-- Não se inicia viagem em dia fechado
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

  insert into trip_stops (trip_id, student_id, position, status)
  select v_trip, s.id,
         coalesce((select max(position) from trip_stops where trip_id = v_trip), 0)
           + row_number() over (order by s.name),
         'pending'
  from students s
  where s.van_id = p_van
    and student_attends(s.id, p_date, p_dir)
    and not exists (select 1 from trip_stops ts where ts.trip_id = v_trip and ts.student_id = s.id);
  return v_trip;
end $$;
revoke execute on function start_trip(uuid, date, trip_direction) from public, anon;
grant execute on function start_trip(uuid, date, trip_direction) to authenticated;
