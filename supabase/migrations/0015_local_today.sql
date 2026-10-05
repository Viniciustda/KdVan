-- "Hoje" no fuso do Brasil (o banco roda em UTC; entre 21h e 0h o dia já virou lá).
create or replace function private.local_today() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'America/Sao_Paulo')::date
$$;
grant execute on function private.local_today() to authenticated;

create or replace function private.notify_driver_on_override() returns trigger
language plpgsql security definer set search_path = public, private, extensions as $$
declare v_name text; v_driver uuid; v_when text;
begin
  select s.name, v.driver_id into v_name, v_driver
    from students s join vans v on v.id = s.van_id where s.id = new.student_id;
  if v_driver is null then return new; end if;
  v_when := case when new.date = private.local_today() then 'hoje' else to_char(new.date, 'DD/MM') end;
  perform private.send_notification(v_driver,
    case when new.attending then v_name || ' vai ' || v_when else v_name || ' não vai ' || v_when end,
    case when new.direction = 'to_school' then 'Ida' else 'Volta' end || ' · aviso do responsável.',
    jsonb_build_object('student_id', new.student_id));
  return new;
end $$;
revoke execute on function private.notify_driver_on_override() from public, anon, authenticated;
