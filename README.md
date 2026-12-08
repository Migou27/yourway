# YourWay — Suivi d’activité iOS Local-First, Chiffré E2EE & Respectueux de la vie privée

[![CI](https://github.com/Migou27/yourway/actions/workflows/ci.yml/badge.svg)](https://github.com/Migou27/yourway/actions/workflows/ci.yml)
![Expo SDK 58](https://img.shields.io/badge/Expo-SDK_58-000020?logo=expo&logoColor=white)
![React Native 0.88](https://img.shields.io/badge/React_Native-0.88-61DAFB?logo=react&logoColor=black)
![JavaScript ES6+](https://img.shields.io/badge/JavaScript-ES6%2B_Only-F7DF1E?logo=javascript&logoColor=black)
![iOS First](https://img.shields.io/badge/iOS_First-Apple_Maps_%26_ActivityKit-000000?logo=apple&logoColor=white)
![Supabase E2EE + RLS](https://img.shields.io/badge/Supabase-E2EE_%2B_RLS-3FCF8E?logo=supabase&logoColor=white)
![Tests](https://img.shields.io/badge/Tests-31_Jest_%2B_Maestro-C21325?logo=jest&logoColor=white)

Projet final **Master 2 Développement Mobile**.  
**YourWay** est une application mobile **iOS First** développée en **JavaScript pur (ES6+, `.js` / `.jsx` uniquement, 0 fichier TypeScript)** avec **Expo SDK 58+** et **Expo Router**. Conçue selon une architecture **100 % Local-First** et une direction artistique **iOS Liquid Glass (*Atlas Nocturne* & *Atlas Diurne*)**, elle fonctionne immédiatement au lancement sans création de compte, enregistre les déplacements en arrière-plan (même hors-ligne ou après fermeture forcée), mesure la marche via le podomètre matériel de l'iPhone (`CMPedometer`), reconstitue les trajets ferroviaires français et applique **localement sur l'appareil** les horaires et zones privées avant toute sauvegarde chiffrée de bout en bout vers **Supabase**.

---

## 1. Fonctionnalités Clés

### Design iOS Liquid Glass & Intégrations Natives
- **Direction Artistique *Atlas Nocturne* & *Atlas Diurne*** : surfaces translucides Liquid Glass (`LiquidGlassSurface`, `FloatingGlassTabBar`), typographie `Outfit`, duo chromatique Cobalt (transport) / Émeraude (marche), fond topographique, écran d'intro animé (`LaunchSplashOverlay`) et support complet Mode Sombre / Clair + FR / EN.
- **Dynamic Island & Live Activity (`ActivityKit`)** : widget natif iOS (`YourWayLiveActivityExtension`) affiché en multitâche avec statut du suivi en temps réel et distance quotidienne.
- **Podomètre Matériel (`CoreMotion` / `CMPedometer`)** : lecture directe du coprocesseur de mouvement de l'iPhone (`pedometerService.js`) pour dissocier la **Distance marchée** (et le nombre de pas) du **Trajet total** incluant les transports.

### Mode *Hero's Path* (`Mon activité`)
- **Suivi Caméra Cinématique 60 fps** (`useHeroCamera.js`, `mapCameraMath.js`) : pilotage direct `setCamera` Apple Maps avec **fly-in logarithmique doux** (~720 ms, courbe *smootherstep*) avant le lancement du tracé, **laisse souple (*dead-zone*)** supprimant les micro-oscillations GPS, et garde-fou garantissant que le curseur reste dans la fenêtre centrale.
- **Vitesse & Zoom Synchronisés** (`replayEngine.js`) : vitesse visuelle uniforme par mode (marche / ville / train) couplée à des paliers d'altitude pré-lissés, simplification géométrique **Ramer-Douglas-Peucker**, lecteur compact Liquid Glass (`1x`, `1,5x`, `2x`) et 3 modes caméra (**Vue globale**, **Auto**, **Libre**).
- **Historique & Export** : sélection par jour / semaine / mois et export de parcours aux formats **GPX** et **JSON** (`tripExportService.js`, réservé aux comptes connectés).

### Suivi GPS Terrain, Arrière-Plan & Qualité des Données
- **Continuité Arrière-Plan & Fermeture Forcée** : tâche `YOURWAY_BG_LOCATION` couplée au module natif **CoreLocation Significant Location Changes** (`nativeBgLocationService.js`) pour relancer l'enregistrement même après fermeture de l'app (si permission *Toujours*).
- **Validation GPS & Support Train / TGV** (`locationQuality.js`, `deadReckoning.js`) : support jusqu'à 350 km/h, rejet de *Null Island* `(0, 0)`, filtrage des rebonds Wi-Fi embarqués, séparation nette entre **coupures volontaires** (zone privée / hors horaire / pause = rupture franche sans trait ni distance) et **pertes de signal** (tracé en pointillés translucides).

### Transports Favoris Français & Reconstitution Ferroviaire
- **Réseau Français Complet** (`frenchTransitCatalog.js`, `transitService.js`) : réseaux urbains et régionaux (IDFM, TCL, RTM, Ilévia, Tisséo, TBM, TAN, STAR, CTS, TAM, Lignes d'Azur…) + **Grandes Lignes SNCF** (3 000+ gares). Aperçu interactif du tracé sur carte au clic (`FavoriteRoutePreviewModal.jsx`).
- **Reconstruction Rail & Fin de Trajet Précise** (`transitGraph.js`, `transitMatcher.js`) : graphe topologique **Dijkstra** + routage ferroviaire **BRouter Rail** avec fenêtre de durée théorique, détection d'arrivée adaptative (évite les complétions prématurées en approche rapide et filtre le freinage résiduel à quai), et **une seule notification** à la fin du trajet complet.

### Confidentialité, Chiffrement E2EE & Synchronisation Cloud
- **Privacy-by-Design Local** (`trackingFilters.js`) : planning hebdomadaire avec exceptions par jour (Lun–Dim) et zones d'exclusion circulaires **Haversine** filtrées sur l'iPhone avant tout stockage.
- **Sauvegarde Zero-Knowledge E2EE (`yw1:...`)** (`cryptoVault.js`, `secureVaultStorage.js`, `trackingSync.js`, `supabaseSyncAdapters.js`) : clé secrète dérivée et conservée dans le **Keychain iOS** (`AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`), synchronisation chiffrée sur **4 tables Supabase protégées par RLS** (`profiles`, `exclusion_zones`, `favorite_routes`, `daily_trips`), auto-sync sur modification / fin de transport / retour réseau (`NetInfo`), restauration multi-appareils et suppression RGPD en un clic (`delete_user_account()`).

---

## 2. Installation & Lancement

### Prérequis
- **Node.js 20+**
- **Xcode 16+** (pour compiler le client natif iOS avec `Apple Maps`, `CMPedometer`, `Significant Location Changes` et `ActivityKit`)
- Un projet **Supabase** (optionnel en utilisation locale, requis uniquement pour le Cloud E2EE)

### Configuration & Exécution
```bash
# 1. Installer les dépendances
npm install --legacy-peer-deps

# 2. Configurer l'environnement (facultatif en mode local pur — ne jamais commiter .env)
# Créer un fichier .env à la racine :
# EXPO_PUBLIC_SUPABASE_URL=https://<votre-projet>.supabase.co
# EXPO_PUBLIC_SUPABASE_ANON_KEY=<votre-cle-publishable-ou-anon>
# EXPO_PUBLIC_ENABLE_CLOUD_SYNC=true

# 3. Initialiser la base Supabase (si Cloud activé)
# Exécuter supabase/schema.sql dans le SQL Editor de votre projet Supabase

# 4. Lancer Metro ou compiler sur iPhone / simulateur iOS
npm start
npm run ios
```

### Tests, Lint & E2E
```bash
# Vérifier le code avec ESLint
npm run lint

# Lancer les 8 suites de tests Jest + React Native Testing Library (31 tests)
npm test

# Lancer le parcours E2E Maestro
maestro test .maestro/main-flow.yaml
```

---

## 3. Architecture du Projet ($\le 200$ lignes / fichier)

```text
yourway/
├── .github/workflows/ci.yml       # CI GitHub Actions (tags v* : 0 TS, 0 .env*, ESLint, Jest)
├── app/                           # Navigation Expo Router
│   ├── _layout.jsx                # Layout racine, polices Outfit, splash & providers
│   ├── onboarding.jsx             # Parcours pédagogique permissions iOS (GPS, Motion, Notifs)
│   ├── (auth)/                    # Connexion / Inscription Cloud optionnelle (login, register)
│   └── (tabs)/                    # 4 onglets iOS + FloatingGlassTabBar
│       ├── index.jsx              # 1. Accueil : statut live, mini-carte, marche & trajet total
│       ├── activity.jsx           # 2. Mon activité (Hero's Path) : caméra 60 fps & scrubber
│       ├── rules.jsx              # 3. Mes règles : horaires 7j/7, zones Haversine & transports
│       └── settings.jsx           # 4. Réglages : Cloud E2EE, Mock Data, thème, langue, RGPD
├── src/
│   ├── components/                # UI Liquid Glass modulaire (ActivityMapCard, HeroPathScrubber, FavoriteRoutePreviewModal…)
│   ├── context/                   # Contextes React (Auth, Theme, Tracking, I18n)
│   ├── hooks/                     # Hooks métier (useHeroCamera, useDailyActivity, useExclusionZones, useLiveActivitySync)
│   ├── services/                  # Services natifs, GPS, podomètre, transit, Keychain & sync Supabase E2EE
│   ├── theme/                     # Palettes Atlas Nocturne / Atlas Diurne & tokens Apple HIG
│   └── utils/                     # Logique pure (mapCameraMath, replayEngine, transitMatcher, locationQuality, cryptoVault)
├── supabase/
│   ├── schema.sql                 # Tables profiles, exclusion_zones, favorite_routes, daily_trips + RLS + RPC RGPD
│   └── rls_two_accounts_test.sql  # Vérification d'isolation RLS entre 2 comptes distincts
├── __tests__/                     # 8 suites (5 unitaires Jest + 3 composants RNTL = 31 tests)
└── .maestro/main-flow.yaml        # Scénario End-to-End Maestro
```

---

## 4. Checklist Qualité, Sécurité & Conformité

- [x] **JavaScript pur & modularité** : `0` fichier `.ts`/`.tsx` dans `app/`, `src/` et `__tests__/`, et **$\le 200$ lignes par fichier**.
- [x] **Pipeline CI GitHub Actions** : vérification automatique sur tags `v*` (0 TypeScript, 0 secret `.env*`, ESLint `0` erreur, `31/31` tests Jest).
- [x] **Zero-Knowledge E2EE & RLS** : chiffrement client `yw1:...` (clé dans le Keychain iOS) + politiques **Row Level Security** strictes (`auth.uid() = user_id`) sur 100 % des tables Supabase.
- [x] **Droit à l'oubli RGPD** : suppression atomique du compte et des sauvegardes Cloud via la RPC `delete_user_account()` + purge locale complète.
- [x] **Accessibilité & Ergonomie iOS** : cibles tactiles $\ge 44 \times 44\text{pt}$, labels VoiceOver, `tabular-nums`, retours haptiques, Mode Sombre/Clair et gestion des 5 états d'écran (`ScreenStateWrapper`).
