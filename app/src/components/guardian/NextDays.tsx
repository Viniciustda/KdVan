import { useState } from 'react';
import { View } from 'react-native';
import { attends, setAltPlace, setDayAttendance, type Override } from '../../lib/attendance';
import { formatDay } from '../../lib/dates';
import { friendlyError } from '../../lib/errors';
import type { GeoResult } from '../../lib/geocode';
import { useTheme, useUi } from '../../lib/theme';
import type { Direction, Schedule } from '../../lib/types';
import { AddressPicker } from '../AddressPicker';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Chip } from '../ui/Chip';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';

const DIRS: Direction[] = ['to_school', 'to_home'];

/** Próximos 14 dias: avisar que não vai, dia extra e local diferente por dia. */
export function NextDays({ studentId, userId, today, days, schedules, overrides, closures, onChanged }: {
  studentId: string; userId: string; today: string; days: string[];
  schedules: Schedule[]; overrides: Override[]; closures: Record<string, string | null>; onChanged: () => void;
}) {
  const ui = useUi();
  const { colors } = useTheme();
  const toast = useToast();
  const [altDate, setAltDate] = useState<string | null>(null);
  const [altPick, setAltPick] = useState<GeoResult | null>(null);

  async function toggleDay(date: string, dir: Direction) {
    try {
      const now = attends(schedules, overrides, date, dir);
      await setDayAttendance({ studentId, date, dir, want: !now, userId, schedules, overrides });
      onChanged();
    } catch (e) { toast.show(friendlyError(e), 'error'); }
  }

  async function saveAlt(date: string, place: GeoResult | null) {
    try {
      const now = { to_school: attends(schedules, overrides, date, 'to_school'), to_home: attends(schedules, overrides, date, 'to_home') };
      const routine = { to_school: attends(schedules, [], date, 'to_school'), to_home: attends(schedules, [], date, 'to_home') };
      await setAltPlace(studentId, date, place ? { label: place.label, lat: place.lat, lng: place.lng } : null, now, routine, userId);
      setAltDate(null); setAltPick(null);
      toast.show(place ? 'Local do dia atualizado.' : 'Voltou ao endereço de casa.');
      onChanged();
    } catch (e) { toast.show(friendlyError(e), 'error'); }
  }

  return (
    <>
      <Text style={ui.h2} accessibilityRole="header">Próximos dias</Text>
      <Text style={ui.muted}>Toque em Ida/Volta para avisar que não vai ou adicionar um dia extra (ex.: evento escolar). Use 📍 para um local diferente no dia.</Text>
      <Card>
        {days.map((date) => {
          const closed = date in closures;
          const alt = overrides.find((o) => o.date === date && o.alt_lat != null);
          return (
            <View key={date} style={{ gap: 6 }}>
              <View style={[ui.row, { alignItems: 'center' }]}>
                <Text style={{ width: 92, fontWeight: date === today ? '700' : '400' }}>{formatDay(date)}</Text>
                {closed ? (
                  <Text style={{ flex: 1, color: colors.danger, fontWeight: '600' }}>🚫 Sem transporte{closures[date] ? `: ${closures[date]}` : ''}</Text>
                ) : (
                  <>
                    {DIRS.map((dir) => {
                      const on = attends(schedules, overrides, date, dir);
                      const changed = on !== attends(schedules, [], date, dir);
                      const label = (dir === 'to_school' ? 'Ida' : 'Volta') + (changed ? (on ? ' (extra)' : ' (não vai)') : '');
                      return <Chip key={dir} flex={1} label={label} selected={on} tone={changed ? 'info' : undefined}
                        accessibilityLabel={`${formatDay(date)}, ${dir === 'to_school' ? 'ida' : 'volta'}: ${on ? 'vai' : 'não vai'}`}
                        onPress={() => toggleDay(date, dir)} />;
                    })}
                    <Chip label="📍" tone={alt ? 'info' : undefined} accessibilityLabel={`Local diferente em ${formatDay(date)}`}
                      onPress={() => { setAltPick(null); setAltDate(altDate === date ? null : date); }} />
                  </>
                )}
              </View>
              {alt && !closed && <Text style={ui.muted}>📍 Neste dia: {alt.alt_label}</Text>}
              {altDate === date && !closed && (
                <Card tone="quiet">
                  <Text style={{ fontWeight: '600' }}>Local diferente em {formatDay(date)}</Text>
                  <Text style={ui.muted}>A van busca e entrega neste local em vez de em casa (ex.: casa dos avós).</Text>
                  <AddressPicker placeholder="Endereço neste dia" value={altPick} onChange={setAltPick} />
                  {altPick && <Button title="Usar este local" onPress={() => saveAlt(date, altPick)} />}
                  {alt && <Button title="Voltar ao endereço de casa" variant="secondary" onPress={() => saveAlt(date, null)} />}
                </Card>
              )}
            </View>
          );
        })}
      </Card>
    </>
  );
}
