import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';
import { geocode, type GeoResult } from '../lib/geocode';
import { ui } from '../lib/ui';

export function AddressPicker({ placeholder, value, onChange }: {
  placeholder: string;
  value: GeoResult | null;
  onChange: (r: GeoResult | null) => void;
}) {
  const [text, setText] = useState('');
  const [results, setResults] = useState<GeoResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function search() {
    if (text.trim().length < 5) { setError('Digite o endereço completo (rua, número, cidade)'); return; }
    setBusy(true); setError(null);
    try {
      const r = await geocode(text.trim());
      setResults(r);
      if (r.length === 0) setError('Endereço não encontrado. Tente incluir a cidade.');
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }

  return (
    <View style={{ gap: 8 }}>
      <TextInput
        style={ui.input}
        placeholder={placeholder}
        value={text}
        onChangeText={(t) => { setText(t); if (value) onChange(null); }}
        onSubmitEditing={search}
        returnKeyType="search"
      />
      <Pressable accessibilityRole="button" style={ui.buttonSecondary} onPress={search} disabled={busy}>
        {busy ? <ActivityIndicator /> : <Text style={ui.buttonSecondaryText}>Buscar endereço</Text>}
      </Pressable>
      {error && <Text style={ui.error}>{error}</Text>}
      {value ? (
        <Text style={ui.success}>✓ {value.label}</Text>
      ) : (
        results.map((r) => (
          <Pressable accessibilityRole="button" key={`${r.lat},${r.lng}`} style={ui.card} onPress={() => { onChange(r); setResults([]); }}>
            <Text>{r.label}</Text>
          </Pressable>
        ))
      )}
    </View>
  );
}
