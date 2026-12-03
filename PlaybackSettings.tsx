import React, { useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { PlaybackBreakMode } from './library';
import { theme, interactiveStyle } from './theme';

type Props = {
  playbackBreakMode: PlaybackBreakMode;
  changeBreakMode: (mode: PlaybackBreakMode) => void;
  gap: number | 'custom';
  setGap: (gap: number | 'custom') => void;
  customGap: string;
  setCustomGap: (value: string) => void;
  gapUnit: 'seconds' | 'minutes';
  setGapUnit: (unit: 'seconds' | 'minutes') => void;
  validCustomGap: boolean;
  disabled: boolean;
};

export default function PlaybackSettings({
  playbackBreakMode,
  changeBreakMode,
  gap,
  setGap,
  customGap,
  setCustomGap,
  gapUnit,
  setGapUnit,
  validCustomGap,
  disabled,
}: Props) {
  const [settingsExpanded, setSettingsExpanded] = useState(false);
  const closeSettings = () => {
    Keyboard.dismiss();
    setSettingsExpanded(false);
  };
  const modeLabel =
    playbackBreakMode === 'time_based'
      ? 'Theo thời gian'
      : playbackBreakMode === 'marking_based'
      ? 'Theo đánh dấu'
      : 'Cả hai';
  const intervalLabel =
    gap === 'custom'
      ? validCustomGap
        ? `${customGap} ${gapUnit === 'minutes' ? 'phút' : 'giây'}`
        : 'Chưa nhập thời gian'
      : gap === 0
      ? 'Không nghỉ'
      : gap % 60 === 0
      ? `${gap / 60} phút`
      : `${gap} giây`;
  const summary =
    playbackBreakMode === 'marking_based'
      ? modeLabel
      : `${modeLabel} · ${intervalLabel}`;
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Cài đặt phát"
        accessibilityValue={{ text: summary }}
        accessibilityHint="Chạm để thay đổi chế độ và thời gian ngắt quãng"
        accessibilityState={{ expanded: settingsExpanded }}
        onPress={() => setSettingsExpanded(value => !value)}
        style={interactiveStyle(styles.settingsSummary)}
      >
        <Text style={styles.settingLabel}>Cài đặt phát</Text>
        <Text numberOfLines={2} style={styles.settingValue}>
          {summary}
        </Text>
        <Text accessible={false} style={styles.chevron}>
          ›
        </Text>
      </Pressable>
      <Modal
        visible={settingsExpanded}
        transparent
        animationType="fade"
        onRequestClose={closeSettings}
      >
        <SafeAreaView style={styles.modalScreen}>
          <KeyboardAvoidingView
            style={styles.overlay}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <Pressable
              accessible={false}
              onPress={closeSettings}
              style={StyleSheet.absoluteFill}
            />
            <View
              accessibilityViewIsModal
              onAccessibilityEscape={closeSettings}
              style={styles.dialog}
            >
              <View style={styles.dialogHeader}>
                <Text accessibilityRole="header" style={styles.dialogTitle}>
                  Cài đặt phát
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Đóng cài đặt phát"
                  onPress={closeSettings}
                  style={interactiveStyle(styles.closeButton)}
                >
                  <Text style={styles.closeIcon}>×</Text>
                </Pressable>
              </View>
              <ScrollView
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                contentContainerStyle={styles.settingsBody}
              >
                <Text style={styles.fileName}>Chế độ ngắt quãng</Text>
                <View style={styles.choices}>
                  {(
                    [
                      { value: 'time_based', label: 'Theo thời gian' },
                      { value: 'marking_based', label: 'Theo đánh dấu' },
                      { value: 'hybrid', label: 'Cả hai' },
                    ] as const
                  ).map(option => (
                    <Pressable
                      key={option.value}
                      accessibilityRole="button"
                      accessibilityState={{
                        selected: playbackBreakMode === option.value,
                      }}
                      onPress={() => changeBreakMode(option.value)}
                      style={interactiveStyle([
                        styles.chip,
                        playbackBreakMode === option.value &&
                          styles.selectedChip,
                      ])}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          playbackBreakMode === option.value &&
                            styles.selectedChipText,
                        ]}
                      >
                        {option.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                {playbackBreakMode === 'marking_based' ? (
                  <Text style={styles.gapHint}>
                    Phát xong mỗi câu, chọn Đã thuộc hoặc Học lại để tiếp tục.
                  </Text>
                ) : (
                  <>
                    <Text style={styles.fileName}>Thời gian ngắt quãng</Text>
                    <Text style={styles.gapHint}>
                      Nghỉ sau mỗi audio trước khi phát câu tiếp theo.
                    </Text>
                    <View style={styles.choices}>
                      {(
                        [
                          { label: 'Không nghỉ', value: 0 },
                          { label: '30 giây', value: 30 },
                          { label: '1 phút', value: 60 },
                          { label: '2 phút', value: 120 },
                          { label: 'Tự nhập', value: 'custom' },
                        ] as const
                      ).map(option => (
                        <Pressable
                          key={option.value}
                          accessibilityRole="button"
                          accessibilityState={{
                            selected: gap === option.value,
                            disabled: disabled,
                          }}
                          disabled={disabled}
                          onPress={() => setGap(option.value)}
                          style={interactiveStyle([
                            styles.chip,
                            gap === option.value && styles.selectedChip,
                            disabled && styles.disabled,
                          ])}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              gap === option.value && styles.selectedChipText,
                            ]}
                          >
                            {option.label}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                    {gap === 'custom' && (
                      <>
                        <View style={styles.customRow}>
                          <TextInput
                            accessibilityLabel="Thời gian ngắt quãng tự nhập"
                            value={customGap}
                            onChangeText={setCustomGap}
                            editable={!disabled}
                            keyboardType="decimal-pad"
                            placeholder="Nhập thời gian"
                            placeholderTextColor={theme.muted}
                            maxLength={10}
                            style={styles.gapInput}
                            onSubmitEditing={Keyboard.dismiss}
                          />
                          {(
                            [
                              { label: 'Giây', value: 'seconds' },
                              { label: 'Phút', value: 'minutes' },
                            ] as const
                          ).map(unit => (
                            <Pressable
                              key={unit.value}
                              accessibilityRole="button"
                              accessibilityState={{
                                selected: gapUnit === unit.value,
                                disabled: disabled,
                              }}
                              disabled={disabled}
                              onPress={() => setGapUnit(unit.value)}
                              style={interactiveStyle([
                                styles.chip,
                                gapUnit === unit.value && styles.selectedChip,
                              ])}
                            >
                              <Text
                                style={[
                                  styles.chipText,
                                  gapUnit === unit.value &&
                                    styles.selectedChipText,
                                ]}
                              >
                                {unit.label}
                              </Text>
                            </Pressable>
                          ))}
                        </View>
                        {!validCustomGap && (
                          <Text style={styles.validation}>
                            Nhập thời gian lớn hơn 0, tối đa 24 giờ.
                          </Text>
                        )}
                      </>
                    )}
                  </>
                )}
              </ScrollView>
              <View style={styles.dialogFooter}>
                <Pressable
                  accessibilityRole="button"
                  onPress={closeSettings}
                  style={interactiveStyle(styles.doneButton)}
                >
                  <Text style={styles.doneText}>Xong</Text>
                </Pressable>
              </View>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </View>
  );
}
const styles = StyleSheet.create({
  settingsSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    gap: 12,
    paddingVertical: 12,
  },
  settingLabel: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '600',
    color: theme.text,
    flexShrink: 0,
  },
  settingValue: {
    flex: 1,
    fontSize: 14,
    lineHeight: 21,
    color: theme.muted,
    textAlign: 'right',
  },
  chevron: { fontSize: 22, lineHeight: 28, color: theme.muted },
  fileName: {
    fontSize: 16,
    lineHeight: 23,
    fontWeight: '600',
    color: theme.text,
    flexShrink: 1,
  },
  secondaryText: {
    color: theme.primary,
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  modalScreen: { flex: 1, backgroundColor: 'rgba(32, 37, 66, 0.45)' },
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  dialog: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '90%',
    backgroundColor: theme.surface,
    borderRadius: 24,
    overflow: 'hidden',
  },
  dialogHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 20,
    paddingRight: 8,
    paddingVertical: 8,
  },
  dialogTitle: {
    flex: 1,
    color: theme.text,
    fontSize: 20,
    lineHeight: 28,
    fontWeight: '700',
  },
  closeButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  closeIcon: { color: theme.muted, fontSize: 28, lineHeight: 32 },
  settingsBody: { padding: 20 },
  dialogFooter: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderColor: theme.border,
  },
  doneText: {
    color: theme.surface,
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '700',
  },
  choices: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
    marginBottom: 12,
  },
  chip: {
    minHeight: 48,
    minWidth: 48,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#F0F2F8',
    borderWidth: 1,
    borderColor: theme.border,
  },
  selectedChip: { backgroundColor: theme.primary, borderColor: theme.primary },
  chipText: {
    fontSize: 14,
    lineHeight: 20,
    color: theme.muted,
    fontWeight: '600',
    textAlign: 'center',
  },
  selectedChipText: { color: theme.surface },
  gapHint: { fontSize: 14, color: theme.muted, marginTop: 8, lineHeight: 22 },
  customRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  gapInput: {
    flex: 1,
    minWidth: 80,
    minHeight: 48,
    padding: 12,
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: 12,
    color: theme.text,
    fontSize: 16,
  },
  doneButton: {
    minHeight: 52,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.primary,
    borderRadius: 14,
  },
  validation: { color: '#A44240', fontSize: 14, lineHeight: 22, marginTop: 4 },
  disabled: { opacity: 0.45 },
});
