import { Loc, Task, Week } from '../types';

export const listOf = (w: Week, loc: Loc): Task[] =>
  loc.k === 'board' ? w.bounties : loc.k === 'day' ? w.days[loc.i].normalTasks : [];

export function getTask(w: Week, loc: Loc, id: number): Task | undefined {
  if (loc.k === 'h') { const h = w.days[loc.i].h; return h && h.id === id ? h : undefined; }
  return listOf(w, loc).find((t) => t.id === id);
}
