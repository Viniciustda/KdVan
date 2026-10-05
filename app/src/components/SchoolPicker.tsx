import { Pressable, Text, TextInput, View } from 'react-native';
import { AddressPicker } from './AddressPicker';
import { supabase } from '../lib/supabase';
import { ui } from '../lib/ui';
import type { GeoResult } from '../lib/geocode';
import type { School } from '../lib/types';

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
  return (
    <View style={{ gap: 8 }}>
      {known.length > 0 && (
        <>
          <Text style={ui.muted}>Escolas já usadas:</Text>
          <View style={[ui.row, { flexWrap: 'wrap' }]}>
            {known.map((k) => (
              <Pressable accessibilityRole="button" key={k.id} style={[ui.chipSmall, value.existing?.id === k.id && ui.chipActive]}
                onPress={() => onChange({ ...value, existing: value.existing?.id === k.id ? null : k })}>
                <Text style={value.existing?.id === k.id ? ui.chipTextActive : ui.chipText}>{k.name}</Text>
              </Pressable>
            ))}
          </View>
        </>
      )}
      {!value.existing && (
        <>
          <TextInput style={ui.input} placeholder="Nome da escola" value={value.name} onChangeText={(name) => onChange({ ...value, name })} />
          <AddressPicker placeholder="Endereço da escola" value={value.geo} onChange={(geo) => onChange({ ...value, geo })} />
        </>
      )}
      <View style={ui.row}>
        <TextInput style={[ui.input, { flex: 1 }]} placeholder="Entrada (07:30)" value={value.start} onChangeText={(start) => onChange({ ...value, start })} />
        <TextInput style={[ui.input, { flex: 1 }]} placeholder="Saída (12:30)" value={value.end} onChangeText={(end) => onChange({ ...value, end })} />
      </View>
      <Text style={ui.muted}>Os horários são opcionais e definem a ordem das escolas na rota.</Text>
    </View>
  );
}
