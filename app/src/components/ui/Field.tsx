import { forwardRef } from 'react';
import { View, type TextInput as RNTextInput, type TextInputProps } from 'react-native';
import { useTheme, useUi } from '../../lib/theme';
import { Text } from './Text';
import { TextInput } from './TextInput';

/** Campo de formulário com rótulo visível, mensagem de erro inline e acessibilidade. */
export const Field = forwardRef<RNTextInput, TextInputProps & { label?: string; error?: string | null; hint?: string }>(
  function Field({ label, error, hint, style, ...rest }, ref) {
    const ui = useUi();
    const { colors } = useTheme();
    return (
      <View style={{ gap: 4 }}>
        {label && <Text style={{ fontWeight: '600', fontSize: 14 }}>{label}</Text>}
        <TextInput
          ref={ref}
          accessibilityLabel={label ?? rest.placeholder}
          accessibilityHint={hint}
          {...rest}
          style={[ui.input, error ? { borderColor: colors.danger } : null, style]}
        />
        {error ? <Text accessibilityLiveRegion="polite" style={{ color: colors.danger, fontSize: 13 }}>{error}</Text>
          : hint ? <Text style={{ color: colors.textMuted, fontSize: 13 }}>{hint}</Text> : null}
      </View>
    );
  },
);
