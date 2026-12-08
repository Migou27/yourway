import {
  simplifyCoordinates,
  computeBoundingRegion,
  computeTargetAltitude,
  computeLookAheadCenter,
  smoothCameraState,
  interpolateCameraFlyIn,
  stepCameraFollow,
} from '../../src/utils/mapCameraMath';
import { prepareTrajectory, computeReplayFrame } from '../../src/utils/replayEngine';

describe('Moteur Hero’s Path — caméra adaptative, vitesse & performances', () => {
  test('1. simplifyCoordinates réduit fortement les sommets redondants tout en gardant les extrémités et virages', () => {
    const dense = [];
    for (let i = 0; i <= 200; i += 1) {
      const lat = 48.85 + (i / 200) * 0.05;
      const lng = i < 100 ? 2.30 : 2.30 + ((i - 100) / 100) * 0.05;
      dense.push({ latitude: lat, longitude: lng });
    }
    const simplified = simplifyCoordinates(dense, 0.0001);
    expect(simplified.length).toBeLessThan(15);
    expect(simplified[0]).toEqual(dense[0]);
    expect(simplified[simplified.length - 1]).toEqual(dense[dense.length - 1]);
  });

  test('2. computeTargetAltitude, look-ahead et lissage asymétrique adaptent le zoom marche vs train', () => {
    const walkAlt = computeTargetAltitude(4, 'walk');
    const cityAlt = computeTargetAltitude(45, 'vehicle');
    const trainAlt = computeTargetAltitude(140, 'transit');

    expect(walkAlt).toBeGreaterThanOrEqual(800);
    expect(walkAlt).toBeLessThanOrEqual(1300);
    expect(cityAlt).toBeGreaterThan(walkAlt * 2.5);
    expect(trainAlt).toBeGreaterThan(15000);

    const ahead = computeLookAheadCenter({ latitude: 48.8566, longitude: 2.3522 }, 0, 120, trainAlt);
    expect(ahead.latitude).toBeGreaterThan(48.8566);

    const zoomOut = smoothCameraState({ latitude: 48.85, longitude: 2.35, altitude: 1000 }, { latitude: 48.86, longitude: 2.35, altitude: 11000 });
    const zoomIn = smoothCameraState({ latitude: 48.85, longitude: 2.35, altitude: 11000 }, { latitude: 48.86, longitude: 2.35, altitude: 1000 });
    // En zoom optique (échelle logarithmique), le dézoom est plus rapide que le re-zoom
    expect(Math.log(zoomOut.altitude / 1000)).toBeGreaterThan(Math.log(11000 / zoomIn.altitude));
  });

  test('3. computeBoundingRegion encadre correctement un trajet multi-villes Vernon → Paris', () => {
    const region = computeBoundingRegion([
      { latitude: 49.0912, longitude: 1.4846 },
      { latitude: 48.8762, longitude: 2.3253 },
    ]);
    expect(region).not.toBeNull();
    expect(region.latitude).toBeCloseTo(48.9837, 3);
    expect(region.spanMeters).toBeGreaterThan(60000);
    expect(region.fitCoordinates).toHaveLength(2);
  });

  test('4. prepareTrajectory & computeReplayFrame équilibrent marche/train et pré-calculent les segments', () => {
    const t0 = new Date('2026-12-07T07:30:00.000Z').getTime();
    const walkAndTrain = [
      // ~600m à pied à Vernon (points GPS réalistes toutes les 60s)
      { latitude: 49.086, longitude: 1.484, timestamp: new Date(t0).toISOString(), label: 'Départ Vernon' },
      { latitude: 49.087, longitude: 1.484, timestamp: new Date(t0 + 60000).toISOString() },
      { latitude: 49.088, longitude: 1.484, timestamp: new Date(t0 + 2 * 60000).toISOString() },
      { latitude: 49.089, longitude: 1.484, timestamp: new Date(t0 + 3 * 60000).toISOString() },
      { latitude: 49.091, longitude: 1.484, timestamp: new Date(t0 + 4 * 60000).toISOString(), label: 'Gare Vernon' },
      // 75 km en train Nomad (~50 min)
      { latitude: 49.010, longitude: 1.780, timestamp: new Date(t0 + 28 * 60000).toISOString(), isTransit: true, transitLine: 'Nomad Normandie' },
      { latitude: 48.940, longitude: 2.050, timestamp: new Date(t0 + 44 * 60000).toISOString(), isTransit: true, transitLine: 'Nomad Normandie' },
      { latitude: 48.876, longitude: 2.325, timestamp: new Date(t0 + 60 * 60000).toISOString(), isTransit: true, transitLine: 'Nomad Normandie', label: 'Paris Saint-Lazare' },
    ];

    const prepared = prepareTrajectory(walkAndTrain);
    expect(prepared.recommendedDurationSec).toBeGreaterThanOrEqual(24);
    expect(prepared.precomputedSegments.some((s) => s.type === 'walk')).toBe(true);
    expect(prepared.precomputedSegments.some((s) => s.type === 'transit')).toBe(true);

    // À 5% du scrubber, on est encore sur la phase marche (non écrasée par les 75 km de train)
    const earlyFrame = computeReplayFrame(prepared, 0.05);
    expect(earlyFrame.transportMode).toBe('walk');
    expect(earlyFrame.activeSegments.length).toBeGreaterThan(0);

    // Au milieu du trajet, on est dans le train Nomad avec vitesse élevée
    const midFrame = computeReplayFrame(prepared, 0.6);
    expect(midFrame.transportMode).toBe('transit');
    expect(midFrame.speedKmh).toBeGreaterThan(60);
    expect(midFrame.activeSegments.length).toBeGreaterThanOrEqual(2);
  });

  test('5. interpolateCameraFlyIn et stepCameraFollow assurent un zoom log et un suivi 60 fps sans à-coups', () => {
    const overviewCam = { latitude: 48.98, longitude: 1.90, altitude: 100000 };
    const startCam = { latitude: 49.086, longitude: 1.484, altitude: 1000 };

    const atStart = interpolateCameraFlyIn(overviewCam, startCam, 0);
    const atHalf = interpolateCameraFlyIn(overviewCam, startCam, 0.5);
    const atEnd = interpolateCameraFlyIn(overviewCam, startCam, 1);

    expect(atStart.altitude).toBe(100000);
    // À mi-chemin en espace logarithmique entre 100 000 m et 1 000 m, on est à ~10 000 m (et non 50 500 m linéaire)
    expect(atHalf.altitude).toBeCloseTo(10000, -2);
    expect(atEnd).toEqual(startCam);

    // Suivi continu 60 fps : monotone, progressif, et dead-zone calme sur micro-mouvements
    const calmBase = { latitude: 49.086, longitude: 1.484, altitude: 1150 };
    // Micro-déplacement GPS (~25 m) dans la dead-zone (~98 m) => la caméra reste parfaitement immobile
    const microMove = stepCameraFollow(calmBase, { latitude: 49.08622, longitude: 1.484, altitude: 1150 }, 0.016, true);
    expect(microMove.latitude).toBe(calmBase.latitude);
    expect(microMove.longitude).toBe(calmBase.longitude);

    // Grand déplacement (~600 m) hors dead-zone => glissement doux et garde-fou central (ne sort jamais du cadre)
    const step1 = stepCameraFollow({ latitude: 49.086, longitude: 1.484, altitude: 1150 }, { latitude: 49.092, longitude: 1.49, altitude: 20000 }, 0.016, true);
    const step2 = stepCameraFollow(step1, { latitude: 49.092, longitude: 1.49, altitude: 20000 }, 0.016, true);
    expect(step1.latitude).toBeGreaterThan(49.086);
    expect(step2.latitude).toBeGreaterThanOrEqual(step1.latitude);
    expect(step2.altitude).toBeGreaterThan(step1.altitude);
  });

  test('6. La vitesse visuelle reste constante quelle que soit la densité des points GPS', () => {
    const t0 = new Date('2026-12-08T08:00:00.000Z').getTime();
    // 200 m découpés en 10 segments de 20 m vs 200 m en 1 seul segment (même allure ~5 km/h)
    const dense = [];
    for (let i = 0; i <= 10; i += 1) {
      dense.push({ latitude: 48.85 + i * 0.00018, longitude: 2.35, timestamp: new Date(t0 + i * 14000).toISOString() });
    }
    const sparse = [
      { latitude: 48.85, longitude: 2.35, timestamp: new Date(t0).toISOString() },
      { latitude: 48.8518, longitude: 2.35, timestamp: new Date(t0 + 140000).toISOString() },
    ];
    const pDense = prepareTrajectory(dense);
    const pSparse = prepareTrajectory(sparse);
    // Le poids total doit être quasi identique (< 5% d'écart) malgré 10x plus de points
    expect(Math.abs(pDense.totalWeight - pSparse.totalWeight) / pSparse.totalWeight).toBeLessThan(0.05);
  });
});
