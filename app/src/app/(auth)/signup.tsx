import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Link } from 'expo-router';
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

  async function submit() {
    if (!fullName.trim() || !email.trim() || password.length < 6) {
      notify('Preencha nome, e-mail e uma senha de pelo menos 6 caracteres');
      return;
    }
    setBusy(true);
    const err = await signUp({ email: email.trim(), password, fullName: fullName.trim(), role, phone: phone.trim() || undefined });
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
      <Pressable accessibilityRole="button" style={[ui.button, busy && ui.disabled]} disabled={busy} onPress={submit}>
        <Text style={ui.buttonText}>Cadastrar</Text>
      </Pressable>
      <Link href="/login" style={ui.link}>Já tenho conta</Link>
    </View>
  );
}
