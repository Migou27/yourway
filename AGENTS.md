# AGENTS.md - YourWay (iOS Local-First Path Tracker)

> **Language Rule (CRITICAL)**: Prompts and ALL assistant responses MUST be in **French**. Keep instructions/skills in English. Consult `ROADMAP.md` for progress.

## Core Invariants
- **Stack**: Expo SDK 58+, Expo Router, iOS First (`Apple Maps` via `react-native-maps`), **JavaScript (`.js`/`.jsx`) ONLY** (strictly zero `.ts`/`.tsx`).
- **Max File Size**: $\le 200$ lines per file. Separate UI (`.jsx`) from logic (`src/hooks/`, `src/services/`, `src/utils/`).
- **Local-First Architecture**: Works out-of-the-box with empty local state (`AsyncStorage`), no mandatory login at launch. Optional login in `settings.jsx` unlocks **Supabase Cloud sync** (RLS + `delete_user_account()` RPC). Mock data is toggleable on demand in `settings.jsx`.
- **Core Features**:
  1. `index.jsx`: Uncluttered summary, live status pill, mini-map centered on user/last point, daily metrics (`firstActivityTime`, `lastActivityTime`, `totalDistanceKm`), compact rule tiles.
  2. `activity.jsx` (*Hero's Path*): Full-screen map auto-following the active point + translucent `BlurView` top period/day picker and bottom horizontal timeline scrubber.
  3. `rules.jsx`: Generic weekly schedule + per-day overrides (Mon–Sun) + circular Haversine exclusion zones filtered locally on iPhone.
  4. `settings.jsx`: On-demand Mock Data switch, Cloud account (login/register/logout/GDPR delete), Dark Mode, FR/EN, iOS permissions (`onboarding.jsx`), 5-state simulator.
- **Skills (`.agents/skills/`)**:
  - `ios-ui`: Native Apple Maps/Fitness UI, haptics, Dark Mode, 5 screen states (`ScreenStateWrapper`), VoiceOver (`44x44pt`).
  - `ui-ux-pro-max`: Searchable UI/UX design system intelligence (styles, palettes, typography, charts, mobile UX guidelines).
  - `expo-design-system`: Expo theme architecture, design tokens, and reusable component conventions.
  - `expo-native-ui`: Official Expo Apple HIG styling, semantic colors, SF Symbols, blur/liquid glass, native sheets & controls.
  - `expo-animation`: Official Expo spring physics, UI-thread animations, gesture handoffs, and tactile haptic feedback.
  - `impeccable`: Design critique, visual hierarchy refinement, simplification (`/distill`), and production polish (`/polish`).
  - `code-and-git`: Clean ES6+ JS ($\le 200$ lines/file), atomic Conventional Commits, zero secrets in Git.
  - `data-and-tests`: Background GPS + Haversine/schedule filtering, Supabase RLS/GDPR, 6 mandatory tests (3 Jest unit, 2 RNTL, 1 Maestro).
