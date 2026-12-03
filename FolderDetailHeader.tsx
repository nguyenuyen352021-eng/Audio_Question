import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { theme, interactiveStyle } from './theme';

type Props = {
  title: string;
  disabled: boolean;
  onBack: () => void;
  onActions?: () => void;
};

export default function FolderDetailHeader({
  title,
  disabled,
  onBack,
  onActions,
}: Props) {
  return (
    <View style={styles.header}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Quay lại danh sách thư mục"
        disabled={disabled}
        onPress={onBack}
        style={interactiveStyle(styles.button)}
      >
        <Text style={styles.back}>‹</Text>
      </Pressable>
      <View style={styles.heading}>
        <Text accessibilityRole="header" numberOfLines={1} style={styles.title}>
          {title}
        </Text>
        <Text style={styles.subtitle}>Thư mục audio</Text>
      </View>
      {onActions ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Thao tác thư mục"
          accessibilityHint="Chỉnh sửa hoặc xóa thư mục"
          disabled={disabled}
          onPress={onActions}
          style={interactiveStyle(styles.button)}
        >
          <Text style={styles.more}>⋯</Text>
        </Pressable>
      ) : (
        <View style={styles.button} />
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  button: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  heading: { flex: 1, alignItems: 'center', gap: 2 },
  title: {
    color: theme.text,
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 28,
    textAlign: 'center',
  },
  subtitle: {
    color: theme.muted,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  back: { color: theme.primary, fontSize: 36, lineHeight: 40 },
  more: { color: theme.primary, fontSize: 28, lineHeight: 36 },
});
