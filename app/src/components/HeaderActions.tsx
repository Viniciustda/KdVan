import { useCallback } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../lib/auth';

import { supabase } from '../lib/supabase';
import { useLoader } from '../lib/useLoader';
import { Text } from './ui/Text';

export function HeaderActions({ href, settings }: { href: '/guardian/notifications' | '/driver/notifications'; settings: '/guardian/settings' | '/driver/settings' }) {
  const { session } = useAuth();
  const router = useRouter();
  const uid = session!.user.id;

  const fetchUnread = useCallback(async () => {
    const res = await supabase.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null);
    if (res.error) throw new Error(res.error.message);
    return res.count ?? 0;
  }, []);
  const { data: unread = 0 } = useLoader(fetchUnread, { realtime: { name: `unread-${uid}`, specs: [{ table: 'notifications', filter: `user_id=eq.${uid}` }] } });

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={unread > 0 ? `Avisos, ${unread} não lidos` : 'Avisos'}
        hitSlop={8}
        onPress={() => router.push(href)}
        style={({ pressed }) => ({ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}
      >
        <Text style={{ fontSize: 20 }}>🔔{unread > 0 ? ` ${unread}` : ''}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Configurações"
        hitSlop={8}
        onPress={() => router.push(settings)}
        style={({ pressed }) => ({ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}
      >
        <Text style={{ fontSize: 20 }}>⚙️</Text>
      </Pressable>
    </View>
  );
}
