import { useEffect } from 'react';
import { ActivityIndicator, Platform, Pressable, Text, View } from 'react-native';
import { Slot, useRouter, useSegments, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as Linking from 'expo-linking';
import * as Notifications from 'expo-notifications';
import { AuthProvider, useAuth } from '../lib/auth';
import { registerPush } from '../lib/push';
import { consumeRecoveryUrl } from '../lib/recovery';
import { reportError } from '../lib/report';
import { OfflineBanner } from '../components/OfflineBanner';
import '../lib/tracking';

/** Rotas acessíveis com ou sem login (textos legais e troca de senha pelo link do e-mail). */
const OPEN_ROUTES = ['terms', 'privacy', 'reset-password'];

function Gate() {
  const { session, profile, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const group = segments[0] as string | undefined;
  const open = !!group && OPEN_ROUTES.includes(group);
  const incomingUrl = Linking.useURL();

  // toque numa notificação push: abre o filho (responsável) ou a lista de avisos (motorista)
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = Notifications.addNotificationResponseReceivedListener((resp) => {
      const sid = resp.notification.request.content.data?.student_id as string | undefined;
      if (profile?.role === 'guardian' && sid) router.push({ pathname: '/guardian/child/[id]', params: { id: sid } });
      else if (profile?.role === 'driver') router.push('/driver/notifications');
    });
    return () => sub.remove();
  }, [profile?.role, router]);

  // link de recuperação de senha (web: endereço da página; celular: link profundo)
  useEffect(() => {
    const raw = Platform.OS === 'web' ? window.location.href : incomingUrl;
    consumeRecoveryUrl(raw).then((ok) => {
      if (ok && Platform.OS === 'web') window.history.replaceState(null, '', '/reset-password');
      if (ok) router.replace('/reset-password');
    });
  }, [incomingUrl, router]);

  useEffect(() => {
    if (session && profile) registerPush(session.user.id);
  }, [session, profile]);

  useEffect(() => {
    if (loading) return;
    if (!session) {
      if (group !== '(auth)' && !open) router.replace('/login');
    } else if (profile && group !== profile.role && !open) {
      router.replace(profile.role === 'driver' ? '/driver' : '/guardian');
    }
  }, [session, profile, loading, group, open, router]);

  if (loading) {
    return <View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator size="large" /></View>;
  }
  return <Slot />;
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="auto" />
      <OfflineBanner />
      <Gate />
    </AuthProvider>
  );
}

/** Falha inesperada em qualquer tela: mensagem clara e botão para tentar de novo (em vez de tela branca). */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => { reportError(error, 'ErrorBoundary'); }, [error]);
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 12, backgroundColor: '#fff' }}>
      <Text style={{ fontSize: 22, fontWeight: '700' }}>Algo deu errado</Text>
      <Text style={{ color: '#667085' }}>
        Não foi possível mostrar esta tela. Seus dados estão seguros. Tente novamente; se continuar, feche e abra o app.
      </Text>
      {__DEV__ && <Text style={{ color: '#dc2626' }}>{error.message}</Text>}
      <Pressable accessibilityRole="button" onPress={retry} style={{ backgroundColor: '#f5a623', padding: 16, borderRadius: 10, alignItems: 'center' }}>
        <Text style={{ fontWeight: '700', fontSize: 16 }}>Tentar novamente</Text>
      </Pressable>
    </View>
  );
}
