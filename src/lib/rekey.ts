import { Week } from '../types';
import { addDays, dayIndexOf, parseIso, weekKeyOf } from './dates';
import { emptyWeek } from './seed';

/**
 * Re-bucket stored days into weeks that start on a different weekday (Mon <-> Sun).
 * Call after setCalendarPrefs(newStart, …). Day data moves to the day's true date; week-level
 * data (routines, cover, board tasks, doodles, stamps, stickies) follows the old week's first day.
 */
export function rekeyWeeks(old: Record<string, Week>): Record<string, Week> {
  const out: Record<string, Week> = {};
  const claimed = new Set<string>();
  const get = (k: string) => (out[k] ??= emptyWeek(k));
  Object.values(old).sort((a, b) => (a.key < b.key ? -1 : 1)).forEach((w) => {
    const anchor = parseIso(w.key);
    const nk = weekKeyOf(addDays(anchor, 3)); // the new week that holds most of this week's days (round-trips cleanly)
    const nw = get(nk);
    if (!claimed.has(nk)) { claimed.add(nk); nw.routines = w.routines; nw.cover = w.cover; nw.upcoming = w.upcoming; }
    nw.bounties.push(...w.bounties); nw.doodle.push(...w.doodle); nw.stamps.push(...w.stamps); nw.stickies.push(...w.stickies);
    w.days.forEach((day, i) => { const dt = addDays(anchor, i); get(weekKeyOf(dt)).days[dayIndexOf(dt)] = day; });
  });
  const cur = weekKeyOf(new Date());
  if (!out[cur]) out[cur] = emptyWeek(cur);
  // Weeks made only from spilled-over days: drop them if nothing is in them, otherwise let them inherit the nearest week's routine rows.
  const claimedKeys = [...claimed];
  Object.keys(out).forEach((k) => {
    if (k === cur) return;
    // an empty week (no tasks, notes, drawings, ticked circles) is recreated on demand when you visit it
    if (isBlank(out[k]) && !out[k].routines.some((r) => r.exercises.some((e) => e.dots.some(Boolean)))) { delete out[k]; return; }
    if (claimed.has(k)) return;
    const near = claimedKeys.sort((a, b) => Math.abs(+parseIso(a) - +parseIso(k)) - Math.abs(+parseIso(b) - +parseIso(k)))[0];
    if (near) out[k].routines = out[near].routines.map((r) => ({ ...r, id: r.id + 1, exercises: r.exercises.map((e) => ({ ...e, dots: e.dots.map(() => false) })) }));
  });
  return out;
}

const isBlank = (w: Week) =>
  !w.bounties.length && !w.doodle.length && !w.stamps.length && !w.stickies.length && !w.cover.title && !w.cover.ink.length &&
  w.days.every((d) => !d.h && !d.hNotes && !d.hInk.length && !d.normalTasks.length && !d.onTheSpot.length && !d.doneLog.length && !d.reflect && !d.mood && !d.energyInk.length);
