import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { friendlyError } from '../../lib/errors';
import { weekdayShort } from '../../lib/dates';
import { supabase } from '../../lib/supabase';
import { useTheme, useUi } from '../../lib/theme';
import type { Direction, Schedule } from '../../lib/types';
import { Card } from '../ui/Card';
import { Icon } from '../ui/Icon';
import { Section } from '../ui/Section';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';

const DIRS: Direction[] = ['to_school', 'to_home'];
const ORDER = [1, 2, 3, 4, 5, 6, 0]; // segunda a domingo

/** Rotina semanal numa grade compacta: dias nas colunas, ida e volta nas linhas. */
export function WeeklyRoutine({ studentId, schedules, onChanged }: { studentId: string; schedules: Schedule[]; onChanged: () => void }) {
  const ui = useUi();
  const { colors } = useTheme();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);

  async function toggle(weekday: number, dir: Direction) {
    if (busy) return;
    const cur = schedules.find((s) => s.weekday === weekday);
    const row = { student_id: studentId, weekday, to_school: cur?.to_school ?? false, to_home: cur?.to_home ?? false };
    if (dir === 'to_school') row.to_school = !row.to_school; else row.to_home = !row.to_home;
    setBusy(`${weekday}:${dir}`);
    const { error } = await supabase.from('schedules').upsert(row, { onConflict: 'student_id,weekday' });
    setBusy(null);
    if (error) return toast.show(friendlyError(error), 'error');
    onChanged();
  }

  return (
    <>
      <Section title="Rotina semanal" />
      <Card>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          <View style={{ width: 48 }} />
          {ORDER.map((wd) => (
            <Text key={wd} style={{ flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '700', color: colors.textMuted }}>{weekdayShort[wd]}</Text>
          ))}
        </View>
        {DIRS.map((dir) => (
          <View key={dir} style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
            <Text style={{ width: 48, fontWeight: '600', fontSize: 14 }}>{dir === 'to_school' ? 'Ida' : 'Volta'}</Text>
            {ORDER.map((wd) => {
              const label = weekdayShort[wd];
              const s = schedules.find((x) => x.weekday === wd);
              const on = dir === 'to_school' ? !!s?.to_school : !!s?.to_home;
              return (
                <Pressable key={wd} accessibilityRole="button" accessibilityLabel={`${label}, ${dir === 'to_school' ? 'ida' : 'volta'}`}
                  accessibilityState={{ selected: on, disabled: busy === `${wd}:${dir}` }} disabled={busy === `${wd}:${dir}`}
                  onPress={() => toggle(wd, dir)} hitSlop={2}
                  style={({ pressed }) => ({
                    flex: 1, height: 42, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
                    backgroundColor: on ? colors.primary : colors.mutedSoft, opacity: pressed ? 0.7 : 1,
                  })}>
                  <Icon name={on ? 'checkmark' : 'remove'} size={18} color={on ? colors.onPrimary : colors.textMuted} />
                </Pressable>
              );
            })}
          </View>
        ))}
        <Text style={[ui.muted, { fontSize: 13 }]}>Toque para ligar ou desligar. Vale para todas as semanas.</Text>
      </Card>
    </>
  );
}
