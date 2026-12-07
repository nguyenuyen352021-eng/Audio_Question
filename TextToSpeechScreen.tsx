import AppIcon from './AppIcon';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Keyboard,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Speech, { type VoiceProps } from '@mhpdev/react-native-speech';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { AudioQuestion } from './library';
import { theme, interactiveStyle } from './theme';

type Props = {
  onOpen: (audio: AudioQuestion) => void;
  audios: AudioQuestion[];
  busy: boolean;
  loadFailed: boolean;
  currentId: string | null;
  status: string;
  selecting: boolean;
  selectedIds: string[];
  onSelect: () => void;
  onCancelSelect: () => void;
  onToggle: (id: string) => void;
  onSelectAll: () => void;
  onConvert: (
    text: string,
    language: string,
    voice: string,
  ) => Promise<boolean>;
  onPlay: (audios: AudioQuestion[]) => void;
  onStop: () => void;
  onDelete: (ids: string[]) => void;
  onAddToFolder: (ids: string[]) => void;
};
export default function TextToSpeechScreen(props: Props) {
  const [text, setText] = useState('');
  const [language, setLanguage] = useState('vi-VN');
  const [voices, setVoices] = useState<VoiceProps[]>([]);
  const [voice, setVoice] = useState('');
  const [voicePicker, setVoicePicker] = useState(false);
  const [voiceError, setVoiceError] = useState(false);
  const [previewing, setPreviewing] = useState<string | null>(null);
  const previewVersion = useRef(0);
  const previewUtterance = useRef<string | null>(null);
  const previewQueue = useRef<Promise<void>>(Promise.resolve());
  const previewMounted = useRef(true);

  function stopPreview() {
    previewVersion.current += 1;
    previewUtterance.current = null;
    setPreviewing(null);
    previewQueue.current = previewQueue.current
      .then(() => Speech.stop())
      .catch(() => {});
  }
  function closeVoicePicker() {
    stopPreview();
    setVoicePicker(false);
  }
  function previewVoice(item: { identifier: string; language: string }) {
    if (previewing === item.identifier) {
      stopPreview();
      return;
    }
    const version = ++previewVersion.current;
    previewUtterance.current = null;
    props.onStop();
    setPreviewing(item.identifier);
    const sample =
      text.trim().slice(0, 240) ||
      (language.startsWith('vi')
        ? 'Xin chào, đây là giọng đọc mẫu. Bạn có thể chọn giọng này để chuyển văn bản thành âm thanh.'
        : 'Hello, this is a voice preview. You can use this voice to turn your text into audio.');
    // Serialize stop/speak calls so rapid taps cannot start an outdated preview.
    previewQueue.current = previewQueue.current
      .then(async () => {
        await Speech.stop();
        if (!previewMounted.current || previewVersion.current !== version) {
          return;
        }
        const id = await Speech.speak(sample, {
          language: item.language,
          ...(item.identifier ? { voice: item.identifier } : {}),
          silentMode: 'ignore',
        });
        if (!previewMounted.current || previewVersion.current !== version) {
          await Speech.stop();
          return;
        }
        previewUtterance.current = id;
      })
      .catch(() => {
        if (previewMounted.current && previewVersion.current === version) {
          previewUtterance.current = null;
          setPreviewing(null);
          Alert.alert(
            'Không thể nghe thử giọng',
            'Vui lòng kiểm tra giọng đọc đã cài trên thiết bị và thử lại.',
          );
        }
      });
  }

  useEffect(() => {
    previewMounted.current = true;
    const finish = ({ id }: { id: string }) => {
      if (previewMounted.current && previewUtterance.current === id) {
        previewUtterance.current = null;
        setPreviewing(null);
      }
    };
    const subscriptions = [
      Speech.onFinish(finish),
      Speech.onStopped(finish),
      Speech.onError(({ id }: { id: string }) => {
        if (previewUtterance.current === id) {
          finish({ id });
          Alert.alert(
            'Không thể nghe thử giọng',
            'Giọng đọc này hiện chưa sử dụng được. Vui lòng thử giọng khác.',
          );
        }
      }),
    ];
    return () => {
      previewMounted.current = false;
      previewVersion.current += 1;
      previewUtterance.current = null;
      subscriptions.forEach(subscription => subscription.remove());
      previewQueue.current = previewQueue.current
        .then(() => Speech.stop())
        .catch(() => {});
    };
  }, []);
  useEffect(() => {
    let active = true;
    Speech.getAvailableVoices()
      .then(result => {
        if (active) {
          setVoices(result);
        }
      })
      .catch(() => {
        if (active) {
          setVoiceError(true);
        }
      });
    return () => {
      active = false;
    };
  }, []);
  const disabled = props.busy || props.loadFailed;
  const chosen = props.audios.filter(audio =>
    props.selectedIds.includes(audio.id),
  );
  const batch = props.selecting ? chosen : props.audios;
  const visibleVoices = voices.filter(item =>
    item.language.toLowerCase().startsWith(language.slice(0, 2)),
  );
  const selectedVoice = voices.find(item => item.identifier === voice);
  function button(
    label: string,
    action: () => void,
    inactive = false,
    danger = false,
    displayLabel = label,
  ) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={disabled || inactive}
        onPress={action}
        style={interactiveStyle([
          styles.action,
          (disabled || inactive) && styles.disabled,
        ])}
      >
        <Text style={[styles.link, danger && styles.danger]}>
          {displayLabel}
        </Text>
      </Pressable>
    );
  }
  return (
    <>
      <FlatList
        style={styles.flex}
        data={props.audios}
        keyExtractor={item => item.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <>
            <View style={styles.composer}>
              <Text style={styles.label}>Nội dung chuyển giọng nói</Text>
              <TextInput
                accessibilityLabel="Nội dung text to speech"
                multiline
                textAlignVertical="top"
                placeholder="Nhập nội dung bạn muốn chuyển thành audio…"
                placeholderTextColor={theme.muted}
                value={text}
                onChangeText={setText}
                editable={!disabled}
                maxLength={4000}
                style={styles.input}
              />
              <Text style={styles.counter}>{text.length}/4.000</Text>
              <View style={styles.languageRow}>
                {[
                  { id: 'vi-VN', label: 'Tiếng Việt' },
                  { id: 'en-US', label: 'English' },
                ].map(item => (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityLabel={item.label}
                    accessibilityState={{ selected: language === item.id }}
                    disabled={disabled}
                    onPress={() => {
                      setLanguage(item.id);
                      setVoice('');
                    }}
                    style={interactiveStyle([
                      styles.chip,
                      language === item.id && styles.selectedChip,
                    ])}
                  >
                    <Text
                      style={[
                        styles.link,
                        language === item.id && styles.white,
                      ]}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                ))}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Chọn giọng đọc"
                  disabled={disabled}
                  onPress={() => setVoicePicker(true)}
                  accessibilityState={{ disabled }}
                  accessibilityValue={{
                    text: selectedVoice?.name ?? 'Giọng mặc định',
                  }}
                  style={interactiveStyle([
                    styles.voiceButton,
                    disabled && styles.disabled,
                  ])}
                >
                  <Text numberOfLines={1} style={styles.voiceName}>
                    {selectedVoice?.name ?? 'Giọng mặc định'}
                  </Text>
                  <Text accessible={false} style={styles.voiceChevron}>
                    ⌄
                  </Text>
                </Pressable>
              </View>
              {voiceError && (
                <Text style={styles.hint}>
                  Chưa tải được danh sách giọng. Bạn vẫn có thể thử giọng mặc
                  định.
                </Text>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Chuyển thành MP3"
                disabled={disabled || !text.trim()}
                onPress={async () => {
                  Keyboard.dismiss();
                  await props.onConvert(text, language, voice);
                }}
                style={interactiveStyle([
                  styles.convert,
                  (disabled || !text.trim()) && styles.disabled,
                ])}
              >
                {props.busy ? (
                  <ActivityIndicator color={theme.surface} />
                ) : (
                  <Text style={styles.convertText}>Chuyển thành MP3</Text>
                )}
              </Pressable>
              <Text style={styles.hint}>
                MP3 được lưu trên thiết bị trong bộ nhớ ứng dụng.
              </Text>
            </View>
            <View style={styles.listHeading}>
              <View style={styles.flex}>
                <Text style={styles.title}>Audio đã chuyển</Text>
                <Text style={styles.hint}>
                  {props.audios.length} audio
                  {props.selecting ? ` · Đã chọn ${chosen.length}` : ''}
                </Text>
              </View>
              {button(
                props.selecting ? 'Hủy chọn' : 'Chọn nhiều',
                props.selecting ? props.onCancelSelect : props.onSelect,
                !props.audios.length,
              )}
            </View>
            {!!props.audios.length && (
              <View style={styles.batch}>
                {props.selecting &&
                  button(
                    chosen.length === props.audios.length
                      ? 'Bỏ chọn tất cả'
                      : 'Chọn tất cả',
                    props.onSelectAll,
                  )}
                {button(
                  props.currentId
                    ? 'Dừng phát'
                    : props.selecting
                    ? 'Phát đã chọn'
                    : 'Phát tất cả',
                  () =>
                    props.currentId ? props.onStop() : props.onPlay(batch),
                  !props.currentId && !batch.length,
                )}
                {props.selecting && (
                  <>
                    {button(
                      'Thêm vào thư mục',
                      () => props.onAddToFolder(chosen.map(audio => audio.id)),
                      !chosen.length,
                    )}
                    {button(
                      'Xóa đã chọn',
                      () => props.onDelete(chosen.map(audio => audio.id)),
                      !chosen.length,
                      true,
                    )}
                  </>
                )}
              </View>
            )}
            {props.loadFailed && (
              <Text accessibilityRole="alert" style={styles.danger}>
                Không tải được thư viện. Vui lòng mở lại ứng dụng.
              </Text>
            )}
            {!!props.audios.length && (
              <Text accessibilityLiveRegion="polite" style={styles.status}>
                {props.status}
              </Text>
            )}
          </>
        }
        ListEmptyComponent={
          <Text style={styles.empty}>
            Chưa có audio. Nhập văn bản rồi bấm Chuyển thành MP3 để tạo file đầu
            tiên.
          </Text>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardHeading}>
              {props.selecting && (
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityLabel={`Chọn ${item.name}`}
                  accessibilityState={{
                    checked: props.selectedIds.includes(item.id),
                  }}
                  disabled={disabled}
                  onPress={() => props.onToggle(item.id)}
                  style={styles.checkbox}
                >
                  <Text style={styles.checkIcon}>
                    {props.selectedIds.includes(item.id) ? '☑' : '☐'}
                  </Text>
                </Pressable>
              )}
              <Pressable
                disabled={disabled}
                accessibilityRole="button"
                accessibilityLabel={`Audio ${item.name}`}
                onPress={() =>
                  props.selecting ? props.onToggle(item.id) : props.onOpen(item)
                }
                style={styles.flex}
              >
                <Text numberOfLines={2} style={styles.label}>
                  {item.name}
                </Text>
                <Text style={styles.hint}>
                  MP3 · {item.addedOn.split('-').reverse().join('/')}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${
                  props.currentId === item.id ? 'Dừng' : 'Phát'
                } ${item.name}`}
                disabled={disabled}
                onPress={() =>
                  props.currentId === item.id
                    ? props.onStop()
                    : props.onPlay([item])
                }
                style={interactiveStyle(styles.play)}
              >
                <AppIcon
                  name={props.currentId === item.id ? 'stop' : 'play'}
                  size={24}
                />
              </Pressable>
            </View>
            <View style={styles.cardActions}>
              {button(
                `Thêm vào thư mục ${item.name}`,
                () => props.onAddToFolder([item.id]),
                false,
                false,
                'Thêm vào thư mục',
              )}
              {button(
                `Xóa ${item.name}`,
                () => props.onDelete([item.id]),
                false,
                true,
                'Xóa',
              )}
            </View>
          </View>
        )}
      />
      <Modal
        visible={voicePicker}
        transparent
        animationType="fade"
        onRequestClose={closeVoicePicker}
      >
        <SafeAreaView style={styles.overlay}>
          <View style={styles.dialog}>
            <Text style={styles.title}>Chọn giọng đọc</Text>
            <FlatList
              data={[
                { identifier: '', name: 'Giọng mặc định', language },
                ...visibleVoices,
              ]}
              keyExtractor={item => item.identifier}
              renderItem={({ item }) => (
                <View style={styles.voiceRow}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Chọn giọng ${item.name}`}
                    accessibilityState={{ selected: voice === item.identifier }}
                    onPress={() => {
                      setVoice(item.identifier);
                      closeVoicePicker();
                    }}
                    style={styles.voiceOption}
                  >
                    <Text style={styles.label}>
                      {voice === item.identifier ? '● ' : ''}
                      {item.name}
                    </Text>
                    <Text style={styles.hint}>{item.language}</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${
                      previewing === item.identifier
                        ? 'Dừng nghe thử'
                        : 'Nghe thử'
                    } ${item.name}`}
                    accessibilityState={{
                      selected: previewing === item.identifier,
                    }}
                    onPress={() => previewVoice(item)}
                    style={interactiveStyle([
                      styles.play,
                      previewing === item.identifier && styles.previewActive,
                    ])}
                  >
                    <AppIcon
                      name={previewing === item.identifier ? 'stop' : 'play'}
                      size={24}
                      color={
                        previewing === item.identifier
                          ? theme.surface
                          : theme.primary
                      }
                    />
                  </Pressable>
                </View>
              )}
            />
            {button('Đóng chọn giọng', closeVoicePicker)}
          </View>
        </SafeAreaView>
      </Modal>
    </>
  );
}
const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { paddingHorizontal: 20, paddingBottom: 20, gap: 12 },
  composer: {
    padding: 16,
    backgroundColor: theme.surface,
    borderRadius: 20,
    gap: 8,
  },
  label: { fontSize: 16, lineHeight: 23, fontWeight: '600', color: theme.text },
  input: {
    minHeight: 140,
    maxHeight: 240,
    fontSize: 16,
    lineHeight: 24,
    color: theme.text,
    padding: 12,
    backgroundColor: theme.background,
    borderRadius: 12,
  },
  counter: { textAlign: 'right', fontSize: 12, color: theme.muted },
  languageRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  chip: {
    padding: 10,
    minHeight: 44,
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: theme.primarySoft,
  },
  selectedChip: { backgroundColor: theme.primary },
  white: { color: theme.surface },
  voiceButton: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: 12,
    backgroundColor: theme.background,
  },
  voiceName: { flex: 1, fontSize: 16, lineHeight: 24, color: theme.text },
  voiceChevron: { fontSize: 20, color: theme.muted },
  convert: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.primary,
    borderRadius: 14,
  },
  convertText: { color: theme.surface, fontSize: 16, fontWeight: '700' },
  hint: { fontSize: 12, lineHeight: 18, color: theme.muted, marginTop: 3 },
  listHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 20,
    gap: 8,
  },
  title: { fontSize: 19, fontWeight: '700', color: theme.text },
  link: { color: theme.primary, fontWeight: '600', fontSize: 14 },
  action: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  danger: { color: theme.danger },
  batch: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 4,
  },
  status: { color: theme.muted, fontSize: 13, lineHeight: 20 },
  empty: {
    color: theme.muted,
    textAlign: 'center',
    paddingVertical: 30,
    lineHeight: 22,
  },
  card: {
    backgroundColor: theme.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: theme.border,
  },
  cardHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  play: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.primarySoft,
  },
  cardActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    marginTop: 6,
  },
  checkbox: { minWidth: 32, minHeight: 44, justifyContent: 'center' },
  checkIcon: { color: theme.primary, fontSize: 24 },
  overlay: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
    backgroundColor: 'rgba(32,37,66,0.45)',
  },
  dialog: {
    backgroundColor: theme.surface,
    padding: 20,
    borderRadius: 20,
    maxHeight: '80%',
  },
  voiceRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  previewActive: { backgroundColor: theme.primary },
  voiceOption: {
    flex: 1,
    minHeight: 56,
    justifyContent: 'center',
    paddingVertical: 8,
  },
  disabled: { opacity: 0.45 },
});
