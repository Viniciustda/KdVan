import { useCallback, useState } from 'react';
import { Linking, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuth } from '../../lib/auth';
import { supabase } from '../../lib/supabase';
import { useRealtime } from '../../lib/useRealtime';
import { formatDay, today } from '../../lib/dates';
import { AddressPicker } from '../../components/AddressPicker';
import { confirmAction, notify, ui, colors } from '../../lib/ui';
import { directionLabel, type Direction, type Trip, type Van } from '../../lib/types';
import type { GeoResult } from '../../lib/geocode';

type RosterRow = { student_id: string; name: string; home_address: string; to_school: boolean; to_home: boolean; guardian_name: string; guardian_phone: string | null };

export default function DriverHome() {
  const { session, profile } = useAuth();
  const router = useRouter();
  const day = today();
  const [van, setVan] = useState<Van | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [roster, setRoster] = useState<RosterRow[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [history, setHistory] = useState<Trip[]>([]);

  const [name, setName] = useState('');
  const [plate, setPlate] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [school, setSchool] = useState<GeoResult | null>(null);

  const load = useCallback(async () => {
    const { data: v } = await supabase.from('vans').select('*').eq('driver_id', session!.user.id).maybeSingle();
    setVan((v as Van | null) ?? null);
    if (v) {
      const [{ data: r }, { data: t }, { data: h }] = await Promise.all([
        supabase.rpc('roster_for', { p_van: v.id, p_date: day }),
        supabase.from('trips').select('*').eq('van_id', v.id).eq('date', day),
        supabase.from('trips').select('*').eq('van_id', v.id).eq('status', 'completed').order('date', { ascending: false }).limit(10),
      ]);
      setHistory((h ?? []) as Trip[]);
      setRoster((r ?? []) as RosterRow[]);
      setTrips((t ?? []) as Trip[]);
    }
    setLoaded(true);
  }, [session, day]);

  useFocusEffect(useCallback(() => { load(); }, [load]));
  useRealtime('driver-home', van ? [
    { table: 'schedule_overrides' }, { table: 'students', filter: `van_id=eq.${van.id}` },
  ] : [], () => load(), !!van);

  async function createVan() {
    if (!name.trim() || !schoolName.trim() || !school) return notify('Informe o nome da van, o nome da escola e busque o endereço da escola');
    const { error } = await supabase.from('vans').insert({
      driver_id: session!.user.id, name: name.trim(), plate: plate.trim() || null,
      school_name: schoolName.trim(), school_address: school.label, school_lat: school.lat, school_lng: school.lng,
    });
    if (error) return notify('Erro ao criar a van', error.message);
    load();
  }

  function removeStudent(r: RosterRow) {
    confirmAction('Remover da van', r.name + ' deixará de aparecer na sua lista.', async () => {
      const { error } = await supabase.rpc('remove_student_from_my_van', { p_student_id: r.student_id });
      if (error) return notify('Erro', error.message);
      load();
    });
  }

  async function start(dir: Direction) {
    const { data, error } = await supabase.rpc('start_trip', { p_van: van!.id, p_date: day, p_dir: dir });
    if (error) return notify('Não foi possível iniciar', error.message);
    router.push({ pathname: '/driver/trip/[id]', params: { id: data as string } });
  }

  if (!loaded) return <View style={ui.screen}><Text>Carregando…</Text></View>;

  if (!van) {
    return (
      <ScrollView contentContainerStyle={ui.scroll} keyboardShouldPersistTaps="handled">
        <Text style={ui.title}>Cadastre sua van</Text>
        <TextInput style={ui.input} placeholder="Nome da van (ex.: Van do João)" value={name} onChangeText={setName} />
        <TextInput style={ui.input} placeholder="Placa (opcional)" autoCapitalize="characters" value={plate} onChangeText={setPlate} />
        <Text style={ui.h2}>Escola atendida</Text>
        <TextInput style={ui.input} placeholder="Nome da escola" value={schoolName} onChangeText={setSchoolName} />
        <AddressPicker placeholder="Endereço da escola" value={school} onChange={setSchool} />
        <Pressable style={ui.button} onPress={createVan}><Text style={ui.buttonText}>Criar van</Text></Pressable>
      </ScrollView>
    );
  }

  const tripFor = (d: Direction) => trips.find((t) => t.direction === d);

  return (
    <ScrollView contentContainerStyle={ui.scroll}>
      <Text style={ui.muted}>Olá, {profile?.full_name}. Hoje é {formatDay(day)}.</Text>
      <View style={ui.card}>
        <Text style={{ fontSize: 18, fontWeight: '700' }}>{van.name}{van.plate ? ` · ${van.plate}` : ''}</Text>
        <Text style={ui.muted}>Escola: {van.school_name}</Text>
        <Text>Código de convite para os pais: <Text style={{ fontWeight: '800' }} selectable>{van.invite_code}</Text></Text>
      </View>

      {(['to_school', 'to_home'] as Direction[]).map((dir) => {
        const going = roster.filter((r) => (dir === 'to_school' ? r.to_school : r.to_home));
        const trip = tripFor(dir);
        return (
          <View key={dir} style={ui.card}>
            <Text style={ui.h2}>{directionLabel[dir]}</Text>
            <Text style={ui.muted}>{going.length} aluno(s) hoje</Text>
            {going.map((r) => (
              <Text key={r.student_id}>• {r.name} <Text style={ui.muted}>— {r.home_address.split(',').slice(0, 2).join(',')}</Text></Text>
            ))}
            {trip?.status === 'completed' ? (
              <Text style={{ color: colors.ok, fontWeight: '600' }}>Viagem concluída ✓</Text>
            ) : (
              <Pressable style={[ui.button, going.length === 0 && !trip && ui.disabled]} disabled={going.length === 0 && !trip} onPress={() => start(dir)}>
                <Text style={ui.buttonText}>{trip ? 'Continuar viagem' : 'Iniciar viagem'}</Text>
              </Pressable>
            )}
          </View>
        );
      })}

      <Text style={ui.h2}>Alunos da van ({roster.length})</Text>
      {roster.length === 0 && <Text style={ui.muted}>Nenhum aluno vinculado ainda. Passe o código de convite aos pais.</Text>}
      {roster.map((r) => (
        <View key={r.student_id} style={ui.card}>
          <Text style={{ fontWeight: '700' }}>{r.name}</Text>
          <Text style={ui.muted}>{r.home_address}</Text>
          <Text>Hoje: ida {r.to_school ? '✅' : '❌'} · volta {r.to_home ? '✅' : '❌'}</Text>
          <Text style={ui.muted}>Responsável: {r.guardian_name}{r.guardian_phone ? ' · ' + r.guardian_phone : ''}</Text>
          <View style={ui.row}>
            {r.guardian_phone && (
              <Pressable style={[ui.buttonSecondary, { flex: 1 }]} onPress={() => Linking.openURL('tel:' + r.guardian_phone)}>
                <Text style={ui.buttonSecondaryText}>Ligar</Text>
              </Pressable>
            )}
            <Pressable style={[ui.buttonSecondary, { flex: 1 }]} onPress={() => removeStudent(r)}>
              <Text style={ui.buttonSecondaryText}>Remover da van</Text>
            </Pressable>
          </View>
        </View>
      ))}
      {history.length > 0 && <Text style={ui.h2}>Histórico de viagens</Text>}
      {history.map((h) => (
        <Text key={h.id} style={ui.muted}>
          {formatDay(h.date)} · {directionLabel[h.direction]}
        </Text>
      ))}
    </ScrollView>
  );
}
