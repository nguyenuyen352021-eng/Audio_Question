import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme, interactiveStyle } from './theme';

export type RepeatMode = 'off' | 'infinite' | 'duration' | 'count';
type Props = {
  label?: string;
  compact?: boolean;
  mode: RepeatMode;
  count: number;
  minutes: number;
  onChangeMode: (mode: RepeatMode) => void;
  onChangeCount: (count: number) => void;
  onChangeMinutes: (minutes: number) => void;
  disabled: boolean;
};
const options = [
  {
    mode: 'infinite',
    title: 'Lặp vô hạn',
    hint: 'Phát liên tục cho đến khi bạn bấm Dừng.',
  },
  {
    mode: 'duration',
    title: 'Lặp theo thời gian',
    hint: 'Lặp liên tục và tự dừng khi hết số phút đã chọn.',
  },
  {
    mode: 'count',
    title: 'Lặp theo số lần',
    hint: 'Phát lại toàn bộ danh sách theo số lần đã chọn.',
  },
] as const;

export default function RepeatControls(props: Props) {
  const { mode, count, minutes, disabled } = props;
  const [visible, setVisible] = useState(false);
  const [draftMode, setDraftMode] = useState<RepeatMode>(mode);
  const [value, setValue] = useState('');
  const summary =
    mode === 'off'
      ? 'Tắt'
      : mode === 'infinite'
      ? '∞'
      : mode === 'duration'
      ? `${minutes} phút`
      : `${count} lần`;
  const limit = draftMode === 'duration' ? 1440 : 99;
  const valid =
    draftMode === 'off' ||
    draftMode === 'infinite' ||
    (/^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= limit);
  const close = () => setVisible(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={props.label ?? 'Lặp danh sách'}
        accessibilityValue={{ text: summary }}
        accessibilityState={{ selected: mode !== 'off', disabled }}
        disabled={disabled}
        onPress={() => {
          setDraftMode(mode);
          setValue(String(mode === 'duration' ? minutes : count));
          setVisible(true);
        }}
        style={interactiveStyle([
          styles.trigger,
          props.compact && styles.compactTrigger,
          mode !== 'off' && styles.enabledTrigger,
          disabled && styles.disabled,
        ])}
      >
        <Text
          style={[
            styles.icon,
            props.compact && styles.compactIcon,
            mode !== 'off' && styles.activeIcon,
          ]}
        >
          ↻
        </Text>
      </Pressable>
      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={close}
      >
        <SafeAreaView style={styles.overlay}>
          <KeyboardAvoidingView
            style={styles.center}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <Pressable
              accessible={false}
              onPress={close}
              style={StyleSheet.absoluteFill}
            />
            <View
              accessibilityViewIsModal
              onAccessibilityEscape={close}
              style={styles.dialog}
            >
              <View style={styles.header}>
                <Text style={styles.title}>Lặp danh sách</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Đóng cài đặt lặp"
                  onPress={close}
                  style={styles.smallButton}
                >
                  <Text style={styles.icon}>×</Text>
                </Pressable>
              </View>
              <ScrollView
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.body}
              >
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ checked: draftMode === 'off' }}
                  onPress={() => setDraftMode('off')}
                  style={styles.option}
                >
                  <Text style={styles.label}>Tắt lặp</Text>
                  <Text style={styles.radio}>
                    {draftMode === 'off' ? '●' : '○'}
                  </Text>
                </Pressable>
                {options.map(option => (
                  <Pressable
                    key={option.mode}
                    accessibilityRole="radio"
                    accessibilityLabel={option.title}
                    accessibilityState={{ checked: draftMode === option.mode }}
                    onPress={() => {
                      setDraftMode(option.mode);
                      setValue(
                        String(option.mode === 'duration' ? minutes : count),
                      );
                    }}
                    style={[
                      styles.option,
                      draftMode === option.mode && styles.active,
                    ]}
                  >
                    <View style={styles.grow}>
                      <Text style={styles.label}>{option.title}</Text>
                      <Text style={styles.hint}>{option.hint}</Text>
                    </View>
                    <Text style={styles.radio}>
                      {draftMode === option.mode ? '●' : '○'}
                    </Text>
                  </Pressable>
                ))}
                {(draftMode === 'duration' || draftMode === 'count') && (
                  <View style={styles.field}>
                    <Text style={styles.label}>
                      {draftMode === 'duration' ? 'Số phút' : 'Số lần lặp lại'}
                    </Text>
                    <TextInput
                      accessibilityLabel={
                        draftMode === 'duration'
                          ? 'Số phút lặp'
                          : 'Số lần lặp lại'
                      }
                      value={value}
                      onChangeText={setValue}
                      keyboardType="number-pad"
                      maxLength={4}
                      style={styles.input}
                    />
                    <Text style={styles.hint}>
                      {!valid
                        ? `Nhập số nguyên từ 1 đến ${limit}.`
                        : draftMode === 'count'
                        ? `Lặp thêm ${Number(value)} lần · Tổng ${
                            Number(value) + 1
                          } lượt phát.`
                        : `Tự dừng sau ${Number(
                            value,
                          )} phút, kể cả khi audio đang phát.`}
                    </Text>
                  </View>
                )}
              </ScrollView>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Lưu cài đặt lặp"
                disabled={!valid || disabled}
                onPress={() => {
                  if (!valid || disabled) {
                    return;
                  }
                  if (draftMode === 'duration') {
                    props.onChangeMinutes(Number(value));
                  }
                  if (draftMode === 'count') {
                    props.onChangeCount(Number(value));
                  }
                  props.onChangeMode(draftMode);
                  close();
                }}
                style={interactiveStyle([
                  styles.save,
                  (!valid || disabled) && styles.disabled,
                ])}
              >
                <Text style={styles.saveText}>Xong</Text>
              </Pressable>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </>
  );
}
const styles = StyleSheet.create({
  trigger: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: theme.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactTrigger: { width: 34, height: 34, borderRadius: 10 },
  compactIcon: { fontSize: 21, lineHeight: 24 },
  active: { backgroundColor: theme.primarySoft },
  activeIcon: { color: theme.surface },
  icon: { color: theme.primary, fontSize: 26, lineHeight: 28 },
  enabledTrigger: { backgroundColor: theme.primary },
  overlay: { flex: 1, backgroundColor: 'rgba(32,37,66,0.45)' },
  center: {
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 20,
    paddingRight: 8,
    paddingVertical: 8,
  },
  title: { flex: 1, fontSize: 20, fontWeight: '700', color: theme.text },
  smallButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { paddingHorizontal: 16, gap: 8, paddingBottom: 16 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    minHeight: 48,
    borderRadius: 12,
  },
  grow: { flex: 1 },
  label: { fontSize: 16, fontWeight: '600', color: theme.text, flexShrink: 1 },
  hint: { fontSize: 13, lineHeight: 19, color: theme.muted, marginTop: 4 },
  radio: { fontSize: 22, color: theme.primary },
  field: { padding: 12 },
  input: {
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: 12,
    minHeight: 48,
    padding: 12,
    color: theme.text,
    fontSize: 16,
    marginTop: 8,
  },
  save: {
    margin: 16,
    marginTop: 0,
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: theme.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: { fontSize: 16, fontWeight: '600', color: theme.surface },
  disabled: { opacity: 0.45 },
});
