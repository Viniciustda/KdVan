import { useCallback, useState, useEffect } from 'react';
import { onReconnect } from '../../lib/network';
import { Linking, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuth } from '../../lib/auth';
import { supabase } from '../../lib/supabase';
import { useRealtime } from '../../lib/useRealtime';
import { addDays, formatDay, toDateStr, today } from '../../lib/dates';
import { shareCode } from '../../lib/share';
import { confirmAction, notify, ui, colors } from '../../lib/ui';
import { directionLabel, type Direction, type Trip, type Van } from '../../lib/types';

type RosterRow = { student_id: string; name: string; home_address: string; to_school: boolean; to_home: boolean; guardian_name: string; guardian_phone: string | null; school_name: string | null; unclaimed: boolean; claim_code: string | null };

export default function DriverHome() {
  const { session, profile } = useAuth();
  const router = useRouter();
  const realToday = today();
  const [day, setDay] = useState(realToday);
  const days = Array.from({ length: 7 }, (_, i) => toDateStr(addDays(new Date(), i)));
  const isToday = day === realToday;
  const [van, setVan] = useState<Van | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [roster, setRoster] = useState<RosterRow[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [closures, setClosures] = useState<Record<string, string | null>>({});
  const [reason, setReason] = useState('');
  const isClosed = day in closures;
  const [history, setHistory] = useState<Trip[]>([]);
  const [week, setWeek] = useState<{ day: string; trips_done: number; delivered: number; skipped: number; not_confirmed: number }[]>([]);

  const [name, setName] = useState('');
  const [plate, setPlate] = useState('');

  const load = useCallback(async () => {
    const { data: v } = await supabase.from('vans').select('*').eq('driver_id', session!.user.id).maybeSingle();
    setVan((v as Van | null) ?? null);
    if (v) {
      supabase.from('van_closures').select('date, reason').eq('van_id', v.id).gte('date', realToday)
        .then(({ data }) => setClosures(Object.fromEntries((data ?? []).map((c) => [c.date as string, (c.reason as string | null) ?? null]))));
      const [{ data: r }, { data: t }, { data: h }] = await Promise.all([
        supabase.rpc('roster_for', { p_van: v.id, p_date: day }),
        supabase.from('trips').select('*').eq('van_id', v.id).eq('date', day),
        supabase.from('trips').select('*').eq('van_id', v.id).eq('status', 'completed').order('date', { ascending: false }).limit(10),
      ]);
      setHistory((h ?? []) as Trip[]);
      supabase.rpc('van_week_summary', { p_van: v.id }).then(({ data }) => setWeek((data ?? []) as typeof week));
      setRoster((r ?? []) as RosterRow[]);
      setTrips((t ?? []) as Trip[]);
    }
    setLoaded(true);
  }, [session, day, realToday]);

  useFocusEffect(useCallback(() => { load(); }, [load]));
  useEffect(() => onReconnect(load), [load]);
  useRealtime('driver-home', van ? [
    { table: 'schedule_overrides' }, { table: 'students', filter: `van_id=eq.${van.id}` },
    { table: 'van_closures', filter: `van_id=eq.${van.id}` },
  ] : [], () => load(), !!van);

  async function createVan() {
    if (!name.trim()) return notify('Informe o nome da van');
    const { error } = await supabase.from('vans').insert({
      driver_id: session!.user.id, name: name.trim(), plate: plate.trim() || null,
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

  function closeDay() {
    confirmAction('Dia sem transporte', 'Todos os responsáveis serão avisados de que não haverá transporte em ' + formatDay(day) + '.', async () => {
      const { data, error } = await supabase.rpc('set_van_closure', { p_van: van!.id, p_date: day, p_closed: true, p_reason: reason });
      if (error) return notify('Erro', error.message);
      setReason(''); notify('Dia cancelado', data + ' responsável(is) avisado(s).'); load();
    });
  }

  async function reopenDay() {
    const { error } = await supabase.rpc('set_van_closure', { p_van: van!.id, p_date: day, p_closed: false });
    if (error) return notify('Erro', error.message);
    load();
  }

  async function toggleStudentDay(r: RosterRow, dir: Direction) {
    const now = dir === 'to_school' ? r.to_school : r.to_home;
    const { error } = await supabase.rpc('driver_set_attendance', { p_student: r.student_id, p_date: day, p_dir: dir, p_attending: !now });
    if (error) return notify('Erro', error.message);
    load();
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
        <Pressable accessibilityRole="button" style={ui.button} onPress={createVan}><Text style={ui.buttonText}>Criar van</Text></Pressable>
      </ScrollView>
    );
  }

  const tripFor = (d: Direction) => (isToday ? trips.find((t) => t.direction === d) : undefined);

  return (
    <ScrollView contentContainerStyle={ui.scroll}>
      <Text style={ui.muted}>Olá, {profile?.full_name}. Hoje é {formatDay(realToday)}.</Text>
      <View style={[ui.row, { flexWrap: 'wrap' }]}>
        {days.map((d, i) => (
          <Pressable accessibilityRole="button" key={d} style={[ui.chipSmall, d === day && ui.chipActive]} onPress={() => setDay(d)}>
            <Text style={d === day ? ui.chipTextActive : ui.chipText}>{d in closures ? '🚫 ' : ''}{i === 0 ? 'Hoje' : i === 1 ? 'Amanhã' : formatDay(d)}</Text>
          </Pressable>
        ))}
      </View>
      {isClosed ? (
        <View style={ui.card}>
          <Text style={{ color: colors.danger, fontWeight: '700' }}>🚫 Sem transporte em {formatDay(day)}{closures[day] ? ': ' + closures[day] : ''}</Text>
          <Pressable accessibilityRole="button" style={ui.buttonSecondary} onPress={reopenDay}>
            <Text style={ui.buttonSecondaryText}>Reabrir este dia</Text>
          </Pressable>
        </View>
      ) : (
        <View style={ui.card}>
          <TextInput style={ui.input} placeholder="Motivo (opcional): feriado, van na oficina…" value={reason} onChangeText={setReason} />
          <Pressable accessibilityRole="button" style={ui.buttonSecondary} onPress={closeDay}>
            <Text style={ui.buttonSecondaryText}>Marcar {isToday ? 'hoje' : formatDay(day)} como sem transporte</Text>
          </Pressable>
        </View>
      )}
      {!isToday && <Text style={ui.muted}>Planejamento de {formatDay(day)}: só visualização. A viagem só pode ser iniciada no próprio dia.</Text>}
      <View style={ui.card}>
        <Text style={{ fontSize: 18, fontWeight: '700' }}>{van.name}{van.plate ? ` · ${van.plate}` : ''}</Text>
        <Text style={ui.muted}>Escolas: {[...new Set(roster.map((r) => r.school_name).filter(Boolean))].join(', ') || 'nenhuma ainda'}</Text>
        <Text>Código de convite para os pais: <Text style={{ fontWeight: '800' }} selectable>{van.invite_code}</Text></Text>
      </View>

      {(['to_school', 'to_home'] as Direction[]).map((dir) => {
        const going = roster.filter((r) => (dir === 'to_school' ? r.to_school : r.to_home));
        const trip = tripFor(dir);
        return (
          <View key={dir} style={ui.card}>
            <Text style={ui.h2}>{directionLabel[dir]}</Text>
            <Text style={ui.muted}>{going.length} aluno(s) {isToday ? 'hoje' : 'neste dia'}</Text>
            {going.map((r) => (
              <Text key={r.student_id}>• {r.name} <Text style={ui.muted}>— {r.home_address.split(',').slice(0, 2).join(',')}</Text></Text>
            ))}
            {!isToday || isClosed ? null : trip?.status === 'completed' ? (
              <Text style={{ color: colors.ok, fontWeight: '600' }}>Viagem concluída ✓</Text>
            ) : (
              <Pressable accessibilityRole="button" style={[ui.button, going.length === 0 && !trip && ui.disabled]} disabled={going.length === 0 && !trip} onPress={() => start(dir)}>
                <Text style={ui.buttonText}>{trip ? 'Continuar viagem' : 'Iniciar viagem'}</Text>
              </Pressable>
            )}
          </View>
        );
      })}

      <Text style={ui.h2}>Alunos da van ({roster.length})</Text>
      <Pressable accessibilityRole="button" style={ui.button} onPress={() => router.push('/driver/add-student')}>
        <Text style={ui.buttonText}>+ Cadastrar aluno</Text>
      </Pressable>
      {roster.length === 0 && <Text style={ui.muted}>Nenhum aluno vinculado ainda. Passe o código de convite aos pais.</Text>}
      {roster.map((r) => (
        <View key={r.student_id} style={ui.card}>
          <Text style={{ fontWeight: '700' }}>{r.name}</Text>
          <Text style={ui.muted}>{r.home_address}</Text>
          <Text style={ui.muted}>Escola: {r.school_name ?? 'não definida'}</Text>
          <Text>{isToday ? 'Hoje' : formatDay(day)}: ida {r.to_school ? '✅' : '❌'} · volta {r.to_home ? '✅' : '❌'}</Text>
          <Text style={ui.muted}>Responsável: {r.guardian_name ?? 'não informado'}{r.guardian_phone ? ' · ' + r.guardian_phone : ''}</Text>
          {r.unclaimed && (
            <View style={{ gap: 6 }}>
              <Text style={{ color: colors.primary, fontWeight: '700' }}>⏳ Responsável ainda não entrou no app · código {r.claim_code}</Text>
              <View style={ui.row}>
                {(['to_school', 'to_home'] as Direction[]).map((dir) => {
                  const on = dir === 'to_school' ? r.to_school : r.to_home;
                  return (
                    <Pressable accessibilityRole="button" key={dir} style={[ui.chipSmall, { flex: 1 }, on && ui.chipActive]} onPress={() => toggleStudentDay(r, dir)}>
                      <Text style={on ? ui.chipTextActive : ui.chipText}>{dir === 'to_school' ? 'Ida' : 'Volta'}: {on ? 'vai' : 'não vai'}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <Pressable accessibilityRole="button" style={ui.buttonSecondary} onPress={() => shareCode(r.name, r.claim_code ?? '')}>
                <Text style={ui.buttonSecondaryText}>Enviar código ao responsável</Text>
              </Pressable>
            </View>
          )}
          <View style={ui.row}>
            {r.guardian_phone && (
              <Pressable accessibilityRole="button" style={[ui.buttonSecondary, { flex: 1 }]} onPress={() => Linking.openURL('tel:' + r.guardian_phone)}>
                <Text style={ui.buttonSecondaryText}>Ligar</Text>
              </Pressable>
            )}
            <Pressable accessibilityRole="button" style={[ui.buttonSecondary, { flex: 1 }]} onPress={() => removeStudent(r)}>
              <Text style={ui.buttonSecondaryText}>Remover da van</Text>
            </Pressable>
          </View>
        </View>
      ))}
      {week.some((w) => w.trips_done > 0 || w.skipped > 0) && (
        <>
          <Text style={ui.h2}>Últimos 7 dias</Text>
          <View style={ui.card}>
            {week.map((w) => (
              <View key={w.day} style={[ui.row, { justifyContent: 'space-between' }]}>
                <Text style={{ fontWeight: w.day === realToday ? '700' : '400' }}>{formatDay(w.day)}</Text>
                <Text style={ui.muted}>
                  {w.trips_done} viagem(ns) · {w.delivered} entregue(s) · {w.skipped} ausência(s)
                  {w.not_confirmed > 0 ? <Text style={{ color: colors.danger }}> · ⚠️ {w.not_confirmed} sem confirmação</Text> : null}
                </Text>
              </View>
            ))}
            <Text style={{ fontWeight: '700' }}>
              Total: {week.reduce((a, w) => a + w.delivered, 0)} entregas em {week.reduce((a, w) => a + w.trips_done, 0)} viagens
            </Text>
          </View>
        </>
      )}
      {history.length > 0 && <Text style={ui.h2}>Histórico de viagens</Text>}
      {history.map((h) => (
        <Text key={h.id} style={ui.muted}>
          {formatDay(h.date)} · {directionLabel[h.direction]}
        </Text>
      ))}
    </ScrollView>
  );
}
