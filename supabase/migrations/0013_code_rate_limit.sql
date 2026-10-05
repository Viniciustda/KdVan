-- Limite de tentativas de código (convite de van e de responsável): 10 erros / 15 min por usuário.
-- Código inválido devolve NULL (não lança erro) para que o registro da tentativa não seja desfeito.
create table code_attempts (
  user_id uuid not null references profiles(id) on delete cascade,
  at timestamptz not null default now()
);
create index on code_attempts (user_id, at desc);
alter table code_attempts enable row level security; -- sem policies: só via funções

create or replace function check_code_rate() returns void
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from code_attempts where user_id = auth.uid() and at > now() - interval '15 minutes') >= 10 then
    raise exception 'Muitas tentativas. Tente novamente em alguns minutos.';
  end if;
end $$;
revoke execute on function check_code_rate() from public, anon, authenticated;

create or replace function link_student_to_van(p_student_id uuid, p_code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_van uuid;
begin
  perform check_code_rate();
  select id into v_van from vans where invite_code = lower(trim(p_code));
  if v_van is null then
    insert into code_attempts (user_id) values (auth.uid());
    return null;
  end if;
  update students set van_id = v_van where id = p_student_id and guardian_id = auth.uid();
  if not found then raise exception 'Aluno não encontrado'; end if;
  return v_van;
end $$;

create or replace function accept_guardian_invite(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v record;
begin
  if (select role from profiles where id = auth.uid()) <> 'guardian' then
    raise exception 'Só responsáveis podem aceitar convites';
  end if;
  perform check_code_rate();
  select * into v from student_invites
   where code = lower(trim(p_code)) and used_by is null and expires_at > now() for update;
  if not found then
    insert into code_attempts (user_id) values (auth.uid());
    return null;
  end if;
  insert into student_guardians (student_id, guardian_id) values (v.student_id, auth.uid()) on conflict do nothing;
  update student_invites set used_by = auth.uid() where code = v.code;
  return v.student_id;
end $$;

revoke execute on function link_student_to_van(uuid, text) from public, anon;
revoke execute on function accept_guardian_invite(text) from public, anon;
