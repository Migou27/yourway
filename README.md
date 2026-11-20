# YourWay — Suivi d’activité iOS Local-First & Respectueux de la vie privée

[![CI](https://github.com/Migou27/yourway/actions/workflows/ci.yml/badge.svg)](https://github.com/Migou27/yourway/actions/workflows/ci.yml)
![Expo SDK 58](https://img.shields.io/badge/Expo-SDK_58-000020?logo=expo&logoColor=white)
![React Native 0.88](https://img.shields.io/badge/React_Native-0.88-61DAFB?logo=react&logoColor=black)
![JavaScript ES6+](https://img.shields.io/badge/JavaScript-ES6%2B_Only-F7DF1E?logo=javascript&logoColor=black)
![iOS First](https://img.shields.io/badge/iOS_First-Apple_Maps_%26_CoreMotion-000000?logo=apple&logoColor=white)
![Supabase RLS](https://img.shields.io/badge/Supabase-PostgreSQL_%2B_RLS-3FCF8E?logo=supabase&logoColor=white)
![Tests](https://img.shields.io/badge/Tests-Jest_%2B_RNTL_%2B_Maestro-C21325?logo=jest&logoColor=white)

Projet final **Master 2 Développement Mobile**.  
**YourWay** est une application mobile **iOS First** développée en **JavaScript pur (ES6+, `.js` / `.jsx`)** avec **Expo SDK 58+** et **Expo Router**. Conçue selon une architecture **100 % Local-First**, elle fonctionne immédiatement au lancement sans création de compte obligatoire, enregistre les déplacements en arrière-plan (y compris hors-ligne / mode avion), mesure la distance marchée via le podomètre matériel de l'iPhone (`CMPedometer`), reconstitue les trajets ferroviaires français et filtre **localement sur l'appareil** les horaires et zones d'exclusion avant toute synchronisation optionnelle vers **Supabase**.

---

## 1. Fonctionnalités Clés

- **Architecture 100 % Local-First & Synchronisation Cloud Optionnelle** :
  - Stockage instantané dans `AsyncStorage` dès le premier lancement (état vierge par défaut, **Mock Data** activable à la demande dans **Réglages**).
  - Connexion optionnelle à un compte **Supabase** dans **Réglages** pour sauvegarder et synchroniser ses trajets, zones et préférences en temps réel (avec suppression RGPD en un clic).
- **Podomètre Natif iOS (`CoreMotion` / `CMPedometer`) & Métriques Quotidiennes** :
  - Lecture directe du coprocesseur de mouvement de l'iPhone (`AppDelegate.swift` $\rightarrow$ `pedometerService.js`) pour afficher la **Distance marchée** exacte et le **nombre de pas** du jour en vedette sur l'accueil, séparément du **Trajet total** (qui inclut les transports).
- **Mode *Hero's Path* (`Mon activité`)** :
  - Carte plein écran Apple Maps avec curseur temporel indexé sur la distance cumulée ($O(\log N)$), lecture automatique (**Play/Pause** `1x`, `2x`, `4x`), retour haptique et double mode caméra (**Suivi GPS fixe** ou **Caméra libre** au glissement avec bouton de recentrage).
- **Suivi en Arrière-Plan, Mode Avion & Dead Reckoning** :
  - Capture continue (`YOURWAY_BG_LOCATION`) couplée à la fusion matérielle MapKit (`onUserLocationChange`) et à un moteur d'extrapolation cinématique (*Dead Reckoning*) qui trace les pertes de signal sous forme de **pointillés bleus translucides**.
- **Trajets de Transports Favoris (Réseau Français Complet)** :
  - Sélecteur plein écran avec aperçu carte couvrant les **Réseaux Urbains & Régionaux** (IDFM Paris/IDF, Lyon TCL, Marseille RTM, Lille Ilévia, Toulouse Tisséo, Bordeaux TBM, Nantes, Rennes, Strasbourg, Montpellier, Nice) et les **Grandes Lignes SNCF** (TGV, Intercités, TER sur 3 000+ gares via SNCF Open Data).
  - Reconstruction exacte du tracé ferré par graphe topologique (**Dijkstra** sur les segments `LineString` IDFM et routage ferroviaire **BRouter Rail**), remplaçant automatiquement les points estimés en souterrain par le tracé réel des rails.
- **Privacy-by-Design (Horaires par Jour & Zones d'Exclusion Haversine)** :
  - Plage horaire hebdomadaire avec exceptions par jour (Lun–Dim) et cercles géographiques d'exclusion filtrés localement sur l'iPhone.

---

## 2. Installation & Lancement

### Prérequis
- **Node.js 20+**
- **Xcode 16+** (pour compiler le client natif iOS avec `CMPedometer` et `Apple Maps`)
- Un projet **Supabase** (optionnel en utilisation locale, requis uniquement pour la synchronisation Cloud)

### Étapes d'installation
```bash
# 1. Installer les dépendances
npm install --legacy-peer-deps

# 2. Configurer les variables d'environnement (aucun fichier .env* dans Git)
# Créer un fichier .env à la racine avec EXPO_PUBLIC_SUPABASE_URL et EXPO_PUBLIC_SUPABASE_ANON_KEY

# 3. Lancer le serveur de développement ou compiler sur iOS
npm start
# ou sur simulateur / iPhone connecté :
npm run ios
```

### Exécution des tests & CI
```bash
# Lancer la suite de tests unitaires et composants (Jest + React Native Testing Library)
npm test

# Lancer le scénario E2E Maestro
maestro test .maestro/main-flow.yaml
```

---

## 3. Architecture du Projet ($\le 200$ lignes / fichier)

```text
yourway/
├── .github/workflows/ci.yml       # Pipeline CI GitHub Actions (JS-only, Zero-Secret, Jest)
├── app/                           # Navigation Expo Router
│   ├── _layout.jsx                # Layout racine + initialisation tâche GPS & thème
│   ├── onboarding.jsx             # Écran pédagogique des permissions iOS
│   ├── (auth)/                    # Connexion / Inscription Cloud optionnelle (login, register)
│   └── (tabs)/                    # 4 onglets principaux iOS
│       ├── index.jsx              # 1. Accueil : statut live, mini-carte, distance marchée & trajet total
│       ├── activity.jsx           # 2. Mon activité (Hero's Path) : carte plein écran & scrubber
│       ├── rules.jsx              # 3. Zones & Horaires : planning 7j/7, zones Haversine & transports favoris
│       └── settings.jsx           # 4. Réglages : compte Cloud, Mock Data, thème, langue, RGPD
├── src/
│   ├── components/                # Composants UI modulaires (ActivityMapCard, HeroPathScrubber, TransitRoutePickerModal...)
│   ├── context/                   # Contextes React (Auth, Theme, Tracking, I18n)
│   ├── hooks/                     # Hooks métier (useTrackingStorage, useSimulatedOffline)
│   ├── services/                  # Services (locationTask, pedometerService, transitService, frenchTransitCatalog, supabase)
│   ├── theme/                     # Palettes Apple HIG Light & Dark (colors.js)
│   └── utils/                     # Logique pure (trackingFilters, deadReckoning, replayEngine, transitGraph, transitMatcher)
├── supabase/
│   ├── schema.sql                 # Schéma PostgreSQL, politiques RLS et RPC delete_user_account()
│   └── rls_two_accounts_test.sql  # Script de vérification d'isolation RLS entre 2 comptes
├── __tests__/                     # Tests unitaires (Jest) et tests de composants (RNTL)
└── .maestro/main-flow.yaml        # Test End-to-End Maestro
```

---

## 4. Checklist Qualité & Sécurité

- [x] **Pipeline CI GitHub Actions** : vérification automatique à chaque tag de version (`v*`) (absence de fichiers `.ts`/`.tsx`, absence de secrets `.env` suivis par Git, exécution des tests Jest).
- [x] **Aucune clé secrète ni fichier `.env*` dans Git** : tous les fichiers `.env` et `.env.*` sont strictement ignorés par `.gitignore` et bloqués par la CI.
- [x] **Row Level Security (RLS) sur 100 % des tables Supabase** (`profiles`, `exclusion_zones`, `daily_trips`, `location_points`) avec isolation stricte `auth.uid() = user_id`.
- [x] **Droit à l'oubli RGPD** : suppression en cascade du compte et des données Cloud via la RPC `delete_user_account()` + purge locale instantanée.
- [x] **Accessibilité & Design iOS** : cibles tactiles $\ge 44 \times 44\text{pt}$, labels VoiceOver, `tabular-nums`, retours haptiques, mode clair/sombre dynamique et gestion des 5 états d'écran (`ScreenStateWrapper`).
