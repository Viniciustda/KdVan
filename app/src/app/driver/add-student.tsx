import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../lib/auth';
import { supabase } from '../../lib/supabase';
import { weekdayShort } from '../../lib/dates';
import { shareCode } from '../../lib/share';
import { AddressPicker } from '../../components/AddressPicker';
import { SchoolPicker, emptySchool, resolveSchoolId, schoolError, type SchoolInput } from '../../components/SchoolPicker';
import { notify, ui } from '../../lib/ui';
import type { GeoResult } from '../../lib/geocode';
import type { School } from '../../lib/types';

export default function AddStudent() {
  const { session } = useAuth();
  const router = useRouter();
  const [vanId, setVanId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [address, setAddress] = useState<GeoResult | null>(null);
  const [school, setSchool] = useState<SchoolInput>(emptySchool);
  const [known, setKnown] = useState<School[]>([]);
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ name: string; code: string } | null>(null);

  useEffect(() => {
    supabase.from('vans').select('id').eq('driver_id', session!.user.id).maybeSingle().then(({ data }) => setVanId(data?.id ?? null));
    supabase.from('schools').select('*').order('name').then(({ data }) => setKnown((data ?? []) as School[]));
  }, [session]);

  const toggle = (d: number) => setDays((p) => (p.includes(d) ? p.filter((x) => x !== d) : [...p, d]));

  async function save() {
    if (!vanId) return notify('Cadastre sua van primeiro');
    if (!name.trim()) return notify('Informe o nome do aluno');
    if (!address) return notify('Busque e selecione o endereço do aluno');
    const se = schoolError(school);
    if (se) return notify(se);
    setBusy(true);
    try {
      const schoolId = await resolveSchoolId(school);
      const { data, error } = await supabase.rpc('driver_add_student', {
        p_van: vanId, p_name: name.trim(), p_address: address.label, p_lat: address.lat, p_lng: address.lng,
        p_school: schoolId, p_school_start: school.start || null, p_school_end: school.end || null,
        p_contact_name: contactName.trim() || null, p_contact_phone: contactPhone.trim() || null, p_weekdays: days,
      });
      if (error) throw error;
      setDone({ name: name.trim(), code: data as string });
    } catch (e) { notify('Erro ao salvar', (e as Error).message); }
    setBusy(false);
  }

  function another() {
    setDone(null); setName(''); setAddress(null); setContactName(''); setContactPhone('');
  }

  if (done) {
    return (
      <ScrollView contentContainerStyle={ui.scroll}>
        <View style={ui.card}>
          <Text style={ui.h2}>✅ {done.name} cadastrado(a)</Text>
          <Text>O aluno já aparece na sua rota. Envie o código abaixo ao responsável para ele acompanhar pelo app:</Text>
          <Text style={{ fontSize: 28, fontWeight: '800', letterSpacing: 2 }} selectable>{done.code}</Text>
          <Pressable accessibilityRole="button" style={ui.button} onPress={() => shareCode(done.name, done.code)}>
            <Text style={ui.buttonText}>Enviar código ao responsável</Text>
          </Pressable>
        </View>
        <Pressable accessibilityRole="button" style={ui.buttonSecondary} onPress={another}><Text style={ui.buttonSecondaryText}>Cadastrar outro aluno</Text></Pressable>
        <Pressable accessibilityRole="button" style={ui.buttonSecondary} onPress={() => router.back()}><Text style={ui.buttonSecondaryText}>Voltar</Text></Pressable>
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={ui.scroll} keyboardShouldPersistTaps="handled">
      <Text style={ui.muted}>Para alunos cujo responsável ainda não usa o app. Você controla a presença até ele assumir pelo código.</Text>
      <TextInput style={ui.input} placeholder="Nome do aluno" value={name} onChangeText={setName} />
      <Text style={ui.h2}>Endereço de casa</Text>
      <AddressPicker placeholder="Rua, número, bairro, cidade" value={address} onChange={setAddress} />
      <Text style={ui.h2}>Escola</Text>
      <SchoolPicker value={school} known={known} onChange={setSchool} />
      <Text style={ui.h2}>Responsável (contato)</Text>
      <TextInput style={ui.input} placeholder="Nome do responsável" value={contactName} onChangeText={setContactName} />
      <TextInput style={ui.input} placeholder="Telefone" keyboardType="phone-pad" value={contactPhone} onChangeText={setContactPhone} />
      <Text style={ui.h2}>Dias da semana na van</Text>
      <View style={[ui.row, { flexWrap: 'wrap' }]}>
        {weekdayShort.map((l, d) => (
          <Pressable accessibilityRole="button" key={d} style={[ui.chipSmall, days.includes(d) && ui.chipActive]} onPress={() => toggle(d)}>
            <Text style={days.includes(d) ? ui.chipTextActive : ui.chipText}>{l}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable accessibilityRole="button" style={[ui.button, busy && ui.disabled]} disabled={busy} onPress={save}>
        <Text style={ui.buttonText}>Cadastrar aluno</Text>
      </Pressable>
    </ScrollView>
  );
}
