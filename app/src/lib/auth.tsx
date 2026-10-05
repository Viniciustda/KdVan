import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';

export type Role = 'guardian' | 'driver';
export type Profile = { id: string; role: Role; full_name: string; phone: string | null };

type AuthState = {
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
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

  useEffect(() => {
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) console.warn('profile fetch failed', error);
      setSession(data.session);
      if (!data.session) setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      if (!s) { setProfile(null); setLoading(false); }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id;
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    supabase.from('profiles').select('*').eq('id', userId).single().then(({ data, error }) => {
      if (error) console.warn('profile fetch failed', error);
      if (cancelled) return;
      setProfile(data as Profile | null);
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [userId]);

  const value: AuthState = {
    session, profile, loading,
    signIn: async (email, password) => {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      return error?.message ?? null;
    },
    signUp: async ({ email, password, fullName, role, phone, consentVersion }) => {
      const { error } = await supabase.auth.signUp({
        email, password,
        options: { data: { full_name: fullName, role, phone, consent_version: consentVersion } },
      });
      return error?.message ?? null;
    },
    signOut: async () => { await supabase.auth.signOut(); },
    refreshProfile: async () => {
      if (!userId) return;
      const { data } = await supabase.from('profiles').select('*').eq('id', userId).single();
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
