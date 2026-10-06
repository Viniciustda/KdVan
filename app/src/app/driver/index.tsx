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
import { RosterCard } from '../../components/driver/RosterCard';
import { VanCard } from '../../components/driver/VanCard';
import { VanSetupForm } from '../../components/driver/VanSetupForm';
import { WeekSummary } from '../../components/driver/WeekSummary';
import { Onboarding, useOnboarding } from '../../components/Onboarding';
import { Button } from '../../components/ui/Button';
import { Chip } from '../../components/ui/Chip';
import { Screen } from '../../components/ui/Screen';
import { ScreenState } from '../../components/ui/ScreenState';
import { Text } from '../../components/ui/Text';
import { useToast } from '../../components/ui/Toast';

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

  const { van, roster, trips, closures, history, week } = data;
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

  async function toggleStudentDay(r: RosterRow, dir: Direction) {
    const now = dir === 'to_school' ? r.to_school : r.to_home;
    const { error: e } = await supabase.rpc('driver_set_attendance', { p_student: r.student_id, p_date: day, p_dir: dir, p_attending: !now });
    if (e) return toast.show(friendlyError(e), 'error');
    reload();
  }

  const schools = [...new Set(roster.map((r) => r.school_name).filter(Boolean))].join(', ') || 'nenhuma ainda';
  const tripFor = (d: Direction) => (isToday ? trips.find((t) => t.direction === d) : undefined);

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <Onboarding role="driver" visible={onboarding.visible} onFinish={onboarding.finish} />
      <Text style={ui.muted}>Olá, {profile?.full_name}. Hoje é {formatDay(realToday)}.</Text>
      {staleError && <Text style={ui.error} accessibilityLiveRegion="polite">Não foi possível atualizar: {staleError}</Text>}
      <DayPicker days={days} day={day} closures={closures} onChange={setDay} />
      <ClosureControl vanId={van.id} day={day} isToday={isToday} closed={isClosed} reason={closures[day] ?? null} onChanged={reload} />
      {!isToday && <Text style={ui.muted}>Planejamento de {formatDay(day)}: só visualização. A viagem só pode ser iniciada no próprio dia.</Text>}
      <VanCard van={van} schools={schools} onChanged={reload} />

      {(['to_school', 'to_home'] as Direction[]).map((dir) => (
        <DirectionCard key={dir} dir={dir} roster={roster} trip={tripFor(dir)} isToday={isToday} closed={isClosed}
          busy={starting === dir} onStart={() => start(dir)} />
      ))}

      <Text style={ui.h2} accessibilityRole="header">Alunos da van ({roster.length})</Text>
      <Button title="+ Cadastrar aluno" onPress={() => router.push('/driver/add-student')} />
      {roster.length === 0 && (
        <ScreenState kind="empty" title="Nenhum aluno ainda" message="Cadastre um aluno agora ou passe o código de convite aos pais." />
      )}
      {roster.map((r) => (
        <RosterCard key={r.student_id} r={r} day={day} isToday={isToday} onToggleDay={(dir) => toggleStudentDay(r, dir)} onRemove={() => remove(r)} />
      ))}
      <WeekSummary week={week} today={realToday} />
      {history.length > 0 && (
        <>
          <Text style={ui.h2} accessibilityRole="header">Histórico de viagens</Text>
          {history.map((h) => (
            <Chip key={h.id} label={`${formatDay(h.date)} · ${directionLabel[h.direction]}`} accessibilityLabel={`Ver resumo da viagem de ${formatDay(h.date)}, ${directionLabel[h.direction]}`}
              onPress={() => router.push({ pathname: '/driver/trip-summary/[id]', params: { id: h.id } })} />
          ))}
        </>
      )}
    </Screen>
  );
}
