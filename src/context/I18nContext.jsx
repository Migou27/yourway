import React, { createContext, useContext, useState, useMemo } from 'react';

const translations = {
  fr: {
    tabs: {
      home: 'Accueil',
      activity: 'Mon activité',
      rules: 'Zones & Horaires',
      settings: 'Paramètres',
    },
    status: {
      active: 'Suivi arrière-plan actif',
      out_of_schedule: 'Hors plage horaire (Suivi suspendu)',
      in_exclusion_zone: 'Zone de non-suivi (Filtrage local actif)',
      paused: 'Suivi en pause',
    },
    common: {
      retry: 'Réessayer',
      offlineBanner: 'Mode hors-ligne : affichage des données locales en cache',
      loading: 'Chargement des données...',
      firstActivity: 'Première activité',
      lastActivity: 'Dernière activité',
      distance: 'Distance parcourue',
      pointsRecorded: 'Points GPS valides',
    },
    periods: {
      day: 'Jour',
      week: 'Semaine',
      month: 'Mois',
    },
  },
  en: {
    tabs: {
      home: 'Home',
      activity: 'My Activity',
      rules: 'Zones & Schedule',
      settings: 'Settings',
    },
    status: {
      active: 'Background tracking active',
      out_of_schedule: 'Outside schedule (Tracking paused)',
      in_exclusion_zone: 'Exclusion zone (Local filter active)',
      paused: 'Tracking paused',
    },
    common: {
      retry: 'Retry',
      offlineBanner: 'Offline mode: showing cached local data',
      loading: 'Loading data...',
      firstActivity: 'First activity',
      lastActivity: 'Last activity',
      distance: 'Distance traveled',
      pointsRecorded: 'Valid GPS points',
    },
    periods: {
      day: 'Day',
      week: 'Week',
      month: 'Month',
    },
  },
};

const I18nContext = createContext({
  language: 'fr',
  setLanguage: () => {},
  t: (path) => path,
});

export function I18nProvider({ children }) {
  const [language, setLanguage] = useState('fr');

  const t = (path) => {
    const keys = path.split('.');
    let current = translations[language] || translations.fr;
    for (const k of keys) {
      if (current && current[k] !== undefined) {
        current = current[k];
      } else {
        return path;
      }
    }
    return current;
  };

  const value = useMemo(() => ({ language, setLanguage, t }), [language]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}
