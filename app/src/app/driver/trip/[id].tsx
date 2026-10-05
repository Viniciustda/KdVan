import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Platform } from 'react-native';
import * as Location from 'expo-location';
import { startTracking, stopTracking } from '../../../lib/tracking';
import { supabase } from '../../../lib/supabase';
import { useRealtime } from '../../../lib/useRealtime';
import { planRoute } from '../../../lib/route';
import { formatTime } from '../../../lib/dates';
import { LiveMap } from '../../../components/Map';
import { notify, ui, colors } from '../../../lib/ui';
import { directionLabel, type LatLng, type Trip, type TripStop, type Van } from '../../../lib/types';

type Stop = TripStop & { students: { name: string; home_address: string; home_lat: number; home_lng: number } };

export default function TripScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [van, setVan] = useState<Van | null>(null);
  const [stops, setStops] = useState<Stop[]>([]);
  const [me, setMe] = useState<LatLng | null>(null);
  const [geometry, setGeometry] = useState<[number, number][]>([]);
  const [planError, setPlanError] = useState<string | null>(null);
  const [replanTick, setReplanTick] = useState(0);
  const [simulating, setSimulating] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const meRef = useRef<LatLng | null>(null);
  meRef.current = me;

  const load = useCallback(async () => {
    const { data: t } = await supabase.from('trips').select('*').eq('id', id).single();
    if (!t) return;
    setTrip(t as Trip);
    const [{ data: v }, { data: s }] = await Promise.all([
      supabase.from('vans').select('*').eq('id', t.van_id).single(),
      supabase.from('trip_stops').select('*, students(name, home_address, home_lat, home_lng)').eq('trip_id', id).order('position'),
    ]);
    setVan(v as Van);
    setStops((s ?? []) as Stop[]);
  }, [id]);

  useEffect(() => { load(); }, [load]);
  useRealtime(`trip-${id}`, [{ table: 'trip_stops', filter: `trip_id=eq.${id}` }], () => load());

  const toSchool = trip?.direction === 'to_school';
  // paradas que ainda faltam: na ida, quem não embarcou; na volta, quem não foi entregue
  const remaining = useMemo(
    () => stops.filter((s) => (toSchool ? s.status === 'pending' : s.status === 'picked_up')).sort((a, b) => a.position - b.position),
    [stops, toSchool],
  );
  const remainingKey = remaining.map((s) => s.id).sort().join(',');
  const school: LatLng | null = van?.school_lat != null ? { lat: van.school_lat, lng: van.school_lng! } : null;

  // GPS real -> van_locations. No celular envia também em segundo plano; na web só com a página aberta.
  const publish = useCallback(async (p: LatLng, heading?: number | null) => {
    if (!van) return;
    setMe(p);
    await supabase.from('van_locations').upsert({
      van_id: van.id, lat: p.lat, lng: p.lng, heading: heading ?? null, updated_at: new Date().toISOString(),
    });
  }, [van]);

  useEffect(() => {
    if (!van || simulating || trip?.status !== 'in_progress') return;
    let sub: Location.LocationSubscription | undefined;
    const native = Platform.OS !== 'web';
    (async () => {
      try {
        if (native) {
          const r = await startTracking(van.id);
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
  }, [van, simulating, trip?.status, publish]);

  // Rota otimizada: recalcula quando o conjunto de paradas restantes muda
  useEffect(() => {
    if (!trip || !van || trip.status !== 'in_progress') return;
    if (remaining.length === 0) { setGeometry([]); return; }
    let cancelled = false;
    (async () => {
      try {
        const homes = remaining.map((s) => ({ lat: s.students.home_lat, lng: s.students.home_lng }));
        const start = meRef.current ?? (toSchool ? homes[0] : school ?? homes[0]);
        const plan = await planRoute(start, homes, toSchool ? school ?? undefined : undefined);
        if (cancelled) return;
        setPlanError(null);
        setGeometry(plan.geometry);
        const now = Date.now();
        await Promise.all(plan.order.map((idx, pos) =>
          supabase.from('trip_stops').update({
            position: pos + 1, eta: new Date(now + plan.etaSeconds[idx] * 1000).toISOString(),
          }).eq('id', remaining[idx].id)));
      } catch (e) { if (!cancelled) setPlanError((e as Error).message); }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remainingKey, trip?.status, van?.id, replanTick]);

  // Simulador de GPS (teste/demonstração): percorre a rota calculada
  const geoRef = useRef(geometry);
  geoRef.current = geometry;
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
  }, [simulating, publish]);

  async function mark(s: Stop, status: 'picked_up' | 'dropped_off' | 'skipped') {
    const { error } = await supabase.from('trip_stops').update({ status, completed_at: new Date().toISOString() }).eq('id', s.id);
    if (error) notify('Erro', error.message);
    load();
  }

  async function finish() {
    const { error } = await supabase.rpc('finish_trip', { p_trip: id });
    if (error) return notify('Erro', error.message);
    await stopTracking();
    router.back();
  }

  if (!trip || !van) return <View style={ui.screen}><Text>Carregando…</Text></View>;

  const markers = [
    ...remaining.map((s, i) => ({ lat: s.students.home_lat, lng: s.students.home_lng, label: String(i + 1), color: colors.primary })),
    ...(school ? [{ lat: school.lat, lng: school.lng, label: '🏫', color: colors.ok }] : []),
  ];
  const done = stops.filter((s) => !remaining.includes(s));

  return (
    <ScrollView contentContainerStyle={ui.scroll}>
      <Text style={{ fontSize: 20, fontWeight: '700' }}>{directionLabel[trip.direction]}</Text>
      <LiveMap state={{ markers, route: geometry, van: me, fitKey: `${remainingKey}-${geometry.length}` }} />
      {planError && <Text style={ui.error}>Rota: {planError}</Text>}
      {gpsError && <Text style={ui.muted}>{gpsError}</Text>}

      <View style={ui.row}>
        <Pressable style={[ui.buttonSecondary, { flex: 1 }]} onPress={() => setReplanTick((n) => n + 1)}>
          <Text style={ui.buttonSecondaryText}>Recalcular rota</Text>
        </Pressable>
        <Pressable style={[ui.buttonSecondary, { flex: 1 }, simulating && { borderColor: colors.blue }]} onPress={() => setSimulating((v) => !v)}>
          <Text style={ui.buttonSecondaryText}>{simulating ? 'Parar simulação' : 'Simular GPS'}</Text>
        </Pressable>
      </View>

      <Text style={ui.h2}>{toSchool ? 'Próximas paradas' : 'Próximas entregas'} ({remaining.length})</Text>
      {remaining.length === 0 && <Text style={ui.muted}>Nenhuma parada pendente.</Text>}
      {remaining.map((s, i) => (
        <View key={s.id} style={ui.card}>
          <Text style={{ fontWeight: '700' }}>{i + 1}. {s.students.name} · chegada {formatTime(s.eta)}</Text>
          <Text style={ui.muted}>{s.students.home_address}</Text>
          <View style={ui.row}>
            <Pressable style={[ui.button, { flex: 2 }]} onPress={() => mark(s, toSchool ? 'picked_up' : 'dropped_off')}>
              <Text style={ui.buttonText}>{toSchool ? 'Embarcou' : 'Entregue'}</Text>
            </Pressable>
            {toSchool && (
              <Pressable style={[ui.buttonSecondary, { flex: 1 }]} onPress={() => mark(s, 'skipped')}>
                <Text style={ui.buttonSecondaryText}>Pular</Text>
              </Pressable>
            )}
          </View>
        </View>
      ))}

      {done.length > 0 && <Text style={ui.h2}>Concluídos / cancelados</Text>}
      {done.map((s) => (
        <Text key={s.id} style={ui.muted}>
          {s.status === 'skipped' ? '✖ não vai' : s.status === 'picked_up' ? '✔ a bordo' : '✔ entregue'} — {s.students.name}
        </Text>
      ))}

      {trip.status === 'in_progress' && (
        <Pressable style={ui.button} onPress={finish}>
          <Text style={ui.buttonText}>Finalizar viagem</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}
