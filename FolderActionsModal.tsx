import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme, interactiveStyle } from './theme';

type Action = {
  label: string;
  onPress: () => void;
  destructive?: boolean;
  disabled?: boolean;
};
type Props = { visible: boolean; onClose: () => void; actions: Action[] };

export default function FolderActionsModal({
  visible,
  onClose,
  actions,
}: Props) {
  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.overlay}>
        <Pressable
          accessible={false}
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
        <View
          accessibilityViewIsModal
          onAccessibilityEscape={onClose}
          style={styles.dialog}
        >
          <View style={styles.header}>
            <Text accessibilityRole="header" style={styles.title}>
              Thao tác thư mục
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Đóng thao tác thư mục"
              onPress={onClose}
              style={interactiveStyle(styles.close)}
            >
              <Text style={styles.closeText}>×</Text>
            </Pressable>
          </View>
          <View style={styles.actions}>
            {actions.map(action => (
              <Pressable
                key={action.label}
                accessibilityRole="button"
                disabled={action.disabled}
                onPress={() => {
                  onClose();
                  action.onPress();
                }}
                style={interactiveStyle([
                  styles.action,
                  action.disabled && styles.disabled,
                ])}
              >
                <Text
                  style={[styles.label, action.destructive && styles.danger]}
                >
                  {action.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}
const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    backgroundColor: 'rgba(32,37,66,0.45)',
  },
  dialog: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: theme.surface,
    borderRadius: 24,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 20,
    paddingRight: 8,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderColor: theme.border,
  },
  title: {
    flex: 1,
    fontSize: 20,
    lineHeight: 28,
    fontWeight: '700',
    color: theme.text,
  },
  close: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: { fontSize: 28, color: theme.muted },
  actions: { padding: 12, gap: 8 },
  action: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderRadius: 12,
    backgroundColor: theme.background,
  },
  label: { color: theme.text, fontSize: 16, lineHeight: 24, fontWeight: '600' },
  danger: { color: theme.danger },
  disabled: { opacity: 0.45 },
});
