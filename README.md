# YourWay

[![CI](https://github.com/Migou27/yourway/actions/workflows/ci.yml/badge.svg)](https://github.com/Migou27/yourway/actions/workflows/ci.yml)

Application iOS de suivi de déplacements réalisée en projet de fin d'études (Master 2 Développement Mobile).  
Développée avec **Expo (SDK 58)**, **React Native**, **Expo Router** et **JavaScript pur** (`.js` / `.jsx`).

L'application fonctionne en local dès l'ouverture sans compte obligatoire : elle enregistre les trajets en arrière-plan, sépare la marche (via le podomètre matériel de l'iPhone) des déplacements en transport, et filtre localement les horaires actifs ainsi que les zones d'exclusion avant tout enregistrement. Une synchronisation chiffrée vers Supabase peut être activée depuis les réglages.

---

## Fonctionnalités

### Suivi et tableau de bord (`Accueil`)
- Enregistrement des déplacements en arrière-plan (tâche Expo `YOURWAY_BG_LOCATION` + module natif iOS `Significant Location Changes` pour relancer le suivi après fermeture de l'app).
- Lecture du podomètre natif (`CMPedometer`) pour afficher la distance marchée et le nombre de pas du jour séparément de la distance totale.
- Live Activity / Dynamic Island iOS (`ActivityKit`) affichée lorsque l'application passe en arrière-plan.
- Filtrage GPS sur le terrain : prise en charge des vitesses train/TGV, rejet des positions aberrantes ou rebonds Wi-Fi, distinction entre coupures volontaires (pause, zone privée, hors horaire) et pertes de signal.

### Relecture de parcours (`Mon activité`)
- Carte Apple Maps plein écran avec relecture chronologique du trajet (mode *Hero's Path*), curseur temporel et vitesses `1x`, `1,5x`, `2x`.
- Suivi caméra adaptatif selon le mode de déplacement (marche, ville, train) avec bascule libre entre vue globale, suivi auto et déplacement manuel.
- Consultation par jour, semaine ou mois et export des parcours en `.gpx` ou `.json` (compte connecté).

### Règles et transports (`Mes règles`)
- Plage horaire de suivi configurable avec exceptions par jour (lundi à dimanche).
- Zones d'exclusion circulaires calculées localement (Haversine) : aucun point n'est enregistré à l'intérieur.
- Transports favoris (réseaux urbains français et gares SNCF) avec aperçu du tracé sur la carte et reconstitution automatique des trajets ferroviaires (graphe Dijkstra / BRouter Rail) pour compenser les pertes GPS en souterrain.

### Compte et confidentialité (`Réglages`)
- Mode local par défaut + jeu de données de démonstration activable à la demande.
- Connexion optionnelle à Supabase pour sauvegarder et restaurer les trajets, horaires, zones d'exclusion et transports favoris. Les données sont chiffrées sur l'appareil (clé stockée dans le Keychain iOS) et isolées par utilisateur via RLS.
- Suppression complète du compte et des données (locale + Supabase via `delete_user_account()`).
- Thème clair / sombre et interface FR / EN.

---

## Installation et lancement

### Prérequis
- Node.js 20+
- Xcode 16+ (nécessaire pour compiler les modules natifs iOS : `CMPedometer`, `ActivityKit`, `CoreLocation`)
- Un projet Supabase (uniquement si vous souhaitez activer la synchro cloud)

### Démarrer le projet

```bash
# Installer les dépendances JS
npm install --legacy-peer-deps

# Lancer Metro
npm start

# Compiler et lancer sur simulateur ou iPhone
npm run ios
```

### Configuration Supabase (optionnelle)

Créer un fichier `.env` à la racine du projet (ignoré par Git) :

```env
EXPO_PUBLIC_SUPABASE_URL=https://votre-projet.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=votre_cle_publique
EXPO_PUBLIC_ENABLE_CLOUD_SYNC=true
```

Puis exécuter [supabase/schema.sql](supabase/schema.sql) dans le SQL Editor de Supabase pour créer les tables (`profiles`, `exclusion_zones`, `favorite_routes`, `daily_trips`), les règles RLS et la fonction de suppression RGPD.

---

## Tests et vérifications

```bash
# Lint ESLint
npm run lint

# Tests unitaires et composants (Jest + React Native Testing Library)
npm test

# Test E2E Maestro
maestro test .maestro/main-flow.yaml
```

Le workflow GitHub Actions ([.github/workflows/ci.yml](.github/workflows/ci.yml)) vérifie sur chaque tag `v*` l'absence de fichiers TypeScript, l'absence de `.env*` dans Git, ESLint et la suite Jest (8 suites, 31 tests).

---

## Organisation du code

```text
yourway/
├── app/                   # Écrans et navigation Expo Router
│   ├── _layout.jsx        # Initialisation globale, polices, splash
│   ├── onboarding.jsx     # Demande des permissions iOS
│   ├── (auth)/            # Connexion / inscription Supabase
│   └── (tabs)/            # Accueil, Mon activité, Mes règles, Réglages
├── src/
│   ├── components/        # Composants d'interface réutilisables
│   ├── context/           # Contextes (Auth, Tracking, Theme, I18n)
│   ├── hooks/             # Hooks métier (caméra, activité, zones, Live Activity)
│   ├── services/          # GPS, podomètre, transports, stockage local et Supabase
│   ├── theme/             # Couleurs et tokens (clair / sombre)
│   └── utils/             # Filtres GPS, replay, caméra, graphe transit, chiffrement
├── ios/                   # Projet Xcode et modules natifs Swift / Obj-C (podomètre, Live Activity, relance BG)
├── supabase/              # Schéma SQL, politiques RLS et script de test d'isolation
├── __tests__/             # Tests Jest et React Native Testing Library
└── .maestro/              # Scénario E2E Maestro
```
