# YourWay — Suivi d’activité en arrière-plan respectueux de la vie privée

Projet final **Master 2 Développement Mobile**.  
**YourWay** est une application mobile **iOS First** développée en **JavaScript moderne (ES6+, `.js` / `.jsx`)** avec **Expo SDK 58+** et **Expo Router**, permettant d'enregistrer automatiquement les déplacements de l'utilisateur en arrière-plan tout en filtrant **localement sur l'iPhone** ses plages horaires et ses zones géographiques de non-suivi avant tout envoi vers **Supabase**.

---

## 1. Installation & Lancement

### Prérequis
- Node.js 20+
- Expo CLI / Application Expo Go ou Development Build iOS
- Un projet Supabase (optionnel en mode démo locale, requis pour la synchronisation cloud)

### Étapes d'installation
```bash
# 1. Installer les dépendances
npm install

# 2. Configurer les variables d'environnement (aucune clé secrète dans le dépôt)
cp .env.example .env
# Renseigner EXPO_PUBLIC_SUPABASE_URL et EXPO_PUBLIC_SUPABASE_ANON_KEY dans .env

# 3. Initialiser la base de données Supabase
# Exécuter le contenu de supabase/schema.sql dans l'éditeur SQL de Supabase

# 4. Lancer l'application
npm run ios
# ou
npm start
```

### Exécution des tests
```bash
# Lancer les 3 tests unitaires et les 2 tests de composants (Jest)
npm test

# Lancer le test E2E Maestro
maestro test .maestro/main-flow.yaml
```

---

## 2. Architecture du Projet

```text
yourway/
├── app/                           # Navigation Expo Router (basée sur les fichiers)
│   ├── _layout.jsx                # Layout racine + import top-level de locationTask.js
│   ├── (auth)/                    # Flux d'authentification
│   │   ├── login.jsx              # Connexion + accès rapide Compte de Démo
│   │   └── register.jsx           # Création de compte
│   └── (tabs)/                    # 4 écrans principaux (iOS TabBar)
│       ├── index.jsx              # 1. Accueil : statut temps réel, carte, résumé du jour
│       ├── activity.jsx           # 2. Mon activité : Jour/Semaine/Mois, Polyline, 1re/dernière activité
│       ├── rules.jsx              # 3. Zones & Horaires : plage horaire + cercles d'exclusion
│       └── settings.jsx           # 4. Paramètres : profil, mode sombre, langue, notifs, suppression RGPD
├── src/
│   ├── components/
│   │   └── ScreenStateWrapper.jsx # Gestion des 5 états (loading, empty, error, offline, content)
│   ├── context/
│   │   ├── AuthContext.jsx        # Session Supabase / Compte de démo / Suppression de compte
│   │   ├── ThemeContext.jsx       # Thème dynamique Clair / Sombre (Apple HIG)
│   │   ├── TrackingContext.jsx    # État du suivi GPS, règles et historique
│   │   └── I18nContext.jsx        # Internationalisation FR / EN
│   ├── services/
│   │   ├── locationTask.js        # TaskManager.defineTask('YOURWAY_BG_LOCATION')
│   │   ├── notificationService.js # Notifications locales (expo-notifications)
│   │   ├── supabase.js            # Client Supabase avec persistance AsyncStorage
│   │   └── trackingSync.js        # Synchronisation Supabase après filtrage local
│   ├── theme/
│   │   └── colors.js              # Palettes iOS Light & Dark
│   └── utils/
│       └── trackingFilters.js     # Fonctions pures (Haversine, exclusion, horaires, statistiques)
├── supabase/
│   ├── schema.sql                 # Tables, RLS multi-comptes et RPC delete_user_account()
│   └── rls_two_accounts_test.sql  # Preuve d'isolation RLS entre 2 comptes distincts
├── __tests__/
│   ├── unit/trackingFilters.test.js
│   └── components/
│       ├── ScreenStateWrapper.test.jsx
│       └── RulesScreen.test.jsx
└── .maestro/
    └── main-flow.yaml             # Scénario E2E Maestro
```

---

## 3. Choix Techniques

1. **JavaScript Pur (`.js` / `.jsx`) & Expo SDK 58 + Expo Router** :
   - Architecture modulaire séparant strictement la logique pure (`src/utils/trackingFilters.js`), les tâches natives (`src/services/locationTask.js`) et les vues React Native.
2. **2 Fonctionnalités Natives du Téléphone** :
   - **Géolocalisation en arrière-plan** (`expo-location` + `expo-task-manager`) avec `Location.Accuracy.Balanced`, `distanceInterval: 25`, `pausesUpdatesAutomatically: true` et `showsBackgroundLocationIndicator: true` pour optimiser la batterie sur iOS.
   - **Notifications locales** (`expo-notifications`) informant l'utilisateur des changements d'état du suivi et des règles horaires.
3. **Filtrage Local Privacy-by-Design (Haversine sur l'appareil)** :
   - Avant toute persistance ou requête vers Supabase, chaque point GPS est vérifié localement via `isWithinSchedule()` et `isInExclusionZone()`. Si l'utilisateur est hors plage horaire ou dans une zone de non-suivi, sa coordonnée ne quitte jamais son téléphone.
4. **5 États d'Écran Systématiques (`ScreenStateWrapper.jsx`)** :
   - Détection réseau temps réel via `@react-native-community/netinfo` avec bannière hors-ligne permettant la consultation du cache local, indicateur de chargement, vue vide explicite, et écran d'erreur avec bouton de réessai (`onRetry`).

---

## 4. Checklist Sécurité (Master 2)

- [x] **Aucune clé secrète dans le dépôt Git** : utilisation exclusive de variables d'environnement (`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`) dans `.env` (ignoré par `.gitignore`), modèle fourni dans `.env.example`.
- [x] **Dossier `documents/` hors dépôt** : ignoré dans `.gitignore`.
- [x] **Row Level Security (RLS) activée sur 100 % des tables Supabase** (`profiles`, `exclusion_zones`, `daily_trips`, `location_points`) avec politique `auth.uid() = user_id`.
- [x] **Règles d'accès testées avec 2 comptes** : script de validation dans `supabase/rls_two_accounts_test.sql` garantissant qu'un utilisateur B ne peut ni lire ni modifier les trajets ou zones d'un utilisateur A.
- [x] **Suppression définitive du compte (RGPD)** : fonction RPC PostgreSQL `delete_user_account()` en `SECURITY DEFINER` avec `ON DELETE CASCADE` sur toutes les tables, protégée par une confirmation native `Alert.alert`.
- [x] **Minimisation des données GPS** : filtrage horaire et géographique exécuté localement sur le téléphone avant tout appel réseau.
