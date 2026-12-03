const CN_BY_DAY = ['日', '一', '二', '三', '四', '五', '六']; // index = Date.getDay()
let START: 0 | 1 = 1; // week starts on Monday (1) or Sunday (0)
let DAYS: 5 | 7 = 7; // show Mon–Fri only, or all 7
/** Weekday label of the i-th day of the week. Rotated in place when the week start changes. */
export const CN: string[] = [1, 2, 3, 4, 5, 6, 0].map((n) => CN_BY_DAY[n]);
export function setCalendarPrefs(start: 0 | 1, days: 5 | 7) {
  START = start; DAYS = days;
  CN.splice(0, 7, ...Array.from({ length: 7 }, (_, i) => CN_BY_DAY[(start + i) % 7]));
}
export const weekStartPref = () => START;
/** Index within the week (0..6) of a date. */
export const dayIndexOf = (d: Date) => (d.getDay() - START + 7) % 7;
/** Which of the 7 stored days are shown (5-day view hides Sat/Sun; their data is kept). */
export const visibleDays = (weekKey: string): number[] =>
  dayDates(weekKey).map((d, i) => [d, i] as const).filter(([d]) => DAYS === 7 || (d.getDay() >= 1 && d.getDay() <= 5)).map(([, i]) => i);

export const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const parseIso = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const addDays = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

/** First day of the week containing d (Monday or Sunday, per preference). */
export const mondayOf = (d: Date) => {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return addDays(x, -((x.getDay() - START + 7) % 7));
};

export const weekKeyOf = (d: Date) => iso(mondayOf(d));
export const shiftWeek = (key: string, dir: number) => iso(addDays(parseIso(key), dir * 7));

export const dayDates = (weekKey: string) => {
  const m = parseIso(weekKey);
  return Array.from({ length: 7 }, (_, i) => addDays(m, i));
};

export const weekLabel = (weekKey: string) => {
  const ds = dayDates(weekKey);
  return `${ds[0].getDate()} – ${ds[6].getDate()}`;
};

export type DayStatus = 'past' | 'today' | 'future';

/** Past days are readable, today is live, future days lock the 当天 row (zero pre-planning). */
export const dayStatus = (weekKey: string, idx: number): DayStatus => {
  const d = iso(dayDates(weekKey)[idx]);
  const t = iso(new Date());
  return d < t ? 'past' : d === t ? 'today' : 'future';
};

export const weekRelation = (weekKey: string): 'past' | 'current' | 'future' => {
  const cur = weekKeyOf(new Date());
  return weekKey < cur ? 'past' : weekKey === cur ? 'current' : 'future';
};

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** Neutral countdown for an event date — never 'overdue'. */
export function eventWhen(isoDate: string) {
  if (!isoDate) return '';
  const d = parseIso(isoDate), t = new Date(), t0 = new Date(t.getFullYear(), t.getMonth(), t.getDate());
  const n = Math.round((d.getTime() - t0.getTime()) / 86400000);
  const lab = `${MON[d.getMonth()]} ${d.getDate()}`;
  return n === 0 ? `${lab} · today` : n === 1 ? `${lab} · tomorrow` : n > 1 ? `${lab} · in ${n}d` : lab;
}
export const todayIdx = () => dayIndexOf(new Date());
export const nowTime = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
export const fmtClock = (sec: number) =>
  `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
