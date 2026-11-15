import React, { createContext, useContext, useState, useMemo } from 'react';
import {
  isWithinSchedule,
  isInExclusionZone,
  getFirstAndLastActivity,
} from '../utils/trackingFilters';
import { sendLocalTrackingNotification } from '../services/notificationService';

const DEFAULT_CURRENT_LOCATION = {
  latitude: 48.8566,
  longitude: 2.3522,
};

const INITIAL_EXCLUSION_ZONES = [
  {
    id: 'zone-home',
    name: 'Domicile (Vie privée)',
    latitude: 48.8584,
    longitude: 2.3488,
    radius: 200,
    enabled: true,
  },
  {
    id: 'zone-campus',
    name: 'Campus Ynov Paris',
    latitude: 48.8924,
    longitude: 2.2369,
    radius: 150,
    enabled: true,
  },
];

const DEMO_POINTS_BY_PERIOD = {
  day: [
    { latitude: 48.8566, longitude: 2.3522, timestamp: '2026-11-15T08:15:00.000Z', label: 'Départ Châtelet' },
    { latitude: 48.8606, longitude: 2.3376, timestamp: '2026-11-15T08:42:00.000Z', label: 'Passage Louvre' },
    { latitude: 48.8656, longitude: 2.3212, timestamp: '2026-11-15T09:10:00.000Z', label: 'Concorde' },
    { latitude: 48.8738, longitude: 2.295, timestamp: '2026-11-15T12:30:00.000Z', label: 'Étoile' },
    { latitude: 48.8867, longitude: 2.3431, timestamp: '2026-11-15T18:45:00.000Z', label: 'Arrivée Montmartre' },
  ],
  week: [
    { latitude: 48.8462, longitude: 2.3464, timestamp: '2026-11-10T08:05:00.000Z', label: 'Lundi - Panthéon' },
    { latitude: 48.8566, longitude: 2.3522, timestamp: '2026-11-11T09:20:00.000Z', label: 'Mardi - Hôtel de Ville' },
    { latitude: 48.8638, longitude: 2.3615, timestamp: '2026-11-12T14:10:00.000Z', label: 'Mercredi - Marais' },
    { latitude: 48.8704, longitude: 2.3327, timestamp: '2026-11-13T17:35:00.000Z', label: 'Jeudi - Opéra' },
    { latitude: 48.8867, longitude: 2.3431, timestamp: '2026-11-15T19:15:00.000Z', label: 'Dimanche - Montmartre' },
  ],
  month: [
    { latitude: 48.8323, longitude: 2.3561, timestamp: '2026-11-01T08:30:00.000Z', label: '01 Nov - Place d’Italie' },
    { latitude: 48.853, longitude: 2.3499, timestamp: '2026-11-05T10:00:00.000Z', label: '05 Nov - Cité' },
    { latitude: 48.8606, longitude: 2.3376, timestamp: '2026-11-10T11:45:00.000Z', label: '10 Nov - Louvre' },
    { latitude: 48.8738, longitude: 2.295, timestamp: '2026-11-12T16:20:00.000Z', label: '12 Nov - Arc de Triomphe' },
    { latitude: 48.8867, longitude: 2.3431, timestamp: '2026-11-15T19:30:00.000Z', label: '15 Nov - Sacré-Cœur' },
  ],
};

const TrackingContext = createContext(null);

