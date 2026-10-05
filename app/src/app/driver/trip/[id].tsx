import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLatest } from '../../../lib/useLatest';
import { Linking, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { supabase } from '../../../lib/supabase';
import { useRealtime } from '../../../lib/useRealtime';
import { planTrip } from '../../../lib/route';
import { startTracking, stopTracking } from '../../../lib/tracking';
import { outbox, overlay, type OutboxOp } from '../../../lib/outbox';
import { isOnline, onReconnect } from '../../../lib/network';
import { formatTime } from '../../../lib/dates';
import { LiveMap } from '../../../components/Map';
import { confirmAction, notify, ui, colors } from '../../../lib/ui';
import { directionLabel, type LatLng, type Trip, type TripStop, type Van } from '../../../lib/types';

type Stop = TripStop & {
  students: {
    name: string; home_address: string; home_lat: number; home_lng: number;
    school_start: string | null; school_end: string | null;
    schools: { name: string; address: string | null; lat: number; lng: number } | null;
  };
};

type Place = { key: string; label: string; kind: 'home' | 'school'; lat: number; lng: number };
type Group = { place: Place; stops: Stop[] };

const round = (n: number) => n.toFixed(4);

function homePlace(s: Stop): Place {
  const st = s.students;
  if (s.alt_lat != null && s.alt_lng != null) {
    // local diferente combinado para este dia (ex.: casa dos avós)
    return { key: `a:${round(s.alt_lat)},${round(s.alt_lng)}:${s.student_id}`, label: `${st.name} · ${s.alt_label ?? 'local diferente'}`, kind: 'home', lat: s.alt_lat, lng: s.alt_lng };
  }
  return { key: `h:${round(st.home_lat)},${round(st.home_lng)}:${s.student_id}`, label: st.name, kind: 'home', lat: st.home_lat, lng: st.home_lng };
}
function schoolPlace(s: Stop): Place {
  const sc = s.students.schools;
  if (!sc) return { ...homePlace(s), label: `${s.students.name} (escola não definida)` };
  return { key: `s:${round(sc.lat)},${round(sc.lng)}`, label: sc.name, kind: 'school', lat: sc.lat, lng: sc.lng };
}

function group(stops: Stop[], placeOf: (s: Stop) => Place): Group[] {
  const map = new Map<string, Group>();
  for (const s of stops) {
    const p = placeOf(s);
    const g = map.get(p.key) ?? { place: p, stops: [] };
    g.stops.push(s);
    map.set(p.key, g);
  }
  return [...map.values()];
}

/** Menor horário (HH:MM) entre os alunos do grupo, ou null se algum não tiver. */
function groupTime(g: Group, field: 'school_start' | 'school_end'): string | null {
  const ts = g.stops.map((s) => s.students[field]).filter(Boolean) as string[];
  return ts.length === g.stops.length ? ts.sort()[0] : null;
}

export default function TripScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [van, setVan] = useState<Van | null>(null);
  const [serverStops, setStops] = useState<Stop[]>([]);
  const [ops, setOps] = useState<OutboxOp[]>([]);
  const [me, setMe] = useState<LatLng | null>(null);
  const [geometry, setGeometry] = useState<[number, number][]>([]);
  const [planError, setPlanError] = useState<string | null>(null);
  const [replanTick, setReplanTick] = useState(0);
  const [simulating, setSimulating] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const meRef = useLatest<LatLng | null>(me);

  const load = useCallback(async () => {
    const { data: t } = await supabase.from('trips').select('*').eq('id', id).single();
    if (!t) return;
    setTrip(t as Trip);
    const [{ data: v }, { data: s }] = await Promise.all([
      supabase.from('vans').select('*').eq('id', t.van_id).single(),
      supabase.from('trip_stops')
        .select('*, students(name, home_address, home_lat, home_lng, school_start, school_end, schools(name, address, lat, lng))')
        .eq('trip_id', id).order('position'),
    ]);
    setVan(v as Van);
    setStops((s ?? []) as unknown as Stop[]);
  }, [id]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => onReconnect(load), [load]);
  useRealtime(`trip-${id}`, [{ table: 'trip_stops', filter: `trip_id=eq.${id}` }], () => load());

  // o que o motorista marcou sem conexão aparece na hora, por cima dos dados do servidor
  const stops = useMemo(() => overlay(serverStops, ops), [serverStops, ops]);

  const toSchool = trip?.direction === 'to_school';
  const pickupOf = toSchool ? homePlace : schoolPlace;
  const dropOf = toSchool ? schoolPlace : homePlace;

  const pending = useMemo(() => stops.filter((s) => s.status === 'pending'), [stops]);
  const onboard = useMemo(() => stops.filter((s) => s.status === 'picked_up'), [stops]);
  const finished = useMemo(() => stops.filter((s) => s.status === 'dropped_off' || s.status === 'skipped'), [stops]);
  const planKey = stops.map((s) => `${s.id}:${s.status}`).sort().join(',');

  // Grupos ordenados pelo que o planejador gravou (position / drop_position)
  const pickupGroups = useMemo(() => group(pending, pickupOf)
    .sort((a, b) => Math.min(...a.stops.map((s) => s.position)) - Math.min(...b.stops.map((s) => s.position))),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [pending, toSchool]);
  const dropGroups = useMemo(() => group([...pending, ...onboard], dropOf)
    .sort((a, b) => Math.min(...a.stops.map((s) => s.drop_position ?? 9999)) - Math.min(...b.stops.map((s) => s.drop_position ?? 9999))),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [pending, onboard, toSchool]);

  // GPS real -> van_locations. No celular envia também em segundo plano; na web só com a página aberta.
  // Dependemos só do id da van: `van` é recarregado a cada evento realtime e reiniciaria o GPS.
  const vanId = van?.id;
  const publish = useCallback(async (p: LatLng, heading?: number | null) => {
    if (!vanId) return;
    setMe(p);
    await supabase.from('van_locations').upsert({
      van_id: vanId, lat: p.lat, lng: p.lng, heading: heading ?? null, updated_at: new Date().toISOString(),
    });
  }, [vanId]);

  useEffect(() => {
    if (!vanId || simulating || trip?.status !== 'in_progress') return;
    let sub: Location.LocationSubscription | undefined;
    const native = Platform.OS !== 'web';
    (async () => {
      try {
        if (native) {
          const r = await startTracking(vanId);
          if (!r.ok) { setGpsError(`${r.message}. Use "Simular GPS" para testar.`); return; }
          setGpsError(r.message ?? null);
        } else {
          const perm = await Location.requestForegroundPermissionsAsync();
          if (perm.status !== 'granted') { setGpsError('Permissão de localização negada. Use "Simular GPS" para testar.'); return; }
          setGpsError(null);
        }
        sub = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.High, timeInterval: 4000, distanceInterval: 10 },
          (l) => {
            const p = { lat: l.coords.latitude, lng: l.coords.longitude };
            if (native) setMe(p); // o envio é feito pela tarefa em segundo plano
            else publish(p, l.coords.heading);
          },
        );
      } catch (e) { setGpsError(`GPS indisponível (${(e as Error).message}). Use "Simular GPS" para testar.`); }
    })();
    return () => { sub?.remove(); };
  }, [vanId, simulating, trip?.status, publish]);

  // Rota: recalcula quando o conjunto/estado das paradas muda (cancelamento, embarque, entrega)
  useEffect(() => {
    if (!trip || !van || trip.status !== 'in_progress') return;
    if (pending.length + onboard.length === 0) { setGeometry([]); return; }
    let cancelled = false;
    (async () => {
      try {
        let pg = group(pending, pickupOf);
        let dg = group([...pending, ...onboard], dropOf);
        // com horários de todas as escolas, a ordem delas é fixa (mais cedo primeiro)
        const timeField = toSchool ? 'school_start' : 'school_end';
        const sortByTime = (gs: Group[]) => {
          const times = gs.map((g) => groupTime(g, timeField));
          if (gs.length < 2 || times.some((t) => !t)) return null;
          return [...gs].sort((a, b) => groupTime(a, timeField)!.localeCompare(groupTime(b, timeField)!));
        };
        let fixedPickup = false, fixedDrop = false;
        if (toSchool) { const s = sortByTime(dg); if (s) { dg = s; fixedDrop = true; } }
        else { const s = sortByTime(pg); if (s) { pg = s; fixedPickup = true; } }

        const pickups = pg.map((g) => g.place);
        const drops = dg.map((g) => g.place);
        const start = meRef.current ?? pickups[0] ?? drops[0];
        const plan = await planTrip(start, pickups, drops, { fixedPickupOrder: fixedPickup, fixedDropoffOrder: fixedDrop });
        if (cancelled) return;
        setPlanError(null);
        setGeometry(plan.geometry);

        const now = Date.now();
        const patch = new Map<string, Record<string, unknown>>();
        pg.forEach((g, i) => {
          const rank = plan.pickupOrder.indexOf(i) + 1;
          for (const s of g.stops) patch.set(s.id, { ...patch.get(s.id), position: rank, eta: new Date(now + plan.pickupEta[i] * 1000).toISOString() });
        });
        dg.forEach((g, i) => {
          const rank = plan.dropoffOrder.indexOf(i) + 1;
          for (const s of g.stops) patch.set(s.id, { ...patch.get(s.id), drop_position: rank, dropoff_eta: new Date(now + plan.dropoffEta[i] * 1000).toISOString() });
        });
        await Promise.all([...patch].map(([sid, p]) => supabase.from('trip_stops').update(p).eq('id', sid)));
      } catch (e) { if (!cancelled) setPlanError((e as Error).message); }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planKey, trip?.status, van?.id, replanTick]);

  // Simulador de GPS (teste/demonstração): percorre a rota calculada
  const geoRef = useLatest(geometry);
  useEffect(() => {
    if (!simulating) return;
    let i = 0;
    const t = setInterval(() => {
      const g = geoRef.current;
      if (g.length === 0) return;
      const step = Math.max(1, Math.floor(g.length / 60));
      i = Math.min(i + step, g.length - 1);
      publish({ lat: g[i][0], lng: g[i][1] });
    }, 1500);
    return () => clearInterval(t);
  }, [simulating, publish, geoRef]);

  const flushOutbox = useCallback(async () => {
    const rest = await outbox.flush(async (op) => {
      const { error } = await supabase.from('trip_stops').update({ status: op.status, completed_at: op.at }).in('id', op.ids);
      if (!error) return 'ok';
      return isOnline() ? 'drop' : 'retry'; // recusado pelo servidor: descarta; sem conexão: tenta depois
    });
    setOps(rest);
    load();
  }, [load]);

  useEffect(() => {
    outbox.list().then((l) => { setOps(l); if (l.length && isOnline()) flushOutbox(); });
  }, [flushOutbox]);
  useEffect(() => onReconnect(flushOutbox), [flushOutbox]);

  async function mark(list: Stop[], status: 'picked_up' | 'dropped_off' | 'skipped') {
    const at = new Date().toISOString();
    const { error } = await supabase.from('trip_stops').update({ status, completed_at: at }).in('id', list.map((s) => s.id));
    if (error) {
      if (!isOnline()) { setOps(await outbox.enqueue({ ids: list.map((s) => s.id), status, at })); return; }
      notify('Erro', error.message);
    }
    load();
  }

  /** Abre o app de mapas do aparelho com a parada como destino (Google Maps abre no Apple Maps/Waze se preferido). */
  function navigateTo(p: Place) {
    Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}&travelmode=driving`);
  }

  async function sendNotice(message: string) {
    const { data, error } = await supabase.rpc('notify_trip_guardians', { p_trip: id, p_message: message });
    if (error) return notify('Erro', error.message);
    notify('Aviso enviado', `${data} responsável(is) avisado(s).`);
  }

  async function doFinish() {
    const { error } = await supabase.rpc('finish_trip', { p_trip: id });
    if (error) return notify('Erro', error.message);
    await stopTracking();
    router.back();
  }

  function finish() {
    const open = pending.length + onboard.length;
    if (open === 0) return doFinish();
    confirmAction(
      'Finalizar com alunos sem confirmação',
      `Ainda há ${onboard.length} aluno(s) a bordo e ${pending.length} sem embarque confirmado. Os responsáveis serão avisados de que a viagem foi encerrada sem confirmação.`,
      doFinish,
    );
  }

  if (!trip || !van) return <View style={ui.screen}><Text>Carregando…</Text></View>;

  const markers = [
    ...pickupGroups.map((g, i) => ({ lat: g.place.lat, lng: g.place.lng, label: String(i + 1), color: colors.primary })),
    ...dropGroups.map((g) => ({ lat: g.place.lat, lng: g.place.lng, label: g.place.kind === 'school' ? '🏫' : '🏠', color: colors.ok })),
  ];
  const pickupVerb = toSchool ? 'Buscar em casa' : 'Buscar na escola';
  const dropVerb = toSchool ? 'Entregar na escola' : 'Entregar em casa';

  return (
    <ScrollView contentContainerStyle={ui.scroll}>
      <Text style={{ fontSize: 20, fontWeight: '700' }}>{directionLabel[trip.direction]}</Text>
      <LiveMap state={{ markers, route: geometry, van: me, fitKey: `${planKey}-${geometry.length}` }} />
      {ops.length > 0 && (
        <Text style={ui.error}>{ops.length} ação(ões) aguardando conexão para serem enviadas aos pais.</Text>
      )}
      {planError && <Text style={ui.error}>Rota: {planError}</Text>}
      {gpsError && <Text style={ui.muted}>{gpsError}</Text>}

      <View style={ui.row}>
        <Pressable accessibilityRole="button" style={[ui.buttonSecondary, { flex: 1 }]} onPress={() => setReplanTick((n) => n + 1)}>
          <Text style={ui.buttonSecondaryText}>Recalcular rota</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={[ui.buttonSecondary, { flex: 1 }, simulating && { borderColor: colors.blue }]} onPress={() => setSimulating((v) => !v)}>
          <Text style={ui.buttonSecondaryText}>{simulating ? 'Parar simulação' : 'Simular GPS'}</Text>
        </Pressable>
      </View>

      <Text style={ui.h2}>Avisar os pais</Text>
      <View style={[ui.row, { flexWrap: 'wrap' }]}>
        {['Atraso de 10 minutos', 'Atraso de 20 minutos', 'Trânsito intenso, chegaremos atrasados'].map((m) => (
          <Pressable accessibilityRole="button" key={m} style={ui.chipSmall} onPress={() => sendNotice(m)}>
            <Text style={ui.chipText}>{m}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={ui.h2}>{pickupVerb} ({pending.length})</Text>
      {pickupGroups.length === 0 && <Text style={ui.muted}>Nenhuma busca pendente.</Text>}
      {pickupGroups.map((g, gi) => (
        <View key={g.place.key} style={ui.card}>
          <Text style={{ fontWeight: '700' }}>{gi + 1}. {g.place.kind === 'school' ? '🏫 ' : '🏠 '}{g.place.label}</Text>
          {gi === 0 && (
            <Pressable accessibilityRole="button" style={ui.buttonSecondary} onPress={() => navigateTo(g.place)}>
              <Text style={ui.buttonSecondaryText}>🧭 Navegar até aqui</Text>
            </Pressable>
          )}
          {g.stops.map((s) => (
            <View key={s.id} style={{ gap: 6 }}>
              <Text>{s.students.name} <Text style={ui.muted}>· previsto {formatTime(s.eta)}</Text></Text>
              {g.place.kind === 'home' && <Text style={ui.muted}>{s.alt_lat != null ? `📍 ${s.alt_label}` : s.students.home_address}</Text>}
              <View style={ui.row}>
                <Pressable accessibilityRole="button" style={[ui.button, { flex: 2 }]} onPress={() => mark([s], 'picked_up')}>
                  <Text style={ui.buttonText}>Embarcou</Text>
                </Pressable>
                <Pressable accessibilityRole="button" style={[ui.buttonSecondary, { flex: 1 }]} onPress={() => mark([s], 'skipped')}>
                  <Text style={ui.buttonSecondaryText}>Pular</Text>
                </Pressable>
              </View>
            </View>
          ))}
          {g.stops.length > 1 && (
            <Pressable accessibilityRole="button" style={ui.buttonSecondary} onPress={() => mark(g.stops, 'picked_up')}>
              <Text style={ui.buttonSecondaryText}>Todos embarcaram</Text>
            </Pressable>
          )}
        </View>
      ))}

      <Text style={ui.h2}>{dropVerb} ({pending.length + onboard.length})</Text>
      {dropGroups.length === 0 && <Text style={ui.muted}>Nenhuma entrega pendente.</Text>}
      {dropGroups.map((g, gi) => {
        const aboard = g.stops.filter((s) => s.status === 'picked_up');
        return (
          <View key={g.place.key} style={ui.card}>
            <Text style={{ fontWeight: '700' }}>{gi + 1}. {g.place.kind === 'school' ? '🏫 ' : '🏠 '}{g.place.label}</Text>
            {gi === 0 && pending.length === 0 && (
              <Pressable accessibilityRole="button" style={ui.buttonSecondary} onPress={() => navigateTo(g.place)}>
                <Text style={ui.buttonSecondaryText}>🧭 Navegar até aqui</Text>
              </Pressable>
            )}
            {g.stops.map((s) => (
              <View key={s.id} style={[ui.row, { alignItems: 'center' }]}>
                <Text style={{ flex: 1 }}>
                  {s.students.name} <Text style={ui.muted}>· chegada {formatTime(s.dropoff_eta)}{s.status === 'pending' ? ' · ainda não embarcou' : ''}</Text>
                </Text>
                {s.status === 'picked_up' && (
                  <Pressable accessibilityRole="button" style={[ui.button, { paddingVertical: 10 }]} onPress={() => mark([s], 'dropped_off')}>
                    <Text style={ui.buttonText}>Entregue</Text>
                  </Pressable>
                )}
              </View>
            ))}
            {aboard.length > 1 && (
              <Pressable accessibilityRole="button" style={ui.buttonSecondary} onPress={() => mark(aboard, 'dropped_off')}>
                <Text style={ui.buttonSecondaryText}>Entregar todos a bordo</Text>
              </Pressable>
            )}
          </View>
        );
      })}

      {finished.length > 0 && <Text style={ui.h2}>Concluídos / cancelados</Text>}
      {finished.map((s) => (
        <Text key={s.id} style={ui.muted}>
          {s.status === 'skipped' ? '✖ não vai' : '✔ entregue'} — {s.students.name}
        </Text>
      ))}

      {trip.status === 'in_progress' && (
        <Pressable accessibilityRole="button" style={ui.button} onPress={finish}>
          <Text style={ui.buttonText}>Finalizar viagem</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}
