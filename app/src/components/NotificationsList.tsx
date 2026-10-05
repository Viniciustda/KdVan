import { useCallback, useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { useRealtime } from '../lib/useRealtime';
import { formatDay, formatTime, toDateStr } from '../lib/dates';
import { ui } from '../lib/ui';

type N = { id: string; title: string; body: string; read_at: string | null; created_at: string };

export function NotificationsList() {
  const { session } = useAuth();
  const uid = session!.user.id;
  const [items, setItems] = useState<N[]>([]);

  const load = useCallback(async () => {
    const { data } = await supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(50);
    setItems((data ?? []) as N[]);
    await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('user_id', uid).is('read_at', null);
  }, [uid]);

  useEffect(() => { load(); }, [load]);
  useRealtime('notifications-list', [{ table: 'notifications', filter: `user_id=eq.${uid}` }], () => load());

  return (
    <ScrollView contentContainerStyle={ui.scroll}>
      {items.length === 0 && <Text style={ui.muted}>Nenhum aviso ainda.</Text>}
      {items.map((n) => (
        <View key={n.id} style={[ui.card, !n.read_at && { borderColor: '#f5a623', borderWidth: 2 }]}>
          <Text style={{ fontWeight: '700' }}>{n.title}</Text>
          <Text>{n.body}</Text>
          <Text style={ui.muted}>{formatDay(toDateStr(new Date(n.created_at)))} · {formatTime(n.created_at)}</Text>
        </View>
      ))}
    </ScrollView>
  );
}
