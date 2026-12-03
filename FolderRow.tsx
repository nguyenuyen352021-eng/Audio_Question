import React, { useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { AudioFolder } from './library';
import { theme, interactiveStyle } from './theme';

type Props = {
  folder: AudioFolder;
  count: number;
  revealed: boolean;
  disabled: boolean;
  selecting: boolean;
  selected: boolean;
  onToggle: () => void;
  onReveal: (open: boolean) => void;
  onOpen: () => void;
  onAdd: () => void;
  onEdit: () => void;
  onDelete: () => void;
};

export default function FolderRow(props: Props) {
  const offset = useRef(new Animated.Value(0)).current;
  const width = props.folder.id === '__unfiled__' ? 76 : 244;
  useEffect(() => {
    Animated.spring(offset, {
      toValue: props.revealed && !props.selecting ? -width : 0,
      useNativeDriver: true,
      bounciness: 0,
    }).start();
  }, [offset, props.revealed, props.selecting, width]);

  const latest = useRef(props);
  latest.current = props;
  const swiping = useRef(false);
  const suppressPress = useRef(false);
  const dragStart = useRef(0);
  const dragPosition = useRef(0);

  const responder = useMemo(() => {
    const settle = (open: boolean) => {
      Animated.spring(offset, {
        toValue: open ? -width : 0,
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
        dragStart.current = latest.current.revealed ? -width : 0;
        dragPosition.current = dragStart.current;
        offset.stopAnimation();
      },
      onPanResponderMove: (_, gesture) => {
        dragPosition.current = Math.max(
          -width,
          Math.min(0, dragStart.current + gesture.dx),
        );
        offset.setValue(dragPosition.current);
      },
      onPanResponderRelease: (_, gesture) => finish(gesture.dx, gesture.vx),
      onPanResponderTerminationRequest: () => false,
      onPanResponderTerminate: () =>
        finish(dragPosition.current - dragStart.current, 0),
    });
  }, [offset, width]);

  return (
    <View style={styles.container}>
      <View
        style={styles.actions}
        pointerEvents={
          props.revealed && !props.selecting && !props.disabled
            ? 'auto'
            : 'none'
        }
        accessibilityElementsHidden={!props.revealed}
        importantForAccessibility={
          props.revealed ? 'auto' : 'no-hide-descendants'
        }
      >
        {[
          {
            label: '+ Audio',
            accessibilityLabel: `Thêm audio vào ${props.folder.name}`,
            onPress: props.onAdd,
            color: '#5157DB',
          },
          ...(props.folder.id === '__unfiled__'
            ? []
            : [
                {
                  label: 'Sửa',
                  accessibilityLabel: `Sửa thư mục ${props.folder.name}`,
                  onPress: props.onEdit,
                  color: '#68718C',
                },
                {
                  label: 'Xóa',
                  accessibilityLabel: `Xóa thư mục ${props.folder.name}`,
                  onPress: props.onDelete,
                  color: '#C83E4D',
                },
              ]),
        ].map(action => (
          <Pressable
            key={action.label}
            accessibilityRole="button"
            accessibilityLabel={
              props.revealed ? action.accessibilityLabel : undefined
            }
            disabled={props.disabled}
            onPress={action.onPress}
            style={interactiveStyle([
              styles.action,
              { backgroundColor: action.color },
            ])}
          >
            <Text style={styles.actionText}>{action.label}</Text>
          </Pressable>
        ))}
      </View>
      <Animated.View
        {...responder.panHandlers}
        style={{ transform: [{ translateX: offset }] }}
      >
        <Pressable
          accessibilityRole={
            props.selecting && props.folder.id !== '__unfiled__'
              ? 'checkbox'
              : 'button'
          }
          accessibilityState={{
            checked: props.selecting ? props.selected : undefined,
            disabled: props.disabled,
          }}
          accessibilityLabel={`${
            props.selecting ? 'Chọn thư mục' : 'Mở thư mục'
          } ${props.folder.name}`}
          accessibilityHint={
            props.selecting
              ? props.folder.id === '__unfiled__'
                ? 'Thư mục hệ thống không thể xóa'
                : 'Chạm để chọn hoặc bỏ chọn thư mục'
              : 'Vuốt sang trái để hiện các thao tác thư mục'
          }
          accessibilityActions={[
            { name: 'revealActions', label: 'Hiện thao tác thư mục' },
          ]}
          onAccessibilityAction={event => {
            if (
              !props.disabled &&
              !props.selecting &&
              event.nativeEvent.actionName === 'revealActions'
            ) {
              props.onReveal(true);
            }
          }}
          disabled={props.disabled}
          onPressIn={() => {
            if (!swiping.current) {
              suppressPress.current = false;
            }
          }}
          onPress={() => {
            if (swiping.current || suppressPress.current) {
              return;
            }
            if (props.selecting) {
              props.onToggle();
              return;
            }
            props.revealed ? props.onReveal(false) : props.onOpen();
          }}
          style={interactiveStyle([
            styles.row,
            props.selected && styles.selected,
          ])}
        >
          <Text style={styles.icon}>
            {props.selecting && props.folder.id !== '__unfiled__'
              ? props.selected
                ? '☑'
                : '☐'
              : '▣'}
          </Text>
          <View style={styles.content}>
            <Text numberOfLines={1} style={styles.name}>
              {props.folder.name}
            </Text>
            <Text style={styles.meta}>{props.count} audio</Text>
          </View>
          {!props.selecting && <Text style={styles.icon}>›</Text>}
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  selected: { backgroundColor: theme.primarySoft, borderColor: theme.primary },
  container: {
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#E6E8F2',
  },
  actions: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    flexDirection: 'row',
    gap: 8,
  },
  action: {
    borderRadius: 12,
    width: 76,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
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
  icon: { color: '#5157DB', fontSize: 20, fontWeight: '700', width: 30 },
  content: { flex: 1 },
  name: { fontSize: 16, lineHeight: 23, fontWeight: '600', color: theme.text },
  meta: { fontSize: 14, lineHeight: 20, color: theme.muted, marginTop: 6 },
});
