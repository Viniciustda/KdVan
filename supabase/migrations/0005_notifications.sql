create extension if not exists pg_net with schema extensions;

create table push_tokens (
  token text primary key,
  user_id uuid not null references profiles(id) on delete cascade,
  updated_at timestamptz not null default now()
);

create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  title text not null,
  body text not null,
  data jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on notifications (user_id, created_at desc);

alter table push_tokens enable row level security;
alter table notifications enable row level security;
create policy "own tokens" on push_tokens for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own notifications read" on notifications for select using (user_id = auth.uid());
create policy "own notifications update" on notifications for update using (user_id = auth.uid());

alter publication supabase_realtime add table notifications;

-- Grava o aviso e dispara o push (Expo) para os aparelhos do usuário
create or replace function send_notification(p_user uuid, p_title text, p_body text, p_data jsonb default null)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare v_tokens jsonb;
begin
  insert into notifications (user_id, title, body, data) values (p_user, p_title, p_body, p_data);
  select coalesce(jsonb_agg(jsonb_build_object(
           'to', token, 'title', p_title, 'body', p_body, 'sound', 'default', 'data', coalesce(p_data, '{}'::jsonb))), '[]'::jsonb)
    into v_tokens from push_tokens where user_id = p_user;
  if jsonb_array_length(v_tokens) > 0 then
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      body := v_tokens,
      headers := '{"Content-Type":"application/json"}'::jsonb);
  end if;
exception when others then
  null; -- falha no push nunca pode quebrar a operação principal
end $$;

-- Avisos para o pai quando a parada muda de estado
create or replace function notify_guardian_on_stop() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_name text; v_guardian uuid; v_dir trip_direction; v_title text; v_body text;
begin
  select s.name, s.guardian_id into v_name, v_guardian from students s where s.id = new.student_id;
  select direction into v_dir from trips where id = new.trip_id;

  if tg_op = 'INSERT' then
    if new.status = 'pending' then
      perform send_notification(v_guardian, 'Van a caminho',
        'A van iniciou a ida e ' || v_name || ' é uma das paradas.', jsonb_build_object('student_id', new.student_id));
    end if;
    return new;
  end if;

  if new.status is not distinct from old.status then return new; end if;

  if new.status = 'picked_up' and v_dir = 'to_school' then
    v_title := v_name || ' foi buscado(a)'; v_body := 'Está a caminho da escola.';
  elsif new.status = 'dropped_off' and v_dir = 'to_school' then
    v_title := v_name || ' chegou na escola'; v_body := 'Entrega confirmada pelo motorista.';
  elsif new.status = 'dropped_off' and v_dir = 'to_home' then
    v_title := v_name || ' chegou em casa'; v_body := 'Entrega confirmada pelo motorista.';
  elsif new.status = 'skipped' then
    v_title := v_name || ' não vai nesta viagem'; v_body := 'A parada foi removida da rota.';
  else
    return new;
  end if;
  perform send_notification(v_guardian, v_title, v_body, jsonb_build_object('student_id', new.student_id));
  return new;
end $$;

create trigger trip_stop_notify
  after insert or update of status on trip_stops
  for each row execute function notify_guardian_on_stop();

-- Aviso para o motorista quando um pai muda a presença
create or replace function notify_driver_on_override() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_name text; v_driver uuid; v_when text;
begin
  select s.name, v.driver_id into v_name, v_driver
    from students s join vans v on v.id = s.van_id where s.id = new.student_id;
  if v_driver is null then return new; end if;
  v_when := case when new.date = current_date then 'hoje' else to_char(new.date, 'DD/MM') end;
  perform send_notification(v_driver,
    case when new.attending then v_name || ' vai ' || v_when else v_name || ' não vai ' || v_when end,
    case when new.direction = 'to_school' then 'Ida' else 'Volta' end || ' · aviso do responsável.',
    jsonb_build_object('student_id', new.student_id));
  return new;
end $$;

create trigger override_notify_driver
  after insert or update of attending on schedule_overrides
  for each row execute function notify_driver_on_override();
