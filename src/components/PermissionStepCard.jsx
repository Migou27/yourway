import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { typography } from '../theme/tokens';

export default function PermissionStepCard({
  iconName,
  title,
  description,
  statusLabel,
  isGranted,
  actionLabel,
  onPressAction,
  testID,
}) {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.glassBorder || colors.separator },
      ]}
    >
      <View style={styles.topRow}>
        <View
          style={[
            styles.iconContainer,
            {
              backgroundColor: isGranted ? colors.successLight : colors.primaryLight,
            },
          ]}
        >
          <Ionicons
            name={iconName}
            size={22}
            color={isGranted ? colors.success : colors.primary}
          />
        </View>

        <View style={styles.textBlock}>
          <View style={styles.titleRow}>
            <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
            <View
              style={[
                styles.statusPill,
                {
                  backgroundColor: isGranted
                    ? colors.successLight
                    : colors.surfaceSecondary,
                },
              ]}
            >
              <Text
                style={[
                  styles.statusText,
                  { color: isGranted ? colors.success : colors.textSecondary },
                ]}
              >
                {statusLabel}
              </Text>
            </View>
          </View>
          <Text style={[styles.description, { color: colors.textSecondary }]}>
            {description}
          </Text>
        </View>
      </View>

      <Pressable
        onPress={onPressAction}
        accessible={true}
        accessibilityRole="button"
        accessibilityLabel={`${actionLabel} pour ${title}`}
        testID={testID}
        style={({ pressed }) => [
          styles.actionButton,
          {
            backgroundColor: isGranted ? colors.surfaceSecondary : colors.primary,
            opacity: pressed ? 0.7 : 1,
            transform: [{ scale: pressed ? 0.98 : 1 }],
          },
        ]}
      >
        <Ionicons
          name={isGranted ? 'checkmark-circle' : 'shield-checkmark-outline'}
          size={18}
          color={isGranted ? colors.success : (colors.onPrimary || '#FFFFFF')}
        />
        <Text
          style={[
            styles.actionButtonText,
            { color: isGranted ? colors.text : (colors.onPrimary || '#FFFFFF') },
          ]}
        >
          {actionLabel}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderCurve: 'continuous',
    padding: 16,
    borderWidth: 1,
    marginBottom: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderCurve: 'continuous',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  textBlock: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 4,
  },
  title: {
    ...typography.headline,
    flex: 1,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderCurve: 'continuous',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  description: {
    fontSize: 13,
    lineHeight: 19,
  },
  actionButton: {
    minHeight: 44,
    minWidth: 44,
    marginTop: 14,
    borderRadius: 12,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  actionButtonText: {
    fontSize: 15,
    fontWeight: '600',
  },
});
