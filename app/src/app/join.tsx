import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '../lib/auth';
import { friendlyError, mustList } from '../lib/errors';
import { supabase } from '../lib/supabase';
import { useUi } from '../lib/theme';
import type { Student } from '../lib/types';
import { useLoader } from '../lib/useLoader';
import { classifyVanInput, joinVan, PENDING_JOIN_KEY } from '../lib/vanLink';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Screen } from '../components/ui/Screen';
import { ScreenState } from '../components/ui/ScreenState';
import { Text } from '../components/ui/Text';
import { useToast } from '../components/ui/Toast';

/** Link de convite da van (transporteescolar://join?code=…): escolhe o filho e vincula. Sem login, guarda o código para depois. */
export default function Join() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  const { session, profile } = useAuth();
  const router = useRouter();
  const ui = useUi();
  const toast = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);
  const valid = !!code && classifyVanInput(code).kind === 'code';

  useEffect(() => {
    if (!session && valid) AsyncStorage.setItem(PENDING_JOIN_KEY, code!).catch(() => {});
  }, [session, valid, code]);

  const fetchKids = useCallback(async () => mustList<Student>(await supabase.from('students').select('*').order('name')), []);
  const isGuardian = !!session && profile?.role === 'guardian';
  const { data: kids, loading, error, reload } = useLoader(fetchKids, { enabled: isGuardian, realtime: undefined });

  if (!valid) {
    return <Screen center><Card><Text style={ui.h2}>Convite inválido</Text><Text style={ui.muted}>O link está incompleto. Peça ao motorista para enviar de novo.</Text></Card></Screen>;
  }
  if (!session) {
    return (
      <Screen center>
        <Card>
          <Text style={ui.h2} accessibilityRole="header">Convite para a van</Text>
          <Text>Entre ou crie sua conta de responsável. O convite fica guardado e será usado em seguida.</Text>
          <Link href="/login" style={ui.link}>Entrar</Link>
          <Link href="/signup" style={ui.link}>Criar conta</Link>
        </Card>
      </Screen>
    );
  }
  if (profile?.role === 'driver') {
    return <Screen center><Card><Text style={ui.h2}>Convite para responsáveis</Text><Text style={ui.muted}>Este link é para os pais. Compartilhe-o com eles.</Text></Card></Screen>;
  }
  if (loading) return <Screen><ScreenState kind="loading" /></Screen>;
  if (error) return <Screen><ScreenState kind="error" message={error} onRetry={reload} /></Screen>;

  async function link(s: Student) {
    if (busyId) return;
    setBusyId(s.id);
    try {
      const r = await joinVan(s.id, code!);
      if (r.kind === 'invalid') return toast.show(r.message, 'error');
      await AsyncStorage.removeItem(PENDING_JOIN_KEY).catch(() => {});
      toast.show(`${s.name} vinculado(a) à van.`);
      router.replace({ pathname: '/guardian/child/[id]', params: { id: s.id } });
    } catch (e) {
      toast.show(friendlyError(e), 'error');
    } finally { setBusyId(null); }
  }

  return (
    <Screen>
      <Text style={ui.h2} accessibilityRole="header">Qual filho vai para essa van?</Text>
      {(kids ?? []).length === 0 && (
        <Card>
          <Text>Cadastre seu filho primeiro. Depois volte a este convite.</Text>
          <Button title="Cadastrar filho" onPress={() => router.replace('/guardian/add-child')} />
        </Card>
      )}
      {(kids ?? []).map((s) => (
        <Button key={s.id} title={s.name} loading={busyId === s.id} onPress={() => link(s)} />
      ))}
    </Screen>
  );
}
