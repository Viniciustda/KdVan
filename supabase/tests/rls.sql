-- Testes das regras de acesso. Roda numa transação e reverte tudo no fim.
-- Uso: supabase db query --linked -f supabase/tests/rls.sql
-- Saída: uma linha por teste (ok = true/false). Qualquer false é falha.
begin;

create temp table results (name text, ok boolean);
grant all on results to authenticated, anon;

-- cria dois usuários "de fora": outro responsável e outro motorista
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000b001', 'outsider.guardian@example.com', '{"role":"guardian","full_name":"Outro Pai"}'),
  ('00000000-0000-0000-0000-00000000d001', 'outsider.driver@example.com',   '{"role":"driver","full_name":"Outro Motorista"}');

insert into vans (id, driver_id, name) values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000d001', 'Van de fora');

-- dados "da vítima" (criados aqui mesmo: a suíte não depende de nenhum dado pré-existente)
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000a001', 'victim.guardian@example.com', '{"role":"guardian","full_name":"Pai Vítima"}'),
  ('00000000-0000-0000-0000-00000000a002', 'victim.driver@example.com',   '{"role":"driver","full_name":"Motorista Vítima"}');
insert into vans (id, driver_id, name) values ('00000000-0000-0000-0000-0000000000a9', '00000000-0000-0000-0000-00000000a002', 'Van vítima');
insert into students (id, guardian_id, van_id, name, home_address, home_lat, home_lng)
  values ('00000000-0000-0000-0000-0000000000a5', '00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-0000000000a9', 'Aluno vítima', 'rua', -23.5, -46.6);
insert into schedules (student_id, weekday) select '00000000-0000-0000-0000-0000000000a5', d from generate_series(0, 6) d;
insert into notifications (user_id, title, body) values ('00000000-0000-0000-0000-00000000a001', 'x', 'y');

create temp table ctx as
  select s.id as student_id, s.guardian_id as g_id, v.driver_id as d_id, v.id as van_id
    from students s join vans v on v.id = s.van_id where s.id = '00000000-0000-0000-0000-0000000000a5';
grant select on ctx to authenticated, anon;

