-- Exclusão de conta em cascata e aviso do motorista. Reverte tudo no fim.
begin;
create temp table results (name text, ok boolean);
grant all on results to authenticated;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000c001', 'del.guardian@example.com', '{"role":"guardian","full_name":"Pai Excluir"}'),
  ('00000000-0000-0000-0000-00000000c002', 'del.driver@example.com',   '{"role":"driver","full_name":"Motorista Excluir"}');
insert into vans (id, driver_id, name) values ('00000000-0000-0000-0000-0000000000c9', '00000000-0000-0000-0000-00000000c002', 'Van excluir');
insert into students (id, guardian_id, van_id, name, home_address, home_lat, home_lng)
  values ('00000000-0000-0000-0000-0000000000c5', '00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-0000000000c9', 'Aluno X', 'rua', -23.5, -46.6);
insert into schedules (student_id, weekday) values ('00000000-0000-0000-0000-0000000000c5', 1);
insert into trips (id, van_id, date, direction, status) values ('00000000-0000-0000-0000-0000000000c7', '00000000-0000-0000-0000-0000000000c9', current_date, 'to_school', 'in_progress');
insert into trip_stops (trip_id, student_id, position) values ('00000000-0000-0000-0000-0000000000c7', '00000000-0000-0000-0000-0000000000c5', 1);
insert into van_locations (van_id, lat, lng) values ('00000000-0000-0000-0000-0000000000c9', -23.5, -46.6);

do $$
declare n int; failed boolean;
begin
  -- motorista avisa os pais da viagem
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000c002","role":"authenticated"}', true);
  execute 'set local role authenticated';
  select notify_trip_guardians('00000000-0000-0000-0000-0000000000c7', 'Atraso de 10 minutos') into n;
  reset role;
  insert into results values ('motorista avisa 1 responsável', n = 1);
  select count(*) into n from notifications where user_id = '00000000-0000-0000-0000-00000000c001' and body = 'Atraso de 10 minutos';
  insert into results values ('aviso gravado para o responsável', n = 1);

  -- pai não pode usar o aviso do motorista
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000c001","role":"authenticated"}', true);
  execute 'set local role authenticated';
  failed := false;
  begin perform notify_trip_guardians('00000000-0000-0000-0000-0000000000c7', 'spam'); exception when others then failed := true; end;
  reset role;
  insert into results values ('pai não envia aviso de motorista', failed);

  -- finalizar a viagem apaga a localização
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000c002","role":"authenticated"}', true);
  execute 'set local role authenticated';
  perform finish_trip('00000000-0000-0000-0000-0000000000c7');
  reset role;
  select count(*) into n from trip_stops where trip_id = '00000000-0000-0000-0000-0000000000c7' and status = 'dropped_off';
  insert into results values ('finalizar não confirma entrega de quem estava pendente', n = 0);
  select count(*) into n from notifications where user_id = '00000000-0000-0000-0000-00000000c001' and title like 'Atenção: viagem encerrada%';
  insert into results values ('responsável é avisado de parada sem confirmação', n = 1);
  select count(*) into n from van_locations where van_id = '00000000-0000-0000-0000-0000000000c9';
  insert into results values ('localização apagada ao finalizar', n = 0);

  -- viagem esquecida aberta é encerrada automaticamente
  reset role;
  insert into trips (id, van_id, date, direction, status, started_at)
    values ('00000000-0000-0000-0000-0000000000c8', '00000000-0000-0000-0000-0000000000c9', current_date + 1, 'to_home', 'in_progress', now() - interval '7 hours');
  insert into trip_stops (trip_id, student_id, position) values ('00000000-0000-0000-0000-0000000000c8', '00000000-0000-0000-0000-0000000000c5', 1);
  insert into van_locations (van_id, lat, lng) values ('00000000-0000-0000-0000-0000000000c9', -23.5, -46.6) on conflict (van_id) do nothing;
  select private.auto_close_stale_trips() into n;
  insert into results values ('agendador encerra viagem aberta há mais de 6 h', n = 1);
  select count(*) into n from trips where id = '00000000-0000-0000-0000-0000000000c8' and status = 'completed';
  insert into results values ('viagem esquecida fica concluída', n = 1);
  select count(*) into n from van_locations where van_id = '00000000-0000-0000-0000-0000000000c9';
  insert into results values ('localização apagada pelo agendador', n = 0);
  insert into trips (id, van_id, date, direction, status, started_at)
    values ('00000000-0000-0000-0000-0000000000ca', '00000000-0000-0000-0000-0000000000c9', current_date + 2, 'to_school', 'in_progress', now() - interval '1 hour');
  select private.auto_close_stale_trips() into n;
  insert into results values ('viagem recente não é encerrada', n = 0);

  -- exclusão de conta do responsável leva o filho e o resto
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000c001","role":"authenticated"}', true);
  execute 'set local role authenticated';
  perform delete_my_account();
  reset role;
  select count(*) into n from students where id = '00000000-0000-0000-0000-0000000000c5';
  insert into results values ('excluir conta apaga o aluno', n = 0);
  select count(*) into n from notifications where user_id = '00000000-0000-0000-0000-00000000c001';
  insert into results values ('excluir conta apaga os avisos', n = 0);
  select count(*) into n from trip_stops where trip_id = '00000000-0000-0000-0000-0000000000c7';
  insert into results values ('excluir conta apaga as paradas', n = 0);

  -- exclusão da conta do motorista leva a van e as viagens
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000c002","role":"authenticated"}', true);
  execute 'set local role authenticated';
  perform delete_my_account();
  reset role;
  select count(*) into n from vans where id = '00000000-0000-0000-0000-0000000000c9';
  insert into results values ('excluir motorista apaga a van', n = 0);
  select count(*) into n from trips where id = '00000000-0000-0000-0000-0000000000c7';
  insert into results values ('excluir motorista apaga as viagens', n = 0);
end $$;
select name, ok from results order by ok, name;
rollback;
