import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { theme } from './theme';

type Props = { icon: string; title: string; description: string };

export default function EmptyState({ icon, title, description }: Props) {
  return (
    <View style={styles.container}>
      <View accessible={false} style={styles.iconContainer}>
        <Text style={styles.icon}>{icon}</Text>
      </View>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      <Text style={styles.description}>{description}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 12,
    gap: 12,
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 24,
    backgroundColor: theme.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  icon: { color: theme.primary, fontSize: 36 },
  title: {
    color: theme.text,
    fontSize: 22,
    lineHeight: 30,
    fontWeight: '700',
    textAlign: 'center',
  },
  description: {
    color: theme.muted,
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
    maxWidth: 320,
  },
});
