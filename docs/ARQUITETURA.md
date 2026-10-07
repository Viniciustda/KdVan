# Arquitetura

App único (Expo / React Native) com dois perfis, **responsável** e **motorista**, sobre o Supabase
(Postgres + Auth + Realtime). Não há servidor próprio: a segurança está nas regras do banco.

```
app/ (Expo Router)                     supabase/
  src/app/(auth)   login, cadastro       migrations/   schema, RLS, RPCs, gatilhos (append-only)
  src/app/guardian telas do responsável  tests/        suítes SQL das regras de acesso
  src/app/driver   telas do motorista    seed.sql      dados de exemplo do banco local
  src/lib          regras puras + infra  config.toml   configuração do projeto (CLI)
  src/components   ui/ (design system), guardian/, driver/, mapa
```

Como rodar, testar e publicar: [DESENVOLVIMENTO.md](DESENVOLVIMENTO.md).

## Modelo de dados (resumo)
- `profiles` (papel `guardian`/`driver`) ← criado por gatilho no cadastro.
- `vans` (1 por motorista, `invite_code`) · `schools` · `students` (dono = quem cadastrou, escola própria).
- `student_guardians`: todos os responsáveis de um aluno (o dono + convidados via `student_invites`).
- Presença do dia = `schedules` (rotina semanal) + `schedule_overrides` (exceção por data e sentido).
- `trips` (van, dia, sentido) → `trip_stops` (aluno, ordem de busca e de entrega, ETAs, status).
- `van_locations`: última posição da van (uma linha por van; apagada ao finalizar a viagem).
- `notifications` + `push_tokens`; `code_attempts` (limite de tentativas de código); `client_errors` (falhas do app, só escrita).
- `van_closures`: dia sem transporte. `schedule_overrides` também guarda o local alternativo do dia (copiado para `trip_stops`).
- `profiles.consented_at/consent_version`: aceite dos termos.
- Aluno cadastrado pelo motorista: `students.guardian_id` nulo + `claim_code` + contato informado; o motorista edita/apaga e controla a presença (`driver_set_attendance`) até o responsável resgatar o código (`redeem_code`), quando vira o dono.

## Ciclo de uma viagem
Cada parada: `pending → picked_up → dropped_off` (ou `skipped`), igual nos dois sentidos.
Ida = busca em casa, entrega na escola. Volta = busca na escola, entrega em casa.
1. Motorista chama `start_trip` → cria paradas só para quem vai (regra `student_attends`).
2. O app planeja em **duas fases** (`lib/route.ts`): todas as buscas (otimizadas), depois as entregas
   (na ordem do horário das escolas, se todos tiverem horário; senão otimizadas). Grava `position`/`eta`/
   `drop_position`/`dropoff_eta` nas paradas.
3. Se o responsável muda a presença com a viagem em andamento, um gatilho (`sync_stops_on_override`)
   marca/devolve a parada; o motorista recebe por Realtime e a rota é recalculada.
4. Gatilhos geram avisos (`notify_*`): buscado, chegou, van chegando (<400 m), cancelamento.
5. `finish_trip` **nunca confirma entrega**: quem ficou pendente/a bordo gera alerta aos responsáveis ("viagem encerrada sem confirmação"), o app pede confirmação ao motorista, e a localização é apagada.
6. Um agendador (pg_cron, 15 min) encerra viagens abertas há mais de 6 h e apaga posições antigas.

## Segurança
- RLS em todas as tabelas; helpers em `private.*` (não expostos pela API) evitam recursão entre políticas.
- RPCs `security definer` sempre validam `auth.uid()`; `anon` não executa nada.
- Só `anon key` no app. Exclusão de conta em cascata (`delete_my_account`).
- Testes: `supabase/tests/*.sql` (rls, privacy, coguardians) rodam em transação revertida.

## App
- `lib/useRealtime.ts` assina `postgres_changes` (respeita RLS) e recarrega quando a rede volta.
- `lib/network.ts` detecta queda/volta da conexão pelas próprias requisições; `OfflineBanner` avisa.
- `lib/outbox.ts` guarda embarque/entrega feitos sem sinal e envia depois (com `overlay` na tela).
- Mapa: Leaflet dentro de WebView (iOS/Android) ou iframe (web) — mesma página HTML (`mapHtml.ts`).
- GPS: `expo-location`; em segundo plano via `expo-task-manager` (só em build nativo).
- Regras puras (presença, rota, datas, outbox) têm testes em `src/lib/__tests__`.

## Convenções
- Migrations são append-only; rode `npm run db:test` (8 suítes SQL) depois de cada uma.
- `npm run check` (tipos + lint + testes) antes de commitar; o CI repete e ainda roda as suítes SQL e o e2e.
