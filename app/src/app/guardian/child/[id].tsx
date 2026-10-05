import { useCallback, useEffect, useMemo, useState } from 'react';
import { onReconnect } from '../../../lib/network';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '../../../lib/auth';
import { supabase } from '../../../lib/supabase';
import { useRealtime } from '../../../lib/useRealtime';
import { attends, clearOverride, setAltPlace, setAttendance, type Override } from '../../../lib/attendance';
import { addDays, etaText, formatDay, formatTime, toDateStr, today, weekdayShort } from '../../../lib/dates';
import { LiveMap } from '../../../components/Map';
import { AddressPicker } from '../../../components/AddressPicker';
import type { GeoResult } from '../../../lib/geocode';
import { SchoolPicker, emptySchool, resolveSchoolId, schoolError, type SchoolInput } from '../../../components/SchoolPicker';
import { confirmAction, notify, ui, colors } from '../../../lib/ui';
import { directionLabel, type Direction, type Schedule, type Student, type School, type Trip, type TripStop, type Van, type VanLocation } from '../../../lib/types';

const DIRS: Direction[] = ['to_school', 'to_home'];

function statusText(trip: Trip, stop: TripStop | undefined): { text: string; color: string } {
  if (!stop) return { text: 'Seu filho não está nesta viagem', color: colors.muted };
  if (stop.status === 'skipped') return { text: 'Seu filho não vai nesta viagem', color: colors.muted };
  if (trip.status === 'completed' && stop.status !== 'dropped_off') {
    return { text: 'Viagem encerrada SEM confirmação de entrega. Entre em contato com o motorista.', color: colors.danger };
  }
  const toSchool = trip.direction === 'to_school';
  if (stop.status === 'pending') {
    const eta = stop.eta ? ` · previsto ${etaText(stop.eta)}` : '';
    return toSchool
      ? { text: `Van a caminho da sua casa${eta}`, color: colors.blue }
      : { text: `Aguardando a van na escola${eta}`, color: colors.blue };
  }
  if (stop.status === 'picked_up') {
    const eta = stop.dropoff_eta ? ` · chegada prevista ${etaText(stop.dropoff_eta)}` : '';
    return toSchool
      ? { text: `Seu filho foi buscado às ${formatTime(stop.completed_at)} e está a caminho da escola${eta}`, color: colors.ok }
      : { text: `Seu filho saiu da escola às ${formatTime(stop.completed_at)} e está a caminho de casa${eta}`, color: colors.ok };
  }
  return toSchool
    ? { text: `Seu filho chegou na escola às ${formatTime(stop.completed_at)}`, color: colors.ok }
    : { text: `Seu filho chegou em casa às ${formatTime(stop.completed_at)}`, color: colors.ok };
}

