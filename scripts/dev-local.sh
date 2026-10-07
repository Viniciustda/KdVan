#!/usr/bin/env bash
# Sobe o Supabase LOCAL (Docker) com todas as migrations + dados de exemplo e aponta o app para ele.
#
# Uso (na raiz do repositório):
#   bash scripts/dev-local.sh          # simulador iOS / navegador no mesmo Mac
#   bash scripts/dev-local.sh --lan    # celular físico ou emulador Android na mesma rede Wi-Fi
#   bash scripts/dev-local.sh --reset  # apaga o banco local e recria do zero (migrations + seed)
#
# Gera app/.env.local (ignorado pelo git), que tem prioridade sobre app/.env.
# Para voltar a usar o Supabase da nuvem: apague app/.env.local e reinicie o Expo.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"

command -v supabase >/dev/null || { echo "✖ Supabase CLI não encontrado. Instale: brew install supabase/tap/supabase"; exit 1; }
docker info >/dev/null 2>&1 || { echo "✖ Docker não está rodando. Abra o Docker Desktop (ou OrbStack) e tente de novo."; exit 1; }

lan=false; reset=false
for arg in "$@"; do
  case "$arg" in
    --lan) lan=true ;;
    --reset) reset=true ;;
    *) echo "Opção desconhecida: $arg"; exit 1 ;;
  esac
done

# serviços que o app não usa ficam desligados (sobe mais rápido e gasta menos memória)
supabase start -x imgproxy,edge-runtime,logflare,vector,supavisor
if $reset; then supabase db reset; fi

env_out="$(supabase status -o env 2>/dev/null)"
val() { sed -n -E "s/^$1=\"?([^\"]*)\"?$/\1/p" <<<"$env_out" | head -1; }
api_url="$(val API_URL)"
anon_key="$(val ANON_KEY)"
studio_url="$(val STUDIO_URL)"
mail_url="$(val MAILPIT_URL)"; mail_url="${mail_url:-$(val INBUCKET_URL)}"
[ -n "$api_url" ] && [ -n "$anon_key" ] || { echo "✖ Não consegui ler API_URL/ANON_KEY de 'supabase status'."; exit 1; }

if $lan; then
  ip="$(ipconfig getifaddr en0 2>/dev/null || hostname -I 2>/dev/null | awk '{print $1}')"
  [ -n "$ip" ] || { echo "✖ Não achei o IP da rede local. Use sem --lan."; exit 1; }
  api_url="${api_url/127.0.0.1/$ip}"; api_url="${api_url/localhost/$ip}"
fi

cat > app/.env.local <<EOF
# Gerado por scripts/dev-local.sh: o app usa o Supabase LOCAL. Apague este arquivo para voltar ao app/.env.
EXPO_PUBLIC_SUPABASE_URL=$api_url
EXPO_PUBLIC_SUPABASE_ANON_KEY=$anon_key
# senha das contas criadas por supabase/seed.sql (botões de login rápido, só em desenvolvimento)
EXPO_PUBLIC_DEBUG_PASSWORD=senha-local-123
EOF

cat <<EOF

✔ Supabase local pronto e app/.env.local gerado.
  API:          $api_url
  Painel (DB):  ${studio_url:-desligado}
  E-mails:      ${mail_url:-desligado}   (links de recuperação de senha chegam aqui)

  Contas de teste (senha: senha-local-123)
    motorista.teste@example.com · pai.teste@example.com · mae.teste@example.com

  Agora rode:  cd app && npx expo start -c
EOF
