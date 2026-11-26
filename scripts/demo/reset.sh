#!/usr/bin/env bash
# Recria os dados da demonstração no Supabase LOCAL (sem viagens, avisos nem posição da van).
# Uso: bash scripts/demo/reset.sh   (o Supabase local precisa estar rodando: bash scripts/dev-local.sh)
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
project="$(sed -n -E 's/^project_id *= *"([^"]+)".*/\1/p' "$here/../../supabase/config.toml")"
docker exec -i "supabase_db_$project" psql -U postgres -q -v ON_ERROR_STOP=1 < "$here/demo-data.sql"
echo "✔ Dados da demonstração recriados (senha das contas: demo-kdvan-2026)."
