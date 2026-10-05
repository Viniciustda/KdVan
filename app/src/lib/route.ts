import { netFetch } from './network';
import type { LatLng } from './types';

/** Distância em linha reta (m) entre dois pontos. */
export function haversine(a: LatLng, b: LatLng): number {
  const R = 6371000, rad = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Velocidade média urbana usada na contingência (m/s ≈ 25 km/h) e fator para estradas sinuosas. */
const FALLBACK_SPEED = 25 / 3.6;
const DETOUR = 1.35;

/**
 * Contingência sem servidor de rotas: vizinho mais próximo + estimativa por distância em linha reta.
 * Menos preciso que o OSRM, mas a viagem nunca fica sem ordem nem ETA.
 */
export function fallbackRoute(start: LatLng, stops: LatLng[], fixedOrder = false): PlannedRoute {
  if (stops.length === 0) return { order: [], etaSeconds: [], geometry: [], totalSeconds: 0 };
  const remaining = stops.map((_, i) => i);
  const order: number[] = [];
  let cur = start;
  while (remaining.length) {
    let pick = 0;
    if (!fixedOrder) {
      let best = Infinity;
      remaining.forEach((idx, k) => { const d = haversine(cur, stops[idx]); if (d < best) { best = d; pick = k; } });
    }
    const idx = remaining.splice(pick, 1)[0];
    order.push(idx);
    cur = stops[idx];
  }
  const etaSeconds = stops.map(() => 0);
  let t = 0, prev = start;
  for (const idx of order) {
    t += (haversine(prev, stops[idx]) * DETOUR) / FALLBACK_SPEED;
    etaSeconds[idx] = Math.round(t);
    prev = stops[idx];
  }
  const geometry: [number, number][] = [[start.lat, start.lng], ...order.map((i) => [stops[i].lat, stops[i].lng] as [number, number])];
  return { order, etaSeconds, geometry, totalSeconds: Math.round(t) };
}

export type PlannedRoute = {
  /** índice (na lista de paradas de entrada) na ordem de visita */
  order: number[];
  /** tempo acumulado em segundos até chegar em cada parada de entrada (mesma indexação da entrada) */
  etaSeconds: number[];
  geometry: [number, number][]; // [lat, lng]
  totalSeconds: number;
};

// Servidor demo gratuito (só para desenvolvimento). Em produção, aponte para um OSRM próprio ou compatível.
const OSRM = (process.env.EXPO_PUBLIC_OSRM_URL ?? 'https://router.project-osrm.org').replace(/\/$/, '');

/**
 * Otimiza a ordem das paradas (problema do caixeiro viajante) com o OSRM.
 * `start` é o ponto de partida fixo; `end` (opcional) é o destino fixo (ex.: escola na ida).
 */
export async function planRoute(start: LatLng, stops: LatLng[], end?: LatLng): Promise<PlannedRoute> {
  if (stops.length === 0) return { order: [], etaSeconds: [], geometry: [], totalSeconds: 0 };
  const pts = [start, ...stops, ...(end ? [end] : [])];
  const coords = pts.map((p) => `${p.lng},${p.lat}`).join(';');
  const dest = end ? 'last' : 'any';
  const url = `${OSRM}/trip/v1/driving/${coords}?roundtrip=false&source=first&destination=${dest}&geometries=geojson&overview=full&steps=false`;
  const res = await netFetch(url);
  const json = await res.json();
  if (json.code !== 'Ok') throw new Error(json.message ?? 'Não foi possível calcular a rota');

  // waypoints[i].waypoint_index = posição da entrada i na viagem otimizada
  const wps = json.waypoints as { waypoint_index: number }[];
  const stopIdx = stops.map((_, i) => i + 1);
  const order = [...stopIdx].sort((a, b) => wps[a].waypoint_index - wps[b].waypoint_index).map((i) => i - 1);

  const legs = json.trips[0].legs as { duration: number }[];
  const cumulative: number[] = [];
  let acc = 0;
  for (const l of legs) { acc += l.duration; cumulative.push(acc); }
  // perna k leva da posição k à k+1 da viagem; a parada na posição p (p>=1) chega em cumulative[p-1]
  const etaSeconds = stops.map((_, i) => cumulative[wps[i + 1].waypoint_index - 1] ?? 0);

  const geometry = (json.trips[0].geometry.coordinates as [number, number][]).map(([lng, lat]) => [lat, lng] as [number, number]);
  return { order, etaSeconds, geometry, totalSeconds: json.trips[0].duration };
}

/** Visita os pontos exatamente na ordem dada (ex.: escolas por horário de entrada). */
export async function routeInOrder(start: LatLng, stops: LatLng[]): Promise<PlannedRoute> {
  if (stops.length === 0) return { order: [], etaSeconds: [], geometry: [], totalSeconds: 0 };
  const coords = [start, ...stops].map((p) => `${p.lng},${p.lat}`).join(';');
  const res = await netFetch(`${OSRM}/route/v1/driving/${coords}?geometries=geojson&overview=full&steps=false`);
  const json = await res.json();
  if (json.code !== 'Ok') throw new Error(json.message ?? 'Não foi possível calcular a rota');
  const legs = json.routes[0].legs as { duration: number }[];
  let acc = 0;
  const etaSeconds = legs.map((l) => (acc += l.duration));
  const geometry = (json.routes[0].geometry.coordinates as [number, number][]).map(([lng, lat]) => [lat, lng] as [number, number]);
  return { order: stops.map((_, i) => i), etaSeconds, geometry, totalSeconds: json.routes[0].duration };
}

export type TripPlan = {
  pickupOrder: number[];   // índices de `pickups` na ordem de visita
  pickupEta: number[];     // segundos até cada pickup (indexado como a entrada)
  dropoffOrder: number[];
  dropoffEta: number[];
  geometry: [number, number][];
  totalSeconds: number;
};

/** Tempo parado em cada ponto (embarque/desembarque), em segundos. */
export const DWELL_SECONDS = 60;

/**
 * Planeja a viagem em duas fases: todas as buscas, depois todas as entregas.
 * Com `fixedDropoffOrder`/`fixedPickupOrder` a ordem dada é mantida (ex.: por horário da escola);
 * caso contrário é otimizada (caixeiro viajante).
 */
export async function planTrip(
  start: LatLng, pickups: LatLng[], dropoffs: LatLng[],
  opts: { fixedPickupOrder?: boolean; fixedDropoffOrder?: boolean } = {},
): Promise<TripPlan> {
  const plan = async (from: LatLng, pts: LatLng[], fixed?: boolean): Promise<PlannedRoute> => {
    try {
      return await (fixed ? routeInOrder(from, pts) : planRoute(from, pts));
    } catch (e) {
      console.warn('servidor de rotas indisponível, usando estimativa local', e);
      return fallbackRoute(from, pts, fixed);
    }
  };

  const a = await plan(start, pickups, opts.fixedPickupOrder);
  const pickupEta = a.etaSeconds.map((_, i) => 0);
  a.order.forEach((idx, rank) => { pickupEta[idx] = a.etaSeconds[idx] + DWELL_SECONDS * rank; });
  const afterA = a.totalSeconds + DWELL_SECONDS * pickups.length;

  const from = pickups.length ? pickups[a.order[a.order.length - 1]] : start;
  const b = await plan(from, dropoffs, opts.fixedDropoffOrder);
  const dropoffEta = b.etaSeconds.map(() => 0);
  b.order.forEach((idx, rank) => { dropoffEta[idx] = afterA + b.etaSeconds[idx] + DWELL_SECONDS * rank; });

  return {
    pickupOrder: a.order, pickupEta, dropoffOrder: b.order, dropoffEta,
    geometry: [...a.geometry, ...b.geometry], totalSeconds: afterA + b.totalSeconds + DWELL_SECONDS * dropoffs.length,
  };
}
