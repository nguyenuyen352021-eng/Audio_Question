import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme } from './theme';

type Props = {
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
  actions: React.ReactNode;
  header?: React.ReactNode;
};

// Forms keep their actions reachable while their content scrolls above the keyboard.
export default function FormScreen({
  title,
  subtitle,
  children,
  actions,
  header,
}: Props) {
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      {header}
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <Text accessibilityRole="header" style={styles.title}>
            {title}
          </Text>
          {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
          <View style={styles.form}>{children}</View>
        </ScrollView>
        <SafeAreaView edges={['bottom']} style={styles.footer}>
          <View style={styles.actions}>{actions}</View>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.background },
  content: { flexGrow: 1, padding: 24 },
  title: { color: theme.text, fontSize: 28, fontWeight: '800', lineHeight: 36 },
  subtitle: {
    color: theme.muted,
    fontSize: 16,
    lineHeight: 24,
    marginTop: 8,
    maxWidth: 420,
  },
  form: { marginTop: 28, gap: 8 },
  footer: { backgroundColor: theme.surface },
  actions: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 8,
    backgroundColor: theme.surface,
    borderTopWidth: 1,
    borderColor: theme.border,
  },
});
