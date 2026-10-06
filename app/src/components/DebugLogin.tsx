import { useState } from 'react';
import { View } from 'react-native';
import { useAuth } from '../lib/auth';
import { useUi } from '../lib/theme';
import { Button } from './ui/Button';
import { Text } from './ui/Text';

const PASSWORD = process.env.EXPO_PUBLIC_DEBUG_PASSWORD;
const ACCOUNTS = [
  { label: 'Entrar como motorista', email: process.env.EXPO_PUBLIC_DEBUG_DRIVER_EMAIL ?? 'motorista.teste@example.com' },
  { label: 'Entrar como pai', email: process.env.EXPO_PUBLIC_DEBUG_GUARDIAN_EMAIL ?? 'pai.teste@example.com' },
  { label: 'Entrar como mãe', email: process.env.EXPO_PUBLIC_DEBUG_GUARDIAN2_EMAIL ?? 'mae.teste@example.com' },
];

/** Login rápido para desenvolvimento: só existe em __DEV__ e com EXPO_PUBLIC_DEBUG_PASSWORD no .env (fora do git). */
export function DebugLogin() {
  const { signIn } = useAuth();
  const ui = useUi();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!__DEV__ || !PASSWORD) return null;

  async function go(email: string) {
    if (busy) return;
    setBusy(email); setError(null);
    const err = await signIn(email, PASSWORD!);
    setBusy(null);
    if (err) setError(err);
  }

  return (
    <View style={{ gap: 8, marginTop: 16 }}>
      <Text style={ui.muted}>🛠 Debug (só em desenvolvimento)</Text>
      {ACCOUNTS.map((a) => (
        <Button key={a.email} title={a.label} variant="secondary" loading={busy === a.email} onPress={() => go(a.email)} />
      ))}
      {error && <Text style={ui.error}>{error}</Text>}
    </View>
  );
}
