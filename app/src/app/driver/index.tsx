import { useState } from 'react';
import { useRouter } from 'expo-router';
import { useAuth } from '../../lib/auth';
import { formatDay } from '../../lib/dates';
import { friendlyError } from '../../lib/errors';
import { supabase } from '../../lib/supabase';
import { useUi } from '../../lib/theme';
import { confirmAction } from '../../lib/ui';
import { directionLabel, type Direction } from '../../lib/types';
import { useDriverHome, type RosterRow } from '../../lib/useDriverHome';
import { ClosureControl, DayPicker } from '../../components/driver/DayControls';
import { DirectionCard } from '../../components/driver/DirectionCard';
import { JoinRequests } from '../../components/driver/JoinRequests';
import { RosterCard } from '../../components/driver/RosterCard';
import { VanCard } from '../../components/driver/VanCard';
import { VanSetupForm } from '../../components/driver/VanSetupForm';
import { WeekSummary } from '../../components/driver/WeekSummary';
import { Greeting } from '../../components/Greeting';
import { Onboarding, useOnboarding } from '../../components/Onboarding';
import { Card } from '../../components/ui/Card';
import { IconCircle } from '../../components/ui/IconCircle';
import { ListRow } from '../../components/ui/ListRow';
import { Screen } from '../../components/ui/Screen';
import { ScreenState } from '../../components/ui/ScreenState';
import { Section } from '../../components/ui/Section';
import { Text } from '../../components/ui/Text';
import { useToast } from '../../components/ui/Toast';

const DIRS: Direction[] = ['to_school', 'to_home'];

export default function DriverHome() {
  const { profile } = useAuth();
  const router = useRouter();
  const ui = useUi();
  const toast = useToast();
  const { data, loading, error, staleError, refreshing, refresh, reload, day, setDay, days, realToday, isToday } = useDriverHome();
  const [starting, setStarting] = useState<Direction | null>(null);
  const onboarding = useOnboarding('driver');

  if (loading) return <Screen><ScreenState kind="loading" count={3} /></Screen>;
  // só mostra o cadastro de van quando a consulta DEU CERTO e voltou vazia (evita criar uma 2ª van por falha de rede)
  if (error || !data) return <Screen><ScreenState kind="error" message={error ?? undefined} onRetry={reload} /></Screen>;
  if (!data.van) {
    return (
      <Screen center>
        <Onboarding role="driver" visible={onboarding.visible} onFinish={onboarding.finish} />
        <VanSetupForm onCreated={reload} />
      </Screen>
    );
  }

  const { van, roster, requests, trips, closures, history, week } = data;
  const isClosed = day in closures;

  async function start(dir: Direction) {
    setStarting(dir);
    const { data: tripId, error: e } = await supabase.rpc('start_trip', { p_van: van!.id, p_date: day, p_dir: dir });
    setStarting(null);
    if (e) return toast.show(friendlyError(e), 'error');
    router.push({ pathname: '/driver/trip/[id]', params: { id: tripId as string } });
  }

  function remove(r: RosterRow) {
    confirmAction('Remover da van', `${r.name} deixará de aparecer na sua lista.`, async () => {
      const { error: e } = await supabase.rpc('remove_student_from_my_van', { p_student_id: r.student_id });
      if (e) return toast.show(friendlyError(e), 'error');
      toast.show(`${r.name} removido(a) da van.`);
      reload();
    });
  }

  const schools = [...new Set(roster.map((r) => r.school_name).filter(Boolean))].join(', ') || 'nenhuma ainda';
  const tripFor = (d: Direction) => (isToday ? trips.find((t) => t.direction === d) : undefined);
  // a próxima viagem a fazer: a em andamento ou a primeira ainda não concluída (com alunos)
  const nextDir = isToday && !isClosed
    ? DIRS.find((d) => tripFor(d)?.status === 'in_progress')
      ?? DIRS.find((d) => tripFor(d)?.status !== 'completed' && roster.some((r) => (d === 'to_school' ? r.to_school : r.to_home)))
    : undefined;
  const allDone = isToday && !isClosed && roster.length > 0 && DIRS.every((d) => tripFor(d)?.status === 'completed' || !roster.some((r) => (d === 'to_school' ? r.to_school : r.to_home)));
  const empty = roster.length === 0;

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <Onboarding role="driver" visible={onboarding.visible} onFinish={onboarding.finish} />
      <Greeting name={profile?.full_name} day={realToday} />
      {staleError && <Text style={ui.error} accessibilityLiveRegion="polite">Não foi possível atualizar: {staleError}</Text>}
      <JoinRequests requests={requests} onChanged={reload} />
      {empty && <VanCard van={van} schools={schools} onChanged={reload} highlight />}

      <Section title="Viagens" />
      <DayPicker days={days} day={day} closures={closures} onChange={setDay} />
      {!isToday && <Text style={[ui.muted, { fontSize: 13 }]}>Planejamento de {formatDay(day)}: só visualização. A viagem só pode ser iniciada no próprio dia.</Text>}
      {allDone && (
        <Card tone="ok">
          <ListRow left={<IconCircle name="checkmark-done" tone="ok" />} title="Viagens de hoje concluídas" subtitle="Bom trabalho! Os pais já foram avisados." />
        </Card>
      )}
      {isClosed ? null : DIRS.map((dir) => (
        <DirectionCard key={dir} dir={dir} roster={roster} trip={tripFor(dir)} isToday={isToday} closed={isClosed}
          next={dir === nextDir} busy={starting === dir} onStart={() => start(dir)} />
      ))}
      <ClosureControl vanId={van.id} day={day} isToday={isToday} closed={isClosed} reason={closures[day] ?? null} onChanged={reload} />

      <Section title={`Alunos da van (${roster.length})`} />
      {empty ? (
        <ScreenState kind="empty" icon="people-outline" title="Nenhum aluno ainda" message="Envie o convite acima. Os pais cadastram o filho e entram com o código ou o seu ID." />
      ) : (
        <Card>
          {roster.map((r, i) => (
            <RosterCard key={r.student_id} r={r} day={day} isToday={isToday} divider={i > 0} onRemove={() => remove(r)} />
          ))}
        </Card>
      )}
      {!empty && (
        <>
          <Section title="Convite da van" />
          <VanCard van={van} schools={schools} onChanged={reload} />
        </>
      )}

      {week.some((w) => w.trips_done > 0 || w.skipped > 0) && <Section title="Últimos 7 dias" />}
      <WeekSummary week={week} today={realToday} />
      {history.length > 0 && (
        <>
          <Section title="Histórico de viagens" />
          <Card>
            {history.map((h, i) => (
              <ListRow key={h.id} divider={i > 0} left={<IconCircle name={h.direction === 'to_school' ? 'school-outline' : 'home-outline'} tone="neutral" size={36} />}
                title={formatDay(h.date)} subtitle={directionLabel[h.direction]}
                accessibilityLabel={`Ver resumo da viagem de ${formatDay(h.date)}, ${directionLabel[h.direction]}`}
                onPress={() => router.push({ pathname: '/driver/trip-summary/[id]', params: { id: h.id } })} />
            ))}
          </Card>
        </>
      )}
    </Screen>
  );
}
