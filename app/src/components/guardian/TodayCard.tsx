import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { formatTime } from '../../lib/dates';
import { liveStatus, pickTrip } from '../../lib/liveStatus';
import { toneColors, useTheme, useUi, type Tone } from '../../lib/theme';
import type { School, Student, Trip, TripStop, Van, VanLocation } from '../../lib/types';
import { LiveMap } from '../Map';
import { Card } from '../ui/Card';
import { Icon, type IconName } from '../ui/Icon';
import { IconCircle } from '../ui/IconCircle';
import { Pill } from '../ui/Pill';
import { Text } from '../ui/Text';

const TONE: Record<string, Tone> = { coming: 'info', waiting: 'info', onboard: 'ok', arrived: 'ok', skipped: 'neutral', absent: 'neutral', unconfirmed: 'danger' };

/** Linha do tempo da viagem: origem → a bordo → destino, com o horário de cada etapa concluída. */
function Journey({ trip, stop }: { trip: Trip; stop: TripStop }) {
  const { colors } = useTheme();
  const toSchool = trip.direction === 'to_school';
  const picked = stop.status === 'picked_up' || stop.status === 'dropped_off';
  const dropped = stop.status === 'dropped_off';
  const steps: { icon: IconName; label: string; done: boolean; time: string | null }[] = [
    { icon: toSchool ? 'home' : 'school', label: toSchool ? 'Casa' : 'Escola', done: picked, time: picked ? formatTime(stop.picked_at ?? stop.completed_at) : null },
    { icon: 'bus', label: 'A bordo', done: picked, time: null },
    { icon: toSchool ? 'school' : 'home', label: toSchool ? 'Escola' : 'Casa', done: dropped, time: dropped ? formatTime(stop.dropped_at ?? stop.completed_at) : null },
  ];
  const ok = toneColors(colors, 'ok');
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {steps.map((s, i) => (
        <View key={s.label} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' }}>
            <View style={{ flex: 1, height: 3, backgroundColor: i === 0 ? 'transparent' : s.done ? ok.fg : colors.border }} />
            <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: s.done ? ok.fg : colors.mutedSoft }}>
              <Icon name={s.icon} size={18} color={s.done ? '#ffffff' : colors.textMuted} />
            </View>
            <View style={{ flex: 1, height: 3, backgroundColor: i === steps.length - 1 ? 'transparent' : steps[i + 1].done ? ok.fg : colors.border }} />
          </View>
          <Text style={{ fontSize: 13, fontWeight: '600', color: s.done ? colors.text : colors.textMuted }}>{s.label}</Text>
          {s.time && <Text style={{ fontSize: 12, color: colors.textMuted }}>{s.time}</Text>}
        </View>
      ))}
    </View>
  );
}

/** "Hoje": situação da viagem, status do filho e mapa ao vivo com a van. */
export function TodayCard({ student, school, van, trips, stops, loc, closure, ahead }: {
  day: string; student: Student; school: School | null; van: Van | null;
  trips: Trip[]; stops: TripStop[]; loc: VanLocation | null; closure: { reason: string | null } | null; ahead: number | null;
}) {
  const ui = useUi();
  const { colors, isDark } = useTheme();
  const [now, setNow] = useState(() => Date.now());
  const activeTrip = trips.find((t) => t.status === 'in_progress');
  const shownTrip = pickTrip(trips);
  const shownStop = shownTrip ? stops.find((s) => s.trip_id === shownTrip.id) : undefined;
  const activeId = activeTrip?.id;

  useEffect(() => {
    if (!activeId) return;
    const t = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(t);
  }, [activeId]);
  const age = loc ? Math.max(0, Math.round((now - new Date(loc.updated_at).getTime()) / 1000)) : null;

  // se há um local diferente combinado para hoje, o mapa marca esse local em vez da casa
  const home = shownStop?.alt_lat != null && shownStop.alt_lng != null
    ? { lat: shownStop.alt_lat, lng: shownStop.alt_lng }
    : { lat: student.home_lat, lng: student.home_lng };
  const markers = [
    { ...home, label: '🏠', color: colors.blue },
    ...(school ? [{ lat: school.lat, lng: school.lng, label: '🏫', color: colors.ok }] : []),
  ];
  const status = shownTrip ? liveStatus(shownTrip, shownStop, now) : null;
  const tone = status ? toneColors(colors, TONE[status.kind]) : null;

  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <IconCircle name="bus" tone={activeTrip ? 'info' : 'warn'} />
        <View style={{ flex: 1 }}>
          <Text style={ui.h2} accessibilityRole="header">Hoje</Text>
          <Text style={ui.muted} numberOfLines={1}>{van?.name ?? '…'}</Text>
        </View>
        {shownTrip && (
          <Pill tone={shownTrip.status === 'in_progress' ? 'info' : 'neutral'}
            label={`${shownTrip.direction === 'to_school' ? 'Ida' : 'Volta'} · ${shownTrip.status === 'in_progress' ? 'agora' : 'concluída'}`} />
        )}
      </View>
      {closure && <Pill big tone="danger" icon="close-circle" label={`Hoje não há transporte${closure.reason ? `: ${closure.reason}` : ''}`} />}
      {shownTrip && status && tone ? (
        <>
          <View style={{ backgroundColor: tone.bg, borderRadius: 14, padding: 12 }}>
            <Text accessibilityLiveRegion="polite" style={{ fontSize: 16, fontWeight: '700', color: tone.fg, lineHeight: 22 }}>{status.text}</Text>
          </View>
          {shownStop && shownStop.status !== 'skipped' && <Journey trip={shownTrip} stop={shownStop} />}
          {activeTrip && ahead != null && (
            <Text style={{ fontWeight: '600' }}>
              {ahead === 0 ? 'Você é a próxima parada da van.' : `Faltam ${ahead} parada${ahead > 1 ? 's' : ''} antes da sua.`}
            </Text>
          )}
        </>
      ) : (
        !closure && <Text style={ui.muted}>A viagem de hoje ainda não começou. Você recebe um aviso quando a van sair.</Text>
      )}
      {activeTrip && (
        <LiveMap state={{ markers, route: [], van: loc ? { lat: loc.lat, lng: loc.lng } : null, fitKey: `${activeTrip.id}-${loc ? 'v' : 'n'}`, dark: isDark }} />
      )}
      {activeTrip && !loc && <Text style={ui.muted}>Aguardando o sinal de GPS da van…</Text>}
      {activeTrip && age != null && (
        <Text accessibilityLiveRegion="polite" style={age > 90 ? { color: colors.danger, fontWeight: '600' } : [ui.muted, { fontSize: 13 }]}>
          {age > 90 ? `⚠️ Sinal de GPS fraco: última posição há ${Math.round(age / 60)} min` : age < 10 ? 'Posição atualizada agora' : `Posição atualizada há ${age}s`}
        </Text>
      )}
    </Card>
  );
}
