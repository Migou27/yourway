import AsyncStorage from '@react-native-async-storage/async-storage';
import { getFirstAndLastActivity } from '../../src/utils/trackingFilters';
import { validateRawGpsFix, isVoluntaryBreak, isTotalGpsLoss, sanitizeDailyTripsMap } from '../../src/utils/locationQuality';
import { refineOrEstimatePoint, buildTrajectorySegments } from '../../src/utils/deadReckoning';
import { prepareTrajectory } from '../../src/utils/replayEngine';
import { matchAndApplyTransitRoute } from '../../src/utils/transitMatcher';
import { estimateTheoreticalDurationMin, FALLBACK_TRANSIT_LINES } from '../../src/services/transitService';
import { processIncomingLocations } from '../../src/services/locationTask';
import * as notificationService from '../../src/services/notificationService';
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

  test('5. Rejette Null Island (0, 0), purge le stockage corrompu et bloque un rebond Wi-Fi vers la gare de départ', () => {
    const vernon = { latitude: 49.0912, longitude: 1.4785, accuracy: 15, timestamp: '2026-12-07T07:40:00.000Z' };
    const mantes = { latitude: 48.9896, longitude: 1.7032, accuracy: 18, timestamp: '2026-12-07T08:00:00.000Z' };

    // Null Island (0, 0) strictement rejeté
    expect(validateRawGpsFix({ latitude: 0, longitude: 0, timestamp: '2026-12-07T08:05:00.000Z' }, mantes).valid).toBe(false);
    const cleaned = sanitizeDailyTripsMap({ '2026-12-07': [vernon, { latitude: 0, longitude: 0, timestamp: '2026-12-07T08:01:00.000Z' }, mantes] });
    expect(cleaned['2026-12-07'].length).toBe(2);

    // Rebond Wi-Fi train vers Vernon 30s après Mantes -> rejeté (wifi_snapback ou impossible_jump)
    const wifiBounce = { latitude: 49.0915, longitude: 1.4788, accuracy: 45, speed: 0, timestamp: '2026-12-07T08:00:30.000Z' };
    expect(validateRawGpsFix(wifiBounce, mantes, [vernon, mantes]).valid).toBe(false);
  });

  test('6. Nomad Vernon -> Paris Saint-Lazare (~50 min) : détecté malgré perte GPS ou points bruités et durée théorique validée', () => {
    const vernonSt = { id: 'sncf-vernon', name: 'Vernon - Giverny', latitude: 49.0912, longitude: 1.4785 };
    const stLazare = { id: 'sncf-psl', name: 'Paris Saint-Lazare', latitude: 48.8763, longitude: 2.3254 };
    const expectedMin = estimateTheoreticalDurationMin(80, 'Train', 3060);
    expect(expectedMin).toBeGreaterThanOrEqual(45);
    expect(expectedMin).toBeLessThanOrEqual(58);

    const nomadRoute = {
      id: 'fav-nomad', lineName: 'Train Nomad (Vernon - Paris)', lineMode: 'Train', enabled: true,
      distanceKm: 80, expectedDurationMin: expectedMin,
      stations: [vernonSt, stLazare],
      pathCoords: [
        { latitude: 49.0912, longitude: 1.4785, stationName: 'Vernon - Giverny' },
        { latitude: 49.0400, longitude: 1.5900, stationName: 'Bonnières' },
        { latitude: 48.9896, longitude: 1.7032, stationName: 'Mantes-la-Jolie' },
        { latitude: 48.9320, longitude: 2.0400, stationName: 'Poissy' },
        { latitude: 48.8763, longitude: 2.3254, stationName: 'Paris Saint-Lazare' },
      ],
    };

    // Départ à 500 m de Vernon + 1 point GPS intermédiaire imprécis -> arrivée à 500 m de St-Lazare 52 min plus tard
    const dayPoints = [
      { latitude: 49.0950, longitude: 1.4785, accuracy: 20, timestamp: '2026-12-07T07:40:00.000Z', isEstimated: false },
      { latitude: 48.9910, longitude: 1.7050, accuracy: 95, timestamp: '2026-12-07T08:02:00.000Z', isEstimated: false },
    ];
    const arrival = { latitude: 48.8805, longitude: 2.3254, accuracy: 20, timestamp: '2026-12-07T08:32:00.000Z', isEstimated: false };

    const res = matchAndApplyTransitRoute(dayPoints, arrival, [nomadRoute]);
    expect(res.matched).toBe(true);
    expect(res.fromStation.name).toBe('Vernon - Giverny');
    expect(res.toStation.name).toBe('Paris Saint-Lazare');
    expect(dayPoints.filter((p) => p.isTransit).length).toBeGreaterThanOrEqual(4);

    // Un point suivant en marchant dans la gare d'arrivée ne doit PAS redéclencher le match ni une nouvelle notif
    dayPoints.push(arrival);
    const walkInStation = { latitude: 48.8808, longitude: 2.3256, accuracy: 15, timestamp: '2026-12-07T08:32:30.000Z', isEstimated: false };
    expect(matchAndApplyTransitRoute(dayPoints, walkInStation, [nomadRoute]).matched).toBe(false);

    // Trajet trop long hors fenêtre (ex: 4h30 pour un trajet théorique de 51 min) -> rejeté
    const tooSlow = [{ latitude: 49.0912, longitude: 1.4785, accuracy: 15, timestamp: '2026-12-07T07:00:00.000Z' }];
    const lateArr = { latitude: 48.8763, longitude: 2.3254, accuracy: 15, timestamp: '2026-12-07T11:30:00.000Z' };
    expect(matchAndApplyTransitRoute(tooSlow, lateArr, [nomadRoute]).matched).toBe(false);
  });

  test('7. Transilien L (Saint-Lazare -> Nanterre Université) : 0 notif aux stations intermédiaires, 1 seule notif à l’arrivée finale', async () => {
    const lineL = FALLBACK_TRANSIT_LINES.find((l) => l.code === 'L');
    const notifSpy = jest.spyOn(notificationService, 'sendLocalTrackingNotification').mockResolvedValue();
    await AsyncStorage.setItem(STORAGE_KEYS.TRACKING_ENABLED, 'true');
    await AsyncStorage.setItem(STORAGE_KEYS.NOTIFICATIONS_ENABLED, 'true');
    await AsyncStorage.setItem(STORAGE_KEYS.WEEKLY_SCHEDULE, JSON.stringify({ startHour: '00:00', endHour: '23:59', enabled: true }));
    await AsyncStorage.setItem(STORAGE_KEYS.FAVORITE_ROUTES, JSON.stringify([{
      id: 'fav-l', lineName: lineL.name, lineCode: 'L', lineMode: 'Train', enabled: true, distanceKm: 11, expectedDurationMin: 16,
      fromStationName: lineL.stations[0].name, toStationName: lineL.stations[lineL.stations.length - 1].name, stations: lineL.stations,
    }]));

    // Passage par Saint-Lazare, Pont Cardinet, Clichy, Asnières, Bécon (intermédiaires) -> 0 notif
    for (let i = 0; i < 5; i += 1) {
      const st = lineL.stations[i];
      await processIncomingLocations([{ coords: { latitude: st.latitude, longitude: st.longitude, accuracy: 15 }, timestamp: `2026-12-07T08:${String(40 + i * 2).padStart(2, '0')}:00.000Z` }]);
    }
    expect(notifSpy).toHaveBeenCalledTimes(0);

    // Arrivée finale à Nanterre Université + marche sur le quai -> 1 seule notif au total
    const nanterre = lineL.stations[lineL.stations.length - 1];
    await processIncomingLocations([{ coords: { latitude: nanterre.latitude, longitude: nanterre.longitude, accuracy: 15 }, timestamp: '2026-12-07T08:56:00.000Z' }]);
    await processIncomingLocations([{ coords: { latitude: nanterre.latitude + 0.0003, longitude: nanterre.longitude, accuracy: 15 }, timestamp: '2026-12-07T08:57:00.000Z' }]);
    expect(notifSpy).toHaveBeenCalledTimes(1);
    expect(notifSpy).toHaveBeenCalledWith('Trajet transport terminé', expect.stringContaining('Nanterre Université'), '/(tabs)/activity');
    notifSpy.mockRestore();
  });
});
