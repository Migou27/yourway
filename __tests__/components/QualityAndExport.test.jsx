import React from 'react';
import { Text } from 'react-native';
import { render, fireEvent } from '@testing-library/react-native';
import AppErrorBoundary from '../../src/components/AppErrorBoundary';
import TransitStationSelectorView from '../../src/components/TransitStationSelectorView';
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
});
