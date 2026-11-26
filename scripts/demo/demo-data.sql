-- Dados da DEMONSTRAÇÃO comercial (vídeos). Só para o Supabase LOCAL; aplicado por scripts/demo/reset.sh.
-- Vila Mariana, São Paulo: endereços reais, pessoas fictícias. Senha de todas as contas: demo-kdvan-2026
--   carlos.demo@example.com   → motorista Carlos Andrade, "Van do Carlos"
--   mariana.demo@example.com  → mãe da Ana (personagem principal dos vídeos)
--   ricardo.demo@example.com, juliana.demo@example.com → pais do Pedro e da Lívia
--
-- Rodar de novo NÃO apaga as contas (os aparelhos continuam logados): só zera viagens, avisos e a posição da van.

do $$
begin
  if exists (select 1 from auth.users where email = 'carlos.demo@example.com') then return; end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  )
  select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
         extensions.crypt('demo-kdvan-2026', extensions.gen_salt('bf')), now(),
         '{"provider":"email","providers":["email"]}',
         jsonb_build_object('role', u.role, 'full_name', u.name, 'phone', u.phone, 'consent_version', '2026-10-v1'),
         now(), now(), '', '', '', ''
  from (values
    ('d0000000-0000-0000-0000-000000000001'::uuid, 'carlos.demo@example.com',  'driver',   'Carlos Andrade', '11987654321'),
    ('d0000000-0000-0000-0000-000000000002'::uuid, 'mariana.demo@example.com', 'guardian', 'Mariana Souza',  '11976543210'),
    ('d0000000-0000-0000-0000-000000000003'::uuid, 'ricardo.demo@example.com', 'guardian', 'Ricardo Lima',   '11965432109'),
    ('d0000000-0000-0000-0000-000000000004'::uuid, 'juliana.demo@example.com', 'guardian', 'Juliana Costa',  '11954321098')
  ) as u(id, email, role, name, phone);

  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  select gen_random_uuid(), u.id, u.id::text, jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
         'email', now(), now(), now()
  from auth.users u where u.email like '%.demo@example.com';

  insert into vans (id, driver_id, name, plate, invite_code, public_id)
  values ('d1000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'Van do Carlos', 'FTR-4B21', 'c0ffee21', 'C4R105');

  insert into schools (id, name, address, lat, lng, created_by)
  values ('d2000000-0000-0000-0000-000000000001', 'Colégio Horizonte', 'Rua Domingos de Morais, 2187, Vila Mariana, São Paulo',
          -23.5892719, -46.6352217, 'd0000000-0000-0000-0000-000000000002')
  on conflict (id) do nothing;

  insert into students (id, guardian_id, van_id, school_id, name, home_address, home_lat, home_lng, school_start, school_end)
  values
    ('d3000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000002', 'd1000000-0000-0000-0000-000000000001',
     'd2000000-0000-0000-0000-000000000001', 'Ana Souza', 'Rua Joaquim Távora, 1000, Vila Mariana, São Paulo', -23.5865538, -46.6420967, '07:30', '12:30'),
    ('d3000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000003', 'd1000000-0000-0000-0000-000000000001',
     'd2000000-0000-0000-0000-000000000001', 'Pedro Lima', 'Rua Sena Madureira, 1000, Vila Mariana, São Paulo', -23.5928977, -46.6375101, '07:30', '12:30'),
    ('d3000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000004', 'd1000000-0000-0000-0000-000000000001',
     'd2000000-0000-0000-0000-000000000001', 'Lívia Costa', 'Rua França Pinto, 600, Vila Clementino, São Paulo', -23.5898193, -46.6484770, '07:30', '12:30');

  -- todos os dias da semana (a demonstração funciona em qualquer dia)
  insert into schedules (student_id, weekday, to_school, to_home)
  select s.id, d, true, true
  from students s cross join generate_series(0, 6) as d
  where s.id::text like 'd3000000-%';
end $$;

-- zera o que muda durante uma gravação
delete from trips where van_id = 'd1000000-0000-0000-0000-000000000001';
delete from van_locations where van_id = 'd1000000-0000-0000-0000-000000000001';
delete from schedule_overrides where student_id::text like 'd3000000-%';
delete from van_closures where van_id = 'd1000000-0000-0000-0000-000000000001';
delete from notifications where user_id::text like 'd0000000-%';
