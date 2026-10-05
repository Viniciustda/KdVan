-- Encerrar a viagem NUNCA confirma entrega. Quem ficou sem confirmação gera aviso aos responsáveis.
create or replace function finish_trip(p_trip uuid)
returns void language plpgsql security definer set search_path = public, private, extensions as $$
declare v_van uuid; r record; g record;
begin
  if not is_driver_of_trip(p_trip) then raise exception 'Sem acesso'; end if;

  update trips set status = 'completed', ended_at = now() where id = p_trip returning van_id into v_van;

  for r in
    select ts.student_id, ts.status, s.name, t.direction
      from trip_stops ts join students s on s.id = ts.student_id join trips t on t.id = ts.trip_id
     where ts.trip_id = p_trip and ts.status in ('pending', 'picked_up')
  loop
    for g in select guardian_id from student_guardians where student_id = r.student_id loop
      perform private.send_notification(g.guardian_id,
        'Atenção: viagem encerrada sem confirmação',
        case when r.status = 'picked_up'
             then 'O motorista encerrou a viagem, mas não confirmou a entrega de ' || r.name || '. Entre em contato com o motorista.'
             else 'O motorista encerrou a viagem sem confirmar o embarque de ' || r.name || '. Entre em contato com o motorista.' end,
        jsonb_build_object('student_id', r.student_id, 'alert', true));
    end loop;
  end loop;

  if not exists (select 1 from trips where van_id = v_van and status = 'in_progress') then
    delete from van_locations where van_id = v_van;
  end if;
end $$;
revoke execute on function finish_trip(uuid) from public, anon;
grant execute on function finish_trip(uuid) to authenticated;
