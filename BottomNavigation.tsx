import AppIcon from './AppIcon';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { theme, interactiveStyle } from './theme';
import { SafeAreaView } from 'react-native-safe-area-context';

type Tab = 'today' | 'review' | 'folders';
type Props = {
  selected: Tab;
  disabled: boolean;
  onNavigate: (tab: Tab) => void;
};
const tabs = [
  {
    id: 'today',
    label: 'Text to Speech',
    accessibilityLabel: 'Text to Speech',
    icon: 'waveform',
  },
  {
    id: 'review',
    label: 'Câu hỏi hôm nay',
    accessibilityLabel: 'Câu hỏi hôm nay',
    icon: 'review',
  },
  {
    id: 'folders',
    label: 'Thư mục',
    accessibilityLabel: 'Thư mục',
    icon: 'folder',
  },
] as const;

export default function BottomNavigation({
  selected,
  disabled,
  onNavigate,
}: Props) {
  return (
    <SafeAreaView edges={['bottom']} style={styles.safeArea}>
      <View accessibilityRole="tablist" style={styles.bar}>
        {tabs.map(tab => (
          <Pressable
            key={tab.id}
            accessibilityRole="tab"
            accessibilityLabel={tab.accessibilityLabel}
            accessibilityState={{ selected: selected === tab.id, disabled }}
            disabled={disabled}
            onPress={() => onNavigate(tab.id)}
            style={interactiveStyle([
              styles.tab,
              selected === tab.id && styles.selected,
            ])}
          >
            <AppIcon
              name={tab.icon}
              size={26}
              color={selected === tab.id ? theme.surface : theme.muted}
            />
            <Text
              style={[styles.label, selected === tab.id && styles.selectedText]}
            >
              {tab.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  safeArea: { backgroundColor: theme.surface },
  bar: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 8,
    backgroundColor: theme.surface,
    borderTopWidth: 1,
    borderColor: theme.border,
  },
  tab: {
    flex: 1,
    minHeight: 64,
    paddingHorizontal: 8,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    gap: 2,
  },
  selected: { backgroundColor: theme.primary },
  label: {
    fontSize: 14,
    lineHeight: 20,
    color: theme.muted,
    fontWeight: '600',
    textAlign: 'center',
  },
  selectedText: { color: theme.surface },
});
