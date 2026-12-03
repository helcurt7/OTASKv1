import { Day, GymExercise, Routine, Week, NorthNode, Task } from '../types';
import { dayStatus } from './dates';

let _id = Date.now();
export const uid = () => ++_id;

export const mk = (text: string, rings = 1, filled = 0, minutes?: number): Task => ({
  id: uid(), text, rings: Array.from({ length: rings }, (_, i) => i < filled), minutes,
});

const emptyDay = (): Day => ({ h: null, hNotes: '', hInk: [], normalTasks: [], onTheSpot: [], doneLog: [], reflect: '', mood: '', energyInk: [] });

const gx = (label: string, icon: GymExercise['icon'], times: number, sets: number, reps: number): GymExercise => ({
  id: uid(), label, icon, dots: Array.from({ length: times }, () => false), sets, reps, ink: [],
});
const defaultRoutines = (): Routine[] => [{
  id: uid(), title: 'gym',
  exercises: [gx('Warm Up', 'stretch', 2, 2, 10), gx('Overhead Press', 'press', 2, 5, 5), gx('Pushups', 'lunge', 3, 3, 15)],
}];

export const HEADER_DEFAULT = 'Sleep 11:00–7:30 | 15m NSDR | 1 [H] Floor Only';

/** New weeks inherit last week's activities (names + drawings) with fresh, empty sets. */
export const emptyWeek = (key: string, from?: Routine[]): Week => ({
  key,
  headerNotes: HEADER_DEFAULT,
  headerInk: [],
  bounties: [],
  days: Array.from({ length: 7 }, emptyDay),
  routines: from
    ? from.map((r) => ({ id: uid(), title: r.title, exercises: r.exercises.map((e) => ({ ...e, id: uid(), dots: e.dots.map(() => false) })) }))
    : defaultRoutines(),
  upcoming: [{ id: uid(), text: 'Next Sprint Milestone', done: false }],
  doodle: [], stamps: [], stickies: [], cover: { title: '', ink: [] },
});

/** Fills fields added after v2 so older saved data keeps working. */
export function normalizeWeek(w: Week): Week {
  w.doodle ??= []; w.stamps ??= []; w.stickies ??= []; w.cover ??= { title: '', ink: [] };
  w.days.forEach((d) => { d.reflect ??= ''; d.mood ??= ''; d.energyInk ??= []; });
  const legacy = (w as any).gym; // pre-routines data: one fixed 'gym' block
  if (!w.routines) w.routines = [{ id: uid(), title: 'gym', exercises: legacy?.exercises ?? [] }];
  delete (w as any).gym;
  w.routines.forEach((r) => r.exercises.forEach((e) => { e.sets ??= 3; e.reps ??= 15; e.ink ??= []; }));
  return w;
}

/** Generic CS + strength-training demo data. */
export const demoWeek = (key: string): Week => {
  const w = emptyWeek(key);
  const past = (i: number) => dayStatus(key, i) === 'past';
  const today = (i: number) => dayStatus(key, i) === 'today';
  const kill = (i: number, time: string, text: string) => w.days[i].doneLog.push({ id: uid(), time, text });

  const h: [number, string, string][] = [
    [0, 'Cache Invalidation', 'Write-through vs write-back, lease expiry and stampede mitigation.'],
    [1, 'Graph Shortest Path Proofs', 'Dijkstra priority-queue invariant vs Bellman-Ford negative edges.'],
    [2, 'Distributed Lock Lease', 'Fencing tokens, clock skew, and why TTL alone is unsafe.'],
    [3, 'B-Tree Page Split', ''],
  ];
  h.forEach(([i, task, notes]) => {
    const d = w.days[i];
    d.h = mk(task, 1, past(i) ? 1 : 0, 45);
    d.hNotes = past(i) || today(i) ? notes : '';
    if (past(i)) kill(i, '09:40', `[H] ${task}`);
  });

  w.days[0].normalTasks.push(mk('Read-replica lag notes', 1, past(0) ? 1 : 0));
  w.days[1].normalTasks.push(mk('Complexity table summary', 1, past(1) ? 1 : 0));
  w.days[2].normalTasks.push(mk('Gym 5x5 Session', 1, past(2) ? 1 : 0), mk('Review heap invariants', 2, past(2) ? 2 : 1, 30));
  w.days[3].normalTasks.push(mk('Tokenizer lab', 1, past(3) ? 1 : 0));
  w.days[4].normalTasks.push(mk('Raft log replication lab', 2, 0, 90), mk('Gym 5x5 Session'));

  [0, 1, 2, 3].forEach((i) => {
    if (dayStatus(key, i) !== 'future') w.days[i].onTheSpot.push({ id: uid(), text: '15m NSDR cooldown', done: past(i) });
    if (past(i)) kill(i, '14:15', '15m NSDR cooldown');
  });

  w.bounties = [mk('Raft Leader Election', 2, 0, 45), mk('SQL query planner notes', 3), mk('Zero-Copy Ring Buffer', 1, 0, 60)];
  w.routines[0].exercises[0].dots = [true, false];
  w.upcoming = [{ id: uid(), text: 'Hackathon Milestone', done: false }];
  return w;
};

export const defaultNorthStar = (): NorthNode[] => [
  { id: 1, label: 'Core', status: 'done' },
  { id: 2, label: 'Systems', status: 'active' },
  { id: 3, label: 'Scale', status: 'queued' },
  { id: 4, label: 'Master', status: 'queued' },
];
