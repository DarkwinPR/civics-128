import { describe, expect, it } from 'vitest';
import { weeklySummary } from '../src/domain/weekly';

describe('weeklySummary', () => {
  const now = new Date(2026, 11, 8, 15);
  it('covers today and the six days before, oldest first', () => {
    const s = weeklySummary({ '2026-12-08': 5, '2026-12-02': 3, '2026-12-01': 99 }, now);
    expect(s.days).toHaveLength(7);
    expect(s.days[0]?.key).toBe('2026-12-02');
    expect(s.days[6]).toMatchObject({ key: '2026-12-08', count: 5, isToday: true });
    expect(s.total).toBe(8);
    expect(s.activeDays).toBe(2);
  });
  it('compares with the previous seven days', () => {
    const s = weeklySummary({ '2026-12-08': 14, '2026-12-01': 7, '2026-11-25': 3 }, now);
    expect(s.previousTotal).toBe(10);
    expect(s.previousAverage).toBeCloseTo(10 / 7);
    expect(s.changePct).toBe(40);
  });
  it('has no change percent without a previous week', () => {
    expect(weeklySummary({ '2026-12-08': 4 }, now).changePct).toBeNull();
  });
});
