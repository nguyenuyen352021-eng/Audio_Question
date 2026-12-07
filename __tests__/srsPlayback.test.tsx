import React from 'react';
import { Alert, AppState, BackHandler } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Sound from 'react-native-sound';
import App from '../App';
import { LIBRARY_KEY, type AudioLibrary } from '../library';
import { nextReviewAt } from '../srs';

jest.mock('@mhpdev/react-native-speech', () => ({
  __esModule: true,
  default: {
    getAvailableVoices: jest.fn().mockResolvedValue([]),
    stop: jest.fn().mockResolvedValue(undefined),
    speak: jest.fn().mockResolvedValue('preview-id'),
    onFinish: jest.fn(() => ({ remove: jest.fn() })),
    onStopped: jest.fn(() => ({ remove: jest.fn() })),
    onError: jest.fn(() => ({ remove: jest.fn() })),
  },
}));
jest.mock('../speechFiles', () => ({
  createSpeechMp3: jest.fn(),
  discardSpeechMp3: jest.fn().mockResolvedValue(undefined),
  deleteSpeechAudios: jest.fn(),
  recoverSpeechFiles: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaProvider: View, SafeAreaView: View };
});
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn().mockResolvedValue(undefined),
  removeItem: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('@react-native-documents/picker', () => ({
  pick: jest.fn(),
  keepLocalCopy: jest.fn(),
  isErrorWithCode: (error: { code?: string }) => !!error.code,
  errorCodes: { OPERATION_CANCELED: 'cancelled' },
}));
jest.mock('react-native-sound', () => {
  const mockSound = jest.fn().mockImplementation(() => ({
    play: jest.fn(),
    release: jest.fn(),
  }));
  return Object.assign(mockSound, {
    setCategory: jest.fn(),
    DOCUMENT: '/documents',
  });
});

let tree: ReactTestRenderer.ReactTestRenderer;
const now = new Date(2026, 11, 7, 10);
const fixture = (): AudioLibrary => ({
  folders: [],
  audios: ['1', '2'].map(id => ({
    id,
    name: `Câu ${id}.mp3`,
    uri: `file:///documents/${id}.mp3`,
    fileName: `${id}.mp3`,
    addedOn: '2026-12-01',
    createdAt: new Date(2026, 11, 1).getTime(),
    folderId: null,
  })),
});
const persisted = () =>
  JSON.parse(
    jest.mocked(AsyncStorage.setItem).mock.calls.at(-1)![1],
  ) as AudioLibrary;
async function press(label: string) {
  const button = tree.root
    .findAll(
      node =>
        node.props.accessibilityRole === 'button' ||
        node.props.accessibilityRole === 'radio' ||
        node.props.accessibilityRole === 'tab',
    )
    .find(
      node =>
        node.props.accessibilityLabel === label ||
        node.findAll(child => child.props.children === label).length > 0,
    )!;
  expect(button).toBeDefined();
  await act(async () => {
    await button.props.onPress();
  });
}
async function input(label: string, value: string) {
  await act(async () => {
    tree.root
      .findByProps({ accessibilityLabel: label })
      .props.onChangeText(value);
  });
}
async function load(library = fixture()) {
  jest
    .mocked(AsyncStorage.getItem)
    .mockImplementation(async key =>
      key === LIBRARY_KEY ? JSON.stringify(library) : null,
    );
  await act(async () => {
    tree = ReactTestRenderer.create(<App />);
  });
  await press('Câu hỏi hôm nay');
}
async function configure(gap = '30 giây', mode = 'Theo thời gian') {
  await press('Cài đặt phát');
  if (mode !== 'Theo thời gian') {
    await press(mode);
  }
  if (mode !== 'Theo đánh dấu') {
    await press(gap);
  }
  await press('Đóng cài đặt phát');
}
async function finish(index: number) {
  await act(async () => {
    jest.mocked(Sound).mock.calls[index][2]!('', {} as never);
  });
  await act(async () => {
    jest.mocked(Sound).mock.results[index].value.play.mock.calls[0][0](true);
  });
}
async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}
beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers().setSystemTime(now);
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest
    .spyOn(AppState, 'addEventListener')
    .mockImplementation(() => ({ remove: jest.fn() }));
  jest
    .spyOn(BackHandler, 'addEventListener')
    .mockImplementation(() => ({ remove: jest.fn() }));
});
afterEach(async () => {
  if (tree) {
    await act(async () => tree.unmount());
  }
  jest.useRealTimers();
});

