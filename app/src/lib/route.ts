import type { LatLng } from './types';

export type PlannedRoute = {
  /** índice (na lista de paradas de entrada) na ordem de visita */
  order: number[];
  /** tempo acumulado em segundos até chegar em cada parada de entrada (mesma indexação da entrada) */
  etaSeconds: number[];
  geometry: [number, number][]; // [lat, lng]
  totalSeconds: number;
};

const OSRM = 'https://router.project-osrm.org';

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
  const res = await fetch(url);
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
