import { describe, expect, it } from 'vitest';
import { computeAchievements, longestStreak } from '../src/domain/achievements';

const base = { lessonsDone: 0, totalLessons: 40, unitsPassed: 0, totalUnits: 13, mastered: 0, totalQuestions: 128, bestStreak: 0, examsPassed: 0, englishMastered: 0 };

describe('achievements', () => {
  it('starts with nothing earned', () => {
    expect(computeAchievements(base).filter((a) => a.done)).toHaveLength(0);
  });
  it('earns milestones and caps progress at the goal', () => {
    const list = computeAchievements({ ...base, lessonsDone: 3, bestStreak: 9, mastered: 64, unitsPassed: 13 });
    const byId = Object.fromEntries(list.map((a) => [a.id, a]));
    expect(byId.firstLesson?.done).toBe(true);
    expect(byId.streak7).toMatchObject({ done: true, value: 7 });
    expect(byId.half?.done).toBe(true);
    expect(byId.path?.done).toBe(true);
    expect(byId.all).toMatchObject({ done: false, value: 64, goal: 128 });
  });
  it('finds the longest run of practice days', () => {
    expect(longestStreak({})).toBe(0);
    expect(longestStreak({ '2026-11-29': 2, '2026-11-30': 1, '2026-12-01': 5, '2026-12-03': 1, '2026-12-04': 0 })).toBe(3);
  });
});
