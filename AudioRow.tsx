import React, { useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { AudioQuestion } from './library';

type Props = {
  audio: AudioQuestion;
  index: number;
  playing: boolean;
  waiting: boolean;
  selecting: boolean;
  selected: boolean;
  revealed: boolean;
  disabled: boolean;
  onReveal: (open: boolean) => void;
  onToggle: () => void;
  onSelect: () => void;
  onPlay: () => void;
  onDelete: () => void;
};
const REVEAL_WIDTH = 88;

export default function AudioRow(props: Props) {
  const offset = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(offset, {
      toValue: props.revealed && !props.selecting ? -REVEAL_WIDTH : 0,
      useNativeDriver: true,
      bounciness: 0,
    }).start();
  }, [offset, props.revealed, props.selecting]);

  const responder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) =>
          !props.disabled &&
          !props.selecting &&
          Math.abs(gesture.dx) > 12 &&
          Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5,
        onPanResponderGrant: () => offset.stopAnimation(),
        onPanResponderMove: (_, gesture) => {
          const start = props.revealed ? -REVEAL_WIDTH : 0;
          offset.setValue(
            Math.max(-REVEAL_WIDTH, Math.min(0, start + gesture.dx)),
          );
        },
        onPanResponderRelease: (_, gesture) => {
          const start = props.revealed ? -REVEAL_WIDTH : 0;
          const open =
            gesture.vx < -0.5 ||
            (gesture.vx <= 0.5 && start + gesture.dx < -REVEAL_WIDTH / 2);
          props.onReveal(open);
          Animated.spring(offset, {
            toValue: open ? -REVEAL_WIDTH : 0,
            useNativeDriver: true,
            bounciness: 0,
          }).start();
        },
        onPanResponderTerminate: () => {
          Animated.spring(offset, {
            toValue: props.revealed ? -REVEAL_WIDTH : 0,
            useNativeDriver: true,
            bounciness: 0,
          }).start();
        },
      }),
    [offset, props],
  );

  return (
    <View style={styles.container}>
      {props.revealed && !props.selecting && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Xóa ${props.audio.name}`}
          disabled={props.disabled}
          onPress={props.onDelete}
          style={styles.deleteButton}
        >
          <Text style={styles.deleteText}>Xóa</Text>
        </Pressable>
      )}
      <Animated.View
        {...responder.panHandlers}
        style={{ transform: [{ translateX: offset }] }}
      >
        <Pressable
          accessibilityRole={props.selecting ? 'checkbox' : 'button'}
          accessibilityLabel={`${props.selecting ? 'Chọn' : 'Audio'} ${
            props.audio.name
          }`}
          accessibilityState={{
            checked: props.selecting ? props.selected : undefined,
            disabled: props.disabled,
          }}
          accessibilityHint={
            props.selecting
              ? 'Chạm để chọn hoặc bỏ chọn'
              : 'Vuốt sang trái để xóa hoặc nhấn giữ để chọn nhiều'
          }
          accessibilityActions={
            props.selecting
              ? []
              : [
                  { name: 'revealDelete', label: 'Hiện nút xóa' },
                  { name: 'selectAudio', label: 'Chọn nhiều audio' },
                ]
          }
          onAccessibilityAction={event => {
            if (props.disabled) {
              return;
            }
            if (event.nativeEvent.actionName === 'revealDelete') {
              props.onReveal(true);
            }
            if (event.nativeEvent.actionName === 'selectAudio') {
              props.onSelect();
            }
          }}
          disabled={props.disabled}
          onPress={() =>
            props.selecting ? props.onToggle() : props.onReveal(false)
          }
          onLongPress={props.selecting ? undefined : props.onSelect}
          style={[
            styles.row,
            props.playing && styles.active,
            props.selected && styles.selected,
          ]}
        >
          <Text style={styles.number}>
            {props.selecting
              ? props.selected
                ? '☑'
                : '☐'
              : props.playing
              ? props.waiting
                ? '◷'
                : '♫'
              : String(props.index + 1).padStart(2, '0')}
          </Text>
          <View style={styles.content}>
            <Text numberOfLines={2} style={styles.name}>
              {props.audio.name}
            </Text>
            <Text style={styles.meta}>
              {props.playing
                ? props.waiting
                  ? 'Đã phát · Đang nghỉ'
                  : 'Đang phát'
                : 'MP3 · Đã lưu trên máy'}
            </Text>
          </View>
          {!props.selecting && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${props.playing ? 'Dừng' : 'Phát'} ${
                props.audio.name
              }`}
              disabled={props.disabled}
              onPress={props.onPlay}
              style={styles.play}
            >
              <Text style={styles.playText}>{props.playing ? '■' : '▶'}</Text>
            </Pressable>
          )}
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#C83E4D',
  },
  deleteButton: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: REVEAL_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteText: { color: '#FFFFFF', fontWeight: '700', fontSize: 16 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 18,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E9ECF5',
  },
  active: { backgroundColor: '#EBECFF', borderColor: '#5157DB' },
  selected: { backgroundColor: '#EBECFF', borderColor: '#5157DB' },
  number: { color: '#5157DB', fontSize: 20, fontWeight: '700', width: 44 },
  content: { flex: 1 },
  name: { fontSize: 16, fontWeight: '600', color: '#202542' },
  meta: { fontSize: 12, color: '#737991', marginTop: 6 },
  play: {
    width: 44,
    height: 44,
    marginLeft: 10,
    borderRadius: 22,
    backgroundColor: '#E6E8FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playText: { fontSize: 18, color: '#5157DB' },
});
