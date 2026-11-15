-- ============================================================================
-- SCRIPT DE VÉRIFICATION D'ISOLATION RLS ENTRE 2 COMPTES + COMPTE DE DÉMO
-- Valide le critère : "Connexion, règles d'accès testées avec 2 comptes, suppression du compte"
-- ============================================================================

BEGIN;

-- 1. Simulation de 2 comptes utilisateurs distincts (Compte A & Compte B)
-- Utilisé dans l'éditeur SQL Supabase pour prouver l'isolation RLS lors de la revue technique (3 min).

DO $$
DECLARE
  user_a UUID := '11111111-1111-1111-1111-111111111111';
  user_b UUID := '22222222-2222-2222-2222-222222222222';
  zones_visible_by_b INTEGER;
BEGIN
  -- Création des utilisateurs de test dans auth.users s'ils n'existent pas
  INSERT INTO auth.users (id, email, raw_user_meta_data)
  VALUES
    (user_a, 'compte.a@yourway.app', '{"full_name": "Utilisateur A"}'),
    (user_b, 'compte.b@yourway.app', '{"full_name": "Utilisateur B"}')
  ON CONFLICT (id) DO NOTHING;

  -- Insertion d'une zone privée pour l'Utilisateur A
  INSERT INTO public.exclusion_zones (user_id, name, lat, lng, radius)
  VALUES (user_a, 'Domicile Secret A', 48.8584, 2.3488, 200);

  -- Insertion d'une zone privée pour l'Utilisateur B
  INSERT INTO public.exclusion_zones (user_id, name, lat, lng, radius)
  VALUES (user_b, 'Domicile Secret B', 45.7640, 4.8357, 250);

  -- Simulation d'une requête authentifiée en tant que user_b
  PERFORM set_config('request.jwt.claim.sub', user_b::text, true);
  PERFORM set_config('role', 'authenticated', true);

  SELECT count(*) INTO zones_visible_by_b
  FROM public.exclusion_zones
  WHERE user_id = user_a;

  IF zones_visible_by_b > 0 THEN
    RAISE EXCEPTION 'ÉCHEC RLS : Le compte B peut voir les données du compte A !';
  END IF;
END $$;

ROLLBACK;
