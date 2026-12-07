import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { theme, interactiveStyle } from './theme';

type Props = { disabled: boolean; active: boolean; onPress: () => void };
export default function RandomPlaybackButton({
  disabled,
  active,
  onPress,
}: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Phát ngẫu nhiên"
      accessibilityState={{ disabled, selected: active }}
      disabled={disabled}
      onPress={onPress}
      style={interactiveStyle([
        styles.button,
        active && styles.active,
        disabled && styles.disabled,
      ])}
    >
      <Text style={styles.label}>Phát ngẫu nhiên</Text>
    </Pressable>
  );
}
const styles = StyleSheet.create({
  button: {
    backgroundColor: theme.primarySoft,
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: 'center',
  },
  active: { borderColor: theme.primary, borderWidth: 2 },
  disabled: { opacity: 0.5 },
  label: {
    color: theme.primary,
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
});
