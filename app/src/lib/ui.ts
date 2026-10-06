import { Alert, Platform } from 'react-native';

/** Alerta bloqueante simples (erros graves). Para confirmações de sucesso prefira o Toast. */
export function notify(title: string, message?: string) {
  if (Platform.OS === 'web') window.alert(message ? `${title}\n${message}` : title);
  else Alert.alert(title, message);
}

/** Confirmação que funciona na web e no celular. */
export function confirmAction(title: string, message: string, onYes: () => void) {
  if (Platform.OS === 'web') { if (window.confirm(`${title}\n${message}`)) onYes(); }
  else Alert.alert(title, message, [{ text: 'Cancelar', style: 'cancel' }, { text: 'Confirmar', style: 'destructive', onPress: onYes }]);
}
