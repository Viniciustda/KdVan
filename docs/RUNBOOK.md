# Runbook de operação

Consultas úteis no SQL Editor do Supabase (ou `supabase db query --linked "…"`).

## Saúde
- Falhas recentes do app: `select created_at, platform, app_version, message from client_errors order by created_at desc limit 50;`
- Viagens abertas agora: `select v.name, t.direction, t.started_at from trips t join vans v on v.id = t.van_id where t.status = 'in_progress';`
- Viagens esquecidas serão encerradas sozinhas após 6 h (job `auto-close-stale-trips`, a cada 15 min): `select jobname, schedule, active from cron.job;` e `select * from cron.job_run_details order by start_time desc limit 10;`
- Tentativas de código (abuso): `select user_id, count(*) from code_attempts where at > now() - interval '1 hour' group by 1 order by 2 desc;`

## Incidentes comuns
| Sintoma | Verificar | Ação |
|---|---|---|
| Pais não recebem push | `push_tokens` do usuário; resposta do Expo Push (tickets); permissões do aparelho | Reabrir o app (re-registra o token); conferir `projectId` do EAS e o build (Expo Go não recebe push) |
| Mapa/rota sem resposta | Serviço OSRM/Nominatim configurado (`EXPO_PUBLIC_*_URL`) | O app já usa estimativa local; restabelecer o serviço |
| Tela não atualiza em tempo real | `select tablename from pg_publication_tables where pubname='supabase_realtime';` deve listar notifications, schedule_overrides, students, trip_stops, trips, van_closures, van_locations | `alter publication supabase_realtime add table …` (há teste que cobre isso) |
| Responsável sem acesso ao filho | `student_guardians`; RLS | Reenviar convite; nunca desabilitar RLS |
| Localização “presa” | `select * from van_locations;` | O job apaga posições órfãs; manualmente: `delete from van_locations where van_id = '…'` |

## Mudanças no banco
1. Migration nova em `supabase/migrations/NNNN_nome.sql` (append-only).
2. `bash supabase/tests/run.sh --linked` (ou `--local`) e `cd app && npm run e2e` devem passar.
3. `supabase db push`. O CI repete tudo do zero a cada push (jobs `database` e `e2e`).

## LGPD
- Exclusão de conta: o próprio usuário em Configurações (apaga em cascata). Pedidos manuais: `select delete_my_account()` só funciona como o próprio usuário; para um terceiro, remova `auth.users` pelo painel (cascata equivalente).
- Retenção: localização é apagada ao fim da viagem; `client_errors` não guarda dados de crianças; revise e apague periodicamente (`delete from client_errors where created_at < now() - interval '90 days'`).
