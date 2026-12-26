/** Small, sober milestones shown on Home. Everything is derived from saved progress. */
export interface AchievementInput {
  lessonsDone: number;
  totalLessons: number;
  unitsPassed: number;
  totalUnits: number;
  mastered: number;
  totalQuestions: number;
  bestStreak: number;
  examsPassed: number;
  englishMastered: number;
}

export type AchievementId = 'firstLesson' | 'streak7' | 'section' | 'half' | 'exam' | 'english' | 'path' | 'all';

export interface Achievement {
  id: AchievementId;
  icon: string;
  color: 'blue' | 'green' | 'orange' | 'red' | 'purple' | 'gray';
  value: number;
  goal: number;
  done: boolean;
}

export const ENGLISH_GOAL = 20;

export function computeAchievements(i: AchievementInput): Achievement[] {
  const half = Math.ceil(i.totalQuestions / 2);
  const make = (id: AchievementId, icon: string, color: Achievement['color'], value: number, goal: number): Achievement => ({
    id,
    icon,
    color,
    value: Math.min(value, goal),
    goal,
    done: goal > 0 && value >= goal,
  });
  return [
    make('firstLesson', 'book', 'blue', i.lessonsDone, 1),
    make('streak7', 'calendar', 'orange', i.bestStreak, 7),
    make('section', 'flag', 'green', i.unitsPassed, 1),
    make('half', 'star', 'purple', i.mastered, half),
    make('exam', 'check', 'green', i.examsPassed, 1),
    make('english', 'chat', 'blue', i.englishMastered, ENGLISH_GOAL),
    make('path', 'trophy', 'orange', i.unitsPassed, i.totalUnits),
    make('all', 'star', 'red', i.mastered, i.totalQuestions),
  ];
}

/** Longest run of consecutive practice days ever recorded. */
export function longestStreak(activity: Record<string, number>): number {
  const days = Object.keys(activity)
    .filter((k) => (activity[k] ?? 0) > 0 && /^\d{4}-\d{2}-\d{2}$/.test(k))
    .map((k) => {
      const [y, m, d] = k.split('-').map(Number);
      return Date.UTC(y!, m! - 1, d!) / 86_400_000;
    })
    .sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  let prev = Number.NaN;
  for (const day of days) {
    run = day === prev + 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = day;
  }
  return best;
}
