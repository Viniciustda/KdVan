-- Resumo dos últimos 7 dias da van, por dia (para o painel do motorista)
create or replace function van_week_summary(p_van uuid)
returns table (day date, trips_done int, delivered int, skipped int, not_confirmed int)
language plpgsql stable security definer set search_path = public, private, extensions as $$
begin
  if not is_driver_of_van(p_van) then raise exception 'Sem acesso'; end if;
  return query
    select d::date,
           coalesce(count(distinct t.id) filter (where t.status = 'completed'), 0)::int,
           coalesce(count(ts.id) filter (where ts.status = 'dropped_off'), 0)::int,
           coalesce(count(ts.id) filter (where ts.status = 'skipped'), 0)::int,
           coalesce(count(ts.id) filter (where t.status = 'completed' and ts.status in ('pending', 'picked_up')), 0)::int
      from generate_series(private.local_today() - 6, private.local_today(), interval '1 day') d
      left join trips t on t.van_id = p_van and t.date = d::date
      left join trip_stops ts on ts.trip_id = t.id
     group by d order by d;
end $$;
revoke execute on function van_week_summary(uuid) from public, anon;
grant execute on function van_week_summary(uuid) to authenticated;
