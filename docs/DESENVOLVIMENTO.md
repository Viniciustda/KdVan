# Guia de desenvolvimento

Tudo o que você precisa para rodar, testar, mudar e publicar o app. Se for seu primeiro dia, siga as
seções 1 a 3 na ordem: em uns 15 minutos o app estará rodando no seu computador com dados de exemplo.

- [1. O projeto em 1 minuto](#1-o-projeto-em-1-minuto)
- [2. Instalar as ferramentas](#2-instalar-as-ferramentas)
- [3. Rodar pela primeira vez](#3-rodar-pela-primeira-vez)
- [4. Rodar em cada plataforma](#4-rodar-em-cada-plataforma)
- [5. Onde fica cada coisa](#5-onde-fica-cada-coisa)
- [6. Interface: componentes e regras](#6-interface-componentes-e-regras)
- [7. Testar à mão os fluxos principais](#7-testar-à-mão-os-fluxos-principais)
- [8. Testes automáticos](#8-testes-automáticos)
- [9. Banco de dados e migrations](#9-banco-de-dados-e-migrations)
- [10. Build e publicação](#10-build-e-publicação)
- [11. Dia a dia: do código ao merge](#11-dia-a-dia-do-código-ao-merge)
- [12. Problemas comuns](#12-problemas-comuns)

---

## 1. O projeto em 1 minuto

App de van escolar com **dois perfis no mesmo app**:

- **Responsável**: cadastra o filho, coloca na van (código ou pedido ao motorista), acompanha a van ao vivo
  e avisa "meu filho não vai hoje" com um toque.
- **Motorista**: convida os pais, vê quem vai em cada dia, faz a viagem com rota otimizada e marca embarque
  e entrega. Os pais são avisados na hora.

| Parte | Tecnologia | Pasta |
|---|---|---|
| App (iOS, Android e web) | Expo SDK 57, React Native, TypeScript, Expo Router | `app/` |
| Backend | Supabase: Postgres + Auth + Realtime, regras de acesso (RLS) no banco | `supabase/` |
| Mapa / rota / endereço | Leaflet + OpenStreetMap, OSRM, Nominatim (serviços públicos, só para desenvolvimento) | `app/src/lib`, `app/src/components/Map*` |

**Não há servidor próprio**: o app fala direto com o Supabase, e a segurança está nas políticas RLS e
nas funções do banco. Mais detalhes em [ARQUITETURA.md](ARQUITETURA.md).

Idioma: a interface, os comentários e as mensagens de commit são em **português do Brasil**.

---

## 2. Instalar as ferramentas

Obrigatórias:

| Ferramenta | Para quê | Como instalar (macOS) |
|---|---|---|
| Node.js 22 + npm | rodar o app e os testes | `brew install node@22` (ou nvm/fnm/asdf) |
| Git | código | já vem com o Xcode Command Line Tools |
| Docker Desktop (ou OrbStack) | Supabase local | https://www.docker.com/products/docker-desktop |
| Supabase CLI | banco local, migrations, testes SQL | `brew install supabase/tap/supabase` |

Para rodar no celular/simulador (escolha o que for usar):

| Ferramenta | Para quê |
|---|---|
| Xcode + iOS Simulator | iPhone no Mac (instale pela App Store e abra uma vez para aceitar a licença) |
| Android Studio + um emulador | Android |
| App **Expo Go** no celular | rodar no seu aparelho sem build (App Store / Play Store) |

Windows/Linux funcionam para web e Android; os comandos são os mesmos (use WSL para os scripts `.sh`).

Confira:
```bash
node -v        # v22.x
supabase -v    # 2.x
docker info    # deve responder sem erro
```

---

## 3. Rodar pela primeira vez

### 3.1 Baixar e instalar dependências
```bash
git clone git@github.com:Viniciustda/Transporte-Escolar.git
cd Transporte-Escolar/app
npm ci
```

### 3.2 Escolher o backend

**Opção A, recomendada: Supabase local (no seu Docker).** Você tem um banco só seu, com dados de
exemplo, e pode apagar e recriar quando quiser.
```bash
cd ..                          # raiz do repositório
bash scripts/dev-local.sh      # 1ª vez baixa as imagens do Docker (alguns minutos)
```
O script sobe o Supabase, aplica todas as migrations, roda `supabase/seed.sql` e gera `app/.env.local`
(que aponta o app para o banco local). No fim ele mostra os endereços e as contas de teste.

**Opção B: Supabase de desenvolvimento na nuvem** (compartilhado com o time).
```bash
cd app
cp .env.example .env           # preencha EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_ANON_KEY
```
Peça a URL, a chave `anon` e as contas de teste a quem cuida do projeto. Nunca use a chave `service_role`
no app.

> Se existir `app/.env.local`, ele tem prioridade sobre `app/.env`. Para voltar da opção A para a B,
> apague `app/.env.local` e reinicie o Expo com `-c`.

### 3.3 Abrir o app
```bash
cd app
npx expo start -c
```
No terminal do Expo, aperte:
- `w` → abre no navegador (o jeito mais rápido de começar)
- `i` → abre no simulador do iPhone (via Expo Go)
- `a` → abre no emulador Android

### 3.4 Entrar
Na tela de login aparecem botões **"Entrar como motorista / pai / mãe"** (só em desenvolvimento, quando
`EXPO_PUBLIC_DEBUG_PASSWORD` está definido). Com o banco local, as contas do seed são:

| Conta | Senha | O que tem |
|---|---|---|
| `motorista.teste@example.com` | `senha-local-123` | "Van do Teste", código de convite `cafe1234`, ID do motorista `ABC123` |
| `pai.teste@example.com` | `senha-local-123` | Ana e Bruno, já na van |
| `mae.teste@example.com` | `senha-local-123` | Carla, ainda **sem van** (para testar o vínculo) |

Dica: abra o motorista num navegador e o pai numa janela anônima. Tudo atualiza em tempo real entre os dois.

---

## 4. Rodar em cada plataforma

| Onde | Como | Observações |
|---|---|---|
| Navegador | `npx expo start` → `w` | Sem GPS real: use **Simular GPS (teste)** na tela da viagem. Sem push. |
| Simulador iOS | `npx expo start` → `i` | Abre no Expo Go. Ligar para um número mostra um aviso (o simulador não tem telefone). |
| Emulador Android | `npx expo start` → `a` | Com banco local, rode `bash scripts/dev-local.sh --lan` (o emulador não enxerga `127.0.0.1` do Mac). |
| Celular físico | `npx expo start` e leia o QR code com o Expo Go | Mesma rede Wi-Fi. Com banco local, use `--lan` no script. |
| App compilado (sem Expo Go) | `npm run ios` / `npm run android` | Veja [10.0](#100-compilar-no-seu-computador-simuladoremulador). |
| GPS em segundo plano e push | precisa de **development build** (o Expo Go não suporta) | Veja [10.1](#101-development-build-gps-em-segundo-plano-e-push). |

Atalhos úteis no terminal do Expo: `r` recarrega, `j` abre o depurador, `m` abre o menu de dev no aparelho,
`shift+m` mostra mais ferramentas.

---

## 5. Onde fica cada coisa

```
app/
  src/app/                 TELAS (cada arquivo é uma rota do Expo Router)
    (auth)/                login, cadastro, esqueci a senha
    guardian/              responsável: início, filho/[id], adicionar filho, avisos, configurações
    driver/                motorista: início, trip/[id] (viagem), trip-summary/[id], avisos, configurações
    join.tsx               link de convite da van (transporteescolar://join?code=…)
    _layout.tsx            raiz: tema, avisos (toast), login obrigatório, push, erros
  src/components/
    ui/                    componentes visuais básicos (botão, cartão, selo, ícone…) → seção 6
    guardian/, driver/     pedaços das telas de cada perfil
    Map*.tsx, mapHtml.ts   mapa (Leaflet em WebView no celular, iframe na web)
  src/lib/                 regras e dados, sem interface
    attendance.ts          quem vai em cada dia (rotina + exceções)
    route.ts, tripPlan.ts  planejamento da rota (buscas, depois entregas)
    liveStatus.ts          texto/situação da viagem para o responsável
    useChild.ts, useDriverHome.ts, useTrip.ts   carregam os dados de cada tela (com tempo real)
    useLoader.ts, useRealtime.ts                carregamento padrão + assinatura do Realtime
    outbox.ts, network.ts  fila de ações sem sinal e detecção de conexão
    theme.tsx              cores (claro/escuro) e estilos compartilhados
    __tests__/             testes das regras
  e2e/                     testes de ponta a ponta (Playwright, duas sessões)
supabase/
  migrations/              schema, RLS, funções e gatilhos (só se acrescenta, nunca se edita)
  tests/                   suítes SQL (rodam numa transação desfeita no fim)
  seed.sql                 dados de exemplo do banco LOCAL
scripts/dev-local.sh       sobe o Supabase local e aponta o app para ele
docs/                      arquitetura, produção, operação e guias de uso
```

Como uma tela costuma ser montada: o arquivo em `src/app/...` usa um hook de `src/lib` (por exemplo
`useChild`) que busca os dados com `useLoader` e assina o Realtime. A tela só junta componentes de
`src/components`. Regras de negócio ficam em `src/lib`, com testes.

---

## 6. Interface: componentes e regras

Os componentes básicos ficam em `app/src/components/ui/`. **Use sempre estes**, nunca os do React Native
direto, para manter o tema claro/escuro e a acessibilidade:

| Componente | Uso |
|---|---|
| `Screen` | contêiner de tela (rolagem, teclado, puxar para atualizar) |
| `Text`, `TextInput`, `Field` | textos e campos já com as cores do tema (o `Text` do RN fica preto no modo escuro) |
| `Button` | variantes `primary`, `secondary`, `soft`, `danger`, `dangerSoft`, `ghost`; `icon`, `small`, `loading` |
| `Card` | cartão; `tone="warn" \| "danger" \| "info" \| "ok" \| "quiet"` para destaque |
| `Pill` | selo de situação ("Vai hoje", "Van a caminho") com tom e ícone |
| `Icon`, `IconButton`, `IconCircle` | ícones [Ionicons](https://icons.expo.fyi) (filtre por Ionicons para ver os nomes) |
| `Avatar` | iniciais do nome num círculo colorido |
| `ListRow`, `Section`, `Disclosure` | linha de lista, título de seção e bloco recolhível |
| `Chip`, `ProgressBar`, `ScreenState`, `Skeleton` | opções, progresso, estados vazio/erro/carregando |
| `useToast()` | aviso rápido não bloqueante (`toast.show('Salvo.')`, tons `success`/`info`/`error`) |

Regras:
- **Cores** vêm de `useTheme().colors` (definidas em `lib/theme.tsx`). Nada de cor fixa no componente.
- **Alvo de toque** de no mínimo 44 pt: os componentes já garantem; em `Pressable` próprio, use `HIT`.
- **Acessibilidade**: todo botão sem texto precisa de `accessibilityLabel`. Os testes e o e2e procuram
  elementos pelo nome acessível, então trocar um rótulo pode exigir ajustar o teste.
- **Simples primeiro**: o que é raro fica recolhido (`Disclosure`); a ação principal da tela fica em destaque.
- Abrir telefone ou mapa: use `useLinks()` (`call`, `navigate`), que não quebra em aparelho sem telefone.
- Confirmações destrutivas: `confirmAction()` de `lib/ui.ts`, que funciona na web e no celular.

Para ver uma tela nos dois temas, mude o tema do sistema (simulador: `Cmd+Shift+A`; navegador: DevTools →
Rendering → `prefers-color-scheme`).

---

## 7. Testar à mão os fluxos principais

Com o banco local e as contas do seed:

1. **Vincular um filho** (mãe): abra Carla → "Colocar na van" → digite `cafe1234` → entra direto.
   Teste também o pedido: digite `ABC123`, depois entre como motorista e toque em **Aceitar**.
2. **Aviso de ausência** (pai): no início, toque em **Meu filho não vai hoje** num filho. Na tela do
   motorista (outra janela), a presença muda sozinha.
3. **Viagem** (motorista): **Iniciar viagem** → **Simular GPS (teste)** para a van andar no mapa →
   **Embarcou** em cada aluno → **Entregue**. Com todos entregues, a viagem finaliza sozinha em 8 s.
   O pai vê "Van a caminho", "A caminho da escola" e "Chegou" no cartão do filho, sem abrir nada.
4. **Dia sem transporte** (motorista): "Não vai ter transporte hoje?" → marcar. Os pais são avisados.
5. **Recuperar senha**: "Esqueci minha senha" → o e-mail chega no Mailpit local (endereço mostrado pelo
   script, normalmente http://127.0.0.1:54324).

O banco local fica visível no **Supabase Studio** (normalmente http://127.0.0.1:54323): tabelas, dados e
um editor SQL.

---

## 8. Testes automáticos

| Comando (em `app/`) | O que testa | Quando rodar |
|---|---|---|
| `npm run check` | tipos + lint + testes unitários (o mesmo que o CI faz primeiro) | antes de todo commit |
| `npm test` / `npm run test:watch` | regras (`src/lib/__tests__`) e componentes (`src/components/__tests__`) | enquanto programa |
| `npm run db:test` | 8 suítes SQL, 161 verificações: RLS, privacidade, funcionalidades, desempenho (banco local; usa o `psql` do próprio container, não precisa instalar) | ao mexer no banco |
| `npm run e2e` | Playwright com duas sessões reais: cadastro, ausência em tempo real, viagem completa | antes de abrir PR |

Detalhes:
- Os testes de componentes rodam no navegador simulado (react-native-web + jsdom), sem simulador.
  O Supabase é substituído por um dublê em `src/test/setup.ts`.
- `npm run e2e` exporta a versão web e roda contra o **Supabase do `.env.local` ou `.env`**. Com o banco
  local, nada é afetado; na nuvem, o teste cria contas `e2e.*@example.com` e as apaga no fim.
- Testes SQL contra o projeto da nuvem: `bash supabase/tests/run.sh --linked` (precisa de `supabase link`).
  Cada suíte roda numa transação desfeita no fim.
- Falhou o e2e? Veja o rastro: `npx playwright show-trace test-results/<pasta>/trace.zip`.

---

## 9. Banco de dados e migrations

Regras de ouro:
1. **Migrations só são acrescentadas.** Nunca edite uma que já foi aplicada; crie outra.
2. **RLS em toda tabela nova**, com política explícita. Funções `security definer` validam `auth.uid()`.
3. Tabela que o app escuta em tempo real precisa entrar na publicação `supabase_realtime`
   (há teste em `supabase/tests/features.sql`).

Passo a passo:
```bash
supabase migration new nome_curto            # cria supabase/migrations/<timestamp>_nome_curto.sql
# escreva o SQL
supabase db reset                            # recria o banco local: todas as migrations + seed
cd app && npm run db:test && npm run e2e     # tudo verde?
```
Para aplicar na nuvem (só quem tem acesso):
```bash
supabase link --project-ref <ref-do-projeto>
supabase db push
```

Para mudar os dados de exemplo, edite `supabase/seed.sql` e rode `supabase db reset`. Para parar o
Supabase local: `supabase stop` (os dados ficam; `supabase stop --no-backup` apaga).

---

## 10. Build e publicação

Builds nativos são feitos na nuvem pelo **EAS** (não precisa de Xcode/Android Studio para gerar o
instalável). Perfis em `app/eas.json`:

| Perfil | Para quê |
|---|---|
| `development` | app de desenvolvimento no celular físico (equivale ao Expo Go, mas com GPS em segundo plano e push) |
| `development-simulator` | o mesmo, para o simulador iOS |
| `preview` | versão para testadores (APK no Android; distribuição interna no iOS) |
| `production` | lojas (número de build incrementado automaticamente) |

### 10.0 Compilar no seu computador (simulador/emulador)
Precisa do Xcode (iOS) ou do Android Studio (Android). O backend continua sendo o do `.env`
(nuvem) ou do `.env.local` (banco local); o Metro só entrega o JavaScript.
```bash
cd app
npm run ios          # = npx expo run:ios: gera ios/, instala os pods, compila e abre no simulador
npm run android      # = npx expo run:android: o mesmo para o emulador Android
```
A 1ª compilação leva alguns minutos; as seguintes são incrementais. As pastas `ios/` e `android/` são
geradas (estão no `.gitignore`): **nunca edite à mão**; mude o `app.json` ou um config plugin e rode
`npx expo prebuild --clean`. Para escolher o aparelho: `npx expo run:ios --device "iPhone 17 Pro"`.
Para testar a versão final, sem Metro: `npx expo run:ios --configuration Release`.

> **Xcode 27 / iOS 27**: o SDK exige o ciclo de vida por cenas (UIScene). Isso está ligado em
> `app.json` → `expo-build-properties` → `ios.enableSceneSupport: true` (precisa de Expo ≥ 57.0.23).
> Sem isso, o app compila mas fecha ao abrir com "UIScene life cycle is required". No SDK 58 a opção
> deixa de ser necessária e pode ser removida.

### 10.1 Development build (GPS em segundo plano e push)
```bash
cd app
npx eas-cli@latest login                      # conta Expo com acesso ao projeto
npx eas-cli@latest build --profile development-simulator --platform ios   # ou --profile development / --platform android
# instale o app gerado e depois:
npx expo start --dev-client
```
Só é preciso gerar outro build quando entra uma biblioteca com código nativo ou muda o `app.json`.
Mudanças só de JavaScript chegam pelo `expo start` normalmente.

### 10.2 Versões para testadores e lojas
```bash
npx eas-cli@latest build --profile preview --platform android    # APK para instalar direto
npx eas-cli@latest build --profile production --platform all
npx eas-cli@latest submit --profile production --platform ios     # envia para a App Store Connect
```
Atualização sem passar pela loja (só JavaScript, mesma versão nativa):
```bash
npx eas-cli@latest update --channel preview --message "o que mudou"
```

### 10.3 Web
```bash
cd app && npx expo export -p web     # gera app/dist (estático)
```
Antes de publicar de verdade, leia [PRODUCAO.md](PRODUCAO.md): projeto Supabase separado, provedores
de mapa próprios, SMTP, textos legais, identificador do app.

---

## 11. Dia a dia: do código ao merge

1. Atualize a `main` e crie um branch: `git switch -c feat/nome-curto`.
2. Programe com `npx expo start` aberto e `npm run test:watch` se estiver mexendo em regras.
3. Antes de commitar: `cd app && npm run check`. Mexeu no banco? `npm run db:test`. Mexeu num fluxo? `npm run e2e`.
4. Commits em português, no imperativo e explicando o porquê ("Corrige ligação em aparelho sem telefone").
5. Abra um PR. O **CI** (`.github/workflows/ci.yml`) roda três jobs, todos com Supabase local criado do zero:
   - `app`: tipos, lint, testes unitários e build web
   - `database`: migrations do zero + suítes SQL
   - `e2e`: Playwright contra a versão web
6. Mexeu na interface? Ponha capturas de tela (claro e escuro) no PR.

---

## 12. Problemas comuns

| Sintoma | Solução |
|---|---|
| Tela branca depois de atualizar pacotes ou trocar o `.env` | `npx expo start -c` (limpa o cache do Metro) |
| Compilação iOS falha depois de atualizar o Xcode (ex.: "cannot find type '__ObjC::expo'" em `ExpoModulesJSI`) | os módulos pré-compilados do Expo ficaram para trás: `npx expo install --fix`, depois `rm -rf node_modules && npm ci` e `npx expo prebuild -p ios --clean` |
| App compilado fecha ao abrir: "UIScene life cycle is required" | confira `enableSceneSupport` no `app.json` e rode `npx expo prebuild -p ios --clean` (veja [10.0](#100-compilar-no-seu-computador-simuladoremulador)) |
| "Port 8081 is being used" | outro Expo aberto: feche-o ou aceite outra porta |
| Celular ou emulador Android não conecta no banco local | `bash scripts/dev-local.sh --lan` e reinicie o Expo com `-c` |
| `docker info` falha / `supabase start` trava | abra o Docker Desktop; `supabase stop` e tente de novo |
| Banco local estranho depois de mexer em migrations | `supabase db reset` (recria tudo a partir das migrations + seed) |
| Botões "Entrar como…" não aparecem | falta `EXPO_PUBLIC_DEBUG_PASSWORD` no `.env.local`/`.env` (só funciona em desenvolvimento) |
| Login dá "E-mail ou senha incorretos" no banco local | o seed não rodou: `supabase db reset` |
| Endereço não encontrado / rota aproximada | os serviços públicos (Nominatim/OSRM) limitam o uso; espere um pouco ou configure os seus no `.env` |
| Não chega push / GPS para quando o app vai para o fundo | normal no Expo Go e na web: use um development build ([10.1](#101-development-build-gps-em-segundo-plano-e-push)) |
| `npm run db:test` mostra "0 ok" em tudo | o Supabase local não está rodando: `bash scripts/dev-local.sh` |
| e2e falha só na sua máquina | confira se o `.env.local` aponta para o banco certo e se a porta 8083 está livre |

Ainda travado? Veja também [RUNBOOK.md](RUNBOOK.md) (consultas de diagnóstico) e o histórico do git
(`git log -p -- <arquivo>`), onde os commits explicam o porquê de cada mudança.
