import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { typography } from '../theme/tokens';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../utils/haptics';

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];
const QUICK_TIMES = ['07:00', '08:00', '09:00', '12:00', '18:00', '19:30', '20:00', '22:00'];

export default function TimePickerModal({
  visible,
  title = 'Sélectionner une heure',
  initialValue = '08:00',
  onClose,
  onConfirm,
}) {
  const { colors } = useTheme();
  const [selectedHour, setSelectedHour] = useState('08');
  const [selectedMinute, setSelectedMinute] = useState('00');

  useEffect(() => {
    if (!visible) return;
    const parts = String(initialValue || '08:00').split(':');
    const h = parts[0] ? parts[0].padStart(2, '0') : '08';
    const m = parts[1] ? parts[1].padStart(2, '0') : '00';
    setSelectedHour(HOURS.includes(h) ? h : '08');
    setSelectedMinute(MINUTES.includes(m) ? m : '00');
  }, [visible, initialValue]);

  const formattedTime = `${selectedHour}:${selectedMinute}`;

  const handleConfirm = () => {
    triggerSuccessHaptic();
    onConfirm(formattedTime);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: colors.card, borderColor: colors.separator }]}>
          <View style={styles.headerRow}>
            <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
              {title}
            </Text>
            <Pressable
              onPress={onClose}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Fermer le sélecteur d'heure"
              style={styles.closeBtn}
            >
              <Ionicons name="close" size={22} color={colors.textSecondary} />
            </Pressable>
          </View>

          <View style={[styles.previewBadge, { backgroundColor: colors.surfaceSecondary }]}>
            <Ionicons name="time-outline" size={22} color={colors.primary} />
            <Text style={[styles.previewText, { color: colors.primary }]}>
              {formattedTime}
            </Text>
          </View>

          <Text style={[styles.subLabel, { color: colors.textSecondary }]}>
            Raccourcis rapides
          </Text>
          <View style={styles.quickGrid}>
            {QUICK_TIMES.map((preset) => {
              const isSelected = formattedTime === preset;
              return (
                <Pressable
                  key={preset}
                  onPress={() => {
                    triggerSelectionHaptic();
                    const [h, m] = preset.split(':');
                    setSelectedHour(h);
                    setSelectedMinute(m);
                  }}
                  accessible={true}
                  accessibilityRole="button"
                  accessibilityLabel={`Choisir ${preset}`}
                  style={[
                    styles.quickChip,
                    {
                      backgroundColor: isSelected ? colors.primary : colors.background,
                      borderColor: isSelected ? colors.primary : colors.separator,
                    },
                  ]}
                >
                  <Text style={[styles.quickChipText, { color: isSelected ? '#FFFFFF' : colors.text }]}>
                    {preset}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.columnsWrap}>
            <View style={styles.column}>
              <Text style={[styles.colHeader, { color: colors.textSecondary }]}>Heures</Text>
              <ScrollView style={[styles.wheelList, { backgroundColor: colors.background, borderColor: colors.separator }]} showsVerticalScrollIndicator={false}>
                {HOURS.map((h) => {
                  const active = selectedHour === h;
                  return (
                    <Pressable
                      key={h}
                      onPress={() => { triggerSelectionHaptic(); setSelectedHour(h); }}
                      accessible={true}
                      accessibilityRole="button"
                      accessibilityLabel={`${h} heures`}
                      style={[styles.wheelItem, active && { backgroundColor: colors.primaryLight }]}
                    >
                      <Text style={[styles.wheelItemText, { color: active ? colors.primary : colors.text, fontWeight: active ? '700' : '500' }]}>
                        {h} h
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            <View style={styles.column}>
              <Text style={[styles.colHeader, { color: colors.textSecondary }]}>Minutes</Text>
              <ScrollView style={[styles.wheelList, { backgroundColor: colors.background, borderColor: colors.separator }]} showsVerticalScrollIndicator={false}>
                {MINUTES.map((m) => {
                  const active = selectedMinute === m;
                  return (
                    <Pressable
                      key={m}
                      onPress={() => { triggerSelectionHaptic(); setSelectedMinute(m); }}
                      accessible={true}
                      accessibilityRole="button"
                      accessibilityLabel={`${m} minutes`}
                      style={[styles.wheelItem, active && { backgroundColor: colors.primaryLight }]}
                    >
                      <Text style={[styles.wheelItemText, { color: active ? colors.primary : colors.text, fontWeight: active ? '700' : '500' }]}>
                        {m} min
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          </View>

          <Pressable
            onPress={handleConfirm}
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel={`Valider l'heure ${formattedTime}`}
            style={({ pressed }) => [styles.confirmBtn, { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 }]}
          >
            <Text style={styles.confirmBtnText}>Valider ({formattedTime})</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.48)', justifyContent: 'center', padding: 18 },
  sheet: { borderRadius: 24, borderCurve: 'continuous', padding: 18, borderWidth: StyleSheet.hairlineWidth },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  title: { ...typography.title, fontSize: 18, lineHeight: 24 },
  closeBtn: { minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  previewBadge: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 10, borderRadius: 14, borderCurve: 'continuous', marginBottom: 12 },
  previewText: { fontSize: 28, fontWeight: '700', fontVariant: ['tabular-nums'], letterSpacing: -0.5 },
  subLabel: { fontSize: 12, fontWeight: '600', marginBottom: 8 },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  quickChip: { minHeight: 44, paddingHorizontal: 12, borderRadius: 10, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth, justifyContent: 'center', alignItems: 'center' },
  quickChipText: { fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] },
  columnsWrap: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  column: { flex: 1 },
  colHeader: { fontSize: 12, fontWeight: '600', marginBottom: 6, textAlign: 'center' },
  wheelList: { height: 176, borderRadius: 12, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth },
  wheelItem: { minHeight: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 10 },
  wheelItemText: { fontSize: 16, fontVariant: ['tabular-nums'] },
  confirmBtn: { minHeight: 48, borderRadius: 14, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center' },
  confirmBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