test('review tab is in the middle and filters future schedules from all audio sources', async () => {
  const library = fixture();
  library.audios[1] = {
    ...library.audios[1],
    source: 'tts',
    dueAt: nextReviewAt(1, now),
  };
  await load(library);
  expect(
    tree.root
      .findAll(
        node =>
          typeof node.type === 'string' &&
          node.props.accessibilityRole === 'tab',
      )
      .map(node => node.props.accessibilityLabel),
  ).toEqual(['Text to Speech', 'Câu hỏi hôm nay', 'Thư mục']);
  expect(
    tree.root.findAllByProps({ accessibilityLabel: 'Audio Câu 1.mp3' }),
  ).not.toHaveLength(0);
  expect(
    tree.root.findAllByProps({ accessibilityLabel: 'Audio Câu 2.mp3' }),
  ).toHaveLength(0);
});
test('timeout persists mastered + 3 days once before moving to the next audio, including last', async () => {
  await load();
  await configure();
  await press('Phát toàn bộ');
  await finish(0);
  expect(
    tree.root.findAll(node => node.props.children === 'Đánh giá ôn tập').length,
  ).toBeGreaterThan(0);
  await advance(29750);
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  await advance(250);
  expect(persisted().audios[0]).toMatchObject({
    isMastered: true,
    intervalDays: 3,
    dueAt: nextReviewAt(3, now),
    reviewCount: 1,
    createdAt: fixture().audios[0].createdAt,
  });
  expect(Sound).toHaveBeenCalledTimes(2);
  expect(
    tree.root.findAllByProps({ accessibilityLabel: 'Audio Câu 1.mp3' }),
  ).toHaveLength(0);
  await finish(1);
  await advance(30000);
  expect(persisted().audios[1].reviewCount).toBe(1);
  expect(
    tree.root.findAll(node => node.props.children === 'Đánh giá ôn tập'),
  ).toHaveLength(0);
  await advance(60000);
  expect(AsyncStorage.setItem).toHaveBeenCalledTimes(2);
  expect(Sound).toHaveBeenCalledTimes(2);
});
test('manual custom review cancels timeout and validates days before saving', async () => {
  await load();
  await configure();
  await press('Phát toàn bộ');
  await finish(0);
  await press('Chưa thuộc');
  await press('Tự nhập số ngày');
  await input('Số ngày ôn tập tùy chỉnh', '0');
  await press('Lưu đánh giá và tiếp tục');
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  await input('Số ngày ôn tập tùy chỉnh', '12');
  await press('Lưu đánh giá và tiếp tục');
  await advance(60000);
  expect(persisted().audios[0]).toMatchObject({
    isMastered: false,
    markingStatus: 'review_again',
    intervalDays: 12,
    reviewCount: 1,
    dueAt: nextReviewAt(12, now),
  });
  expect(AsyncStorage.setItem).toHaveBeenCalledTimes(1);
  expect(Sound).toHaveBeenCalledTimes(2);
});
test('zero gap retains manual modal for single audio without automatic review', async () => {
  await load();
  await press('Phát Câu 1.mp3');
  await finish(0);
  await advance(120000);
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  expect(Sound).toHaveBeenCalledTimes(1);
  await press('7 ngày');
  await press('Lưu đánh giá và tiếp tục');
  expect(persisted().audios[0].intervalDays).toBe(7);
  expect(
    tree.root.findAll(node => node.props.children === 'Đánh giá ôn tập'),
  ).toHaveLength(0);
});
test('marking-only mode waits for manual assessment even with a previously configured gap', async () => {
  await load();
  await configure();
  await configure('30 giây', 'Theo đánh dấu');
  await press('Phát toàn bộ');
  await finish(0);
  await advance(60000);
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  await press('1 ngày');
  await press('Lưu đánh giá và tiếp tục');
  expect(persisted().audios[0].intervalDays).toBe(1);
});
test('stopping modal cancels timers and ignores a late sound completion', async () => {
  await load();
  await configure();
  await press('Phát toàn bộ');
  await finish(0);
  await press('Dừng ôn tập');
  await advance(60000);
  await act(async () => {
    jest.mocked(Sound).mock.results[0].value.play.mock.calls[0][0](true);
  });
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  expect(Sound).toHaveBeenCalledTimes(1);
});
test('failed timeout save keeps modal open, cancels countdown and supports manual retry', async () => {
  await load();
  await configure();
  await press('Phát toàn bộ');
  await finish(0);
  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('full'));
  await advance(30000);
  await advance(60000);
  expect(Sound).toHaveBeenCalledTimes(1);
  expect(AsyncStorage.setItem).toHaveBeenCalledTimes(1);
  expect(Alert.alert).toHaveBeenCalledWith(
    'Không thể lưu lịch ôn tập',
    expect.any(String),
  );
  await press('5 ngày');
  await press('Lưu đánh giá và tiếp tục');
  expect(persisted().audios[0]).toMatchObject({
    intervalDays: 5,
    reviewCount: 1,
  });
  expect(Sound).toHaveBeenCalledTimes(2);
});
test('stopping during pending persistence prevents next playback after the write resolves', async () => {
  await load();
  await configure();
  await press('Phát toàn bộ');
  await finish(0);
  let resolve!: () => void;
  jest.mocked(AsyncStorage.setItem).mockImplementationOnce(
    () =>
      new Promise<void>(done => {
        resolve = done;
      }),
  );
  await press('Lưu đánh giá và tiếp tục');
  await press('Dừng ôn tập');
  await act(async () => {
    resolve();
  });
  await advance(60000);
  expect(Sound).toHaveBeenCalledTimes(1);
  expect(AsyncStorage.setItem).toHaveBeenCalledTimes(1);
});
test('calendar rollover and foreground return refresh the list without a daily cap', async () => {
  const spy = jest.spyOn(AppState, 'addEventListener');
  const library = fixture();
  library.audios = library.audios.map(audio => ({
    ...audio,
    dueAt: nextReviewAt(1, now),
  }));
  await load(library);
  expect(
    tree.root.findAllByProps({ accessibilityLabel: 'Audio Câu 1.mp3' }),
  ).toHaveLength(0);
  await advance(14 * 60 * 60 * 1000);
  expect(
    tree.root.findAllByProps({ accessibilityLabel: 'Audio Câu 1.mp3' }),
  ).not.toHaveLength(0);
  await press('Text to Speech');
  jest.setSystemTime(new Date(2026, 11, 10, 9));
  await act(async () => {
    spy.mock.calls.at(-1)![1]('active');
  });
  await press('Câu hỏi hôm nay');
  expect(
    tree.root.findAllByProps({ accessibilityLabel: 'Audio Câu 2.mp3' }),
  ).not.toHaveLength(0);
  spy.mockRestore();
});
test('Android back cancels active review playback and unmount removes review timers', async () => {
  const back = jest.spyOn(BackHandler, 'addEventListener');
  await load();
  await configure();
  await press('Phát toàn bộ');
  await act(async () => {
    expect(back.mock.calls.at(-1)![1]({} as never)).toBe(true);
  });
  await advance(60000);
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  await press('Phát toàn bộ');
  await finish(1);
  await act(async () => tree.unmount());
  await advance(60000);
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  expect(Sound).toHaveBeenCalledTimes(2);
  back.mockRestore();
});

