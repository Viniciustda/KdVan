import { useCallback } from 'react';
import { Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../lib/auth';
import { mustList } from '../lib/errors';
import { formatDay, formatTime, toDateStr } from '../lib/dates';
import { supabase } from '../lib/supabase';
import { useTheme, useUi } from '../lib/theme';
import { useLoader } from '../lib/useLoader';
import { Screen } from './ui/Screen';
import { ScreenState } from './ui/ScreenState';
import { Text } from './ui/Text';

type N = { id: string; title: string; body: string; read_at: string | null; created_at: string; data: { student_id?: string; alert?: boolean } | null };

export function NotificationsList() {
  const { session, profile } = useAuth();
  const router = useRouter();
  const ui = useUi();
  const { colors } = useTheme();
  const uid = session!.user.id;

  const fetchAll = useCallback(async () => {
    const items = mustList<N>(await supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(50));
    // marca como lidos sem bloquear a tela (falha aqui não é crítica)
    supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('user_id', uid).is('read_at', null).then(() => {});
    return items;
  }, [uid]);
  const { data: items, loading, error, refreshing, refresh, reload } = useLoader(fetchAll, {
    realtime: { name: 'notifications-list', specs: [{ table: 'notifications', filter: `user_id=eq.${uid}` }] },
  });

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      {loading ? <ScreenState kind="loading" count={3} />
        : error ? <ScreenState kind="error" message={error} onRetry={reload} />
        : items && items.length === 0 ? <ScreenState kind="empty" title="Nenhum aviso ainda" message="Os avisos sobre embarques, chegadas e mudanças aparecem aqui." />
        : items?.map((n) => {
          const studentId = n.data?.student_id;
          const open = profile?.role === 'guardian' && studentId
            ? () => router.push({ pathname: '/guardian/child/[id]', params: { id: studentId } })
            : undefined;
          const unread = !n.read_at;
          return (
            <Pressable
              key={n.id}
              accessibilityRole={open ? 'button' : undefined}
              accessibilityLabel={`${n.title}. ${n.body}`}
              disabled={!open}
              onPress={open}
              style={({ pressed }) => [ui.card, unread && { borderColor: colors.primary, borderWidth: 2 }, n.data?.alert && { borderColor: colors.danger, borderWidth: 2 }, pressed && { opacity: 0.8 }]}
            >
              <Text style={{ fontWeight: '700', color: n.data?.alert ? colors.danger : colors.text }}>{n.data?.alert ? '⚠️ ' : ''}{n.title}</Text>
              <Text>{n.body}</Text>
              <Text style={ui.muted}>{formatDay(toDateStr(new Date(n.created_at)))} · {formatTime(n.created_at)}{open ? ' · toque para abrir' : ''}</Text>
            </Pressable>
          );
        })}
    </Screen>
  );
}
