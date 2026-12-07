import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { AppState } from 'react-native';
import { supabase, isCloudSyncEnabled } from '../services/supabase';
import { secureVaultStorage } from '../services/secureVaultStorage';
import { AUTH_STORAGE_KEY, initializeUserVaultKey, clearUserVaultKey, flushSyncQueue } from '../services/trackingSync';

export { AUTH_STORAGE_KEY };

const DEMO_USER = {
  id: 'demo-user-yourway-001', email: 'demo@yourway.app', fullName: 'Alex Martin (Démo M2)', isDemo: true, createdAt: '2026-09-01T08:00:00.000Z',
};

function mapSupabaseUser(sbUser, fallbackEmail = '', fallbackName = '') {
  const email = sbUser?.email || fallbackEmail;
  return { id: sbUser.id, email, fullName: sbUser.user_metadata?.full_name || fallbackName || (email ? email.split('@')[0] : 'Utilisateur YourWay'), isDemo: false };
}

function formatAuthError(rawMessage) {
  const msg = String(rawMessage || '').trim();
  if (/invalid login credentials/i.test(msg)) return 'Adresse e-mail ou mot de passe incorrect.';
  if (/email not confirmed/i.test(msg)) return 'Veuillez confirmer votre adresse e-mail avant de vous connecter.';
  if (/user already registered/i.test(msg)) return 'Un compte existe déjà avec cette adresse e-mail.';
  if (/network request failed|fetch/i.test(msg)) return 'Connexion impossible : vérifiez votre accès Internet.';
  return msg || 'Erreur de connexion.';
}

const AuthContext = createContext({
  user: null, isAuthenticated: false, isDemo: false, isAuthLoading: false,
  signIn: async () => ({ error: null }), signUp: async () => ({ error: null }),
  signInWithDemo: async () => {}, signOut: async () => {}, deleteAccount: async () => ({ error: null }),
});

export function AuthProvider({ children, initialUser = null }) {
  const [user, setUser] = useState(initialUser);
  const [isAuthLoading, setIsAuthLoading] = useState(false);

  useEffect(() => {
    let isMounted = true;
    if (initialUser) return undefined;

    secureVaultStorage.getItem(AUTH_STORAGE_KEY)
      .then((saved) => { if (isMounted && saved) setUser(JSON.parse(saved)); })
      .catch(() => {});

    if (!isCloudSyncEnabled || !supabase) return () => { isMounted = false; };

    supabase.auth.getSession()
      .then(({ data }) => {
        if (!isMounted || !data?.session?.user) return;
        const syncedUser = mapSupabaseUser(data.session.user);
        setUser(syncedUser);
        secureVaultStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(syncedUser)).catch(() => {});
      })
      .catch(() => {});

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!isMounted) return;
      if (event === 'SIGNED_OUT') setUser((prev) => (prev?.isDemo ? prev : null));
      else if ((event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') && session?.user) {
        const syncedUser = mapSupabaseUser(session.user);
        setUser(syncedUser);
        secureVaultStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(syncedUser)).catch(() => {});
      }
    });

    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') supabase.auth.startAutoRefresh?.();
      else supabase.auth.stopAutoRefresh?.();
    });

    return () => {
      isMounted = false;
      authListener?.subscription?.unsubscribe?.();
      appStateSub?.remove?.();
    };
  }, [initialUser]);

  const signIn = async (email, password) => {
    const trimmedEmail = (email || '').trim().toLowerCase();
    if (!trimmedEmail || !password) return { error: 'Veuillez renseigner votre email et votre mot de passe.' };

    setIsAuthLoading(true);
    try {
      if (isCloudSyncEnabled && supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({ email: trimmedEmail, password });
        if (error) { setIsAuthLoading(false); return { error: formatAuthError(error.message) }; }
        await initializeUserVaultKey(password, trimmedEmail);
        const loggedUser = mapSupabaseUser(data.user, trimmedEmail);
        await secureVaultStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(loggedUser));
        setUser(loggedUser);
        flushSyncQueue(loggedUser.id).catch(() => {});
        setIsAuthLoading(false);
        return { error: null, user: loggedUser };
      }
      await initializeUserVaultKey(password, trimmedEmail);
      const localUser = { id: `user-${trimmedEmail}`, email: trimmedEmail, fullName: trimmedEmail.split('@')[0], isDemo: trimmedEmail === 'demo@yourway.app' };
      await secureVaultStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(localUser));
      setUser(localUser);
      setIsAuthLoading(false);
      return { error: null, user: localUser };
    } catch (err) {
      setIsAuthLoading(false);
      return { error: formatAuthError(err?.message) };
    }
  };

  const signUp = async (email, password, fullName) => {
    const trimmedEmail = (email || '').trim().toLowerCase();
    if (!trimmedEmail || !password || password.length < 6) return { error: 'Email valide et mot de passe de 6 caractères minimum requis.' };

    setIsAuthLoading(true);
    try {
      if (isCloudSyncEnabled && supabase) {
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail, password, options: { data: { full_name: fullName || trimmedEmail.split('@')[0] } },
        });
        if (error) { setIsAuthLoading(false); return { error: formatAuthError(error.message) }; }
        if (!data.session) { setIsAuthLoading(false); return { error: null, user: null, needsEmailConfirm: true }; }
        await initializeUserVaultKey(password, trimmedEmail);
        const createdUser = mapSupabaseUser(data.user, trimmedEmail, fullName);
        await secureVaultStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(createdUser));
        setUser(createdUser);
        flushSyncQueue(createdUser.id).catch(() => {});
        setIsAuthLoading(false);
        return { error: null, user: createdUser, needsEmailConfirm: false };
      }
      await initializeUserVaultKey(password, trimmedEmail);
      const newUser = { id: `user-${trimmedEmail}`, email: trimmedEmail, fullName: fullName || trimmedEmail.split('@')[0], isDemo: false };
      await secureVaultStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(newUser));
      setUser(newUser);
      setIsAuthLoading(false);
      return { error: null, user: newUser };
    } catch (err) {
      setIsAuthLoading(false);
      return { error: formatAuthError(err?.message || 'Erreur lors de la création du compte.') };
    }
  };

  const signInWithDemo = async () => {
    setUser(DEMO_USER);
    await secureVaultStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(DEMO_USER)).catch(() => {});
  };

  const signOut = async () => {
    try {
      if (isCloudSyncEnabled && supabase) await supabase.auth.signOut();
      await clearUserVaultKey();
      await secureVaultStorage.removeItem(AUTH_STORAGE_KEY);
    } catch (_err) {}
    setUser(null);
  };

  const deleteAccount = async () => {
    try {
      if (isCloudSyncEnabled && supabase && user && !user.isDemo) {
        const { error } = await supabase.rpc('delete_user_account');
        if (error) return { error: error.message };
      }
      await clearUserVaultKey();
      await secureVaultStorage.removeItem(AUTH_STORAGE_KEY);
      setUser(null);
      return { error: null };
    } catch (err) {
      return { error: err?.message || 'Erreur lors de la suppression du compte.' };
    }
  };

  const value = useMemo(
    () => ({ user, isAuthenticated: Boolean(user), isDemo: Boolean(user?.isDemo), isAuthLoading, signIn, signUp, signInWithDemo, signOut, deleteAccount }),
    [user, isAuthLoading]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() { return useContext(AuthContext); }
