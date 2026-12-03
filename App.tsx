import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  FlatList,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  pick,
  keepLocalCopy,
  isErrorWithCode,
  errorCodes,
  type DocumentPickerResponse,
} from '@react-native-documents/picker';
import Sound from 'react-native-sound';
import { playbackUri } from './audioPath';
import AudioRow from './AudioRow';
import FolderRow from './FolderRow';

import {
  LIBRARY_KEY,
  LEGACY_KEY,
  localDay,
  parseLibrary,
  migrateLegacy,
  type AudioLibrary,
  type AudioQuestion,
} from './library';

function AudioQuestions() {
  const [library, setLibrary] = useState<AudioLibrary>({
    audios: [],
    folders: [],
  });
  const [tab, setTab] = useState<'today' | 'folders'>('today');
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [revealedFolderId, setRevealedFolderId] = useState<string | null>(null);
  const [folderModal, setFolderModal] = useState(false);
  const [folderName, setFolderName] = useState('');
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [revealedId, setRevealedId] = useState<string | null>(null);
  const [destinationModal, setDestinationModal] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [loadFailed, setLoadFailed] = useState(false);
  const [today, setToday] = useState(localDay);
  const folders = [
    ...library.folders,
    ...(selectedFolderId === '__unfiled__' ||
    library.audios.some(audio => audio.folderId === null)
      ? [{ id: '__unfiled__', name: 'Chưa phân loại' }]
      : []),
  ];
  const selectedFolder = folders.find(folder => folder.id === selectedFolderId);
  const showingFolders = tab === 'folders' && selectedFolderId === null;
  const audios =
    tab === 'today'
      ? library.audios.filter(audio => audio.addedOn === today)
      : library.audios.filter(
          audio =>
            audio.folderId ===
            (selectedFolderId === '__unfiled__' ? null : selectedFolderId),
        );
  const [playMode, setPlayMode] = useState<'all' | 'single'>('all');
  const [pending, setPending] = useState<DocumentPickerResponse[]>([]);
  const [busy, setBusy] = useState(true);
  const [current, setCurrent] = useState<{
    id: string;
    index: number;
    total: number;
  } | null>(null);
  const [finished, setFinished] = useState(false);
  const [gap, setGap] = useState<number | 'custom'>(0);
  const [customGap, setCustomGap] = useState('');
  const [gapUnit, setGapUnit] = useState<'seconds' | 'minutes'>('seconds');
  const [remaining, setRemaining] = useState<number | null>(null);
  const waitTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const customSeconds =
    Number(customGap.trim().replace(',', '.')) *
    (gapUnit === 'minutes' ? 60 : 1);
  const validCustomGap =
    /^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(customGap.trim()) &&
    Number.isFinite(customSeconds) &&
    customSeconds > 0 &&
    customSeconds <= 86400;
  const gapSeconds = gap === 'custom' ? customSeconds : gap;
  const player = useRef<Sound | null>(null);
  const generation = useRef(0);
  const operation = useRef(false);

  const stop = useCallback(() => {
    generation.current += 1;
    if (waitTimer.current !== null) {
      clearInterval(waitTimer.current);
      waitTimer.current = null;
    }
    setRemaining(null);
    player.current?.release();
    player.current = null;
    setCurrent(null);
  }, []);

  useEffect(() => {
    let mounted = true;
    async function load() {
      const raw = await AsyncStorage.getItem(LIBRARY_KEY);
      if (raw !== null) {
        const restored = parseLibrary(raw);
        if (mounted) {
          setLibrary(restored);
        }
        return;
      }
      const legacy = await AsyncStorage.getItem(LEGACY_KEY);
      if (legacy !== null) {
        const migrated = migrateLegacy(legacy, localDay());
        await AsyncStorage.setItem(LIBRARY_KEY, JSON.stringify(migrated));
        if (mounted) {
          setLibrary(migrated);
        }
      }
    }
    const dateTimer = setInterval(() => setToday(localDay()), 60000);
    load()
      .catch(() => {
        if (mounted) {
          setLoadFailed(true);
          Alert.alert(
            'Không thể tải danh sách',
            'Vui lòng đóng và mở lại ứng dụng.',
          );
        }
      })
      .finally(() => {
        if (mounted) {
          setBusy(false);
        }
      });
    return () => {
      mounted = false;
      clearInterval(dateTimer);
      generation.current += 1;
      if (waitTimer.current !== null) {
        clearInterval(waitTimer.current);
      }
      player.current?.release();
      player.current = null;
    };
  }, []);

  const changePage = useCallback(
    (nextTab: 'today' | 'folders', folderId: string | null = null) => {
      stop();
      setFinished(false);
      setSelecting(false);
      setSelectedIds([]);
      setRevealedId(null);
      setRevealedFolderId(null);
      setTab(nextTab);
      setSelectedFolderId(folderId);
    },
    [stop],
  );

  useEffect(() => {
    if (selectedFolderId === null && !selecting) {
      return;
    }
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (!busy) {
          if (selecting) {
            setSelecting(false);
            setSelectedIds([]);
            return true;
          }
          changePage('folders');
        }
        return true;
      },
    );
    return () => subscription.remove();
  }, [selectedFolderId, selecting, busy, changePage]);

  function selectAudio(id?: string) {
    if (busy || loadFailed) {
      return;
    }
    stop();
    setFinished(false);
    setRevealedId(null);
    setSelecting(true);
    setSelectedIds(id ? [id] : []);
  }

  function toggleAudio(id: string) {
    setSelectedIds(previous =>
      previous.includes(id)
        ? previous.filter(value => value !== id)
        : [...previous, id],
    );
  }

  async function commitAudioChange(next: AudioLibrary) {
    if (operation.current || loadFailed) {
      return;
    }
    operation.current = true;
    setBusy(true);
    stop();
    setFinished(false);
    try {
      await AsyncStorage.setItem(LIBRARY_KEY, JSON.stringify(next));
      setLibrary(next);
      setSelecting(false);
      setSelectedIds([]);
      setRevealedId(null);
      setDestinationModal(false);
      setNewFolderName('');
    } catch {
      Alert.alert(
        'Không thể cập nhật audio',
        'Thay đổi chưa được lưu. Vui lòng thử lại.',
      );
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }

  async function deleteAudios(ids: string[]) {
    if (!ids.length) {
      return;
    }
    await commitAudioChange({
      ...library,
      audios: library.audios.filter(audio => !ids.includes(audio.id)),
    });
  }

  async function putInFolder(folderId?: string) {
    if (!selectedIds.length) {
      return;
    }
    if (folderId) {
      if (!library.folders.some(folder => folder.id === folderId)) {
        return;
      }
      await commitAudioChange({
        ...library,
        audios: library.audios.map(audio =>
          selectedIds.includes(audio.id) ? { ...audio, folderId } : audio,
        ),
      });
      return;
    }
    const name = newFolderName.trim();
    if (!name) {
      Alert.alert('Chưa có tên thư mục', 'Vui lòng nhập tên thư mục mới.');
      return;
    }
    if (
      folders.some(
        folder => folder.name.toLocaleLowerCase() === name.toLocaleLowerCase(),
      )
    ) {
      Alert.alert(
        'Tên thư mục đã tồn tại',
        'Chọn thư mục có sẵn hoặc nhập tên khác.',
      );
      return;
    }
    const folder = {
      id: `folder-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      name,
    };
    await commitAudioChange({
      folders: [...library.folders, folder],
      audios: library.audios.map(audio =>
        selectedIds.includes(audio.id)
          ? { ...audio, folderId: folder.id }
          : audio,
      ),
    });
  }

  function openFolderEditor(folderId: string | null = null) {
    setRevealedFolderId(null);
    setEditingFolderId(folderId);
    setFolderName(
      library.folders.find(folder => folder.id === folderId)?.name ?? '',
    );
    setFolderModal(true);
  }

  function confirmDeleteFolder(folderId: string) {
    const folder = library.folders.find(item => item.id === folderId);
    if (!folder || busy || loadFailed) {
      return;
    }
    setRevealedFolderId(null);
    Alert.alert(
      'Xóa thư mục',
      `Xóa “${folder.name}”? Audio bên trong sẽ được chuyển về “Chưa phân loại”.`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xóa',
          style: 'destructive',
          onPress: () => deleteFolder(folderId),
        },
      ],
    );
  }

  async function deleteFolder(folderId: string) {
    if (operation.current || loadFailed) {
      return;
    }
    operation.current = true;
    setBusy(true);
    try {
      const next = {
        folders: library.folders.filter(folder => folder.id !== folderId),
        audios: library.audios.map(audio =>
          audio.folderId === folderId ? { ...audio, folderId: null } : audio,
        ),
      };
      await AsyncStorage.setItem(LIBRARY_KEY, JSON.stringify(next));
      setLibrary(next);
      changePage('folders');
    } catch {
      Alert.alert(
        'Không thể xóa thư mục',
        'Thay đổi chưa được lưu. Vui lòng thử lại.',
      );
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }

  async function createFolder() {
    const name = folderName.trim();
    if (!name) {
      Alert.alert('Chưa có tên thư mục', 'Vui lòng nhập tên thư mục.');
      return;
    }
    if (
      folders.some(
        folder =>
          folder.id !== editingFolderId &&
          folder.name.toLocaleLowerCase() === name.toLocaleLowerCase(),
      )
    ) {
      Alert.alert('Tên thư mục đã tồn tại', 'Vui lòng chọn tên khác.');
      return;
    }
    if (operation.current || loadFailed) {
      return;
    }
    operation.current = true;
    setBusy(true);
    try {
      const folder = {
        id:
          editingFolderId ??
          `folder-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        name,
      };
      const next = {
        ...library,
        folders: editingFolderId
          ? library.folders.map(item =>
              item.id === editingFolderId ? folder : item,
            )
          : [...library.folders, folder],
      };
      await AsyncStorage.setItem(LIBRARY_KEY, JSON.stringify(next));
      setLibrary(next);
      setFolderModal(false);
      setFolderName('');
      changePage('folders', folder.id);
    } catch {
      Alert.alert('Không thể lưu thư mục', 'Vui lòng thử lại.');
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }

  async function chooseFiles() {
    if (operation.current || loadFailed) {
      return;
    }
    operation.current = true;
    setBusy(true);
    try {
      const files = await pick({
        // The system picker grants access only to files selected by the user.
        mode: 'import',
        type: Platform.OS === 'ios' ? ['public.mp3'] : ['audio/mpeg'],
        allowMultiSelection: true,
      });
      const mp3s = files.filter(file =>
        file.name?.toLowerCase().endsWith('.mp3'),
      );
      if (mp3s.length !== files.length) {
        Alert.alert(
          'Chỉ hỗ trợ MP3',
          'Các tệp không có đuôi .mp3 đã được bỏ qua.',
        );
      }
      setPending(mp3s);
    } catch (error) {
      if (
        !isErrorWithCode(error) ||
        error.code !== errorCodes.OPERATION_CANCELED
      ) {
        Alert.alert('Không thể chọn tệp', 'Vui lòng thử lại.');
      }
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }

  async function saveFiles() {
    if (operation.current || loadFailed || !pending.length) {
      return;
    }
    operation.current = true;
    setBusy(true);
    try {
      const additions: AudioQuestion[] = [];
      const failed: string[] = [];
      for (const [index, file] of pending.entries()) {
        const id = `${Date.now()}-${index}-${Math.random()
          .toString(36)
          .slice(2)}`;
        const fileName = `${id}.mp3`;
        const [copy] = await keepLocalCopy({
          destination: 'documentDirectory',
          files: [{ uri: file.uri, fileName }],
        });
        if (copy.status === 'success') {
          additions.push({
            id,
            name: file.name!,
            uri: copy.localUri,
            fileName,
            folderId:
              tab === 'folders' && selectedFolderId !== '__unfiled__'
                ? selectedFolderId
                : null,
            addedOn: localDay(),
          });
        } else {
          failed.push(file.name!);
        }
      }
      if (additions.length) {
        const next = { ...library, audios: [...library.audios, ...additions] };
        await AsyncStorage.setItem(LIBRARY_KEY, JSON.stringify(next));
        setLibrary(next);
        setToday(localDay());
        setFinished(false);
      }
      setPending(pending.filter(file => failed.includes(file.name!)));
      if (failed.length) {
        Alert.alert(
          'Một số tệp chưa được lưu',
          `${failed.join('\n')}\nVui lòng thử lưu lại.`,
        );
      }
    } catch {
      Alert.alert(
        'Không thể lưu',
        'Vui lòng kiểm tra dung lượng máy và thử lại.',
      );
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }

  function playQueue(queue: AudioQuestion[], mode: 'all' | 'single') {
    if (!queue.length || loadFailed) {
      return;
    }
    if (queue.length > 1 && gap === 'custom' && !validCustomGap) {
      Alert.alert(
        'Thời gian chưa hợp lệ',
        'Nhập thời gian lớn hơn 0 và không quá 24 giờ.',
      );
      return;
    }
    stop();
    setPlayMode(mode);
    setFinished(false);
    Sound.setCategory('Playback');
    const token = ++generation.current;
    const playNext = (index: number) => {
      if (generation.current !== token) {
        return;
      }
      if (index === queue.length) {
        player.current = null;
        setCurrent(null);
        setFinished(true);
        return;
      }
      const audio = queue[index];
      setCurrent({ id: audio.id, index, total: queue.length });
      const sound = new Sound(
        playbackUri(audio, Platform.OS, Sound.DOCUMENT),
        '',
        error => {
          if (generation.current !== token) {
            sound.release();
            return;
          }
          if (error) {
            stop();
            Alert.alert(
              'Không thể phát audio',
              `Không đọc được “${audio.name}”.`,
            );
            return;
          }
          sound.play(success => {
            if (generation.current !== token) {
              return;
            }
            sound.release();
            player.current = null;
            if (!success) {
              stop();
              Alert.alert(
                'Phát bị gián đoạn',
                `Không thể phát hết “${audio.name}”. Bấm phát để thử lại.`,
              );
              return;
            }
            if (index + 1 === queue.length || gapSeconds === 0) {
              playNext(index + 1);
              return;
            }
            const deadline = Date.now() + gapSeconds * 1000;
            setRemaining(Math.ceil(gapSeconds));
            waitTimer.current = setInterval(() => {
              if (generation.current !== token) {
                return;
              }
              const secondsLeft = Math.max(
                0,
                Math.ceil((deadline - Date.now()) / 1000),
              );
              setRemaining(secondsLeft);
              if (secondsLeft === 0) {
                clearInterval(waitTimer.current!);
                waitTimer.current = null;
                setRemaining(null);
                playNext(index + 1);
              }
            }, 250);
          });
        },
      );
      player.current = sound;
    };
    playNext(0);
  }

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar barStyle="dark-content" />
      {selectedFolder ? (
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Quay lại danh sách thư mục"
            disabled={busy}
            onPress={() => changePage('folders')}
            style={styles.backButton}
          >
            <Text style={styles.secondaryText}>‹ Thư mục</Text>
          </Pressable>
          <Text accessibilityRole="header" style={styles.title}>
            {selectedFolder.name}
          </Text>
          <Text style={styles.subtitle}>
            {audios.length} audio trong thư mục
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.header}>
            <Text style={styles.eyebrow}>BỘ SƯU TẬP CỦA BẠN</Text>
            <Text style={styles.title}>Audio Question</Text>
            <Text style={styles.subtitle}>
              Thêm câu hỏi, lắng nghe lần lượt.
            </Text>
          </View>
          <View style={styles.tabs}>
            {(
              [
                { id: 'today', label: 'Câu hỏi hôm nay' },
                { id: 'folders', label: 'Thư mục' },
              ] as const
            ).map(item => (
              <Pressable
                key={item.id}
                accessibilityRole="tab"
                accessibilityLabel={item.label}
                accessibilityState={{
                  selected: tab === item.id,
                  disabled: busy,
                }}
                disabled={busy}
                onPress={() => changePage(item.id)}
                style={[styles.tab, tab === item.id && styles.selectedChip]}
              >
                <Text
                  style={[
                    styles.chipText,
                    tab === item.id && styles.selectedChipText,
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </>
      )}
      {busy && !pending.length && <ActivityIndicator color="#5157DB" />}
      {loadFailed && (
        <Text style={styles.validation}>
          Không tải được dữ liệu. Đóng và mở lại app để thử lại.
        </Text>
      )}
      {showingFolders ? (
        <>
          <View style={styles.folderHeader}>
            <Text style={styles.fileName}>{folders.length} thư mục</Text>
            <Pressable
              accessibilityRole="button"
              disabled={busy || loadFailed}
              onPress={() => openFolderEditor()}
              style={styles.chip}
            >
              <Text style={styles.secondaryText}>+ Tạo thư mục</Text>
            </Pressable>
          </View>
          <FlatList
            data={folders}
            keyExtractor={item => item.id}
            contentContainerStyle={styles.list}
            ListEmptyComponent={
              <Text style={styles.hint}>
                Chưa có thư mục. Tạo thư mục để nhóm các audio của bạn.
              </Text>
            }
            renderItem={({ item }) => (
              <FolderRow
                folder={item}
                count={
                  library.audios.filter(
                    audio =>
                      audio.folderId ===
                      (item.id === '__unfiled__' ? null : item.id),
                  ).length
                }
                revealed={revealedFolderId === item.id}
                disabled={busy || loadFailed}
                onReveal={open => setRevealedFolderId(open ? item.id : null)}
                onOpen={() => changePage('folders', item.id)}
                onAdd={() => {
                  changePage('folders', item.id);
                  chooseFiles();
                }}
                onEdit={() => openFolderEditor(item.id)}
                onDelete={() => confirmDeleteFolder(item.id)}
              />
            )}
          />
        </>
      ) : (
        <>
          {!!audios.length && (
            <View style={styles.selectionBar}>
              <Text style={styles.fileName}>
                {selecting
                  ? `Đã chọn ${selectedIds.length}`
                  : `${audios.length} audio`}
              </Text>
              {selecting && (
                <Pressable
                  accessibilityRole="button"
                  disabled={busy}
                  onPress={() =>
                    setSelectedIds(
                      selectedIds.length === audios.length
                        ? []
                        : audios.map(audio => audio.id),
                    )
                  }
                >
                  <Text style={styles.secondaryText}>
                    {selectedIds.length === audios.length
                      ? 'Bỏ chọn tất cả'
                      : 'Chọn tất cả'}
                  </Text>
                </Pressable>
              )}
              <Pressable
                accessibilityRole="button"
                disabled={busy || loadFailed}
                onPress={() => {
                  if (selecting) {
                    setSelecting(false);
                    setSelectedIds([]);
                  } else {
                    selectAudio();
                  }
                }}
              >
                <Text style={styles.secondaryText}>
                  {selecting ? 'Hủy chọn' : 'Chọn nhiều'}
                </Text>
              </Pressable>
            </View>
          )}
          <FlatList
            data={audios}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            keyExtractor={item => item.id}
            ListHeaderComponent={
              audios.length && !selecting ? (
                <View style={styles.gapCard}>
                  <Text style={styles.fileName}>Thời gian ngắt quãng</Text>
                  <Text style={styles.gapHint}>
                    Nghỉ sau mỗi audio trước khi phát câu tiếp theo.
                  </Text>
                  <View style={styles.choices}>
                    {(
                      [
                        { label: 'Không nghỉ', value: 0 },
                        { label: '30 giây', value: 30 },
                        { label: '1 phút', value: 60 },
                        { label: '2 phút', value: 120 },
                        { label: 'Tự nhập', value: 'custom' },
                      ] as const
                    ).map(option => (
                      <Pressable
                        key={option.value}
                        accessibilityRole="button"
                        accessibilityState={{
                          selected: gap === option.value,
                          disabled: current !== null,
                        }}
                        disabled={current !== null}
                        onPress={() => setGap(option.value)}
                        style={[
                          styles.chip,
                          gap === option.value && styles.selectedChip,
                          current !== null && styles.disabled,
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            gap === option.value && styles.selectedChipText,
                          ]}
                        >
                          {option.label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                  {gap === 'custom' && (
                    <>
                      <View style={styles.customRow}>
                        <TextInput
                          accessibilityLabel="Thời gian ngắt quãng tự nhập"
                          value={customGap}
                          onChangeText={setCustomGap}
                          editable={current === null}
                          keyboardType="decimal-pad"
                          placeholder="Nhập thời gian"
                          placeholderTextColor="#737991"
                          maxLength={10}
                          style={styles.gapInput}
                          onSubmitEditing={Keyboard.dismiss}
                        />
                        {(
                          [
                            { label: 'Giây', value: 'seconds' },
                            { label: 'Phút', value: 'minutes' },
                          ] as const
                        ).map(unit => (
                          <Pressable
                            key={unit.value}
                            accessibilityRole="button"
                            accessibilityState={{
                              selected: gapUnit === unit.value,
                              disabled: current !== null,
                            }}
                            disabled={current !== null}
                            onPress={() => setGapUnit(unit.value)}
                            style={[
                              styles.chip,
                              gapUnit === unit.value && styles.selectedChip,
                            ]}
                          >
                            <Text
                              style={[
                                styles.chipText,
                                gapUnit === unit.value &&
                                  styles.selectedChipText,
                              ]}
                            >
                              {unit.label}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        onPress={Keyboard.dismiss}
                        style={styles.doneButton}
                      >
                        <Text style={styles.secondaryText}>Xong</Text>
                      </Pressable>
                      {!validCustomGap && (
                        <Text style={styles.validation}>
                          Nhập thời gian lớn hơn 0, tối đa 24 giờ.
                        </Text>
                      )}
                    </>
                  )}
                </View>
              ) : undefined
            }
            contentContainerStyle={
              audios.length ? styles.list : styles.emptyList
            }
            ListEmptyComponent={
              <View style={styles.empty}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Thêm audio MP3"
                  disabled={busy || loadFailed}
                  onPress={chooseFiles}
                  style={[styles.addCircle, busy && styles.disabled]}
                >
                  <Text style={styles.plus}>+</Text>
                </Pressable>
                <Text style={styles.emptyTitle}>
                  {tab === 'today'
                    ? 'Thêm câu hỏi hôm nay'
                    : 'Thêm audio vào thư mục'}
                </Text>
                <Text style={styles.hint}>
                  Chạm dấu cộng để chọn các tệp MP3 trên máy
                </Text>
              </View>
            }
            renderItem={({ item, index }) => (
              <AudioRow
                audio={item}
                index={index}
                playing={current?.id === item.id}
                waiting={remaining !== null}
                selecting={selecting}
                selected={selectedIds.includes(item.id)}
                revealed={revealedId === item.id}
                disabled={busy || loadFailed}
                onReveal={open => setRevealedId(open ? item.id : null)}
                onToggle={() => toggleAudio(item.id)}
                onSelect={() => selectAudio(item.id)}
                onPlay={() =>
                  current?.id === item.id ? stop() : playQueue([item], 'single')
                }
                onDelete={() => deleteAudios([item.id])}
              />
            )}
          />
          {selecting ? (
            <View style={styles.footer}>
              <Pressable
                accessibilityRole="button"
                disabled={busy || !selectedIds.length}
                onPress={() => {
                  setNewFolderName('');
                  setDestinationModal(true);
                }}
                style={[
                  styles.primary,
                  (busy || !selectedIds.length) && styles.disabled,
                ]}
              >
                <Text style={styles.primaryText}>Thêm vào thư mục</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={busy || !selectedIds.length}
                onPress={() => deleteAudios(selectedIds)}
                style={[
                  styles.deleteAction,
                  (busy || !selectedIds.length) && styles.disabled,
                ]}
              >
                <Text style={styles.deleteActionText}>Xóa đã chọn</Text>
              </Pressable>
            </View>
          ) : (
            !!audios.length && (
              <View style={styles.footer}>
                <Text accessibilityLiveRegion="polite" style={styles.hint}>
                  {remaining !== null
                    ? `Nghỉ ${remaining} giây · Tiếp theo: câu ${
                        (current?.index ?? 0) + 2
                      }/${current?.total ?? audios.length}`
                    : current !== null
                    ? `Đang phát ${current.index + 1}/${current.total}`
                    : finished
                    ? playMode === 'single'
                      ? 'Đã phát xong audio'
                      : 'Đã phát hết danh sách'
                    : `${audios.length} audio · Phát theo thứ tự danh sách`}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  disabled={busy || loadFailed || current !== null}
                  onPress={chooseFiles}
                  style={[
                    styles.secondary,
                    (busy || current !== null) && styles.disabled,
                  ]}
                >
                  <Text style={styles.secondaryText}>+ Thêm audio</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={busy}
                  onPress={
                    current === null ? () => playQueue(audios, 'all') : stop
                  }
                  style={[styles.primary, busy && styles.disabled]}
                >
                  <Text style={styles.primaryText}>
                    {current === null ? '▶  Phát tất cả' : '■  Dừng phát'}
                  </Text>
                </Pressable>
              </View>
            )
          )}
        </>
      )}
      <Modal
        visible={destinationModal}
        animationType="slide"
        onRequestClose={() => {
          if (!busy) {
            setDestinationModal(false);
          }
        }}
      >
        <SafeAreaView style={styles.screen}>
          <View style={styles.header}>
            <Text style={styles.title}>Thêm vào thư mục</Text>
            <Text style={styles.subtitle}>
              Đưa {selectedIds.length} audio vào thư mục bạn chọn.
            </Text>
          </View>
          <FlatList
            data={library.folders}
            keyExtractor={item => item.id}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={styles.list}
            ListHeaderComponent={
              <View style={styles.gapCard}>
                <Text style={styles.fileName}>Tạo thư mục mới</Text>
                <TextInput
                  accessibilityLabel="Tên thư mục mới cho audio đã chọn"
                  placeholder="Nhập tên thư mục"
                  placeholderTextColor="#737991"
                  value={newFolderName}
                  onChangeText={setNewFolderName}
                  editable={!busy}
                  maxLength={80}
                  style={styles.folderInput}
                  returnKeyType="done"
                  onSubmitEditing={() => putInFolder()}
                />
                <Pressable
                  accessibilityRole="button"
                  disabled={busy}
                  onPress={() => putInFolder()}
                  style={[styles.primary, busy && styles.disabled]}
                >
                  <Text style={styles.primaryText}>Tạo thư mục và thêm</Text>
                </Pressable>
                <Text style={styles.gapHint}>
                  Hoặc chọn thư mục có sẵn bên dưới.
                </Text>
              </View>
            }
            ListEmptyComponent={
              <Text style={styles.hint}>
                Chưa có thư mục. Nhập tên ở trên để tạo mới.
              </Text>
            }
            renderItem={({ item }) => (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Thêm vào thư mục ${item.name}`}
                disabled={busy}
                onPress={() => putInFolder(item.id)}
                style={styles.row}
              >
                <Text style={styles.number}>▣</Text>
                <Text style={styles.fileName}>{item.name}</Text>
              </Pressable>
            )}
          />
          <View style={styles.footer}>
            {busy && <ActivityIndicator color="#5157DB" />}
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => setDestinationModal(false)}
              style={styles.secondary}
            >
              <Text style={styles.secondaryText}>Hủy</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </Modal>
      <Modal
        visible={folderModal}
        animationType="slide"
        onRequestClose={() => {
          if (!busy) {
            setFolderModal(false);
          }
        }}
      >
        <SafeAreaView style={styles.screen}>
          <View style={styles.header}>
            <Text style={styles.title}>
              {editingFolderId ? 'Sửa thư mục' : 'Tạo thư mục'}
            </Text>
            <Text style={styles.subtitle}>
              Đặt tên để nhóm các audio của bạn.
            </Text>
            <TextInput
              accessibilityLabel="Tên thư mục"
              placeholder="Ví dụ: Luyện nghe"
              placeholderTextColor="#737991"
              value={folderName}
              onChangeText={setFolderName}
              maxLength={80}
              editable={!busy}
              style={styles.folderInput}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={createFolder}
            />
            <Pressable
              accessibilityRole="button"
              disabled={busy || loadFailed}
              onPress={createFolder}
              style={styles.primary}
            >
              <Text style={styles.primaryText}>
                {busy
                  ? 'Đang lưu…'
                  : editingFolderId
                  ? 'Lưu thay đổi'
                  : 'Tạo thư mục'}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => {
                setFolderModal(false);
                setFolderName('');
              }}
              style={styles.doneButton}
            >
              <Text style={styles.secondaryText}>Hủy</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </Modal>
      <Modal
        visible={pending.length > 0}
        animationType="slide"
        onRequestClose={() => {
          if (!busy) {
            setPending([]);
          }
        }}
      >
        <SafeAreaView style={styles.screen}>
          <View style={styles.header}>
            <Text style={styles.title}>Audio đã chọn</Text>
            <Text style={styles.subtitle}>
              Lưu để thêm {pending.length} audio vào danh sách.
            </Text>
          </View>
          <FlatList
            data={pending}
            keyExtractor={(item, index) => `${item.uri}-${index}`}
            contentContainerStyle={styles.list}
            renderItem={({ item }) => (
              <View style={styles.row}>
                <Text style={styles.fileName}>{item.name}</Text>
              </View>
            )}
          />
          <View style={styles.footer}>
            {busy && <ActivityIndicator color="#5157DB" />}
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={saveFiles}
              style={[styles.primary, busy && styles.disabled]}
            >
              <Text style={styles.primaryText}>
                {busy ? 'Đang lưu…' : 'Lưu'}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => setPending([])}
              style={styles.secondary}
            >
              <Text style={styles.secondaryText}>Hủy</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AudioQuestions />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F7FC' },
  header: { padding: 24, paddingBottom: 16 },
  selectionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    gap: 12,
  },
  deleteAction: {
    padding: 16,
    borderRadius: 16,
    alignItems: 'center',
    backgroundColor: '#FBE9EC',
  },
  deleteActionText: { color: '#B52F40', fontWeight: '700', fontSize: 16 },
  tabs: {
    flexDirection: 'row',
    marginHorizontal: 20,
    padding: 4,
    backgroundColor: '#E6E8F2',
    borderRadius: 16,
    marginBottom: 8,
  },
  tab: { flex: 1, paddingVertical: 13, alignItems: 'center', borderRadius: 12 },
  folderHeader: {
    paddingHorizontal: 20,
    paddingTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: 10,
    paddingRight: 16,
    marginBottom: 12,
  },
  folderInput: {
    marginVertical: 24,
    padding: 15,
    borderWidth: 1,
    borderColor: '#D6D9EE',
    borderRadius: 12,
    color: '#202542',
    fontSize: 16,
  },
  eyebrow: {
    fontSize: 11,
    letterSpacing: 2,
    fontWeight: '700',
    color: '#777D99',
    marginBottom: 10,
  },
  title: { fontSize: 30, fontWeight: '800', color: '#202542' },
  subtitle: { fontSize: 15, color: '#737991', marginTop: 8 },
  emptyList: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  empty: { alignItems: 'center', paddingBottom: 70 },
  addCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#E6E8FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  plus: { fontSize: 60, fontWeight: '300', color: '#5157DB', lineHeight: 72 },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#202542',
    marginTop: 24,
  },
  hint: {
    fontSize: 13,
    color: '#737991',
    textAlign: 'center',
    marginTop: 10,
    lineHeight: 20,
  },
  list: { padding: 20, gap: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 18,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E9ECF5',
  },
  number: { color: '#5157DB', fontSize: 20, fontWeight: '700', width: 44 },
  rowContent: { flex: 1 },
  fileName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#202542',
    flexShrink: 1,
  },
  fileMeta: { fontSize: 12, color: '#737991', marginTop: 6 },
  gapCard: {
    backgroundColor: '#FFFFFF',
    padding: 18,
    borderRadius: 18,
    marginBottom: 16,
  },
  gapHint: { fontSize: 13, color: '#737991', marginTop: 6, lineHeight: 20 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#F0F2F8',
    borderWidth: 1,
    borderColor: '#E0E3EE',
  },
  selectedChip: { backgroundColor: '#5157DB', borderColor: '#5157DB' },
  chipText: { fontSize: 14, color: '#515774', fontWeight: '600' },
  selectedChipText: { color: '#FFFFFF' },
  customRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
  },
  gapInput: {
    flex: 1,
    minWidth: 80,
    padding: 12,
    borderWidth: 1,
    borderColor: '#D6D9EE',
    borderRadius: 12,
    color: '#202542',
    fontSize: 16,
  },
  doneButton: {
    alignSelf: 'flex-end',
    paddingVertical: 10,
    paddingHorizontal: 4,
  },
  validation: { color: '#A44240', fontSize: 12, marginTop: 8 },
  footer: { padding: 20, gap: 12 },
  primary: {
    backgroundColor: '#5157DB',
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
  },
  primaryText: { color: '#FFFFFF', fontWeight: '700', fontSize: 16 },
  secondary: {
    padding: 15,
    alignItems: 'center',
    borderRadius: 16,
    borderColor: '#D6D9EE',
    borderWidth: 1,
  },
  secondaryText: { color: '#5157DB', fontSize: 16, fontWeight: '600' },
  disabled: { opacity: 0.45 },
});
