import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '../../../lib/auth';
import { friendlyError } from '../../../lib/errors';
import { supabase } from '../../../lib/supabase';
import { useUi } from '../../../lib/theme';
import { confirmAction } from '../../../lib/ui';
import { useChild } from '../../../lib/useChild';
import { ChildHeader } from '../../../components/guardian/ChildHeader';
import { GuardiansSection } from '../../../components/guardian/GuardiansSection';
import { HistoryList } from '../../../components/guardian/HistoryList';
import { NextDays } from '../../../components/guardian/NextDays';
import { SchoolSection } from '../../../components/guardian/SchoolSection';
import { TodayCard } from '../../../components/guardian/TodayCard';
import { VanLinkCard } from '../../../components/guardian/VanLinkCard';
import { WeeklyRoutine } from '../../../components/guardian/WeeklyRoutine';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { Disclosure } from '../../../components/ui/Disclosure';
import { Screen } from '../../../components/ui/Screen';
import { ScreenState } from '../../../components/ui/ScreenState';
import { Text } from '../../../components/ui/Text';
import { useToast } from '../../../components/ui/Toast';

export default function ChildScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const router = useRouter();
  const ui = useUi();
  const toast = useToast();
  const uid = session!.user.id;
  const { data, loading, error, staleError, refreshing, refresh, reload, day, days, loc } = useChild(id);

  if (loading) return <Screen><ScreenState kind="loading" count={3} /></Screen>;
  if (error || !data) return <Screen><ScreenState kind="error" message={error ?? undefined} onRetry={reload} /></Screen>;

  const { student, school, knownSchools, van, schedules, overrides, closures, trips, stops, guardians, history, ahead } = data;
  const isOwner = student.guardian_id === uid;

  function unlink() {
    confirmAction('Desvincular da van', `O motorista deixará de ver ${student.name}.`, async () => {
      const { error: e } = await supabase.rpc('unlink_student_from_van', { p_student_id: student.id });
      if (e) return toast.show(friendlyError(e), 'error');
      toast.show('Desvinculado da van.');
      reload();
    });
  }

  function removeChild() {
    confirmAction('Remover filho', `Isso apaga ${student.name} e toda a rotina. Não pode ser desfeito.`, async () => {
      const { error: e } = await supabase.from('students').delete().eq('id', student.id);
      if (e) return toast.show(friendlyError(e), 'error');
      toast.show(`${student.name} removido(a).`);
      router.back();
    });
  }

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <Stack.Screen options={{ title: student.name, headerTitle: '' }} />
      {staleError && <Text style={ui.error} accessibilityLiveRegion="polite">Não foi possível atualizar: {staleError}</Text>}
      <ChildHeader student={student} isOwner={isOwner} onSaved={reload} />
      {!student.van_id && isOwner ? (
        <VanLinkCard studentId={student.id} onLinked={reload} />
      ) : (
        <TodayCard day={day} student={student} school={school} van={van} trips={trips} stops={stops} loc={loc}
          closure={day in closures ? { reason: closures[day] } : null} ahead={ahead} />
      )}
      <NextDays studentId={student.id} userId={uid} today={day} days={days} schedules={schedules} overrides={overrides} closures={closures} onChanged={reload} />
      <WeeklyRoutine studentId={student.id} schedules={schedules} onChanged={reload} />
      <SchoolSection student={student} school={school} known={knownSchools} isOwner={isOwner} onSaved={reload} />
      <GuardiansSection studentId={student.id} studentName={student.name} guardians={guardians} userId={uid} isOwner={isOwner} onChanged={reload} onLeft={() => router.back()} />
      <HistoryList rows={history} />
      {isOwner && (
        <Card>
          <Disclosure title="Gerenciar" icon="ellipsis-horizontal-circle-outline">
            {student.van_id && <Button title="Desvincular da van" icon="unlink-outline" variant="secondary" onPress={unlink} />}
            <Button title="Remover filho" icon="trash-outline" variant="dangerSoft" onPress={removeChild} />
          </Disclosure>
        </Card>
      )}
    </Screen>
  );
}
