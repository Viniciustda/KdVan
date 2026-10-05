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
- Marca embarque e desembarque; o GPS é enviado enquanto o app está aberto (segundo plano: pendente).

## Modelo de dados
Ver [supabase/migrations/0001_init.sql](supabase/migrations/0001_init.sql). A presença do dia é calculada assim: `schedules` (rotina semanal) + `schedule_overrides` (exceções por data). A viagem gera `trip_stops` a partir disso.

## Status
- [x] Login e perfis (pai/motorista), vínculo da van por código de convite.
- [x] Cadastro de van/escola e de filho (endereço geocodificado via Nominatim), rotina semanal.
- [x] "Não vai hoje", dias específicos e dias extras; o motorista vê a mudança em tempo real.
- [x] Rota otimizada (OSRM) recalculada automaticamente quando uma parada some; mapa Leaflet/OSM.
- [x] Posição da van ao vivo para o pai; status do filho (buscado, a caminho, chegou).
- [ ] GPS em segundo plano (exige development build com expo-task-manager).
- [ ] Notificações push (buscado, chegou, van próxima).
- [ ] Várias escolas por van, histórico de viagens, provedor de rotas pago em produção.

## Rodando
```bash
cd app && npm install && cp .env.example .env  # preencha as chaves do Supabase
npx expo start
```

Migrations: `supabase link --project-ref <ref> && supabase db push`.

Sem GPS (ex.: no navegador), use o botão **Simular GPS** na tela da viagem.
