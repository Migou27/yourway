/**
 * Logique pure de filtrage local et de calculs géographiques pour YourWay.
 * Toutes les vérifications (plage horaire, zones d'exclusion) s'exécutent
 * localement sur l'iPhone avant tout enregistrement ou requête Supabase.
 */

const EARTH_RADIUS_METERS = 6371000;

/**
 * Convertit des degrés en radians.
 * @param {number} degrees
 * @returns {number}
 */
function toRadians(degrees) {
  return (degrees * Math.PI) / 180;
}

/**
 * Normalise un objet de coordonnées ({ latitude, longitude } ou { lat, lng }).
 * @param {object} coord
 * @returns {{ latitude: number, longitude: number } | null}
 */
function normalizeCoords(coord) {
  if (!coord || typeof coord !== 'object') {
    return null;
  }
  const latitude = typeof coord.latitude === 'number' ? coord.latitude : coord.lat;
  const longitude = typeof coord.longitude === 'number' ? coord.longitude : coord.lng;

  if (typeof latitude !== 'number' || typeof longitude !== 'number' || Number.isNaN(latitude) || Number.isNaN(longitude)) {
    return null;
  }

  return { latitude, longitude };
}

/**
 * Calcule la distance en mètres entre deux coordonnées GPS via la formule de Haversine.
 * @param {{ latitude?: number, longitude?: number, lat?: number, lng?: number }} coord1
 * @param {{ latitude?: number, longitude?: number, lat?: number, lng?: number }} coord2
 * @returns {number} Distance en mètres
 */
export function calculateHaversineDistance(coord1, coord2) {
  const c1 = normalizeCoords(coord1);
  const c2 = normalizeCoords(coord2);

  if (!c1 || !c2) {
    return 0;
  }

  const dLat = toRadians(c2.latitude - c1.latitude);
  const dLon = toRadians(c2.longitude - c1.longitude);

  const lat1 = toRadians(c1.latitude);
  const lat2 = toRadians(c2.latitude);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return EARTH_RADIUS_METERS * c;
}

/**
 * Vérifie si un point GPS se trouve à l'intérieur d'au moins une zone de non-suivi active.
 * @param {{ latitude?: number, longitude?: number, lat?: number, lng?: number }} coords
 * @param {Array<{ id?: string, name?: string, latitude?: number, longitude?: number, lat?: number, lng?: number, radius: number, enabled?: boolean }>} exclusionZones
 * @returns {boolean} true si le point est dans une zone d'exclusion (et doit être ignoré)
 */
export function isInExclusionZone(coords, exclusionZones = []) {
  const point = normalizeCoords(coords);
  if (!point || !Array.isArray(exclusionZones) || exclusionZones.length === 0) {
    return false;
  }

  return exclusionZones.some((zone) => {
    if (!zone || zone.enabled === false) {
      return false;
    }
    const center = normalizeCoords(zone);
    const radius = Number(zone.radius);
    if (!center || Number.isNaN(radius) || radius <= 0) {
      return false;
    }
    const distance = calculateHaversineDistance(point, center);
    return distance <= radius;
  });
}

/**
 * Convertit une heure ("08:00", "08h30" ou nombre 8) en minutes depuis minuit.
 * @param {string | number} timeValue
 * @returns {number}
 */
export function parseTimeToMinutes(timeValue) {
  if (typeof timeValue === 'number' && !Number.isNaN(timeValue)) {
    return Math.floor(timeValue) * 60;
  }

  if (typeof timeValue === 'string') {
    const cleaned = timeValue.trim().toLowerCase().replace('h', ':');
    const parts = cleaned.split(':');
    const hours = parseInt(parts[0], 10);
    const minutes = parts[1] ? parseInt(parts[1], 10) : 0;

    if (!Number.isNaN(hours) && !Number.isNaN(minutes)) {
      return hours * 60 + minutes;
    }
  }

  return 0;
}

/**
 * Extrait le nombre de minutes depuis minuit pour un Date, timestamp ou chaîne "HH:MM".
 * @param {Date | string | number} now
 * @returns {number}
 */
function extractCurrentMinutes(now) {
  if (now instanceof Date) {
    return now.getHours() * 60 + now.getMinutes();
  }

  if (typeof now === 'string') {
    // Format direct "HH:MM" ou "HHhMM"
    if (/^\d{1,2}[:h]\d{2}$/i.test(now.trim())) {
      return parseTimeToMinutes(now);
    }
    const parsedDate = new Date(now);
    if (!Number.isNaN(parsedDate.getTime())) {
      return parsedDate.getHours() * 60 + parsedDate.getMinutes();
    }
  }

  if (typeof now === 'number') {
    const parsedDate = new Date(now);
    if (!Number.isNaN(parsedDate.getTime())) {
      return parsedDate.getHours() * 60 + parsedDate.getMinutes();
    }
  }

  const fallback = new Date();
  return fallback.getHours() * 60 + fallback.getMinutes();
}

