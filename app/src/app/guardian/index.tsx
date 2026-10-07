import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { clearOverride, goesAnyDirection, setDayAttendance, type Override } from '../../lib/attendance';
import { useAuth } from '../../lib/auth';
import { today } from '../../lib/dates';
import { friendlyError, mustList } from '../../lib/errors';
import { supabase } from '../../lib/supabase';
import { useTheme, useUi } from '../../lib/theme';
import type { Schedule, Student, Trip, TripStop } from '../../lib/types';
import { useLoader } from '../../lib/useLoader';
import { ChildCard, type ChildRow } from '../../components/guardian/ChildCard';
import { PENDING_JOIN_KEY } from '../../lib/vanLink';
import { RedeemCode } from '../../components/guardian/RedeemCode';
import { Greeting } from '../../components/Greeting';
import { Onboarding, useOnboarding } from '../../components/Onboarding';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { IconCircle } from '../../components/ui/IconCircle';
import { Screen } from '../../components/ui/Screen';
import { ScreenState } from '../../components/ui/ScreenState';
import { Text } from '../../components/ui/Text';
import { useToast } from '../../components/ui/Toast';

const STEPS = [
  'Cadastre seu filho com o endereço de casa e a escola.',
  'Digite o código que o motorista enviou (ou toque no link do convite).',
  'Pronto: acompanhe a van ao vivo e avise com um toque quando ele não for.',
];

export default function GuardianHome() {
  const { profile, session } = useAuth();
  const router = useRouter();
  const ui = useUi();
  const { colors } = useTheme();
  const toast = useToast();
  const day = today();
  const [busyId, setBusyId] = useState<string | null>(null);
  const onboarding = useOnboarding('guardian');

  // convite aberto antes do login: retoma de onde parou
  useEffect(() => {
    AsyncStorage.getItem(PENDING_JOIN_KEY).then((c) => {
      if (c) { AsyncStorage.removeItem(PENDING_JOIN_KEY).catch(() => {}); router.push({ pathname: '/join', params: { code: c } }); }
    }).catch(() => {});
  }, [router]);

  const fetchRows = useCallback(async (): Promise<ChildRow[]> => {
    const students = mustList<Student>(await supabase.from('students').select('*').order('name'));
    const ids = students.map((s) => s.id);
    const vanIds = [...new Set(students.map((s) => s.van_id).filter(Boolean))] as string[];
    const [schedules, overrides, closures, trips] = await Promise.all([
      ids.length ? supabase.from('schedules').select('*').in('student_id', ids).then(mustList<Schedule>) : [],
      ids.length ? supabase.from('schedule_overrides').select('*').in('student_id', ids).eq('date', day).then(mustList<Override>) : [],
      vanIds.length ? supabase.from('van_closures').select('van_id').in('van_id', vanIds).eq('date', day).then(mustList<{ van_id: string }>) : [],
      vanIds.length ? supabase.from('trips').select('*').in('van_id', vanIds).eq('date', day).then(mustList<Trip>) : [],
    ]);
    // paradas dos filhos nas viagens de hoje: a situação ao vivo aparece no cartão, sem abrir o filho
    const stops = trips.length
      ? mustList<TripStop>(await supabase.from('trip_stops').select('*').in('student_id', ids).in('trip_id', trips.map((t) => t.id)))
      : [];
    const closedVans = new Set(closures.map((c) => c.van_id));
    return students.map((s) => ({
      student: s,
      closed: !!s.van_id && closedVans.has(s.van_id),
      schedules: schedules.filter((x) => x.student_id === s.id),
      overrides: overrides.filter((x) => x.student_id === s.id),
      trips: trips.filter((t) => t.van_id === s.van_id),
      stops: stops.filter((x) => x.student_id === s.id),
    }));
  }, [day]);

  const { data: rows, loading, error, staleError, refreshing, refresh, reload } = useLoader(fetchRows, {
    deps: [day],
    // outro responsável, o motorista ou a viagem em andamento mudam o cartão: acompanha em tempo real
    realtime: { name: 'guardian-home', specs: [{ table: 'schedule_overrides' }, { table: 'students' }, { table: 'van_closures' }, { table: 'trips' }, { table: 'trip_stops' }] },
  });

  async function setBoth(r: ChildRow, want: boolean | 'reset') {
    setBusyId(r.student.id);
    try {
      for (const dir of ['to_school', 'to_home'] as const) {
        if (want === 'reset') await clearOverride(r.student.id, day, dir);
        else await setDayAttendance({ studentId: r.student.id, date: day, dir, want, userId: session!.user.id, schedules: r.schedules, overrides: r.overrides });
      }
      await reload();
      if (want !== 'reset') toast.show(want ? `${r.student.name} vai hoje.` : `Aviso enviado: ${r.student.name} não vai hoje.`, want ? 'success' : 'info');
    } catch (e) {
      toast.show(friendlyError(e), 'error');
    } finally { setBusyId(null); }
  }

  const addChild = () => router.push('/guardian/add-child');

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <Onboarding role="guardian" visible={onboarding.visible} onFinish={onboarding.finish} />
      <Greeting name={profile?.full_name} day={day} />
      {staleError && <Text style={ui.error} accessibilityLiveRegion="polite">Não foi possível atualizar: {staleError}</Text>}
      {loading ? (
        <ScreenState kind="loading" />
      ) : error ? (
        <ScreenState kind="error" message={error} onRetry={reload} />
      ) : rows && rows.length === 0 ? (
        <Card>
          <View style={{ alignItems: 'center', gap: 8, paddingVertical: 8 }}>
            <IconCircle name="bus" size={64} />
            <Text accessibilityRole="header" style={{ fontSize: 20, fontWeight: '800' }}>Vamos começar</Text>
          </View>
          {STEPS.map((s, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
              <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: colors.primaryText, fontWeight: '800' }}>{i + 1}</Text>
              </View>
              <Text style={{ flex: 1, lineHeight: 22 }}>{s}</Text>
            </View>
          ))}
          <Button title="Adicionar filho" icon="add" onPress={addChild} />
          <RedeemCode onDone={reload} />
        </Card>
      ) : (
        <>
          {rows?.map((r) => (
            <ChildCard key={r.student.id} row={r} day={day} busy={busyId === r.student.id}
              onOpen={() => router.push({ pathname: '/guardian/child/[id]', params: { id: r.student.id } })}
              onToggle={() => setBoth(r, !goesAnyDirection(r.schedules, r.overrides, day))}
              onReset={() => setBoth(r, 'reset')} />
          ))}
          <Button title="Adicionar filho" icon="add" variant="secondary" onPress={addChild} />
          <RedeemCode onDone={reload} />
        </>
      )}
    </Screen>
  );
}
