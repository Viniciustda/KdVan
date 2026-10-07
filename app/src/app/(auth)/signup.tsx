import { useRef, useState } from 'react';
import { Pressable, View, type TextInput as RNTextInput } from 'react-native';
import { Link } from 'expo-router';
import { useAuth, type Role } from '../../lib/auth';
import { CONSENT_VERSION } from '../../lib/legal';
import { radius, useTheme, useUi } from '../../lib/theme';
import { Button } from '../../components/ui/Button';
import { Field } from '../../components/ui/Field';
import { Icon, type IconName } from '../../components/ui/Icon';
import { Screen } from '../../components/ui/Screen';
import { Text } from '../../components/ui/Text';

type Errors = Partial<Record<'name' | 'email' | 'password' | 'consent' | 'form', string>>;

/** Cartão grande de escolha do perfil (pai/mãe ou motorista). */
function RoleCard({ icon, title, hint, selected, onPress }: { icon: IconName; title: string; hint: string; selected: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ selected }} onPress={onPress}
      style={({ pressed }) => ({
        flex: 1, padding: 14, gap: 6, borderRadius: radius.lg, borderWidth: 2, opacity: pressed ? 0.8 : 1,
        borderColor: selected ? colors.primary : colors.border, backgroundColor: selected ? colors.primarySoft : colors.surface,
      })}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Icon name={icon} size={28} color={selected ? colors.primaryText : colors.textMuted} />
        <Icon name={selected ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={selected ? colors.primaryText : colors.borderStrong} />
      </View>
      <Text style={{ fontWeight: '700', fontSize: 16 }}>{title}</Text>
      <Text style={{ color: colors.textMuted, fontSize: 13 }}>{hint}</Text>
    </Pressable>
  );
}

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
    <Screen center contentStyle={{ maxWidth: 480, width: '100%', alignSelf: 'center' }}>
      <Text style={ui.title} accessibilityRole="header">Criar conta</Text>
      <Text style={ui.muted}>Leva menos de um minuto. Quem é você?</Text>
      <View style={ui.row}>
        <RoleCard icon="people-outline" title="Sou pai/mãe" hint="Acompanho meu filho" selected={role === 'guardian'} onPress={() => setRole('guardian')} />
        <RoleCard icon="bus-outline" title="Sou motorista" hint="Levo os alunos" selected={role === 'driver'} onPress={() => setRole('driver')} />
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
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: accepted }} style={[ui.row, { alignItems: 'center', minHeight: 44, gap: 10 }]}
        onPress={() => setAccepted((v) => !v)}>
        <Icon name={accepted ? 'checkbox' : 'square-outline'} size={26} color={accepted ? colors.primary : colors.textMuted} />
        <Text style={{ flex: 1 }}>Li e aceito os Termos de Uso e a Política de Privacidade.</Text>
      </Pressable>
      {/* links fora da caixa de seleção: tocar para marcar nunca abre outra tela por engano */}
      <View style={[ui.row, { paddingLeft: 36, gap: 16 }]}>
        <Link href="/terms" style={{ color: colors.link, fontWeight: '600' }}>Ler os termos</Link>
        <Link href="/privacy" style={{ color: colors.link, fontWeight: '600' }}>Ler a política</Link>
      </View>
      {errors.consent && <Text accessibilityLiveRegion="polite" style={ui.error}>{errors.consent}</Text>}
      {errors.form && <Text accessibilityLiveRegion="polite" style={ui.error}>{errors.form}</Text>}
      <Button title="Cadastrar" loading={busy} onPress={submit} />
      <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 4 }}>
        <Text style={{ color: colors.textMuted }}>Já tem conta?</Text>
        <Link href="/login" style={[ui.link, { marginTop: 0 }]}>Entrar</Link>
      </View>
    </Screen>
  );
}
