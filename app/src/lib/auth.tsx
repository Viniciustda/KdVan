import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { friendlyError } from './errors';
import { supabase } from './supabase';

export type Role = 'guardian' | 'driver';
export type Profile = { id: string; role: Role; full_name: string; phone: string | null };

type AuthState = {
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  /** Falha ao carregar o perfil de quem está logado (rede fora do ar, perfil ausente…). */
  profileError: string | null;
  retryProfile: () => void;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (p: { email: string; password: string; fullName: string; role: Role; phone?: string; consentVersion: string }) => Promise<string | null>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
};

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) console.warn('session read failed', error);
      setSession(data.session);
      if (!data.session) setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      if (!s) { setProfile(null); setProfileError(null); setLoading(false); }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id;
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setProfileError(null);
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle().then(({ data, error }) => {
      if (cancelled) return;
      if (error) setProfileError(friendlyError(error));
      else if (!data) setProfileError('Não encontramos o seu perfil. Saia e entre novamente.');
      setProfile((data as Profile | null) ?? null);
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [userId, attempt]);

  const retryProfile = useCallback(() => { setLoading(true); setAttempt((n) => n + 1); }, []);

  const value: AuthState = {
    session, profile, loading, profileError, retryProfile,
    signIn: async (email, password) => {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      return error ? friendlyError(error) : null;
    },
    signUp: async ({ email, password, fullName, role, phone, consentVersion }) => {
      const { error } = await supabase.auth.signUp({
        email, password,
        options: { data: { full_name: fullName, role, phone, consent_version: consentVersion } },
      });
      return error ? friendlyError(error) : null;
    },
    signOut: async () => { await supabase.auth.signOut(); },
    refreshProfile: async () => {
      if (!userId) return;
      const { data } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
      if (data) setProfile(data as Profile);
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth fora do AuthProvider');
  return v;
}
