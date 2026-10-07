import { useCallback } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../lib/auth';
import { mustList } from '../lib/errors';
import { formatDay, formatTime, toDateStr, today } from '../lib/dates';
import { supabase } from '../lib/supabase';
import { useTheme, useUi, type Tone } from '../lib/theme';
import { useLoader } from '../lib/useLoader';
import type { IconName } from './ui/Icon';
import { Icon } from './ui/Icon';
import { IconCircle } from './ui/IconCircle';
import { Screen } from './ui/Screen';
import { ScreenState } from './ui/ScreenState';
import { Section } from './ui/Section';
import { Text } from './ui/Text';

type N = { id: string; title: string; body: string; read_at: string | null; created_at: string; data: { student_id?: string; alert?: boolean } | null };

/** Ícone e cor pelo assunto do aviso (o banco guarda só título e texto). */
function kindOf(n: N): { icon: IconName; tone: Tone } {
  if (n.data?.alert) return { icon: 'warning', tone: 'danger' };
  const t = `${n.title} ${n.body}`.toLowerCase();
  if (/sem transporte|cancel/.test(t)) return { icon: 'close-circle', tone: 'danger' };
  if (/chegando|perto|iniciou|saiu/.test(t)) return { icon: 'navigate', tone: 'info' };
  if (/chegou|entreg/.test(t)) return { icon: 'checkmark-circle', tone: 'ok' };
  if (/embarc|buscad|a bordo/.test(t)) return { icon: 'bus', tone: 'ok' };
  if (/não vai|ausên|presença|vai hoje/.test(t)) return { icon: 'calendar', tone: 'warn' };
  if (/pedido/.test(t)) return { icon: 'person-add', tone: 'info' };
  return { icon: 'notifications', tone: 'neutral' };
}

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

  const day = today();
  const groupLabel = (iso: string) => {
    const d = toDateStr(new Date(iso));
    return d === day ? 'Hoje' : formatDay(d);
  };

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      {loading ? <ScreenState kind="loading" count={3} />
        : error ? <ScreenState kind="error" message={error} onRetry={reload} />
        : items && items.length === 0 ? <ScreenState kind="empty" icon="notifications-outline" title="Nenhum aviso ainda" message="Os avisos sobre embarques, chegadas e mudanças aparecem aqui." />
        : items?.map((n, i) => {
          const studentId = n.data?.student_id;
          const open = profile?.role === 'guardian' && studentId
            ? () => router.push({ pathname: '/guardian/child/[id]', params: { id: studentId } })
            : undefined;
          const unread = !n.read_at;
          const kind = kindOf(n);
          const label = groupLabel(n.created_at);
          const newGroup = i === 0 || groupLabel(items[i - 1].created_at) !== label;
          return (
            <View key={n.id} style={{ gap: 8 }}>
              {newGroup && <Section title={label} />}
              <Pressable
                accessibilityRole={open ? 'button' : undefined}
                accessibilityLabel={`${n.title}. ${n.body}`}
                disabled={!open}
                onPress={open}
                style={({ pressed }) => [ui.card, { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
                  n.data?.alert && { borderColor: colors.danger, borderWidth: 2 }, pressed && { opacity: 0.8 }]}
              >
                <IconCircle name={kind.icon} tone={kind.tone} size={38} />
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={{ flex: 1, fontWeight: '700', color: n.data?.alert ? colors.danger : colors.text }}>{n.title}</Text>
                    <Text style={[ui.muted, { fontSize: 12 }]}>{formatTime(n.created_at)}</Text>
                    {unread && <View accessibilityLabel="não lido" style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary }} />}
                  </View>
                  <Text style={{ lineHeight: 20 }}>{n.body}</Text>
                </View>
                {open && <Icon name="chevron-forward" size={18} color={colors.textMuted} />}
              </Pressable>
            </View>
          );
        })}
    </Screen>
  );
}
