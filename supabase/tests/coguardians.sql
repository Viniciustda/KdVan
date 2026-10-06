-- Vários responsáveis: convite, acesso, limites. Reverte tudo no fim.
begin;
create temp table results (name text, ok boolean);
grant all on results to authenticated;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000e0001', 'owner@example.com',    '{"role":"guardian","full_name":"Dono"}'),
  ('00000000-0000-0000-0000-0000000e0002', 'co@example.com',       '{"role":"guardian","full_name":"Co-responsável"}'),
  ('00000000-0000-0000-0000-0000000e0003', 'stranger@example.com', '{"role":"guardian","full_name":"Estranho"}'),
  ('00000000-0000-0000-0000-0000000e0004', 'drv@example.com',      '{"role":"driver","full_name":"Motorista"}');
insert into vans (id, driver_id, name) values ('00000000-0000-0000-0000-0000000e00a1', '00000000-0000-0000-0000-0000000e0004', 'Van');
insert into students (id, guardian_id, van_id, name, home_address, home_lat, home_lng)
  values ('00000000-0000-0000-0000-0000000e0051', '00000000-0000-0000-0000-0000000e0001', '00000000-0000-0000-0000-0000000e00a1', 'Aluno', 'rua', -23.5, -46.6);

create or replace function pg_temp.as_user(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create or replace function pg_temp.check(p_name text, p_ok boolean) returns void language plpgsql as $$
begin reset role; insert into results values (p_name, p_ok); end $$;

do $$
declare
  o constant uuid := '00000000-0000-0000-0000-0000000e0001';
  c constant uuid := '00000000-0000-0000-0000-0000000e0002';
  x constant uuid := '00000000-0000-0000-0000-0000000e0003';
  d constant uuid := '00000000-0000-0000-0000-0000000e0004';
  s constant uuid := '00000000-0000-0000-0000-0000000e0051';
  code text; n int; failed boolean; sid2 uuid;
begin
  -- dono criador também está vinculado
  reset role;
  select count(*) into n from student_guardians where student_id = s and guardian_id = o;
  perform pg_temp.check('dono vinculado automaticamente', n = 1);

  -- o dono cadastra o aluno e recebe a linha de volta (INSERT ... RETURNING), como o app faz
  perform pg_temp.as_user(o);
  insert into students (id, guardian_id, name, home_address, home_lat, home_lng)
    values ('00000000-0000-0000-0000-0000000e0052', o, 'Novo', 'rua', -23.5, -46.6) returning id into sid2;
  perform pg_temp.check('dono cadastra aluno e lê o retorno do insert', sid2 is not null);

  -- só o dono convida
  perform pg_temp.as_user(x);
  failed := false;
  begin perform create_guardian_invite(s); exception when others then failed := true; end;
  perform pg_temp.check('estranho não cria convite', failed);

  perform pg_temp.as_user(o);
  select create_guardian_invite(s) into code;
  perform pg_temp.check('dono cria convite', code is not null);

  -- antes de aceitar, co-responsável não vê o aluno
  perform pg_temp.as_user(c);
  select count(*) into n from students;
  perform pg_temp.check('antes do convite não vê o aluno', n = 0);

  -- motorista não aceita convite de responsável
  perform pg_temp.as_user(d);
  failed := false;
  begin perform accept_guardian_invite(code); exception when others then failed := true; end;
  perform pg_temp.check('motorista não aceita convite', failed);

  -- aceita
  perform pg_temp.as_user(c);
  perform accept_guardian_invite(code);
  select count(*) into n from students where id = s;
  perform pg_temp.check('co-responsável vê o aluno após aceitar', n = 1);

  -- convite é de uso único
  perform pg_temp.as_user(x);
  perform pg_temp.check('convite não pode ser reutilizado', accept_guardian_invite(code) is null);

  -- convite expirado
  reset role;
  insert into student_invites (code, student_id, created_by, expires_at) values ('expirado1', s, o, now() - interval '1 day');
  perform pg_temp.as_user(x);
  perform pg_temp.check('convite expirado é recusado', accept_guardian_invite('expirado1') is null);

  -- co-responsável gerencia presença, mas não apaga nem edita o aluno
  perform pg_temp.as_user(c);
  insert into schedule_overrides (student_id, date, direction, attending, created_by) values (s, current_date + 5, 'to_home', false, c);
  select count(*) into n from schedule_overrides where student_id = s;
  perform pg_temp.check('co-responsável altera presença', n = 1);
  perform pg_temp.as_user(c);
  delete from students where id = s; get diagnostics n = row_count;
  perform pg_temp.check('co-responsável não apaga o aluno', n = 0);
  perform pg_temp.as_user(c);
  update students set name = 'hack' where id = s; get diagnostics n = row_count;
  perform pg_temp.check('co-responsável não edita o aluno', n = 0);

  -- vê o perfil do dono e lista os responsáveis
  perform pg_temp.as_user(c);
  select count(*) into n from profiles where id = o;
  perform pg_temp.check('co-responsável vê o perfil do dono', n = 1);
  select count(*) into n from list_guardians(s);
  perform pg_temp.check('lista 2 responsáveis', n = 2);

  -- estranho continua sem acesso
  perform pg_temp.as_user(x);
  select count(*) into n from students;
  perform pg_temp.check('estranho não vê o aluno', n = 0);
  perform pg_temp.as_user(x);
  failed := false;
  begin perform list_guardians(s); exception when others then failed := true; end;
  perform pg_temp.check('estranho não lista responsáveis', failed);

  -- avisos chegam aos dois responsáveis
  reset role;
  insert into trips (id, van_id, date, direction, status) values ('00000000-0000-0000-0000-0000000e0071', '00000000-0000-0000-0000-0000000e00a1', current_date, 'to_school', 'in_progress');
  insert into trip_stops (trip_id, student_id, position) values ('00000000-0000-0000-0000-0000000e0071', s, 1);
  select count(*) into n from notifications where user_id in (o, c) and title = 'Viagem iniciada';
  perform pg_temp.check('aviso de viagem chega aos dois responsáveis', n = 2);

  -- remoção: dono remove co-responsável; dono não pode ser removido
  perform pg_temp.as_user(o);
  failed := false;
  begin perform remove_guardian(s, o); exception when others then failed := true; end;
  perform pg_temp.check('dono não pode ser removido', failed);
  perform pg_temp.as_user(x);
  failed := false;
  begin perform remove_guardian(s, c); exception when others then failed := true; end;
  perform pg_temp.check('estranho não remove responsável', failed);
  perform pg_temp.as_user(o);
  perform remove_guardian(s, c);
  perform pg_temp.as_user(c);
  select count(*) into n from students;
  perform pg_temp.check('removido perde o acesso', n = 0);

  -- motorista continua vendo o aluno
  perform pg_temp.as_user(d);
  select count(*) into n from students where id = s;
  perform pg_temp.check('motorista vê o aluno da van', n = 1);
end $$;
select name, ok from results order by ok, name;
rollback;
