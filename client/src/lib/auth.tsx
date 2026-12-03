/**
 * Authentication. Uses Supabase Auth (email/password + magic link) when VITE_SUPABASE_URL is
 * set; otherwise falls back to the server's DEV_AUTH demo sign-in for local development.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { confirmationPath } from './authDestination';
import { supabase } from './supabase';
import { api, configureApi } from './api';

type Status = 'loading' | 'authed' | 'anon';

type AuthContextValue = {
  status: Status;
  token: string | null;
  mode: 'supabase' | 'dev';
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (displayName: string, email: string, password: string, next: string) => Promise<{ needsConfirmation: boolean }>;
  resendConfirmation: (email: string, next: string) => Promise<void>;
  sendMagicLink: (email: string, next: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  devSignIn: (userId: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);
const DEV_KEY = 'pt.devToken';

function readDevToken() {
  try {
    return localStorage.getItem(DEV_KEY);
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const mode = supabase ? 'supabase' : 'dev';
  const [token, setToken] = useState<string | null>(() => (mode === 'dev' ? readDevToken() : null));
  const [status, setStatus] = useState<Status>(mode === 'dev' ? (readDevToken() ? 'authed' : 'anon') : 'loading');
  const cache = useQueryClient();
  const identity = useRef<string | null>(null);
  const tokenRef = useRef(token);
  tokenRef.current = token;

  const clear = useCallback(() => {
    try {
      localStorage.removeItem(DEV_KEY);
    } catch {
      /* ignore */
    }
    setToken(null);
    setStatus('anon');
  }, []);

  // Configure synchronously (not in an effect): child queries fire before parent effects run.
  configureApi({
    getToken: () => tokenRef.current,
    onUnauthorized: () => {
      if (mode === 'dev') clear();
      else void supabase?.auth.signOut();
    },
  });

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setToken(data.session?.access_token ?? null);
      setStatus(data.session ? 'authed' : 'anon');
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (identity.current !== (session?.user.id ?? null)) {
        cache.clear();
        identity.current = session?.user.id ?? null;
      }
      tokenRef.current = session?.access_token ?? null;
      setToken(session?.access_token ?? null);
      setStatus(session ? 'authed' : 'anon');
    });
    return () => sub.subscription.unsubscribe();
  }, [cache]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      token,
      mode,
      async signIn(email, password) {
        if (!supabase) throw new Error('Email sign-in needs Supabase to be configured');
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      },
      async signUp(displayName, email, password, next) {
        if (!supabase) throw new Error('Sign-up needs Supabase to be configured');
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { display_name: displayName }, emailRedirectTo: window.location.origin + confirmationPath(next) },
        });
        if (error) throw error;
        return { needsConfirmation: !data.session };
      },
      async resendConfirmation(email, next) {
        if (!supabase) throw new Error('Email confirmation requires Supabase.');
        const { error } = await supabase.auth.resend({ type: 'signup', email, options: { emailRedirectTo: window.location.origin + confirmationPath(next) } });
        if (error) throw error;
      },
      async sendMagicLink(email, next) {
        if (!supabase) throw new Error('Magic links need Supabase to be configured');
        const { error } = await supabase.auth.signInWithOtp({
          email,
          options: { emailRedirectTo: window.location.origin + next, shouldCreateUser: false },
        });
        if (error) throw error;
      },
      async sendPasswordReset(email) {
        if (!supabase) throw new Error('Password reset needs Supabase to be configured');
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw error;
      },
      async updatePassword(password) {
        if (!supabase) throw new Error('Password reset needs Supabase to be configured');
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
      },
      async devSignIn(userId) {
        const { accessToken } = await api<{ accessToken: string }>('/dev/login', { body: { userId } });
        try {
          localStorage.setItem(DEV_KEY, accessToken);
        } catch {
          /* private mode: token lives in memory only */
        }
        tokenRef.current = accessToken;
        setToken(accessToken);
        setStatus('authed');
      },
      async signOut() {
        if (supabase) await supabase.auth.signOut();
        clear();
      },
    }),
    [status, token, mode, clear],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
