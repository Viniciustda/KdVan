// "Motorista automático" da demonstração: entra como Carlos no Supabase LOCAL e faz o que o app do motorista faria
// numa viagem de ida: inicia a viagem, anda pelo trajeto (posição da van ao vivo), atualiza a previsão de chegada
// e marca o embarque da Ana ao chegar. Os gatilhos reais do banco (ex.: aviso "Van chegando") disparam normalmente.
//
// Uso (na pasta app/, com o app/.env.local do banco local):
//   TZ=Asia/Kolkata node ../scripts/demo/driver-bot.mjs --route ../scripts/demo/route-ana.json \
//     [--seconds 40] [--wait 0] [--push-device <udid>] [--no-start] [--no-pickup]
//   --seconds      quanto tempo (real) a van leva no trajeto inteiro
//   --push-device  simulador que recebe o banner de notificação quando a van fica a menos de 400 m
//   TZ             o mesmo fuso usado no simulador (a data da viagem é a do aparelho)
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

import http from 'node:http';

// a biblioteca vem do node_modules do app (o script roda a partir de app/)
const { createClient } = createRequire(`${process.cwd()}/`)('@supabase/supabase-js');

// O fetch do Node reaproveita a conexão e, após uma pausa, cada pedido ao Supabase local trava ~3,5 s.
// Para a van andar suave, cada pedido usa uma conexão nova.
function freshFetch(input, init = {}) {
  const url = new URL(typeof input === 'string' ? input : input.url);
  const headers = Object.fromEntries(new Headers(init.headers).entries());
  return new Promise((resolve, reject) => {
    const req = http.request(url, { method: init.method ?? 'GET', headers: { ...headers, connection: 'close' }, agent: false }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const h = Object.entries(res.headers).map(([k, v]) => [k, Array.isArray(v) ? v.join(', ') : String(v)]);
        const empty = res.statusCode === 204 || res.statusCode === 304;
        resolve(new Response(empty ? null : Buffer.concat(chunks), { status: res.statusCode, statusText: res.statusMessage, headers: h }));
      });
    });
    req.on('error', reject);
    if (init.body) req.write(init.body);
    req.end();
  });
}

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const flag = (k) => args.includes(`--${k}`);
const env = Object.fromEntries(readFileSync('.env.local', 'utf8').split('\n')
  .filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));

const route = JSON.parse(readFileSync(opt('route'), 'utf8')).map(([lng, lat]) => ({ lat, lng }));
const seconds = Number(opt('seconds', '40'));
const pushDevice = opt('push-device');
const TICK_MS = 500;
const SHOWN_SPEED = 8; // m/s (~30 km/h): só para a previsão exibida ("em ~3 min"), independe da velocidade real do vídeo

const R = 6371000, rad = (d) => (d * Math.PI) / 180;
const dist = (a, b) => 2 * R * Math.asin(Math.sqrt(Math.sin(rad(b.lat - a.lat) / 2) ** 2
  + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2));
const bearing = (a, b) => (Math.atan2(Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat)),
  Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng))) * 180) / Math.PI;
const cum = [0]; for (let i = 1; i < route.length; i++) cum.push(cum[i - 1] + dist(route[i - 1], route[i]));
const total = cum[cum.length - 1];
function at(d) { // ponto a `d` metros do início, interpolado entre os vértices
  let i = cum.findIndex((c) => c >= d); if (i <= 0) return { p: route[0], h: bearing(route[0], route[1]) };
  const t = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1), a = route[i - 1], b = route[i];
  return { p: { lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t }, h: bearing(a, b) };
}
const must = (r, what) => { if (r.error) { console.error(`✖ ${what}:`, r.error.message); process.exit(1); } return r.data; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const localDate = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

const sb = createClient(env.EXPO_PUBLIC_SUPABASE_URL, env.EXPO_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false }, global: { fetch: freshFetch } });
must(await sb.auth.signInWithPassword({ email: 'carlos.demo@example.com', password: 'demo-kdvan-2026' }), 'login');
const van = must(await sb.from('vans').select('id').single(), 'van');

// posição inicial (garagem) antes de começar
const put = (p, h) => sb.from('van_locations').upsert({ van_id: van.id, lat: p.lat, lng: p.lng, heading: h, updated_at: new Date().toISOString() });
must(await put(route[0], 0), 'posição inicial');

let tripId;
if (flag('no-start')) {
  tripId = must(await sb.from('trips').select('id').eq('van_id', van.id).eq('status', 'in_progress').single(), 'viagem').id;
} else {
  tripId = must(await sb.rpc('start_trip', { p_van: van.id, p_date: localDate(), p_dir: 'to_school' }), 'iniciar viagem');
  console.log('✔ viagem iniciada', localDate());
}
const stops = must(await sb.from('trip_stops').select('id, status, student_id, students(name)').eq('trip_id', tripId), 'paradas');
const ana = stops.find((s) => s.students.name.startsWith('Ana'));
if (!ana) { console.error('✖ Ana não está na viagem'); process.exit(1); }

// espera antes de a van sair (para sincronizar com a gravação do motorista)
await sleep(Number(opt('wait', '0')) * 1000);

const steps = Math.round((seconds * 1000) / TICK_MS);
let pushed = false;
for (let k = 0; k <= steps; k++) {
  const d = (total * k) / steps, { p, h } = at(d), left = total - d;
  await put(p, h);
  if (k % 4 === 0) await sb.from('trip_stops').update({ eta: new Date(Date.now() + (left / SHOWN_SPEED) * 1000).toISOString() }).eq('id', ana.id);
  if (!pushed && left < 400 && pushDevice) {
    pushed = true;
    // mesmo texto do aviso que o banco grava; "body" vira o `data` da notificação (tocar abre a tela do filho)
    const payload = {
      aps: { alert: { title: 'Van chegando', body: `A van está perto: prepare ${ana.students.name} para embarcar.` }, sound: 'default' },
      body: { student_id: ana.student_id },
    };
    execFileSync('xcrun', ['simctl', 'push', pushDevice, 'br.com.transporteescolar.app', '-'], { input: JSON.stringify(payload) });
    console.log('✔ notificação "Van chegando" enviada');
  }
  await sleep(TICK_MS);
}
console.log('✔ van chegou na casa da Ana');
if (!flag('no-pickup')) {
  await sleep(1500);
  must(await sb.from('trip_stops').update({
    status: 'picked_up', completed_at: new Date().toISOString(), dropoff_eta: new Date(Date.now() + 6 * 60000).toISOString(),
  }).eq('id', ana.id), 'embarque');
  console.log('✔ Ana embarcou');
}
