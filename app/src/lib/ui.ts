import { Alert, Platform, StyleSheet } from 'react-native';

export const ui = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', padding: 24, gap: 12, backgroundColor: '#fff' },
  title: { fontSize: 26, fontWeight: '700', marginBottom: 12 },
  input: { borderWidth: 1, borderColor: '#d0d5dd', borderRadius: 10, padding: 14, fontSize: 16 },
  button: { backgroundColor: '#f5a623', padding: 16, borderRadius: 10, alignItems: 'center' },
  buttonText: { color: '#000', fontWeight: '700', fontSize: 16 },
  disabled: { opacity: 0.5 },
  link: { textAlign: 'center', color: '#1d4ed8', marginTop: 8 },
  row: { flexDirection: 'row', gap: 8 },
  chip: { flex: 1, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#d0d5dd', alignItems: 'center' },
  chipActive: { backgroundColor: '#f5a623', borderColor: '#f5a623' },
  chipSmall: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1, borderColor: '#d0d5dd', alignItems: 'center' },
  chipText: { color: '#344054' },
  chipTextActive: { color: '#000', fontWeight: '700' },
  buttonSecondary: { borderWidth: 1, borderColor: '#d0d5dd', padding: 12, borderRadius: 10, alignItems: 'center' },
  buttonSecondaryText: { color: '#344054', fontWeight: '600' },
  buttonDanger: { backgroundColor: '#dc2626', padding: 16, borderRadius: 10, alignItems: 'center' },
  buttonDangerText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  card: { borderWidth: 1, borderColor: '#e4e7ec', borderRadius: 12, padding: 14, gap: 6, backgroundColor: '#fff' },
  error: { color: '#dc2626' },
  success: { color: '#16a34a' },
  h2: { fontSize: 18, fontWeight: '700', marginTop: 8 },
  muted: { color: '#667085' },
  scroll: { padding: 20, gap: 12, backgroundColor: '#fff' },
});

export function notify(title: string, message?: string) {
  if (Platform.OS === 'web') window.alert(message ? `${title}\n${message}` : title);
  else Alert.alert(title, message);
}

export const colors = { primary: '#f5a623', ok: '#16a34a', danger: '#dc2626', muted: '#667085', blue: '#2563eb' };

/** Confirmação que funciona na web e no celular. */
export function confirmAction(title: string, message: string, onYes: () => void) {
  if (Platform.OS === 'web') { if (window.confirm(`${title}\n${message}`)) onYes(); }
  else Alert.alert(title, message, [{ text: 'Cancelar', style: 'cancel' }, { text: 'Confirmar', style: 'destructive', onPress: onYes }]);
}
