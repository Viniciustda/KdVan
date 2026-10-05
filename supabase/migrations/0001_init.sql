-- Transporte Escolar: schema inicial

create type user_role as enum ('guardian', 'driver');
create type trip_direction as enum ('to_school', 'to_home');
create type trip_status as enum ('scheduled', 'in_progress', 'completed', 'cancelled');
create type stop_status as enum ('pending', 'picked_up', 'dropped_off', 'skipped');

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  role user_role not null,
  full_name text not null,
  phone text,
  created_at timestamptz not null default now()
);

create table vans (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references profiles(id),
  name text not null,
  plate text,
  invite_code text unique not null default substr(md5(random()::text), 1, 8)
);

create table schools (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  lat double precision not null,
  lng double precision not null
);

create table students (
  id uuid primary key default gen_random_uuid(),
  guardian_id uuid not null references profiles(id),
  van_id uuid references vans(id),
  school_id uuid references schools(id),
  name text not null,
  home_address text not null,
  home_lat double precision not null,
  home_lng double precision not null,
  -- horário da aula, usado para ordenar/planejar a rota
  school_start time,
  school_end time
);

-- Rotina semanal: 0=domingo .. 6=sábado
create table schedules (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references students(id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  to_school boolean not null default true,
  to_home boolean not null default true,
  unique (student_id, weekday)
);

-- Exceção em um dia específico: o filho não vai (ou vai num dia extra)
create table schedule_overrides (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references students(id) on delete cascade,
  date date not null,
  direction trip_direction,            -- null = os dois sentidos
  attending boolean not null,          -- false = não vai, true = dia extra
  created_by uuid not null references profiles(id),
  created_at timestamptz not null default now(),
  unique (student_id, date, direction)
);

create table trips (
  id uuid primary key default gen_random_uuid(),
  van_id uuid not null references vans(id),
  date date not null,
  direction trip_direction not null,
  status trip_status not null default 'scheduled',
  started_at timestamptz,
  ended_at timestamptz,
  unique (van_id, date, direction)
);

create table trip_stops (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips(id) on delete cascade,
  student_id uuid not null references students(id),
  position int not null,
  status stop_status not null default 'pending',
  eta timestamptz,
  completed_at timestamptz
);

-- Última posição da van (uma linha por van; atualizada em tempo real)
create table van_locations (
  van_id uuid primary key references vans(id) on delete cascade,
  lat double precision not null,
  lng double precision not null,
  heading real,
  speed real,
  updated_at timestamptz not null default now()
);

-- Segurança (RLS)
alter table profiles enable row level security;
alter table vans enable row level security;
alter table students enable row level security;
alter table schedules enable row level security;
alter table schedule_overrides enable row level security;
alter table trips enable row level security;
alter table trip_stops enable row level security;
alter table van_locations enable row level security;
alter table schools enable row level security;

create policy "own profile" on profiles for select using (id = auth.uid());
create policy "schools readable" on schools for select using (auth.uid() is not null);

create policy "driver manages van" on vans for all using (driver_id = auth.uid());
create policy "guardian sees child van" on vans for select using (
  exists (select 1 from students s where s.van_id = vans.id and s.guardian_id = auth.uid())
);

create policy "guardian manages own students" on students for all using (guardian_id = auth.uid());
create policy "driver sees van students" on students for select using (
  exists (select 1 from vans v where v.id = students.van_id and v.driver_id = auth.uid())
);

create policy "guardian manages schedules" on schedules for all using (
  exists (select 1 from students s where s.id = schedules.student_id and s.guardian_id = auth.uid())
);
create policy "driver reads schedules" on schedules for select using (
  exists (select 1 from students s join vans v on v.id = s.van_id
          where s.id = schedules.student_id and v.driver_id = auth.uid())
);

create policy "guardian manages overrides" on schedule_overrides for all using (
  exists (select 1 from students s where s.id = schedule_overrides.student_id and s.guardian_id = auth.uid())
);
create policy "driver reads overrides" on schedule_overrides for select using (
  exists (select 1 from students s join vans v on v.id = s.van_id
          where s.id = schedule_overrides.student_id and v.driver_id = auth.uid())
);

create policy "driver manages trips" on trips for all using (
  exists (select 1 from vans v where v.id = trips.van_id and v.driver_id = auth.uid())
);
create policy "guardian sees trips" on trips for select using (
  exists (select 1 from students s where s.van_id = trips.van_id and s.guardian_id = auth.uid())
);

create policy "driver manages stops" on trip_stops for all using (
  exists (select 1 from trips t join vans v on v.id = t.van_id
          where t.id = trip_stops.trip_id and v.driver_id = auth.uid())
);
create policy "guardian sees own child stops" on trip_stops for select using (
  exists (select 1 from students s where s.id = trip_stops.student_id and s.guardian_id = auth.uid())
);

create policy "driver writes location" on van_locations for all using (
  exists (select 1 from vans v where v.id = van_locations.van_id and v.driver_id = auth.uid())
);
-- Pai só vê a van enquanto há viagem em andamento
create policy "guardian sees live van" on van_locations for select using (
  exists (
    select 1 from trips t join students s on s.van_id = t.van_id
    where t.van_id = van_locations.van_id
      and t.status = 'in_progress'
      and s.guardian_id = auth.uid()
  )
);

alter publication supabase_realtime add table van_locations, trip_stops, schedule_overrides, trips;
