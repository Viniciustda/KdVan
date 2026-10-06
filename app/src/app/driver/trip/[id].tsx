import { useMemo, useRef } from 'react';
import { Linking, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import type { LatLng } from '../../../lib/types';
import { friendlyError } from '../../../lib/errors';
import { supabase } from '../../../lib/supabase';
import { useTheme, useUi } from '../../../lib/theme';
import { stopTracking } from '../../../lib/tracking';
import { byDropOrder, byPickupOrder, dropPlaceOf, groupStops, nearbyGroup, pickupPlaceOf, type Group, type Place } from '../../../lib/tripPlan';
import { confirmAction } from '../../../lib/ui';
import { directionLabel } from '../../../lib/types';
import { useTrip } from '../../../lib/useTrip';
import { useTripGps } from '../../../lib/useTripGps';
import { useTripPlanner } from '../../../lib/useTripPlanner';
import { LiveMap } from '../../../components/Map';
import { NoticeForm } from '../../../components/driver/NoticeForm';
import { StopGroupCard } from '../../../components/driver/StopGroupCard';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { Screen } from '../../../components/ui/Screen';
import { ScreenState } from '../../../components/ui/ScreenState';
import { Text } from '../../../components/ui/Text';
import { useToast } from '../../../components/ui/Toast';

export default function TripScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const ui = useUi();
  const { colors, isDark } = useTheme();
  const toast = useToast();
  const { trip, van, stops, ops, mark, loading, error, staleError, reload } = useTrip(id);

  const toSchool = trip?.direction === 'to_school';
  const active = trip?.status === 'in_progress';
  const pending = useMemo(() => stops.filter((s) => s.status === 'pending'), [stops]);
  const onboard = useMemo(() => stops.filter((s) => s.status === 'picked_up'), [stops]);
  const finished = useMemo(() => stops.filter((s) => s.status === 'dropped_off' || s.status === 'skipped'), [stops]);

  // posição compartilhada: o GPS a atualiza e o planejador a lê ao recalcular (evita dependência circular)
  const positionRef = useRef<LatLng | null>(null);
  const planner = useTripPlanner(trip, van?.id, stops, positionRef);
  const gps = useTripGps(van?.id, !!active, planner.geometry, positionRef);
  const geometry = planner.geometry;

  const pickupGroups = useMemo<Group[]>(() => groupStops(pending, pickupPlaceOf(!!toSchool)).sort(byPickupOrder), [pending, toSchool]);
  const dropGroups = useMemo<Group[]>(() => groupStops([...pending, ...onboard], dropPlaceOf(!!toSchool)).sort(byDropOrder), [pending, onboard, toSchool]);

  // Chegada assistida: perto de uma parada, sugere o toque certo (embarque ou entrega) sem procurar na lista
  const arrivalMode = pending.length > 0 ? 'pickup' : 'drop';
  const arrived = active ? nearbyGroup(gps.me, arrivalMode === 'pickup' ? pickupGroups : dropGroups) : null;

  if (loading) return <Screen><ScreenState kind="loading" count={3} /></Screen>;
  if (error || !trip || !van) return <Screen><ScreenState kind="error" message={error ?? undefined} onRetry={reload} /></Screen>;

  async function onMark(status: 'picked_up' | 'dropped_off' | 'skipped', list: Group['stops']) {
    const err = await mark(list, status);
    if (err) toast.show(err, 'error');
  }

  const navigateTo = (p: Place) => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}&travelmode=driving`);

  async function doFinish() {
    const { error: e } = await supabase.rpc('finish_trip', { p_trip: id });
    if (e) return toast.show(friendlyError(e), 'error');
    await stopTracking();
    toast.show('Viagem finalizada.');
    router.back();
  }

  function finish() {
    if (pending.length + onboard.length === 0) return doFinish();
    confirmAction(
      'Finalizar com alunos sem confirmação',
      `Ainda há ${onboard.length} aluno(s) a bordo e ${pending.length} sem embarque confirmado. Os responsáveis serão avisados de que a viagem foi encerrada sem confirmação.`,
      doFinish,
    );
  }

  const markers = [
    ...pickupGroups.map((g, i) => ({ lat: g.place.lat, lng: g.place.lng, label: String(i + 1), color: colors.primary })),
    ...dropGroups.map((g) => ({ lat: g.place.lat, lng: g.place.lng, label: g.place.kind === 'school' ? '🏫' : '🏠', color: colors.ok })),
  ];
  const planKey = stops.map((s) => `${s.id}:${s.status}`).sort().join(',');

  return (
    <Screen>
      <Text style={{ fontSize: 22, fontWeight: '700' }} accessibilityRole="header">{directionLabel[trip.direction]}</Text>
      {staleError && <Text style={ui.error} accessibilityLiveRegion="polite">Não foi possível atualizar: {staleError}</Text>}
      <LiveMap state={{ markers, route: geometry, van: gps.me, fitKey: `${planKey}-${geometry.length}`, dark: isDark }} />
      {ops.length > 0 && <Text style={ui.error} accessibilityLiveRegion="polite">{ops.length} ação(ões) aguardando conexão para serem enviadas aos pais.</Text>}
      {planner.planError && <Text style={ui.error}>Rota: {planner.planError}</Text>}
      {gps.gpsError && <Text style={ui.muted}>{gps.gpsError}</Text>}

      <View style={ui.row}>
        <Button flex={1} title="Recalcular rota" variant="secondary" onPress={planner.replan} />
        <Button flex={1} title={gps.simulating ? 'Parar simulação' : 'Simular GPS'} variant="secondary" onPress={gps.toggleSimulating} />
      </View>

      {arrived && (
        <Card tone="info">
          <Text style={{ fontWeight: '700' }} accessibilityLiveRegion="polite">📍 Você chegou em {arrived.place.label}</Text>
          {arrivalMode === 'pickup' ? (
            <Button title={`Embarcou (${arrived.stops.length})`} onPress={() => onMark('picked_up', arrived.stops)} />
          ) : arrived.stops.some((s) => s.status === 'picked_up') ? (
            <Button title="Entregar todos a bordo" onPress={() => onMark('dropped_off', arrived.stops.filter((s) => s.status === 'picked_up'))} />
          ) : null}
        </Card>
      )}

      {active && <NoticeForm tripId={trip.id} />}

      <Text style={ui.h2} accessibilityRole="header">{toSchool ? 'Buscar em casa' : 'Buscar na escola'} ({pending.length})</Text>
      {pickupGroups.length === 0 && <Text style={ui.muted}>Nenhuma busca pendente.</Text>}
      {pickupGroups.map((g, i) => (
        <StopGroupCard key={g.place.key} mode="pickup" index={i} group={g} onMark={onMark} showNavigate={i === 0} onNavigate={() => navigateTo(g.place)} />
      ))}

      <Text style={ui.h2} accessibilityRole="header">{toSchool ? 'Entregar na escola' : 'Entregar em casa'} ({pending.length + onboard.length})</Text>
      {dropGroups.length === 0 && <Text style={ui.muted}>Nenhuma entrega pendente.</Text>}
      {dropGroups.map((g, i) => (
        <StopGroupCard key={g.place.key} mode="drop" index={i} group={g} onMark={onMark} showNavigate={i === 0 && pending.length === 0} onNavigate={() => navigateTo(g.place)} />
      ))}

      {finished.length > 0 && <Text style={ui.h2} accessibilityRole="header">Concluídos / cancelados</Text>}
      {finished.map((s) => (
        <Text key={s.id} style={ui.muted}>{s.status === 'skipped' ? '✖ não vai' : '✔ entregue'} — {s.students.name}</Text>
      ))}

      {active && <Button title="Finalizar viagem" onPress={finish} />}
    </Screen>
  );
}
