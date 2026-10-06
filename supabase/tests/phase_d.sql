-- Horários reais, preferências de aviso, código da van regenerável e "paradas antes da sua". Reverte tudo no fim.
begin;
create temp table results (name text, ok boolean);
grant all on results to authenticated;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000d0001', 'pd.driver@example.com', '{"role":"driver","full_name":"Mot"}'),
  ('00000000-0000-0000-0000-0000000d0002', 'pd.driver2@example.com','{"role":"driver","full_name":"Mot2"}'),
  ('00000000-0000-0000-0000-0000000d0011', 'pd.g1@example.com', '{"role":"guardian","full_name":"G1"}'),
  ('00000000-0000-0000-0000-0000000d0012', 'pd.g2@example.com', '{"role":"guardian","full_name":"G2"}'),
  ('00000000-0000-0000-0000-0000000d0013', 'pd.g3@example.com', '{"role":"guardian","full_name":"G3"}'),
  ('00000000-0000-0000-0000-0000000d0019', 'pd.stranger@example.com', '{"role":"guardian","full_name":"Estranho"}');
insert into vans (id, driver_id, name, invite_code) values
  ('00000000-0000-0000-0000-0000000d00a1', '00000000-0000-0000-0000-0000000d0001', 'Van', 'oldcode1');
insert into students (id, guardian_id, van_id, name, home_address, home_lat, home_lng) values
  ('00000000-0000-0000-0000-0000000d0051', '00000000-0000-0000-0000-0000000d0011', '00000000-0000-0000-0000-0000000d00a1', 'A', 'r', 0, 0),
  ('00000000-0000-0000-0000-0000000d0052', '00000000-0000-0000-0000-0000000d0012', '00000000-0000-0000-0000-0000000d00a1', 'B', 'r', 0, 0),
  ('00000000-0000-0000-0000-0000000d0053', '00000000-0000-0000-0000-0000000d0013', '00000000-0000-0000-0000-0000000d00a1', 'C', 'r', 0, 0);
insert into trips (id, van_id, date, direction, status) values
  ('00000000-0000-0000-0000-0000000d0071', '00000000-0000-0000-0000-0000000d00a1', current_date, 'to_school', 'in_progress');
insert into trip_stops (id, trip_id, student_id, position) values
  ('00000000-0000-0000-0000-0000000d0081', '00000000-0000-0000-0000-0000000d0071', '00000000-0000-0000-0000-0000000d0051', 1),
  ('00000000-0000-0000-0000-0000000d0082', '00000000-0000-0000-0000-0000000d0071', '00000000-0000-0000-0000-0000000d0052', 2),
  ('00000000-0000-0000-0000-0000000d0083', '00000000-0000-0000-0000-0000000d0071', '00000000-0000-0000-0000-0000000d0053', 3);

