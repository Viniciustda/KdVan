#!/usr/bin/env bash
# Roda todas as suítes SQL (cada uma numa transação revertida) e falha se alguma verificação falhar.
# Uso: bash supabase/tests/run.sh [--local | --linked]   (padrão: --local)
set -uo pipefail
target="${1:---local}"
here="$(cd "$(dirname "$0")" && pwd)"
failed=0; total=0
for suite in rls privacy coguardians features driver_students; do
  out="$(supabase db query "$target" -f "$here/$suite.sql" 2>&1)"
  ok="$(grep -c '"ok": true' <<<"$out" || true)"
  bad="$(grep -c '"ok": false' <<<"$out" || true)"
  total=$((total + ok))
  printf '%-16s %3s ok, %s falhas\n' "$suite" "$ok" "$bad"
  if [ "$bad" -ne 0 ] || [ "$ok" -eq 0 ]; then
    failed=1
    echo "---- detalhes de $suite ----"
    grep -B1 '"ok": false' <<<"$out" || head -c 1500 <<<"$out"
  fi
done
echo "Total: $total verificações passaram."
exit "$failed"
