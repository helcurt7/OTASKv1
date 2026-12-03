import { Persisted } from '../types';
import { addDays, iso, parseIso, CN } from './dates';
import { fmtMinutes, isDone } from './parse';

export type DayRow = {
  date: string; weekday: string; h: string; hDone: boolean;
  tasksDone: number; tasksTotal: number; ringsFilled: number; ringsTotal: number; minutes: number;
  kills: number; mood: string; reflect: string; gymDone: number; gymTotal: number;
};
export type Agg = {
  days: number; activeDays: number; h: number; tasksDone: number; tasksTotal: number;
  rings: number; minutes: number; gymDone: number; gymTotal: number; kills: number;
};

/** Every day of every stored week, flattened. Board tasks (unscheduled) are not counted as day work. */
export function allRows(data: Persisted): DayRow[] {
  const rows: DayRow[] = [];
  Object.values(data.weeks).forEach((w) => {
    const ex = w.routines.flatMap((x) => x.exercises);
    const gymDone = ex.reduce((n, e) => n + e.dots.filter(Boolean).length, 0);
    const gymTotal = ex.reduce((n, e) => n + e.dots.length, 0);
    w.days.forEach((d, i) => {
      const tasks = [...d.normalTasks, ...(d.h ? [d.h] : [])];
      rows.push({
        date: iso(addDays(parseIso(w.key), i)), weekday: CN[i], h: d.h?.text ?? '', hDone: !!d.h && isDone(d.h),
        tasksDone: tasks.filter(isDone).length, tasksTotal: tasks.length,
        ringsFilled: tasks.reduce((n, t) => n + t.rings.filter(Boolean).length, 0), ringsTotal: tasks.reduce((n, t) => n + t.rings.length, 0),
        minutes: tasks.filter(isDone).reduce((n, t) => n + (t.minutes ?? 0), 0),
        kills: d.doneLog.length, mood: d.mood, reflect: d.reflect,
        gymDone: i === 0 ? gymDone : 0, gymTotal: i === 0 ? gymTotal : 0, // counted once per week
      });
    });
  });
  return rows.sort((a, b) => (a.date < b.date ? -1 : 1));
}

export const inPeriod = (rows: DayRow[], prefix: string) => rows.filter((r) => r.date.startsWith(prefix));

export function aggregate(rows: DayRow[]): Agg {
  const a: Agg = { days: rows.length, activeDays: 0, h: 0, tasksDone: 0, tasksTotal: 0, rings: 0, minutes: 0, gymDone: 0, gymTotal: 0, kills: 0 };
  rows.forEach((r) => {
    if (r.kills || r.tasksDone) a.activeDays++;
    if (r.hDone) a.h++;
    a.tasksDone += r.tasksDone; a.tasksTotal += r.tasksTotal; a.rings += r.ringsFilled; a.minutes += r.minutes;
    a.gymDone += r.gymDone; a.gymTotal += r.gymTotal; a.kills += r.kills;
  });
  return a;
}

const q = (s: string | number | boolean) => `"${String(s).replace(/"/g, '""')}"`;
export function toCsv(rows: DayRow[]): string {
  const head = ['date', 'weekday', 'heavy_task', 'heavy_done', 'tasks_done', 'tasks_total', 'rings_filled', 'rings_total', 'minutes_done', 'kills_logged', 'mood', 'reflection'];
  return [head.join(','), ...rows.map((r) => [r.date, r.weekday, r.h, r.hDone, r.tasksDone, r.tasksTotal, r.ringsFilled, r.ringsTotal, r.minutes, r.kills, r.mood, r.reflect].map(q).join(','))].join('\n');
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
export function toHtml(title: string, a: Agg, rows: DayRow[]): string {
  const cell = (v: string, l: string) => `<div class="s"><b>${v}</b><span>${l}</span></div>`;
  return `<html><head><meta charset="utf-8"/><style>
body{font-family:Helvetica,Arial,sans-serif;color:#111;padding:24px} h1{margin:0 0 4px} .g{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0}
.s{border:1.5px solid #111;border-radius:6px;padding:8px 12px;min-width:110px;text-align:center} .s b{display:block;font-size:20px} .s span{font-size:11px;color:#555}
table{border-collapse:collapse;width:100%;font-size:12px} td,th{border-bottom:1px solid #ddd;padding:5px;text-align:left}</style></head><body>
<h1>${esc(title)}</h1><div>otask — what you did</div>
<div class="g">${cell(String(a.h), '[H] banked')}${cell(`${a.tasksDone}/${a.tasksTotal}`, 'tasks finished')}${cell(String(a.rings), 'rings filled')}
${cell(a.minutes ? fmtMinutes(a.minutes) : '—', 'focused time')}${cell(`${a.gymDone}/${a.gymTotal}`, 'routine circles')}${cell(String(a.activeDays), 'active days')}</div>
<table><tr><th>Date</th><th>[H]</th><th>Tasks</th><th>Time</th><th>Mood</th><th>What went well</th></tr>
${rows.filter((r) => r.kills || r.tasksTotal || r.h || r.reflect).map((r) => `<tr><td>${r.date} ${r.weekday}</td><td>${r.hDone ? '✓ ' : ''}${esc(r.h)}</td><td>${r.tasksDone}/${r.tasksTotal}</td><td>${r.minutes ? fmtMinutes(r.minutes) : ''}</td><td>${r.mood}</td><td>${esc(r.reflect)}</td></tr>`).join('')}
</table></body></html>`;
}
