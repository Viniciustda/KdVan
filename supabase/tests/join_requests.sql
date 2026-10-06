-- Pedidos para entrar na van (ID do motorista) e vínculo por código. Reverte tudo no fim.
begin;
create temp table results (name text, ok boolean);
grant all on results to authenticated;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000c0001', 'j.driver@example.com',  '{"role":"driver","full_name":"Mot J"}'),
  ('00000000-0000-0000-0000-0000000c0002', 'j.driver2@example.com', '{"role":"driver","full_name":"Mot J2"}'),
  ('00000000-0000-0000-0000-0000000c0003', 'j.guardian@example.com','{"role":"guardian","full_name":"Resp J"}'),
  ('00000000-0000-0000-0000-0000000c0004', 'j.other@example.com',   '{"role":"guardian","full_name":"Outro J"}');
insert into vans (id, driver_id, name) values
  ('00000000-0000-0000-0000-0000000c00a1', '00000000-0000-0000-0000-0000000c0001', 'Van J1'),
  ('00000000-0000-0000-0000-0000000c00a2', '00000000-0000-0000-0000-0000000c0002', 'Van J2');
insert into students (id, guardian_id, name, home_address, home_lat, home_lng) values
  ('00000000-0000-0000-0000-0000000c00b1', '00000000-0000-0000-0000-0000000c0003', 'Filho J', 'Rua J, 1', -23.5, -46.6);

