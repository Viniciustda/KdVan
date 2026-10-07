import { Platform, Share } from 'react-native';
import { notify } from './ui';

export function inviteMessage(studentName: string, code: string): string {
  return `Olá! Para acompanhar ${studentName} na van pelo app Transporte Escolar: instale o app, crie sua conta de responsável e, na tela inicial, use o código ${code} em "Tenho um código de convite".`;
}

/** Abre o compartilhamento do sistema (celular) ou copia a mensagem (web). */
export async function shareCode(studentName: string, code: string) {
  const message = inviteMessage(studentName, code);
  if (Platform.OS === 'web') {
    try { await navigator.clipboard.writeText(message); notify('Mensagem copiada', 'Cole no WhatsApp ou SMS do responsável.'); }
    catch { notify('Código do responsável', message); }
    return;
  }
  await Share.share({ message });
}

/** Compartilha um texto: menu do sistema no celular, área de transferência na web. */
export async function shareMessage(message: string): Promise<'shared' | 'copied' | 'failed'> {
  if (Platform.OS === 'web') {
    try { await navigator.clipboard.writeText(message); return 'copied'; } catch { return 'failed'; }
  }
  try { await Share.share({ message }); return 'shared'; } catch { return 'failed'; }
}
