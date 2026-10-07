import { View } from 'react-native';
import { supabase } from '../lib/supabase';
import { useUi } from '../lib/theme';
import type { GeoResult } from '../lib/geocode';
import type { School } from '../lib/types';
import { AddressPicker } from './AddressPicker';
import { Chip } from './ui/Chip';
import { Field } from './ui/Field';
import { Text } from './ui/Text';

export type SchoolInput = { existing: School | null; name: string; geo: GeoResult | null; start: string; end: string };
export const emptySchool: SchoolInput = { existing: null, name: '', geo: null, start: '', end: '' };

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export function schoolError(s: SchoolInput): string | null {
  if (!s.existing && (!s.name.trim() || !s.geo)) return 'Informe o nome da escola e busque o endereço dela';
  if (s.start && !TIME.test(s.start)) return 'Horário de entrada inválido (use HH:MM, ex.: 07:30)';
  if (s.end && !TIME.test(s.end)) return 'Horário de saída inválido (use HH:MM, ex.: 12:30)';
  return null;
}

/** Devolve o id da escola, criando (ou reaproveitando uma igual) quando for nova. */
export async function resolveSchoolId(s: SchoolInput): Promise<string> {
  if (s.existing) return s.existing.id;
  const { data, error } = await supabase.rpc('get_or_create_school', {
    p_name: s.name, p_address: s.geo!.label, p_lat: s.geo!.lat, p_lng: s.geo!.lng,
  });
  if (error) throw error;
  return data as string;
}

export function SchoolPicker({ value, known, onChange }: {
  value: SchoolInput; known: School[]; onChange: (v: SchoolInput) => void;
}) {
  const ui = useUi();
  const timeError = (t: string) => (t && !TIME.test(t) ? 'Use HH:MM, ex.: 07:30' : null);
  return (
    <View style={{ gap: 10 }}>
      {known.length > 0 && (
        <>
          <Text style={ui.muted}>Toque para escolher uma escola já cadastrada:</Text>
          <View style={[ui.row, { flexWrap: 'wrap' }]}>
            {known.map((k) => (
              <Chip key={k.id} icon="school-outline" label={k.name} selected={value.existing?.id === k.id}
                onPress={() => onChange({ ...value, existing: value.existing?.id === k.id ? null : k })} />
            ))}
          </View>
        </>
      )}
      {!value.existing && (
        <>
          <Field label="Nome da escola" placeholder="Ex.: Colégio Aurora" value={value.name} onChangeText={(name) => onChange({ ...value, name })} />
          <AddressPicker label="Endereço da escola" placeholder="Rua, número, cidade" value={value.geo} onChange={(geo) => onChange({ ...value, geo })} />
        </>
      )}
      <View style={ui.row}>
        <View style={{ flex: 1 }}>
          <Field label="Entrada" placeholder="07:30" keyboardType="numbers-and-punctuation" maxLength={5} value={value.start}
            onChangeText={(start) => onChange({ ...value, start })} error={timeError(value.start)} />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Saída" placeholder="12:30" keyboardType="numbers-and-punctuation" maxLength={5} value={value.end}
            onChangeText={(end) => onChange({ ...value, end })} error={timeError(value.end)} />
        </View>
      </View>
      <Text style={[ui.muted, { fontSize: 13 }]}>Os horários são opcionais e definem a ordem das escolas na rota.</Text>
    </View>
  );
}
