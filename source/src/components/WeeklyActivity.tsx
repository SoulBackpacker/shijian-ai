import { formatShortDate } from '../api';
import type { CreatorUpdate } from '../types';

export function WeeklyActivity({ updates }: { updates: CreatorUpdate[] }) {
  const today = new Date();
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(today);
    day.setDate(today.getDate() + i - 6);
    return { date: formatShortDate(day.toISOString()), count: 0 };
  });
  const byDate = new Map(days.map(day => [day.date, day]));
  for (const item of updates) {
    const day = byDate.get(formatShortDate(item.publishedAt));
    if (day) day.count++;
  }
  const max = Math.max(1, ...days.map(day => day.count));
  const total = days.reduce((sum, day) => sum + day.count, 0);

  return (
    <section className="weekly" aria-label="近七个自然日的动态数量">
      <div className="weekly-head">
        <h2>近 7 天动态</h2>
        <span><strong>{total}</strong> 条</span>
      </div>
      <div className="weekly-bars">
        {days.map(({date, count}, i) => (
          <div key={date} title={date + ' · ' + count + ' 条'}>
            <b>{count}</b>
            <span style={{height: 54 * count / max}} />
            <time dateTime={date}>{i === 6 ? '今天' : date.slice(-2)}</time>
          </div>
        ))}
      </div>
    </section>
  );
}
