import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Slot, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from '../lib/auth';
import { registerPush } from '../lib/push';
import { OfflineBanner } from '../components/OfflineBanner';
import '../lib/tracking';

function Gate() {
  const { session, profile, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const group = segments[0] as string | undefined;

  useEffect(() => {
    if (session && profile) registerPush(session.user.id);
  }, [session, profile]);

  useEffect(() => {
    if (loading) return;
    if (!session) {
      if (group !== '(auth)') router.replace('/login');
    } else if (profile && group !== profile.role) {
      router.replace(profile.role === 'driver' ? '/driver' : '/guardian');
    }
  }, [session, profile, loading, group, router]);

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
