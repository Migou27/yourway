import AsyncStorage from '@react-native-async-storage/async-storage';
import { processIncomingLocations } from '../../src/services/locationTask';
import { STORAGE_KEYS } from '../../src/services/localStorageService';
import { FALLBACK_TRANSIT_LINES } from '../../src/services/transitService';

describe('Fin de transport — anti-complétion prématurée et anti-doublon à quai', () => {
  let memStore;

  beforeEach(async () => {
    memStore = {};
    AsyncStorage.getItem.mockImplementation((k) => Promise.resolve(k in memStore ? memStore[k] : null));
    AsyncStorage.setItem.mockImplementation((k, v) => { memStore[k] = String(v); return Promise.resolve(); });
    AsyncStorage.removeItem.mockImplementation((k) => { delete memStore[k]; return Promise.resolve(); });

    const lineL = FALLBACK_TRANSIT_LINES.find((l) => l.code === 'L');
    await AsyncStorage.setItem(STORAGE_KEYS.TRACKING_ENABLED, 'true');
    await AsyncStorage.setItem(STORAGE_KEYS.NOTIFICATIONS_ENABLED, 'false');
    await AsyncStorage.setItem(STORAGE_KEYS.WEEKLY_SCHEDULE, JSON.stringify({ startHour: '00:00', endHour: '23:59', enabled: true }));
    await AsyncStorage.setItem(STORAGE_KEYS.FAVORITE_ROUTES, JSON.stringify([{
      id: 'fav-l', lineName: lineL.name, lineCode: 'L', lineMode: 'Train', enabled: true,
      distanceKm: 11, expectedDurationMin: 16,
      fromStationName: lineL.stations[0].name,
      toStationName: lineL.stations[lineL.stations.length - 1].name,
      stations: lineL.stations,
    }]));
  });

  test('n’auto-complète pas un train roulant encore à 450 m, évite l’aller-retour et ignore le freinage à quai', async () => {
    const lineL = FALLBACK_TRANSIT_LINES.find((l) => l.code === 'L');
    const stLazare = lineL.stations[0];
    const nanterre = lineL.stations[lineL.stations.length - 1];

    // 1) Départ à Saint-Lazare + progression continue
    await processIncomingLocations([
      { coords: { latitude: stLazare.latitude, longitude: stLazare.longitude, accuracy: 12, speed: 1 }, timestamp: '2026-12-08T08:00:00.000Z' },
      { coords: { latitude: lineL.stations[3].latitude, longitude: lineL.stations[3].longitude, accuracy: 15, speed: 18 }, timestamp: '2026-12-08T08:09:00.000Z' },
      { coords: { latitude: lineL.stations[5].latitude, longitude: lineL.stations[5].longitude, accuracy: 15, speed: 16 }, timestamp: '2026-12-08T08:13:00.000Z' },
    ]);

    // 2) Train encore en approche rapide (50 km/h = 14 m/s) à ~450 m avant Nanterre -> NE doit PAS encore finaliser
    const beforeArrival = await processIncomingLocations([
      { coords: { latitude: nanterre.latitude, longitude: nanterre.longitude + 0.0062, accuracy: 15, speed: 14 }, timestamp: '2026-12-08T08:14:20.000Z' },
    ]);
    const dayKey = Object.keys(beforeArrival)[0];
    expect(beforeArrival[dayKey].some((p) => p.transitCompleted)).toBe(false);

    // 3) Arrivée réelle en ralentissant à ~110 m de la gare -> auto-complétion finale propre sans point brut en aller-retour
    const atArrival = await processIncomingLocations([
      { coords: { latitude: nanterre.latitude, longitude: nanterre.longitude + 0.0014, accuracy: 12, speed: 2.5 }, timestamp: '2026-12-08T08:15:10.000Z' },
    ]);
    const ptsAfterArrival = atArrival[dayKey];
    expect(ptsAfterArrival[ptsAfterArrival.length - 1].transitCompleted).toBe(true);
    const countAtArrival = ptsAfterArrival.length;

    // 4) Freinage résiduel sur le quai 15 s plus tard (~50 m de la gare) -> filtré (0 doublon ajouté)
    await processIncomingLocations([
      { coords: { latitude: nanterre.latitude, longitude: nanterre.longitude + 0.0006, accuracy: 12, speed: 4.5 }, timestamp: '2026-12-08T08:15:25.000Z' },
    ]);
    const storedAfterQuay = JSON.parse(memStore[STORAGE_KEYS.DAILY_TRIPS_MAP])[dayKey];
    expect(storedAfterQuay.length).toBe(countAtArrival);

    // 5) Sortie de la gare à pied (~320 m au-delà) -> reprise normale du suivi marche
    const afterWalkOut = await processIncomingLocations([
      { coords: { latitude: nanterre.latitude - 0.0029, longitude: nanterre.longitude, accuracy: 10, speed: 1.4 }, timestamp: '2026-12-08T08:17:00.000Z' },
    ]);
    const lastWalkPt = afterWalkOut[dayKey][afterWalkOut[dayKey].length - 1];
    expect(afterWalkOut[dayKey].length).toBeGreaterThan(countAtArrival);
    expect(lastWalkPt.isTransit).toBeFalsy();
    expect(lastWalkPt.latitude).toBeCloseTo(nanterre.latitude - 0.0029, 4);
  });
});
