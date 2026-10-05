create extension if not exists pg_cron;

-- Núcleo do encerramento (sem checagem de usuário; só chamado por finish_trip e pelo agendador)
create or replace function private.close_trip(p_trip uuid) returns void
language plpgsql security definer set search_path = public, private, extensions as $$
declare v_van uuid; r record; g record;
begin
  update trips set status = 'completed', ended_at = now()
   where id = p_trip and status <> 'completed' returning van_id into v_van;
  if v_van is null then return; end if;

  for r in
    select ts.student_id, ts.status, s.name
      from trip_stops ts join students s on s.id = ts.student_id
     where ts.trip_id = p_trip and ts.status in ('pending', 'picked_up')
  loop
    for g in select guardian_id from student_guardians where student_id = r.student_id loop
      perform private.send_notification(g.guardian_id,
        'Atenção: viagem encerrada sem confirmação',
        case when r.status = 'picked_up'
             then 'A viagem foi encerrada, mas a entrega de ' || r.name || ' não foi confirmada. Entre em contato com o motorista.'
             else 'A viagem foi encerrada sem confirmar o embarque de ' || r.name || '. Entre em contato com o motorista.' end,
        jsonb_build_object('student_id', r.student_id, 'alert', true));
    end loop;
  end loop;

  if not exists (select 1 from trips where van_id = v_van and status = 'in_progress') then
    delete from van_locations where van_id = v_van;
  end if;
end $$;
revoke execute on function private.close_trip(uuid) from public, anon, authenticated;

create or replace function finish_trip(p_trip uuid)
returns void language plpgsql security definer set search_path = public, private, extensions as $$
begin
  if not is_driver_of_trip(p_trip) then raise exception 'Sem acesso'; end if;
  perform private.close_trip(p_trip);
end $$;
revoke execute on function finish_trip(uuid) from public, anon;
grant execute on function finish_trip(uuid) to authenticated;

-- Viagem esquecida aberta (>6 h) é encerrada; posição antiga sem viagem é apagada
create or replace function private.auto_close_stale_trips() returns int
language plpgsql security definer set search_path = public, private, extensions as $$
declare r record; n int := 0;
begin
  for r in select id from trips where status = 'in_progress' and coalesce(started_at, now()) < now() - interval '6 hours' loop
    perform private.close_trip(r.id);
    n := n + 1;
  end loop;
  delete from van_locations vl
   where vl.updated_at < now() - interval '12 hours'
      or not exists (select 1 from trips t where t.van_id = vl.van_id and t.status = 'in_progress');
  return n;
end $$;
revoke execute on function private.auto_close_stale_trips() from public, anon, authenticated;

select cron.schedule('auto-close-stale-trips', '*/15 * * * *', $$select private.auto_close_stale_trips()$$);
