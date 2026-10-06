import type { TripPlan } from './route';
import type { TripStop } from './types';

/** Parada com os dados do aluno e da escola (como vem do banco). */
export type Stop = TripStop & {
  students: {
    name: string; home_address: string; home_lat: number; home_lng: number;
    school_start: string | null; school_end: string | null;
    schools: { name: string; address: string | null; lat: number; lng: number } | null;
  };
};

export type Place = { key: string; label: string; kind: 'home' | 'school'; lat: number; lng: number };
export type Group = { place: Place; stops: Stop[] };

const round = (n: number) => n.toFixed(4);

export function homePlace(s: Stop): Place {
  const st = s.students;
  if (s.alt_lat != null && s.alt_lng != null) {
    // local diferente combinado para este dia (ex.: casa dos avós)
    return { key: `a:${round(s.alt_lat)},${round(s.alt_lng)}:${s.student_id}`, label: `${st.name} · ${s.alt_label ?? 'local diferente'}`, kind: 'home', lat: s.alt_lat, lng: s.alt_lng };
  }
  return { key: `h:${round(st.home_lat)},${round(st.home_lng)}:${s.student_id}`, label: st.name, kind: 'home', lat: st.home_lat, lng: st.home_lng };
}

export function schoolPlace(s: Stop): Place {
  const sc = s.students.schools;
  if (!sc) return { ...homePlace(s), label: `${s.students.name} (escola não definida)` };
  return { key: `s:${round(sc.lat)},${round(sc.lng)}`, label: sc.name, kind: 'school', lat: sc.lat, lng: sc.lng };
}

/** Onde buscar e onde entregar, conforme o sentido da viagem. */
export const pickupPlaceOf = (toSchool: boolean) => (toSchool ? homePlace : schoolPlace);
export const dropPlaceOf = (toSchool: boolean) => (toSchool ? schoolPlace : homePlace);

/** Agrupa paradas que compartilham o mesmo local (ex.: vários alunos na mesma escola). */
export function groupStops(stops: Stop[], placeOf: (s: Stop) => Place): Group[] {
  const map = new Map<string, Group>();
  for (const s of stops) {
    const p = placeOf(s);
    const g = map.get(p.key) ?? { place: p, stops: [] };
    g.stops.push(s);
    map.set(p.key, g);
  }
  return [...map.values()];
}

/** Menor horário (HH:MM) do grupo, ou null se algum aluno do grupo não tiver horário. */
export function groupTime(g: Group, field: 'school_start' | 'school_end'): string | null {
  const ts = g.stops.map((s) => s.students[field]).filter(Boolean) as string[];
  return ts.length === g.stops.length ? [...ts].sort()[0] : null;
}

export type PlanInput = { pickups: Group[]; drops: Group[]; fixedPickup: boolean; fixedDrop: boolean };

/**
 * Monta as entradas do planejador. Com horário de todas as escolas, a ordem delas é fixa (mais cedo primeiro):
 * na ida, escolas por horário de entrada (entrega); na volta, por horário de saída (busca).
 */
export function planInput(stops: Stop[], toSchool: boolean): PlanInput {
  const pending = stops.filter((s) => s.status === 'pending');
  const onboard = stops.filter((s) => s.status === 'picked_up');
  let pickups = groupStops(pending, pickupPlaceOf(toSchool));
  let drops = groupStops([...pending, ...onboard], dropPlaceOf(toSchool));
  const field = toSchool ? 'school_start' : 'school_end';
  const byTime = (gs: Group[]) => {
    if (gs.length < 2 || gs.some((g) => !groupTime(g, field))) return null;
    return [...gs].sort((a, b) => groupTime(a, field)!.localeCompare(groupTime(b, field)!));
  };
  let fixedPickup = false, fixedDrop = false;
  if (toSchool) { const s = byTime(drops); if (s) { drops = s; fixedDrop = true; } }
  else { const s = byTime(pickups); if (s) { pickups = s; fixedPickup = true; } }
  return { pickups, drops, fixedPickup, fixedDrop };
}

/** Converte o resultado do planejador em atualizações por parada (ordem e horários previstos). */
export function planPatches(input: PlanInput, plan: TripPlan, nowMs: number): Map<string, Record<string, unknown>> {
  const patch = new Map<string, Record<string, unknown>>();
  input.pickups.forEach((g, i) => {
    const rank = plan.pickupOrder.indexOf(i) + 1;
    const eta = new Date(nowMs + plan.pickupEta[i] * 1000).toISOString();
    for (const s of g.stops) patch.set(s.id, { ...patch.get(s.id), position: rank, eta });
  });
  input.drops.forEach((g, i) => {
    const rank = plan.dropoffOrder.indexOf(i) + 1;
    const dropoff_eta = new Date(nowMs + plan.dropoffEta[i] * 1000).toISOString();
    for (const s of g.stops) patch.set(s.id, { ...patch.get(s.id), drop_position: rank, dropoff_eta });
  });
  return patch;
}

/** Ordena os grupos pelo que o planejador gravou nas paradas. */
export const byPickupOrder = (a: Group, b: Group) =>
  Math.min(...a.stops.map((s) => s.position)) - Math.min(...b.stops.map((s) => s.position));
export const byDropOrder = (a: Group, b: Group) =>
  Math.min(...a.stops.map((s) => s.drop_position ?? 9999)) - Math.min(...b.stops.map((s) => s.drop_position ?? 9999));

/** Distância (m) entre dois pontos, sem depender do módulo de rotas (evita ciclo de imports). */
function meters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

/**
 * Chegada assistida: se a van está a menos de `radius` metros do local de algum grupo, devolve o mais próximo.
 * Serve para sugerir "Chegou em X? Embarcou?" sem o motorista procurar na lista.
 */
export function nearbyGroup(position: { lat: number; lng: number } | null, groups: Group[], radius = 80): Group | null {
  if (!position) return null;
  let best: Group | null = null, bestD = Infinity;
  for (const g of groups) {
    const d = meters(position, g.place);
    if (d <= radius && d < bestD) { best = g; bestD = d; }
  }
  return best;
}
