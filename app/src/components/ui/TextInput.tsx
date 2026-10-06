import { forwardRef } from 'react';
import { TextInput as RNTextInput, type TextInputProps } from 'react-native';
import { useTheme } from '../../lib/theme';

/** TextInput com cores do tema (texto, placeholder, cursor e teclado escuro). */
export const TextInput = forwardRef<RNTextInput, TextInputProps>(function TextInput({ style, ...rest }, ref) {
  const { colors, isDark } = useTheme();
  return (
    <RNTextInput
      ref={ref}
      placeholderTextColor={colors.textMuted}
      keyboardAppearance={isDark ? 'dark' : 'light'}
      selectionColor={colors.primary}
      accessibilityLabel={rest.accessibilityLabel ?? rest.placeholder}
      {...rest}
      style={[{ color: colors.text }, style]}
    />
  );
});
