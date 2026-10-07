import { useCallback, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '../../lib/auth';
import { friendlyError, mustList } from '../../lib/errors';
import { firstName } from '../../lib/format';
import type { GeoResult } from '../../lib/geocode';
import { joinVan } from '../../lib/vanLink';
import { supabase } from '../../lib/supabase';
import { useTheme, useUi } from '../../lib/theme';
import type { School, Student } from '../../lib/types';
import { useLoader } from '../../lib/useLoader';
import { AddressPicker } from '../../components/AddressPicker';
import { SchoolPicker, emptySchool, resolveSchoolId, schoolError, type SchoolInput } from '../../components/SchoolPicker';
import { WeekdayPicker } from '../../components/WeekdayPicker';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Chip } from '../../components/ui/Chip';
import { Field } from '../../components/ui/Field';
import { Screen } from '../../components/ui/Screen';
import { Text } from '../../components/ui/Text';
import { useToast } from '../../components/ui/Toast';

type Errors = Partial<Record<'name' | 'address' | 'school' | 'form', string>>;
type Sibling = Pick<Student, 'id' | 'name' | 'home_address' | 'home_lat' | 'home_lng' | 'school_id' | 'school_start' | 'school_end'>;

/** Bloco numerado do formulário (deixa claro quantos passos são e onde a pessoa está). */
function Step({ n, title, hint, children }: { n: number; title: string; hint?: string; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: colors.primaryText, fontWeight: '800' }}>{n}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 17, fontWeight: '700' }} accessibilityRole="header">{title}</Text>
          {hint && <Text style={{ color: colors.textMuted, fontSize: 13 }}>{hint}</Text>}
        </View>
      </View>
      {children}
    </Card>
  );
}

export default function AddChild() {
  const { session } = useAuth();
  const router = useRouter();
  const params = useLocalSearchParams<{ code?: string }>();
  const ui = useUi();
  const toast = useToast();
  const [name, setName] = useState('');
  const [address, setAddress] = useState<GeoResult | null>(null);
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]);
  // convite aberto por link: o código já vem preenchido e é usado ao salvar
  const [code, setCode] = useState(params.code ?? '');
  const [school, setSchool] = useState<SchoolInput>(emptySchool);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  const fetchData = useCallback(async () => {
    const [schools, siblings] = await Promise.all([
      supabase.from('schools').select('*').order('name').then(mustList<School>),
      supabase.from('students').select('id, name, home_address, home_lat, home_lng, school_id, school_start, school_end').order('name').then(mustList<Sibling>),
    ]);
    return { schools, siblings };
  }, []);
  const { data } = useLoader(fetchData, { focus: false });
  const known = data?.schools ?? [];
  // irmãos: mesmo endereço e mesma escola com um toque (sem repetir a busca)
  const siblings = (data?.siblings ?? []).filter((s, i, all) => all.findIndex((o) => o.home_address === s.home_address) === i);

  function copySibling(s: Sibling) {
    setAddress({ label: s.home_address, lat: s.home_lat, lng: s.home_lng });
    const sc = known.find((k) => k.id === s.school_id);
    if (sc && !school.existing && !school.name) {
      setSchool({ ...emptySchool, existing: sc, start: (s.school_start ?? '').slice(0, 5), end: (s.school_end ?? '').slice(0, 5) });
    }
  }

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
      if (router.canGoBack()) router.back(); else router.replace('/guardian');
    } catch (err) {
      setErrors({ form: friendlyError(err) });
    }
    setBusy(false);
  }

  return (
    <Screen>
      <Step n={1} title="Quem vai na van?">
        <Field label="Nome do filho(a)" placeholder="Nome" autoComplete="name" returnKeyType="next" value={name} onChangeText={setName} error={errors.name} />
      </Step>
      <Step n={2} title="Endereço de casa" hint="Onde a van busca e entrega.">
        {!address && siblings.length > 0 && (
          <View style={[ui.row, { flexWrap: 'wrap' }]}>
            {siblings.map((s) => <Chip key={s.id} icon="home-outline" label={`Mesmo de ${firstName(s.name)}`} onPress={() => copySibling(s)} />)}
          </View>
        )}
        <AddressPicker placeholder="Rua, número, bairro, cidade" value={address} onChange={setAddress} />
        {errors.address && <Text style={ui.error} accessibilityLiveRegion="polite">{errors.address}</Text>}
      </Step>
      <Step n={3} title="Escola">
        <SchoolPicker value={school} known={known} onChange={setSchool} />
        {errors.school && <Text style={ui.error} accessibilityLiveRegion="polite">{errors.school}</Text>}
      </Step>
      <Step n={4} title="Dias na van" hint="Ida e volta nesses dias. Dá para ajustar depois.">
        <WeekdayPicker value={days} onChange={setDays} />
      </Step>
      <Step n={5} title="Van" hint="Opcional agora: pode ser feito depois na tela do filho.">
        <Field label="Código de convite ou ID do motorista" placeholder="ex.: 64beea7a ou A3F09C" autoCapitalize="none" autoCorrect={false} returnKeyType="done"
          value={code} onChangeText={setCode} onSubmitEditing={save} hint="O código (8 caracteres) entra direto; o ID do motorista (6) envia um pedido." />
      </Step>
      {errors.form && <Text style={ui.error} accessibilityLiveRegion="polite">{errors.form}</Text>}
      <Button title="Salvar" icon="checkmark" loading={busy} onPress={save} />
    </Screen>
  );
}
