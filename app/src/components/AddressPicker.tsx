import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { friendlyError } from '../lib/errors';
import { geocode, type GeoResult } from '../lib/geocode';
import { radius, useTheme } from '../lib/theme';
import { Button } from './ui/Button';
import { Field } from './ui/Field';
import { Icon } from './ui/Icon';
import { Text } from './ui/Text';

/**
 * Busca de endereço (geocodificação) com lista de resultados e confirmação visível do escolhido.
 * Quando a busca encontra um único endereço, ele já fica escolhido (sem toque extra).
 */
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
      if (r.length === 1) { onChange(r[0]); setResults([]); }
      else setResults(r);
      if (r.length === 0) setError('Endereço não encontrado. Tente incluir a cidade.');
    } catch (e) { setError(friendlyError(e)); }
    setBusy(false);
  }

  if (value) {
    return (
      <View style={{ gap: 4 }}>
        {label && <Text style={{ fontWeight: '600', fontSize: 14 }}>{label}</Text>}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.okSoft, borderRadius: radius.md, padding: 12 }}>
          <Icon name="checkmark-circle" size={22} color={colors.ok} />
          <Text style={{ flex: 1, color: colors.ok, fontWeight: '600' }} accessibilityLiveRegion="polite">✓ {value.label}</Text>
          <Button small variant="ghost" title="Trocar" accessibilityLabel={`Trocar ${label ?? 'endereço'}`} onPress={() => { onChange(null); setResults([]); }} />
        </View>
      </View>
    );
  }

  return (
    <View style={{ gap: 8 }}>
      <Field
        label={label}
        placeholder={placeholder}
        value={text}
        onChangeText={setText}
        onSubmitEditing={search}
        returnKeyType="search"
        autoComplete="street-address"
        textContentType="fullStreetAddress"
        error={error}
      />
      <Button title="Buscar endereço" icon="search" variant="secondary" loading={busy} onPress={search} />
      {results.map((r) => (
        <Pressable
          key={`${r.lat},${r.lng}`}
          accessibilityRole="button"
          accessibilityLabel={`Usar o endereço ${r.label}`}
          onPress={() => { onChange(r); setResults([]); }}
          style={({ pressed }) => ({ flexDirection: 'row', gap: 10, alignItems: 'center', borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radius.md, padding: 12, backgroundColor: colors.surface, opacity: pressed ? 0.7 : 1 })}
        >
          <Icon name="location-outline" size={20} color={colors.textMuted} />
          <Text style={{ flex: 1 }}>{r.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}
