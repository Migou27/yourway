import React from 'react';
import { Text } from 'react-native';
import { render, fireEvent } from '@testing-library/react-native';
import ScreenStateWrapper from '../../src/components/ScreenStateWrapper';
import { ThemeProvider } from '../../src/context/ThemeContext';

describe('Test de Composant 1 — ScreenStateWrapper.jsx (5 états obligatoires)', () => {
  const renderWithTheme = (ui) => render(<ThemeProvider>{ui}</ThemeProvider>);

  test('affiche les 5 états (loading, error, empty, offline, content) et déclenche onRetry', () => {
    const onRetryMock = jest.fn();

    // 1. État Loading
    const { getByTestId, unmount: unmountLoading } = renderWithTheme(
      <ScreenStateWrapper isLoading={true}>
        <Text>Contenu nominal</Text>
      </ScreenStateWrapper>
    );
    expect(getByTestId('screen-state-loading')).toBeTruthy();
    unmountLoading();

    // 2. État Error + clic sur le bouton Réessayer (onRetry)
    const {
      getByTestId: getByTestIdError,
      getByText: getByTextError,
      unmount: unmountError,
    } = renderWithTheme(
      <ScreenStateWrapper
        isError={true}
        errorMessage="Erreur réseau Supabase"
        onRetry={onRetryMock}
      >
        <Text>Contenu nominal</Text>
      </ScreenStateWrapper>
    );
    expect(getByTestIdError('screen-state-error')).toBeTruthy();
    expect(getByTextError('Erreur réseau Supabase')).toBeTruthy();
    fireEvent.press(getByTestIdError('screen-state-retry-button'));
    expect(onRetryMock).toHaveBeenCalledTimes(1);
    unmountError();

    // 3. État Empty
    const { getByTestId: getByTestIdEmpty, getByText: getByTextEmpty, unmount: unmountEmpty } =
      renderWithTheme(
        <ScreenStateWrapper
          isEmpty={true}
          emptyMessage="Aucun parcours enregistré sur cette période."
        >
          <Text>Contenu nominal</Text>
        </ScreenStateWrapper>
      );
    expect(getByTestIdEmpty('screen-state-empty')).toBeTruthy();
    expect(getByTextEmpty('Aucun parcours enregistré sur cette période.')).toBeTruthy();
    unmountEmpty();

    // 4. État Offline (bannière hors-ligne + données en cache)
    const {
      getByTestId: getByTestIdOffline,
      getByText: getByTextOffline,
      unmount: unmountOffline,
    } = renderWithTheme(
      <ScreenStateWrapper isOffline={true}>
        <Text>Données en cache local</Text>
      </ScreenStateWrapper>
    );
    expect(getByTestIdOffline('screen-state-offline-banner')).toBeTruthy();
    expect(getByTextOffline('Données en cache local')).toBeTruthy();
    unmountOffline();

    // 5. État Content nominal
    const { getByTestId: getByTestIdContent, getByText: getByTextContent } =
      renderWithTheme(
        <ScreenStateWrapper>
          <Text>Parcours du jour affiché</Text>
        </ScreenStateWrapper>
      );
    expect(getByTestIdContent('screen-state-content')).toBeTruthy();
    expect(getByTextContent('Parcours du jour affiché')).toBeTruthy();
  });
});
