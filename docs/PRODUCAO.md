# Checklist para produção

O que já está pronto e o que ainda depende de decisões/contas suas.

## Já implementado
- Regras de acesso (RLS) testadas: `supabase/tests/*.sql` (161 verificações em 8 suítes, incluindo desempenho com 80 alunos).
- Limite de tentativas de código de convite (10 erros / 15 min por usuário).
- Viagem esquecida aberta é encerrada sozinha após 6 h (pg_cron, a cada 15 min) e a localização é apagada.
- Exclusão de conta em cascata; localização da van apagada ao fim da viagem.
- Funções auxiliares em schema `private` (não expostas pela API); anônimo não executa RPCs. `supabase db advisors --linked` sem alertas de segurança além dos RPCs intencionais.
- CI (GitHub Actions) a cada push: tipos, lint, testes do app, suítes SQL e e2e, com Supabase local criado do zero.

## Antes de publicar
1. **Projeto Supabase de produção** separado do de desenvolvimento.
   `supabase link --project-ref <prod>` e `supabase db push`. Não rode os testes SQL lá com dados reais
   (eles revertem a transação, mas leem dados existentes).
2. **Autenticação**: o link de recuperação de senha usa `transporteescolar://reset-password` e a URL do site; ambos precisam estar em `additional_redirect_urls` (já feito no dev). Manter "Confirm email" LIGADO em produção (aqui está desligado só para testes) e
   configurar SMTP próprio (o padrão do Supabase tem limite baixo). Definir `site_url` e redirects.
3. **Mapas**: o OSRM demo e o Nominatim público não são para produção.
   Configure `EXPO_PUBLIC_OSRM_URL` e `EXPO_PUBLIC_NOMINATIM_URL` para instâncias próprias ou
   compatíveis, ou troque o provedor em `app/src/lib/route.ts` e `geocode.ts`.
   Os tiles do OpenStreetMap também têm política de uso: em produção use um provedor de tiles
   (MapTiler, Mapbox, etc.) via `EXPO_PUBLIC_TILE_URL` e `EXPO_PUBLIC_TILE_ATTRIBUTION`.
4. **Build nativo**: `eas login && eas init`, depois `eas build`. O push (Expo) e o GPS em segundo plano
   só funcionam fora do Expo Go. Em iOS é preciso conta Apple Developer; em Android, Play Console.
   Troque `br.com.transporteescolar.app` em `app.json` pelo seu identificador.
5. **Textos legais**: os Termos e a Política em `app/src/lib/legal.ts` são MODELOS; revise com um advogado e mude `CONSENT_VERSION` ao alterar. Informe o contato do encarregado (DPO).
5b. **Privacidade (LGPD)**: o app trata dados de menores e localização. Publique política de privacidade
   e termos de uso, e descreva a coleta de localização em segundo plano nas lojas (as duas lojas exigem).
   Considere o consentimento do responsável legal do aluno e a base legal para o motorista ver os dados.
6. **Senhas vazadas**: ative "Leaked password protection" em Authentication → Providers → Email (requer plano Pro).
7. **Chaves**: apenas a chave `anon` vai no app. Nunca a `service_role`. Rode `supabase db advisors`
   (ou o "Advisors" do painel) e corrija os avisos.
8. **Observabilidade**: adicionar captura de erros (ex.: Sentry) e alertas de falha de push.

## Versão web (opcional)
O mesmo código roda no navegador (útil para responsáveis que não querem instalar nada):
```bash
cd app && npx expo export -p web   # gera app/dist (estático)
```
Publique `dist/` em qualquer hospedagem estática (Netlify, Vercel, Cloudflare Pages) com reescrita de todas as rotas para `index.html`, defina `EXPO_PUBLIC_SUPABASE_URL/ANON_KEY` no build e adicione a URL final em `additional_redirect_urls` do Supabase (recuperação de senha). Na web não há GPS em segundo plano nem push.

## Limites conhecidos
- A rota é calculada no aparelho do motorista (OSRM; se o servidor falhar, usa estimativa local por vizinho mais próximo, menos precisa).
- Sem cobrança/contrato entre pais e motorista; o app só faz o acompanhamento.
- Fusos horários: datas usam o relógio do aparelho. Em produção, defina o fuso da van.
