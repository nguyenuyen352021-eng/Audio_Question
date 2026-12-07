import { parseLibrary } from '../library';

const audio = {
  id: '1',
  name: 'Bài nghe.mp3',
  uri: 'file:///audio.mp3',
  fileName: 'audio.mp3',
  addedOn: '2026-12-07',
  folderId: null,
};
const saved = (fields: object) =>
  JSON.stringify({ folders: [], audios: [{ ...audio, ...fields }] });

test('loads older audio without optional metadata', () => {
  expect(parseLibrary(saved({})).audios[0]).toEqual(audio);
});
test('retains optional audio metadata including empty strings', () => {
  const metadata = { transcript: 'Nội dung bài nghe', description: '' };
  expect(parseLibrary(saved(metadata)).audios[0]).toMatchObject(metadata);
});
test.each([{ transcript: 1 }, { description: null }])(
  'rejects invalid metadata %p',
  metadata => {
    expect(() => parseLibrary(saved(metadata))).toThrow(
      'Invalid audio library',
    );
  },
);
