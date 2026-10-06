import { useEffect, useState } from 'react';
import { directionLabel, type School, type Student, type Trip, type TripStop, type Van, type VanLocation } from '../../lib/types';
import { etaText, formatDay, formatTime } from '../../lib/dates';
import { useTheme, useUi, type Palette } from '../../lib/theme';
import { LiveMap } from '../Map';
import { Card } from '../ui/Card';
import { Text } from '../ui/Text';

function statusText(trip: Trip, stop: TripStop | undefined, c: Palette): { text: string; color: string } {
  if (!stop) return { text: 'Seu filho não está nesta viagem', color: c.textMuted };
  if (stop.status === 'skipped') return { text: 'Seu filho não vai nesta viagem', color: c.textMuted };
  if (trip.status === 'completed' && stop.status !== 'dropped_off') {
    return { text: 'Viagem encerrada SEM confirmação de entrega. Entre em contato com o motorista.', color: c.danger };
  }
  const toSchool = trip.direction === 'to_school';
  if (stop.status === 'pending') {
    const eta = stop.eta ? ` · previsto ${etaText(stop.eta)}` : '';
    return { text: toSchool ? `Van a caminho da sua casa${eta}` : `Aguardando a van na escola${eta}`, color: c.blue };
  }
  if (stop.status === 'picked_up') {
    const eta = stop.dropoff_eta ? ` · chegada prevista ${etaText(stop.dropoff_eta)}` : '';
    return {
      text: toSchool
        ? `Seu filho foi buscado às ${formatTime(stop.completed_at)} e está a caminho da escola${eta}`
        : `Seu filho saiu da escola às ${formatTime(stop.completed_at)} e está a caminho de casa${eta}`,
      color: c.ok,
    };
  }
  return {
    text: toSchool ? `Seu filho chegou na escola às ${formatTime(stop.completed_at)}` : `Seu filho chegou em casa às ${formatTime(stop.completed_at)}`,
    color: c.ok,
  };
}

/** "Hoje": situação da viagem, status do filho e mapa ao vivo com a van. */
export function TodayCard({ day, student, school, van, trips, stops, loc, closure, ahead }: {
  day: string; student: Student; school: School | null; van: Van | null;
  trips: Trip[]; stops: TripStop[]; loc: VanLocation | null; closure: { reason: string | null } | null; ahead: number | null;
}) {
  const ui = useUi();
  const { colors, isDark } = useTheme();
  const [now, setNow] = useState(() => Date.now());
  const activeTrip = trips.find((t) => t.status === 'in_progress');
  const shownTrip = activeTrip ?? [...trips].reverse().find((t) => t.status === 'completed');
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
  const status = shownTrip ? statusText(shownTrip, shownStop, colors) : null;

  return (
    <Card>
      <Text style={ui.h2} accessibilityRole="header">Hoje · {formatDay(day)}</Text>
      <Text style={ui.muted}>Van: {van?.name ?? '…'}</Text>
      {closure && <Text style={{ color: colors.danger, fontWeight: '700' }}>🚫 Hoje não há transporte{closure.reason ? `: ${closure.reason}` : ''}</Text>}
      {shownTrip && status ? (
        <>
          <Text style={ui.muted}>{directionLabel[shownTrip.direction]} · {shownTrip.status === 'in_progress' ? 'em andamento' : 'concluída'}</Text>
          <Text accessibilityLiveRegion="polite" style={{ fontSize: 16, fontWeight: '700', color: status.color }}>{status.text}</Text>
          {activeTrip && ahead != null && (
            <Text style={ui.muted}>
              {ahead === 0 ? 'Você é a próxima parada da van.' : `Faltam ${ahead} parada${ahead > 1 ? 's' : ''} antes da sua.`}
            </Text>
          )}
        </>
      ) : (
        !closure && <Text style={ui.muted}>A viagem de hoje ainda não começou.</Text>
      )}
      {activeTrip && (
        <LiveMap state={{ markers, route: [], van: loc ? { lat: loc.lat, lng: loc.lng } : null, fitKey: `${activeTrip.id}-${loc ? 'v' : 'n'}`, dark: isDark }} />
      )}
      {activeTrip && !loc && <Text style={ui.muted}>Aguardando o sinal de GPS da van…</Text>}
      {activeTrip && age != null && (
        <Text accessibilityLiveRegion="polite" style={age > 90 ? { color: colors.danger, fontWeight: '600' } : ui.muted}>
          {age > 90 ? `⚠️ Sinal de GPS fraco: última posição há ${Math.round(age / 60)} min` : age < 10 ? 'Posição atualizada agora' : `Posição atualizada há ${age}s`}
        </Text>
      )}
    </Card>
  );
}
