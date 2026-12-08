/** Seven-day activity summary for the Home chart (today and the six days before it). */
export interface WeekDay {
  key: string;
  date: Date;
  count: number;
  isToday: boolean;
}

export interface WeekSummary {
  days: WeekDay[];
  total: number;
  previousTotal: number;
  /** Daily average of the seven days before this week (the dashed comparison line). */
  previousAverage: number;
  activeDays: number;
  /** Whole-number percent change versus the previous seven days, or null when there is nothing to compare. */
  changePct: number | null;
}

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function weeklySummary(activity: Record<string, number>, now = new Date()): WeekSummary {
  const count = (offset: number) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
    return { date: d, key: dayKey(d), count: Math.max(0, Number(activity[dayKey(d)]) || 0) };
  };
  const days: WeekDay[] = [];
  for (let offset = 6; offset >= 0; offset--) days.push({ ...count(offset), isToday: offset === 0 });
  let previousTotal = 0;
  for (let offset = 7; offset <= 13; offset++) previousTotal += count(offset).count;
  const total = days.reduce((sum, d) => sum + d.count, 0);
  return {
    days,
    total,
    previousTotal,
    previousAverage: previousTotal / 7,
    activeDays: days.filter((d) => d.count > 0).length,
    changePct: previousTotal > 0 ? Math.round(((total - previousTotal) / previousTotal) * 100) : null,
  };
}
