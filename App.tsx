import { randomAudioQueue } from './randomPlayback';
import RandomPlaybackButton from './RandomPlaybackButton';
import AppIcon from './AppIcon';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  AppState,
  Alert,
  BackHandler,
  FlatList,
  KeyboardAvoidingView,
  Linking,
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
import ReviewTodayScreen from './ReviewTodayScreen';
import SrsReviewModal from './SrsReviewModal';
import {
  applySrsReview,
  newSrsFields,
  applyTimeoutReview,
  questionsDueToday,
  type ReviewChoice,
} from './srs';
import AudioDetailScreen from './AudioDetailScreen';
import TextToSpeechScreen from './TextToSpeechScreen';
import {
  createSpeechMp3,
  discardSpeechMp3,
  deleteSpeechAudios,
  recoverSpeechFiles,
} from './speechFiles';
import GroupHeader from './GroupHeader';
import CreateGroupModal from './CreateGroupModal';
import FormScreen from './FormScreen';
import PlaybackSettings from './PlaybackSettings';
import RepeatControls, { type RepeatMode } from './RepeatControls';
import EmptyState from './EmptyState';
import BottomNavigation from './BottomNavigation';
import FolderDetailScreen from './FolderDetailScreen';
import FolderActionsModal from './FolderActionsModal';
import { theme, interactiveStyle } from './theme';
import FolderRow from './FolderRow';

