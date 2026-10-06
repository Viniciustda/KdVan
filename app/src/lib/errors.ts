import { isOnline } from './network';

/** Mensagem em português para mostrar ao usuário a partir de qualquer erro. */
export function friendlyError(e: unknown): string {
  const raw = e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : String(e ?? '');
  if (!isOnline() || /network request failed|failed to fetch|load failed|networkerror|fetch failed/i.test(raw)) {
    return 'Sem conexão com a internet. Verifique sua rede e tente de novo.';
  }
  if (/jwt expired|invalid refresh token|not authenticated|não autenticado/i.test(raw)) return 'Sua sessão expirou. Entre novamente.';
  if (/permission denied|row-level security|sem acesso/i.test(raw)) return 'Você não tem permissão para isso.';
  return raw || 'Algo deu errado. Tente de novo.';
}

/** Lança se a resposta do Supabase trouxe erro; devolve os dados (lista vazia no lugar de null). */
export function must<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export function mustList<T>(res: { data: T[] | null; error: { message: string } | null }): T[] {
  if (res.error) throw new Error(res.error.message);
  return res.data ?? [];
}
