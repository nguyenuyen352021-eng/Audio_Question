import React, { useState } from 'react';
import {
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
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
  customSeconds: number;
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
  customSeconds,
  validCustomGap,
  disabled,
}: Props) {
  const [settingsExpanded, setSettingsExpanded] = useState(false);
  return (
    <View style={styles.gapCard}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Cài đặt phát"
        accessibilityState={{ expanded: settingsExpanded }}
        onPress={() => setSettingsExpanded(value => !value)}
        style={interactiveStyle(styles.settingsSummary)}
      >
        <View style={styles.rowContent}>
          <Text style={styles.fileName}>Cài đặt phát</Text>
          <Text style={styles.fileMeta}>
            {playbackBreakMode === 'time_based'
              ? 'Theo thời gian'
              : playbackBreakMode === 'marking_based'
              ? 'Theo đánh dấu'
              : 'Cả hai'}
            {playbackBreakMode !== 'marking_based'
              ? ` · ${
                  gap === 'custom'
                    ? validCustomGap
                      ? customSeconds
                      : '…'
                    : gap
                } giây`
              : ''}
          </Text>
        </View>
        <Text style={styles.secondaryText}>{settingsExpanded ? '−' : '+'}</Text>
      </Pressable>
      {settingsExpanded && (
        <View style={styles.settingsBody}>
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
                  playbackBreakMode === option.value && styles.selectedChip,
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
                            gapUnit === unit.value && styles.selectedChipText,
                          ]}
                        >
                          {unit.label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    onPress={Keyboard.dismiss}
                    style={interactiveStyle(styles.doneButton)}
                  >
                    <Text style={styles.secondaryText}>Xong</Text>
                  </Pressable>
                  {!validCustomGap && (
                    <Text style={styles.validation}>
                      Nhập thời gian lớn hơn 0, tối đa 24 giờ.
                    </Text>
                  )}
                </>
              )}
            </>
          )}
        </View>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  gapCard: {
    backgroundColor: theme.surface,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E9ECF5',
    marginBottom: 4,
    gap: 8,
  },
  settingsSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    gap: 12,
  },
  rowContent: { flex: 1 },
  fileName: {
    fontSize: 16,
    lineHeight: 23,
    fontWeight: '600',
    color: theme.text,
    flexShrink: 1,
  },
  fileMeta: { fontSize: 14, lineHeight: 20, color: theme.muted, marginTop: 4 },
  secondaryText: {
    color: theme.primary,
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  settingsBody: {
    borderTopWidth: 1,
    borderColor: theme.border,
    paddingTop: 16,
    marginTop: 8,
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
    minHeight: 48,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  validation: { color: '#A44240', fontSize: 14, lineHeight: 22, marginTop: 4 },
  disabled: { opacity: 0.45 },
});
