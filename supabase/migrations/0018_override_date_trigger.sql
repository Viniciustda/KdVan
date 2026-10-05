-- Troca a CHECK não-imutável (current_date) por um gatilho, que não atrapalha restauração de backup.
alter table schedule_overrides drop constraint overrides_date_range;

create or replace function private.validate_override_date() returns trigger
language plpgsql set search_path = public, private as $$
begin
  if new.date < private.local_today() - 7 or new.date > private.local_today() + 400 then
    raise exception 'Data fora do intervalo permitido';
  end if;
  return new;
end $$;
revoke execute on function private.validate_override_date() from public, anon, authenticated;

create trigger override_date_valid
  before insert or update of date on schedule_overrides
  for each row execute function private.validate_override_date();
