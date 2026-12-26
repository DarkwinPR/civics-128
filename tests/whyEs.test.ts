import { describe, expect, it } from 'vitest';
import { QUESTIONS_2025 } from '../src/domain/questions';
import { WHY_2025_ES } from '../src/i18n/whyEs';

describe('Spanish "why" explanations', () => {
  it('every 2025 question has a short explanation', () => {
    for (const q of QUESTIONS_2025) {
      const why = WHY_2025_ES[q.id];
      expect(why, `Q${q.id}`).toBeTruthy();
      expect(why!.length, `Q${q.id}`).toBeLessThan(240);
    }
    expect(Object.keys(WHY_2025_ES)).toHaveLength(QUESTIONS_2025.length);
  });

  it('does not hard-code names of officials who can change', () => {
    for (const id of [23, 29, 30, 38, 39, 57, 61]) {
      expect(WHY_2025_ES[id]).not.toMatch(/Trump|Vance|Johnson|Roberts/);
    }
  });
});

describe('Spanish "why" explanations for the 2008 test', async () => {
  const { WHY_2008_ES } = await import('../src/i18n/whyEs2008');
  it('covers all 100 questions with a short text', () => {
    for (let n = 1; n <= 100; n++) {
      expect(WHY_2008_ES[n], `Q${n}`).toBeTruthy();
      expect(WHY_2008_ES[n]!.length, `Q${n}`).toBeLessThan(240);
    }
  });
});
