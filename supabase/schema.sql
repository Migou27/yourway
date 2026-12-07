-- ============================================================================
-- YOURWAY - SCHÉMA SQL SUPABASE (MIROIR ZERO-KNOWLEDGE CHIFFRÉ E2EE, RLS & RGPD)
-- ============================================================================
-- Les données sensibles (coordonnées GPS, zones d'exclusion, horaires, trajets
-- favoris de transport) sont chiffrées côté client sur l'iPhone dans
-- `encrypted_payload` (format yw1:...).
-- La colonne `date` (YYYY-MM-DD) dans `daily_trips` reste en clair pour faciliter
-- le tri, l'indexation d'upsert et le debug dev/BDD sans exposer la vie privée.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. TABLE : profiles (Horaires hebdomadaires et préférences chiffrés E2EE)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  encryption_salt TEXT NOT NULL DEFAULT encode(gen_random_bytes(16), 'hex'),
  encrypted_payload TEXT,
  schema_version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT profiles_user_id_unique UNIQUE (user_id)
);

-- 2. TABLE : exclusion_zones (Zones géographiques de non-suivi chiffrées E2EE)
CREATE TABLE IF NOT EXISTS public.exclusion_zones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  encrypted_payload TEXT NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. TABLE : favorite_routes (Transports favoris chiffrés E2EE)
CREATE TABLE IF NOT EXISTS public.favorite_routes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  encrypted_payload TEXT NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. TABLE : daily_trips (Miroir quotidien : date en clair + payload GPS chiffré E2EE)
CREATE TABLE IF NOT EXISTS public.daily_trips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  encrypted_payload TEXT NOT NULL,
  schema_version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT daily_trips_user_date_unique UNIQUE (user_id, date)
);

-- ============================================================================
-- ACTIVATION STRICTE DU ROW LEVEL SECURITY (RLS) SUR TOUTES LES TABLES
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exclusion_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorite_routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_trips ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own data" ON public.profiles;
CREATE POLICY "Users manage own data"
  ON public.profiles
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage own data" ON public.exclusion_zones;
CREATE POLICY "Users manage own data"
  ON public.exclusion_zones
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage own data" ON public.favorite_routes;
CREATE POLICY "Users manage own data"
  ON public.favorite_routes
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage own data" ON public.daily_trips;
CREATE POLICY "Users manage own data"
  ON public.daily_trips
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ============================================================================
-- TRIGGER : Création automatique du profil lors de l'inscription
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  INSERT INTO public.profiles (id, user_id)
  VALUES (NEW.id, NEW.id)
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- FONCTION RPC OBLIGATOIRE : Suppression définitive du compte (RGPD)
-- Supprime l'utilisateur dans auth.users et cascade sur toutes ses tables
-- ============================================================================

CREATE OR REPLACE FUNCTION public.delete_user_account()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Utilisateur non authentifié';
  END IF;

  DELETE FROM auth.users WHERE id = auth.uid();
END;
$$;

REVOKE ALL ON FUNCTION public.delete_user_account() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_user_account() TO authenticated;
