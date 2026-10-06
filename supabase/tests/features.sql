-- Dia sem transporte, local alternativo por dia e registro de erros. Reverte tudo no fim.
begin;
create temp table results (name text, ok boolean);
grant all on results to authenticated;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000a0001', 'f.guardian@example.com', '{"role":"guardian","full_name":"Resp"}'),
  ('00000000-0000-0000-0000-0000000a0002', 'f.driver@example.com',   '{"role":"driver","full_name":"Mot"}'),
  ('00000000-0000-0000-0000-0000000a0003', 'f.stranger@example.com', '{"role":"guardian","full_name":"Estranho"}');
insert into vans (id, driver_id, name) values ('00000000-0000-0000-0000-0000000a00a1', '00000000-0000-0000-0000-0000000a0002', 'Van');
insert into students (id, guardian_id, van_id, name, home_address, home_lat, home_lng)
  values ('00000000-0000-0000-0000-0000000a0051', '00000000-0000-0000-0000-0000000a0001', '00000000-0000-0000-0000-0000000a00a1', 'Aluno', 'rua', -23.5, -46.6);
insert into schedules (student_id, weekday)
  select '00000000-0000-0000-0000-0000000a0051', d from generate_series(0, 6) d;

create or replace function pg_temp.as_user(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create or replace function pg_temp.check(p_name text, p_ok boolean) returns void language plpgsql as $$
begin reset role; insert into results values (p_name, p_ok); end $$;

do $$
declare
  g constant uuid := '00000000-0000-0000-0000-0000000a0001';
  d constant uuid := '00000000-0000-0000-0000-0000000a0002';
  x constant uuid := '00000000-0000-0000-0000-0000000a0003';
  v constant uuid := '00000000-0000-0000-0000-0000000a00a1';
  s constant uuid := '00000000-0000-0000-0000-0000000a0051';
  day date := private.local_today() + 3;
  n int; failed boolean; trip uuid; r record; i int;
begin
  -- ===== dia sem transporte =====
  perform pg_temp.as_user(x);
  failed := false;
  begin perform set_van_closure(v, day, true, 'x'); exception when others then failed := true; end;
  perform pg_temp.check('estranho não fecha o dia da van', failed);

  perform pg_temp.as_user(d);
  failed := false;
  begin perform set_van_closure(v, private.local_today() - 1, true, 'x'); exception when others then failed := true; end;
  perform pg_temp.check('não fecha dia no passado', failed);

  perform pg_temp.as_user(d);
  select set_van_closure(v, day, true, 'Feriado local') into n;
  perform pg_temp.check('motorista fecha o dia e avisa 1 responsável', n = 1);
  reset role;
  select count(*) into n from notifications where user_id = g and title = 'Sem transporte' and body like '%Feriado local%';
  perform pg_temp.check('aviso de dia sem transporte gravado', n = 1);

  perform pg_temp.as_user(g);
  select count(*) into n from van_closures where van_id = v and date = day;
  perform pg_temp.check('responsável vê o dia fechado', n = 1);
  perform pg_temp.as_user(x);
  select count(*) into n from van_closures;
  perform pg_temp.check('estranho não vê dias fechados', n = 0);

  perform pg_temp.as_user(d);
  failed := false;
  begin perform start_trip(v, day, 'to_school'); exception when others then failed := true; end;
  perform pg_temp.check('não inicia viagem em dia fechado', failed);

  -- repetir o mesmo cancelamento não reenvia o aviso
  perform pg_temp.as_user(d);
  select set_van_closure(v, day, true, 'Feriado local') into n;
  perform pg_temp.check('repetir o mesmo cancelamento não reenvia aviso', n = 0);
  reset role;
  select count(*) into n from notifications where user_id = g and title = 'Sem transporte';
  perform pg_temp.check('só um aviso de dia sem transporte foi gravado', n = 1);

  perform pg_temp.as_user(d);
  perform set_van_closure(v, day, false);
  select count(*) into n from van_closures where van_id = v and date = day;
  perform pg_temp.check('motorista reabre o dia', n = 0);

  -- ===== local alternativo =====
  perform pg_temp.as_user(g);
  failed := false;
  begin
    insert into schedule_overrides (student_id, date, direction, attending, created_by, alt_lat)
    values (s, day, 'to_school', true, g, -23.6);
  exception when others then failed := true; end;
  perform pg_temp.check('local alternativo incompleto é recusado', failed);

  perform pg_temp.as_user(g);
  insert into schedule_overrides (student_id, date, direction, attending, created_by, alt_label, alt_lat, alt_lng)
  values (s, day, 'to_school', true, g, 'Casa da vovó', -23.6, -46.7);
  reset role;
  select count(*) into n from notifications where user_id = d and title like '%local diferente%' and body like '%Casa da vovó%';
  perform pg_temp.check('motorista é avisado do local diferente', n = 1);

  perform pg_temp.as_user(d);
  select start_trip(v, day, 'to_school') into trip;
  select count(*) into n from trip_stops where trip_id = trip and student_id = s and alt_label = 'Casa da vovó' and alt_lat = -23.6;
  perform pg_temp.check('start_trip copia o local alternativo para a parada', n = 1);

  -- mudança com a viagem em andamento chega à parada
  perform pg_temp.as_user(g);
  update schedule_overrides set alt_label = 'Casa do tio', alt_lat = -23.7, alt_lng = -46.8
   where student_id = s and date = day and direction = 'to_school';
  reset role;
  select count(*) into n from trip_stops where trip_id = trip and student_id = s and alt_label = 'Casa do tio';
  perform pg_temp.check('trocar o local com viagem aberta atualiza a parada', n = 1);

  -- voltar ao endereço de casa limpa o alternativo
  perform pg_temp.as_user(g);
  update schedule_overrides set alt_label = null, alt_lat = null, alt_lng = null
   where student_id = s and date = day and direction = 'to_school';
  reset role;
  select count(*) into n from trip_stops where trip_id = trip and student_id = s and alt_lat is null;
  perform pg_temp.check('remover o local volta ao endereço de casa', n = 1);

  -- ===== limite de avisos do motorista =====
  perform pg_temp.as_user(d);
  select start_trip(v, day + 1, 'to_school') into trip;
  for i in 1..6 loop perform notify_trip_guardians(trip, 'aviso ' || i); end loop;
  failed := false;
  begin perform notify_trip_guardians(trip, 'aviso 7'); exception when others then failed := true; end;
  perform pg_temp.check('7º aviso da mesma viagem é bloqueado', failed);

  -- ===== resumo da semana =====
  perform pg_temp.as_user(d);
  select count(*) into n from van_week_summary(v);
  perform pg_temp.check('resumo da semana devolve 7 dias', n = 7);
  perform pg_temp.as_user(x);
  failed := false;
  begin perform van_week_summary(v); exception when others then failed := true; end;
  perform pg_temp.check('estranho não vê o resumo da van', failed);

  -- ===== tempo real: toda tabela que o app assina precisa estar publicada =====
  select count(*) into n from unnest(array['notifications','schedule_overrides','students','trip_stops','trips','van_closures','van_locations']) t
   where not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t);
  perform pg_temp.check('todas as tabelas assinadas pelo app estão na publicação realtime', n = 0);

  -- ===== registro de erros =====
  perform pg_temp.as_user(g);
  insert into client_errors (user_id, message, platform) values (g, 'falha de teste', 'ios');
  perform pg_temp.check('usuário registra o próprio erro', true);
  perform pg_temp.as_user(g);
  failed := false;
  begin insert into client_errors (user_id, message) values (x, 'forjado'); exception when others then failed := true; end;
  perform pg_temp.check('não registra erro em nome de outro', failed);
  perform pg_temp.as_user(g);
  select count(*) into n from client_errors;
  perform pg_temp.check('usuário não lê o registro de erros', n = 0);
end $$;
select name, ok from results order by ok, name;
rollback;