/**
 * Vérifie si l'horaire donné est compris dans la plage horaire active [startHour, endHour].
 * Supporte les plages classiques (ex: 08:00 -> 20:00) et les plages de nuit (ex: 22:00 -> 06:00).
 * @param {Date | string | number} now Date courante, ISO string ou chaîne "HH:MM"
 * @param {string | number} startHour Heure de début (ex: "08:00" ou 8)
 * @param {string | number} endHour Heure de fin (ex: "20:00" ou 20)
 * @returns {boolean}
 */
export function isWithinSchedule(now, startHour = '08:00', endHour = '20:00') {
  const currentMinutes = extractCurrentMinutes(now);
  const startMinutes = parseTimeToMinutes(startHour);
  const endMinutes = parseTimeToMinutes(endHour);

  if (startMinutes === endMinutes) {
    return true;
  }

  if (startMinutes < endMinutes) {
    return currentMinutes >= startMinutes && currentMinutes <= endMinutes;
  }

  // Plage horaire chevauchant minuit (ex: 22:00 -> 06:00)
  return currentMinutes >= startMinutes || currentMinutes <= endMinutes;
}

/**
 * Formate un horodatage ISO en heure lisible "HH:MM".
 * @param {string | number | Date | null} timestamp
 * @returns {string | null}
 */
export function formatTimeHHMM(timestamp) {
  if (!timestamp) {
    return null;
  }
  const date = timestamp instanceof Date ? timestamp : new Date(timestamp);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

/**
 * Extrait la première activité, la dernière activité et la distance totale parcourue
 * à partir d'un tableau de points GPS.
 * @param {Array<{ latitude?: number, longitude?: number, lat?: number, lng?: number, timestamp: string | number | Date }>} points
 * @returns {{
 *   firstActivityAt: string | null,
 *   lastActivityAt: string | null,
 *   firstActivityTime: string | null,
 *   lastActivityTime: string | null,
 *   firstPoint: object | null,
 *   lastPoint: object | null,
 *   totalDistanceMeters: number,
 *   totalDistanceKm: number,
 *   pointCount: number
 * }}
 */
export function getFirstAndLastActivity(points = []) {
  if (!Array.isArray(points) || points.length === 0) {
    return {
      firstActivityAt: null,
      lastActivityAt: null,
      firstActivityTime: null,
      lastActivityTime: null,
      firstPoint: null,
      lastPoint: null,
      totalDistanceMeters: 0,
      totalDistanceKm: 0,
      pointCount: 0,
    };
  }

  const validPoints = points
    .filter((pt) => pt && normalizeCoords(pt) && pt.timestamp !== undefined && pt.timestamp !== null)
    .slice()
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

  if (validPoints.length === 0) {
    return {
      firstActivityAt: null,
      lastActivityAt: null,
      firstActivityTime: null,
      lastActivityTime: null,
      firstPoint: null,
      lastPoint: null,
      totalDistanceMeters: 0,
      totalDistanceKm: 0,
      pointCount: 0,
    };
  }

  let totalDistanceMeters = 0;
  for (let i = 1; i < validPoints.length; i += 1) {
    totalDistanceMeters += calculateHaversineDistance(validPoints[i - 1], validPoints[i]);
  }

  const firstPoint = validPoints[0];
  const lastPoint = validPoints[validPoints.length - 1];

  const firstIso = new Date(firstPoint.timestamp).toISOString();
  const lastIso = new Date(lastPoint.timestamp).toISOString();

  return {
    firstActivityAt: firstIso,
    lastActivityAt: lastIso,
    firstActivityTime: formatTimeHHMM(firstIso),
    lastActivityTime: formatTimeHHMM(lastIso),
    firstPoint,
    lastPoint,
    totalDistanceMeters: Math.round(totalDistanceMeters),
    totalDistanceKm: Number((totalDistanceMeters / 1000).toFixed(2)),
    pointCount: validPoints.length,
  };
}

/**
 * Évalue si un point GPS doit être enregistré selon les règles locales (plage horaire + zones d'exclusion).
 * @param {{ latitude: number, longitude: number, timestamp?: string | number | Date }} point
 * @param {{ startHour?: string, endHour?: string, scheduleEnabled?: boolean, exclusionZones?: Array }} rules
 * @returns {{ allowed: boolean, reason: 'active' | 'out_of_schedule' | 'in_exclusion_zone' }}
 */
export function evaluateLocationPoint(point, rules = {}) {
  const {
    startHour = '08:00',
    endHour = '20:00',
    scheduleEnabled = true,
    exclusionZones = [],
  } = rules;

  const timestamp = point && point.timestamp ? point.timestamp : new Date();

  if (scheduleEnabled && !isWithinSchedule(timestamp, startHour, endHour)) {
    return { allowed: false, reason: 'out_of_schedule' };
  }

  if (isInExclusionZone(point, exclusionZones)) {
    return { allowed: false, reason: 'in_exclusion_zone' };
  }

  return { allowed: true, reason: 'active' };
}
