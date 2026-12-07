import {
  applySrsReview,
  applyTimeoutReview,
  nextReviewAt,
  newSrsFields,
  parseReviewDays,
  questionsDueToday,
  srsState,
  startOfDay,
} from '../srs';
import { migrateLegacy, parseLibrary, type AudioQuestion } from '../library';
const now = new Date(2026, 11, 7, 15, 30);
const audio: AudioQuestion = {
  id: '1',
  name: 'Question',
  uri: 'one',
  fileName: 'one.mp3',
  addedOn: '2026-12-01',
  createdAt: new Date(2026, 11, 1, 9).getTime(),
  folderId: null,
};

test('legacy records have lazy SRS defaults without changing creation metadata', () => {
  expect(srsState(audio)).toMatchObject({
    dueAt: new Date(2026, 11, 1).getTime(),
    intervalDays: 0,
    reviewCount: 0,
    isMastered: false,
  });
  expect(questionsDueToday([audio], now)).toEqual([audio]);
  expect(audio.dueAt).toBeUndefined();
  expect(
    migrateLegacy(JSON.stringify([audio]), '2026-12-07').audios[0].createdAt,
  ).toBe(audio.createdAt);
});
test('review schedules from local midnight and preserves original creation and content', () => {
  const updated = applySrsReview(
    audio,
    { isMastered: false, intervalDays: 7 },
    now,
  );
  expect(updated).toMatchObject({
    ...audio,
    dueAt: new Date(2026, 11, 14).getTime(),
    intervalDays: 7,
    reviewCount: 1,
    lastReviewedAt: now.getTime(),
    isMastered: false,
    markingStatus: 'review_again',
  });
  expect(
    applySrsReview(updated, { isMastered: true, intervalDays: 1 }, now)
      .reviewCount,
  ).toBe(2);
});
test('timeout applies mastered and exactly 3 calendar days', () => {
  expect(applyTimeoutReview(audio, now)).toMatchObject({
    dueAt: new Date(2026, 11, 10).getTime(),
    isMastered: true,
    intervalDays: 3,
    reviewCount: 1,
  });
});
test.each([
  '',
  '0',
  '-1',
  '1.5',
  '1,5',
  'abc',
  '1e2',
  '9999999999999999999999',
])('rejects invalid custom days %s', input => {
  expect(parseReviewDays(input)).toBeNull();
});
test.each(['1', '3', '5', '7', ' 12 '])(
  'accepts positive whole days %s',
  input => {
    expect(parseReviewDays(input)).toBe(Number(input));
  },
);
test('calendar addition crosses month/year, leap day and DST correctly', () => {
  expect(nextReviewAt(3, new Date(2026, 11, 30, 22))).toBe(
    new Date(2027, 0, 2).getTime(),
  );
  expect(nextReviewAt(1, new Date(2028, 1, 28, 15))).toBe(
    new Date(2028, 1, 29).getTime(),
  );
  expect(nextReviewAt(1, new Date(2026, 2, 8, 1))).toBe(
    new Date(2026, 2, 9).getTime(),
  );
  expect(() => nextReviewAt(0, now)).toThrow();
});
test('takes every due question including end-of-day, prioritizes oldest scheduled and excludes future', () => {
  const records = [
    { ...audio, id: 'new' },
    { ...audio, id: 'recent', dueAt: startOfDay(now) },
    { ...audio, id: 'old', dueAt: new Date(2026, 10, 1).getTime() },
    {
      ...audio,
      id: 'late-today',
      dueAt: new Date(2026, 11, 7, 23, 59, 59, 999).getTime(),
    },
    { ...audio, id: 'tomorrow', dueAt: new Date(2026, 11, 8).getTime() },
    { ...audio, id: 'future-new', createdAt: new Date(2026, 11, 9).getTime() },
  ];
  expect(questionsDueToday(records, now).map(item => item.id)).toEqual([
    'old',
    'recent',
    'late-today',
    'new',
  ]);
  expect(
    questionsDueToday(
      Array.from({ length: 501 }, (_, index) => ({
        ...audio,
        id: String(index),
      })),
      now,
    ),
  ).toHaveLength(501);
  expect(records[0].id).toBe('new');
});
test('SRS library metadata round-trips and old library still parses', () => {
  const reviewed = applyTimeoutReview(audio, now);
  expect(
    parseLibrary(JSON.stringify({ folders: [], audios: [audio, reviewed] }))
      .audios,
  ).toEqual([audio, reviewed]);
});
test.each([
  { dueAt: 'bad' },
  { dueAt: Infinity },
  { intervalDays: -1 },
  { intervalDays: 1.5 },
  { reviewCount: -1 },
  { isMastered: 'yes' },
  { lastReviewedAt: 'today' },
])('rejects invalid SRS fields %p', fields => {
  expect(() =>
    parseLibrary(
      JSON.stringify({ folders: [], audios: [{ ...audio, ...fields }] }),
    ),
  ).toThrow();
});

test('new audios have an explicit initial schedule due today', () => {
  expect(newSrsFields(now)).toEqual({
    dueAt: startOfDay(now),
    intervalDays: 0,
    reviewCount: 0,
    isMastered: false,
  });
});