create or replace function pg_temp.as_user(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

create or replace function pg_temp.check(p_name text, p_ok boolean) returns void language plpgsql as $$
begin
  reset role;
  insert into results values (p_name, p_ok);
end $$;

do $$
declare
  c record; n int; failed boolean;
  outg constant uuid := '00000000-0000-0000-0000-00000000b001';
  outd constant uuid := '00000000-0000-0000-0000-00000000d001';
begin
  select * into c from ctx;

  -- 1. responsável de fora não vê alunos / rotina / avisos do outro
  perform pg_temp.as_user(outg);
  select count(*) into n from students;                     perform pg_temp.check('outro pai não vê alunos', n = 0);
  perform pg_temp.as_user(outg);
  select count(*) into n from schedules;                    perform pg_temp.check('outro pai não vê rotinas', n = 0);
  perform pg_temp.as_user(outg);
  select count(*) into n from notifications;                perform pg_temp.check('outro pai não vê avisos alheios', n = 0);
  perform pg_temp.as_user(outg);
  select count(*) into n from trips;                        perform pg_temp.check('outro pai não vê viagens', n = 0);
  perform pg_temp.as_user(outg);
  select count(*) into n from van_locations;                perform pg_temp.check('outro pai não vê posição de van', n = 0);
  perform pg_temp.as_user(outg);
  select count(*) into n from vans where id = c.van_id;     perform pg_temp.check('outro pai não vê a van alheia', n = 0);
  perform pg_temp.as_user(outg);
  select count(*) into n from profiles where id in (c.g_id, c.d_id); perform pg_temp.check('outro pai não vê perfis alheios', n = 0);

  -- 2. não consegue alterar presença do filho alheio
  perform pg_temp.as_user(outg);
  failed := false;
  begin
    insert into schedule_overrides (student_id, date, direction, attending, created_by)
    values (c.student_id, current_date + 30, 'to_school', false, outg);
  exception when others then failed := true; end;
  perform pg_temp.check('outro pai não cria exceção para filho alheio', failed);

  -- 3. não consegue vincular filho alheio nem usar RPCs internas
  perform pg_temp.as_user(outg);
  perform pg_temp.check('vincular com código inválido devolve nulo', link_student_to_van(c.student_id, 'xxxxxxxx') is null);
  -- após 10 erros, bloqueia
  perform pg_temp.as_user(outg);
  for n in 1..9 loop perform link_student_to_van(c.student_id, 'yyyyyyy' || n); end loop;
  failed := false;
  begin perform link_student_to_van(c.student_id, 'zzzzzzzz'); exception when others then failed := true; end;
  perform pg_temp.check('10 tentativas erradas bloqueiam novas', failed);
  perform pg_temp.as_user(outg);
  failed := false;
  begin perform send_notification(c.g_id, 'x', 'y'); exception when others then failed := true; end;
  perform pg_temp.check('usuário não pode chamar send_notification', failed);
  perform pg_temp.as_user(outg);
  failed := false;
  begin perform start_trip(c.van_id, current_date, 'to_school'); exception when others then failed := true; end;
  perform pg_temp.check('pai não inicia viagem', failed);

  -- 4. motorista de fora não vê alunos nem roster da van alheia
  perform pg_temp.as_user(outd);
  select count(*) into n from students;                     perform pg_temp.check('outro motorista não vê alunos alheios', n = 0);
  perform pg_temp.as_user(outd);
  failed := false;
  begin perform roster_for(c.van_id, current_date); exception when others then failed := true; end;
  perform pg_temp.check('outro motorista não lê roster alheio', failed);
  perform pg_temp.as_user(outd);
  failed := false;
  begin perform start_trip(c.van_id, current_date, 'to_home'); exception when others then failed := true; end;
  perform pg_temp.check('outro motorista não inicia viagem alheia', failed);
  perform pg_temp.as_user(outd);
  failed := false;
  begin update van_locations set lat = 0 where van_id = c.van_id; get diagnostics n = row_count; failed := n = 0; exception when others then failed := true; end;
  perform pg_temp.check('outro motorista não altera posição alheia', failed);

  -- 5. os donos continuam enxergando o que é deles
  perform pg_temp.as_user(c.g_id);
  select count(*) into n from students where id = c.student_id; perform pg_temp.check('pai vê o próprio filho', n = 1);
  perform pg_temp.as_user(c.d_id);
  select count(*) into n from students where id = c.student_id; perform pg_temp.check('motorista vê aluno da sua van', n = 1);
  perform pg_temp.as_user(c.g_id);
  select count(*) into n from profiles where id = c.d_id;       perform pg_temp.check('pai vê o motorista da van do filho', n = 1);

  -- 6. posição só aparece com viagem em andamento
  reset role;
  update trips set status = 'completed' where van_id = c.van_id;
  perform pg_temp.as_user(c.g_id);
  reset role;
  insert into van_locations (van_id, lat, lng) values (c.van_id, -23.5, -46.6) on conflict (van_id) do update set lat = excluded.lat;
  perform pg_temp.as_user(c.g_id);
  select count(*) into n from van_locations where van_id = c.van_id; perform pg_temp.check('pai não vê van sem viagem em andamento', n = 0);
  reset role;
  insert into trips (van_id, date, direction, status) values (c.van_id, current_date + 1, 'to_school', 'in_progress');
  insert into van_locations (van_id, lat, lng) values (c.van_id, -23.5, -46.6) on conflict (van_id) do update set lat = excluded.lat;
  perform pg_temp.as_user(c.g_id);
  select count(*) into n from van_locations where van_id = c.van_id; perform pg_temp.check('pai vê a van com viagem em andamento', n = 1);

  -- 6b. edição do próprio perfil: nome pode, papel não, perfil alheio não
  perform pg_temp.as_user(outg);
  update profiles set full_name = 'Novo Nome' where id = outg; get diagnostics n = row_count;
  perform pg_temp.check('pai edita o próprio nome', n = 1);
  perform pg_temp.as_user(outg);
  failed := false;
  begin update profiles set role = 'driver' where id = outg; get diagnostics n = row_count; failed := n = 0; exception when others then failed := true; end;
  perform pg_temp.check('pai não vira motorista', failed);
  perform pg_temp.as_user(outg);
  update profiles set full_name = 'hack' where id = c.g_id; get diagnostics n = row_count;
  perform pg_temp.check('pai não edita perfil alheio', n = 0);

  -- 7. anônimo não vê nada
  reset role;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  execute 'set local role anon';
  failed := false;
  begin select count(*) into n from students; failed := n = 0; exception when others then failed := true; end;
  perform pg_temp.check('anônimo não vê alunos (erro ou vazio)', failed);
  failed := false;
  begin perform start_trip(c.van_id, current_date, 'to_school'); exception when others then failed := true; end;
  perform pg_temp.check('anônimo não executa RPCs', failed);
end $$;

reset role;
select name, ok from results order by ok, name;
rollback;
