# KdVan

> **Status:** MVP funcional, ainda em desenvolvimento. Veja as [pendências conhecidas](#pendências-conhecidas).

App para o transporte escolar por van. O **responsável** acompanha o filho em tempo real e avisa o
motorista com um toque; o **motorista** recebe a rota otimizada, atualizada sozinha quando alguém não vai.

Um único app (iOS, Android e web) com os dois perfis, feito com **Expo / React Native + TypeScript**
sobre o **Supabase** (Postgres, Auth, Realtime, regras de acesso no banco).

Projeto feito por **Vinicius Trindade** ([@Viniciustda](https://github.com/Viniciustda)), **Brendo** ([@justbrendo](https://github.com/justbrendo)),
**Guilherme Guerra** e **Mateus Gomes**
para a disciplina Empreendimentos em Informática, DCC/UFMG, segundo semestre de 2026.

## Destaques técnicos

- **Segurança no banco:** cada tabela tem regras de acesso (RLS) no Postgres, conferidas por 161 testes SQL. Um
  responsável só vê os próprios filhos, e um motorista só vê os alunos da própria van.
- **Tempo real:** a posição da van e a situação de cada aluno chegam aos pais pelo Supabase Realtime.
- **Rotas:** buscas e entregas em duas fases, respeitando o horário de cada escola, com rota local quando o
  servidor de rotas falha.
- **Sem sinal:** embarques e entregas ficam numa fila no aparelho e são enviados quando a conexão volta.
- **Testes e CI:** testes unitários, de componentes e ponta a ponta (Playwright), todos rodando no GitHub Actions.

## Comece aqui

Primeira vez no projeto? Leia o **[Guia de desenvolvimento](docs/DESENVOLVIMENTO.md)**: instalação,
como rodar em cada plataforma, onde fica cada coisa, testes, banco, build e problemas comuns.

O caminho rápido (precisa de Node 22, Docker e o [Supabase CLI](https://supabase.com/docs/guides/cli)):

```bash
git clone https://github.com/Viniciustda/KdVan.git && cd KdVan
cd app && npm ci && cd ..
bash scripts/dev-local.sh      # banco local com dados de exemplo; gera app/.env.local
cd app && npx expo start -c    # w = navegador · i = simulador iOS · a = Android
```

Na tela de login, use **Entrar como motorista / pai / mãe** (contas de exemplo; senha `senha-local-123`).

## Comandos do dia a dia (em `app/`)

| Comando | O que faz |
|---|---|
| `npx expo start -c` | roda o app (Metro) com cache limpo |
| `npm run check` | tipos + lint + testes unitários (rode antes de commitar) |
| `npm run test:watch` | testes unitários em modo observação |
| `npm run db:test` | 161 verificações SQL de regras de acesso e funcionalidades (banco local) |
| `npm run e2e` | ponta a ponta com Playwright (motorista + responsável em duas sessões) |
| `npm run dev:local` | o mesmo que `bash scripts/dev-local.sh` |

## O que o app faz

**Responsável**
- Cadastra o filho (endereço, escola, dias da semana) e o coloca na van pelo código de convite, pelo link
  enviado pelo motorista ou por um pedido ao ID do motorista.
- Vê no cartão do filho a situação ao vivo ("Van a caminho · em ~8 min", "Chegou na escola às 07:32")
  e o mapa com a van durante a viagem.
- Avisa "meu filho não vai hoje" com um toque, combina dias extras e um local diferente no dia.
- Convida outro responsável para acompanhar junto; recebe avisos (embarque, chegada, van chegando).

**Motorista**
- Convida os pais (código e ID em destaque, compartilhar pelo WhatsApp) e aceita pedidos de entrada.
- Vê quem vai em cada dia; a próxima viagem fica em destaque.
- Viagem com rota otimizada (buscas, depois entregas, respeitando o horário das escolas), parada atual
  destacada, chegada assistida por GPS e fim automático quando todos foram entregues.
- Marca dia sem transporte (avisa todos os pais), vê o resumo da semana e o histórico com horários reais.
- Funciona sem sinal: embarques e entregas ficam numa fila e são enviados quando a conexão volta.

## Documentação

| Documento | Conteúdo |
|---|---|
| [docs/DESENVOLVIMENTO.md](docs/DESENVOLVIMENTO.md) | guia completo para desenvolver, testar e publicar |
| [docs/ARQUITETURA.md](docs/ARQUITETURA.md) | modelo de dados, ciclo da viagem, segurança |
| [docs/PRODUCAO.md](docs/PRODUCAO.md) | checklist antes de publicar nas lojas |
| [docs/RUNBOOK.md](docs/RUNBOOK.md) | consultas de diagnóstico e incidentes comuns |
| [docs/GUIA-MOTORISTA.md](docs/GUIA-MOTORISTA.md), [docs/GUIA-RESPONSAVEL.md](docs/GUIA-RESPONSAVEL.md) | como usar o app |

## Pendências conhecidas
- Provedores de rota, geocodificação e mapas próprios para produção (hoje usa serviços públicos gratuitos).
- Push e GPS em segundo plano só funcionam em build nativo (não no Expo Go nem na web).
