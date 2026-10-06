import { View } from 'react-native';
import { weekdayShort } from '../lib/dates';
import { useUi } from '../lib/theme';
import { Chip } from './ui/Chip';

/** Seleção de dias da semana (Dom–Sáb). */
export function WeekdayPicker({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) {
  const ui = useUi();
  const toggle = (d: number) => onChange(value.includes(d) ? value.filter((x) => x !== d) : [...value, d].sort());
  return (
    <View style={[ui.row, { flexWrap: 'wrap' }]} accessibilityLabel="Dias da semana">
      {weekdayShort.map((label, d) => <Chip key={d} label={label} selected={value.includes(d)} onPress={() => toggle(d)} />)}
    </View>
  );
}
