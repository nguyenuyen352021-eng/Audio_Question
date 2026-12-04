import { folderAudioGroups, parseLibrary, type AudioLibrary } from '../library';
const library: AudioLibrary = {
  folders: [
    { id: 'f', name: 'Folder' },
    { id: 'other', name: 'Other' },
  ],
  audios: [
    {
      id: '1',
      name: 'One',
      uri: 'one',
      fileName: 'one.mp3',
      addedOn: '2026-12-01',
      folderId: 'f',
    },
    {
      id: '2',
      name: 'Two',
      uri: 'two',
      fileName: 'two.mp3',
      addedOn: '2026-12-02',
      folderId: 'f',
    },
    {
      id: '3',
      name: 'Three',
      uri: 'three',
      fileName: 'three.mp3',
      addedOn: '2026-12-01',
      folderId: 'f',
    },
    {
      id: '4',
      name: 'Four',
      uri: 'four',
      fileName: 'four.mp3',
      addedOn: '2026-12-01',
      folderId: 'other',
    },
  ],
};
test('groups days newest first, preserving audio order within each day', () => {
  expect(
    folderAudioGroups(library, 'f').map(group => [
      group.name,
      group.audios.map(audio => audio.id),
    ]),
  ).toEqual([
    ['02/12/2026', ['2']],
    ['01/12/2026', ['1', '3']],
  ]);
});
test('custom groups reference other folders without moving their audio and survive reload', () => {
  const next = {
    ...library,
    groups: [
      {
        id: 'g',
        name: 'Practice',
        folderId: 'f',
        audioIds: ['1', '4', 'deleted'],
      },
    ],
  };
  const restored = parseLibrary(JSON.stringify(next));
  expect(
    folderAudioGroups(restored, 'f').map(group => [
      group.name,
      group.audios.map(audio => audio.id),
    ]),
  ).toEqual([
    ['02/12/2026', ['2']],
    ['01/12/2026', ['1', '3']],
    ['Practice', ['1', '4']],
  ]);
  expect(restored.audios.find(audio => audio.id === '4')?.folderId).toBe(
    'other',
  );
});
test('rejects invalid group data and keeps older libraries compatible', () => {
  expect(parseLibrary(JSON.stringify(library))).toEqual(library);
  expect(() =>
    parseLibrary(
      JSON.stringify({
        ...library,
        groups: [
          { id: 'g', name: 'Broken', folderId: 'missing', audioIds: [] },
        ],
      }),
    ),
  ).toThrow();
});