export function TrackingProvider({
  children,
  initialSchedule = { startHour: '08:00', endHour: '20:00', enabled: true },
  initialZones = INITIAL_EXCLUSION_ZONES,
}) {
  const [schedule, setSchedule] = useState(initialSchedule);
  const [exclusionZones, setExclusionZones] = useState(initialZones);
  const [isTrackingEnabled, setIsTrackingEnabled] = useState(true);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [currentLocation, setCurrentLocation] = useState(DEFAULT_CURRENT_LOCATION);
  const [pointsByPeriod, setPointsByPeriod] = useState(DEMO_POINTS_BY_PERIOD);
  const [screenSimState, setScreenSimState] = useState({
    isLoading: false,
    isError: false,
    isOffline: false,
  });

  const updateSchedule = (nextStartHour, nextEndHour, enabled = schedule.enabled) => {
    setSchedule({
      startHour: nextStartHour,
      endHour: nextEndHour,
      enabled,
    });
    if (notificationsEnabled) {
      sendLocalTrackingNotification(
        'Plage horaire mise à jour',
        `Suivi actif entre ${nextStartHour} et ${nextEndHour}.`
      );
    }
  };

  const addExclusionZone = ({ name, latitude, longitude, radius }) => {
    const parsedRadius = Number(radius) || 200;
    const newZone = {
      id: `zone-${Date.now()}`,
      name: (name || '').trim() || `Zone d'exclusion (${parsedRadius}m)`,
      latitude: typeof latitude === 'number' ? latitude : currentLocation.latitude,
      longitude: typeof longitude === 'number' ? longitude : currentLocation.longitude,
      radius: parsedRadius,
      enabled: true,
    };
    setExclusionZones((prev) => [...prev, newZone]);
    if (notificationsEnabled) {
      sendLocalTrackingNotification(
        'Zone de non-suivi ajoutée',
        `${newZone.name} (${newZone.radius}m) filtrée localement sur cet iPhone.`
      );
    }
    return newZone;
  };

  const removeExclusionZone = (zoneId) => {
    setExclusionZones((prev) => prev.filter((z) => z.id !== zoneId));
  };

  const toggleExclusionZone = (zoneId) => {
    setExclusionZones((prev) =>
      prev.map((z) => (z.id === zoneId ? { ...z, enabled: !z.enabled } : z))
    );
  };

  const toggleBackgroundTracking = () => {
    setIsTrackingEnabled((prev) => {
      const next = !prev;
      if (notificationsEnabled) {
        sendLocalTrackingNotification(
          next ? 'Suivi arrière-plan activé' : 'Suivi arrière-plan en pause',
          next
            ? `YourWay enregistre vos trajets de ${schedule.startHour} à ${schedule.endHour}.`
            : 'Aucun point GPS ne sera enregistré.'
        );
      }
      return next;
    });
  };

  const trackingStatus = useMemo(() => {
    if (!isTrackingEnabled) {
      return 'paused';
    }
    if (isInExclusionZone(currentLocation, exclusionZones)) {
      return 'in_exclusion_zone';
    }
    const now = new Date();
    if (schedule.enabled && !isWithinSchedule(now, schedule.startHour, schedule.endHour)) {
      return 'out_of_schedule';
    }
    return 'active';
  }, [isTrackingEnabled, currentLocation, exclusionZones, schedule]);

  const getActivitySummary = (period = 'day') => {
    const pts = pointsByPeriod[period] || [];
    const stats = getFirstAndLastActivity(pts);
    return {
      points: pts,
      ...stats,
    };
  };

  const refreshData = () => {
    setScreenSimState({ isLoading: false, isError: false, isOffline: false });
  };

  const value = useMemo(
    () => ({
      schedule,
      updateSchedule,
      exclusionZones,
      addExclusionZone,
      removeExclusionZone,
      toggleExclusionZone,
      isTrackingEnabled,
      toggleBackgroundTracking,
      trackingStatus,
      notificationsEnabled,
      setNotificationsEnabled,
      currentLocation,
      setCurrentLocation,
      pointsByPeriod,
      setPointsByPeriod,
      getActivitySummary,
      screenSimState,
      setScreenSimState,
      refreshData,
    }),
    [
      schedule,
      exclusionZones,
      isTrackingEnabled,
      trackingStatus,
      notificationsEnabled,
      currentLocation,
      pointsByPeriod,
      screenSimState,
    ]
  );

  return <TrackingContext.Provider value={value}>{children}</TrackingContext.Provider>;
}

export function useTracking() {
  const ctx = useContext(TrackingContext);
  if (!ctx) {
    // Fallback sécurisé si un composant est rendu isolément en test
    const fallbackStats = getFirstAndLastActivity(DEMO_POINTS_BY_PERIOD.day);
    return {
      schedule: { startHour: '08:00', endHour: '20:00', enabled: true },
      updateSchedule: () => {},
      exclusionZones: INITIAL_EXCLUSION_ZONES,
      addExclusionZone: () => {},
      removeExclusionZone: () => {},
      toggleExclusionZone: () => {},
      isTrackingEnabled: true,
      toggleBackgroundTracking: () => {},
      trackingStatus: 'active',
      notificationsEnabled: true,
      setNotificationsEnabled: () => {},
      currentLocation: DEFAULT_CURRENT_LOCATION,
      setCurrentLocation: () => {},
      pointsByPeriod: DEMO_POINTS_BY_PERIOD,
      getActivitySummary: () => ({ points: DEMO_POINTS_BY_PERIOD.day, ...fallbackStats }),
      screenSimState: { isLoading: false, isError: false, isOffline: false },
      setScreenSimState: () => {},
      refreshData: () => {},
    };
  }
  return ctx;
}
