import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { friendlyError } from '../lib/errors';
import { geocode, type GeoResult } from '../lib/geocode';
import { useTheme } from '../lib/theme';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { Field } from './ui/Field';
import { Text } from './ui/Text';

/** Busca de endereço (geocodificação) com lista de resultados e confirmação visível do escolhido. */
export function AddressPicker({ label, placeholder, value, onChange }: {
  label?: string;
  placeholder: string;
  value: GeoResult | null;
  onChange: (r: GeoResult | null) => void;
}) {
  const { colors } = useTheme();
  const [text, setText] = useState('');
  const [results, setResults] = useState<GeoResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function search() {
    if (busy) return;
    if (text.trim().length < 5) { setError('Digite o endereço completo (rua, número, cidade).'); return; }
    setBusy(true); setError(null);
    try {
      const r = await geocode(text.trim());
      setResults(r);
      if (r.length === 0) setError('Endereço não encontrado. Tente incluir a cidade.');
    } catch (e) { setError(friendlyError(e)); }
    setBusy(false);
  }

  return (
    <View style={{ gap: 8 }}>
      <Field
        label={label}
        placeholder={placeholder}
        value={text}
        onChangeText={(t) => { setText(t); if (value) onChange(null); }}
        onSubmitEditing={search}
        returnKeyType="search"
        autoComplete="street-address"
        textContentType="fullStreetAddress"
        error={error}
      />
      <Button title="Buscar endereço" variant="secondary" loading={busy} onPress={search} />
      {value ? (
        <Card tone="quiet"><Text style={{ color: colors.ok, fontWeight: '600' }} accessibilityLiveRegion="polite">✓ {value.label}</Text></Card>
      ) : (
        results.map((r) => (
          <Pressable
            key={`${r.lat},${r.lng}`}
            accessibilityRole="button"
            accessibilityLabel={`Usar o endereço ${r.label}`}
            onPress={() => { onChange(r); setResults([]); }}
            style={({ pressed }) => ({ borderWidth: 1, borderColor: colors.borderStrong, borderRadius: 12, padding: 12, backgroundColor: colors.surface, opacity: pressed ? 0.7 : 1 })}
          >
            <Text>{r.label}</Text>
          </Pressable>
        ))
      )}
    </View>
  );
}
