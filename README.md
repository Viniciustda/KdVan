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
- Lista de alunos da van: o pai entra pelo código de convite ou envia um pedido pelo ID do motorista, que aceita ou recusa.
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
- [x] Avisos no app e push (buscado, chegou, van chegando, pai cancelou) — o push exige development build + `eas init`.
- [x] GPS em segundo plano implementado (expo-task-manager); só testável em development build.
- [x] Várias escolas por van: cada aluno tem a sua; rota em duas fases (buscas, depois entregas) respeitando o horário das escolas.
- [x] Vários responsáveis por filho (convite de uso único, 7 dias; só o principal edita/remove).
- [x] Motorista sem sinal: embarques/entregas ficam numa fila local e são enviados quando a conexão volta.
- [x] Dia sem transporte (motorista cancela e avisa todos), local diferente por dia (ex.: casa dos avós) que muda a rota.
- [x] Recuperação de senha, Termos de Uso e Política de Privacidade com aceite registrado (LGPD), relatório de falhas do app.
- [x] Quem cadastra o aluno é o responsável; ele entra na van pelo código de convite (direto) ou pelo ID do motorista (pedido que o motorista aceita ou recusa) e por link de convite.
- [x] Resumo dos últimos 7 dias para o motorista (viagens, entregas, ausências, alertas).
- [x] Preferências de aviso (tipos e horário de silêncio), resumo da viagem com horários reais, chegada assistida, "faltam N paradas", van editável com código regenerável.
- [x] Histórico de viagens, configurações e exclusão de conta (LGPD); a localização é apagada ao fim da viagem.
- [ ] Provedor de rotas/geocodificação pago em produção.

## Testar no celular com GPS em segundo plano e push
Expo Go não suporta GPS em segundo plano nem push em todas as plataformas. Para isso, gere um development build:
```bash
npm i -g eas-cli && cd app
eas login && eas init          # cria o projectId (necessário para o push)
eas build --profile development --platform ios   # ou android
```

## Testes
Banco (133 verificações em 7 arquivos, revertidas no fim): `bash supabase/tests/run.sh --linked` (ou `--local` com `supabase start`). E2E (Playwright, 2 sessões: motorista + responsável): `cd app && npm run e2e`. O CI (GitHub Actions) roda tipos e testes do app a cada push.

`cd app && npm test` (regra de presença e planejamento de rota).

Arquitetura: [docs/ARQUITETURA.md](docs/ARQUITETURA.md) · Produção: [docs/PRODUCAO.md](docs/PRODUCAO.md) · Operação: [docs/RUNBOOK.md](docs/RUNBOOK.md) · Guias: [motorista](docs/GUIA-MOTORISTA.md), [responsável](docs/GUIA-RESPONSAVEL.md).

## Rodando
```bash
cd app && npm install && cp .env.example .env  # preencha as chaves do Supabase
npx expo start
```

Migrations: `supabase link --project-ref <ref> && supabase db push`.

Sem GPS (ex.: no navegador), use o botão **Simular GPS (teste)**, visível só em desenvolvimento.
