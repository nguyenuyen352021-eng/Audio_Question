import AppIcon from './AppIcon';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Sound from 'react-native-sound';
import FormScreen from './FormScreen';
import { type AudioQuestion } from './library';
import { theme, interactiveStyle } from './theme';

type Props = {
  audio: AudioQuestion;
  playing: boolean;
  looping: boolean;
  disabled: boolean;
  player: React.RefObject<Sound | null>;
  status?: string;
  onBack: () => void;
  onPlay: () => void;
  onLoop: () => void;
  onSave: (fields: {
    name: string;
    transcript: string;
    description: string;
  }) => Promise<boolean>;
  onDelete: () => void;
};
const time = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(
    2,
    '0',
  )}`;

export default function AudioDetailScreen(props: Props) {
  const [name, setName] = useState(props.audio.name);
  const [transcript, setTranscript] = useState(props.audio.transcript ?? '');
  const [description, setDescription] = useState(props.audio.description ?? '');
  const [message, setMessage] = useState('');
  const update = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setMessage('');
  };
  async function save() {
    if (!name.trim()) {
      setMessage('Vui lòng nhập tên audio.');
      return;
    }
    const saved = await props.onSave({
      name: name.trim(),
      transcript,
      description,
    });
    setMessage(
      saved
        ? 'Đã lưu thông tin audio.'
        : 'Chưa lưu được thông tin audio. Vui lòng thử lại.',
    );
  }
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  useEffect(() => {
    setPosition(0);
    setDuration(0);
    if (!props.playing) {
      return;
    }
    const timer = setInterval(() => {
      const sound = props.player.current;
      if (sound) {
        setDuration(sound.getDuration?.() ?? 0);
        sound.getCurrentTime?.(seconds => setPosition(seconds));
      }
    }, 250);
    return () => clearInterval(timer);
  }, [props.audio.id, props.playing, props.player]);
  const button = (
    label: string,
    action: () => void,
    selected = false,
    primary = false,
    icon?: 'play' | 'stop',
  ) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      disabled={props.disabled}
      onPress={action}
      style={interactiveStyle([
        styles.button,
        selected && styles.selected,
        primary && styles.saveButton,
      ])}
    >
      {icon && <AppIcon name={icon} size={22} />}
      <Text style={[styles.buttonText, primary && styles.saveText]}>
        {label}
      </Text>
    </Pressable>
  );
  return (
    <FormScreen
      header={
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Quay lại danh sách audio"
            disabled={props.disabled}
            onPress={props.onBack}
            style={interactiveStyle(styles.backButton)}
          >
            <Text style={styles.back}>‹</Text>
          </Pressable>
          <Text accessibilityRole="header" style={styles.headerTitle}>
            Chi tiết audio
          </Text>
          <View style={styles.backButton} />
        </View>
      }
      title={props.audio.name}
      subtitle={`Ngày tạo: ${
        props.audio.createdAt
          ? new Date(props.audio.createdAt).toLocaleString('vi-VN')
          : props.audio.addedOn.split('-').reverse().join('/')
      }`}
      actions={button('Lưu', save, false, true)}
    >
      <View style={styles.player}>
        <Text style={styles.label}>Audio MP3</Text>
        <Text style={styles.meta}>{props.audio.fileName}</Text>
        <View style={styles.track}>
          <View
            style={[
              styles.progress,
              {
                width: `${
                  duration > 0 ? Math.min(100, (position / duration) * 100) : 0
                }%`,
              },
            ]}
          />
        </View>
        <Text style={styles.meta}>
          {time(position)} / {time(duration)}
        </Text>
        <View style={styles.actions}>
          {button(
            props.playing ? 'Dừng' : 'Phát',
            props.onPlay,
            false,
            false,
            props.playing ? 'stop' : 'play',
          )}
          {button('↻ Lặp lại', props.onLoop, props.looping)}
        </View>
        {!!props.status && <Text style={styles.meta}>{props.status}</Text>}
      </View>
      <Text style={styles.label}>Tên audio</Text>
      <TextInput
        accessibilityLabel="Tên audio chi tiết"
        editable={!props.disabled}
        value={name}
        onChangeText={update(setName)}
        maxLength={255}
        style={[styles.input, styles.nameInput]}
      />
      <Text style={styles.label}>Diễn giải (tùy chọn)</Text>
      <TextInput
        accessibilityLabel="Diễn giải audio"
        multiline
        editable={!props.disabled}
        value={transcript}
        onChangeText={update(setTranscript)}
        placeholder="Chưa có diễn giải"
        style={styles.input}
      />
      <Text style={styles.label}>Mô tả (tùy chọn)</Text>
      <TextInput
        accessibilityLabel="Mô tả audio"
        multiline
        editable={!props.disabled}
        value={description}
        onChangeText={update(setDescription)}
        placeholder="Chưa có mô tả"
        style={styles.input}
      />
      {!!message && (
        <Text accessibilityLiveRegion="polite" style={styles.meta}>
          {message}
        </Text>
      )}
      <View style={[styles.actions, styles.deleteActions]}>
        {button('Xóa audio', props.onDelete)}
      </View>
    </FormScreen>
  );
}
const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderColor: theme.border,
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    color: theme.text,
    fontSize: 20,
    fontWeight: '700',
  },
  backButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  back: { color: theme.primary, fontSize: 36, lineHeight: 40 },
  nameInput: { minHeight: 48 },
  player: {
    padding: 16,
    borderRadius: 16,
    backgroundColor: theme.surface,
    gap: 12,
    marginBottom: 16,
  },
  label: { fontSize: 16, fontWeight: '600', color: theme.text, marginTop: 8 },
  meta: { color: theme.muted, fontSize: 14 },
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.border,
    overflow: 'hidden',
  },
  progress: { height: 6, backgroundColor: theme.primary },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 12 },
  deleteActions: { justifyContent: 'flex-end' },
  button: {
    flexDirection: 'row',
    gap: 8,
    padding: 14,
    borderRadius: 12,
    backgroundColor: theme.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButton: { backgroundColor: '#283593' },
  saveText: { color: '#FFFFFF', textAlign: 'center' },
  selected: { borderWidth: 2, borderColor: theme.primary },
  buttonText: { color: theme.primary, fontWeight: '600', fontSize: 16 },
  input: {
    minHeight: 100,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: 12,
    padding: 14,
    color: theme.text,
    backgroundColor: theme.surface,
  },
});
