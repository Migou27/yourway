---
name: ios-ui
description: Native iOS design (Apple Maps/Fitness), haptics, Dark Mode, 5 screen states, and VoiceOver accessibility. Use for any .jsx screen or component.
---

# iOS UI, Haptics, 5 States & A11y (Respond in French)

- **Anti-AI Slop**: ZERO emojis in UI (`@expo/vector-icons/Ionicons` only), zero purple/neon gradients, concise factual French copy.
- **Colors (Light / Dark)**: `background`: `#F2F2F7` / `#000000` | `card`: `#FFFFFF` / `#1C1C1E` | `primary`: `#007AFF` | `success`: `#34C759` | `danger`: `#FF3B30`.
- **Typography & Shapes**: Always apply `fontVariant: ['tabular-nums']` on timestamps, distances, and radii. Use `borderCurve: 'continuous'` on rounded views and `BlurView` (`expo-blur`) for floating map HUDs.
- **Tactile & Haptics**: Prefer `Pressable` with press feedback (`opacity`/`scale`) and trigger `expo-haptics` (`selectionAsync` on scrubbers/tabs, `impactAsync` on buttons, `notificationAsync` on save/delete).
- **5 Screen States (`ScreenStateWrapper.jsx`)**: Handle `content`, `loading` (animated Skeleton, never bare spinner), `empty`, `error` (`onRetry`), and `offline` banner.
- **iOS VoiceOver**: Every interactive control must have `accessible={true}`, `accessibilityLabel`, `accessibilityRole`, and `minHeight: 44, minWidth: 44`.
