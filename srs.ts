import type { AudioQuestion } from './library';

export type ReviewChoice = { isMastered: boolean; intervalDays: number };

export function startOfDay(now = new Date()): number {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
}
export function newSrsFields(now = new Date()) {
  return {
    dueAt: startOfDay(now),
    intervalDays: 0,
    reviewCount: 0,
    isMastered: false,
  };
}
export function nextReviewAt(intervalDays: number, now = new Date()): number {
  if (!Number.isSafeInteger(intervalDays) || intervalDays < 1) {
    throw new Error('Số ngày ôn tập phải là số nguyên dương.');
  }
  // Calendar arithmetic preserves local midnight across DST and month/year changes.
  const due = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  due.setDate(due.getDate() + intervalDays);
  if (!Number.isFinite(due.getTime())) {
    throw new Error('Số ngày ôn tập quá lớn.');
  }
  return due.getTime();
}
export function parseReviewDays(input: string): number | null {
  if (!/^\d+$/.test(input.trim())) {
    return null;
  }
  const days = Number(input.trim());
  try {
    nextReviewAt(days);
    return days;
  } catch {
    return null;
  }
}

// Read old records with safe defaults, without rewriting their creation dates or
// requiring a destructive migration. Explicit SRS fields are persisted on review.
export function srsState(audio: AudioQuestion) {
  return {
    dueAt:
      audio.dueAt ??
      startOfDay(new Date(audio.createdAt ?? `${audio.addedOn}T00:00:00`)),
    intervalDays: audio.intervalDays ?? 0,
    lastReviewedAt: audio.lastReviewedAt,
    reviewCount: audio.reviewCount ?? 0,
    isMastered: audio.isMastered ?? audio.markingStatus === 'mastered',
  };
}
export function questionsDueToday(
  audios: AudioQuestion[],
  now = new Date(),
): AudioQuestion[] {
  const tomorrow = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
  ).getTime();
  return audios
    .filter(audio => srsState(audio).dueAt < tomorrow)
    .sort((a, b) => {
      // Scheduled questions precede new questions; oldest overdue is first.
      const scheduled =
        Number(b.dueAt !== undefined) - Number(a.dueAt !== undefined);
      return (
        scheduled ||
        srsState(a).dueAt - srsState(b).dueAt ||
        a.id.localeCompare(b.id)
      );
    });
}
export function applySrsReview(
  audio: AudioQuestion,
  choice: ReviewChoice,
  now = new Date(),
): AudioQuestion {
  return {
    ...audio,
    dueAt: nextReviewAt(choice.intervalDays, now),
    intervalDays: choice.intervalDays,
    lastReviewedAt: now.getTime(),
    reviewCount: srsState(audio).reviewCount + 1,
    isMastered: choice.isMastered,
    markingStatus: choice.isMastered ? 'mastered' : 'review_again',
  };
}
export function applyTimeoutReview(
  audio: AudioQuestion,
  now = new Date(),
): AudioQuestion {
  return applySrsReview(audio, { isMastered: true, intervalDays: 3 }, now);
}
