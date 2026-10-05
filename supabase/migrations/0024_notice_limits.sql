-- Limites anti-spam das mensagens do motorista aos responsáveis
create table trip_notices (
  id bigint generated always as identity primary key,
  trip_id uuid not null references trips(id) on delete cascade,
  at timestamptz not null default now()
);
create index on trip_notices (trip_id, at desc);
alter table trip_notices enable row level security; -- sem policies: só via função

create or replace function notify_trip_guardians(p_trip uuid, p_message text)
returns int language plpgsql security definer set search_path = public, private, extensions as $$
declare r record; n int := 0;
begin
  if not is_driver_of_trip(p_trip) then raise exception 'Sem acesso'; end if;
  if length(trim(coalesce(p_message, ''))) = 0 or length(p_message) > 200 then
    raise exception 'Mensagem inválida';
  end if;
  if (select count(*) from trip_notices where trip_id = p_trip) >= 6 then
    raise exception 'Limite de avisos desta viagem atingido';
  end if;
  insert into trip_notices (trip_id) values (p_trip);
  for r in select distinct g.guardian_id from trip_stops ts join student_guardians g on g.student_id = ts.student_id
            where ts.trip_id = p_trip and ts.status in ('pending', 'picked_up') loop
    perform private.send_notification(g.guardian_id, 'Aviso do motorista', trim(p_message));
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function notify_trip_guardians(uuid, text) from public, anon;
grant execute on function notify_trip_guardians(uuid, text) to authenticated;

-- Cancelamento do dia: só avisa quando é novo ou muda o motivo (repetir o toque não reenvia)
create or replace function set_van_closure(p_van uuid, p_date date, p_closed boolean, p_reason text default null)
returns int language plpgsql security definer set search_path = public, private, extensions as $$
declare r record; n int := 0; v_msg text; v_reason text; v_prev record;
begin
  if not is_driver_of_van(p_van) then raise exception 'Sem acesso'; end if;
  if p_date < private.local_today() then raise exception 'Data no passado'; end if;

  if not p_closed then
    delete from van_closures where van_id = p_van and date = p_date;
    return 0;
  end if;

  v_reason := nullif(trim(coalesce(p_reason, '')), '');
  select * into v_prev from van_closures where van_id = p_van and date = p_date;
  if found and v_prev.reason is not distinct from v_reason then return 0; end if;

  insert into van_closures (van_id, date, reason) values (p_van, p_date, v_reason)
  on conflict (van_id, date) do update set reason = excluded.reason;

  delete from trips where van_id = p_van and date = p_date and status in ('scheduled');
  v_msg := 'Não haverá transporte em ' || to_char(p_date, 'DD/MM') || coalesce(': ' || v_reason, '.');
  for r in select distinct g.guardian_id from students s join student_guardians g on g.student_id = s.id where s.van_id = p_van loop
    perform private.send_notification(r.guardian_id, 'Sem transporte', v_msg);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function set_van_closure(uuid, date, boolean, text) from public, anon;
grant execute on function set_van_closure(uuid, date, boolean, text) to authenticated;
