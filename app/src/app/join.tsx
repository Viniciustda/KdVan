import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '../lib/auth';
import { friendlyError, mustList } from '../lib/errors';
import { supabase } from '../lib/supabase';
import type { Student } from '../lib/types';
import { useLoader } from '../lib/useLoader';
import { classifyVanInput, joinVan, PENDING_JOIN_KEY } from '../lib/vanLink';
import { BrandMark } from '../components/BrandMark';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import { ListRow } from '../components/ui/ListRow';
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
  const toast = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);
  const valid = !!code && classifyVanInput(code).kind === 'code';

  useEffect(() => {
    if (!session && valid) AsyncStorage.setItem(PENDING_JOIN_KEY, code!).catch(() => {});
  }, [session, valid, code]);

  // só o responsável principal pode trocar a van do filho
  const uid = session?.user.id;
  const fetchKids = useCallback(async () => mustList<Student>(await supabase.from('students').select('*').eq('guardian_id', uid ?? '').order('name')), [uid]);
  const isGuardian = !!session && profile?.role === 'guardian';
  const { data: kids, loading, error, reload } = useLoader(fetchKids, { enabled: isGuardian, realtime: undefined });

  if (!valid) {
    return <Screen center><ScreenState kind="error" icon="link-outline" title="Convite inválido" message="O link está incompleto. Peça ao motorista para enviar de novo." /></Screen>;
  }
  if (!session) {
    return (
      <Screen center contentStyle={{ maxWidth: 480, width: '100%', alignSelf: 'center' }}>
        <BrandMark title="Convite para a van" subtitle="Entre ou crie sua conta de responsável. O convite fica guardado e é usado logo em seguida." />
        <Button title="Criar conta" onPress={() => router.push('/signup')} />
        <Button title="Já tenho conta" variant="secondary" onPress={() => router.push('/login')} />
      </Screen>
    );
  }
  if (profile?.role === 'driver') {
    return <Screen center><ScreenState kind="empty" icon="people-outline" title="Convite para responsáveis" message="Este link é para os pais. Compartilhe-o com eles." /></Screen>;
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
      <BrandMark title="Convite para a van" subtitle={(kids ?? []).length ? 'Qual filho vai para essa van? Toque para colocar.' : undefined} />
      {(kids ?? []).length === 0 && (
        <Card>
          <Text>Cadastre seu filho: o código do convite já vai preenchido e ele entra na van ao salvar.</Text>
          <Button title="Cadastrar filho" icon="add" onPress={() => router.replace({ pathname: '/guardian/add-child', params: { code: code! } })} />
        </Card>
      )}
      {(kids ?? []).length > 0 && (
        <Card>
          {(kids ?? []).map((s, i) => (
            <ListRow key={s.id} divider={i > 0} left={<Avatar name={s.name} />} title={s.name}
              subtitle={busyId === s.id ? 'Vinculando…' : s.van_id ? 'Já está numa van: será trocado para esta' : 'Sem van ainda'}
              accessibilityLabel={`Colocar ${s.name} nesta van`} onPress={() => link(s)} />
          ))}
        </Card>
      )}
    </Screen>
  );
}
