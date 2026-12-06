import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { supabase, isCloudSyncEnabled } from '../services/supabase';
import { secureVaultStorage } from '../services/secureVaultStorage';
import { initializeUserVaultKey, clearUserVaultKey, flushSyncQueue } from '../services/trackingSync';

const AUTH_STORAGE_KEY = 'yourway_auth_user_v1';

const DEMO_USER = {
  id: 'demo-user-yourway-001',
  email: 'demo@yourway.app',
  fullName: 'Alex Martin (Démo M2)',
  isDemo: true,
  createdAt: '2026-09-01T08:00:00.000Z',
};

const AuthContext = createContext({
  user: null,
  isAuthenticated: false,
  isDemo: false,
  isAuthLoading: false,
  signIn: async () => ({ error: null }),
  signUp: async () => ({ error: null }),
  signInWithDemo: async () => {},
  signOut: async () => {},
  deleteAccount: async () => ({ error: null }),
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
    return () => { isMounted = false; };
  }, [initialUser]);

  const signIn = async (email, password) => {
    const trimmedEmail = (email || '').trim().toLowerCase();
    if (!trimmedEmail || !password) {
      return { error: 'Veuillez renseigner votre email et votre mot de passe.' };
    }

    setIsAuthLoading(true);
    try {
      await initializeUserVaultKey(password, trimmedEmail);

      if (isCloudSyncEnabled && supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({ email: trimmedEmail, password });
        if (error) {
          setIsAuthLoading(false);
          return { error: error.message };
        }
        const loggedUser = {
          id: data.user.id,
          email: data.user.email,
          fullName: data.user.user_metadata?.full_name || trimmedEmail.split('@')[0],
          isDemo: false,
        };
        setUser(loggedUser);
        await secureVaultStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(loggedUser));
        flushSyncQueue(loggedUser.id).catch(() => {});
        setIsAuthLoading(false);
        return { error: null, user: loggedUser };
      }

      const localUser = {
        id: `user-${trimmedEmail}`,
        email: trimmedEmail,
        fullName: trimmedEmail.split('@')[0],
        isDemo: trimmedEmail === 'demo@yourway.app',
      };
      setUser(localUser);
      await secureVaultStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(localUser));
      setIsAuthLoading(false);
      return { error: null, user: localUser };
    } catch (err) {
      setIsAuthLoading(false);
      return { error: err?.message || 'Erreur de connexion.' };
    }
  };

  const signUp = async (email, password, fullName) => {
    const trimmedEmail = (email || '').trim().toLowerCase();
    if (!trimmedEmail || !password || password.length < 6) {
      return { error: 'Email valide et mot de passe de 6 caractères minimum requis.' };
    }

    setIsAuthLoading(true);
    try {
      await initializeUserVaultKey(password, trimmedEmail);

      if (isCloudSyncEnabled && supabase) {
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: { data: { full_name: fullName || trimmedEmail.split('@')[0] } },
        });
        if (error) {
          setIsAuthLoading(false);
          return { error: error.message };
        }
        const createdUser = {
          id: data.user?.id || `user-${trimmedEmail}`,
          email: trimmedEmail,
          fullName: fullName || trimmedEmail.split('@')[0],
          isDemo: false,
        };
        setUser(createdUser);
        await secureVaultStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(createdUser));
        flushSyncQueue(createdUser.id).catch(() => {});
        setIsAuthLoading(false);
        return { error: null, user: createdUser, needsEmailConfirm: !data.session };
      }

      const newUser = {
        id: `user-${trimmedEmail}`,
        email: trimmedEmail,
        fullName: fullName || trimmedEmail.split('@')[0],
        isDemo: false,
      };
      setUser(newUser);
      await secureVaultStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(newUser));
      setIsAuthLoading(false);
      return { error: null, user: newUser };
    } catch (err) {
      setIsAuthLoading(false);
      return { error: err?.message || 'Erreur lors de la création du compte.' };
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
    () => ({
      user, isAuthenticated: Boolean(user), isDemo: Boolean(user?.isDemo), isAuthLoading,
      signIn, signUp, signInWithDemo, signOut, deleteAccount,
    }),
    [user, isAuthLoading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
