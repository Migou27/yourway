import AsyncStorage from '@react-native-async-storage/async-storage';
import { getFirstAndLastActivity } from '../../src/utils/trackingFilters';
import { validateRawGpsFix, isVoluntaryBreak, isTotalGpsLoss } from '../../src/utils/locationQuality';
import { refineOrEstimatePoint, buildTrajectorySegments } from '../../src/utils/deadReckoning';
import { prepareTrajectory } from '../../src/utils/replayEngine';
import { processIncomingLocations } from '../../src/services/locationTask';
import { STORAGE_KEYS } from '../../src/services/localStorageService';

describe('Tests Unitaires — Train/TGV, Qualité GPS & Coupures Volontaires', () => {
  let memStore;

  beforeEach(() => {
    memStore = {};
    AsyncStorage.getItem.mockImplementation((k) => Promise.resolve(k in memStore ? memStore[k] : null));
    AsyncStorage.setItem.mockImplementation((k, v) => { memStore[k] = String(v); return Promise.resolve(); });
    AsyncStorage.removeItem.mockImplementation((k) => { delete memStore[k]; return Promise.resolve(); });
  });

  test('1. Train/TGV à 280 km/h : points GPS réguliers acceptés et tracés en trait plein (sans faux pointillés)', () => {
    // 280 km/h ≈ 77.8 m/s -> 622 m en 8 secondes (~0.0056° lat)
    const tgvPoints = [
      { latitude: 48.0000, longitude: 2.3500, accuracy: 18, speed: 77, timestamp: '2026-12-07T08:00:00.000Z' },
      { latitude: 48.0056, longitude: 2.3500, accuracy: 20, speed: 78, timestamp: '2026-12-07T08:00:08.000Z' },
      { latitude: 48.0112, longitude: 2.3500, accuracy: 22, speed: 78, timestamp: '2026-12-07T08:00:16.000Z' },
    ];

    expect(validateRawGpsFix(tgvPoints[1], tgvPoints[0]).valid).toBe(true);
    expect(isTotalGpsLoss(tgvPoints[0], tgvPoints[1])).toBe(false);

    const segments = buildTrajectorySegments(tgvPoints);
    expect(segments.length).toBe(1);
    expect(segments[0].type).toBe('solid');
    expect(segments[0].coordinates.length).toBe(3);

    const prepared = prepareTrajectory(tgvPoints);
    expect(prepared.segIsGap.some(Boolean)).toBe(false);
    expect(getFirstAndLastActivity(tgvPoints).totalDistanceMeters).toBeGreaterThan(1150);
  });

  test('2. Rejette les fixes invalides (accuracy <= 0), antennes relais (> 250 m), timestamps périmés et téléportations', () => {
    const anchor = { latitude: 48.8566, longitude: 2.3522, accuracy: 12, timestamp: '2026-12-07T09:00:00.000Z' };

    expect(refineOrEstimatePoint({ latitude: 48.8570, longitude: 2.3522, accuracy: -1, timestamp: '2026-12-07T09:00:10.000Z' }, [anchor])).toBeNull();
    expect(refineOrEstimatePoint({ latitude: 48.8570, longitude: 2.3522, accuracy: 850, timestamp: '2026-12-07T09:00:10.000Z' }, [anchor])).toBeNull();
    expect(refineOrEstimatePoint({ latitude: 48.8570, longitude: 2.3522, accuracy: 15, timestamp: '2026-12-07T08:59:50.000Z' }, [anchor])).toBeNull();
    // Téléportation de ~5.5 km en 2 secondes (~9900 km/h)
    expect(refineOrEstimatePoint({ latitude: 48.9066, longitude: 2.3522, accuracy: 20, timestamp: '2026-12-07T09:00:02.000Z' }, [anchor])).toBeNull();
  });

  test('3. Coupure volontaire (zone privée / hors horaire / pause) : aucun pointillé et distance non comptée, contrairement à une perte GPS', () => {
    const pointsWithVoluntaryBreak = [
      { latitude: 48.8566, longitude: 2.3522, timestamp: '2026-12-07T09:00:00.000Z' },
      { latitude: 48.8576, longitude: 2.3522, timestamp: '2026-12-07T09:01:00.000Z' },
      // Coupure volontaire de 10 km (zone privée / hors horaire)
      { latitude: 48.9470, longitude: 2.3522, timestamp: '2026-12-07T09:30:00.000Z', breakBefore: true, breakReason: 'in_exclusion_zone' },
      { latitude: 48.9480, longitude: 2.3522, timestamp: '2026-12-07T09:31:00.000Z' },
    ];

    expect(isVoluntaryBreak(pointsWithVoluntaryBreak[1], pointsWithVoluntaryBreak[2])).toBe(true);
    const segments = buildTrajectorySegments(pointsWithVoluntaryBreak);
    expect(segments.length).toBe(2);
    expect(segments.every((s) => s.type === 'solid')).toBe(true);

    const summary = getFirstAndLastActivity(pointsWithVoluntaryBreak);
    expect(summary.totalDistanceMeters).toBeLessThan(350);

    // En revanche, une vraie perte totale de GPS (4 min, 2 km sans breakBefore) -> pointillés
    const tunnelPoints = [
      { latitude: 48.8566, longitude: 2.3522, timestamp: '2026-12-07T10:00:00.000Z' },
      { latitude: 48.8746, longitude: 2.3522, timestamp: '2026-12-07T10:04:00.000Z' },
    ];
    const tunnelSegments = buildTrajectorySegments(tunnelPoints);
    expect(tunnelSegments.length).toBe(1);
    expect(tunnelSegments[0].type).toBe('dashed');
  });

  test('4. processIncomingLocations marque une coupure nette après une zone privée et purge les points estimés obsolètes au retour GPS', async () => {
    await AsyncStorage.setItem(STORAGE_KEYS.TRACKING_ENABLED, 'true');
    await AsyncStorage.setItem(STORAGE_KEYS.NOTIFICATIONS_ENABLED, 'false');
    await AsyncStorage.setItem(STORAGE_KEYS.WEEKLY_SCHEDULE, JSON.stringify({ startHour: '00:00', endHour: '23:59', enabled: true }));
    await AsyncStorage.setItem(STORAGE_KEYS.EXCLUSION_ZONES, JSON.stringify([
      { id: 'z1', name: 'Maison', latitude: 48.8600, longitude: 2.3522, radius: 200, enabled: true },
    ]));

    // 1) Point avant zone privée -> 2) Point dans zone privée (rejeté) -> 3) Point après sortie (breakBefore: true)
    await processIncomingLocations([
      { coords: { latitude: 48.8550, longitude: 2.3522, accuracy: 10 }, timestamp: '2026-12-07T11:00:00.000Z' },
      { coords: { latitude: 48.8600, longitude: 2.3522, accuracy: 10 }, timestamp: '2026-12-07T11:02:00.000Z' },
      { coords: { latitude: 48.8650, longitude: 2.3522, accuracy: 10 }, timestamp: '2026-12-07T11:05:00.000Z' },
    ]);

    // 4) Point estimé hors-ligne qui dérive loin à l'est, puis retour GPS réel au nord -> le point dérivé doit être purgé
    const mapAfter = await processIncomingLocations([
      { coords: { latitude: 48.8650, longitude: 2.3800, accuracy: 90, isEstimated: true }, timestamp: '2026-12-07T11:05:30.000Z' },
      { coords: { latitude: 48.8670, longitude: 2.3522, accuracy: 12 }, timestamp: '2026-12-07T11:06:00.000Z' },
    ]);

    const dayKey = Object.keys(mapAfter)[0];
    const pts = mapAfter[dayKey];
    expect(pts[1].breakBefore).toBe(true);
    expect(pts[1].breakReason).toBe('in_exclusion_zone');
    expect(pts.some((p) => Math.abs(p.longitude - 2.3800) < 0.001)).toBe(false);
  });
});