create or replace function pg_temp.as_user(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create or replace function pg_temp.check(p_name text, p_ok boolean) returns void language plpgsql as $$
begin reset role; insert into results values (p_name, p_ok); end $$;

do $$
declare
  d1 constant uuid := '00000000-0000-0000-0000-0000000c0001';
  d2 constant uuid := '00000000-0000-0000-0000-0000000c0002';
  g  constant uuid := '00000000-0000-0000-0000-0000000c0003';
  o  constant uuid := '00000000-0000-0000-0000-0000000c0004';
  v1 constant uuid := '00000000-0000-0000-0000-0000000c00a1';
  v2 constant uuid := '00000000-0000-0000-0000-0000000c00a2';
  s  constant uuid := '00000000-0000-0000-0000-0000000c00b1';
  pid1 text; req uuid; req2 uuid; n int; failed boolean; rec record; st text;
begin
  select public_id into pid1 from vans where id = v1;
  perform pg_temp.check('van recebe ID público de 6 caracteres', pid1 ~ '^[0-9A-F]{6}$');

  -- ID inválido: devolve nulo e conta tentativa
  perform pg_temp.as_user(g);
  perform pg_temp.check('ID inexistente devolve nulo', request_van_join(s, 'ZZZZZZ') is null);
  perform pg_temp.as_user(g);
  select count(*) into n from van_join_requests;
  perform pg_temp.check('ID inexistente não cria pedido', n = 0);

  -- pedido válido (aceita minúsculas e espaços)
  perform pg_temp.as_user(g);
  select request_van_join(s, ' ' || lower(pid1) || ' ') into req;
  perform pg_temp.check('pedido criado com o ID do motorista', req is not null);
  perform pg_temp.as_user(g);
  perform pg_temp.check('pedido repetido devolve o mesmo (sem duplicar)', request_van_join(s, pid1) = req);
  select count(*) into n from van_join_requests where student_id = s;
  perform pg_temp.check('só um pedido pendente', n = 1);
  select count(*) into n from students where id = s and van_id is null;
  perform pg_temp.check('aluno continua fora da van até o aceite', n = 1);

  -- motorista é avisado
  perform pg_temp.as_user(d1);
  select count(*) into n from notifications where user_id = d1 and data->>'kind' = 'join_request';
  perform pg_temp.check('motorista recebe aviso do pedido', n = 1);
  select * into rec from join_requests_for(v1);
  perform pg_temp.check('motorista vê o pedido com nome, endereço e responsável',
    rec.request_id = req and rec.student_name = 'Filho J' and rec.home_address = 'Rua J, 1' and rec.guardian_name = 'Resp J');

  -- isolamento
  perform pg_temp.as_user(d2);
  failed := false;
  begin perform join_requests_for(v1); exception when others then failed := true; end;
  perform pg_temp.check('outro motorista não lista pedidos da van alheia', failed);
  perform pg_temp.as_user(d2);
  failed := false;
  begin perform answer_join_request(req, true); exception when others then failed := true; end;
  perform pg_temp.check('outro motorista não responde pedido alheio', failed);
  perform pg_temp.as_user(d2);
  select count(*) into n from van_join_requests;
  perform pg_temp.check('RLS: outro motorista não vê o pedido', n = 0);
  perform pg_temp.as_user(o);
  select count(*) into n from van_join_requests;
  perform pg_temp.check('RLS: outro responsável não vê o pedido', n = 0);
  perform pg_temp.as_user(o);
  failed := false;
  begin perform my_join_requests(s); exception when others then failed := true; end;
  perform pg_temp.check('outro responsável não lê pedidos do filho alheio', failed);
  perform pg_temp.as_user(o);
  failed := false;
  begin perform request_van_join(s, pid1); exception when others then failed := true; end;
  perform pg_temp.check('só o responsável do filho pode pedir', failed);
  perform pg_temp.as_user(d1);
  failed := false;
  begin perform request_van_join(s, pid1); exception when others then failed := true; end;
  perform pg_temp.check('motorista não pode pedir vaga', failed);

  -- recusa e novo pedido
  perform pg_temp.as_user(d1);
  perform answer_join_request(req, false);
  perform pg_temp.as_user(g);
  select status::text into st from my_join_requests(s) where request_id = req;
  perform pg_temp.check('responsável vê pedido recusado', st = 'rejected');
  select count(*) into n from notifications where user_id = g and data->>'kind' = 'join_answer';
  perform pg_temp.check('responsável é avisado da recusa', n = 1);
  perform pg_temp.as_user(d1);
  failed := false;
  begin perform answer_join_request(req, true); exception when others then failed := true; end;
  perform pg_temp.check('pedido já respondido não pode ser respondido de novo', failed);

  -- cancelar
  perform pg_temp.as_user(g);
  select request_van_join(s, pid1) into req2;
  perform pg_temp.as_user(o);
  failed := false;
  begin perform cancel_join_request(req2); exception when others then failed := true; end;
  perform pg_temp.check('outro responsável não cancela pedido alheio', failed);
  perform pg_temp.as_user(g);
  perform cancel_join_request(req2);
  select status::text into st from van_join_requests where id = req2;
  perform pg_temp.check('responsável cancela o próprio pedido', st = 'cancelled');

  -- aceitar: entra na van e cancela pedidos pendentes para outras vans
  perform pg_temp.as_user(g);
  select request_van_join(s, pid1) into req;
  perform pg_temp.as_user(g);
  select request_van_join(s, (select public_id from vans where id = v2)) into req2;
  perform pg_temp.as_user(d1);
  perform answer_join_request(req, true);
  select count(*) into n from students where id = s and van_id = v1;
  perform pg_temp.check('aceite coloca o aluno na van', n = 1);
  perform pg_temp.check('motorista passa a ver o aluno na lista', exists (select 1 from roster_for(v1, private.local_today()) where student_id = s));
  perform pg_temp.as_user(d2);
  failed := false;
  begin perform answer_join_request(req2, true); exception when others then failed := true; end;
  perform pg_temp.check('pedido para outra van é cancelado no aceite', failed);
  perform pg_temp.as_user(g);
  failed := false;
  begin perform request_van_join(s, pid1); exception when others then failed := true; end;
  perform pg_temp.check('não pede entrada em van onde já está', failed);

  -- limite de pedidos por dia (3 por filho/van)
  update students set van_id = null where id = s;
  delete from van_join_requests;
  perform pg_temp.as_user(g);
  select request_van_join(s, pid1) into req; perform cancel_join_request(req);
  perform pg_temp.as_user(g);
  select request_van_join(s, pid1) into req; perform cancel_join_request(req);
  perform pg_temp.as_user(g);
  select request_van_join(s, pid1) into req; perform cancel_join_request(req);
  perform pg_temp.as_user(g);
  failed := false;
  begin perform request_van_join(s, pid1); exception when others then failed := true; end;
  perform pg_temp.check('limite de 3 pedidos por dia para a mesma van', failed);

  -- tabela publicada no realtime
  perform pg_temp.check('van_join_requests está na publicação realtime',
    exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'van_join_requests'));
  -- clientes anônimos sem acesso às funções
  perform pg_temp.check('anon não executa request_van_join', not has_function_privilege('anon', 'request_van_join(uuid, text)', 'execute'));
end $$;

select * from results;
rollback;