export default function ChildScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const router = useRouter();
  const uid = session!.user.id;
  const day = today();

  const [student, setStudent] = useState<Student | null>(null);
  const [van, setVan] = useState<Van | null>(null);
  const [school, setSchool] = useState<School | null>(null);
  const [editSchool, setEditSchool] = useState(false);
  const [editInfo, setEditInfo] = useState(false);
  const [infoName, setInfoName] = useState('');
  const [infoAddress, setInfoAddress] = useState<GeoResult | null>(null);
  const [schoolInput, setSchoolInput] = useState<SchoolInput>(emptySchool);
  const [known, setKnown] = useState<School[]>([]);
  const [times, setTimes] = useState({ start: '', end: '' });
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [overrides, setOverrides] = useState<Override[]>([]);
  const [closures, setClosures] = useState<Record<string, string | null>>({});
  const [altDate, setAltDate] = useState<string | null>(null);
  const [altPick, setAltPick] = useState<GeoResult | null>(null);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [stops, setStops] = useState<TripStop[]>([]);
  const [loc, setLoc] = useState<VanLocation | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [code, setCode] = useState('');
  const [guardians, setGuardians] = useState<{ guardian_id: string; full_name: string; phone: string | null; is_owner: boolean }[]>([]);
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [history, setHistory] = useState<{ id: string; status: string; completed_at: string | null; trips: { date: string; direction: Direction } }[]>([]);

  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => toDateStr(addDays(new Date(), i))), []);

  const load = useCallback(async () => {
    const { data: st } = await supabase.from('students').select('*').eq('id', id).single();
    if (!st) return;
    setStudent(st as Student);
    setTimes({ start: (st.school_start ?? '').slice(0, 5), end: (st.school_end ?? '').slice(0, 5) });
    const [{ data: sc }, { data: all }] = await Promise.all([
      st.school_id ? supabase.from('schools').select('*').eq('id', st.school_id).maybeSingle() : Promise.resolve({ data: null }),
      supabase.from('schools').select('*').order('name'),
    ]);
    setSchool((sc as School | null) ?? null);
    setKnown((all ?? []) as School[]);
    supabase.rpc('list_guardians', { p_student: id }).then(({ data }) => setGuardians((data ?? []) as any));
    supabase.from('trip_stops').select('id, status, completed_at, trips(date, direction)').eq('student_id', id)
      .in('status', ['picked_up', 'dropped_off']).order('completed_at', { ascending: false }).limit(12)
      .then(({ data }) => setHistory((data ?? []) as any));
    const [{ data: sch }, { data: ovr }] = await Promise.all([
      supabase.from('schedules').select('*').eq('student_id', id),
      supabase.from('schedule_overrides').select('*').eq('student_id', id).gte('date', days[0]).lte('date', days[13]),
    ]);
    setSchedules((sch ?? []) as Schedule[]);
    setOverrides((ovr ?? []) as Override[]);
    if (st.van_id) {
      supabase.from('van_closures').select('date, reason').eq('van_id', st.van_id).gte('date', days[0]).lte('date', days[13])
        .then(({ data }) => setClosures(Object.fromEntries((data ?? []).map((c) => [c.date as string, (c.reason as string | null) ?? null]))));
      const [{ data: v }, { data: tr }, { data: l }] = await Promise.all([
        supabase.from('vans').select('*').eq('id', st.van_id).single(),
        supabase.from('trips').select('*').eq('van_id', st.van_id).eq('date', day),
        supabase.from('van_locations').select('*').eq('van_id', st.van_id).maybeSingle(),
      ]);
      setVan(v as Van | null);
      setTrips((tr ?? []) as Trip[]);
      setLoc((l as VanLocation | null) ?? null);
      const tripIds = (tr ?? []).map((t) => t.id);
      if (tripIds.length) {
        const { data: sp } = await supabase.from('trip_stops').select('*').eq('student_id', id).in('trip_id', tripIds);
        setStops((sp ?? []) as TripStop[]);
      } else setStops([]);
    }
  }, [id, day, days]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => onReconnect(load), [load]);

  useRealtime(`child-${id}`, student?.van_id ? [
    { table: 'trips', filter: `van_id=eq.${student.van_id}` },
    { table: 'trip_stops', filter: `student_id=eq.${id}` },
    { table: 'van_locations', filter: `van_id=eq.${student.van_id}` },
    { table: 'van_closures', filter: `van_id=eq.${student.van_id}` },
  ] : [], (table, p) => {
    if (table === 'van_locations' && p.new) setLoc(p.new as VanLocation);
    else load();
  }, !!student?.van_id);

  const activeTrip = trips.find((t) => t.status === 'in_progress');
  const activeId = activeTrip?.id;
  useEffect(() => {
    if (!activeId) return;
    const t = setInterval(() => setNowTick(Date.now()), 15000);
    return () => clearInterval(t);
  }, [activeId]);
  const locAgeSec = loc ? Math.max(0, Math.round((nowTick - new Date(loc.updated_at).getTime()) / 1000)) : null;
  const shownTrip = activeTrip ?? [...trips].reverse().find((t) => t.status === 'completed');
  const shownStop = shownTrip ? stops.find((s) => s.trip_id === shownTrip.id) : undefined;

  async function linkVan() {
    const { data, error } = await supabase.rpc('link_student_to_van', { p_student_id: id, p_code: code });
    if (error) return notify('Não foi possível vincular', error.message);
    if (!data) return notify('Código inválido', 'Confira o código com o motorista.');
    setCode(''); load();
  }

  function unlink() {
    confirmAction('Desvincular da van', 'O motorista deixará de ver ' + student?.name + '.', async () => {
      const { error } = await supabase.rpc('unlink_student_from_van', { p_student_id: id });
      if (error) return notify('Erro', error.message);
      setVan(null); setTrips([]); setStops([]); load();
    });
  }

  function removeChild() {
    confirmAction('Remover filho', 'Isso apaga ' + student?.name + ' e toda a rotina. Não pode ser desfeito.', async () => {
      const { error } = await supabase.from('students').delete().eq('id', id);
      if (error) return notify('Erro', error.message);
      router.back();
    });
  }

  const isOwner = student?.guardian_id === uid;

  async function invite() {
    const { data, error } = await supabase.rpc('create_guardian_invite', { p_student: id });
    if (error) return notify('Erro', error.message);
    setInviteCode(data as string);
  }

  function removeGuardian(gid: string, name: string) {
    const self = gid === uid;
    confirmAction(self ? 'Sair do acompanhamento' : 'Remover responsável',
      self ? 'Você deixará de ver este aluno.' : name + ' deixará de ver este aluno.', async () => {
        const { error } = await supabase.rpc('remove_guardian', { p_student: id, p_guardian: gid });
        if (error) return notify('Erro', error.message);
        if (self) router.back(); else load();
      });
  }

  async function saveInfo() {
    if (!infoName.trim()) return notify('Informe o nome');
    const patch: Record<string, unknown> = { name: infoName.trim() };
    if (infoAddress) Object.assign(patch, { home_address: infoAddress.label, home_lat: infoAddress.lat, home_lng: infoAddress.lng });
    const { error } = await supabase.from('students').update(patch).eq('id', id);
    if (error) return notify('Erro ao salvar', error.message);
    setEditInfo(false); setInfoAddress(null); load();
  }

  async function saveSchool() {
    const err = schoolError(schoolInput);
    if (err) return notify(err);
    try {
      const school_id = await resolveSchoolId(schoolInput);
      const { error } = await supabase.from('students').update({
        school_id, school_start: schoolInput.start || null, school_end: schoolInput.end || null,
      }).eq('id', id);
      if (error) throw error;
      setEditSchool(false); load();
    } catch (e) { notify('Erro', (e as Error).message); }
  }

  async function toggleRoutine(weekday: number, dir: Direction) {
    const cur = schedules.find((s) => s.weekday === weekday);
    const row = { student_id: id, weekday, to_school: cur?.to_school ?? false, to_home: cur?.to_home ?? false };
    if (dir === 'to_school') row.to_school = !row.to_school; else row.to_home = !row.to_home;
    const { error } = await supabase.from('schedules').upsert(row, { onConflict: 'student_id,weekday' });
    if (error) return notify('Erro', error.message);
    load();
  }

  async function saveAlt(date: string, place: GeoResult | null) {
    try {
      const now = { to_school: attends(schedules, overrides, date, 'to_school'), to_home: attends(schedules, overrides, date, 'to_home') };
      const routine = { to_school: attends(schedules, [], date, 'to_school'), to_home: attends(schedules, [], date, 'to_home') };
      await setAltPlace(id, date, place ? { label: place.label, lat: place.lat, lng: place.lng } : null, now, routine, uid);
      setAltDate(null); setAltPick(null); load();
    } catch (e) { notify('Erro', (e as Error).message); }
  }

  async function toggleDay(date: string, dir: Direction) {
    const now = attends(schedules, overrides, date, dir);
    const routine = attends(schedules, [], date, dir);
    try {
      const hasAlt = overrides.some((o) => o.date === date && o.direction === dir && o.alt_lat != null);
      if (!now === routine && !hasAlt) await clearOverride(id, date, dir);
      else await setAttendance(id, date, dir, !now, uid);
      load();
    } catch (e) { notify('Erro', (e as Error).message); }
  }

  if (!student) return <View style={ui.screen}><Text>Carregando…</Text></View>;

  const mapMarkers = [
    { lat: student.home_lat, lng: student.home_lng, label: '🏠', color: colors.blue },
    ...(school ? [{ lat: school.lat, lng: school.lng, label: '🏫', color: colors.ok }] : []),
  ];

  return (
    <ScrollView contentContainerStyle={ui.scroll} keyboardShouldPersistTaps="handled">
      {!editInfo ? (
        <>
          <Text style={{ fontSize: 22, fontWeight: '700' }}>{student.name}</Text>
          <Text style={ui.muted}>{student.home_address}</Text>
          {isOwner && (
            <Pressable accessibilityRole="button" style={ui.buttonSecondary} onPress={() => { setInfoName(student.name); setInfoAddress(null); setEditInfo(true); }}>
              <Text style={ui.buttonSecondaryText}>Editar nome e endereço</Text>
            </Pressable>
          )}
        </>
      ) : (
        <View style={ui.card}>
          <TextInput style={ui.input} placeholder="Nome" value={infoName} onChangeText={setInfoName} />
          <Text style={ui.muted}>Endereço atual: {student.home_address}</Text>
          <AddressPicker placeholder="Novo endereço (deixe em branco para manter)" value={infoAddress} onChange={setInfoAddress} />
          <Pressable accessibilityRole="button" style={ui.button} onPress={saveInfo}><Text style={ui.buttonText}>Salvar</Text></Pressable>
          <Pressable accessibilityRole="button" style={ui.buttonSecondary} onPress={() => setEditInfo(false)}><Text style={ui.buttonSecondaryText}>Cancelar</Text></Pressable>
        </View>
      )}

      <View style={ui.card}>
        <Text style={ui.h2}>Escola</Text>
        {!editSchool ? (
          <>
            <Text style={{ fontWeight: '600' }}>{school?.name ?? 'Sem escola definida'}</Text>
            {school?.address && <Text style={ui.muted}>{school.address}</Text>}
            {(times.start || times.end) && <Text style={ui.muted}>Entrada {times.start || '—'} · Saída {times.end || '—'}</Text>}
            {isOwner && <Pressable accessibilityRole="button" style={ui.buttonSecondary} onPress={() => {
              setSchoolInput({ ...emptySchool, existing: school, start: times.start, end: times.end });
              setEditSchool(true);
            }}>
              <Text style={ui.buttonSecondaryText}>{school ? 'Alterar escola' : 'Definir escola'}</Text>
            </Pressable>}
          </>
        ) : (
          <>
            <SchoolPicker value={schoolInput} known={known} onChange={setSchoolInput} />
            <Pressable accessibilityRole="button" style={ui.button} onPress={saveSchool}><Text style={ui.buttonText}>Salvar escola</Text></Pressable>
            <Pressable accessibilityRole="button" style={ui.buttonSecondary} onPress={() => setEditSchool(false)}><Text style={ui.buttonSecondaryText}>Cancelar</Text></Pressable>
          </>
        )}
      </View>

      {!student.van_id && isOwner ? (
        <View style={ui.card}>
          <Text style={ui.h2}>Vincular a uma van</Text>
          <Text style={ui.muted}>Peça o código de convite ao motorista.</Text>
          <TextInput style={ui.input} placeholder="Código" autoCapitalize="none" value={code} onChangeText={setCode} />
          <Pressable accessibilityRole="button" style={ui.button} onPress={linkVan}><Text style={ui.buttonText}>Vincular</Text></Pressable>
        </View>
      ) : (
        <View style={ui.card}>
          <Text style={ui.h2}>Hoje · {formatDay(day)}</Text>
          <Text style={ui.muted}>Van: {van?.name ?? '…'}</Text>
          {day in closures && <Text style={{ color: colors.danger, fontWeight: '700' }}>🚫 Hoje não há transporte{closures[day] ? `: ${closures[day]}` : ''}</Text>}
          {shownTrip ? (
            <>
              <Text style={ui.muted}>{directionLabel[shownTrip.direction]} · {shownTrip.status === 'in_progress' ? 'em andamento' : 'concluída'}</Text>
              <Text style={{ fontSize: 16, fontWeight: '700', color: statusText(shownTrip, shownStop).color }}>
                {statusText(shownTrip, shownStop).text}
              </Text>
            </>
          ) : (
            <Text style={ui.muted}>A viagem de hoje ainda não começou.</Text>
          )}
          {activeTrip && (
            <LiveMap
              state={{ markers: mapMarkers, route: [], van: loc ? { lat: loc.lat, lng: loc.lng } : null, fitKey: `${activeTrip.id}-${loc ? 'v' : 'n'}` }}
            />
          )}
          {activeTrip && !loc && <Text style={ui.muted}>Aguardando o sinal de GPS da van…</Text>}
          {activeTrip && locAgeSec != null && (
            <Text style={locAgeSec > 90 ? { color: colors.danger, fontWeight: '600' } : ui.muted}>
              {locAgeSec > 90
                ? `⚠️ Sinal de GPS fraco: última posição há ${Math.round(locAgeSec / 60)} min`
                : locAgeSec < 10 ? 'Posição atualizada agora' : `Posição atualizada há ${locAgeSec}s`}
            </Text>
          )}
        </View>
      )}

      <Text style={ui.h2}>Rotina semanal</Text>
      <View style={ui.card}>
        {weekdayShort.map((label, wd) => {
          const s = schedules.find((x) => x.weekday === wd);
          return (
            <View key={wd} style={[ui.row, { alignItems: 'center' }]}>
              <Text style={{ width: 44, fontWeight: '600' }}>{label}</Text>
              {DIRS.map((dir) => {
                const on = dir === 'to_school' ? !!s?.to_school : !!s?.to_home;
                return (
                  <Pressable accessibilityRole="button" key={dir} style={[ui.chipSmall, { flex: 1 }, on && ui.chipActive]} onPress={() => toggleRoutine(wd, dir)}>
                    <Text style={on ? ui.chipTextActive : ui.chipText}>{dir === 'to_school' ? 'Ida' : 'Volta'}</Text>
                  </Pressable>
                );
              })}
            </View>
          );
        })}
      </View>

      <Text style={ui.h2}>Próximos dias</Text>
      <Text style={ui.muted}>Toque em Ida/Volta para avisar que não vai ou adicionar um dia extra (ex.: evento escolar). Use 📍 para um local diferente no dia.</Text>
      <View style={ui.card}>
        {days.map((date) => {
          const closed = date in closures;
          const alt = overrides.find((o) => o.date === date && o.alt_lat != null);
          return (
            <View key={date} style={{ gap: 6 }}>
              <View style={[ui.row, { alignItems: 'center' }]}>
                <Text style={{ width: 90, fontWeight: date === day ? '700' : '400' }}>{formatDay(date)}</Text>
                {closed ? (
                  <Text style={{ flex: 1, color: colors.danger, fontWeight: '600' }}>🚫 Sem transporte{closures[date] ? `: ${closures[date]}` : ''}</Text>
                ) : (
                  <>
                    {DIRS.map((dir) => {
                      const on = attends(schedules, overrides, date, dir);
                      const changed = on !== attends(schedules, [], date, dir);
                      return (
                        <Pressable accessibilityRole="button" key={dir} style={[ui.chipSmall, { flex: 1 }, on && ui.chipActive, changed && { borderColor: colors.blue, borderWidth: 2 }]}
                          onPress={() => toggleDay(date, dir)}>
                          <Text style={on ? ui.chipTextActive : ui.chipText}>
                            {dir === 'to_school' ? 'Ida' : 'Volta'}{changed ? (on ? ' (extra)' : ' (não vai)') : ''}
                          </Text>
                        </Pressable>
                      );
                    })}
                    <Pressable accessibilityRole="button" accessibilityLabel="Local diferente neste dia" style={[ui.chipSmall, alt && { borderColor: colors.blue, borderWidth: 2 }]}
                      onPress={() => { setAltPick(null); setAltDate(altDate === date ? null : date); }}>
                      <Text>📍</Text>
                    </Pressable>
                  </>
                )}
              </View>
              {alt && !closed && <Text style={ui.muted}>📍 Neste dia: {alt.alt_label}</Text>}
              {altDate === date && !closed && (
                <View style={[ui.card, { backgroundColor: '#f9fafb' }]}>
                  <Text style={{ fontWeight: '600' }}>Local diferente em {formatDay(date)}</Text>
                  <Text style={ui.muted}>A van busca e entrega neste local em vez de em casa (ex.: casa dos avós).</Text>
                  <AddressPicker placeholder="Endereço neste dia" value={altPick} onChange={setAltPick} />
                  {altPick && (
                    <Pressable accessibilityRole="button" style={ui.button} onPress={() => saveAlt(date, altPick)}>
                      <Text style={ui.buttonText}>Usar este local</Text>
                    </Pressable>
                  )}
                  {alt && (
                    <Pressable accessibilityRole="button" style={ui.buttonSecondary} onPress={() => saveAlt(date, null)}>
                      <Text style={ui.buttonSecondaryText}>Voltar ao endereço de casa</Text>
                    </Pressable>
                  )}
                </View>
              )}
            </View>
          );
        })}
      </View>
      {history.length > 0 && (
        <>
          <Text style={ui.h2}>Histórico recente</Text>
          <View style={ui.card}>
            {history.map((h) => (
              <Text key={h.id}>
                {formatDay(h.trips.date)} · {h.trips.direction === 'to_school' ? 'Ida' : 'Volta'} ·{' '}
                {h.status === 'dropped_off'
                  ? (h.trips.direction === 'to_school' ? 'chegou na escola' : 'chegou em casa') + ' às ' + formatTime(h.completed_at)
                  : 'a bordo desde ' + formatTime(h.completed_at)}
              </Text>
            ))}
          </View>
        </>
      )}

      <Text style={ui.h2}>Responsáveis</Text>
      <View style={ui.card}>
        {guardians.map((g) => (
          <View key={g.guardian_id} style={[ui.row, { alignItems: 'center' }]}>
            <Text style={{ flex: 1 }}>{g.full_name}{g.is_owner ? ' (principal)' : ''}{g.guardian_id === uid ? ' — você' : ''}{g.phone ? ' · ' + g.phone : ''}</Text>
            {!g.is_owner && (isOwner || g.guardian_id === uid) && (
              <Pressable accessibilityRole="button" style={ui.chipSmall} onPress={() => removeGuardian(g.guardian_id, g.full_name)}>
                <Text style={ui.chipText}>{g.guardian_id === uid ? 'Sair' : 'Remover'}</Text>
              </Pressable>
            )}
          </View>
        ))}
        {isOwner && (
          <>
            <Pressable accessibilityRole="button" style={ui.buttonSecondary} onPress={invite}><Text style={ui.buttonSecondaryText}>Convidar outro responsável</Text></Pressable>
            {inviteCode && (
              <Text>Código (vale 7 dias, uso único): <Text style={{ fontWeight: '800' }} selectable>{inviteCode}</Text></Text>
            )}
          </>
        )}
      </View>

      {isOwner && <Text style={ui.h2}>Gerenciar</Text>}
      {isOwner && student.van_id && (
        <Pressable accessibilityRole="button" style={ui.buttonSecondary} onPress={unlink}><Text style={ui.buttonSecondaryText}>Desvincular da van</Text></Pressable>
      )}
      {isOwner && <Pressable accessibilityRole="button" style={ui.buttonDanger} onPress={removeChild}><Text style={ui.buttonDangerText}>Remover filho</Text></Pressable>}
    </ScrollView>
  );
}
