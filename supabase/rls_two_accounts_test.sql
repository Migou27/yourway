-- ============================================================================
-- SCRIPT DE VÉRIFICATION D'ISOLATION RLS ENTRE 2 COMPTES (MIROIR CHIFFRÉ E2EE)
-- ============================================================================

BEGIN;

DO $$
DECLARE
  user_a UUID := '11111111-1111-1111-1111-111111111111';
  user_b UUID := '22222222-2222-2222-2222-222222222222';
  trips_visible_by_b INTEGER;
BEGIN
  INSERT INTO auth.users (id, email, raw_user_meta_data)
  VALUES
    (user_a, 'compte.a@yourway.app', '{"full_name": "Utilisateur A"}'),
    (user_b, 'compte.b@yourway.app', '{"full_name": "Utilisateur B"}')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.daily_trips (user_id, date, encrypted_payload)
  VALUES
    (user_a, '2026-11-20', 'yw1:0123456789abcdef0123456789abcdef:hmac_a:cipher_a'),
    (user_b, '2026-11-20', 'yw1:fedcba9876543210fedcba9876543210:hmac_b:cipher_b')
  ON CONFLICT (user_id, date) DO NOTHING;

  PERFORM set_config('request.jwt.claim.sub', user_b::text, true);
  PERFORM set_config('role', 'authenticated', true);

  SELECT count(*) INTO trips_visible_by_b
  FROM public.daily_trips
  WHERE user_id = user_a;

  IF trips_visible_by_b > 0 THEN
    RAISE EXCEPTION 'ÉCHEC RLS : Le compte B peut voir les trajets chiffrés du compte A !';
  END IF;
END $$;

ROLLBACK;
