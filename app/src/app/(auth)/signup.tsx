import { useRef, useState } from 'react';
import { Pressable, View, type TextInput as RNTextInput } from 'react-native';
import { Link } from 'expo-router';
import { useAuth, type Role } from '../../lib/auth';
import { CONSENT_VERSION } from '../../lib/legal';
import { useTheme, useUi } from '../../lib/theme';
import { Button } from '../../components/ui/Button';
import { Chip } from '../../components/ui/Chip';
import { Field } from '../../components/ui/Field';
import { Screen } from '../../components/ui/Screen';
import { Text } from '../../components/ui/Text';

type Errors = Partial<Record<'name' | 'email' | 'password' | 'consent' | 'form', string>>;

export default function Signup() {
  const { signUp } = useAuth();
  const ui = useUi();
  const { colors } = useTheme();
  const phoneRef = useRef<RNTextInput>(null);
  const emailRef = useRef<RNTextInput>(null);
  const passRef = useRef<RNTextInput>(null);
  const [role, setRole] = useState<Role>('guardian');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Errors>({});

  async function submit() {
    if (busy) return;
    const e: Errors = {};
    if (!fullName.trim()) e.name = 'Informe seu nome completo.';
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) e.email = 'Informe um e-mail válido.';
    if (password.length < 8) e.password = 'A senha precisa ter pelo menos 8 caracteres.';
    if (!accepted) e.consent = 'Para criar a conta, aceite os Termos de Uso e a Política de Privacidade.';
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    const err = await signUp({ email: email.trim(), password, fullName: fullName.trim(), role, phone: phone.trim() || undefined, consentVersion: CONSENT_VERSION });
    setBusy(false);
    if (err) setErrors({ form: /already registered|already been registered/i.test(err) ? 'Este e-mail já tem uma conta. Tente entrar.' : err });
  }

  return (
    <Screen center>
      <Text style={ui.title} accessibilityRole="header">Criar conta</Text>
      <View style={ui.row}>
        <Chip flex={1} label="Sou pai/mãe" selected={role === 'guardian'} onPress={() => setRole('guardian')} />
        <Chip flex={1} label="Sou motorista" selected={role === 'driver'} onPress={() => setRole('driver')} />
      </View>
      <Field label="Nome completo" placeholder="Seu nome" autoComplete="name" textContentType="name" returnKeyType="next"
        value={fullName} onChangeText={setFullName} error={errors.name} onSubmitEditing={() => phoneRef.current?.focus()} blurOnSubmit={false} />
      <Field ref={phoneRef} label="Telefone (opcional)" placeholder="(11) 99999-0000" keyboardType="phone-pad" autoComplete="tel"
        textContentType="telephoneNumber" returnKeyType="next" value={phone} onChangeText={setPhone}
        onSubmitEditing={() => emailRef.current?.focus()} blurOnSubmit={false} hint={role === 'driver' ? 'Os responsáveis poderão ligar para você.' : 'O motorista poderá ligar para você.'} />
      <Field ref={emailRef} label="E-mail" placeholder="voce@email.com" autoCapitalize="none" autoCorrect={false} keyboardType="email-address"
        autoComplete="email" textContentType="emailAddress" returnKeyType="next" value={email} onChangeText={setEmail} error={errors.email}
        onSubmitEditing={() => passRef.current?.focus()} blurOnSubmit={false} />
      <Field ref={passRef} label="Senha" placeholder="Mínimo de 8 caracteres" secureTextEntry autoComplete="new-password"
        textContentType="newPassword" returnKeyType="done" value={password} onChangeText={setPassword} error={errors.password} onSubmitEditing={submit} />
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: accepted }} style={[ui.row, { alignItems: 'flex-start', minHeight: 44 }]}
        onPress={() => setAccepted((v) => !v)}>
        <Text style={{ fontSize: 22 }}>{accepted ? '☑' : '☐'}</Text>
        <Text style={{ flex: 1 }}>
          Li e aceito os <Link href="/terms" style={{ color: colors.link }}>Termos de Uso</Link> e a{' '}
          <Link href="/privacy" style={{ color: colors.link }}>Política de Privacidade</Link>.
        </Text>
      </Pressable>
      {errors.consent && <Text accessibilityLiveRegion="polite" style={ui.error}>{errors.consent}</Text>}
      {errors.form && <Text accessibilityLiveRegion="polite" style={ui.error}>{errors.form}</Text>}
      <Button title="Cadastrar" loading={busy} onPress={submit} />
      <Link href="/login" style={ui.link}>Já tenho conta</Link>
    </Screen>
  );
}
