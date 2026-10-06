import { View } from 'react-native';
import { friendlyError } from '../../lib/errors';
import { weekdayShort } from '../../lib/dates';
import { supabase } from '../../lib/supabase';
import { useUi } from '../../lib/theme';
import type { Direction, Schedule } from '../../lib/types';
import { Card } from '../ui/Card';
import { Chip } from '../ui/Chip';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';

const DIRS: Direction[] = ['to_school', 'to_home'];

/** Rotina semanal: quais dias e sentidos (ida/volta) o filho usa a van. */
export function WeeklyRoutine({ studentId, schedules, onChanged }: { studentId: string; schedules: Schedule[]; onChanged: () => void }) {
  const ui = useUi();
  const toast = useToast();

  async function toggle(weekday: number, dir: Direction) {
    const cur = schedules.find((s) => s.weekday === weekday);
    const row = { student_id: studentId, weekday, to_school: cur?.to_school ?? false, to_home: cur?.to_home ?? false };
    if (dir === 'to_school') row.to_school = !row.to_school; else row.to_home = !row.to_home;
    const { error } = await supabase.from('schedules').upsert(row, { onConflict: 'student_id,weekday' });
    if (error) return toast.show(friendlyError(error), 'error');
    onChanged();
  }

  return (
    <>
      <Text style={ui.h2} accessibilityRole="header">Rotina semanal</Text>
      <Card>
        {weekdayShort.map((label, wd) => {
          const s = schedules.find((x) => x.weekday === wd);
          return (
            <View key={wd} style={[ui.row, { alignItems: 'center' }]}>
              <Text style={{ width: 44, fontWeight: '600' }}>{label}</Text>
              {DIRS.map((dir) => (
                <Chip key={dir} flex={1} label={dir === 'to_school' ? 'Ida' : 'Volta'} accessibilityLabel={`${label}, ${dir === 'to_school' ? 'ida' : 'volta'}`}
                  selected={dir === 'to_school' ? !!s?.to_school : !!s?.to_home} onPress={() => toggle(wd, dir)} />
              ))}
            </View>
          );
        })}
      </Card>
    </>
  );
}
