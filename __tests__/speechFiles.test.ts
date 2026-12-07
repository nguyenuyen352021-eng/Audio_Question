import { NativeModules } from 'react-native';
import * as FS from '@dr.pogodin/react-native-fs';
import wavToMp3 from '@bitnet-infotech/react-native-wav-to-mp3';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createSpeechMp3,
  deleteSpeechAudios,
  recoverSpeechFiles,
} from '../speechFiles';
import type { AudioLibrary, AudioQuestion } from '../library';

const mockFiles = new Map<string, string>();
const mockStorage = new Map<string, string>();
jest.mock('@dr.pogodin/react-native-fs', () => ({
  DocumentDirectoryPath: '/documents',
  CachesDirectoryPath: '/cache',
  mkdir: jest.fn().mockResolvedValue(undefined),
  exists: jest.fn(
    async path =>
      mockFiles.has(path) ||
      [...mockFiles.keys()].some(key => key.startsWith(path + '/')),
  ),
  unlink: jest.fn(async path => {
    for (const key of mockFiles.keys()) {
      if (key === path || key.startsWith(path + '/')) {
        mockFiles.delete(key);
      }
    }
  }),
  moveFile: jest.fn(async (from, to) => {
    if (!mockFiles.has(from)) {
      throw new Error('missing file');
    }
    mockFiles.set(to, mockFiles.get(from)!);
    mockFiles.delete(from);
  }),
  stat: jest.fn(async path => ({ size: mockFiles.get(path)?.length ?? 0 })),
}));
jest.mock('@bitnet-infotech/react-native-wav-to-mp3', () => ({
  __esModule: true,
  default: {
    convert: jest.fn(async (_input, output) => {
      mockFiles.set(output.replace('file://', ''), 'MP3');
      return output;
    }),
  },
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async key => mockStorage.get(key) ?? null),
  setItem: jest.fn(async (key, value) => {
    mockStorage.set(key, value);
  }),
  removeItem: jest.fn(async key => {
    mockStorage.delete(key);
  }),
}));
beforeEach(() => {
  jest.clearAllMocks();
  mockFiles.clear();
  mockStorage.clear();
  NativeModules.AQSpeechFile = {
    synthesize: jest.fn(async (_text, path) => {
      mockFiles.set(path, 'PCM WAV');
      return path;
    }),
  };
});
const generated: AudioQuestion = {
  id: 'tts-1-abc',
  name: 'Voice.mp3',
  fileName: 'tts-1-abc.mp3',
  uri: 'file:///old/Documents/SpeechMP3/tts-1-abc.mp3',
  source: 'tts',
  addedOn: '2026-12-04',
  folderId: 'folder',
};
const fixture = (): AudioLibrary => ({
  folders: [{ id: 'folder', name: 'Folder' }],
  audios: [
    generated,
    {
      ...generated,
      id: 'imported',
      source: undefined,
      uri: 'file:///documents/imported.mp3',
      fileName: 'imported.mp3',
    },
  ],
  groups: [
    {
      id: 'group',
      name: 'Group',
      folderId: 'folder',
      audioIds: [generated.id, 'imported'],
    },
  ],
});

