import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase, isSupabaseConfigured } from '../services/supabase';

const AUTH_STORAGE_KEY = '@yourway_auth_user';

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
    async function restoreSession() {
      if (initialUser) {
        return;
      }
      try {
        const saved = await AsyncStorage.getItem(AUTH_STORAGE_KEY);
        if (isMounted && saved) {
          setUser(JSON.parse(saved));
        }
      } catch (_err) {
        // Ignore storage read failure
      }
    }
    restoreSession();
    return () => {
      isMounted = false;
    };
  }, [initialUser]);

  const signIn = async (email, password) => {
    const trimmedEmail = (email || '').trim().toLowerCase();
    if (!trimmedEmail || !password) {
      return { error: 'Veuillez renseigner votre email et votre mot de passe.' };
    }

    setIsAuthLoading(true);
    try {
      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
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
        await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(loggedUser));
        setIsAuthLoading(false);
        return { error: null };
      }

      // Fallback local multi-comptes si Supabase n'est pas configuré dans .env
      const localUser = {
        id: `user-${trimmedEmail}`,
        email: trimmedEmail,
        fullName: trimmedEmail.split('@')[0],
        isDemo: trimmedEmail === 'demo@yourway.app',
      };
      setUser(localUser);
      await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(localUser));
      setIsAuthLoading(false);
      return { error: null };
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
      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            data: { full_name: fullName || trimmedEmail.split('@')[0] },
          },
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
        await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(createdUser));
        setIsAuthLoading(false);
        return { error: null };
      }

      const newUser = {
        id: `user-${trimmedEmail}`,
        email: trimmedEmail,
        fullName: fullName || trimmedEmail.split('@')[0],
        isDemo: false,
      };
      setUser(newUser);
      await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(newUser));
      setIsAuthLoading(false);
      return { error: null };
    } catch (err) {
      setIsAuthLoading(false);
      return { error: err?.message || 'Erreur lors de la création du compte.' };
    }
  };

  const signInWithDemo = async () => {
    setUser(DEMO_USER);
    try {
      await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(DEMO_USER));
    } catch (_err) {
      // Ignore storage error
    }
  };

  const signOut = async () => {
    try {
      if (isSupabaseConfigured && supabase) {
        await supabase.auth.signOut();
      }
      await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
    } catch (_err) {
      // Ignore
    }
    setUser(null);
  };

  /**
   * Suppression définitive du compte (RGPD / Checklist Master 2).
   * Appelle la fonction RPC PostgreSQL `delete_user_account()` sur Supabase.
   */
  const deleteAccount = async () => {
    try {
      if (isSupabaseConfigured && supabase && user && !user.isDemo) {
        const { error } = await supabase.rpc('delete_user_account');
        if (error) {
          return { error: error.message };
        }
      }
      await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
      setUser(null);
      return { error: null };
    } catch (err) {
      return { error: err?.message || 'Erreur lors de la suppression du compte.' };
    }
  };

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isDemo: Boolean(user?.isDemo),
      isAuthLoading,
      signIn,
      signUp,
      signInWithDemo,
      signOut,
      deleteAccount,
    }),
    [user, isAuthLoading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
