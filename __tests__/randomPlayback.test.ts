import { randomAudioQueue } from '../randomPlayback';
import type { AudioQuestion } from '../library';
const audios: AudioQuestion[] = Array.from({ length: 10 }, (_, index) => ({
  id: String(index),
  name: String(index),
  uri: `${index}.mp3`,
  fileName: `${index}.mp3`,
  folderId: null,
  addedOn: '2026-12-07',
}));
test('random pass covers every audio exactly once without changing the library order', () => {
  const original = [...audios];
  const queue = randomAudioQueue(audios, () => 0);
  expect(queue.map(audio => audio.id)).not.toEqual(
    audios.map(audio => audio.id),
  );
  expect(new Set(queue.map(audio => audio.id))).toEqual(
    new Set(audios.map(audio => audio.id)),
  );
  expect(queue).toHaveLength(audios.length);
  expect(audios).toEqual(original);
});
test('deduplicates audio appearing in multiple groups', () => {
  const queue = randomAudioQueue([...audios, audios[0], audios[1]], () => 0.5);
  expect(queue).toHaveLength(audios.length);
  expect(new Set(queue.map(audio => audio.id)).size).toBe(audios.length);
});
test('handles empty and single-item lists, even with constant randomness', () => {
  expect(randomAudioQueue(audios, () => 0)).toHaveLength(audios.length);
  expect(randomAudioQueue([], () => 0)).toEqual([]);
  expect(randomAudioQueue(audios.slice(0, 1), () => 0)).toEqual(
    audios.slice(0, 1),
  );
});
