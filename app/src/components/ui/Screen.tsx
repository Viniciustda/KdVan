import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '../../lib/theme';

/** Contêiner de tela: fundo do tema, rolagem, teclado que não cobre os campos e puxar-para-atualizar. */
export function Screen({ children, center, onRefresh, refreshing, contentStyle }: {
  children: ReactNode; center?: boolean; onRefresh?: () => void; refreshing?: boolean; contentStyle?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        contentContainerStyle={[
          { padding: 16, gap: 12, paddingBottom: 40 },
          center && { flexGrow: 1, justifyContent: 'center', padding: 24 },
          contentStyle,
        ]}
        refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.primary} /> : undefined}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