import {
  MARKING_LABELS,
  folderAudioGroups,
  type FolderAudioGroup,
  type MarkingStatus,
  type PlaybackBreakMode,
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
  const [collapsedGroups, setCollapsedGroups] = useState<string[]>([]);
  const [createGroupVisible, setCreateGroupVisible] = useState(false);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [groupRepeats, setGroupRepeats] = useState<
    Record<string, { mode: RepeatMode; count: number; minutes: number }>
  >({});
  const [activeRepeat, setActiveRepeat] = useState({
    mode: 'off' as RepeatMode,
    count: 1,
  });
  const [tab, setTab] = useState<'today' | 'review' | 'folders'>('today');
  const [reviewDay, setReviewDay] = useState(() => localDay());
  const [srsAudio, setSrsAudio] = useState<AudioQuestion | null>(null);
  const srsCurrent = useRef<((choice: ReviewChoice) => Promise<void>) | null>(
    null,
  );
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [foldersSelecting, setFoldersSelecting] = useState(false);
  const [selectedFolderIds, setSelectedFolderIds] = useState<string[]>([]);
  const [folderActionsVisible, setFolderActionsVisible] = useState(false);
  const [revealedFolderId, setRevealedFolderId] = useState<string | null>(null);
  const [editingAudioId, setEditingAudioId] = useState<string | null>(null);
  const [audioName, setAudioName] = useState('');
  const [audioTranscript, setAudioTranscript] = useState('');
  const [audioDescription, setAudioDescription] = useState('');
  const [detailAudioId, setDetailAudioId] = useState<string | null>(null);
  const [pendingMetadata, setPendingMetadata] = useState<
    Record<string, { transcript?: string; description?: string }>
  >({});
  const detailAudio = library.audios.find(audio => audio.id === detailAudioId);
  const [folderError, setFolderError] = useState('');
  const [audioError, setAudioError] = useState('');
  const [destinationError, setDestinationError] = useState('');
  const [folderModal, setFolderModal] = useState(false);
  const [folderName, setFolderName] = useState('');
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [revealedId, setRevealedId] = useState<string | null>(null);
  const [destinationModal, setDestinationModal] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [loadFailed, setLoadFailed] = useState(false);
  const folders = [
    ...library.folders,
    ...(selectedFolderId === '__unfiled__' ||
    library.audios.some(audio => audio.folderId === null) ||
    library.groups?.some(group => group.folderId === null)
      ? [{ id: '__unfiled__', name: 'Chưa phân loại' }]
      : []),
  ];
  const folderCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const folderId of [
      ...library.folders.map(folder => folder.id),
      null,
    ]) {
      const ids = new Set(
        folderAudioGroups(library, folderId).flatMap(group =>
          group.audios.map(audio => audio.id),
        ),
      );
      counts.set(folderId ?? '__unfiled__', ids.size);
    }
    return counts;
  }, [library]);
  const selectedFolder = folders.find(folder => folder.id === selectedFolderId);
  const showingFolders = tab === 'folders' && selectedFolderId === null;
  const audioGroups =
    selectedFolderId === null
      ? []
      : folderAudioGroups(
          library,
          selectedFolderId === '__unfiled__' ? null : selectedFolderId,
        );
  const dueAudios = useMemo(
    () => questionsDueToday(library.audios, new Date(`${reviewDay}T12:00:00`)),
    [library.audios, reviewDay],
  );
  const audios =
    tab === 'review'
      ? dueAudios
      : tab === 'today'
      ? library.audios
          .filter(audio => audio.source === 'tts')
          .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
      : [
          ...new Map(
            audioGroups
              .flatMap(group => group.audios)
              .map(audio => [audio.id, audio]),
          ).values(),
        ];
  const libraryRef = useRef(library);
  libraryRef.current = library;
  const mounted = useRef(true);
  const [playbackBreakMode, setPlaybackBreakMode] =
    useState<PlaybackBreakMode>('time_based');
  const [markingAudio, setMarkingAudio] = useState<AudioQuestion | null>(null);
  const markCurrent = useRef<((status: MarkingStatus) => Promise<void>) | null>(
    null,
  );
  const [randomPlaying, setRandomPlaying] = useState(false);
  const [playMode, setPlayMode] = useState<'all' | 'single'>('all');
  const [pending, setPending] = useState<DocumentPickerResponse[]>([]);
  const [busy, setBusy] = useState(true);
  const [current, setCurrent] = useState<{
    id: string;
    index: number;
    total: number;
  } | null>(null);
  const [finished, setFinished] = useState(false);
  const [loopingAudioId, setLoopingAudioId] = useState<string | null>(null);
  const loopingAudio = useRef<string | null>(null);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [repeatMinutes, setRepeatMinutes] = useState(15);
  const [repeatCount, setRepeatCount] = useState(1);
  const [playbackRound, setPlaybackRound] = useState(1);
  const [gap, setGap] = useState<number | 'custom'>(0);
  const [customGap, setCustomGap] = useState('');
  const [gapUnit, setGapUnit] = useState<'seconds' | 'minutes'>('seconds');
  const [remaining, setRemaining] = useState<number | null>(null);
  const repeatTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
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
    loopingAudio.current = null;
    setLoopingAudioId(null);
    setActiveGroupId(null);
    setRandomPlaying(false);
    generation.current += 1;
    if (repeatTimer.current !== null) {
      clearTimeout(repeatTimer.current);
      repeatTimer.current = null;
    }
    if (waitTimer.current !== null) {
      clearInterval(waitTimer.current);
      waitTimer.current = null;
    }
    setRemaining(null);
    srsCurrent.current = null;
    setSrsAudio(null);
    markCurrent.current = null;
    setMarkingAudio(null);
    player.current?.release();
    player.current = null;
    setCurrent(null);
  }, []);

  useEffect(() => {
    let active = true;
    mounted.current = true;
    async function load() {
      const raw = await AsyncStorage.getItem(LIBRARY_KEY);
      if (raw !== null) {
        const restored = parseLibrary(raw);
        await recoverSpeechFiles(restored);
        if (active) {
          setLibrary(restored);
        }
        return;
      }
      const legacy = await AsyncStorage.getItem(LEGACY_KEY);
      if (legacy !== null) {
        const migrated = migrateLegacy(legacy, localDay());
        await recoverSpeechFiles(migrated);
        await AsyncStorage.setItem(LIBRARY_KEY, JSON.stringify(migrated));
        if (active) {
          setLibrary(migrated);
        }
      }
    }
    load()
      .catch(() => {
        if (active) {
          setLoadFailed(true);
          Alert.alert(
            'Không thể tải danh sách',
            'Vui lòng đóng và mở lại ứng dụng.',
          );
        }
      })
      .finally(() => {
        if (active) {
          setBusy(false);
        }
      });
    return () => {
      active = false;
      mounted.current = false;
      srsCurrent.current = null;
      markCurrent.current = null;
      generation.current += 1;
      if (repeatTimer.current !== null) {
        clearTimeout(repeatTimer.current);
        repeatTimer.current = null;
      }
      if (waitTimer.current !== null) {
        clearInterval(waitTimer.current);
      }
      player.current?.release();
      player.current = null;
    };
  }, []);

  useEffect(() => {
    const refresh = () => setReviewDay(localDay());
    const now = new Date();
    const midnight = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
    );
    const timer = setTimeout(
      refresh,
      Math.max(1, midnight.getTime() - now.getTime()),
    );
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') {
        refresh();
      }
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [reviewDay]);

  const changePage = useCallback(
    (
      nextTab: 'today' | 'review' | 'folders',
      folderId: string | null = null,
    ) => {
      stop();
      setFinished(false);
      setSelecting(false);
      setSelectedIds([]);
      setRevealedId(null);
      setRevealedFolderId(null);
      setFoldersSelecting(false);
      setSelectedFolderIds([]);
      setFolderActionsVisible(false);
      setReviewDay(localDay());
      setTab(nextTab);
      setSelectedFolderId(folderId);
    },
    [stop],
  );

  useEffect(() => {
    if (
      detailAudioId === null &&
      selectedFolderId === null &&
      !selecting &&
      !foldersSelecting &&
      !(tab === 'review' && current !== null)
    ) {
      return;
    }
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (tab === 'review' && current !== null) {
          stop();
          return true;
        }
        if (!busy) {
          if (detailAudioId !== null) {
            setDetailAudioId(null);
            return true;
          }
          if (foldersSelecting) {
            setFoldersSelecting(false);
            setSelectedFolderIds([]);
            return true;
          }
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
  }, [
    detailAudioId,
    selectedFolderId,
    selecting,
    foldersSelecting,
    busy,
    changePage,
    tab,
    current,
    stop,
  ]);

  useEffect(() => {
    if (detailAudioId !== null && !detailAudio) {
      setDetailAudioId(null);
    }
  }, [detailAudioId, detailAudio]);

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
      return false;
    }
    operation.current = true;
    setBusy(true);
    stop();
    setFinished(false);
    try {
      await AsyncStorage.setItem(LIBRARY_KEY, JSON.stringify(next));
      libraryRef.current = next;
      setLibrary(next);
      setSelecting(false);
      setSelectedIds([]);
      setRevealedId(null);
      setDestinationModal(false);
      setNewFolderName('');
      return true;
    } catch {
      Alert.alert(
        'Không thể cập nhật audio',
        'Thay đổi chưa được lưu. Vui lòng thử lại.',
      );
      return false;
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }

  function openAudioEditor(audio: AudioQuestion) {
    setRevealedId(null);
    setAudioError('');
    setEditingAudioId(audio.id);
    setAudioName(audio.name);
    setAudioTranscript(audio.transcript ?? '');
    setAudioDescription(audio.description ?? '');
  }

  function confirmDeleteAudio(audio: AudioQuestion) {
    Alert.alert('Xóa audio', `Xóa “${audio.name}” khỏi thư viện?`, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: () => deleteAudios([audio.id]),
      },
    ]);
  }

  async function renameAudio() {
    const name = audioName.trim();
    if (!name) {
      setAudioError('Nhập tên audio trước khi lưu.');
      Alert.alert('Chưa có tên audio', 'Vui lòng nhập tên audio.');
      return;
    }
    if (
      !editingAudioId ||
      !library.audios.some(audio => audio.id === editingAudioId)
    ) {
      return;
    }
    const saved = await commitAudioChange({
      ...library,
      audios: library.audios.map(audio =>
        audio.id === editingAudioId
          ? {
              ...audio,
              name,
              transcript: audioTranscript.trim() || undefined,
              description: audioDescription.trim() || undefined,
            }
          : audio,
      ),
    });
    if (!saved) {
      setAudioError('Chưa lưu được tên audio. Vui lòng thử lại.');
    }
    if (saved) {
      setEditingAudioId(null);
      setAudioName('');
    }
  }

  async function convertText(text: string, language: string, voice: string) {
    if (operation.current || loadFailed) {
      return false;
    }
    operation.current = true;
    setBusy(true);
    stop();
    setFinished(false);
    let audio: AudioQuestion | null = null;
    try {
      audio = await createSpeechMp3(text, language, voice);
      const next = {
        ...libraryRef.current,
        audios: [...libraryRef.current.audios, audio],
      };
      await AsyncStorage.setItem(LIBRARY_KEY, JSON.stringify(next));
      libraryRef.current = next;
      if (mounted.current) {
        setLibrary(next);
      }
      return true;
    } catch (error) {
      if (audio) {
        try {
          await discardSpeechMp3(audio);
        } catch {
          Alert.alert(
            'Chưa dọn được file',
            'File MP3 chưa lưu vào danh sách. Vui lòng kiểm tra dung lượng thiết bị.',
          );
        }
      }
      if (mounted.current) {
        const message = error instanceof Error ? error.message : '';
        if (
          Platform.OS === 'android' &&
          message.includes('Voice data is missing for this language')
        ) {
          const label = language.startsWith('vi') ? 'tiếng Việt' : 'tiếng Anh';
          Alert.alert(
            'Thiếu dữ liệu giọng đọc',
            `Bộ đọc hiện tại chưa có dữ liệu ${label}. Mở cài đặt chuyển văn bản thành giọng nói, chọn bộ đọc hỗ trợ ${label} và tải dữ liệu ngôn ngữ này, sau đó quay lại thử chuyển MP3.`,
            [
              { text: 'Đóng', style: 'cancel' },
              {
                text: 'Cài dữ liệu giọng đọc',
                onPress: async () => {
                  try {
                    await Linking.sendIntent(
                      'android.speech.tts.engine.INSTALL_TTS_DATA',
                    );
                  } catch {
                    Alert.alert(
                      'Mở cài đặt giọng nói',
                      'Vào Cài đặt thiết bị → Chuyển văn bản thành giọng nói → Cài đặt dữ liệu giọng nói để tải ngôn ngữ cần dùng.',
                    );
                  }
                },
              },
            ],
          );
        } else {
          Alert.alert(
            'Không thể tạo MP3',
            message ||
              'Vui lòng kiểm tra giọng đọc đã cài trên thiết bị và thử lại.',
          );
        }
      }
      return false;
    } finally {
      operation.current = false;
      if (mounted.current) {
        setBusy(false);
      }
    }
  }

  function confirmDeleteSpeech(ids: string[]) {
    if (!ids.length || busy || loadFailed) {
      return;
    }
    Alert.alert(
      'Xóa audio và file MP3',
      `Xóa ${ids.length} audio khỏi ứng dụng và thiết bị? Audio cũng sẽ bị gỡ khỏi các thư mục và nhóm đang sử dụng.`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xóa',
          style: 'destructive',
          onPress: async () => {
            if (operation.current) {
              return;
            }
            operation.current = true;
            setBusy(true);
            stop();
            setFinished(false);
            try {
              const result = await deleteSpeechAudios(
                libraryRef.current,
                ids,
                async next => {
                  await AsyncStorage.setItem(LIBRARY_KEY, JSON.stringify(next));
                },
              );
              libraryRef.current = result.library;
              if (mounted.current) {
                setLibrary(result.library);
                setSelectedIds([]);
                setSelecting(false);
                if (result.cleanupPending) {
                  Alert.alert(
                    'Đang dọn file MP3',
                    'Danh sách đã cập nhật. File còn lại sẽ được xóa khi mở lại ứng dụng.',
                  );
                }
              }
            } catch {
              if (mounted.current) {
                Alert.alert(
                  'Không thể xóa audio',
                  'Thay đổi chưa được lưu. Vui lòng thử lại.',
                );
              }
            } finally {
              operation.current = false;
              if (mounted.current) {
                setBusy(false);
              }
            }
          },
        },
      ],
    );
  }

  async function deleteAudios(ids: string[]) {
    if (!ids.length) {
      return;
    }
    await commitAudioChange({
      ...library,
      audios: library.audios.filter(audio => !ids.includes(audio.id)),
      groups: library.groups?.map(group => ({
        ...group,
        audioIds: group.audioIds.filter(id => !ids.includes(id)),
      })),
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
      setDestinationError('Nhập tên thư mục mới hoặc chọn thư mục bên dưới.');
      Alert.alert('Chưa có tên thư mục', 'Vui lòng nhập tên thư mục mới.');
      return;
    }
    if (
      folders.some(
        folder => folder.name.toLocaleLowerCase() === name.toLocaleLowerCase(),
      )
    ) {
      setDestinationError(
        'Tên đã tồn tại. Chọn thư mục có sẵn hoặc nhập tên khác.',
      );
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
      ...library,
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
    setFolderError('');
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
          onPress: () => deleteFolders([folderId]),
        },
      ],
    );
  }

  function startFolderSelection(all = false) {
    if (busy || loadFailed) {
      return;
    }
    setRevealedFolderId(null);
    setFoldersSelecting(true);
    setSelectedFolderIds(all ? library.folders.map(folder => folder.id) : []);
  }

  function confirmDeleteSelectedFolders() {
    if (!selectedFolderIds.length || busy || loadFailed) {
      return;
    }
    const ids = [...selectedFolderIds];
    Alert.alert(
      'Xóa thư mục đã chọn',
      `Xóa ${ids.length} thư mục? Audio bên trong sẽ được chuyển về “Chưa phân loại”.`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xóa',
          style: 'destructive',
          onPress: () => deleteFolders(ids),
        },
      ],
    );
  }

  async function deleteFolders(folderIds: string[]) {
    if (operation.current || loadFailed) {
      return;
    }
    const source = libraryRef.current;
    const ids = new Set(
      source.folders
        .filter(
          folder =>
            folderIds.includes(folder.id) && folder.id !== '__unfiled__',
        )
        .map(folder => folder.id),
    );
    if (!ids.size) {
      return;
    }
    operation.current = true;
    setBusy(true);
    try {
      const next = {
        ...source,
        groups: source.groups?.filter(
          group => group.folderId === null || !ids.has(group.folderId),
        ),
        folders: source.folders.filter(folder => !ids.has(folder.id)),
        audios: source.audios.map(audio =>
          audio.folderId !== null && ids.has(audio.folderId)
            ? { ...audio, folderId: null }
            : audio,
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
      setFolderError('Nhập tên thư mục trước khi lưu.');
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
      setFolderError('Tên đã tồn tại. Hãy chọn tên thư mục khác.');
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
      setFolderError('Chưa lưu được thư mục. Vui lòng thử lại.');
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
      setPendingMetadata({});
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
            ...newSrsFields(),
            createdAt: Date.now(),
            transcript:
              pendingMetadata[file.uri]?.transcript?.trim() || undefined,
            description:
              pendingMetadata[file.uri]?.description?.trim() || undefined,
          });
        } else {
          failed.push(file.name!);
        }
      }
      if (additions.length) {
        const next = { ...library, audios: [...library.audios, ...additions] };
        await AsyncStorage.setItem(LIBRARY_KEY, JSON.stringify(next));
        setLibrary(next);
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

  function changeBreakMode(next: PlaybackBreakMode) {
    if (next === playbackBreakMode) {
      return;
    }
    stop();
    setFinished(false);
    setPlaybackBreakMode(next);
  }

  function playQueue(
    queue: AudioQuestion[],
    mode: 'all' | 'single',
    loopSingle = false,
    groupPlayback?: {
      id: string;
      mode: RepeatMode;
      count: number;
      minutes: number;
    },
    randomPlayback = false,
  ) {
    const srsSession = tab === 'review' && !loopSingle;
    const queueBreakMode =
      groupPlayback?.id === 'tts' ? 'time_based' : playbackBreakMode;
    const queueGapSeconds = groupPlayback?.id === 'tts' ? 0 : gapSeconds;
    const queueRepeatMode =
      srsSession || randomPlayback ? 'off' : groupPlayback?.mode ?? repeatMode;
    const queueRepeatCount = groupPlayback?.count ?? repeatCount;
    const queueRepeatMinutes = groupPlayback?.minutes ?? repeatMinutes;
    const queueRepeatEnabled = queueRepeatMode !== 'off';
    if (!queue.length || loadFailed || operation.current) {
      return;
    }
    if (
      groupPlayback?.id !== 'tts' &&
      !loopSingle &&
      queueBreakMode !== 'marking_based' &&
      (srsSession ||
        queue.length > 1 ||
        (mode === 'all' && queueRepeatEnabled) ||
        queueBreakMode === 'hybrid') &&
      gap === 'custom' &&
      !validCustomGap
    ) {
      Alert.alert(
        'Thời gian chưa hợp lệ',
        'Nhập thời gian lớn hơn 0 và không quá 24 giờ.',
      );
      return;
    }
    stop();
    if (loopSingle) {
      loopingAudio.current = queue[0].id;
      setLoopingAudioId(queue[0].id);
    }
    setActiveGroupId(groupPlayback?.id ?? null);
    setActiveRepeat({ mode: queueRepeatMode, count: queueRepeatCount });
    setPlayMode(mode);
    setRandomPlaying(randomPlayback);
    setFinished(false);
    Sound.setCategory('Playback');
    const totalRounds =
      mode !== 'all' || !queueRepeatEnabled
        ? 1
        : queueRepeatMode === 'count'
        ? queueRepeatCount + 1
        : Infinity;
    const repeatDeadline =
      mode === 'all' && queueRepeatMode === 'duration'
        ? Date.now() + queueRepeatMinutes * 60000
        : null;
    const finishTimedRepeat = () => {
      stop();
      setFinished(true);
    };
    if (repeatDeadline !== null) {
      repeatTimer.current = setTimeout(
        finishTimedRepeat,
        queueRepeatMinutes * 60000,
      );
    }
    let round = 1;
    setPlaybackRound(round);
    const playNext = (index: number) => {
      if (repeatDeadline !== null && Date.now() >= repeatDeadline) {
        finishTimedRepeat();
        return;
      }
      const token = ++generation.current;
      if (waitTimer.current !== null) {
        clearInterval(waitTimer.current);
        waitTimer.current = null;
      }
      markCurrent.current = null;
      srsCurrent.current = null;
      setSrsAudio(null);
      setMarkingAudio(null);
      setRemaining(null);
      if (index === queue.length && round < totalRounds) {
        round += 1;
        setPlaybackRound(round);
        index = 0;
      }
      if (index === queue.length) {
        player.current = null;
        setCurrent(null);
        setActiveGroupId(null);
        setFinished(true);
        setRandomPlaying(false);
        return;
      }
      const audio = queue[index];
      let advancing = false;
      let completed = false;
      let markingAvailable = false;
      setCurrent({ id: audio.id, index, total: queue.length });
      const markAndAdvance = async (
        status: MarkingStatus,
        intervalDays = 3,
        timedOut = false,
      ) => {
        if (
          generation.current !== token ||
          advancing ||
          !markingAvailable ||
          operation.current ||
          (status !== 'mastered' && status !== 'review_again')
        ) {
          return;
        }
        advancing = true;
        completed = true;
        operation.current = true;
        setBusy(true);
        if (waitTimer.current !== null) {
          clearInterval(waitTimer.current);
          waitTimer.current = null;
        }
        setRemaining(null);
        player.current?.release();
        player.current = null;
        let saved = false;
        try {
          const next = {
            ...libraryRef.current,
            audios: libraryRef.current.audios.map(item =>
              item.id === audio.id
                ? srsSession
                  ? timedOut
                    ? applyTimeoutReview(item)
                    : applySrsReview(item, {
                        isMastered: status === 'mastered',
                        intervalDays,
                      })
                  : {
                      ...item,
                      markingStatus: status,
                      ...(item.isMastered !== undefined
                        ? { isMastered: status === 'mastered' }
                        : {}),
                    }
                : item,
            ),
          };
          await AsyncStorage.setItem(LIBRARY_KEY, JSON.stringify(next));
          libraryRef.current = next;
          if (mounted.current) {
            setLibrary(next);
          }
          saved = true;
        } catch {
          if (generation.current === token && mounted.current) {
            if (srsSession) {
              setSrsAudio(audio);
            } else {
              setMarkingAudio(audio);
            }
            Alert.alert(
              srsSession
                ? 'Không thể lưu lịch ôn tập'
                : 'Không thể lưu đánh dấu',
              'Dữ liệu chưa được lưu. Vui lòng xác nhận lại để thử lưu.',
            );
          }
        } finally {
          operation.current = false;
          if (mounted.current) {
            setBusy(false);
          }
        }
        if (generation.current !== token || !mounted.current) {
          return;
        }
        if (saved) {
          playNext(index + 1);
        } else {
          advancing = false;
        }
      };
      const waitForNext = () => {
        if (srsSession) {
          srsCurrent.current = choice =>
            markAndAdvance(
              choice.isMastered ? 'mastered' : 'review_again',
              choice.intervalDays,
            );
          setSrsAudio(audio);
          // Marking-only and zero-gap sessions always wait for explicit confirmation.
          if (queueBreakMode === 'marking_based' || queueGapSeconds === 0) {
            return;
          }
          const deadline = Date.now() + queueGapSeconds * 1000;
          setRemaining(Math.ceil(queueGapSeconds));
          waitTimer.current = setInterval(() => {
            if (generation.current !== token || advancing) {
              return;
            }
            const secondsLeft = Math.max(
              0,
              Math.ceil((deadline - Date.now()) / 1000),
            );
            setRemaining(secondsLeft);
            if (secondsLeft === 0) {
              if (waitTimer.current !== null) {
                clearInterval(waitTimer.current);
                waitTimer.current = null;
              }
              markAndAdvance('mastered', 3, true);
            }
          }, 250);
          return;
        }
        if (queueBreakMode === 'marking_based') {
          markCurrent.current = markAndAdvance;
          setMarkingAudio(audio);
          return;
        }
        if (queueBreakMode === 'hybrid') {
          setMarkingAudio(audio);
        }
        const advance = () => {
          if (queueBreakMode === 'hybrid') {
            return markAndAdvance('review_again');
          } else {
            playNext(index + 1);
          }
        };
        // Skip the final break only when there is no next round.
        if (
          queueBreakMode === 'time_based' &&
          index + 1 === queue.length &&
          round === totalRounds
        ) {
          advance();
          return;
        }
        if (queueGapSeconds === 0) {
          advance();
          return;
        }
        const deadline = Date.now() + queueGapSeconds * 1000;
        setRemaining(Math.ceil(queueGapSeconds));
        waitTimer.current = setInterval(() => {
          if (generation.current !== token || advancing) {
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
            advance();
          }
        }, 250);
      };
      const sound = new Sound(
        playbackUri(audio, Platform.OS, Sound.DOCUMENT),
        '',
        error => {
          if (generation.current !== token || advancing) {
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
          markingAvailable = true;
          if (!srsSession && queueBreakMode === 'hybrid') {
            markCurrent.current = markAndAdvance;
          }
          sound.play(success => {
            if (generation.current !== token || advancing || completed) {
              return;
            }
            completed = true;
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
            if (loopingAudio.current === audio.id) {
              playNext(index);
              return;
            }
            waitForNext();
          });
        },
      );
      player.current = sound;
    };
    playNext(0);
  }

  function playRandom() {
    if (busy || loadFailed || operation.current || current !== null) {
      return;
    }
    playQueue(randomAudioQueue(audios), 'all', false, undefined, true);
  }

  function toggleAudioLoop(audio: AudioQuestion) {
    if (busy || loadFailed || operation.current) {
      return;
    }
    if (loopingAudio.current === audio.id) {
      loopingAudio.current = null;
      setLoopingAudioId(null);
      return;
    }
    playQueue([audio], 'single', true);
  }

  function markingButtons(horizontal = false) {
    return (Object.keys(MARKING_LABELS) as MarkingStatus[]).map(status => (
      <Pressable
        key={status}
        accessibilityRole="button"
        disabled={busy}
        onPress={() => markCurrent.current?.(status)}
        style={interactiveStyle([
          status === 'mastered' ? styles.primary : styles.secondary,
          horizontal && styles.grow,
          busy && styles.disabled,
        ])}
      >
        <Text
          style={
            status === 'mastered' ? styles.primaryText : styles.secondaryText
          }
        >
          {MARKING_LABELS[status]}
        </Text>
      </Pressable>
    ));
  }

  const playbackStatus =
    remaining !== null
      ? `Nghỉ ${remaining} giây · Tiếp theo: câu ${
          (((current?.index ?? 0) + 1) % (current?.total ?? audios.length)) + 1
        }/${current?.total ?? audios.length}`
      : current !== null
      ? `Đang phát ${randomPlaying ? 'ngẫu nhiên ' : ''}${current.index + 1}/${
          current.total
        }${
          playMode === 'all' && activeRepeat.mode !== 'off'
            ? ` · Lượt ${playbackRound}${
                activeRepeat.mode === 'count'
                  ? `/${activeRepeat.count + 1}`
                  : ''
              }`
            : ''
        }`
      : finished
      ? playMode === 'single'
        ? 'Đã phát xong audio'
        : 'Đã phát hết danh sách'
      : `${audios.length} audio · Phát theo thứ tự danh sách`;

  function confirmDeleteGroup(group: FolderAudioGroup) {
    if (busy || loadFailed || operation.current) {
      return;
    }
    Alert.alert(
      'Xóa nhóm',
      `Xóa nhóm “${group.name}”? Các audio vẫn được giữ nguyên trong ứng dụng và nhóm theo ngày.`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xóa',
          style: 'destructive',
          onPress: async () => {
            const source = libraryRef.current;
            if (!(source.groups ?? []).some(item => item.id === group.id)) {
              return;
            }
            const saved = await commitAudioChange({
              ...source,
              groups: (source.groups ?? []).filter(
                item => item.id !== group.id,
              ),
            });
            if (saved) {
              setCollapsedGroups(previous =>
                previous.filter(id => id !== group.id),
              );
              setGroupRepeats(previous => {
                const next = { ...previous };
                delete next[group.id];
                return next;
              });
            }
          },
        },
      ],
    );
  }

  function playGroup(group: FolderAudioGroup) {
    if (activeGroupId === group.id && current !== null) {
      stop();
      return;
    }
    const config = groupRepeats[group.id] ?? {
      mode: 'off' as RepeatMode,
      count: 1,
      minutes: 15,
    };
    playQueue(group.audios, 'all', false, { id: group.id, ...config });
  }

  const audioRows: (
    | { kind: 'group'; group: FolderAudioGroup; id: string }
    | { kind: 'audio'; audio: AudioQuestion; id: string; index: number }
  )[] = selectedFolder
    ? audioGroups.flatMap(group => [
        { kind: 'group' as const, group, id: group.id },
        ...(collapsedGroups.includes(group.id) && !selecting
          ? []
          : group.audios.map((audio, index) => ({
              kind: 'audio' as const,
              audio,
              id: `${group.id}-${audio.id}`,
              index,
            }))),
      ])
    : audios.map((audio, index) => ({
        kind: 'audio',
        audio,
        id: audio.id,
        index,
      }));

  const repeatControl = (
    <RepeatControls
      mode={repeatMode}
      onChangeMode={setRepeatMode}
      minutes={repeatMinutes}
      onChangeMinutes={setRepeatMinutes}
      count={repeatCount}
      onChangeCount={setRepeatCount}
      disabled={
        busy || current !== null || loadFailed || selecting || !audios.length
      }
    />
  );

  const playbackSettings = (
    <PlaybackSettings
      playbackBreakMode={playbackBreakMode}
      changeBreakMode={changeBreakMode}
      gap={gap}
      setGap={setGap}
      customGap={customGap}
      setCustomGap={setCustomGap}
      gapUnit={gapUnit}
      setGapUnit={setGapUnit}
      validCustomGap={validCustomGap}
      disabled={busy || loadFailed || current !== null}
    />
  );

  const pageContent = (
    <>
      {busy && tab !== 'today' && !pending.length && (
        <ActivityIndicator color="#5157DB" />
      )}
      {loadFailed && (
        <Text style={styles.validation}>
          Không tải được dữ liệu. Đóng và mở lại app để thử lại.
        </Text>
      )}
      {tab === 'review' ? (
        <ReviewTodayScreen
          audios={audios}
          settings={playbackSettings}
          disabled={busy || loadFailed}
          currentId={current?.id ?? null}
          revealedId={revealedId}
          waiting={remaining !== null}
          status={srsAudio ? 'Đang chờ đánh giá ôn tập' : playbackStatus}
          onReveal={setRevealedId}
          onPlay={audio => playQueue([audio], 'single')}
          onPlayAll={() => playQueue(audios, 'all')}
          onRandom={playRandom}
          randomPlaying={randomPlaying}
          onStop={stop}
          onOpen={audio => {
            stop();
            setDetailAudioId(audio.id);
          }}
          onEdit={openAudioEditor}
          onDelete={confirmDeleteAudio}
        />
      ) : tab === 'today' ? (
        <TextToSpeechScreen
          audios={audios}
          busy={busy}
          loadFailed={loadFailed}
          currentId={current?.id ?? null}
          status={playbackStatus}
          selecting={selecting}
          selectedIds={selectedIds}
          onSelect={() => selectAudio()}
          onCancelSelect={() => {
            setSelecting(false);
            setSelectedIds([]);
          }}
          onToggle={toggleAudio}
          onSelectAll={() =>
            setSelectedIds(
              selectedIds.length === audios.length
                ? []
                : audios.map(audio => audio.id),
            )
          }
          onOpen={audio => setDetailAudioId(audio.id)}
          onConvert={convertText}
          onPlay={queue =>
            playQueue(queue, queue.length === 1 ? 'single' : 'all', false, {
              id: 'tts',
              mode: 'off',
              count: 1,
              minutes: 15,
            })
          }
          onStop={stop}
          onDelete={confirmDeleteSpeech}
          onAddToFolder={ids => {
            setSelectedIds(ids);
            setDestinationError('');
            setDestinationModal(true);
          }}
        />
      ) : showingFolders ? (
        <>
          <View style={styles.folderHeader}>
            <Text style={[styles.fileName, styles.rowContent]}>
              {foldersSelecting
                ? `Đã chọn ${selectedFolderIds.length} thư mục`
                : `${folders.length} thư mục`}
            </Text>
            {foldersSelecting && (
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={() => {
                  setFoldersSelecting(false);
                  setSelectedFolderIds([]);
                }}
                style={interactiveStyle(styles.textButton)}
              >
                <Text style={styles.secondaryText}>Hủy chọn</Text>
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Thao tác nhiều thư mục"
              disabled={busy || loadFailed}
              onPress={() => setFolderActionsVisible(true)}
              style={interactiveStyle(styles.iconButton)}
            >
              <Text style={styles.addIcon}>⋯</Text>
            </Pressable>
          </View>
          <FlatList
            style={styles.flex}
            data={folders}
            keyExtractor={item => item.id}
            contentContainerStyle={
              folders.length ? styles.list : styles.emptyList
            }
            ListEmptyComponent={
              <EmptyState
                icon="▣"
                title="Thư viện của bạn"
                description="Tạo thư mục đầu tiên để nhóm các câu hỏi theo chủ đề."
              />
            }
            renderItem={({ item }) => (
              <FolderRow
                folder={item}
                count={folderCounts.get(item.id) ?? 0}
                revealed={!foldersSelecting && revealedFolderId === item.id}
                selecting={foldersSelecting}
                selected={selectedFolderIds.includes(item.id)}
                onToggle={() =>
                  setSelectedFolderIds(previous =>
                    previous.includes(item.id)
                      ? previous.filter(id => id !== item.id)
                      : [...previous, item.id],
                  )
                }
                disabled={
                  busy ||
                  loadFailed ||
                  (foldersSelecting && item.id === '__unfiled__')
                }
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
          {foldersSelecting && (
            <View style={styles.footer}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Xóa thư mục đã chọn (${selectedFolderIds.length})`}
                disabled={busy || !selectedFolderIds.length}
                onPress={confirmDeleteSelectedFolders}
                style={interactiveStyle([
                  styles.deleteAction,
                  (busy || !selectedFolderIds.length) && styles.disabled,
                ])}
              >
                <Text style={styles.deleteActionText}>
                  Xóa thư mục đã chọn ({selectedFolderIds.length})
                </Text>
              </Pressable>
            </View>
          )}
        </>
      ) : (
        <>
          {selectedFolder && !selecting && (
            <View style={styles.audioToolbar}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Chọn nhiều"
                disabled={busy || loadFailed || !audios.length}
                onPress={() => selectAudio()}
                style={interactiveStyle([
                  styles.folderSelectionButton,
                  (busy || loadFailed || !audios.length) && styles.disabled,
                ])}
              >
                <Text style={styles.secondaryText}>Chọn nhiều</Text>
                <Text style={styles.folderAudioCount}>
                  {audios.length} audio
                </Text>
              </Pressable>
              {repeatControl}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  audios.length ? 'Thêm audio' : 'Thêm audio MP3'
                }
                accessibilityHint="Chọn tệp MP3 để thêm vào thư mục"
                disabled={busy || loadFailed || current !== null}
                onPress={chooseFiles}
                style={interactiveStyle([
                  styles.iconButton,
                  (busy || loadFailed || current !== null) && styles.disabled,
                ])}
              >
                <Text style={styles.addIcon}>+</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  current === null ? 'Phát tất cả' : 'Dừng phát'
                }
                disabled={busy || loadFailed || !audios.length}
                onPress={
                  current === null ? () => playQueue(audios, 'all') : stop
                }
                style={interactiveStyle([
                  styles.iconButton,
                  styles.playIconButton,
                  (busy || loadFailed || !audios.length) && styles.disabled,
                ])}
              >
                <AppIcon
                  name={current === null ? 'play' : 'stop'}
                  size={24}
                  color={theme.surface}
                />
              </Pressable>
            </View>
          )}
          {selectedFolder && !selecting && (
            <View style={styles.randomToolbar}>
              <RandomPlaybackButton
                disabled={
                  busy || loadFailed || current !== null || !audios.length
                }
                active={randomPlaying}
                onPress={playRandom}
              />
            </View>
          )}
          {!!audios.length && (!selectedFolder || selecting) && (
            <View style={styles.selectionBar}>
              {(!selectedFolder || selecting) && (
                <Text style={styles.fileName}>
                  {selecting
                    ? `Đã chọn ${selectedIds.length}`
                    : `${audios.length} audio`}
                </Text>
              )}
              {selecting && (
                <Pressable
                  accessibilityRole="button"
                  disabled={busy}
                  style={interactiveStyle(styles.textButton)}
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
                style={interactiveStyle(styles.textButton)}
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
            style={styles.flex}
            data={audioRows}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            keyExtractor={item => item.id}
            ListHeaderComponent={
              (audios.length || selectedFolder) && !selecting ? (
                <View style={styles.settingsRow}>
                  <View style={styles.rowContent}>{playbackSettings}</View>
                  {selectedFolder && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Thao tác nhóm"
                      disabled={busy || loadFailed}
                      onPress={() =>
                        Alert.alert('Thao tác nhóm', undefined, [
                          {
                            text: 'Tạo nhóm mới',
                            onPress: () => {
                              stop();
                              setCreateGroupVisible(true);
                            },
                          },
                          { text: 'Hủy', style: 'cancel' },
                        ])
                      }
                      style={interactiveStyle(styles.moreGroupButton)}
                    >
                      <Text style={styles.moreGroupIcon}>⋯</Text>
                    </Pressable>
                  )}
                </View>
              ) : undefined
            }
            contentContainerStyle={
              audios.length ? styles.list : styles.emptyList
            }
            ListEmptyComponent={
              <EmptyState
                icon="♫"
                title="Thư mục đang trống"
                description="Chọn tệp MP3 trên máy để bắt đầu luyện nghe."
              />
            }
            renderItem={({ item: row }) => {
              if (row.kind === 'group') {
                const group = row.group;
                const config = groupRepeats[group.id] ?? {
                  mode: 'off' as RepeatMode,
                  count: 1,
                  minutes: 15,
                };
                const update = (change: Partial<typeof config>) =>
                  setGroupRepeats(previous => ({
                    ...previous,
                    [group.id]: { ...config, ...change },
                  }));
                return (
                  <GroupHeader
                    group={group}
                    collapsed={collapsedGroups.includes(group.id) && !selecting}
                    playing={activeGroupId === group.id && current !== null}
                    disabled={busy || loadFailed || selecting}
                    onToggle={() =>
                      setCollapsedGroups(previous =>
                        previous.includes(group.id)
                          ? previous.filter(id => id !== group.id)
                          : [...previous, group.id],
                      )
                    }
                    onPlay={() => playGroup(group)}
                    onDelete={
                      library.groups?.some(item => item.id === group.id)
                        ? () => confirmDeleteGroup(group)
                        : undefined
                    }
                    repeat={{
                      ...config,
                      onChangeMode: mode => update({ mode }),
                      onChangeCount: count => update({ count }),
                      onChangeMinutes: minutes => update({ minutes }),
                      disabled:
                        busy ||
                        loadFailed ||
                        selecting ||
                        current !== null ||
                        !group.audios.length,
                    }}
                  />
                );
              }
              const item = row.audio;
              const index = row.index;
              return (
                <AudioRow
                  audio={item}
                  index={index}
                  playing={current?.id === item.id}
                  looping={loopingAudioId === item.id}
                  onLoop={() => toggleAudioLoop(item)}
                  waiting={remaining !== null}
                  selecting={selecting}
                  selected={selectedIds.includes(item.id)}
                  revealed={revealedId === item.id}
                  disabled={busy || loadFailed}
                  onReveal={open => setRevealedId(open ? item.id : null)}
                  onToggle={() => toggleAudio(item.id)}
                  onSelect={() => selectAudio(item.id)}
                  onPlay={() =>
                    current?.id === item.id
                      ? stop()
                      : playQueue([item], 'single')
                  }
                  onOpen={() => setDetailAudioId(item.id)}
                  onEdit={() => openAudioEditor(item)}
                  onDelete={() => confirmDeleteAudio(item)}
                />
              );
            }}
          />
          {selecting ? (
            <View style={styles.footer}>
              <Pressable
                accessibilityRole="button"
                disabled={busy || !selectedIds.length}
                onPress={() => {
                  setNewFolderName('');
                  setDestinationError('');
                  setDestinationModal(true);
                }}
                style={interactiveStyle([
                  styles.primary,
                  (busy || !selectedIds.length) && styles.disabled,
                ])}
              >
                <Text style={styles.primaryText}>Thêm vào thư mục</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={busy || !selectedIds.length}
                onPress={() => deleteAudios(selectedIds)}
                style={interactiveStyle([
                  styles.deleteAction,
                  (busy || !selectedIds.length) && styles.disabled,
                ])}
              >
                <Text style={styles.deleteActionText}>Xóa đã chọn</Text>
              </Pressable>
            </View>
          ) : (selectedFolder && (current !== null || finished)) ||
            (current !== null &&
              playbackBreakMode === 'hybrid' &&
              markingAudio === null) ? (
            <View style={styles.footer}>
              {current !== null &&
                playbackBreakMode === 'hybrid' &&
                markingAudio === null && (
                  <View style={styles.actionRow}>{markingButtons(true)}</View>
                )}
              {selectedFolder && !!audios.length && (
                <Text accessibilityLiveRegion="polite" style={styles.hint}>
                  {playbackStatus}
                </Text>
              )}
            </View>
          ) : null}
        </>
      )}
    </>
  );

  return (
    <>
      <StatusBar barStyle="dark-content" />
      {detailAudio ? (
        <AudioDetailScreen
          key={detailAudio.id}
          audio={detailAudio}
          playing={current?.id === detailAudio.id}
          looping={loopingAudioId === detailAudio.id}
          disabled={busy || loadFailed}
          player={player}
          status={current?.id === detailAudio.id ? playbackStatus : undefined}
          onBack={() => {
            if (tab === 'review') {
              stop();
            }
            setDetailAudioId(null);
          }}
          onPlay={() =>
            current?.id === detailAudio.id
              ? stop()
              : playQueue([detailAudio], 'single')
          }
          onLoop={() => toggleAudioLoop(detailAudio)}
          onSave={fields => {
            const source = libraryRef.current;
            return commitAudioChange({
              ...source,
              audios: source.audios.map(audio =>
                audio.id === detailAudio.id
                  ? {
                      ...audio,
                      name: fields.name,
                      transcript: fields.transcript.trim() || undefined,
                      description: fields.description.trim() || undefined,
                    }
                  : audio,
              ),
            });
          }}
          onDelete={() => confirmDeleteAudio(detailAudio)}
        />
      ) : selectedFolder ? (
        <FolderDetailScreen
          footerVisible={selecting || current !== null || finished}
          title={selectedFolder.name}
          disabled={busy || loadFailed}
          onBack={() => changePage('folders')}
          onActions={
            selectedFolder.id === '__unfiled__'
              ? undefined
              : () => {
                  Alert.alert('Thao tác thư mục', selectedFolder.name, [
                    {
                      text: 'Chỉnh sửa thư mục',
                      onPress: () => openFolderEditor(selectedFolder.id),
                    },
                    {
                      text: 'Xóa thư mục',
                      style: 'destructive',
                      onPress: () => confirmDeleteFolder(selectedFolder.id),
                    },
                    { text: 'Hủy', style: 'cancel' },
                  ]);
                }
          }
        >
          {pageContent}
        </FolderDetailScreen>
      ) : (
        <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
          <View style={styles.header}>
            <Text style={styles.eyebrow}>BỘ SƯU TẬP CỦA BẠN</Text>
            <View style={styles.headerTitleRow}>
              <Text
                accessibilityRole="header"
                style={[
                  styles.title,
                  styles.rowContent,
                  tab === 'today' && styles.todayTitle,
                ]}
              >
                {tab === 'today'
                  ? 'Text to Speech'
                  : tab === 'review'
                  ? 'Câu hỏi hôm nay'
                  : 'Thư viện audio'}
              </Text>
              {tab === 'folders' && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Tạo thư mục mới"
                  disabled={busy || loadFailed || foldersSelecting}
                  onPress={() => openFolderEditor()}
                  style={interactiveStyle([
                    styles.iconButton,
                    (busy || loadFailed || foldersSelecting) && styles.disabled,
                  ])}
                >
                  <Text style={styles.addIcon}>+</Text>
                </Pressable>
              )}
            </View>
          </View>
          {pageContent}
          <BottomNavigation
            selected={tab}
            disabled={busy}
            onNavigate={changePage}
          />
        </SafeAreaView>
      )}
      {createGroupVisible && selectedFolder && (
        <CreateGroupModal
          library={library}
          folderId={
            selectedFolderId === '__unfiled__' ? null : selectedFolderId
          }
          onClose={() => setCreateGroupVisible(false)}
          onSave={async (name, ids, additions) => {
            const source = libraryRef.current;
            const targetFolder =
              selectedFolderId === '__unfiled__' ? null : selectedFolderId;
            if (
              (source.groups ?? []).some(
                group =>
                  group.folderId === targetFolder &&
                  group.name.toLocaleLowerCase() === name.toLocaleLowerCase(),
              )
            ) {
              Alert.alert('Tên nhóm đã tồn tại', 'Vui lòng chọn tên khác.');
              return false;
            }
            return commitAudioChange({
              ...source,
              audios: [...source.audios, ...additions],
              groups: [
                ...(source.groups ?? []),
                {
                  id: `group-${Date.now()}-${Math.random()
                    .toString(36)
                    .slice(2)}`,
                  name,
                  folderId: targetFolder,
                  audioIds: ids,
                },
              ],
            });
          }}
        />
      )}
      <FolderActionsModal
        visible={folderActionsVisible}
        onClose={() => setFolderActionsVisible(false)}
        actions={
          foldersSelecting
            ? [
                {
                  label:
                    selectedFolderIds.length === library.folders.length
                      ? 'Bỏ chọn tất cả thư mục'
                      : 'Chọn tất cả thư mục',
                  disabled: busy || !library.folders.length,
                  onPress: () =>
                    setSelectedFolderIds(
                      selectedFolderIds.length === library.folders.length
                        ? []
                        : library.folders.map(folder => folder.id),
                    ),
                },
                {
                  label: 'Xóa thư mục đã chọn',
                  destructive: true,
                  disabled: busy || !selectedFolderIds.length,
                  onPress: confirmDeleteSelectedFolders,
                },
                {
                  label: 'Kết thúc chọn',
                  onPress: () => {
                    setFoldersSelecting(false);
                    setSelectedFolderIds([]);
                  },
                },
              ]
            : [
                {
                  label: 'Chọn nhiều thư mục',
                  disabled: !library.folders.length,
                  onPress: () => startFolderSelection(),
                },
                {
                  label: 'Chọn tất cả thư mục',
                  disabled: !library.folders.length,
                  onPress: () => startFolderSelection(true),
                },
              ]
        }
      />
      {srsAudio && (
        <SrsReviewModal
          key={srsAudio.id}
          name={srsAudio.name}
          remaining={remaining}
          busy={busy}
          onConfirm={choice => {
            srsCurrent.current?.(choice);
          }}
          onStop={stop}
        />
      )}
      <Modal
        visible={markingAudio !== null}
        animationType="slide"
        onRequestClose={stop}
      >
        <FormScreen
          title="Đánh dấu câu hỏi"
          subtitle={markingAudio?.name}
          actions={
            <>
              {markingButtons()}
              <Pressable
                accessibilityRole="button"
                onPress={stop}
                style={interactiveStyle(styles.secondary)}
              >
                <Text style={styles.secondaryText}>Dừng phát</Text>
              </Pressable>
            </>
          }
        >
          <View style={styles.reviewCard}>
            <Text style={styles.reviewIcon}>✓</Text>
            <Text style={styles.emptyTitle}>Bạn nhớ câu này chứ?</Text>
            <Text accessibilityLiveRegion="polite" style={styles.hint}>
              {playbackBreakMode === 'hybrid' && remaining !== null
                ? `Còn ${remaining} giây · Hết giờ sẽ đánh dấu Học lại`
                : 'Chọn mức độ để tiếp tục.'}
            </Text>
          </View>
        </FormScreen>
      </Modal>
      <Modal
        visible={editingAudioId !== null}
        animationType="slide"
        onRequestClose={() => {
          if (!busy) {
            setEditingAudioId(null);
          }
        }}
      >
        <FormScreen
          title="Chỉnh sửa audio"
          subtitle="Tên hiển thị giúp bạn nhận ra câu hỏi dễ hơn."
          actions={
            <>
              <Pressable
                accessibilityRole="button"
                disabled={busy || loadFailed}
                onPress={renameAudio}
                style={interactiveStyle([
                  styles.primary,
                  busy && styles.disabled,
                ])}
              >
                <Text style={styles.primaryText}>
                  {busy ? 'Đang lưu…' : 'Lưu audio'}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={() => setEditingAudioId(null)}
                style={interactiveStyle(styles.doneButton)}
              >
                <Text style={styles.secondaryText}>Hủy</Text>
              </Pressable>
            </>
          }
        >
          <Text style={styles.fieldLabel}>Tên audio</Text>
          <TextInput
            accessibilityLabel="Tên audio"
            value={audioName}
            onChangeText={value => {
              setAudioName(value);
              setAudioError('');
            }}
            editable={!busy}
            maxLength={255}
            autoFocus
            accessibilityHint={audioError || 'Nhập tên hiển thị cho audio'}
            style={[styles.folderInput, !!audioError && styles.invalidInput]}
            returnKeyType="done"
            onSubmitEditing={renameAudio}
          />
          <Text style={styles.fieldLabel}>Diễn giải (tùy chọn)</Text>
          <TextInput
            accessibilityLabel="Diễn giải"
            value={audioTranscript}
            onChangeText={setAudioTranscript}
            editable={!busy}
            multiline
            style={styles.folderInput}
          />
          <Text style={styles.fieldLabel}>Mô tả (tùy chọn)</Text>
          <TextInput
            accessibilityLabel="Mô tả"
            value={audioDescription}
            onChangeText={setAudioDescription}
            editable={!busy}
            multiline
            style={styles.folderInput}
          />
          {!!audioError && (
            <Text accessibilityRole="alert" style={styles.validation}>
              {audioError}
            </Text>
          )}
        </FormScreen>
      </Modal>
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
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <View style={styles.header}>
              <Text style={styles.title}>Thêm vào thư mục</Text>
              <Text style={styles.subtitle}>
                Đưa {selectedIds.length} audio vào thư mục bạn chọn.
              </Text>
            </View>
            <FlatList
              style={styles.flex}
              data={library.folders}
              keyExtractor={item => item.id}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              contentContainerStyle={styles.list}
              ListHeaderComponent={
                <View style={styles.gapCard}>
                  <Text style={styles.fileName}>Tạo thư mục mới</Text>
                  <Text style={styles.fieldLabel}>Tên thư mục</Text>
                  <TextInput
                    accessibilityLabel="Tên thư mục mới cho audio đã chọn"
                    placeholder="Nhập tên thư mục"
                    placeholderTextColor={theme.muted}
                    value={newFolderName}
                    onChangeText={value => {
                      setNewFolderName(value);
                      setDestinationError('');
                    }}
                    editable={!busy}
                    maxLength={80}
                    accessibilityHint={
                      destinationError || 'Nhập tên thư mục mới'
                    }
                    style={[
                      styles.folderInput,
                      !!destinationError && styles.invalidInput,
                    ]}
                    returnKeyType="done"
                    onSubmitEditing={() => putInFolder()}
                  />
                  {!!destinationError && (
                    <Text accessibilityRole="alert" style={styles.validation}>
                      {destinationError}
                    </Text>
                  )}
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
                  style={interactiveStyle(styles.row)}
                >
                  <Text style={styles.number}>▣</Text>
                  <Text style={styles.fileName}>{item.name}</Text>
                </Pressable>
              )}
            />
            <View style={styles.footer}>
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={() => putInFolder()}
                style={interactiveStyle([
                  styles.primary,
                  busy && styles.disabled,
                ])}
              >
                <Text style={styles.primaryText}>Tạo thư mục và thêm</Text>
              </Pressable>
              {busy && <ActivityIndicator color="#5157DB" />}
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={() => setDestinationModal(false)}
                style={interactiveStyle(styles.secondary)}
              >
                <Text style={styles.secondaryText}>Hủy</Text>
              </Pressable>
            </View>
          </KeyboardAvoidingView>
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
        <FormScreen
          title={editingFolderId ? 'Sửa thư mục' : 'Tạo thư mục'}
          subtitle="Đặt tên để nhóm các audio của bạn."
          actions={
            <>
              <Pressable
                accessibilityRole="button"
                disabled={busy || loadFailed}
                onPress={createFolder}
                style={interactiveStyle(styles.primary)}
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
                style={interactiveStyle(styles.doneButton)}
              >
                <Text style={styles.secondaryText}>Hủy</Text>
              </Pressable>
            </>
          }
        >
          <Text style={styles.fieldLabel}>Tên thư mục</Text>
          <TextInput
            accessibilityLabel="Tên thư mục"
            placeholder="Ví dụ: Luyện nghe"
            placeholderTextColor={theme.muted}
            value={folderName}
            onChangeText={value => {
              setFolderName(value);
              setFolderError('');
            }}
            maxLength={80}
            editable={!busy}
            accessibilityHint={folderError || 'Nhập tên thư mục'}
            style={[styles.folderInput, !!folderError && styles.invalidInput]}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={createFolder}
          />
          {!!folderError && (
            <Text accessibilityRole="alert" style={styles.validation}>
              {folderError}
            </Text>
          )}
        </FormScreen>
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
            style={styles.flex}
            data={pending}
            keyExtractor={(item, index) => `${item.uri}-${index}`}
            contentContainerStyle={styles.list}
            renderItem={({ item }) => (
              <View style={styles.row}>
                <View style={styles.flex}>
                  <Text style={styles.fileName}>{item.name}</Text>
                  {(['transcript', 'description'] as const).map(field => (
                    <View key={field}>
                      <Text style={styles.fieldLabel}>
                        {field === 'transcript' ? 'Diễn giải' : 'Mô tả'} (tùy
                        chọn)
                      </Text>
                      <TextInput
                        accessibilityLabel={`${
                          field === 'transcript' ? 'Diễn giải' : 'Mô tả'
                        } ${item.name}`}
                        multiline
                        editable={!busy}
                        style={styles.folderInput}
                        value={pendingMetadata[item.uri]?.[field] ?? ''}
                        onChangeText={value =>
                          setPendingMetadata(previous => ({
                            ...previous,
                            [item.uri]: {
                              ...previous[item.uri],
                              [field]: value,
                            },
                          }))
                        }
                      />
                    </View>
                  ))}
                </View>
              </View>
            )}
          />
          <View style={styles.footer}>
            {busy && <ActivityIndicator color="#5157DB" />}
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={saveFiles}
              style={interactiveStyle([
                styles.primary,
                busy && styles.disabled,
              ])}
            >
              <Text style={styles.primaryText}>
                {busy ? 'Đang lưu…' : 'Lưu'}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => setPending([])}
              style={interactiveStyle(styles.secondary)}
            >
              <Text style={styles.secondaryText}>Hủy</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </Modal>
    </>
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
  randomToolbar: { paddingHorizontal: 20, paddingBottom: 12 },
  settingsRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  moreGroupButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreGroupIcon: { color: theme.primary, fontSize: 26 },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  todayTitle: { fontSize: 20, lineHeight: 28 },
  folderSelectionButton: {
    flex: 1,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'flex-start',
    gap: 3,
  },
  folderAudioCount: { fontSize: 12, lineHeight: 18, color: theme.muted },
  audioToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 4,
  },
  rowContent: { flex: 1 },
  iconButton: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: theme.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playIconButton: { backgroundColor: theme.primary },
  addIcon: { color: theme.primary, fontSize: 28, lineHeight: 32 },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  grow: { flexGrow: 1, flexBasis: 140 },
  screen: { flex: 1, backgroundColor: theme.background },
  flex: { flex: 1 },
  header: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 16 },
  selectionBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: 20,
    gap: 8,
  },
  textButton: { minHeight: 48, paddingHorizontal: 8, alignItems: 'center' },
  deleteAction: {
    minHeight: 52,
    padding: 14,
    borderRadius: 16,
    alignItems: 'center',
    backgroundColor: '#FBE9EC',
  },
  deleteActionText: { color: theme.danger, fontWeight: '700', fontSize: 16 },
  folderHeader: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  backButton: {
    alignSelf: 'flex-start',
    minHeight: 48,
    paddingRight: 16,
    justifyContent: 'center',
    marginBottom: 8,
  },
  folderInput: {
    minHeight: 56,
    marginTop: 8,
    marginBottom: 4,
    padding: 16,
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: 14,
    backgroundColor: theme.surface,
    color: theme.text,
    fontSize: 16,
  },
  fieldLabel: {
    color: theme.text,
    fontSize: 15,
    fontWeight: '600',
    marginTop: 8,
  },
  eyebrow: {
    fontSize: 12,
    letterSpacing: 1.5,
    fontWeight: '700',
    color: theme.muted,
    marginBottom: 8,
  },
  title: { fontSize: 28, lineHeight: 36, fontWeight: '800', color: theme.text },
  subtitle: {
    fontSize: 16,
    lineHeight: 24,
    color: theme.muted,
    marginTop: 6,
    maxWidth: 420,
  },
  emptyList: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  emptyTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: theme.text,
    marginTop: 12,
    textAlign: 'center',
  },
  hint: {
    fontSize: 14,
    color: theme.muted,
    textAlign: 'center',
    lineHeight: 21,
    maxWidth: 420,
    alignSelf: 'center',
  },
  list: { paddingHorizontal: 20, paddingVertical: 12, gap: 12 },
  row: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 18,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: '#E9ECF5',
    gap: 8,
  },
  number: { color: theme.primary, fontSize: 20, fontWeight: '700', width: 36 },
  fileName: {
    fontSize: 16,
    lineHeight: 23,
    fontWeight: '600',
    color: theme.text,
    flexShrink: 1,
  },
  fileMeta: { fontSize: 14, lineHeight: 20, color: theme.muted, marginTop: 4 },
  gapCard: {
    backgroundColor: theme.surface,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E9ECF5',
    marginBottom: 4,
    gap: 8,
  },
  gapHint: { fontSize: 14, color: theme.muted, marginTop: 8, lineHeight: 22 },
  doneButton: {
    minHeight: 48,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  invalidInput: { borderColor: theme.danger },
  validation: { color: '#A44240', fontSize: 14, lineHeight: 22, marginTop: 4 },
  footer: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 8,
    backgroundColor: theme.surface,
    borderTopWidth: 1,
    borderColor: theme.border,
  },
  primary: {
    minHeight: 52,
    backgroundColor: theme.primary,
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: {
    color: theme.surface,
    fontWeight: '700',
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
  },
  secondary: {
    minHeight: 52,
    padding: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    borderColor: theme.border,
    borderWidth: 1,
    backgroundColor: theme.surface,
  },
  secondaryText: {
    color: theme.primary,
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  reviewCard: {
    padding: 24,
    borderRadius: 24,
    backgroundColor: theme.primarySoft,
    gap: 16,
    alignItems: 'center',
  },
  reviewIcon: { color: theme.primary, fontSize: 40, fontWeight: '700' },
  disabled: { opacity: 0.45 },
});
