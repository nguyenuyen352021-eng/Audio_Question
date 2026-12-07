import type { AudioQuestion } from './library';

// Shuffle a snapshot without changing the library, and only include each audio
// once even when it appears in several groups on the same page.
export function randomAudioQueue(
  audios: AudioQuestion[],
  random: () => number = Math.random,
): AudioQuestion[] {
  const shuffled = [
    ...new Map(audios.map(audio => [audio.id, audio])).values(),
  ];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
  }
  return shuffled;
}
