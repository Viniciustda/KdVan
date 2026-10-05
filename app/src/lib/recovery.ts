import { supabase } from './supabase';

export type RecoveryParams = { accessToken: string; refreshToken: string } | { code: string } | null;

/** Lê os parâmetros do link de recuperação de senha (fluxo implícito: #access_token…, ou PKCE: ?code=…). */
export function parseRecoveryParams(url: string | null | undefined): RecoveryParams {
  if (!url) return null;
  const hashAt = url.indexOf('#');
  const queryAt = url.indexOf('?');
  const read = (s: string) => new URLSearchParams(s);
  const hash = hashAt >= 0 ? read(url.slice(hashAt + 1)) : null;
  if (hash?.get('type') === 'recovery' && hash.get('access_token') && hash.get('refresh_token')) {
    return { accessToken: hash.get('access_token')!, refreshToken: hash.get('refresh_token')! };
  }
  if (queryAt >= 0) {
    const q = read(url.slice(queryAt + 1, hashAt >= 0 && hashAt > queryAt ? hashAt : undefined));
    if (q.get('code') && url.includes('reset-password')) return { code: q.get('code')! };
  }
  return null;
}

/** Abre a sessão de recuperação a partir do link. Devolve true se o link era de recuperação e foi aceito. */
export async function consumeRecoveryUrl(url: string | null | undefined): Promise<boolean> {
  const p = parseRecoveryParams(url);
  if (!p) return false;
  const { error } = 'code' in p
    ? await supabase.auth.exchangeCodeForSession(p.code)
    : await supabase.auth.setSession({ access_token: p.accessToken, refresh_token: p.refreshToken });
  return !error;
}
