import {
  calculateHaversineDistance,
  isInExclusionZone,
  isWithinSchedule,
  getFirstAndLastActivity,
} from '../../src/utils/trackingFilters';
import {
  bridgeShortSignalGap,
  buildTrajectorySegments,
  estimateNextDeadReckoningPoint,
  isMeaningfulDisplacement,
} from '../../src/utils/deadReckoning';
import { matchAndApplyTransitRoute } from '../../src/utils/transitMatcher';
import { FALLBACK_TRANSIT_LINES, buildRouteBetweenStations } from '../../src/services/transitService';
import { deriveVaultKey, encryptPayload, decryptPayload } from '../../src/utils/cryptoVault';

describe('Tests Unitaires YourWay — trackingFilters.js (Barème Master 2)', () => {
  // Test Unitaire 1 : Haversine & exclusion de zone
  test('1. calculateHaversineDistance & isInExclusionZone : rejette un point à ~150m du centre d’une zone de rayon 200m', () => {
    const zoneCenter = { latitude: 48.8566, longitude: 2.3522 };
    // Décalage d'environ +0.00135 degré de latitude (~150 mètres au nord)
    const pointAt150m = { latitude: 48.85795, longitude: 2.3522 };
    // Décalage d'environ +0.0030 degré de latitude (~333 mètres au nord)
    const pointAt333m = { latitude: 48.8596, longitude: 2.3522 };

    const distance150 = calculateHaversineDistance(zoneCenter, pointAt150m);
    expect(distance150).toBeGreaterThan(135);
    expect(distance150).toBeLessThan(165);

    const exclusionZones = [
      {
        id: 'zone-domicile',
        name: 'Domicile',
        latitude: zoneCenter.latitude,
        longitude: zoneCenter.longitude,
        radius: 200,
        enabled: true,
      },
    ];

    // Le point à ~150m est bien dans la zone de 200m -> rejeté (true)
    expect(isInExclusionZone(pointAt150m, exclusionZones)).toBe(true);
    // Le point à ~333m est en dehors de la zone de 200m -> autorisé (false)
    expect(isInExclusionZone(pointAt333m, exclusionZones)).toBe(false);
  });

  // Test Unitaire 2 : Plage horaire active
  test('2. isWithinSchedule : rejette un point à 22h30 si la plage horaire est 08h00-20h00 et accepte un point à 14h15', () => {
    const startHour = '08:00';
    const endHour = '20:00';

    expect(isWithinSchedule('22:30', startHour, endHour)).toBe(false);
    expect(isWithinSchedule('07:59', startHour, endHour)).toBe(false);
    expect(isWithinSchedule('14:15', startHour, endHour)).toBe(true);
    expect(isWithinSchedule('08:00', startHour, endHour)).toBe(true);
    expect(isWithinSchedule('20:00', startHour, endHour)).toBe(true);
  });

  // Test Unitaire 3 : Première activité, dernière activité et distance totale
  test('3. getFirstAndLastActivity : extrait correctement les bornes horaires et la distance totale d’un tableau de points GPS', () => {
    const rawPoints = [
      {
        latitude: 48.8606,
        longitude: 2.3376,
        timestamp: '2026-11-15T12:30:00.000Z',
      },
      {
        latitude: 48.8566,
        longitude: 2.3522,
        timestamp: '2026-11-15T08:15:00.000Z',
      },
      {
        latitude: 48.8738,
        longitude: 2.295,
        timestamp: '2026-11-15T18:45:00.000Z',
      },
    ];

    const summary = getFirstAndLastActivity(rawPoints);

    expect(summary.pointCount).toBe(3);
    expect(summary.firstActivityAt).toBe('2026-11-15T08:15:00.000Z');
    expect(summary.lastActivityAt).toBe('2026-11-15T18:45:00.000Z');
    expect(summary.totalDistanceMeters).toBeGreaterThan(4000);
    expect(summary.totalDistanceKm).toBeGreaterThan(4);
  });

  // Test Unitaire 4 : Dead Reckoning & segmentation pointillés en cas de trou GPS
  test('4. bridgeShortSignalGap & buildTrajectorySegments : estime les points manquants sur court délai et passe en pointillés sur les grands trous GPS', () => {
    const history = [
      { latitude: 48.8566, longitude: 2.3522, timestamp: '2026-11-16T09:00:00.000Z' },
      { latitude: 48.8570, longitude: 2.3522, timestamp: '2026-11-16T09:00:30.000Z' },
    ];
    const nextAfterShortLoss = {
      latitude: 48.8582,
      longitude: 2.3522,
      timestamp: '2026-11-16T09:01:45.000Z',
    };

    const estimated = bridgeShortSignalGap(history, nextAfterShortLoss);
    expect(estimated.length).toBeGreaterThan(0);
    expect(estimated[0].isEstimated).toBe(true);

    // Extrapolation hors-ligne (mode avion / transports sans speed/heading natifs)
    const drPoint = estimateNextDeadReckoningPoint(
      history,
      new Date('2026-11-16T09:00:45.000Z').getTime(),
      1
    );
    expect(drPoint).not.toBeNull();
    expect(drPoint.isEstimated).toBe(true);
    expect(drPoint.latitude).toBeGreaterThan(48.8570);

    // Grand saut de 1.5 km après 20 minutes d'inactivité -> segment 'dashed'
    const farPoint = {
      latitude: 48.8720,
      longitude: 2.3522,
      timestamp: '2026-11-16T09:25:00.000Z',
    };
    const segments = buildTrajectorySegments([...history, farPoint]);
    expect(segments.some((s) => s.type === 'solid')).toBe(true);
    expect(segments.some((s) => s.type === 'dashed')).toBe(true);
  });

  // Test Unitaire 5 : Détection d'un trajet favori (Transports) & remplacement des points estimés
  test('5. matchAndApplyTransitRoute : détecte un trajet RER A et remplace les points estimés par le vrai tracé de la ligne', () => {
    const rerA = FALLBACK_TRANSIT_LINES[0];
    const favoriteRoutes = [
      {
        id: 'fav-rera',
        lineName: rerA.name,
        lineCode: rerA.code,
        enabled: true,
        stations: rerA.stations,
      },
    ];

    // Départ à La Défense + 1 point extrapolé par Dead Reckoning sous terre
    const dayPoints = [
      { latitude: 48.8918, longitude: 2.2379, timestamp: '2026-11-16T08:10:00.000Z', isEstimated: false },
      { latitude: 48.8900, longitude: 2.2450, timestamp: '2026-11-16T08:11:00.000Z', isEstimated: true },
    ];
    // Sortie à Châtelet - Les Halles 12 minutes plus tard
    const exitPoint = {
      latitude: 48.8617,
      longitude: 2.3470,
      timestamp: '2026-11-16T08:22:00.000Z',
      isEstimated: false,
    };

    const result = matchAndApplyTransitRoute(dayPoints, exitPoint, favoriteRoutes);
    expect(result.matched).toBe(true);
    expect(result.fromStation.name).toBe('La Défense');
    expect(result.toStation.name).toBe('Châtelet - Les Halles');
    // Le point estimé a été supprimé et remplacé par les points réels de la ligne RER A
    expect(dayPoints.some((p) => p.isEstimated)).toBe(false);
    expect(dayPoints.filter((p) => p.isTransit).length).toBeGreaterThan(3);

    // Vérification du graphe ferroviaire (Dijkstra) entre Auber et Vincennes (5 arrêts, ~9-11 km)
    const auber = rerA.stations.find((s) => s.name === 'Auber');
    const vincennes = rerA.stations.find((s) => s.name === 'Vincennes');
    const segments = [];
    for (let i = 1; i < rerA.stations.length; i += 1) {
      segments.push([rerA.stations[i - 1], rerA.stations[i]]);
    }
    // Même si la liste des stations de l'API est dans le désordre et comporte d'autres branches
    const shuffledStations = [...rerA.stations].reverse();
    const built = buildRouteBetweenStations(shuffledStations, auber, vincennes, segments);
    expect(built.orderedStations.length).toBe(5);
    expect(built.distanceKm).toBeGreaterThan(7);
    expect(built.distanceKm).toBeLessThan(15);
  });

  // Test Unitaire 6 : Chiffrement E2EE Zero-Knowledge côté client (cryptoVault.js)
  test('6. deriveVaultKey, encryptPayload & decryptPayload : chiffre un trajet en yw1:... illisible en BDD et vérifie le HMAC', () => {
    const keyA = deriveVaultKey('SecretPass2026!', 'alex@yourway.app', 64);
    const keyB = deriveVaultKey('AutreMotDePasse!', 'alex@yourway.app', 64);
    const sampleTrip = {
      date: '2026-11-20',
      totalDistanceKm: 12.4,
      points: [{ latitude: 48.8566, longitude: 2.3522, timestamp: '2026-11-20T08:15:00.000Z' }],
    };

    const encrypted = encryptPayload(sampleTrip, keyA);
    expect(encrypted.startsWith('yw1:')).toBe(true);
    expect(encrypted.includes('48.8566')).toBe(false);

    const decrypted = decryptPayload(encrypted, keyA);
    expect(decrypted).toEqual(sampleTrip);

    // Une mauvaise clé ou une altération en base doit lever une erreur d'intégrité HMAC
    expect(() => decryptPayload(encrypted, keyB)).toThrow(/HMAC/);

    // Filtre anti-immobilité : rejette le bruit GPS statique (< 12m), accepte un vrai déplacement
    const origin = { latitude: 48.8566, longitude: 2.3522, accuracy: 10 };
    expect(isMeaningfulDisplacement(origin, { latitude: 48.85663, longitude: 2.35221, accuracy: 12 })).toBe(false);
    expect(isMeaningfulDisplacement(origin, { latitude: 48.8569, longitude: 2.3522, accuracy: 12 })).toBe(true);
  });
});
