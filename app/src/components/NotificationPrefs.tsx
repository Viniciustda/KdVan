import { useCallback, useState } from 'react';
import { Switch, View } from 'react-native';
import { useAuth } from '../lib/auth';
import { friendlyError } from '../lib/errors';
import { supabase } from '../lib/supabase';
import { useTheme, useUi } from '../lib/theme';
import { useLoader } from '../lib/useLoader';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { Field } from './ui/Field';
import { ScreenState } from './ui/ScreenState';
import { Section } from './ui/Section';
import { Text } from './ui/Text';
import { useToast } from './ui/Toast';

type Prefs = { mute_trip_start: boolean; mute_near: boolean; mute_status: boolean; mute_presence: boolean; quiet_from: string | null; quiet_to: string | null };
const DEFAULTS: Prefs = { mute_trip_start: false, mute_near: false, mute_status: false, mute_presence: false, quiet_from: null, quiet_to: null };
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

const OPTIONS = {
  guardian: [
    { key: 'mute_trip_start', label: 'Viagem iniciada', hint: 'Quando a van começa a rota do seu filho.' },
    { key: 'mute_near', label: 'Van chegando', hint: 'Quando a van está perto de casa.' },
    { key: 'mute_status', label: 'Embarque e chegada', hint: 'Quando seu filho é buscado e quando chega.' },
  ],
  driver: [{ key: 'mute_presence', label: 'Avisos de presença', hint: 'Quando um responsável avisa que o aluno vai ou não vai.' }],
} as const;

/** Preferências de aviso: tipos que o usuário quer receber e horário de silêncio. Avisos importantes sempre chegam. */
export function NotificationPrefs() {
  const { session, profile } = useAuth();
  const ui = useUi();
  const { colors } = useTheme();
  const toast = useToast();
  const uid = session!.user.id;
  const [from, setFrom] = useState<string | null>(null);
  const [to, setTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const fetchPrefs = useCallback(async (): Promise<Prefs> => {
    const { data, error } = await supabase.from('notification_prefs').select('*').eq('user_id', uid).maybeSingle();
    if (error) throw new Error(error.message);
    return { ...DEFAULTS, ...(data ?? {}), quiet_from: data?.quiet_from?.slice(0, 5) ?? null, quiet_to: data?.quiet_to?.slice(0, 5) ?? null };
  }, [uid]);
  const { data: prefs, loading, error, reload, setData } = useLoader(fetchPrefs, { focus: false });

  async function save(patch: Partial<Prefs>) {
    const next = { ...(prefs ?? DEFAULTS), ...patch };
    setData(() => next);
    const { error: err } = await supabase.from('notification_prefs').upsert({ user_id: uid, ...next, updated_at: new Date().toISOString() });
    if (err) { toast.show(friendlyError(err), 'error'); reload(); return false; }
    return true;
  }

  async function saveQuiet(clear: boolean) {
    const f = clear ? null : (from ?? prefs?.quiet_from ?? '');
    const t = clear ? null : (to ?? prefs?.quiet_to ?? '');
    if (!clear && (!TIME.test(f ?? '') || !TIME.test(t ?? ''))) return toast.show('Use o formato HH:MM, ex.: 22:00 e 06:00.', 'error');
    setBusy(true);
    const ok = await save({ quiet_from: f, quiet_to: t });
    setBusy(false);
    if (ok) { setFrom(null); setTo(null); toast.show(clear ? 'Horário de silêncio removido.' : 'Horário de silêncio salvo.'); }
  }

  if (loading) return <ScreenState kind="loading" count={1} />;
  if (error || !prefs) return <ScreenState kind="error" message={error ?? undefined} onRetry={reload} />;
  const options = OPTIONS[profile?.role === 'driver' ? 'driver' : 'guardian'];
  const hasQuiet = !!prefs.quiet_from && !!prefs.quiet_to;

  return (
    <>
      <Section title="Notificações" />
      <Card>
        {options.map((o, i) => {
          const muted = prefs[o.key as keyof Prefs] as boolean;
          return (
            <View key={o.key} style={[ui.row, { alignItems: 'center', borderTopWidth: i ? 1 : 0, borderTopColor: colors.border, paddingTop: i ? 10 : 0 }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '600' }}>{o.label}</Text>
                <Text style={{ color: colors.textMuted, fontSize: 13 }}>{o.hint}</Text>
              </View>
              <Switch
                accessibilityLabel={`Receber aviso: ${o.label}`}
                value={!muted}
                onValueChange={(on) => { void save({ [o.key]: !on } as Partial<Prefs>); }}
                trackColor={{ true: colors.primary, false: colors.borderStrong }}
              />
            </View>
          );
        })}
        <Text style={{ color: colors.textMuted, fontSize: 13 }}>
          Avisos importantes (viagem encerrada sem confirmação, dia sem transporte) sempre chegam.
        </Text>
      </Card>
      <Card>
        <Text style={{ fontWeight: '600' }}>🌙 Não incomodar</Text>
        <Text style={{ color: colors.textMuted, fontSize: 13 }}>
          Neste horário os avisos comuns ficam só na lista do app, sem som nem vibração. Horário de Brasília.
        </Text>
        <View style={ui.row}>
          <View style={{ flex: 1 }}><Field label="Das" placeholder="22:00" keyboardType="numbers-and-punctuation" maxLength={5} value={from ?? prefs.quiet_from ?? ''} onChangeText={setFrom} /></View>
          <View style={{ flex: 1 }}><Field label="Até" placeholder="06:00" keyboardType="numbers-and-punctuation" maxLength={5} value={to ?? prefs.quiet_to ?? ''} onChangeText={setTo} /></View>
        </View>
        <Button title="Salvar horário" variant="secondary" loading={busy} onPress={() => saveQuiet(false)} />
        {hasQuiet && <Button title="Remover horário de silêncio" variant="ghost" small onPress={() => saveQuiet(true)} />}
      </Card>
    </>
  );
}
