import { useCallback, useState } from 'react';
import { useRouter } from 'expo-router';
import { useAuth } from '../../lib/auth';
import { friendlyError, mustList } from '../../lib/errors';
import type { GeoResult } from '../../lib/geocode';
import { shareCode } from '../../lib/share';
import { supabase } from '../../lib/supabase';
import { useUi } from '../../lib/theme';
import type { School } from '../../lib/types';
import { useLoader } from '../../lib/useLoader';
import { AddressPicker } from '../../components/AddressPicker';
import { SchoolPicker, emptySchool, resolveSchoolId, schoolError, type SchoolInput } from '../../components/SchoolPicker';
import { WeekdayPicker } from '../../components/WeekdayPicker';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Field } from '../../components/ui/Field';
import { Screen } from '../../components/ui/Screen';
import { ScreenState } from '../../components/ui/ScreenState';
import { Text } from '../../components/ui/Text';

type Errors = Partial<Record<'name' | 'address' | 'school' | 'form', string>>;

export default function AddStudent() {
  const { session } = useAuth();
  const router = useRouter();
  const ui = useUi();
  const [name, setName] = useState('');
  const [address, setAddress] = useState<GeoResult | null>(null);
  const [school, setSchool] = useState<SchoolInput>(emptySchool);
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ name: string; code: string } | null>(null);

  const fetchSetup = useCallback(async () => {
    const res = await supabase.from('vans').select('id').eq('driver_id', session!.user.id).maybeSingle();
    if (res.error) throw new Error(res.error.message);
    const schools = mustList<School>(await supabase.from('schools').select('*').order('name'));
    return { vanId: (res.data?.id as string | undefined) ?? null, schools };
  }, [session]);
  const { data: setup, loading, error, reload } = useLoader(fetchSetup, { focus: false });

  async function save() {
    if (busy || !setup?.vanId) return;
    const e: Errors = {};
    if (!name.trim()) e.name = 'Informe o nome do aluno.';
    if (!address) e.address = 'Busque e selecione o endereço do aluno.';
    const se = schoolError(school);
    if (se) e.school = se;
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const schoolId = await resolveSchoolId(school);
      const { data, error: err } = await supabase.rpc('driver_add_student', {
        p_van: setup.vanId, p_name: name.trim(), p_address: address!.label, p_lat: address!.lat, p_lng: address!.lng,
        p_school: schoolId, p_school_start: school.start || null, p_school_end: school.end || null,
        p_contact_name: contactName.trim() || null, p_contact_phone: contactPhone.trim() || null, p_weekdays: days,
      });
      if (err) throw err;
      setDone({ name: name.trim(), code: data as string });
    } catch (err) { setErrors({ form: friendlyError(err) }); }
    setBusy(false);
  }

  function another() {
    setDone(null); setName(''); setAddress(null); setContactName(''); setContactPhone(''); setErrors({});
  }

  if (loading) return <Screen><ScreenState kind="loading" count={2} /></Screen>;
  if (error || !setup) return <Screen><ScreenState kind="error" message={error ?? undefined} onRetry={reload} /></Screen>;
  if (!setup.vanId) return <Screen><ScreenState kind="empty" title="Cadastre sua van primeiro" message="Volte à tela inicial para criar a van." /></Screen>;

  if (done) {
    return (
      <Screen>
        <Card tone="info">
          <Text style={ui.h2} accessibilityRole="header">✅ {done.name} cadastrado(a)</Text>
          <Text>O aluno já aparece na sua rota. Envie o código abaixo ao responsável para ele acompanhar pelo app:</Text>
          <Text style={{ fontSize: 30, fontWeight: '800', letterSpacing: 2 }} selectable accessibilityLabel={`Código ${done.code.split('').join(' ')}`}>{done.code}</Text>
          <Button title="Enviar código ao responsável" onPress={() => shareCode(done.name, done.code)} />
        </Card>
        <Button title="Cadastrar outro aluno" variant="secondary" onPress={another} />
        <Button title="Voltar" variant="secondary" onPress={() => router.back()} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Text style={ui.muted}>Para alunos cujo responsável ainda não usa o app. Você controla a presença até ele assumir pelo código.</Text>
      <Field label="Nome do aluno" placeholder="Nome" returnKeyType="next" value={name} onChangeText={setName} error={errors.name} />
      <Text style={ui.h2} accessibilityRole="header">Endereço de casa</Text>
      <AddressPicker placeholder="Rua, número, bairro, cidade" value={address} onChange={setAddress} />
      {errors.address && <Text style={ui.error} accessibilityLiveRegion="polite">{errors.address}</Text>}
      <Text style={ui.h2} accessibilityRole="header">Escola</Text>
      <SchoolPicker value={school} known={setup.schools} onChange={setSchool} />
      {errors.school && <Text style={ui.error} accessibilityLiveRegion="polite">{errors.school}</Text>}
      <Text style={ui.h2} accessibilityRole="header">Responsável (contato)</Text>
      <Field label="Nome do responsável" placeholder="Nome" autoComplete="name" returnKeyType="next" value={contactName} onChangeText={setContactName} />
      <Field label="Telefone" placeholder="(11) 99999-0000" keyboardType="phone-pad" autoComplete="tel" returnKeyType="done" value={contactPhone} onChangeText={setContactPhone} />
      <Text style={ui.h2} accessibilityRole="header">Dias da semana na van</Text>
      <WeekdayPicker value={days} onChange={setDays} />
      {errors.form && <Text style={ui.error} accessibilityLiveRegion="polite">{errors.form}</Text>}
      <Button title="Cadastrar aluno" loading={busy} onPress={save} />
    </Screen>
  );
}
