import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import FormScreen from './FormScreen';
import { parseReviewDays, type ReviewChoice } from './srs';
import { theme, interactiveStyle } from './theme';

type Props = {
  name: string;
  remaining: number | null;
  busy: boolean;
  onConfirm: (choice: ReviewChoice) => void;
  onStop: () => void;
};
export default function SrsReviewModal(props: Props) {
  const [isMastered, setIsMastered] = useState(true);
  const [days, setDays] = useState('3');
  const [custom, setCustom] = useState(false);
  const [error, setError] = useState('');
  const chip = (label: string, selected: boolean, action: () => void) => (
    <Pressable
      key={label}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      disabled={props.busy}
      onPress={action}
      style={interactiveStyle([styles.chip, selected && styles.selected])}
    >
      <Text style={[styles.chipText, selected && styles.selectedText]}>
        {label}
      </Text>
    </Pressable>
  );
  const seconds = props.remaining;
  return (
    <Modal visible animationType="slide" onRequestClose={props.onStop}>
      <FormScreen
        title="Đánh giá ôn tập"
        subtitle={props.name}
        actions={
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Lưu đánh giá và tiếp tục"
              disabled={props.busy}
              onPress={() => {
                const intervalDays = parseReviewDays(days);
                if (intervalDays === null) {
                  setError('Nhập số ngày là số nguyên dương, từ 1 trở lên.');
                  return;
                }
                props.onConfirm({ isMastered, intervalDays });
              }}
              style={interactiveStyle(styles.primary)}
            >
              <Text style={styles.selectedText}>
                {props.busy ? 'Đang lưu…' : 'Lưu và tiếp tục'}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Dừng ôn tập"
              onPress={props.onStop}
              style={interactiveStyle(styles.chip)}
            >
              <Text style={styles.chipText}>Dừng ôn tập</Text>
            </Pressable>
          </>
        }
      >
        <View style={styles.clock}>
          <Text style={styles.countdown}>
            {seconds === null
              ? 'Đánh giá thủ công'
              : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(
                  2,
                  '0',
                )}`}
          </Text>
          <Text style={styles.hint}>
            {seconds === null
              ? 'Không chạy đếm ngược. Chọn lịch ôn rồi lưu để tiếp tục.'
              : 'Hết giờ tự lưu: Đã thuộc · Ôn lại sau 3 ngày.'}
          </Text>
        </View>
        <Text style={styles.label}>Bạn đã thuộc câu này chưa?</Text>
        <View style={styles.row}>
          {chip('Đã thuộc', isMastered, () => setIsMastered(true))}
          {chip('Chưa thuộc', !isMastered, () => setIsMastered(false))}
        </View>
        <Text style={styles.label}>Ôn lại sau</Text>
        <View style={styles.row}>
          {[1, 3, 5, 7].map(value =>
            chip(`${value} ngày`, !custom && days === String(value), () => {
              setCustom(false);
              setDays(String(value));
              setError('');
            }),
          )}
          {chip('Tự nhập số ngày', custom, () => {
            setCustom(true);
            setDays('');
            setError('');
          })}
        </View>
        {custom && (
          <TextInput
            accessibilityLabel="Số ngày ôn tập tùy chỉnh"
            value={days}
            editable={!props.busy}
            keyboardType="number-pad"
            placeholder="Số nguyên từ 1 trở lên"
            onChangeText={value => {
              setDays(value);
              setError('');
            }}
            style={styles.input}
          />
        )}
        {!!error && (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        )}
      </FormScreen>
    </Modal>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  label: {
    color: theme.text,
    fontSize: 16,
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 8,
  },
  chip: {
    backgroundColor: theme.primarySoft,
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
  },
  selected: { backgroundColor: theme.primary },
  chipText: { color: theme.primary, fontSize: 16, fontWeight: '600' },
  selectedText: { color: theme.surface, fontSize: 16, fontWeight: '600' },
  primary: {
    backgroundColor: theme.primary,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  clock: {
    backgroundColor: theme.primarySoft,
    padding: 20,
    borderRadius: 18,
    gap: 8,
  },
  countdown: {
    color: theme.primary,
    fontSize: 32,
    fontWeight: '700',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  hint: {
    color: theme.muted,
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
  },
  input: {
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: 12,
    padding: 14,
    minHeight: 48,
    color: theme.text,
    backgroundColor: theme.surface,
  },
  error: { color: theme.danger, fontSize: 14 },
});
