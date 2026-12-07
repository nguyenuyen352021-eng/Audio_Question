import { newSrsFields } from './srs';
import React, { useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  pick,
  keepLocalCopy,
  isErrorWithCode,
  errorCodes,
} from '@react-native-documents/picker';
import type { AudioLibrary, AudioQuestion } from './library';
import { localDay } from './library';
import { theme, interactiveStyle } from './theme';
type Props = {
  library: AudioLibrary;
  folderId: string | null;
  onClose: () => void;
  onSave: (
    name: string,
    ids: string[],
    additions: AudioQuestion[],
  ) => Promise<boolean>;
};
export default function CreateGroupModal({
  library,
  folderId,
  onClose,
  onSave,
}: Props) {
  const [name, setName] = useState('');
  const [ids, setIds] = useState<string[]>([]);
  const [additions, setAdditions] = useState<AudioQuestion[]>([]);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const audios = [...library.audios, ...additions].filter(
    audio =>
      (filter === 'all' || (audio.folderId ?? '__unfiled__') === filter) &&
      audio.name.toLocaleLowerCase().includes(search.toLocaleLowerCase()),
  );
  async function importFiles() {
    if (busy) {
      return;
    }
    setBusy(true);
    try {
      const files = await pick({
        mode: 'import',
        type: Platform.OS === 'ios' ? ['public.mp3'] : ['audio/mpeg'],
        allowMultiSelection: true,
      });
      const imported: AudioQuestion[] = [];
      const failed: string[] = [];
      for (const file of files) {
        if (!file.name?.toLowerCase().endsWith('.mp3')) {
          failed.push(file.name ?? 'Tệp không hỗ trợ');
          continue;
        }
        const id = `group-audio-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2)}`;
        const fileName = `${id}.mp3`;
        const [copy] = await keepLocalCopy({
          destination: 'documentDirectory',
          files: [{ uri: file.uri, fileName }],
        });
        if (copy.status !== 'success') {
          failed.push(file.name);
          continue;
        }
        imported.push({
          id,
          name: file.name,
          uri: copy.localUri,
          fileName,
          addedOn: localDay(),
          createdAt: Date.now(),
          ...newSrsFields(),
          folderId,
        });
      }
      setAdditions(previous => [...previous, ...imported]);
      setIds(previous => [...previous, ...imported.map(audio => audio.id)]);
      setFilter('all');
      setSearch('');
      if (failed.length) {
        Alert.alert('Một số tệp chưa được thêm', failed.join('\n'));
      }
    } catch (reason) {
      if (
        !isErrorWithCode(reason) ||
        reason.code !== errorCodes.OPERATION_CANCELED
      ) {
        Alert.alert('Không thể nhập audio', 'Vui lòng thử lại.');
      }
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    if (busy) {
      return;
    }
    if (!name.trim() || !ids.length) {
      setError('Nhập tên nhóm và chọn ít nhất một audio.');
      return;
    }
    setBusy(true);
    try {
      const saved = await onSave(
        name.trim(),
        ids,
        additions.filter(audio => ids.includes(audio.id)),
      );
      if (saved) {
        onClose();
      } else {
        setError('Chưa lưu được nhóm. Vui lòng thử lại.');
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      animationType="slide"
      onRequestClose={() => {
        if (!busy) {
          onClose();
        }
      }}
    >
      <SafeAreaView style={styles.screen}>
        <View style={styles.header}>
          <Text style={styles.title}>Tạo nhóm mới</Text>
          <TextInput
            accessibilityLabel="Tên nhóm"
            value={name}
            onChangeText={setName}
            editable={!busy}
            maxLength={80}
            placeholder="Tên nhóm"
            placeholderTextColor={theme.muted}
            style={styles.input}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Nhập MP3 cho nhóm"
            disabled={busy}
            onPress={importFiles}
            style={interactiveStyle(styles.importButton)}
          >
            <Text style={styles.link}>+ Chọn nhiều MP3 từ thiết bị</Text>
          </Pressable>
          <FlatList
            horizontal
            data={[
              { id: 'all', name: 'Tất cả audio' },
              { id: '__unfiled__', name: 'Chưa phân loại' },
              ...library.folders,
            ]}
            keyExtractor={item => item.id}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filters}
            renderItem={({ item }) => (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: filter === item.id }}
                disabled={busy}
                onPress={() => setFilter(item.id)}
                style={[styles.chip, filter === item.id && styles.selected]}
              >
                <Text style={[styles.link, filter === item.id && styles.white]}>
                  {item.name}
                </Text>
              </Pressable>
            )}
          />
          <TextInput
            accessibilityLabel="Tìm audio cho nhóm"
            placeholder="Tìm audio…"
            placeholderTextColor={theme.muted}
            value={search}
            onChangeText={setSearch}
            editable={!busy}
            style={styles.input}
          />
          <View style={styles.selection}>
            <Text style={styles.meta}>Đã chọn {ids.length} audio</Text>
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() =>
                setIds(previous =>
                  audios.every(audio => previous.includes(audio.id))
                    ? previous.filter(
                        id => !audios.some(audio => audio.id === id),
                      )
                    : [
                        ...new Set([
                          ...previous,
                          ...audios.map(audio => audio.id),
                        ]),
                      ],
                )
              }
            >
              <Text style={styles.link}>Chọn / bỏ chọn danh sách</Text>
            </Pressable>
          </View>
          {!!error && (
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
          )}
        </View>
        <FlatList
          data={audios}
          keyExtractor={item => item.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text style={styles.meta}>Không có audio phù hợp.</Text>
          }
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityLabel={`Thêm vào nhóm ${item.name}`}
              accessibilityState={{ checked: ids.includes(item.id) }}
              disabled={busy}
              onPress={() =>
                setIds(previous =>
                  previous.includes(item.id)
                    ? previous.filter(id => id !== item.id)
                    : [...previous, item.id],
                )
              }
              style={interactiveStyle(styles.audio)}
            >
              <Text style={styles.link}>
                {ids.includes(item.id) ? '☑' : '☐'}
              </Text>
              <Text style={styles.audioName}>{item.name}</Text>
            </Pressable>
          )}
        />
        <View style={styles.footer}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Lưu nhóm mới"
            disabled={busy}
            onPress={save}
            style={interactiveStyle([styles.save, busy && styles.disabled])}
          >
            <Text style={styles.white}>
              {busy ? 'Đang xử lý…' : 'Tạo nhóm'}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={onClose}
            style={styles.cancel}
          >
            <Text style={styles.link}>Hủy</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </Modal>
  );
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.background },
  header: { paddingHorizontal: 20, paddingTop: 16, gap: 8 },
  title: { fontSize: 24, fontWeight: '700', color: theme.text },
  input: {
    minHeight: 48,
    padding: 12,
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: 12,
    backgroundColor: theme.surface,
    color: theme.text,
  },
  importButton: { minHeight: 48, justifyContent: 'center' },
  link: { color: theme.primary, fontSize: 14, fontWeight: '600' },
  filters: { gap: 8 },
  chip: { padding: 12, borderRadius: 12, backgroundColor: theme.primarySoft },
  selected: { backgroundColor: theme.primary },
  white: { color: theme.surface, fontWeight: '600' },
  selection: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  meta: { color: theme.muted, fontSize: 14 },
  error: { color: theme.danger },
  list: { padding: 20, gap: 8 },
  audio: {
    flexDirection: 'row',
    gap: 12,
    padding: 16,
    backgroundColor: theme.surface,
    borderRadius: 12,
    minHeight: 56,
  },
  audioName: { flex: 1, color: theme.text },
  footer: { backgroundColor: theme.surface, padding: 16 },
  save: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.primary,
    borderRadius: 12,
  },
  cancel: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.45 },
});
