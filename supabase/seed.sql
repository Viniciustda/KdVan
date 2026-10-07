-- Dados de exemplo para o Supabase LOCAL (`supabase start` / `supabase db reset`). Nunca roda na nuvem.
--
-- Contas (senha de todas: senha-local-123):
--   motorista.teste@example.com  → motorista da "Van do Teste" (código de convite cafe1234, ID do motorista ABC123)
--   pai.teste@example.com        → responsável por Ana e Bruno (já na van)
--   mae.teste@example.com        → responsável por Carla (ainda sem van: bom para testar o vínculo)
--
-- No app, coloque EXPO_PUBLIC_DEBUG_PASSWORD=senha-local-123 no app/.env para ter os botões de login rápido.

-- ---------- usuários (o gatilho on_auth_user_created cria o profile a partir dos metadados) ----------
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
       extensions.crypt('senha-local-123', extensions.gen_salt('bf')), now(),
       '{"provider":"email","providers":["email"]}',
       jsonb_build_object('role', u.role, 'full_name', u.name, 'phone', u.phone, 'consent_version', '2026-10-v1'),
       now(), now(), '', '', '', ''
from (values
  ('11111111-1111-1111-1111-111111111111'::uuid, 'motorista.teste@example.com', 'driver',   'Motorista Teste', '11999990002'),
  ('22222222-2222-2222-2222-222222222222'::uuid, 'pai.teste@example.com',       'guardian', 'Pai Teste',       '11999990001'),
  ('33333333-3333-3333-3333-333333333333'::uuid, 'mae.teste@example.com',       'guardian', 'Mãe Teste',       '11999990003')
) as u(id, email, role, name, phone);

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text, jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u
where u.email like '%.teste@example.com';

-- ---------- van, escola e alunos (São Paulo) ----------
insert into vans (id, driver_id, name, plate, invite_code, public_id)
values ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Van do Teste', 'ABC-1D23', 'cafe1234', 'ABC123');

insert into schools (id, name, address, lat, lng, created_by)
values ('bbbbbbbb-0000-0000-0000-000000000001', 'Colégio Teste', 'Avenida Paulista, 1578, Bela Vista, São Paulo',
        -23.5614, -46.6559, '22222222-2222-2222-2222-222222222222');

insert into students (id, guardian_id, van_id, school_id, name, home_address, home_lat, home_lng, school_start, school_end)
values
  ('cccccccc-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'aaaaaaaa-0000-0000-0000-000000000001',
   'bbbbbbbb-0000-0000-0000-000000000001', 'Ana', 'Rua Augusta, 1500, Consolação, São Paulo', -23.5558, -46.6594, '07:30', '12:30'),
  ('cccccccc-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222', 'aaaaaaaa-0000-0000-0000-000000000001',
   'bbbbbbbb-0000-0000-0000-000000000001', 'Bruno Silva', 'Rua Oscar Freire, 900, Jardim Paulista, São Paulo', -23.5640, -46.6720, '07:30', '12:30'),
  ('cccccccc-0000-0000-0000-000000000003', '33333333-3333-3333-3333-333333333333', null,
   'bbbbbbbb-0000-0000-0000-000000000001', 'Carla', 'Praça da República, São Paulo', -23.5432, -46.6426, '07:30', '12:30');

-- rotina: segunda a sexta, ida e volta
insert into schedules (student_id, weekday, to_school, to_home)
select s.id, d, true, true
from students s cross join generate_series(1, 5) as d
where s.id::text like 'cccccccc-%';
