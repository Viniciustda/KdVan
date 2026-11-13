import { forwardRef, useState } from 'react';
import { Pressable, View, type TextInput as RNTextInput, type TextInputProps } from 'react-native';
import { useTheme, useUi } from '../../lib/theme';
import { Icon } from './Icon';
import { Text } from './Text';
import { TextInput } from './TextInput';

/** Campo de formulário com rótulo visível, mensagem de erro inline e acessibilidade. Senhas ganham o botão de mostrar/ocultar. */
export const Field = forwardRef<RNTextInput, TextInputProps & { label?: string; error?: string | null; hint?: string }>(
  function Field({ label, error, hint, style, secureTextEntry, ...rest }, ref) {
    const ui = useUi();
    const { colors } = useTheme();
    const [visible, setVisible] = useState(false);
    return (
      <View style={{ gap: 4 }}>
        {label && <Text style={{ fontWeight: '600', fontSize: 14 }}>{label}</Text>}
        <View style={{ justifyContent: 'center' }}>
          <TextInput
            ref={ref}
            accessibilityLabel={label ?? rest.placeholder}
            accessibilityHint={hint}
            {...rest}
            secureTextEntry={secureTextEntry && !visible}
            style={[ui.input, error ? { borderColor: colors.danger } : null, secureTextEntry ? { paddingRight: 52 } : null, style]}
          />
          {secureTextEntry && (
            <Pressable
              accessibilityRole="button" accessibilityLabel={visible ? 'Ocultar senha' : 'Mostrar senha'} hitSlop={8}
              onPress={() => setVisible((v) => !v)}
              style={({ pressed }) => ({ position: 'absolute', right: 4, minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}
            >
              <Icon name={visible ? 'eye-off-outline' : 'eye-outline'} size={22} color={colors.textMuted} />
            </Pressable>
          )}
        </View>
        {error ? <Text accessibilityLiveRegion="polite" style={{ color: colors.danger, fontSize: 13 }}>{error}</Text>
          : hint ? <Text style={{ color: colors.textMuted, fontSize: 13 }}>{hint}</Text> : null}
      </View>
    );
  },
);
