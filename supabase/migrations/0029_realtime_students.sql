-- As telas iniciais assinam mudanças de `students`; sem a tabela na publicação, o canal inteiro deixava de entregar
-- também os outros eventos (ex.: presença alterada pelo responsável).
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'students') then
    alter publication supabase_realtime add table public.students;
  end if;
end $$;
