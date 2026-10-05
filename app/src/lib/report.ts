import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { supabase } from './supabase';

/** Registra uma falha do app (silencioso: nunca pode causar outro erro). Só grava com usuário logado. */
export async function reportError(error: unknown, context?: string): Promise<void> {
  try {
    const { data } = await supabase.auth.getSession();
    const uid = data.session?.user.id;
    if (!uid) return;
    const e = error instanceof Error ? error : new Error(String(error));
    await supabase.from('client_errors').insert({
      user_id: uid,
      message: e.message.slice(0, 1000),
      context: [context, e.stack?.split('\n').slice(0, 6).join('\n')].filter(Boolean).join('\n').slice(0, 2000),
      platform: Platform.OS,
      app_version: Constants.expoConfig?.version ?? null,
    });
  } catch { /* melhor esforço */ }
}