create or replace function pg_temp.as_user(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create or replace function pg_temp.check(p_name text, p_ok boolean) returns void language plpgsql as $$
begin reset role; insert into results values (p_name, p_ok); end $$;

do $$
declare
  d1 constant uuid := '00000000-0000-0000-0000-0000000d0001';
  g1 constant uuid := '00000000-0000-0000-0000-0000000d0011';
  g3 constant uuid := '00000000-0000-0000-0000-0000000d0013';
  gx constant uuid := '00000000-0000-0000-0000-0000000d0019';
  v  constant uuid := '00000000-0000-0000-0000-0000000d00a1';
  trip constant uuid := '00000000-0000-0000-0000-0000000d0071';
  sA constant uuid := '00000000-0000-0000-0000-0000000d0051';
  sC constant uuid := '00000000-0000-0000-0000-0000000d0053';
  n int; failed boolean; t1 timestamptz := now() - interval '10 minutes'; t2 timestamptz := now() - interval '2 minutes'; r record; code text;
begin
  -- ===== horários reais =====
  perform pg_temp.as_user(d1);
  update trip_stops set status = 'picked_up', completed_at = t1 where id = '00000000-0000-0000-0000-0000000d0081';
  perform pg_temp.as_user(d1);
  update trip_stops set status = 'dropped_off', completed_at = t2 where id = '00000000-0000-0000-0000-0000000d0081';
  reset role;
  select * into r from trip_stops where id = '00000000-0000-0000-0000-0000000d0081';
  perform pg_temp.check('embarque grava o horário real', r.picked_at = t1);
  perform pg_temp.check('entrega grava o horário real', r.dropped_at = t2);

  -- ===== preferências de aviso =====
  perform pg_temp.as_user(g1);
  insert into notification_prefs (user_id, mute_near, quiet_from, quiet_to) values (g1, true, '22:00', '06:00');
  perform pg_temp.check('usuário grava as próprias preferências', true);
  perform pg_temp.as_user(gx);
  select count(*) into n from notification_prefs;
  perform pg_temp.check('estranho não lê preferências alheias', n = 0);
  perform pg_temp.as_user(gx);
  failed := false;
  begin insert into notification_prefs (user_id) values (g1); exception when others then failed := true; end;
  perform pg_temp.check('não grava preferências em nome de outro', failed);
  perform pg_temp.as_user(gx);
  update notification_prefs set mute_near = false where user_id = g1; get diagnostics n = row_count;
  perform pg_temp.check('não altera preferências alheias', n = 0);

  reset role;
  perform pg_temp.check('padrão sem preferências: entrega', private.should_push(g3, 'near'));
  perform pg_temp.check('tipo silenciado não envia push', not private.should_push(g1, 'near', '2026-10-06 15:00-03'));
  perform pg_temp.check('tipo não silenciado envia', private.should_push(g1, 'status', '2026-10-06 15:00-03'));
  perform pg_temp.check('horário de silêncio atravessa a meia-noite (23h)', not private.should_push(g1, 'status', '2026-10-06 23:00-03'));
  perform pg_temp.check('horário de silêncio atravessa a meia-noite (5h)', not private.should_push(g1, 'status', '2026-10-06 05:00-03'));
  perform pg_temp.check('fora do silêncio entrega (12h)', private.should_push(g1, 'status', '2026-10-06 12:00-03'));
  perform pg_temp.check('avisos importantes nunca são silenciados (alerta)', private.should_push(g1, 'alert', '2026-10-06 23:00-03'));
  perform pg_temp.check('avisos do motorista nunca são silenciados', private.should_push(g1, 'notice', '2026-10-06 23:00-03'));
  perform pg_temp.check('dia sem transporte nunca é silenciado', private.should_push(g1, 'closure', '2026-10-06 23:00-03'));

  -- o aviso continua na lista do app mesmo quando o push é silenciado
  perform private.send_notification(g1, 'Van chegando', 'perto', null, 'near');
  select count(*) into n from notifications where user_id = g1 and title = 'Van chegando' and data->>'kind' = 'near';
  perform pg_temp.check('aviso silenciado ainda aparece na lista', n = 1);

  -- ===== código da van =====
  perform pg_temp.as_user(gx);
  failed := false;
  begin perform regenerate_van_code(v); exception when others then failed := true; end;
  perform pg_temp.check('estranho não regenera o código da van', failed);
  perform pg_temp.as_user(d1);
  select regenerate_van_code(v) into code;
  perform pg_temp.check('motorista regenera o código (8 caracteres, diferente)', length(code) = 8 and code <> 'oldcode1');
  perform pg_temp.as_user(gx);
  perform pg_temp.check('código antigo não vincula mais', link_student_to_van('00000000-0000-0000-0000-0000000d0051', 'oldcode1') is null);

  -- ===== paradas antes da sua =====
  perform pg_temp.as_user(g3);
  perform pg_temp.check('só conta paradas ainda pendentes antes da sua (a 1ª já foi atendida)', stops_before_me(trip, sC) = 1);
  perform pg_temp.as_user(g1);
  perform pg_temp.check('quem já foi atendido recebe nulo', stops_before_me(trip, sA) is null);
  perform pg_temp.as_user(gx);
  failed := false;
  begin perform stops_before_me(trip, sC); exception when others then failed := true; end;
  perform pg_temp.check('estranho não consulta a ordem das paradas', failed);
end $$;
select name, ok from results order by ok, name;
rollback;
