export const LIBRARY_KEY = 'audio-questions.library.v2';
export const LEGACY_KEY = 'audio-questions.v1';

export type PlaybackBreakMode = 'time_based' | 'marking_based' | 'hybrid';
export type MarkingStatus = 'mastered' | 'review_again';
export const MARKING_LABELS: Record<MarkingStatus, string> = {
  mastered: 'Đã thuộc',
  review_again: 'Học lại',
};

export type AudioQuestion = {
  id: string;
  name: string;
  uri: string;
  fileName: string;
  addedOn: string;
  folderId: string | null;
  markingStatus?: MarkingStatus;
};
export type AudioFolder = { id: string; name: string };
export type AudioLibrary = { audios: AudioQuestion[]; folders: AudioFolder[] };

export function localDay(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
    2,
    '0',
  )}-${String(date.getDate()).padStart(2, '0')}`;
}

function isAudio(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    ['id', 'name', 'uri', 'fileName'].every(
      key => typeof (value as Record<string, unknown>)[key] === 'string',
    )
  );
}

export function parseLibrary(raw: string): AudioLibrary {
  const value = JSON.parse(raw);
  if (
    !value ||
    !Array.isArray(value.audios) ||
    !Array.isArray(value.folders) ||
    !value.folders.every(
      (folder: AudioFolder) =>
        folder &&
        typeof folder.id === 'string' &&
        typeof folder.name === 'string',
    ) ||
    !value.audios.every(
      (audio: AudioQuestion) =>
        isAudio(audio) &&
        (audio.markingStatus === undefined ||
          audio.markingStatus === 'mastered' ||
          audio.markingStatus === 'review_again') &&
        typeof audio.addedOn === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(audio.addedOn) &&
        (audio.folderId === null ||
          value.folders.some(
            (folder: AudioFolder) => folder.id === audio.folderId,
          )),
    )
  ) {
    throw new Error('Invalid audio library');
  }
  return value;
}

export function migrateLegacy(raw: string, today: string): AudioLibrary {
  const values: unknown = JSON.parse(raw);
  if (!Array.isArray(values) || !values.every(isAudio)) {
    throw new Error('Invalid saved audio list');
  }
  return {
    audios: values.map(value => ({
      id: value.id as string,
      name: value.name as string,
      uri: value.uri as string,
      fileName: value.fileName as string,
      folderId: null,
      addedOn: today,
    })),
    folders: [],
  };
}
