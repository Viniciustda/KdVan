import { useCallback } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { useTheme } from '../lib/theme';
import { useLoader } from '../lib/useLoader';
import { Icon, type IconName } from './ui/Icon';
import { Text } from './ui/Text';

function HeaderButton({ icon, label, onPress, badge }: { icon: IconName; label: string; onPress: () => void; badge?: number }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} hitSlop={8} onPress={onPress}
      style={({ pressed }) => ({ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}
    >
      <Icon name={icon} size={24} />
      {!!badge && (
        <View style={{
          position: 'absolute', top: 5, right: 3, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4,
          backgroundColor: colors.dangerSolid, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.surface,
        }}>
          <Text style={{ color: '#ffffff', fontSize: 10, fontWeight: '800' }}>{badge > 9 ? '9+' : badge}</Text>
        </View>
      )}
    </Pressable>
  );
}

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
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
      <HeaderButton icon={unread > 0 ? 'notifications' : 'notifications-outline'} label={unread > 0 ? `Avisos, ${unread} não lidos` : 'Avisos'}
        badge={unread} onPress={() => router.push(href)} />
      <HeaderButton icon="settings-outline" label="Configurações" onPress={() => router.push(settings)} />
    </View>
  );
}
