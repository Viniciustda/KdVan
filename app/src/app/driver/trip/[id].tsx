import { useEffect, useMemo, useRef, useState } from 'react';
import { Linking, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import type { LatLng } from '../../../lib/types';
import { friendlyError } from '../../../lib/errors';
import { supabase } from '../../../lib/supabase';
import { useTheme, useUi } from '../../../lib/theme';
import { stopTracking } from '../../../lib/tracking';
import { byDropOrder, byPickupOrder, dropPlaceOf, groupStops, nearbyGroup, pickupPlaceOf, type Group, type Place } from '../../../lib/tripPlan';
import { confirmAction } from '../../../lib/ui';
import { useTrip } from '../../../lib/useTrip';
import { useTripGps } from '../../../lib/useTripGps';
import { useTripPlanner } from '../../../lib/useTripPlanner';
import { LiveMap } from '../../../components/Map';
import { StopGroupCard } from '../../../components/driver/StopGroupCard';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { Icon } from '../../../components/ui/Icon';
import { IconCircle } from '../../../components/ui/IconCircle';
import { Pill } from '../../../components/ui/Pill';
import { ProgressBar } from '../../../components/ui/ProgressBar';
import { Screen } from '../../../components/ui/Screen';
import { ScreenState } from '../../../components/ui/ScreenState';
import { Section } from '../../../components/ui/Section';
import { Text } from '../../../components/ui/Text';
import { useToast } from '../../../components/ui/Toast';

/** Segundos até a viagem ser finalizada sozinha quando todos já foram entregues (dá tempo de cancelar). */
const AUTO_FINISH_SECONDS = 8;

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

  const [countdown, setCountdown] = useState<number | null>(null);
  const [autoOff, setAutoOff] = useState(false);
  const finishing = useRef(false);
  async function doFinish() {
    if (finishing.current) return;
    finishing.current = true;
    setCountdown(null);
    const { error: e } = await supabase.rpc('finish_trip', { p_trip: id });
    if (e) { finishing.current = false; setAutoOff(true); return toast.show(friendlyError(e), 'error'); }
    await stopTracking();
    toast.show('Viagem finalizada.');
    router.back();
  }

  // Tudo entregue (e nada esperando conexão): finaliza sozinha após uma contagem, com opção de cancelar
  const allDone = !!active && stops.length > 0 && pending.length + onboard.length === 0 && ops.length === 0;
  useEffect(() => {
    if (!allDone || autoOff) { setCountdown(null); return; }
    setCountdown(AUTO_FINISH_SECONDS);
    const t = setInterval(() => setCountdown((c) => (c == null ? null : Math.max(0, c - 1))), 1000);
    return () => clearInterval(t);
  }, [allDone, autoOff]);
  useEffect(() => {
    if (countdown === 0) void doFinish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countdown]);

  if (loading) return <Screen><ScreenState kind="loading" count={3} /></Screen>;
  if (error || !trip || !van) return <Screen><ScreenState kind="error" message={error ?? undefined} onRetry={reload} /></Screen>;

  async function onMark(status: 'picked_up' | 'dropped_off' | 'skipped', list: Group['stops']) {
    const err = await mark(list, status);
    if (err) toast.show(err, 'error');
  }

  const navigateTo = (p: Place) => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}&travelmode=driving`);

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
  // progresso: cada aluno conta duas etapas (buscar e entregar); quem não vai conta como concluído
  const steps = stops.length * 2;
  const doneSteps = stops.reduce((n, s) => n + (s.status === 'pending' ? 0 : s.status === 'picked_up' ? 1 : 2), 0);

  return (
    <Screen>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <IconCircle name={toSchool ? 'school' : 'home'} tone={active ? 'info' : 'ok'} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 20, fontWeight: '800' }} accessibilityRole="header">{toSchool ? 'Ida para a escola' : 'Volta para casa'}</Text>
            <Text style={ui.muted}>{onboard.length} a bordo · {pending.length} a buscar · {finished.length} concluído(s)</Text>
          </View>
          {active ? <Pill tone="info" icon="radio-button-on" label="Ao vivo" /> : <Pill tone="ok" icon="checkmark" label="Encerrada" />}
        </View>
        <ProgressBar value={steps ? doneSteps / steps : 0} label="Progresso da viagem" />
      </Card>
      {staleError && <Text style={ui.error} accessibilityLiveRegion="polite">Não foi possível atualizar: {staleError}</Text>}
      <LiveMap state={{ markers, route: geometry, van: gps.me, fitKey: `${planKey}-${geometry.length}`, dark: isDark }} />
      {ops.length > 0 && (
        <Pill big tone="warn" icon="cloud-upload-outline" label={`${ops.length} ação(ões) aguardando conexão para serem enviadas aos pais.`} />
      )}
      {planner.planError && (
        <Card tone="quiet">
          <Text style={ui.error}>Não foi possível calcular a rota. Mostrando uma ordem aproximada.</Text>
          <Button title="Tentar calcular a rota de novo" icon="refresh" variant="secondary" onPress={planner.replan} />
        </Card>
      )}
      {gps.gpsError && <Text style={ui.muted}>{gps.gpsError}</Text>}
      {__DEV__ && <Button title={gps.simulating ? 'Parar simulação' : 'Simular GPS (teste)'} variant="ghost" small onPress={gps.toggleSimulating} />}

      {arrived && (
        <Card tone="info">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon name="location" color={colors.blue} />
            <Text style={{ fontWeight: '700', flex: 1 }} accessibilityLiveRegion="polite">Você chegou em {arrived.place.label}</Text>
          </View>
          {arrivalMode === 'pickup' ? (
            <Button title={`Embarcou (${arrived.stops.length})`} icon="checkmark" onPress={() => onMark('picked_up', arrived.stops)} />
          ) : arrived.stops.some((s) => s.status === 'picked_up') ? (
            <Button title="Entregar todos a bordo" icon="checkmark-done" onPress={() => onMark('dropped_off', arrived.stops.filter((s) => s.status === 'picked_up'))} />
          ) : null}
        </Card>
      )}

      {allDone ? (
        <Card tone="ok">
          <View style={{ alignItems: 'center', gap: 8 }}>
            <IconCircle name="checkmark-done" tone="ok" size={60} />
            <Text style={{ fontSize: 18, fontWeight: '800' }}>Tudo entregue!</Text>
            <Text style={[ui.muted, { textAlign: 'center' }]} accessibilityLiveRegion="polite">
              {countdown != null ? `Finalizando a viagem em ${countdown}s…` : 'Pode finalizar a viagem.'}
            </Text>
          </View>
          <Button title="Finalizar viagem" icon="flag" onPress={finish} />
          {countdown != null && <Button title="Ainda não" variant="ghost" small onPress={() => setAutoOff(true)} />}
        </Card>
      ) : pending.length > 0 ? (
        <>
          <Section title={`${toSchool ? 'Buscar em casa' : 'Buscar na escola'} (${pending.length})`} />
          {pickupGroups.map((g, i) => (
            <StopGroupCard key={g.place.key} mode="pickup" index={i} group={g} onMark={onMark} showNavigate={i === 0} onNavigate={() => navigateTo(g.place)} />
          ))}
        </>
      ) : (
        <>
          <Section title={`${toSchool ? 'Entregar na escola' : 'Entregar em casa'} (${onboard.length})`} />
          {dropGroups.map((g, i) => (
            <StopGroupCard key={g.place.key} mode="drop" index={i} group={g} onMark={onMark} showNavigate={i === 0} onNavigate={() => navigateTo(g.place)} />
          ))}
        </>
      )}

      {finished.length > 0 && (
        <>
          <Section title="Concluídos" />
          <Card>
            {finished.map((s) => (
              <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Icon name={s.status === 'skipped' ? 'remove-circle-outline' : 'checkmark-circle'} size={18} color={s.status === 'skipped' ? colors.textMuted : colors.ok} />
                <Text style={{ flex: 1 }}>{s.students.name}</Text>
                <Text style={[ui.muted, { fontSize: 13 }]}>{s.status === 'skipped' ? 'não vai' : 'entregue'}</Text>
              </View>
            ))}
          </Card>
        </>
      )}

      {active && !allDone && <Button title="Finalizar viagem" icon="flag-outline" variant="secondary" onPress={finish} />}
    </Screen>
  );
}