test('hybrid review timeout uses mastered + 3 days instead of legacy review_again', async () => {
  await load();
  await configure('30 giây', 'Cả hai');
  await press('Phát toàn bộ');
  await finish(0);
  await advance(29750);
  await press('Chưa thuộc');
  await press('5 ngày');
  await press('Lưu đánh giá và tiếp tục');
  await advance(250);
  expect(persisted().audios[0]).toMatchObject({
    isMastered: false,
    intervalDays: 5,
    reviewCount: 1,
  });
  expect(AsyncStorage.setItem).toHaveBeenCalledTimes(1);
  await finish(1);
  await advance(30000);
  expect(persisted().audios[1]).toMatchObject({
    isMastered: true,
    intervalDays: 3,
    reviewCount: 1,
  });
});
test('custom break duration is used for single-question modal and invalid duration prevents playback', async () => {
  await load();
  await press('Cài đặt phát');
  await press('Tự nhập');
  await press('Đóng cài đặt phát');
  await press('Phát Câu 1.mp3');
  expect(Sound).not.toHaveBeenCalled();
  await press('Cài đặt phát');
  const fields = tree.root.findAll(
    node =>
      typeof node.props.onChangeText === 'function' &&
      node.props.keyboardType === 'decimal-pad',
  );
  expect(fields.length).toBeGreaterThan(0);
  await act(async () => {
    fields[0].props.onChangeText('10');
  });
  await press('Đóng cài đặt phát');
  await press('Phát Câu 1.mp3');
  await finish(0);
  await advance(9750);
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  await advance(250);
  expect(persisted().audios[0].intervalDays).toBe(3);
});

