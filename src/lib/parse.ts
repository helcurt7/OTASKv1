import { Task } from '../types';

const WITH_UNIT = /^(\d+(?:\.\d+)?)(h|hr|hrs|hour|hours|m|min|mins|minute|minutes)$/i;
const UNIT_ONLY = /^(h|hr|hrs|hour|hours|m|min|mins|minute|minutes)$/i;
const NUM = /^\d+(?:\.\d+)?$/;
const toMin = (n: number, unit: string) => (/^h/i.test(unit) ? n * 60 : n);

export const isDone = (t: Task) => t.rings.length > 0 && t.rings.every(Boolean);

export const fmtMinutes = (m: number) => {
  const h = Math.floor(m / 60), r = Math.round(m % 60);
  return h ? (r ? `${h}h${r}m` : `${h}h`) : `${r}m`;
};

/**
 * One line = one task. Trailing tokens are read right-to-left:
 *   "homework 2"            -> 2 rings
 *   "homework 2 45"         -> 2 rings, 45 min
 *   "homework 3h 45minute"  -> 1 ring, 3h45m
 *   "homework 3 hours"      -> 1 ring, 180 min
 */
export function parseTask(line: string): { text: string; rings: number; minutes?: number } | null {
  const tokens = line.trim().split(/\s+/).filter(Boolean);
  if (!tokens.length) return null;
  let minutes = 0;
  const bare: number[] = [];
  while (tokens.length > 1) {
    const t = tokens[tokens.length - 1];
    const m = t.match(WITH_UNIT);
    if (m) { minutes += toMin(parseFloat(m[1]), m[2]); tokens.pop(); continue; }
    if (UNIT_ONLY.test(t) && tokens.length > 2 && NUM.test(tokens[tokens.length - 2])) {
      minutes += toMin(parseFloat(tokens[tokens.length - 2]), t); tokens.pop(); tokens.pop(); continue;
    }
    if (/^\d+$/.test(t)) { bare.unshift(parseInt(t, 10)); tokens.pop(); continue; }
    break;
  }
  while (bare.length > 2) tokens.push(String(bare.shift())); // extra numbers belong to the name
  let rings = 1;
  if (bare.length >= 1) rings = bare[0];
  if (bare.length === 2) minutes += bare[1];
  rings = Math.min(12, Math.max(1, rings));
  return { text: tokens.join(' '), rings, minutes: minutes > 0 ? Math.round(minutes) : undefined };
}

/** "ctf finals 12-25" / "hackathon 2027-03-08" -> title + ISO date (month-day = next occurrence). */
export function parseEvent(raw: string, now = new Date()): { title: string; date: string } | null {
  const tokens = raw.trim().split(/\s+/).filter(Boolean);
  if (!tokens.length) return null;
  const pad = (n: number) => String(n).padStart(2, '0');
  const last = tokens[tokens.length - 1];
  let date = '';
  const full = last.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/), md = last.match(/^(\d{1,2})[-/](\d{1,2})$/);
  if (full) { date = `${full[1]}-${pad(+full[2])}-${pad(+full[3])}`; tokens.pop(); }
  else if (md && +md[1] >= 1 && +md[1] <= 12 && +md[2] >= 1 && +md[2] <= 31) {
    const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    let y = now.getFullYear(); let d = `${y}-${pad(+md[1])}-${pad(+md[2])}`;
    if (d < today) d = `${++y}-${pad(+md[1])}-${pad(+md[2])}`;
    date = d; tokens.pop();
  }
  const title = tokens.join(' ') || raw.trim();
  return { title, date };
}

export const parseLines = (text: string) =>
  text.split(/\r?\n/).map(parseTask).filter((x): x is NonNullable<ReturnType<typeof parseTask>> => !!x);

/** Inverse of parseTask, used to prefill the edit box. */
export function formatTask(t: Task) {
  if (t.rings.length === 1 && !t.minutes) return t.text;
  const m = t.minutes ? ' ' + (t.minutes >= 60 ? `${Math.floor(t.minutes / 60)}h ` : '') + (t.minutes % 60 ? `${t.minutes % 60}m` : '') : '';
  return `${t.text} ${t.rings.length}${m}`.trim();
}
