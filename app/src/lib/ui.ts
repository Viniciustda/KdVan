import { Alert, Platform, StyleSheet } from 'react-native';

export const ui = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', padding: 24, gap: 12, backgroundColor: '#fff' },
  title: { fontSize: 26, fontWeight: '700', marginBottom: 12 },
  input: { borderWidth: 1, borderColor: '#d0d5dd', borderRadius: 12, padding: 14, fontSize: 16, backgroundColor: '#fff' },
  button: { backgroundColor: '#f5a623', paddingVertical: 15, paddingHorizontal: 16, borderRadius: 12, alignItems: 'center', minHeight: 50, justifyContent: 'center' },
  buttonText: { color: '#000', fontWeight: '700', fontSize: 16 },
  disabled: { opacity: 0.5 },
  link: { textAlign: 'center', color: '#1d4ed8', marginTop: 8 },
  row: { flexDirection: 'row', gap: 8 },
  chip: { flex: 1, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#d0d5dd', alignItems: 'center' },
  chipActive: { backgroundColor: '#f5a623', borderColor: '#f5a623' },
  chipSmall: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: '#d0d5dd', alignItems: 'center', backgroundColor: '#fff' },
  chipText: { color: '#344054' },
  chipTextActive: { color: '#000', fontWeight: '700' },
  buttonSecondary: { borderWidth: 1, borderColor: '#d0d5dd', paddingVertical: 12, paddingHorizontal: 14, borderRadius: 12, alignItems: 'center', backgroundColor: '#fff', minHeight: 46, justifyContent: 'center' },
  buttonSecondaryText: { color: '#344054', fontWeight: '600' },
  buttonDanger: { backgroundColor: '#dc2626', paddingVertical: 15, paddingHorizontal: 16, borderRadius: 12, alignItems: 'center', minHeight: 50, justifyContent: 'center' },
  buttonDangerText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  card: {
    borderWidth: 1, borderColor: '#eceef2', borderRadius: 16, padding: 16, gap: 8, backgroundColor: '#fff',
    shadowColor: '#101828', shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 1,
  },
  error: { color: '#dc2626' },
  success: { color: '#16a34a' },
  h2: { fontSize: 18, fontWeight: '700', marginTop: 8, color: '#111827' },
  muted: { color: '#667085' },
  scroll: { padding: 16, gap: 12, paddingBottom: 40 },
});

export function notify(title: string, message?: string) {
  if (Platform.OS === 'web') window.alert(message ? `${title}\n${message}` : title);
  else Alert.alert(title, message);
}

export const colors = { primary: '#f5a623', ok: '#16a34a', danger: '#dc2626', muted: '#667085', blue: '#2563eb', bg: '#f4f5f7' };

/** Confirmação que funciona na web e no celular. */
export function confirmAction(title: string, message: string, onYes: () => void) {
  if (Platform.OS === 'web') { if (window.confirm(`${title}\n${message}`)) onYes(); }
  else Alert.alert(title, message, [{ text: 'Cancelar', style: 'cancel' }, { text: 'Confirmar', style: 'destructive', onPress: onYes }]);
}
