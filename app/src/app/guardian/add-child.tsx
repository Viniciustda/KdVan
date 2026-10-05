import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../lib/auth';
import { supabase } from '../../lib/supabase';
import { weekdayShort } from '../../lib/dates';
import { AddressPicker } from '../../components/AddressPicker';
import { SchoolPicker, emptySchool, resolveSchoolId, schoolError, type SchoolInput } from '../../components/SchoolPicker';
import { notify, ui } from '../../lib/ui';
import type { School } from '../../lib/types';
import type { GeoResult } from '../../lib/geocode';

export default function AddChild() {
  const { session } = useAuth();
  const router = useRouter();
  const [name, setName] = useState('');
  const [address, setAddress] = useState<GeoResult | null>(null);
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [school, setSchool] = useState<SchoolInput>(emptySchool);
  const [known, setKnown] = useState<School[]>([]);

  useEffect(() => {
    supabase.from('schools').select('*').order('name').then(({ data }) => setKnown((data ?? []) as School[]));
  }, []);

  const toggle = (d: number) => setDays((p) => (p.includes(d) ? p.filter((x) => x !== d) : [...p, d]));

  async function save() {
    if (!name.trim()) return notify('Informe o nome do seu filho');
    if (!address) return notify('Busque e selecione o endereço de casa');
    const se = schoolError(school);
    if (se) return notify(se);
    setBusy(true);
    try {
      const schoolId = await resolveSchoolId(school);
      const { data: st, error } = await supabase.from('students').insert({
        guardian_id: session!.user.id, name: name.trim(),
        home_address: address.label, home_lat: address.lat, home_lng: address.lng,
        school_id: schoolId, school_start: school.start || null, school_end: school.end || null,
      }).select().single();
      if (error) throw error;
      if (days.length) {
        const { error: e2 } = await supabase.from('schedules').insert(
          days.map((weekday) => ({ student_id: st.id, weekday, to_school: true, to_home: true })));
        if (e2) throw e2;
      }
      if (code.trim()) {
        const { data: linked, error: e3 } = await supabase.rpc('link_student_to_van', { p_student_id: st.id, p_code: code });
        if (e3 || !linked) notify('Filho cadastrado, mas o vínculo falhou', e3?.message ?? 'Código de convite inválido. Você pode vincular depois na tela do filho.');
      }
      router.back();
    } catch (e) { notify('Erro ao salvar', (e as Error).message); }
    setBusy(false);
  }

  return (
    <ScrollView contentContainerStyle={ui.scroll} keyboardShouldPersistTaps="handled">
      <TextInput style={ui.input} placeholder="Nome do filho(a)" value={name} onChangeText={setName} />
      <Text style={ui.h2}>Endereço de casa</Text>
      <AddressPicker placeholder="Rua, número, bairro, cidade" value={address} onChange={setAddress} />
      <Text style={ui.h2}>Escola</Text>
      <SchoolPicker value={school} known={known} onChange={setSchool} />
      <Text style={ui.h2}>Dias da semana na van</Text>
      <View style={[ui.row, { flexWrap: 'wrap' }]}>
        {weekdayShort.map((l, d) => (
          <Pressable accessibilityRole="button" key={d} style={[ui.chipSmall, days.includes(d) && ui.chipActive]} onPress={() => toggle(d)}>
            <Text style={days.includes(d) ? ui.chipTextActive : ui.chipText}>{l}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={ui.h2}>Código de convite da van</Text>
      <TextInput style={ui.input} placeholder="Código do motorista (opcional agora)" autoCapitalize="none" value={code} onChangeText={setCode} onSubmitEditing={save} />
      <Pressable accessibilityRole="button" style={[ui.button, busy && ui.disabled]} disabled={busy} onPress={save}>
        <Text style={ui.buttonText}>Salvar</Text>
      </Pressable>
    </ScrollView>
  );
}
