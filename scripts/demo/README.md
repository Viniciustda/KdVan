# Vídeos de demonstração

Grava o app **de verdade** (build de produção no simulador iOS, banco local) para vídeos de apresentação.
Os vídeos prontos ficam em `apresentacao/` (fora do git).

| Arquivo | O que faz |
|---|---|
| `demo-data.sql` / `reset.sh` | contas e dados fictícios (Carlos, Mariana/Ana, Vila Mariana); `reset.sh` zera viagens, avisos e posição |
| `route-ana.json` | trajeto real (OSRM) da garagem na R. Vergueiro até a casa da Ana |
| `drive.sh` | faz o GPS do simulador percorrer o trajeto (`--park` deixa a van no início) |
| `driver-bot.mjs` | "motorista automático": inicia a viagem, anda pelo trajeto, envia o banner "Van chegando" e marca o embarque |
| `remap.sh` | corta o começo e acelera só o trecho da van andando |
| `compose.sh` | monta 1920×1080 com um ou dois celulares sobre o fundo amarelo da marca |

Senha das contas: `demo-kdvan-2026` (`carlos.demo@example.com`, `mariana.demo@example.com`).

## Preparar
```bash
bash scripts/dev-local.sh                                   # banco local + app/.env.local
cd app && npx expo run:ios --configuration Release --no-bundler   # app sem botões de desenvolvimento
bash scripts/demo/reset.sh
```
No simulador: tema claro, barra de status limpa e localização liberada:
```bash
xcrun simctl ui <udid> appearance light
xcrun simctl status_bar <udid> override --time "7:15" --batteryLevel 86 --wifiBars 3 --cellularBars 4
xcrun simctl privacy <udid> grant location-always br.com.transporteescolar.app
SIMCTL_CHILD_TZ=Asia/Kolkata xcrun simctl launch <udid> br.com.transporteescolar.app   # "Bom dia" a qualquer hora
```

## Vídeo 1: experiência dos pais
Entre como Mariana. Grave e rode o motorista automático (ele inicia a viagem e manda o banner):
```bash
xcrun simctl io <udid> recordVideo --codec=h264 --force pais.mp4 &   # Ctrl+C (kill -INT) para parar
cd app && TZ=Asia/Kolkata node ../scripts/demo/driver-bot.mjs --route ../scripts/demo/route-ana.json --seconds 20 --push-device <udid>
```
Durante a gravação, toque no cartão da Ana. Monte: `SPEED=1.3 bash scripts/demo/compose.sh video1.mp4 pais.mp4`.

## Vídeo 2: motorista + visão da mãe
1. Entre como Carlos, `drive.sh <udid> --park scripts/demo/route-ana.json`, grave, toque em **Iniciar viagem**
   e rode `drive.sh <udid> scripts/demo/route-ana.json 15` (~3 s depois do toque).
2. `reset.sh`, entre como Mariana, abra a Ana, grave e rode o motorista automático com
   `--wait 4.2 --seconds 86 --no-pickup` (mesmo ritmo de 15 m/s).
3. Alinhe pelo toque/virada do cartão e acelere a van: `remap.sh` em cada um, depois
   `bash scripts/demo/compose.sh video2.mp4 motorista.mp4 mae.mp4`.

O círculo de toque é desenhado por cima (a gravação do simulador não mostra o dedo): veja o `overlay` com
`touch.png` no histórico de comandos da sessão ou adicione com `ffmpeg ... overlay=X-75:Y-75:enable='between(t,a,b)'`.
