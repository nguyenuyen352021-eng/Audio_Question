import { newSrsFields } from './srs';
import { NativeModules, Platform } from 'react-native';
import * as FS from '@dr.pogodin/react-native-fs';
import wavToMp3 from '@bitnet-infotech/react-native-wav-to-mp3';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { playbackUri } from './audioPath';
import { localDay, type AudioLibrary, type AudioQuestion } from './library';

const JOBS = `${FS.CachesDirectoryPath}/speech-jobs`;
const OUTPUT = `${FS.DocumentDirectoryPath}/SpeechMP3`;
const DELETE_KEY = 'audio-questions.tts-delete.v1';
type DeleteEntry = { id: string; original: string; backup: string };

async function removeIfPresent(path: string) {
  if (await FS.exists(path)) {
    await FS.unlink(path);
  }
}
function audioPath(audio: AudioQuestion) {
  const uri = playbackUri(audio, Platform.OS, FS.DocumentDirectoryPath);
  const path = uri.startsWith('file://')
    ? decodeURIComponent(uri.slice(7))
    : uri;
  if (
    !/^tts-[a-zA-Z0-9-]+\.mp3$/.test(audio.fileName) ||
    path !== `${OUTPUT}/${audio.fileName}`
  ) {
    throw new Error('Đường dẫn MP3 không thuộc thư mục giọng nói.');
  }
  return path;
}

/** Recover an interrupted delete according to the last committed library. */
export async function recoverSpeechFiles(library: AudioLibrary) {
  const raw = await AsyncStorage.getItem(DELETE_KEY);
  if (raw) {
    const entries: DeleteEntry[] = JSON.parse(raw);
    for (const entry of entries) {
      // Store only generated file names, so recovery also works after iOS rebases its sandbox.
      if (
        !/^tts-[a-zA-Z0-9-]+\.mp3$/.test(entry.original) ||
        !/^tts-[a-zA-Z0-9-]+\.mp3$/.test(entry.backup)
      ) {
        throw new Error('Invalid speech deletion journal');
      }
      const original = `${OUTPUT}/${entry.original}`;
      const backup = `${FS.DocumentDirectoryPath}/SpeechTrash/${entry.backup}`;
      if (library.audios.some(audio => audio.id === entry.id)) {
        if (await FS.exists(backup)) {
          await FS.mkdir(OUTPUT);
          await FS.moveFile(backup, original);
        }
      } else {
        await removeIfPresent(backup);
      }
    }
    await AsyncStorage.removeItem(DELETE_KEY);
  }
  await removeIfPresent(JOBS);
}

export async function createSpeechMp3(
  text: string,
  language: string,
  voice: string,
): Promise<AudioQuestion> {
  const content = text.trim();
  if (!content || content.length > 4000) {
    throw new Error('Nhập nội dung từ 1 đến 4.000 ký tự.');
  }
  const native = NativeModules.AQSpeechFile as
    | {
        synthesize: (
          text: string,
          path: string,
          language: string,
          voice: string,
        ) => Promise<string>;
      }
    | undefined;
  if (!native) {
    throw new Error('Cần build lại ứng dụng để bật chức năng xuất giọng nói.');
  }
  const id = `tts-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const job = `${JOBS}/${id}`;
  const finalPath = `${OUTPUT}/${id}.mp3`;
  let complete = false;
  try {
    await FS.mkdir(job);
    await FS.mkdir(OUTPUT);
    const wavPath = `${job}/speech.wav`;
    const result = await native.synthesize(content, wavPath, language, voice);
    const nativePath = result.startsWith('file://')
      ? decodeURIComponent(result.slice(7))
      : result;
    if (nativePath !== wavPath && nativePath !== `${job}/speech.mp3`) {
      throw new Error('Đường dẫn file giọng nói không hợp lệ.');
    }
    const mp3Path = `${job}/output.mp3`;
    if (nativePath.toLowerCase().endsWith('.mp3')) {
      await FS.moveFile(nativePath, mp3Path);
    } else {
      await wavToMp3.convert(`file://${nativePath}`, `file://${mp3Path}`, {
        bitrate: 128,
        quality: 2,
      });
    }
    const stat = await FS.stat(mp3Path);
    if (Number(stat.size) <= 0) {
      throw new Error('Không tạo được dữ liệu MP3.');
    }
    await FS.moveFile(mp3Path, finalPath);
    // Finish cleanup before publishing the MP3 in the library.
    await removeIfPresent(job);
    complete = true;
    return {
      id,
      name: `${content.replace(/\s+/g, ' ').slice(0, 70)}.mp3`,
      uri: `file://${finalPath}`,
      fileName: `${id}.mp3`,
      addedOn: localDay(),
      ...newSrsFields(),
      folderId: null,
      source: 'tts',
      transcript: content,
      createdAt: Date.now(),
    };
  } finally {
    if (!complete) {
      const cleanup = await Promise.allSettled([
        removeIfPresent(job),
        removeIfPresent(finalPath),
      ]);
      const failure = cleanup.find(result => result.status === 'rejected');
      if (failure?.status === 'rejected') {
        throw failure.reason;
      }
    }
  }
}

export async function discardSpeechMp3(audio: AudioQuestion) {
  if (audio.source === 'tts') {
    await removeIfPresent(audioPath(audio));
  }
}

/** Stage files first; rollback if the library write fails. The journal makes cleanup restartable. */
export async function deleteSpeechAudios(
  library: AudioLibrary,
  ids: string[],
  persist: (next: AudioLibrary) => Promise<void>,
): Promise<{ library: AudioLibrary; cleanupPending: boolean }> {
  const targets = library.audios.filter(
    audio => audio.source === 'tts' && ids.includes(audio.id),
  );
  targets.forEach(audioPath);
  const removed = new Set(targets.map(audio => audio.id));
  const next = {
    ...library,
    audios: library.audios.filter(audio => !removed.has(audio.id)),
    groups: library.groups?.map(group => ({
      ...group,
      audioIds: group.audioIds.filter(id => !removed.has(id)),
    })),
  };
  await recoverSpeechFiles(library);
  const trash = `${FS.DocumentDirectoryPath}/SpeechTrash`;
  await FS.mkdir(trash);
  const entries = targets.map(audio => ({
    id: audio.id,
    original: audio.fileName,
    backup: audio.fileName,
  }));
  await AsyncStorage.setItem(DELETE_KEY, JSON.stringify(entries));
  try {
    for (const audio of targets) {
      const path = audioPath(audio);
      if (await FS.exists(path)) {
        await FS.moveFile(path, `${trash}/${audio.fileName}`);
      }
    }
    await persist(next);
  } catch (error) {
    await recoverSpeechFiles(library);
    throw error;
  }
  try {
    await recoverSpeechFiles(next);
    return { library: next, cleanupPending: false };
  } catch {
    return { library: next, cleanupPending: true };
  }
}
