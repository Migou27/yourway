const EARTH_RADIUS_METERS = 6371000;
const DAY_KEYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

function toRadians(degrees) { return (degrees * Math.PI) / 180; }

function normalizeCoords(coord) {
  if (!coord || typeof coord !== 'object') return null;
  const latitude = typeof coord.latitude === 'number' ? coord.latitude : coord.lat;
  const longitude = typeof coord.longitude === 'number' ? coord.longitude : coord.lng;
  if (typeof latitude !== 'number' || typeof longitude !== 'number' || Number.isNaN(latitude) || Number.isNaN(longitude)) return null;
  return { latitude, longitude };
}

export function calculateHaversineDistance(coord1, coord2) {
  const c1 = normalizeCoords(coord1);
  const c2 = normalizeCoords(coord2);
  if (!c1 || !c2) return 0;

  const dLat = toRadians(c2.latitude - c1.latitude);
  const dLon = toRadians(c2.longitude - c1.longitude);
  const lat1 = toRadians(c1.latitude);
  const lat2 = toRadians(c2.latitude);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return EARTH_RADIUS_METERS * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function isInExclusionZone(coords, exclusionZones = []) {
  const point = normalizeCoords(coords);
  if (!point || !Array.isArray(exclusionZones) || exclusionZones.length === 0) return false;
  return exclusionZones.some((zone) => {
    if (!zone || zone.enabled === false) return false;
    const center = normalizeCoords(zone);
    const radius = Number(zone.radius);
    if (!center || Number.isNaN(radius) || radius <= 0) return false;
    return calculateHaversineDistance(point, center) <= radius;
  });
}

export function parseTimeToMinutes(timeValue) {
  if (typeof timeValue === 'number' && !Number.isNaN(timeValue)) return Math.floor(timeValue) * 60;
  if (typeof timeValue === 'string') {
    const parts = timeValue.trim().toLowerCase().replace('h', ':').split(':');
    const hours = parseInt(parts[0], 10);
    const minutes = parts[1] ? parseInt(parts[1], 10) : 0;
    if (!Number.isNaN(hours) && !Number.isNaN(minutes)) return hours * 60 + minutes;
  }
  return 0;
}

function extractCurrentMinutes(now) {
  if (now instanceof Date) return now.getHours() * 60 + now.getMinutes();
  if (typeof now === 'string') {
    if (/^\d{1,2}[:h]\d{2}$/i.test(now.trim())) return parseTimeToMinutes(now);
    const parsed = new Date(now);
    if (!Number.isNaN(parsed.getTime())) return parsed.getHours() * 60 + parsed.getMinutes();
  }
  if (typeof now === 'number') {
    const parsed = new Date(now);
    if (!Number.isNaN(parsed.getTime())) return parsed.getHours() * 60 + parsed.getMinutes();
  }
  const fallback = new Date();
  return fallback.getHours() * 60 + fallback.getMinutes();
}

export function isWithinSchedule(now, startHour = '08:00', endHour = '20:00') {
  const currentMinutes = extractCurrentMinutes(now);
  const startMinutes = parseTimeToMinutes(startHour);
  const endMinutes = parseTimeToMinutes(endHour);
  if (startMinutes === endMinutes) return true;
  if (startMinutes < endMinutes) {
    return currentMinutes >= startMinutes && currentMinutes <= endMinutes;
  }
  return currentMinutes >= startMinutes || currentMinutes <= endMinutes;
}

export function getEffectiveDaySchedule(dateOrTime, scheduleConfig = {}) {
  const defaultStart = scheduleConfig.startHour || '08:00';
  const defaultEnd = scheduleConfig.endHour || '20:00';
  const globalEnabled = scheduleConfig.enabled !== false;
  const dateObj =
    dateOrTime instanceof Date
      ? dateOrTime
      : typeof dateOrTime === 'string' && !/^\d{1,2}[:h]\d{2}$/i.test(dateOrTime)
      ? new Date(dateOrTime)
      : new Date();
  const dayIndex = Number.isNaN(dateObj.getTime()) ? new Date().getDay() : dateObj.getDay();
  const dayKey = DAY_KEYS[dayIndex] || 'monday';
  const dayOverride = scheduleConfig.days && scheduleConfig.days[dayKey];

  if (!globalEnabled) {
    return { dayKey, enabled: false, startHour: defaultStart, endHour: defaultEnd, isCustom: false };
  }
  if (dayOverride) {
    if (dayOverride.enabled === false) {
      return {
        dayKey, enabled: false, startHour: dayOverride.startHour || defaultStart,
        endHour: dayOverride.endHour || defaultEnd, isCustom: Boolean(dayOverride.useCustomHours),
      };
    }
    if (dayOverride.useCustomHours) {
      return {
        dayKey, enabled: true, startHour: dayOverride.startHour || defaultStart,
        endHour: dayOverride.endHour || defaultEnd, isCustom: true,
      };
    }
  }
  return { dayKey, enabled: true, startHour: defaultStart, endHour: defaultEnd, isCustom: false };
}

export function isWithinWeeklySchedule(dateOrTime, scheduleConfig = {}) {
  const dayRule = getEffectiveDaySchedule(dateOrTime, scheduleConfig);
  if (!dayRule.enabled) return false;
  return isWithinSchedule(dateOrTime, dayRule.startHour, dayRule.endHour);
}

export function formatTimeHHMM(timestamp) {
  if (!timestamp) return null;
  const date = timestamp instanceof Date ? timestamp : new Date(timestamp);
  if (Number.isNaN(date.getTime())) return null;
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function getFirstAndLastActivity(points = [], pedometerData = null) {
  const hwDist = typeof pedometerData?.distanceMeters === 'number' ? pedometerData.distanceMeters : 0;
  const hwSteps = typeof pedometerData?.steps === 'number' ? pedometerData.steps : 0;
  const isHw = Boolean(pedometerData?.isHardware && hwDist > 0);
  const empty = {
    firstActivityAt: null, lastActivityAt: null, firstActivityTime: null, lastActivityTime: null,
    firstPoint: null, lastPoint: null, totalDistanceMeters: 0, totalDistanceKm: 0,
    walkingDistanceMeters: Math.round(hwDist), walkingDistanceKm: Number((hwDist / 1000).toFixed(2)),
    steps: hwSteps, isHardwarePedometer: isHw, pointCount: 0,
  };
  if (!Array.isArray(points) || points.length === 0) return empty;

  const validPoints = points
    .filter((pt) => pt && normalizeCoords(pt) && pt.timestamp !== undefined && pt.timestamp !== null)
    .slice()
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

  if (validPoints.length === 0) return empty;

  let totalDistanceMeters = 0;
  let gpsWalkingMeters = 0;
  for (let i = 1; i < validPoints.length; i += 1) {
    const p1 = validPoints[i - 1];
    const p2 = validPoints[i];
    const d1 = new Date(p1.timestamp);
    const d2 = new Date(p2.timestamp);
    const sameDay = d1.getFullYear() === d2.getFullYear() && d1.getMonth() === d2.getMonth() && d1.getDate() === d2.getDate();
    if (p2.breakBefore || !sameDay) continue;
    const segDist = calculateHaversineDistance(p1, p2);
    totalDistanceMeters += segDist;
    const dtSec = Math.max(1, Math.abs(d2.getTime() - d1.getTime()) / 1000);
    const speedMs = typeof p2.speed === 'number' && p2.speed > 0 ? p2.speed : segDist / dtSec;
    if (!p2.isTransit && speedMs <= 2.35 && segDist <= 950) gpsWalkingMeters += segDist;
  }

  const walkM = isHw ? Math.round(hwDist) : Math.round(gpsWalkingMeters);
  const firstPoint = validPoints[0];
  const lastPoint = validPoints[validPoints.length - 1];
  const firstIso = new Date(firstPoint.timestamp).toISOString();
  const lastIso = new Date(lastPoint.timestamp).toISOString();

  return {
    firstActivityAt: firstIso, lastActivityAt: lastIso,
    firstActivityTime: formatTimeHHMM(firstIso), lastActivityTime: formatTimeHHMM(lastIso),
    firstPoint, lastPoint,
    totalDistanceMeters: Math.round(totalDistanceMeters),
    totalDistanceKm: Number((totalDistanceMeters / 1000).toFixed(2)),
    walkingDistanceMeters: walkM,
    walkingDistanceKm: Number((walkM / 1000).toFixed(2)),
    steps: isHw ? hwSteps : Math.round(walkM / 0.74),
    isHardwarePedometer: isHw,
    pointCount: validPoints.length,
  };
}

export function evaluateLocationPoint(point, rules = {}) {
  const { startHour = '08:00', endHour = '20:00', scheduleEnabled = true, days = null, exclusionZones = [] } = rules;
  const timestamp = point && point.timestamp ? point.timestamp : new Date();

  if (scheduleEnabled) {
    const withinTime = days
      ? isWithinWeeklySchedule(timestamp, { startHour, endHour, enabled: scheduleEnabled, days })
      : isWithinSchedule(timestamp, startHour, endHour);
    if (!withinTime) return { allowed: false, reason: 'out_of_schedule' };
  }
  if (isInExclusionZone(point, exclusionZones)) {
    return { allowed: false, reason: 'in_exclusion_zone' };
  }
  return { allowed: true, reason: 'active' };
}
