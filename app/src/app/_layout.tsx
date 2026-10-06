import { useEffect } from 'react';
import { ActivityIndicator, Platform, useColorScheme, View } from 'react-native';
import { Stack, useRouter, useSegments, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as Linking from 'expo-linking';
import * as Notifications from 'expo-notifications';
import { AuthProvider, useAuth } from '../lib/auth';
import { registerPush } from '../lib/push';
import { consumeRecoveryUrl } from '../lib/recovery';
import { reportError } from '../lib/report';
import { dark, light, ThemeProvider, useTheme } from '../lib/theme';
import { OfflineBanner } from '../components/OfflineBanner';
import { useStackOptions } from '../components/ThemedStack';
import { Button } from '../components/ui/Button';
import { ScreenState } from '../components/ui/ScreenState';
import { Text } from '../components/ui/Text';
import { ToastProvider } from '../components/ui/Toast';
import '../lib/tracking';

/** Rotas acessíveis com ou sem login (textos legais, troca de senha pelo link do e-mail e convite da van). */
const OPEN_ROUTES = ['terms', 'privacy', 'reset-password', 'join'];

function Gate() {
  const { session, profile, loading, profileError, retryProfile, signOut } = useAuth();
  const { colors } = useTheme();
  const segments = useSegments();
  const router = useRouter();
  const group = segments[0] as string | undefined;
  const open = !!group && OPEN_ROUTES.includes(group);
  const incomingUrl = Linking.useURL();
  const stackOptions = useStackOptions();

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
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: colors.bg }} accessibilityLabel="Carregando">
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }
  // logado, mas sem conseguir carregar o perfil: nunca deixar a pessoa presa numa tela vazia
  if (session && !profile && profileError && !open) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 12, backgroundColor: colors.bg }}>
        <ScreenState kind="error" title="Não foi possível abrir sua conta" message={profileError} onRetry={retryProfile} />
        <Button title="Sair" variant="secondary" onPress={signOut} />
      </View>
    );
  }
  return (
    <Stack screenOptions={{ ...stackOptions, headerShown: false }}>
      <Stack.Screen name="terms" options={{ headerShown: true, title: 'Termos de Uso' }} />
      <Stack.Screen name="privacy" options={{ headerShown: true, title: 'Política de Privacidade' }} />
    </Stack>
  );
}

function ThemedStatusBar() {
  const { isDark } = useTheme();
  return <StatusBar style={isDark ? 'light' : 'dark'} />;
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <ThemedStatusBar />
          <OfflineBanner />
          <Gate />
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

/** Falha inesperada em qualquer tela: mensagem clara e botão para tentar de novo (em vez de tela branca). */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const scheme = useColorScheme();
  const colors = scheme === 'dark' ? dark : light;
  useEffect(() => { reportError(error, 'ErrorBoundary'); }, [error]);
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 12, backgroundColor: colors.bg }}>
      <ThemeProvider>
        <Text style={{ fontSize: 22, fontWeight: '700' }}>Algo deu errado</Text>
        <Text style={{ color: colors.textMuted }}>
          Não foi possível mostrar esta tela. Seus dados estão seguros. Tente novamente; se continuar, feche e abra o app.
        </Text>
        {__DEV__ && <Text style={{ color: colors.danger }}>{error.message}</Text>}
        <Button title="Tentar novamente" onPress={retry} />
      </ThemeProvider>
    </View>
  );
}
