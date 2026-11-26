#!/usr/bin/env bash
# Monta o vídeo final 1920x1080: um ou dois celulares (gravações do simulador) sobre o fundo da marca.
# Uso: bash scripts/demo/compose.sh <saida.mp4> <tela1.mp4> [tela2.mp4]
#   Variáveis opcionais: BG (cor de fundo, padrão #F5A623), SPEED (aceleração, padrão 1.0)
set -euo pipefail
out="$1"; a="$2"; b="${3:-}"
bg="${BG:-#F5A623}"; speed="${SPEED:-1.0}"
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT

# tela do celular: 450x980 (proporção do iPhone 17 Pro), cantos arredondados; moldura escura de 14 px
W=450; H=980; R=70; B=14
FW=$((W + 2*B)); FH=$((H + 2*B)); FR=$((R + B))
round() { # máscara (branco dentro do retângulo arredondado): largura altura raio arquivo
  ffmpeg -loglevel error -f lavfi -i "color=black:s=$1x$2:d=1" -frames:v 1 \
    -vf "format=gray,geq=lum='255*lte(hypot(max(0\,abs(X-$1/2)-($1/2-$3))\,max(0\,abs(Y-$2/2)-($2/2-$3)))\,$3)'" "$4"
}
round $W $H $R "$tmp/screen.png"
round $FW $FH $FR "$tmp/frame-mask.png"
ffmpeg -loglevel error -f lavfi -i "color=#0d0f12:s=${FW}x${FH}:d=1" -i "$tmp/frame-mask.png" -frames:v 1 \
  -filter_complex "[0][1]alphamerge" "$tmp/frame.png"

if [ -z "$b" ]; then
  xs=$(( (1920 - FW) / 2 ))
  inputs=(-i "$a")
  phones="[0:v]setpts=PTS/$speed,fps=30,scale=$W:$H,setsar=1[s0];[s0][m]alphamerge[p0];
          [bg][f]overlay=$xs:50[t0];[t0][p0]overlay=$((xs + B)):$((50 + B)):shortest=1[v]"
  masks="[1]null[m];[2]null[f]"
else
  gap=160; total=$((2*FW + gap)); x0=$(( (1920 - total) / 2 )); x1=$((x0 + FW + gap))
  inputs=(-i "$a" -i "$b")
  phones="[0:v]setpts=PTS/$speed,fps=30,scale=$W:$H,setsar=1[s0];[1:v]setpts=PTS/$speed,fps=30,scale=$W:$H,setsar=1[s1];
          [s0][m0]alphamerge[p0];[s1][m1]alphamerge[p1];
          [bg][f0]overlay=$x0:50[t0];[t0][f1]overlay=$x1:50[t1];
          [t1][p0]overlay=$((x0 + B)):$((50 + B)):shortest=1[t2];[t2][p1]overlay=$((x1 + B)):$((50 + B)):shortest=1[v]"
  masks="[2]split=2[m0][m1];[3]split=2[f0][f1]"
fi
n=$(( ${#inputs[@]} / 2 ))   # quantos vídeos: as máscaras vêm logo depois deles, e o fundo por último
# duração final explícita (as máscaras e o fundo são infinitos): a do primeiro vídeo, já acelerada
dur="$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$a")"
out_dur="$(node -e "console.log((${dur} / ${speed}).toFixed(3))")"
ffmpeg -y -loglevel error "${inputs[@]}" -loop 1 -i "$tmp/screen.png" -loop 1 -i "$tmp/frame.png" \
  -f lavfi -i "color=$bg:s=1920x1080:r=30" \
  -filter_complex "$masks;[$((n + 2))]null[bg];$phones" \
  -map "[v]" -t "$out_dur" -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -movflags +faststart "$out"
echo "✔ $out"
