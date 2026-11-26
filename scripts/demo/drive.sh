#!/usr/bin/env bash
# Faz o "GPS" de um simulador percorrer um trajeto real (lista [lng,lat] do OSRM), como a van andando.
# Uso: bash scripts/demo/drive.sh <udid-do-simulador> <rota.json> [velocidade m/s, padrão 12]
#      bash scripts/demo/drive.sh <udid> --park <rota.json>   (só posiciona a van no início do trajeto)
set -euo pipefail
dev="$1"; shift
park=false
if [ "${1:-}" = "--park" ]; then park=true; shift; fi
route="$1"; speed="${2:-12}"
# um ponto "lat,lng" por linha (coordenadas negativas não podem ir como argumentos: o simctl as lê como opções)
points="$(node -e 'const r=require(require("path").resolve(process.argv[1]));console.log(r.map(([lng,lat])=>`${lat},${lng}`).join("\n"))' "$route")"
if $park; then
  xcrun simctl location "$dev" set "$(head -1 <<<"$points")"
  echo "✔ Van parada no início do trajeto."
else
  xcrun simctl location "$dev" start --speed="$speed" --interval=0.5 - <<<"$points"
  echo "✔ Van andando a ${speed} m/s."
fi
