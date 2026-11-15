-- ============================================================================
-- YOURWAY - SCHÉMA SQL SUPABASE, RLS MULTI-COMPTES & SUPPRESSION RGPD
-- Conformément au skill : .agents/skills/supabase-rls-auth/SKILL.md
-- ============================================================================

-- Extension UUID
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. TABLE : profiles (Horaires par défaut & préférences utilisateur)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  start_hour TEXT NOT NULL DEFAULT '08:00',
  end_hour TEXT NOT NULL DEFAULT '20:00',
  schedule_enabled BOOLEAN NOT NULL DEFAULT true,
  notifications_enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT profiles_user_id_unique UNIQUE (user_id)
);

-- 2. TABLE : exclusion_zones (Zones géographiques circulaires de non-suivi)
CREATE TABLE IF NOT EXISTS public.exclusion_zones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  radius INTEGER NOT NULL CHECK (radius > 0),
  enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. TABLE : daily_trips (Synthèse quotidienne : première/dernière activité & distance)
CREATE TABLE IF NOT EXISTS public.daily_trips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  first_activity TIMESTAMPTZ,
  last_activity TIMESTAMPTZ,
  total_distance DOUBLE PRECISION NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT daily_trips_user_date_unique UNIQUE (user_id, date)
);

-- 4. TABLE : location_points (Points GPS enregistrés hors zones d'exclusion et dans la plage horaire)
CREATE TABLE IF NOT EXISTS public.location_points (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  trip_id UUID NOT NULL REFERENCES public.daily_trips(id) ON DELETE CASCADE,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- ACTIVATION STRICTE DU ROW LEVEL SECURITY (RLS) SUR TOUTES LES TABLES
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exclusion_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.location_points ENABLE ROW LEVEL SECURITY;

-- Politiques d'isolation stricte par utilisateur (auth.uid() = user_id)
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

DROP POLICY IF EXISTS "Users manage own data" ON public.daily_trips;
CREATE POLICY "Users manage own data"
  ON public.daily_trips
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage own data" ON public.location_points;
CREATE POLICY "Users manage own data"
  ON public.location_points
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
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, user_id, full_name, start_hour, end_hour)
  VALUES (
    NEW.id,
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    '08:00',
    '20:00'
  )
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
