import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Link } from 'expo-router';
import { CONSENT_VERSION } from '../../lib/legal';
import { useAuth, type Role } from '../../lib/auth';
import { notify, ui } from '../../lib/ui';

export default function Signup() {
  const { signUp } = useAuth();
  const [role, setRole] = useState<Role>('guardian');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [accepted, setAccepted] = useState(false);

  async function submit() {
    if (!fullName.trim() || !email.trim() || password.length < 6) {
      notify('Preencha nome, e-mail e uma senha de pelo menos 6 caracteres');
      return;
    }
    if (!accepted) return notify('Para criar a conta, aceite os Termos de Uso e a Política de Privacidade');
    setBusy(true);
    const err = await signUp({ email: email.trim(), password, fullName: fullName.trim(), role, phone: phone.trim() || undefined, consentVersion: CONSENT_VERSION });
    setBusy(false);
    if (err) notify('Não foi possível criar a conta', err);
  }

  return (
    <View style={ui.screen}>
      <Text style={ui.title}>Criar conta</Text>
      <View style={ui.row}>
        {(['guardian', 'driver'] as Role[]).map((r) => (
          <Pressable accessibilityRole="button" key={r} style={[ui.chip, role === r && ui.chipActive]} onPress={() => setRole(r)}>
            <Text style={role === r ? ui.chipTextActive : ui.chipText}>{r === 'guardian' ? 'Sou pai/mãe' : 'Sou motorista'}</Text>
          </Pressable>
        ))}
      </View>
      <TextInput style={ui.input} placeholder="Nome completo" value={fullName} onChangeText={setFullName} />
      <TextInput style={ui.input} placeholder="Telefone" keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
      <TextInput style={ui.input} placeholder="E-mail" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
      <TextInput style={ui.input} placeholder="Senha" secureTextEntry value={password} onChangeText={setPassword} onSubmitEditing={submit} />
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: accepted }} style={ui.row} onPress={() => setAccepted((v) => !v)}>
        <Text style={{ fontSize: 20 }}>{accepted ? '☑' : '☐'}</Text>
        <Text style={{ flex: 1 }}>Li e aceito os <Link href="/terms" style={ui.link}>Termos de Uso</Link> e a <Link href="/privacy" style={ui.link}>Política de Privacidade</Link>.</Text>
      </Pressable>
      <Pressable accessibilityRole="button" style={[ui.button, busy && ui.disabled]} disabled={busy} onPress={submit}>
        <Text style={ui.buttonText}>Cadastrar</Text>
      </Pressable>
      <Link href="/login" style={ui.link}>Já tenho conta</Link>
    </View>
  );
}
