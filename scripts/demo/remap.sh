#!/usr/bin/env bash
# Corta o começo de uma gravação e acelera só a parte "lenta" (a van andando), mantendo o toque em velocidade normal.
# Uso: bash scripts/demo/remap.sh <entrada.mp4> <saida.mp4> <corte_inicial_s> <trecho_normal_s> <aceleracao> [duracao_max_s]
# O corte é feito no filtro (exato): as gravações do simulador têm taxa variável e o -ss na entrada erra o ponto.
set -euo pipefail
in="$1"; out="$2"; cut="$3"; normal="$4"; speed="$5"; max="${6:-}"
ffmpeg -y -loglevel error -i "$in" -filter_complex "
  [0:v]fps=30,trim=start=$cut,setpts=PTS-STARTPTS,split[a][b];
  [a]trim=0:$normal,setpts=PTS-STARTPTS[a1];
  [b]trim=start=$normal,setpts=(PTS-STARTPTS)/$speed[b1];
  [a1][b1]concat=n=2:v=1:a=0[v]" -map "[v]" ${max:+-t "$max"} -c:v libx264 -crf 16 -pix_fmt yuv420p "$out"
echo "✔ $out ($(ffprobe -v error -show_entries format=duration -of csv=p=0 "$out") s)"
