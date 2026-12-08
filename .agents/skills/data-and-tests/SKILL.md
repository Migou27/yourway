---
name: data-and-tests
description: iOS background GPS tracking, Haversine/schedule filtering, Local-First + Supabase RLS/GDPR sync, and the 6 mandatory tests.
---

# Location Engine, Supabase RLS & Testing (Respond in French)

## 1. Background GPS & Local Filtering (`locationTask.js`, `trackingFilters.js`)
- Register `TaskManager.defineTask('YOURWAY_BG_LOCATION', ...)` at top-level.
- Filter every GPS point locally on iPhone before storage/network:
  1. `isWithinWeeklySchedule(date, schedule)` (generic window + per-day Mon–Sun overrides, handles overnight windows).
  2. `isInExclusionZone(point, zones)` via pure Haversine distance (`R = 6371000` m) $\le$ `zone.radius`.
- Compute `firstActivityAt`, `lastActivityAt`, and cumulative distance (`getFirstAndLastActivity`).

## 2. Local-First & Supabase Cloud (`localStorageService.js`, `supabase.js`)
- Default empty local state (`AsyncStorage`), usable without account; Mock Data toggleable in `settings.jsx`.
- Optional Supabase login syncs `profiles`, `exclusion_zones`, `daily_trips`, `location_points` with strict RLS (`auth.uid() = user_id`) and GDPR account deletion via `supabase.rpc('delete_user_account')`.

## 3. Mandatory 6 Tests (`npm test` & `.maestro/main-flow.yaml`)
- **3 Unit Tests** (`__tests__/unit/trackingFilters.test.js`): Haversine exclusion, schedule window, first/last activity + distance.
- **2 Component Tests** (`__tests__/components/`): `ScreenStateWrapper.test.jsx` (5 states + retry) & `RulesScreen.test.jsx` (schedule update + add zone).
- **1 E2E Test** (`.maestro/main-flow.yaml`): Main user flow across tabs and Dark Mode.
