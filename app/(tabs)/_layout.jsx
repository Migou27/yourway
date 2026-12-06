import React from 'react';
import { Tabs } from 'expo-router';
import { useI18n } from '../../src/context/I18nContext';
import FloatingGlassTabBar from '../../src/components/FloatingGlassTabBar';

export default function TabsLayout() {
  const { t } = useI18n();

  return (
    <Tabs
      tabBar={(props) => <FloatingGlassTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: t('tabs.home'), tabBarAccessibilityLabel: 'Onglet Accueil' }}
      />
      <Tabs.Screen
        name="activity"
        options={{ title: t('tabs.activity'), tabBarAccessibilityLabel: 'Onglet Mon activité' }}
      />
      <Tabs.Screen
        name="rules"
        options={{ title: t('tabs.rules'), tabBarAccessibilityLabel: 'Onglet Mes règles' }}
      />
      <Tabs.Screen
        name="settings"
        options={{ title: t('tabs.settings'), tabBarAccessibilityLabel: 'Onglet Paramètres' }}
      />
    </Tabs>
  );
}