test('synthesizes WAV, encodes MP3 and retains only the final MP3', async () => {
  const audio = await createSpeechMp3(' Xin chào ', 'vi-VN', 'vi-voice');
  expect(audio.transcript).toBe('Xin chào');
  expect(NativeModules.AQSpeechFile.synthesize).toHaveBeenCalledWith(
    'Xin chào',
    expect.stringContaining('/speech.wav'),
    'vi-VN',
    'vi-voice',
  );
  expect(wavToMp3.convert).toHaveBeenCalledWith(
    expect.stringMatching(/^file:\/\/\/cache\/speech-jobs\/.+\/speech.wav$/),
    expect.stringContaining('/output.mp3'),
    { bitrate: 128, quality: 2 },
  );
  expect(audio).toMatchObject({
    source: 'tts',
    name: 'Xin chào.mp3',
    folderId: null,
  });
  expect([...mockFiles.keys()]).toEqual([audio.uri.replace('file://', '')]);
});
test('cleans partial output and WAV when encoding fails', async () => {
  jest
    .mocked(wavToMp3.convert)
    .mockImplementationOnce(async (_input, output) => {
      mockFiles.set(output.replace('file://', ''), 'partial');
      throw new Error('encoder failed');
    });
  await expect(createSpeechMp3('Text', 'en-US', '')).rejects.toThrow(
    'encoder failed',
  );
  expect(mockFiles.size).toBe(0);
});
test('rejects empty output without adding a final file', async () => {
  jest
    .mocked(wavToMp3.convert)
    .mockImplementationOnce(async (_input, output) => {
      mockFiles.set(output.replace('file://', ''), '');
      return output;
    });
  await expect(createSpeechMp3('Text', 'en-US', '')).rejects.toThrow('MP3');
  expect(mockFiles.size).toBe(0);
});
test('accepts native MP3 without encoding again', async () => {
  NativeModules.AQSpeechFile.synthesize.mockImplementationOnce(
    async (_text: string, path: string) => {
      const mp3 = path.replace('.wav', '.mp3');
      mockFiles.set(mp3, 'MP3');
      return mp3;
    },
  );
  const audio = await createSpeechMp3('Text', 'en-US', '');
  expect(wavToMp3.convert).not.toHaveBeenCalled();
  expect([...mockFiles.keys()]).toEqual([audio.uri.replace('file://', '')]);
});
test('rejects whitespace before invoking native synthesis', async () => {
  await expect(createSpeechMp3('  ', 'vi-VN', '')).rejects.toThrow();
  expect(NativeModules.AQSpeechFile.synthesize).not.toHaveBeenCalled();
});
test('deletes generated files and all references but leaves imported files alone', async () => {
  mockFiles.set('/documents/SpeechMP3/tts-1-abc.mp3', 'MP3');
  mockFiles.set('/documents/imported.mp3', 'MP3 import');
  const persist = jest.fn().mockResolvedValue(undefined);
  const result = await deleteSpeechAudios(
    fixture(),
    [generated.id, 'imported'],
    persist,
  );
  expect(result.cleanupPending).toBe(false);
  expect(result.library.audios.map(audio => audio.id)).toEqual(['imported']);
  expect(result.library.groups![0].audioIds).toEqual(['imported']);
  expect([...mockFiles.keys()]).toEqual(['/documents/imported.mp3']);
  expect(persist).toHaveBeenCalledWith(result.library);
});
test('restores the file and retains library references if persistence fails', async () => {
  mockFiles.set('/documents/SpeechMP3/tts-1-abc.mp3', 'MP3');
  const library = fixture();
  await expect(
    deleteSpeechAudios(library, [generated.id], async () => {
      throw new Error('storage failed');
    }),
  ).rejects.toThrow('storage failed');
  expect(mockFiles.get('/documents/SpeechMP3/tts-1-abc.mp3')).toBe('MP3');
  expect(library.audios).toHaveLength(2);
  expect(mockStorage.size).toBe(0);
});
test.each([true, false])(
  'recovers an interrupted deletion with audio still registered: %s',
  async registered => {
    mockFiles.set('/documents/SpeechTrash/tts-1-abc.mp3', 'MP3');
    mockFiles.set('/cache/speech-jobs/interrupted/speech.wav', 'WAV');
    await AsyncStorage.setItem(
      'audio-questions.tts-delete.v1',
      JSON.stringify([
        {
          id: generated.id,
          original: generated.fileName,
          backup: generated.fileName,
        },
      ]),
    );
    await recoverSpeechFiles({
      folders: [],
      audios: registered ? [generated] : [],
    });
    expect(mockFiles.has('/documents/SpeechMP3/tts-1-abc.mp3')).toBe(
      registered,
    );
    expect(mockFiles.has('/documents/SpeechTrash/tts-1-abc.mp3')).toBe(false);
    expect(mockFiles.has('/cache/speech-jobs/interrupted/speech.wav')).toBe(
      false,
    );
  },
);
test('keeps a cleanup journal if final unlink fails and retries on reopen', async () => {
  mockFiles.set('/documents/SpeechMP3/tts-1-abc.mp3', 'MP3');
  jest.mocked(FS.unlink).mockRejectedValueOnce(new Error('busy'));
  const result = await deleteSpeechAudios(
    fixture(),
    [generated.id],
    async () => {},
  );
  expect(result.cleanupPending).toBe(true);
  expect(mockStorage.size).toBe(1);
  await recoverSpeechFiles(result.library);
  expect(mockFiles.size).toBe(0);
  expect(mockStorage.size).toBe(0);
});
