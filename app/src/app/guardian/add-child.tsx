import { useCallback, useState } from 'react';
import { useRouter } from 'expo-router';
import { useAuth } from '../../lib/auth';
import { friendlyError, mustList } from '../../lib/errors';
import type { GeoResult } from '../../lib/geocode';
import { joinVan } from '../../lib/vanLink';
import { supabase } from '../../lib/supabase';
import { useUi } from '../../lib/theme';
import type { School } from '../../lib/types';
import { useLoader } from '../../lib/useLoader';
import { AddressPicker } from '../../components/AddressPicker';
import { SchoolPicker, emptySchool, resolveSchoolId, schoolError, type SchoolInput } from '../../components/SchoolPicker';
import { WeekdayPicker } from '../../components/WeekdayPicker';
import { Button } from '../../components/ui/Button';
import { Field } from '../../components/ui/Field';
import { Screen } from '../../components/ui/Screen';
import { Text } from '../../components/ui/Text';
import { useToast } from '../../components/ui/Toast';

type Errors = Partial<Record<'name' | 'address' | 'school' | 'form', string>>;

export default function AddChild() {
  const { session } = useAuth();
  const router = useRouter();
  const ui = useUi();
  const toast = useToast();
  const [name, setName] = useState('');
  const [address, setAddress] = useState<GeoResult | null>(null);
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [code, setCode] = useState('');
  const [school, setSchool] = useState<SchoolInput>(emptySchool);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  const fetchSchools = useCallback(async () => mustList<School>(await supabase.from('schools').select('*').order('name')), []);
  const { data: known = [] } = useLoader(fetchSchools, { focus: false });

  async function save() {
    if (busy) return;
    const e: Errors = {};
    if (!name.trim()) e.name = 'Informe o nome do seu filho.';
    if (!address) e.address = 'Busque e selecione o endereço de casa.';
    const se = schoolError(school);
    if (se) e.school = se;
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const schoolId = await resolveSchoolId(school);
      const { data: st, error } = await supabase.from('students').insert({
        guardian_id: session!.user.id, name: name.trim(),
        home_address: address!.label, home_lat: address!.lat, home_lng: address!.lng,
        school_id: schoolId, school_start: school.start || null, school_end: school.end || null,
      }).select().single();
      if (error) throw error;
      if (days.length) {
        const { error: e2 } = await supabase.from('schedules').insert(days.map((weekday) => ({ student_id: st.id, weekday, to_school: true, to_home: true })));
        if (e2) throw e2;
      }
      let linkNote = '';
      if (code.trim()) {
        try {
          const r = await joinVan(st.id, code);
          if (r.kind === 'requested') linkNote = ' Pedido enviado ao motorista.';
          else if (r.kind === 'invalid') linkNote = ` ${r.message} Vincule depois na tela do filho.`;
        } catch { linkNote = ' Não consegui vincular à van agora: tente na tela do filho.'; }
      }
      toast.show(`${name.trim()} cadastrado(a).${linkNote}`, linkNote && !linkNote.includes('enviado') ? 'info' : 'success');
      router.back();
    } catch (err) {
      setErrors({ form: friendlyError(err) });
    }
    setBusy(false);
  }

  return (
    <Screen>
      <Field label="Nome do filho(a)" placeholder="Nome" autoComplete="name" returnKeyType="next" value={name} onChangeText={setName} error={errors.name} />
      <Text style={ui.h2} accessibilityRole="header">Endereço de casa</Text>
      <AddressPicker placeholder="Rua, número, bairro, cidade" value={address} onChange={setAddress} />
      {errors.address && <Text style={ui.error} accessibilityLiveRegion="polite">{errors.address}</Text>}
      <Text style={ui.h2} accessibilityRole="header">Escola</Text>
      <SchoolPicker value={school} known={known} onChange={setSchool} />
      {errors.school && <Text style={ui.error} accessibilityLiveRegion="polite">{errors.school}</Text>}
      <Text style={ui.h2} accessibilityRole="header">Dias da semana na van</Text>
      <WeekdayPicker value={days} onChange={setDays} />
      <Text style={ui.h2} accessibilityRole="header">Van (opcional agora)</Text>
      <Field placeholder="Código de convite ou ID do motorista" autoCapitalize="none" autoCorrect={false} returnKeyType="done"
        value={code} onChangeText={setCode} onSubmitEditing={save} hint="Código de convite (8 caracteres) entra direto; ID do motorista (6) envia um pedido. Pode ser feito depois." />
      {errors.form && <Text style={ui.error} accessibilityLiveRegion="polite">{errors.form}</Text>}
      <Button title="Salvar" loading={busy} onPress={save} />
    </Screen>
  );
}
