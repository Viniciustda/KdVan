import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { useRealtime } from '../lib/useRealtime';

export function HeaderActions({ href, settings }: { href: '/guardian/notifications' | '/driver/notifications'; settings: '/guardian/settings' | '/driver/settings' }) {
  const { session } = useAuth();
  const router = useRouter();
  const uid = session!.user.id;
  const [unread, setUnread] = useState(0);

  const load = useCallback(async () => {
    const { count } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null);
    setUnread(count ?? 0);
  }, []);
  useEffect(() => { load(); }, [load]);
  useRealtime(`unread-${uid}`, [{ table: 'notifications', filter: `user_id=eq.${uid}` }], () => load());

  return (
    <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
      <Pressable accessibilityRole="button" accessibilityLabel={unread > 0 ? `Avisos, ${unread} não lidos` : "Avisos"} onPress={() => router.push(href)}>
        <Text style={{ fontSize: 18 }}>🔔{unread > 0 ? ` ${unread}` : ''}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Configurações" onPress={() => router.push(settings)}><Text style={{ fontSize: 18 }}>⚙️</Text></Pressable>
    </View>
  );
}
