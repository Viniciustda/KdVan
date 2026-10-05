-- Correção: a variável do laço é r, não g (erro na 0024; pego pelos testes)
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
    perform private.send_notification(r.guardian_id, 'Aviso do motorista', trim(p_message));
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function notify_trip_guardians(uuid, text) from public, anon;
grant execute on function notify_trip_guardians(uuid, text) to authenticated;
