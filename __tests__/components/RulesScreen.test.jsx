import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import RulesScreen from '../../app/(tabs)/rules';
import { ThemeProvider } from '../../src/context/ThemeContext';
import { TrackingProvider } from '../../src/context/TrackingContext';

describe('Test de Composant 2 — RulesScreen.jsx (Plage horaire & Zones de non-suivi)', () => {
  test('permet de modifier la plage horaire et d’ajouter une nouvelle zone de non-suivi', () => {
    const onScheduleChangeMock = jest.fn();
    const onZoneAddedMock = jest.fn();

    const { getByTestId, getByText } = render(
      <ThemeProvider>
        <TrackingProvider>
          <RulesScreen
            onScheduleChange={onScheduleChangeMock}
            onZoneAdded={onZoneAddedMock}
          />
        </TrackingProvider>
      </ThemeProvider>
    );

    // 1. Modification de la plage horaire active (09:00 -> 19:30)
    const startInput = getByTestId('schedule-start-input');
    const endInput = getByTestId('schedule-end-input');
    const saveScheduleBtn = getByTestId('save-schedule-button');

    fireEvent.changeText(startInput, '09:00');
    fireEvent.changeText(endInput, '19:30');
    fireEvent.press(saveScheduleBtn);

    expect(onScheduleChangeMock).toHaveBeenCalledWith({
      startHour: '09:00',
      endHour: '19:30',
    });
    expect(getByText('Plage horaire active : 09:00 - 19:30')).toBeTruthy();

    // 2. Ajout d'une nouvelle zone de non-suivi
    const zoneNameInput = getByTestId('zone-name-input');
    const zoneRadiusInput = getByTestId('zone-radius-input');
    const addZoneBtn = getByTestId('add-zone-button');

    fireEvent.changeText(zoneNameInput, 'Cabinet Médical');
    fireEvent.changeText(zoneRadiusInput, '300');
    fireEvent.press(addZoneBtn);

    expect(onZoneAddedMock).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Cabinet Médical',
        radius: 300,
      })
    );
    expect(getByText('Cabinet Médical')).toBeTruthy();
  });
});
