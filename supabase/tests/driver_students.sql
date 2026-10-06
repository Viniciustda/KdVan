-- Aluno cadastrado pelo motorista e resgatado depois pelo responsável. Reverte tudo no fim.
begin;
create temp table results (name text, ok boolean);
grant all on results to authenticated;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000b0001', 'd.driver@example.com',  '{"role":"driver","full_name":"Mot"}'),
  ('00000000-0000-0000-0000-0000000b0002', 'd.driver2@example.com', '{"role":"driver","full_name":"Mot2"}'),
  ('00000000-0000-0000-0000-0000000b0003', 'd.guardian@example.com','{"role":"guardian","full_name":"Resp Novo"}'),
  ('00000000-0000-0000-0000-0000000b0004', 'd.other@example.com',   '{"role":"guardian","full_name":"Outro"}');
insert into vans (id, driver_id, name) values
  ('00000000-0000-0000-0000-0000000b00a1', '00000000-0000-0000-0000-0000000b0001', 'Van1'),
  ('00000000-0000-0000-0000-0000000b00a2', '00000000-0000-0000-0000-0000000b0002', 'Van2');

create or replace function pg_temp.as_user(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create or replace function pg_temp.check(p_name text, p_ok boolean) returns void language plpgsql as $$
begin reset role; insert into results values (p_name, p_ok); end $$;

do $$
declare
  d1 constant uuid := '00000000-0000-0000-0000-0000000b0001';
  d2 constant uuid := '00000000-0000-0000-0000-0000000b0002';
  g  constant uuid := '00000000-0000-0000-0000-0000000b0003';
  o  constant uuid := '00000000-0000-0000-0000-0000000b0004';
  v1 constant uuid := '00000000-0000-0000-0000-0000000b00a1';
  code text; sid uuid; n int; failed boolean; rec record; dflt date := private.local_today() + 2;
begin
  -- motorista cadastra
  perform pg_temp.as_user(d1);
  select driver_add_student(v1, 'Bia', 'Rua A, 10', -23.5, -46.6, null, null, null, 'Maria (mãe)', '11988887777', array[1,2,3]) into code;
  perform pg_temp.check('motorista cadastra aluno e recebe código', code is not null and length(code) = 8);
  select id into sid from students where claim_code = code;
  select count(*) into n from schedules where student_id = sid;
  perform pg_temp.check('rotina semanal criada (3 dias)', n = 3);

  perform pg_temp.as_user(d2);
  failed := false;
  begin perform driver_add_student(v1, 'Intruso', 'x', 0, 0, null, null, null, null, null, array[1]); exception when others then failed := true; end;
  perform pg_temp.check('outro motorista não cadastra na van alheia', failed);
  perform pg_temp.as_user(d2);
  select count(*) into n from students;
  perform pg_temp.check('outro motorista não vê o aluno', n = 0);

  -- roster mostra aluno sem responsável com contato do motorista
  perform pg_temp.as_user(d1);
  select * into rec from roster_for(v1, dflt) where student_id = sid;
  perform pg_temp.check('roster lista aluno sem responsável com contato e código',
    rec.unclaimed and rec.guardian_name = 'Maria (mãe)' and rec.guardian_phone = '11988887777' and rec.claim_code = code);

  -- motorista controla presença do aluno sem responsável
  perform pg_temp.as_user(d1);
  perform driver_set_attendance(sid, dflt, 'to_school', false);
  select count(*) into n from schedule_overrides where student_id = sid and attending = false;
  perform pg_temp.check('motorista marca ausência de aluno sem responsável', n = 1);
  perform pg_temp.as_user(d2);
  failed := false;
  begin perform driver_set_attendance(sid, dflt, 'to_home', false); exception when others then failed := true; end;
  perform pg_temp.check('outro motorista não altera presença', failed);

  -- motorista edita aluno não resgatado
  perform pg_temp.as_user(d1);
  update students set name = 'Bia Silva' where id = sid; get diagnostics n = row_count;
  perform pg_temp.check('motorista edita aluno não resgatado', n = 1);

  -- terceiros não resgatam com código errado; limite de tentativas
  perform pg_temp.as_user(o);
  perform pg_temp.check('código errado devolve nulo', redeem_code('00000000') is null);

  -- motorista não resgata como responsável
  perform pg_temp.as_user(d1);
  failed := false;
  begin perform redeem_code(code); exception when others then failed := true; end;
  perform pg_temp.check('motorista não resgata código de aluno', failed);

  -- responsável resgata
  perform pg_temp.as_user(g);
  perform pg_temp.check('responsável resgata o código', redeem_code(code) = sid);
  select count(*) into n from students where id = sid and guardian_id = g and claim_code is null and contact_phone is null;
  perform pg_temp.check('aluno passa para o responsável e limpa contato/código', n = 1);
  select count(*) into n from student_guardians where student_id = sid and guardian_id = g;
  perform pg_temp.check('responsável vinculado', n = 1);
  perform pg_temp.check('código é de uso único', redeem_code(code) is null);

  -- depois do resgate o motorista não edita nem apaga mais
  perform pg_temp.as_user(d1);
  update students set name = 'hack' where id = sid; get diagnostics n = row_count;
  perform pg_temp.check('motorista não edita aluno já resgatado', n = 0);
  perform pg_temp.as_user(d1);
  delete from students where id = sid; get diagnostics n = row_count;
  perform pg_temp.check('motorista não apaga aluno já resgatado', n = 0);
  perform pg_temp.as_user(d1);
  failed := false;
  begin perform driver_set_attendance(sid, dflt, 'to_home', false); exception when others then failed := true; end;
  perform pg_temp.check('motorista não altera presença após resgate', failed);
  perform pg_temp.as_user(d1);
  select count(*) into n from students where id = sid;
  perform pg_temp.check('motorista continua vendo o aluno da sua van', n = 1);

  -- remover da van: sem responsável apaga; com responsável só desvincula
  perform pg_temp.as_user(d1);
  select driver_add_student(v1, 'Caio', 'Rua B', -23.6, -46.7, null, null, null, null, null, array[1]) into code;
  select id into sid from students where claim_code = code;
  perform remove_student_from_my_van(sid);
  select count(*) into n from students where id = sid;
  perform pg_temp.check('remover aluno não resgatado apaga o registro', n = 0);

  -- excluir a conta do motorista leva os alunos não resgatados
  perform pg_temp.as_user(d2);
  select driver_add_student('00000000-0000-0000-0000-0000000b00a2', 'Duda', 'Rua C', -23.7, -46.8, null, null, null, null, null, array[1]) into code;
  perform delete_my_account();
  reset role;
  select count(*) into n from students where claim_code = code;
  perform pg_temp.check('excluir motorista apaga alunos não resgatados', n = 0);
end $$;
select name, ok from results order by ok, name;
rollback;
