import AppIcon from './AppIcon';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { theme, interactiveStyle } from './theme';
import RepeatControls from './RepeatControls';
import type { FolderAudioGroup } from './library';
type Props = {
  group: FolderAudioGroup;
  collapsed: boolean;
  playing: boolean;
  disabled: boolean;
  onToggle: () => void;
  onPlay: () => void;
  onDelete?: () => void;
  repeat: React.ComponentProps<typeof RepeatControls>;
};
export default function GroupHeader({
  group,
  collapsed,
  playing,
  disabled,
  onToggle,
  onPlay,
  onDelete,
  repeat,
}: Props) {
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Nhóm ${group.name}`}
        accessibilityState={{ expanded: !collapsed }}
        onPress={onToggle}
        style={styles.heading}
      >
        <Text style={styles.chevron}>{collapsed ? '›' : '⌄'}</Text>
        <View style={styles.grow}>
          <Text style={styles.name}>{group.name}</Text>
          <Text style={styles.meta}>{group.audios.length} audio</Text>
        </View>
      </Pressable>
      <RepeatControls {...repeat} compact label={`Lặp nhóm ${group.name}`} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${playing ? 'Dừng' : 'Phát'} nhóm ${group.name}`}
        disabled={disabled || !group.audios.length}
        onPress={onPlay}
        style={interactiveStyle([
          styles.play,
          (disabled || !group.audios.length) && styles.disabled,
        ])}
      >
        <AppIcon
          name={playing ? 'stop' : 'play'}
          size={20}
          color={theme.surface}
        />
      </Pressable>
      {onDelete && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Xóa nhóm ${group.name}`}
          disabled={disabled}
          onPress={onDelete}
          hitSlop={4}
          style={interactiveStyle([
            styles.deleteButton,
            disabled && styles.disabled,
          ])}
        >
          <Text style={styles.deleteIcon}>×</Text>
        </Pressable>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  heading: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
  },
  grow: { flex: 1 },
  name: { fontSize: 16, fontWeight: '700', color: theme.text },
  meta: { fontSize: 12, color: theme.muted, marginTop: 3 },
  chevron: { fontSize: 24, color: theme.primary },
  play: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: theme.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteButton: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FBE9EC',
  },
  deleteIcon: { color: theme.danger, fontSize: 23, lineHeight: 26 },
  disabled: { opacity: 0.45 },
});
