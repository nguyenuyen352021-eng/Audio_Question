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
  source?: 'tts';
  createdAt?: number;
  transcript?: string;
  description?: string;
  dueAt?: number;
  intervalDays?: number;
  lastReviewedAt?: number;
  reviewCount?: number;
  isMastered?: boolean;
};
export type AudioFolder = { id: string; name: string };
export type AudioGroup = {
  id: string;
  name: string;
  folderId: string | null;
  audioIds: string[];
};
export type AudioLibrary = {
  audios: AudioQuestion[];
  folders: AudioFolder[];
  groups?: AudioGroup[];
};

export type FolderAudioGroup = {
  id: string;
  name: string;
  audios: AudioQuestion[];
};
export function folderAudioGroups(
  library: AudioLibrary,
  folderId: string | null,
): FolderAudioGroup[] {
  const custom = (library.groups ?? [])
    .filter(group => group.folderId === folderId)
    .map(group => ({
      id: group.id,
      name: group.name,
      audios: group.audioIds.flatMap(id =>
        library.audios.filter(audio => audio.id === id),
      ),
    }));
  const days = new Map<string, AudioQuestion[]>();
  for (const audio of library.audios) {
    if (audio.folderId !== folderId) {
      continue;
    }
    days.set(audio.addedOn, [...(days.get(audio.addedOn) ?? []), audio]);
  }
  return [
    ...Array.from(days)
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([day, audios]) => ({
        id: `day-${folderId ?? '__unfiled__'}-${day}`,
        name: day.split('-').reverse().join('/'),
        audios,
      })),
    ...custom,
  ];
}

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
    (value.groups !== undefined &&
      (!Array.isArray(value.groups) ||
        !value.groups.every(
          (group: AudioGroup) =>
            group &&
            typeof group.id === 'string' &&
            typeof group.name === 'string' &&
            (group.folderId === null ||
              value.folders.some(
                (folder: AudioFolder) => folder.id === group.folderId,
              )) &&
            Array.isArray(group.audioIds) &&
            group.audioIds.every(id => typeof id === 'string'),
        ))) ||
    !value.audios.every(
      (audio: AudioQuestion) =>
        isAudio(audio) &&
        (audio.transcript === undefined ||
          typeof audio.transcript === 'string') &&
        (audio.description === undefined ||
          typeof audio.description === 'string') &&
        (audio.dueAt === undefined ||
          (typeof audio.dueAt === 'number' &&
            Number.isFinite(audio.dueAt) &&
            !Number.isNaN(new Date(audio.dueAt).getTime()))) &&
        (audio.lastReviewedAt === undefined ||
          (typeof audio.lastReviewedAt === 'number' &&
            Number.isFinite(audio.lastReviewedAt))) &&
        (audio.intervalDays === undefined ||
          (Number.isSafeInteger(audio.intervalDays) &&
            audio.intervalDays >= 0)) &&
        (audio.reviewCount === undefined ||
          (Number.isSafeInteger(audio.reviewCount) &&
            audio.reviewCount >= 0)) &&
        (audio.isMastered === undefined ||
          typeof audio.isMastered === 'boolean') &&
        (audio.source === undefined || audio.source === 'tts') &&
        (audio.createdAt === undefined ||
          (typeof audio.createdAt === 'number' &&
            Number.isFinite(audio.createdAt))) &&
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
      ...(typeof value.createdAt === 'number' &&
      Number.isFinite(value.createdAt)
        ? { createdAt: value.createdAt }
        : {}),
    })),
    folders: [],
  };
}
