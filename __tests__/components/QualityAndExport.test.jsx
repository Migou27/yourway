import React from 'react';
import { Text } from 'react-native';
import { render, fireEvent } from '@testing-library/react-native';
import AppErrorBoundary from '../../src/components/AppErrorBoundary';
import FloatingGlassTabBar from '../../src/components/FloatingGlassTabBar';
import TransitStationSelectorView from '../../src/components/TransitStationSelectorView';
import FavoriteTransitManager from '../../src/components/FavoriteTransitManager';
import { ThemeProvider } from '../../src/context/ThemeContext';
import { buildGpxDocument } from '../../src/services/tripExportService';

function CrashingChild({ shouldCrash }) {
  if (shouldCrash) throw new Error('Crash simulé M2');
  return <Text>Contenu sain</Text>;
}

describe('Qualité & Export YourWay — ErrorBoundary + GPX', () => {
  test('AppErrorBoundary intercepte une erreur de rendu et affiche le bouton Recharger', () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const onReset = jest.fn();
    const { getByTestId, getByText } = render(
      <AppErrorBoundary onReset={onReset}>
        <CrashingChild shouldCrash={true} />
      </AppErrorBoundary>
    );

    expect(getByTestId('app-error-boundary')).toBeTruthy();
    expect(getByText('Crash simulé M2')).toBeTruthy();
    fireEvent.press(getByTestId('error-boundary-retry-btn'));
    expect(onReset).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });

  test('buildGpxDocument génère une trace GPX 1.1 valide avec coordonnées et horodatages', () => {
    const gpx = buildGpxDocument('2026-12-06', [
      { latitude: 48.8566, longitude: 2.3522, timestamp: '2026-12-06T08:15:00.000Z', label: 'Châtelet' },
    ]);
    expect(gpx).toContain('<gpx version="1.1"');
    expect(gpx).toContain('lat="48.856600" lon="2.352200"');
    expect(gpx).toContain('<name>Châtelet</name>');
  });

  test('TransitStationSelectorView ne plante pas si toStation devient null alors que previewRoute existe encore', () => {
    const stationA = { id: 'a', name: 'Auber', latitude: 48.8724, longitude: 2.3289 };
    const { getByText } = render(
      <ThemeProvider>
        <TransitStationSelectorView
          networkTab="urban"
          selectedLine={{ id: 'rera', code: 'A', name: 'RER A', color: '#E3051C' }}
          activeSlot="to"
          onSelectSlot={jest.fn()}
          fromStation={stationA}
          toStation={null}
          onSwapStations={jest.fn()}
          stationQuery=""
          onChangeStationQuery={jest.fn()}
          loadingStations={false}
          filteredStations={[stationA]}
          onPickStation={jest.fn()}
          computingRoute={false}
          previewRoute={{ distanceKm: 9.6, orderedStations: [stationA], pathCoords: [stationA, { latitude: 48.84, longitude: 2.43 }] }}
          onSave={jest.fn()}
        />
      </ThemeProvider>
    );
    expect(getByText('RER A')).toBeTruthy();
  });

  test('FloatingGlassTabBar navigue via navigateToTab/emitter (Expo Router 58 sans prop navigation)', () => {
    const navigateToTab = jest.fn();
    const emit = jest.fn(() => ({ defaultPrevented: false }));
    const state = {
      index: 0,
      routes: [
        { key: 'index-1', name: 'index' },
        { key: 'activity-2', name: 'activity' },
        { key: 'rules-3', name: 'rules' },
        { key: 'settings-4', name: 'settings' },
      ],
    };
    const descriptors = {
      'index-1': { options: { title: 'Accueil' } },
      'activity-2': { options: { title: 'Mon activité' } },
      'rules-3': { options: { title: 'Règles' } },
      'settings-4': { options: { title: 'Paramètres' } },
    };
    const { getByTestId } = render(
      <ThemeProvider>
        <FloatingGlassTabBar
          state={state}
          descriptors={descriptors}
          emitter={{ emit }}
          navigateToTab={navigateToTab}
          insets={{ bottom: 34 }}
        />
      </ThemeProvider>
    );
    fireEvent.press(getByTestId('floating-tab-activity'));
    expect(emit).toHaveBeenCalledWith({ type: 'tabPress', target: 'activity-2', canPreventDefault: true });
    expect(navigateToTab).toHaveBeenCalledWith('activity-2');
  });

  test('FavoriteTransitManager ouvre la carte du trajet enregistré au clic et la ferme proprement', () => {
    const sampleRoute = {
      id: 'route-nomad-1', lineCode: 'SNCF', lineName: 'Train SNCF (TGV / TER)', lineColor: '#0088CE',
      fromStationName: 'Vernon - Giverny', toStationName: 'Paris Saint-Lazare',
      distanceKm: 80, expectedDurationMin: 50, stationCount: 2, enabled: true,
      stations: [
        { id: 'v', name: 'Vernon - Giverny', latitude: 49.0912, longitude: 1.4785 },
        { id: 'p', name: 'Paris Saint-Lazare', latitude: 48.8763, longitude: 2.3254 },
      ],
      pathCoords: [
        { latitude: 49.0912, longitude: 1.4785 },
        { latitude: 48.9896, longitude: 1.7032 },
        { latitude: 48.8763, longitude: 2.3254 },
      ],
    };
    const { getByTestId, queryByTestId, getByText } = render(
      <ThemeProvider>
        <FavoriteTransitManager routes={[sampleRoute]} isAuthenticated={true} onAddRoute={jest.fn()} onDeleteRoute={jest.fn()} onToggleRoute={jest.fn()} />
      </ThemeProvider>
    );
    expect(queryByTestId('favorite-route-preview-modal')).toBeNull();
    fireEvent.press(getByTestId('favorite-route-item-route-nomad-1'));
    expect(getByTestId('favorite-route-preview-modal')).toBeTruthy();
    expect(getByTestId('mock-map-view')).toBeTruthy();
    expect(getByText('80 km')).toBeTruthy();
    expect(getByText('~50 min')).toBeTruthy();
    fireEvent.press(getByTestId('close-route-preview-btn'));
    expect(queryByTestId('favorite-route-preview-modal')).toBeNull();
  });
});