test('persisted future reviews stay out of today after reopening the application', async () => {
  await load();
  await press('Phát Câu 1.mp3');
  await finish(0);
  await press('Lưu đánh giá và tiếp tục');
  const stored = persisted();
  await act(async () => tree.unmount());
  await load(stored);
  expect(
    tree.root.findAllByProps({ accessibilityLabel: 'Audio Câu 1.mp3' }),
  ).toHaveLength(0);
  expect(
    tree.root.findAllByProps({ accessibilityLabel: 'Audio Câu 2.mp3' }).length,
  ).toBeGreaterThan(0);
});

test('review random mode plays every question once and retains the SRS assessment flow', async () => {
  const random = jest.spyOn(Math, 'random').mockReturnValue(0);
  try {
    const library = fixture();
    library.audios.push({
      ...library.audios[0],
      id: '3',
      name: 'Câu 3.mp3',
      fileName: '3.mp3',
      uri: 'file:///documents/3.mp3',
    });
    await load(library);
    await press('Phát ngẫu nhiên');
    for (let index = 0; index < 3; index += 1) {
      await finish(index);
      await press('Lưu đánh giá và tiếp tục');
    }
    expect(
      jest.mocked(Sound).mock.calls.map(call => call[0].split('/').at(-1)),
    ).toEqual(['2.mp3', '3.mp3', '1.mp3']);
    expect(persisted().audios.map(audio => audio.reviewCount)).toEqual([
      1, 1, 1,
    ]);
    await advance(120000);
    expect(Sound).toHaveBeenCalledTimes(3);
  } finally {
    random.mockRestore();
  }
});

test('folder random mode respects timed breaks and stops after one pass despite infinite repeat settings', async () => {
  const random = jest.spyOn(Math, 'random').mockReturnValue(0);
  try {
    const library = fixture();
    library.folders = [{ id: 'f', name: 'Luyện nghe' }];
    library.audios = library.audios.map(audio => ({ ...audio, folderId: 'f' }));
    library.groups = [
      { id: 'g', name: 'Nhóm khác', folderId: 'f', audioIds: ['1'] },
    ];
    await load(library);
    await press('Thư mục');
    await press('Mở thư mục Luyện nghe');
    await configure();
    await press('Lặp danh sách');
    await press('Lặp vô hạn');
    await press('Lưu cài đặt lặp');
    await press('Phát ngẫu nhiên');
    await finish(0);
    await advance(29750);
    expect(Sound).toHaveBeenCalledTimes(1);
    await advance(250);
    await finish(1);
    await advance(120000);
    expect(
      jest.mocked(Sound).mock.calls.map(call => call[0].split('/').at(-1)),
    ).toEqual(['2.mp3', '1.mp3']);
    expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  } finally {
    random.mockRestore();
  }
});

test('folder random mode waits for assessment in marking-based break mode', async () => {
  const library = fixture();
  library.folders = [{ id: 'f', name: 'Luyện nghe' }];
  library.audios = library.audios.map(audio => ({ ...audio, folderId: 'f' }));
  await load(library);
  await press('Thư mục');
  await press('Mở thư mục Luyện nghe');
  await configure('30 giây', 'Theo đánh dấu');
  await press('Phát ngẫu nhiên');
  await finish(0);
  await advance(120000);
  expect(Sound).toHaveBeenCalledTimes(1);
  await press('Đã thuộc');
  expect(Sound).toHaveBeenCalledTimes(2);
  await finish(1);
  await press('Đã thuộc');
  await advance(120000);
  expect(Sound).toHaveBeenCalledTimes(2);
});

test('stopping random playback prevents subsequent completion from starting another question', async () => {
  await load();
  await press('Phát ngẫu nhiên');
  await press('Dừng phát ôn tập');
  await act(async () => {
    jest.mocked(Sound).mock.calls[0][2]!('', {} as never);
  });
  await advance(120000);
  expect(Sound).toHaveBeenCalledTimes(1);
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
});
