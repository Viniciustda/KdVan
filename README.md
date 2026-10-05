# Transporte Escolar

App para o transporte escolar por van: o pai acompanha o filho em tempo real e avisa o motorista com um toque; o motorista recebe a rota otimizada e atualizada automaticamente.

## Stack
- **App**: React Native + Expo (TypeScript), em `app/`. Um único app com dois perfis (pai e motorista).
- **Backend**: Supabase (Postgres, Auth, Realtime, RLS), em `supabase/`.
- **Mapas/rota**: a definir (Google Maps / Mapbox Directions + otimização de paradas).

## Fluxos principais
**Pai**
- Vê o mapa com a van em tempo real durante a viagem e o ETA.
- Recebe aviso quando o filho é buscado e quando chega à escola ou em casa.
- Avisa "meu filho não vai hoje" com um toque.
- Vê a rotina semanal e adiciona dias extras (ex.: evento escolar).

**Motorista**
- Lista de alunos da van (vinculados por código de convite).
- Ao iniciar a viagem, a rota é calculada só com os alunos que vão no dia.
- Se um pai cancela durante a viagem, a parada some e a rota é recalculada.
- Marca embarque e desembarque; o GPS é enviado em segundo plano.

## Modelo de dados
Ver [supabase/migrations/0001_init.sql](supabase/migrations/0001_init.sql). A presença do dia é calculada assim: `schedules` (rotina semanal) + `schedule_overrides` (exceções por data). A viagem gera `trip_stops` a partir disso.

## Roadmap
1. Auth e perfis (pai/motorista), vínculo por código de convite.
2. Cadastro de aluno, endereço e rotina semanal.
3. Botão "não vai hoje" e dias extras, com realtime para o motorista.
4. Geração e otimização da rota; mapa do motorista.
5. GPS em segundo plano e mapa ao vivo para o pai.
6. Notificações push (buscado, chegou, van próxima).

## Rodando
```bash
cd app && npm install && npx expo start
```
