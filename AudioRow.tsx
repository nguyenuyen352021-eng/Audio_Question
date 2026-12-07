import AppIcon from './AppIcon';
import React, { useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MARKING_LABELS, type AudioQuestion } from './library';
import { theme, interactiveStyle } from './theme';

type Props = {
  audio: AudioQuestion;
  index: number;
  playing: boolean;
  looping: boolean;
  onLoop: () => void;
  hideLoop?: boolean;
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
  onEdit: () => void;
  onOpen: () => void;
};
const REVEAL_WIDTH = 168;

export default function AudioRow(props: Props) {
  const offset = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(offset, {
      toValue: props.revealed && !props.selecting ? -REVEAL_WIDTH : 0,
      useNativeDriver: true,
      bounciness: 0,
    }).start();
  }, [offset, props.revealed, props.selecting]);

  const latest = useRef(props);
  latest.current = props;
  const swiping = useRef(false);
  const suppressPress = useRef(false);
  const dragStart = useRef(0);
  const dragPosition = useRef(0);

  const responder = useMemo(() => {
    const settle = (open: boolean) => {
      Animated.spring(offset, {
        toValue: open ? -REVEAL_WIDTH : 0,
        useNativeDriver: true,
        bounciness: 0,
      }).start();
    };
    const shouldCapture = (_: unknown, gesture: { dx: number; dy: number }) =>
      !latest.current.disabled &&
      !latest.current.selecting &&
      Math.abs(gesture.dx) > 10 &&
      Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5;
    const finish = (dx: number, vx: number) => {
      swiping.current = false;
      suppressPress.current = true;
      const position = dragStart.current + dx;
      const open = vx < -0.3 || (vx <= 0.3 && position < -36);
      latest.current.onReveal(open);
      settle(open);
    };
    return PanResponder.create({
      onMoveShouldSetPanResponder: shouldCapture,
      onMoveShouldSetPanResponderCapture: shouldCapture,
      onPanResponderGrant: () => {
        swiping.current = true;
        suppressPress.current = true;
        dragStart.current = latest.current.revealed ? -REVEAL_WIDTH : 0;
        dragPosition.current = dragStart.current;
        offset.stopAnimation();
      },
      onPanResponderMove: (_, gesture) => {
        dragPosition.current = Math.max(
          -REVEAL_WIDTH,
          Math.min(0, dragStart.current + gesture.dx),
        );
        offset.setValue(dragPosition.current);
      },
      onPanResponderRelease: (_, gesture) => finish(gesture.dx, gesture.vx),
      onPanResponderTerminationRequest: () => false,
      onPanResponderTerminate: () =>
        finish(dragPosition.current - dragStart.current, 0),
    });
  }, [offset]);

  return (
    <View style={styles.container}>
      <View
        style={styles.actions}
        pointerEvents={
          props.revealed && !props.selecting && !props.disabled
            ? 'auto'
            : 'none'
        }
        accessibilityElementsHidden={!props.revealed || props.selecting}
        importantForAccessibility={
          props.revealed && !props.selecting ? 'auto' : 'no-hide-descendants'
        }
      >
        {[
          { label: 'Sửa', onPress: props.onEdit, color: '#68718C' },
          { label: 'Xóa', onPress: props.onDelete, color: '#C83E4D' },
        ].map(action => (
          <Pressable
            key={action.label}
            accessibilityRole="button"
            accessibilityLabel={
              props.revealed && !props.selecting
                ? `${action.label} ${props.audio.name}`
                : undefined
            }
            disabled={props.disabled || props.selecting}
            onPress={action.onPress}
            style={interactiveStyle([
              styles.actionButton,
              { backgroundColor: action.color },
            ])}
          >
            <Text style={styles.deleteText}>{action.label}</Text>
          </Pressable>
        ))}
      </View>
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
              : 'Chạm để mở chi tiết, vuốt sang trái để sửa, xóa hoặc nhấn giữ để chọn nhiều'
          }
          accessibilityActions={
            props.selecting
              ? []
              : [
                  { name: 'revealDelete', label: 'Hiện nút sửa và xóa' },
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
          onPressIn={() => {
            if (!swiping.current) {
              suppressPress.current = false;
            }
          }}
          onPress={() => {
            if (!swiping.current && !suppressPress.current) {
              if (props.selecting) {
                props.onToggle();
              } else {
                props.onReveal(false);
                props.onOpen();
              }
            }
          }}
          onLongPress={props.selecting ? undefined : props.onSelect}
          style={interactiveStyle([
            styles.row,
            props.playing && styles.active,
            props.selected && styles.selected,
          ])}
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
                : `Ngày tạo: ${props.audio.addedOn
                    .split('-')
                    .reverse()
                    .join('/')}`}
            </Text>
            {props.audio.markingStatus && (
              <Text
                style={[
                  styles.badge,
                  props.audio.markingStatus === 'mastered'
                    ? styles.mastered
                    : styles.review,
                ]}
              >
                {MARKING_LABELS[props.audio.markingStatus]}
              </Text>
            )}
          </View>
          {!props.selecting && (
            <View style={styles.playbackActions}>
              {!props.hideLoop && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Lặp audio ${props.audio.name}`}
                  accessibilityState={{
                    selected: props.looping,
                    disabled: props.disabled,
                  }}
                  accessibilityHint="Bật hoặc tắt lặp vô hạn audio này"
                  disabled={props.disabled}
                  onPress={props.onLoop}
                  style={interactiveStyle([
                    styles.loop,
                    props.looping && styles.loopActive,
                  ])}
                >
                  <Text
                    style={[
                      styles.loopIcon,
                      props.looping && styles.loopIconActive,
                    ]}
                  >
                    ↻
                  </Text>
                </Pressable>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${props.playing ? 'Dừng' : 'Phát'} ${
                  props.audio.name
                }`}
                disabled={props.disabled}
                onPress={props.onPlay}
                style={interactiveStyle(styles.play)}
              >
                <AppIcon name={props.playing ? 'stop' : 'play'} size={24} />
              </Pressable>
            </View>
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
    backgroundColor: theme.background,
  },
  actions: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    width: (REVEAL_WIDTH - 8) / 2,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteText: { color: '#FFFFFF', fontWeight: '700', fontSize: 16 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    minHeight: 80,
    gap: 8,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E9ECF5',
  },
  active: { backgroundColor: '#EBECFF', borderColor: '#5157DB' },
  selected: { backgroundColor: '#EBECFF', borderColor: '#5157DB' },
  number: { color: '#5157DB', fontSize: 20, fontWeight: '700', width: 44 },
  content: { flex: 1 },
  name: { fontSize: 16, lineHeight: 23, fontWeight: '600', color: theme.text },
  meta: { fontSize: 14, lineHeight: 20, color: theme.muted, marginTop: 6 },
  badge: {
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    marginTop: 8,
    overflow: 'hidden',
  },
  mastered: { backgroundColor: theme.primarySoft, color: theme.primary },
  review: { backgroundColor: '#FFF1E7', color: '#8A4815' },
  playbackActions: { alignItems: 'center', gap: 4 },
  loop: {
    width: 48,
    height: 48,
    borderRadius: 22,
    backgroundColor: theme.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loopActive: { backgroundColor: theme.primary },
  loopIcon: { color: theme.primary, fontSize: 26, lineHeight: 28 },
  loopIconActive: { color: theme.surface },
  play: {
    width: 48,
    height: 48,
    borderRadius: 22,
    backgroundColor: '#E6E8FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
