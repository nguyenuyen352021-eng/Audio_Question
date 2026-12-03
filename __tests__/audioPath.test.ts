import { playbackUri } from '../audioPath';

const audio = {
  uri: 'file:///old-container/Documents/IMPORT-UUID/cau%20hoi.mp3',
  fileName: 'cau hoi.mp3',
};

test('preserves the import subdirectory and rebases existing iOS files', () => {
  expect(playbackUri(audio, 'ios', '/new-container/Documents')).toBe(
    'file:///new-container/Documents/IMPORT-UUID/cau%20hoi.mp3',
  );
});

test('accepts a Documents file URL without doubling its scheme', () => {
  expect(playbackUri(audio, 'ios', 'file:///new-container/Documents/')).toBe(
    'file:///new-container/Documents/IMPORT-UUID/cau%20hoi.mp3',
  );
});

test('leaves Android content and file URIs intact', () => {
  for (const uri of ['content://provider/music/1', 'file:///data/music.mp3']) {
    expect(playbackUri({ ...audio, uri }, 'android', '')).toBe(uri);
  }
});
