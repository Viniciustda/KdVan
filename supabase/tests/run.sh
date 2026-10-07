#!/usr/bin/env bash
# Roda todas as suítes SQL (cada uma numa transação revertida) e falha se alguma verificação falhar.
# Uso: bash supabase/tests/run.sh [--local | --linked]   (padrão: --local)
#   --local  : banco do `supabase start`, via psql (DB_URL pode ser sobrescrita)
#   --linked : projeto vinculado, via `supabase db query`
set -uo pipefail
target="${1:---local}"
here="$(cd "$(dirname "$0")" && pwd)"
DB_URL="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
failed=0; total=0

# sem psql instalado no computador, usa o psql que já vem dentro do container do banco local
if [ "$target" != "--linked" ] && ! command -v psql >/dev/null; then
  container="supabase_db_$(sed -n -E 's/^project_id *= *"([^"]+)".*/\1/p' "$here/../config.toml")"
  psql() { # mesma assinatura do uso abaixo: psql <url> <opções…> -f <arquivo>; o arquivo vai pela entrada padrão
    local args=() file=""; shift
    while [ $# -gt 0 ]; do
      if [ "$1" = "-f" ]; then file="$2"; shift 2; else args+=("$1"); shift; fi
    done
    docker exec -i "$container" psql -U postgres "${args[@]}" < "$file"
  }
fi

for suite in rls privacy coguardians features driver_students join_requests phase_d perf; do
  if [ "$target" = "--linked" ]; then
    out="$(supabase db query --linked -f "$here/$suite.sql" 2>&1)"; status=$?
    ok="$(grep -c '"ok": true' <<<"$out" || true)"; bad="$(grep -c '"ok": false' <<<"$out" || true)"
    detail() { grep -B1 '"ok": false' <<<"$out" || head -c 1500 <<<"$out"; }
  else
    out="$(psql "$DB_URL" -X -q -A -t -F '|' -v ON_ERROR_STOP=1 -f "$here/$suite.sql" 2>&1)"; status=$?
    ok="$(grep -cE '^[^|]+\|t$' <<<"$out" || true)"; bad="$(grep -cE '^[^|]+\|f$' <<<"$out" || true)"
    detail() { grep -E '\|f$' <<<"$out" || head -c 1500 <<<"$out"; }
  fi
  total=$((total + ok))
  printf '%-16s %3s ok, %s falhas\n' "$suite" "$ok" "$bad"
  if [ "$bad" -ne 0 ] || [ "$ok" -eq 0 ] || [ "$status" -ne 0 ]; then
    failed=1; echo "---- detalhes de $suite (saída $status) ----"; detail
  fi
done
echo "Total: $total verificações passaram."
exit "$failed"
