import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Slot, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from '../lib/auth';

function Gate() {
  const { session, profile, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    const group = segments[0];
    if (!session) {
      if (group !== '(auth)') router.replace('/login');
    } else if (profile) {
      const home = profile.role === 'driver' ? '/(driver)' : '/(guardian)';
      const expected = profile.role === 'driver' ? '(driver)' : '(guardian)';
      if (group !== expected) router.replace(home);
    }
  }, [session, profile, loading, segments, router]);

  if (loading) {
    return <View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator size="large" /></View>;
  }
  return <Slot />;
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="auto" />
      <Gate />
    </AuthProvider>
  );
}
