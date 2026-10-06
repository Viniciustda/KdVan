import { useCallback, useState, useEffect } from 'react';
import { onReconnect } from '../../lib/network';
import { Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuth } from '../../lib/auth';
import { useRealtime } from '../../lib/useRealtime';
import { supabase } from '../../lib/supabase';
import { attends, setAttendance, clearOverride, type Override } from '../../lib/attendance';
import { formatDay, today } from '../../lib/dates';
import { notify, ui, colors } from '../../lib/ui';
import type { Schedule, Student } from '../../lib/types';

type Row = { student: Student; schedules: Schedule[]; overrides: Override[]; closed: boolean };

export default function GuardianHome() {
  const { profile, session } = useAuth();
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const day = today();
  const [inviteInput, setInviteInput] = useState('');

  const load = useCallback(async () => {
    const { data: students } = await supabase.from('students').select('*').order('name');
    const ids = (students ?? []).map((s) => s.id);
    const [{ data: sch }, { data: ovr }] = ids.length
      ? await Promise.all([
          supabase.from('schedules').select('*').in('student_id', ids),
          supabase.from('schedule_overrides').select('*').in('student_id', ids).eq('date', day),
        ])
      : [{ data: [] }, { data: [] }];
    const vanIds = [...new Set((students ?? []).map((s) => s.van_id).filter(Boolean))] as string[];
    const { data: cl } = vanIds.length ? await supabase.from('van_closures').select('van_id').in('van_id', vanIds).eq('date', day) : { data: [] };
    const closedVans = new Set((cl ?? []).map((c) => c.van_id as string));
    setRows((students ?? []).map((s) => ({
      closed: !!s.van_id && closedVans.has(s.van_id),
      student: s as Student,
      schedules: ((sch ?? []) as Schedule[]).filter((x) => x.student_id === s.id),
      overrides: ((ovr ?? []) as Override[]).filter((x) => x.student_id === s.id),
    })));
  }, [day]);

  useFocusEffect(useCallback(() => { load(); }, [load]));
  // outro responsável pode mudar a presença: acompanha em tempo real
  useRealtime('guardian-home', [{ table: 'schedule_overrides' }, { table: 'students' }, { table: 'van_closures' }], () => load());
  useEffect(() => onReconnect(load), [load]);

  async function toggleToday(r: Row) {
    const going = attends(r.schedules, r.overrides, day, 'to_school') || attends(r.schedules, r.overrides, day, 'to_home');
    try {
      for (const dir of ['to_school', 'to_home'] as const) {
        await setAttendance(r.student.id, day, dir, !going, session!.user.id);
      }
      await load();
    } catch (e) { notify('Erro', (e as Error).message); }
  }

  async function acceptInvite() {
    const { data, error } = await supabase.rpc('redeem_code', { p_code: inviteInput });
    if (error) return notify('Não foi possível entrar', error.message);
    if (!data) return notify('Código inválido ou já usado', 'Confira o código com o motorista ou peça um novo ao outro responsável.');
    setInviteInput(''); load();
  }

  async function resetToday(r: Row) {
    for (const dir of ['to_school', 'to_home'] as const) await clearOverride(r.student.id, day, dir);
    await load();
  }

  return (
    <ScrollView
      contentContainerStyle={ui.scroll}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
    >
      <Text style={ui.muted}>Olá, {profile?.full_name}. Hoje é {formatDay(day)}.</Text>
      {rows.length === 0 && (
        <View style={ui.card}>
          <Text style={ui.h2}>Primeiros passos</Text>
          <Text>1. Toque em “+ Adicionar filho” e informe o endereço de casa e a escola.</Text>
          <Text>2. Peça ao motorista o código de convite da van e informe-o ao cadastrar (ou depois, na tela do filho).</Text>
          <Text>3. Pronto: acompanhe a van em tempo real e avise com um toque quando seu filho não for.</Text>
        </View>
      )}
      {rows.map((r) => {
        const goes = attends(r.schedules, r.overrides, day, 'to_school') || attends(r.schedules, r.overrides, day, 'to_home');
        const hasOverride = r.overrides.length > 0;
        const noRoutine = r.schedules.length === 0;
        return (
          <View key={r.student.id} style={ui.card}>
            <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/guardian/child/[id]', params: { id: r.student.id } })}>
              <Text style={{ fontSize: 18, fontWeight: '700' }}>{r.student.name}</Text>
              <Text style={ui.muted}>{r.student.home_address}</Text>
              {!r.student.van_id && <Text style={{ color: colors.danger }}>Sem van vinculada — toque para vincular</Text>}
            </Pressable>
            {(() => {
              const ida = attends(r.schedules, r.overrides, day, 'to_school');
              const volta = attends(r.schedules, r.overrides, day, 'to_home');
              if (r.closed) return <Text style={{ color: colors.danger, fontWeight: '600' }}>🚫 Hoje não há transporte</Text>;
              if (noRoutine && !hasOverride) return <Text style={ui.muted}>Hoje: sem rotina</Text>;
              return (
                <Text style={{ color: goes ? colors.ok : colors.danger, fontWeight: '600' }}>
                  Hoje: ida {ida ? 'vai' : 'não vai'} · volta {volta ? 'vai' : 'não vai'}{hasOverride ? ' (alterado por você)' : ''}
                </Text>
              );
            })()}
            <Pressable accessibilityRole="button" style={goes ? ui.buttonDanger : ui.button} onPress={() => toggleToday(r)}>
              <Text style={goes ? ui.buttonDangerText : ui.buttonText}>
                {goes ? 'Meu filho não vai hoje' : 'Meu filho vai hoje'}
              </Text>
            </Pressable>
            {hasOverride && (
              <Pressable accessibilityRole="button" style={ui.buttonSecondary} onPress={() => resetToday(r)}>
                <Text style={ui.buttonSecondaryText}>Voltar à rotina</Text>
              </Pressable>
            )}
          </View>
        );
      })}
      <View style={ui.card}>
        <Text style={ui.h2}>Tenho um código de convite</Text>
        <Text style={ui.muted}>Use o código enviado pelo motorista (que já cadastrou seu filho) ou por outro responsável.</Text>
        <TextInput style={ui.input} placeholder="Código" autoCapitalize="none" value={inviteInput} onChangeText={setInviteInput} onSubmitEditing={acceptInvite} />
        <Pressable accessibilityRole="button" style={ui.buttonSecondary} onPress={acceptInvite}><Text style={ui.buttonSecondaryText}>Acompanhar filho</Text></Pressable>
      </View>
      <Pressable accessibilityRole="button" style={ui.button} onPress={() => router.push('/guardian/add-child')}>
        <Text style={ui.buttonText}>+ Adicionar filho</Text>
      </Pressable>
    </ScrollView>
  );
}
