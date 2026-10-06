-- Desempenho com volume realista: 1 van, 80 alunos, 60 responsáveis, viagem completa. Reverte tudo no fim.
-- Limites generosos (detectam regressões grosseiras, como um índice perdido), não medem o máximo do servidor.
begin;
create temp table results (name text, ok boolean);
grant all on results to authenticated;

insert into auth.users (id, email, raw_user_meta_data)
select ('00000000-0000-0000-0001-' || lpad(i::text, 12, '0'))::uuid, 'perf' || i || '@example.com',
       jsonb_build_object('role', case when i = 0 then 'driver' else 'guardian' end, 'full_name', 'Perf ' || i)
  from generate_series(0, 60) i;

insert into vans (id, driver_id, name) values ('00000000-0000-0000-0002-000000000000', '00000000-0000-0000-0001-000000000000'::uuid, 'Van perf')
  on conflict do nothing;

insert into students (id, guardian_id, van_id, name, home_address, home_lat, home_lng)
select ('00000000-0000-0000-0003-' || lpad(i::text, 12, '0'))::uuid,
       ('00000000-0000-0000-0001-' || lpad((1 + i % 60)::text, 12, '0'))::uuid,
       '00000000-0000-0000-0002-000000000000', 'Aluno ' || i, 'Rua ' || i, -23.5 + i * 0.001, -46.6 + i * 0.001
  from generate_series(1, 80) i;
insert into schedules (student_id, weekday)
select s.id, d from students s, generate_series(0, 6) d where s.van_id = '00000000-0000-0000-0002-000000000000';
insert into schedule_overrides (student_id, date, direction, attending, created_by)
select s.id, private.local_today() + (i % 10), 'to_school', i % 3 <> 0, s.guardian_id
  from students s, generate_series(1, 5) i where s.van_id = '00000000-0000-0000-0002-000000000000' on conflict do nothing;

create or replace function pg_temp.as_user(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create or replace function pg_temp.check(p_name text, p_ok boolean) returns void language plpgsql as $$
begin reset role; insert into results values (p_name, p_ok); end $$;

do $$
declare
  d constant uuid := '00000000-0000-0000-0001-000000000000';
  g constant uuid := '00000000-0000-0000-0001-000000000007';
  v constant uuid := '00000000-0000-0000-0002-000000000000';
  t0 timestamptz; ms numeric; n int; trip uuid; stop_id uuid;
begin
  perform pg_temp.as_user(d);
  t0 := clock_timestamp(); select count(*) into n from roster_for(v, private.local_today());
  ms := extract(milliseconds from clock_timestamp() - t0);
  perform pg_temp.check('roster_for com 80 alunos em < 1500 ms (' || round(ms) || ' ms)', n = 80 and ms < 1500);

  perform pg_temp.as_user(d);
  t0 := clock_timestamp(); select start_trip(v, private.local_today(), 'to_school') into trip;
  ms := extract(milliseconds from clock_timestamp() - t0);
  select count(*) into n from trip_stops where trip_id = trip;
  perform pg_temp.check('start_trip cria as paradas em < 2000 ms (' || round(ms) || ' ms, ' || n || ' paradas)', ms < 2000 and n > 0);

  -- o motorista lê todas as paradas com RLS ativa
  perform pg_temp.as_user(d);
  t0 := clock_timestamp(); select count(*) into n from trip_stops where trip_id = trip;
  ms := extract(milliseconds from clock_timestamp() - t0);
  perform pg_temp.check('motorista lê as paradas (RLS) em < 800 ms (' || round(ms) || ' ms)', ms < 800);

  -- cada responsável só vê as paradas dos próprios filhos
  perform pg_temp.as_user(g);
  t0 := clock_timestamp(); select count(*) into n from trip_stops;
  ms := extract(milliseconds from clock_timestamp() - t0);
  perform pg_temp.check('responsável lê só as próprias paradas, rápido (' || round(ms) || ' ms, ' || n || ' linhas)', ms < 800 and n < 5);

  -- 80 atualizações de parada (embarques) com todos os gatilhos de aviso ativos
  perform pg_temp.as_user(d);
  t0 := clock_timestamp();
  update trip_stops set status = 'picked_up', completed_at = now() where trip_id = trip and status = 'pending';
  ms := extract(milliseconds from clock_timestamp() - t0);
  perform pg_temp.check('embarcar todos de uma vez (gatilhos + avisos) em < 5000 ms (' || round(ms) || ' ms)', ms < 5000);

  perform pg_temp.as_user(d);
  t0 := clock_timestamp(); perform finish_trip(trip);
  ms := extract(milliseconds from clock_timestamp() - t0);
  perform pg_temp.check('finish_trip com alertas em < 5000 ms (' || round(ms) || ' ms)', ms < 5000);

  perform pg_temp.as_user(d);
  t0 := clock_timestamp(); select count(*) into n from van_week_summary(v);
  ms := extract(milliseconds from clock_timestamp() - t0);
  perform pg_temp.check('resumo da semana em < 1500 ms (' || round(ms) || ' ms)', n = 7 and ms < 1500);
end $$;
select name, ok from results order by ok, name;
rollback;
