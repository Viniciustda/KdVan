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
  chipText: { color: '#344054' },
  chipTextActive: { color: '#000', fontWeight: '700' },
});

export function notify(title: string, message?: string) {
  if (Platform.OS === 'web') window.alert(message ? `${title}\n${message}` : title);
  else Alert.alert(title, message);
}
