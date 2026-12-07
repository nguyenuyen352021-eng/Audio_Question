import RandomPlaybackButton from './RandomPlaybackButton';
import React from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import AudioRow from './AudioRow';
import AppIcon from './AppIcon';
import type { AudioQuestion } from './library';
import { theme, interactiveStyle } from './theme';

type Props = {
  audios: AudioQuestion[];
  settings: React.ReactNode;
  disabled: boolean;
  currentId: string | null;
  revealedId: string | null;
  waiting: boolean;
  status: string;
  onReveal: (id: string | null) => void;
  onPlay: (audio: AudioQuestion) => void;
  onPlayAll: () => void;
  onRandom: () => void;
  randomPlaying: boolean;
  onStop: () => void;
  onOpen: (audio: AudioQuestion) => void;
  onEdit: (audio: AudioQuestion) => void;
  onDelete: (audio: AudioQuestion) => void;
};
function Separator() {
  return <View style={styles.separator} />;
}

export default function ReviewTodayScreen(props: Props) {
  return (
    <FlatList
      style={styles.flex}
      data={props.audios}
      keyExtractor={item => item.id}
      contentContainerStyle={styles.list}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={styles.hint}>
            {props.audios.length} câu cần ôn hôm nay · Bao gồm câu quá hạn và
            câu mới
          </Text>
          {props.settings}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              props.currentId ? 'Dừng phát ôn tập' : 'Phát toàn bộ'
            }
            disabled={
              props.disabled || (!props.currentId && !props.audios.length)
            }
            onPress={props.currentId ? props.onStop : props.onPlayAll}
            style={interactiveStyle([
              styles.playAll,
              (props.disabled || (!props.currentId && !props.audios.length)) &&
                styles.disabled,
            ])}
          >
            <AppIcon
              name={props.currentId ? 'stop' : 'play'}
              color={theme.surface}
            />
            <Text style={styles.playText}>
              {props.currentId ? 'Dừng phát' : 'Phát toàn bộ'}
            </Text>
          </Pressable>
          <RandomPlaybackButton
            disabled={
              props.disabled || props.currentId !== null || !props.audios.length
            }
            active={props.randomPlaying}
            onPress={props.onRandom}
          />
          <Text accessibilityLiveRegion="polite" style={styles.hint}>
            {props.status}
          </Text>
        </View>
      }
      ListEmptyComponent={
        <Text style={styles.empty}>Không có câu hỏi cần ôn hôm nay.</Text>
      }
      ItemSeparatorComponent={Separator}
      renderItem={({ item, index }) => (
        <AudioRow
          audio={item}
          index={index}
          playing={props.currentId === item.id}
          looping={false}
          onLoop={() => {}}
          hideLoop
          waiting={props.waiting}
          selecting={false}
          selected={false}
          revealed={props.revealedId === item.id}
          disabled={props.disabled}
          onReveal={open => props.onReveal(open ? item.id : null)}
          onToggle={() => {}}
          onSelect={() => {}}
          onPlay={() =>
            props.currentId === item.id ? props.onStop() : props.onPlay(item)
          }
          onOpen={() => props.onOpen(item)}
          onEdit={() => props.onEdit(item)}
          onDelete={() => props.onDelete(item)}
        />
      )}
    />
  );
}
const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { padding: 20, paddingBottom: 28 },
  header: { gap: 12, marginBottom: 16 },
  hint: { color: theme.muted, fontSize: 14, lineHeight: 21 },
  playAll: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    backgroundColor: theme.primary,
    padding: 16,
    borderRadius: 14,
  },
  playText: { color: theme.surface, fontSize: 16, fontWeight: '700' },
  disabled: { opacity: 0.5 },
  empty: {
    color: theme.muted,
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
    paddingVertical: 32,
  },
  separator: { height: 12 },
});
