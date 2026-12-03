import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { produce } from 'immer';
import Storage from './lib/kv';
import { BlockSize, BlockType, Column, CyberTab, Day, EventItem, Template, GymExercise, InkTool, Loc, Mode, Note, Persisted, Settings, Stroke, Task, Ui, Week } from './types';
import { demoWeek, defaultNorthStar, emptyWeek, normalizeWeek, uid, HEADER_DEFAULT } from './lib/seed';
import * as Clipboard from 'expo-clipboard';
import { dayStatus, nowTime, todayIdx, weekKeyOf, weekRelation, shiftWeek, setCalendarPrefs } from './lib/dates';
import { BUILTIN_TEMPLATES, LABEL_DEF, cloneLayout, defaultLayout, exportTemplate, newCustom, normalizeLayout, parseTemplate } from './lib/layout';
import { rekeyWeeks } from './lib/rekey';
import { isDone, parseEvent, parseLines, parseTask } from './lib/parse';
import { getTask, listOf } from './lib/tasks';

const STORE_KEY = 'otask.v2';
const fixSettings = (s?: Partial<Settings>): Settings => ({
  preplanNotice: s?.preplanNotice ?? true, paper: s?.paper ?? 'lined', cream: s?.cream ?? false,
  weeklyBackup: s?.weeklyBackup ?? true, lastBackup: s?.lastBackup ?? 0,
  timerPresets: s?.timerPresets ?? [5, 10, 12, 15, 20, 25, 30, 35, 40, 45],
  weekDays: s?.weekDays === 5 ? 5 : 7, weekStart: s?.weekStart === 0 ? 0 : 1,
  ink: s?.ink ?? '#111111', font: s?.font ?? 'hand', cyberTheme: s?.cyberTheme ?? 'cyan', welcomed: s?.welcomed ?? true,
});
export type Notice = { text: string; action?: { label: string; run: () => void }; offKey?: 'preplanNotice' | 'weeklyBackup'; ms?: number };
export const MAX_GYM = 3; // activities per routine row
export const MAX_ROUTINES = 2; // routine rows per week

function load(): Persisted {
  let raw: string | null = null;
  try { raw = Storage.getItemSync(STORE_KEY); } catch {}
  if (raw) {
    try {
      const p = JSON.parse(raw) as Persisted;
      p.settings = fixSettings(p.settings);
      setCalendarPrefs(p.settings.weekStart, p.settings.weekDays); // before any week key is computed
      const cur = weekKeyOf(new Date());
      if (!p.weeks[cur]) p.weeks[cur] = emptyWeek(cur);
      Object.values(p.weeks).forEach(normalizeWeek);
      p.notes ??= [];
      p.northInk ??= [];
      // The header is permanent (same on every week). Carry over this week's old header once.
      p.header ??= { text: p.weeks[cur].headerNotes || HEADER_DEFAULT, ink: p.weeks[cur].headerInk ?? [] };
      // Upcoming is permanent now: lift this week's old items into the global list once.
      p.events ??= (p.weeks[cur].upcoming ?? []).filter((u) => !u.done).map((u) => ({ id: u.id, title: u.text, date: '', done: false }));
      p.scratch ??= '';
      p.layout = normalizeLayout(p.layout); p.labels ??= {}; p.templates ??= [];
      return p;
    } catch {
      // Unreadable save: keep the raw text aside so nothing is silently destroyed, then start fresh.
      try { Storage.setItemSync(`${STORE_KEY}.corrupt-${Date.now()}`, raw); } catch {}
    }
  }
  setCalendarPrefs(1, 7);
  const cur = weekKeyOf(new Date());
  return {
    weeks: { [cur]: demoWeek(cur) }, northStar: defaultNorthStar(), mode: 'paper', settings: { ...fixSettings(), welcomed: false }, notes: [],
    header: { text: HEADER_DEFAULT, ink: [] }, northInk: [], events: [{ id: uid(), title: 'Hackathon', date: '', done: false }], scratch: '',
    layout: defaultLayout(), labels: {}, templates: [],
  };
}

type Mut = (fn: (d: Persisted, wk: Week, day: Day) => void) => void;

function makeActions(mutate: Mut, getDayIdx: () => number, getWeekKey: () => string, onPreplan: () => void) {
  /** Soft nudge only — planning onto a future day is never blocked. */
  const nudge = (i: number) => { if (dayStatus(getWeekKey(), i) === 'future') onPreplan(); };
  const log = (day: Day, text: string) => day.doneLog.push({ id: uid(), time: nowTime(), text });
  const dayFor = (w: Week, loc: Loc) => (loc.k === 'board' ? w.days[getDayIdx()] : w.days[loc.i]);
  const newTask = (p: NonNullable<ReturnType<typeof parseTask>>) => ({
    id: uid(), text: p.text, rings: Array.from({ length: p.rings }, () => false), minutes: p.minutes,
  });

  const take = (w: Week, loc: Loc, id: number) => {
    if (loc.k === 'h') { const d = w.days[loc.i]; if (d.h && d.h.id === id) { const t = d.h; d.h = null; return t; } return undefined; }
    const l = listOf(w, loc); const i = l.findIndex((t) => t.id === id);
    return i < 0 ? undefined : l.splice(i, 1)[0];
  };
  const put = (w: Week, loc: Loc, t: Task) => {
    if (loc.k === 'board') w.bounties.push(t);
    else if (loc.k === 'day') w.days[loc.i].normalTasks.push(t);
    else { const d = w.days[loc.i]; if (d.h) d.normalTasks.push(d.h); d.h = t; } // 1/1 cap: old [H] goes back to the day list
  };

  return {
    setHeaderNotes: (v: string) => mutate((_, w) => { w.headerNotes = v; }),
    setHeaderInk: (s: Stroke[]) => mutate((_, w) => { w.headerInk = s; }),
    setDayInk: (s: Stroke[]) => mutate((_, __, d) => { d.hInk = s; }),

    /** One line = one task (rings / minutes parsed from the tail). target: weekly board or a day index. */
    addTasks: (target: 'board' | number, raw: string) => { if (target !== 'board') nudge(target); mutate((_, w) => {
      parseLines(raw).forEach((p) => put(w, target === 'board' ? { k: 'board' } : { k: 'day', i: target }, newTask(p)));
    }); },
    toggleRing: (loc: Loc, id: number, ri: number) => mutate((_, w) => {
      const t = getTask(w, loc, id); if (!t) return;
      const was = isDone(t); t.rings[ri] = !t.rings[ri];
      if (!was && isDone(t)) log(dayFor(w, loc), `${loc.k === 'h' ? '[H] ' : ''}${t.text}`);
    }),
    addRing: (loc: Loc, id: number) => mutate((_, w) => { const t = getTask(w, loc, id); if (t && t.rings.length < 12) t.rings.push(false); }),
    removeRing: (loc: Loc, id: number) => mutate((_, w) => { const t = getTask(w, loc, id); if (t && t.rings.length > 1) t.rings.pop(); }),
    /** Re-parse an edited line (keeps already-filled rings). */
    setTaskRaw: (loc: Loc, id: number, raw: string) => mutate((_, w) => {
      const t = getTask(w, loc, id); const p = parseTask(raw); if (!t || !p) return;
      t.text = p.text; t.minutes = p.minutes;
      t.rings = Array.from({ length: p.rings }, (_, i) => t.rings[i] ?? false);
    }),
    setTaskInk: (loc: Loc, id: number, ink: Stroke[]) => mutate((_, w) => { const t = getTask(w, loc, id); if (t) t.ink = ink; }),
    moveTask: (from: Loc, id: number, to: Loc) => { if (to.k !== 'board') nudge(to.i); mutate((_, w) => { const t = take(w, from, id); if (t) put(w, to, t); }); },
    /** Press a task -> make it the day's single [H]. Board tasks go to the selected day. */
    makeH: (loc: Loc, id: number) => { nudge(loc.k === 'board' ? getDayIdx() : loc.i); mutate((_, w) => {
      const i = loc.k === 'board' ? getDayIdx() : loc.i;
      const t = take(w, loc, id); if (t) put(w, { k: 'h', i }, t);
    }); },
    deleteTask: (loc: Loc, id: number) => mutate((_, w) => { take(w, loc, id); }),

    setHText: (v: string) => { if (v.trim()) nudge(getDayIdx()); mutate((_, __, d) => {
      if (d.h) { if (v.trim()) d.h.text = v; else d.h = null; }
      else if (v.trim()) d.h = { id: uid(), text: v, rings: [false] };
    }); },
    setHNotes: (v: string) => mutate((_, __, d) => { d.hNotes = v; }),
    toggleHDone: () => mutate((_, __, d) => {
      if (!d.h) return;
      const was = isDone(d.h); d.h.rings = d.h.rings.map(() => !was);
      if (!was) log(d, `[H] ${d.h.text}`);
    }),

    toggleGymDot: (b: number, e: number, i: number) => mutate((_, w) => { const d = w.routines[b]?.exercises[e]?.dots; if (d) d[i] = !d[i]; }),
    renameRoutine: (b: number, title: string) => mutate((_, w) => { if (w.routines[b]) w.routines[b].title = title; }),
    addRoutine: () => mutate((_, w) => { if (w.routines.length < MAX_ROUTINES) w.routines.push({ id: uid(), title: 'routine', exercises: [] }); }),
    removeRoutine: (b: number) => mutate((_, w) => { if (w.routines.length > 1) w.routines.splice(b, 1); }),
    addGym: (b: number, label: string, times: number, sets: number, reps: number, ink: Stroke[]) => mutate((_, w) => {
      const r = w.routines[b]; if (!r || r.exercises.length >= MAX_GYM) return;
      r.exercises.push({ id: uid(), label: label || 'Activity', icon: 'stretch', dots: Array.from({ length: times }, () => false), sets, reps, ink });
    }),
    updateGym: (b: number, id: number, label: string, times: number, sets: number, reps: number, ink: Stroke[]) => mutate((_, w) => {
      const e = w.routines[b]?.exercises.find((x) => x.id === id); if (!e) return;
      e.label = label || e.label; e.ink = ink; e.sets = sets; e.reps = reps;
      e.dots = Array.from({ length: times }, (_, i) => e.dots[i] ?? false);
    }),
    removeGym: (b: number, id: number) => mutate((_, w) => { const r = w.routines[b]; if (r) r.exercises = r.exercises.filter((x: GymExercise) => x.id !== id); }),

    // paper markup: page doodles, stamps, sticky notes, cover
    setDoodle: (s: Stroke[]) => mutate((_, w) => { w.doodle = s; }),
    clearInk: () => mutate((_, w, d) => { w.doodle = []; d.hInk = []; }),
    addStamp: (x: number, y: number, ch: string) => mutate((_, w) => { w.stamps.push({ id: uid(), x, y, ch }); }),
    removeStamp: (id: number) => mutate((_, w) => { w.stamps = w.stamps.filter((s) => s.id !== id); }),
    addSticky: (x: number, y: number) => mutate((_, w) => { w.stickies.push({ id: uid(), x, y, text: '' }); }),
    setStickyText: (id: number, text: string) => mutate((_, w) => { const s = w.stickies.find((x) => x.id === id); if (s) s.text = text; }),
    removeSticky: (id: number) => mutate((_, w) => { w.stickies = w.stickies.filter((s) => s.id !== id); }),
    moveSticky: (id: number, x: number, y: number) => mutate((_, w) => { const s = w.stickies.find((k) => k.id === id); if (s) { s.x = x; s.y = y; } }),
    setCover: (title: string, ink: Stroke[]) => mutate((_, w) => { w.cover = { title, ink }; }),

    // evening reflection + energy doodle (no scores)
    setReflect: (v: string) => mutate((_, __, d) => { d.reflect = v; }),
    setMood: (m: string) => mutate((_, __, d) => { d.mood = d.mood === m ? '' : m; }),
    setEnergyInk: (s: Stroke[]) => mutate((_, __, d) => { d.energyInk = s; }),

    setReminder: (loc: Loc, id: number, at?: number, nid?: string) => mutate((_, w) => {
      const t = getTask(w, loc, id); if (!t) return; t.remindAt = at; t.remindId = nid;
    }),

    toggleUpcoming: (id: number) => mutate((_, w) => { const u = w.upcoming.find((x) => x.id === id); if (u) u.done = !u.done; }),

    /** Locked on future days — the guard lives in the action so no UI path can bypass it. */
    addSpot: (text: string) => mutate((_, w, d) => { if (dayStatus(w.key, getDayIdx()) !== 'future') d.onTheSpot.push({ id: uid(), text, done: false }); }),
    toggleSpot: (id: number) => mutate((_, w, d) => {
      if (dayStatus(w.key, getDayIdx()) === 'future') return;
      const s = d.onTheSpot.find((x) => x.id === id); if (!s) return;
      s.done = !s.done; if (s.done) log(d, s.text);
    }),
    addKill: (text: string) => mutate((_, __, d) => { log(d, text); }),
    renameNorthStar: (id: number, label: string) => mutate((p) => { const n = p.northStar.find((x) => x.id === id); if (n) n.label = label; }),
    addNorthStar: (label: string) => mutate((p) => { p.northStar.push({ id: uid(), label, status: 'queued' }); }),
    removeNorthStar: (id: number) => mutate((p) => { p.northStar = p.northStar.filter((x) => x.id !== id); }),
    moveNorthStar: (id: number, dir: -1 | 1) => mutate((p) => {
      const i = p.northStar.findIndex((x) => x.id === id), j = i + dir;
      if (i < 0 || j < 0 || j >= p.northStar.length) return;
      [p.northStar[i], p.northStar[j]] = [p.northStar[j], p.northStar[i]];
    }),
    setNorthInk: (s: Stroke[]) => mutate((p) => { p.northInk = s; }),
    cycleNorthStar: (id: number) => mutate((p) => {
      const order = ['queued', 'active', 'done'] as const;
      const n = p.northStar.find((x) => x.id === id); if (n) n.status = order[(order.indexOf(n.status) + 1) % 3];
    }),
  };
}
export type Actions = ReturnType<typeof makeActions>;

type Ctx = {
  data: Persisted; week: Week; day: Day; weekKey: string; dayIdx: number;
  cyberTab: CyberTab; inkTool: InkTool; ui: Ui; notice: Notice | null; flash: (n: Notice) => void; settings: Settings;
  events: EventItem[]; addEvent: (raw: string) => void; toggleEvent: (id: number) => void; deleteEvent: (id: number) => void;
  scratch: string; setScratch: (v: string) => void;
  logToday: (text: string) => void;
  /** page layout / templates / names / look */
  editLayout: boolean; setEditLayout: (b: boolean) => void;
  label: (key: string) => string; setLabel: (key: string, v: string | null) => void; resetLabels: () => void;
  layoutMove: (c: Column, id: string, dir: -1 | 1) => void; layoutSize: (c: Column, id: string, s: BlockSize) => void;
  layoutHide: (c: Column, id: string) => void; layoutRemove: (c: Column, id: string) => void; layoutAdd: (c: Column, t: BlockType) => void;
  setBlockData: (id: string, data: any) => void; setBlockTitle: (id: string, title: string) => void; resetLayout: () => void;
  applyTemplate: (t: Template) => void; saveTemplate: (name: string) => void; deleteTemplate: (id: string) => void;
  templateText: (t?: Template) => string; importTemplate: (text: string) => string | null;
  setWeekStart: (n: 0 | 1) => void; setWeekDays: (n: 5 | 7) => void; startFresh: () => void;
  getBackup: () => string; importText: (text: string) => boolean;
  setSetting: <K extends keyof Settings>(k: K, v: Settings[K]) => void; dismissNotice: () => void;
  pen: { color: string; hl: boolean }; setPen: (p: { color: string; hl: boolean }) => void; stamp: string; setStamp: (s: string) => void;
  newNote: () => number; saveNote: (id: number, patch: Partial<Pick<Note, 'title' | 'body' | 'ink'>>) => void; deleteNote: (id: number) => void;
  header: { text: string; ink: Stroke[] }; setHeader: (p: Partial<{ text: string; ink: Stroke[] }>) => void;
  headerMode: 'off' | 'draw' | 'eraser'; setHeaderMode: (m: 'off' | 'draw' | 'eraser') => void;
  goTo: (weekKey: string, dayIdx: number) => void; exportData: () => Promise<void>; importData: () => Promise<boolean>;
  setCyberTab: (t: CyberTab) => void; setInkTool: (t: InkTool) => void; setMode: (m: Mode) => void;
  setUi: (p: Partial<Ui>) => void; closeUi: () => void;
  selectDay: (i: number) => void; flipWeek: (dir: number) => void; dir: number; flipCount: number; act: Actions;
};

const C = createContext<Ctx>(null as unknown as Ctx);
export const useApp = () => useContext(C);
const NO_UI: Ui = { customize: false, addBlock: null, sheet: null, hand: null, gym: null, notes: null, settings: false, cover: false, review: false, search: false, report: false, timers: false, calendar: false, notepad: null, northstar: false };

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<Persisted>(load);
  const [weekKey, setWeekKey] = useState(() => weekKeyOf(new Date()));
  const [dayIdx, setDayIdx] = useState(todayIdx);
  const [cyberTab, setCyberTab] = useState<CyberTab>('bounties');
  const [inkTool, setInkTool] = useState<InkTool>('type');
  const [ui, setUiState] = useState<Ui>(NO_UI);
  const [notice, setNotice] = useState<Notice | null>(null);
  const saveWarned = useRef(false);
  const noticeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [pen, setPen] = useState({ color: '#111111', hl: false });
  const [stamp, setStamp] = useState('⭐');
  const [editLayout, setEditLayout] = useState(false);
  const [headerMode, setHeaderMode] = useState<'off' | 'draw' | 'eraser'>('off');
  const [dir, setDir] = useState(1);
  const [flipCount, setFlipCount] = useState(0);

  const ref = useRef({ weekKey, dayIdx });
  ref.current = { weekKey, dayIdx };
  const settingsRef = useRef(data.settings);
  settingsRef.current = data.settings;

  // Debounced offline-first persistence (on-device SQLite key-value store).
  useEffect(() => {
    const t = setTimeout(() => {
      try { Storage.setItemSync(STORE_KEY, JSON.stringify(data)); }
      catch {
        if (!saveWarned.current) { saveWarned.current = true; flash({ text: 'Could not save — storage may be full. Save a backup file now (⚙ Settings).', ms: 12000 }); }
      }
    }, 400);
    return () => clearTimeout(t);
  }, [data]);

  const mutate = useCallback<Mut>((fn) => {
    setData((prev) => produce(prev, (d) => {
      const { weekKey: k, dayIdx: i } = ref.current;
      if (!d.weeks[k]) d.weeks[k] = emptyWeek(k);
      fn(d, d.weeks[k], d.weeks[k].days[i]);
    }));
  }, []);

  const act = useMemo(() => makeActions(mutate, () => ref.current.dayIdx, () => ref.current.weekKey, () => {
    if (!settingsRef.current.preplanNotice) return;
    flash({ text: "Pre-planning isn't recommended — plans change. You can still do it.", offKey: 'preplanNotice' });
  }), [mutate]);
  const flash = useCallback((n: Notice) => {
    setNotice(n);
    clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(null), n.ms ?? 4000);
  }, []);
  const dismissNotice = useCallback(() => { clearTimeout(noticeTimer.current); setNotice(null); }, []);
  const setSetting = useCallback(<K extends keyof Settings>(k: K, v: Settings[K]) => {
    setData((p) => ({ ...p, settings: { ...p.settings, [k]: v } }));
    if ((k === 'preplanNotice' || k === 'weeklyBackup') && !v) { clearTimeout(noticeTimer.current); setNotice(null); }
  }, []);
  const setUi = useCallback((p: Partial<Ui>) => setUiState((u) => ({ ...u, ...p })), []);
  const closeUi = useCallback(() => setUiState(NO_UI), []);

  const setMode = useCallback((m: Mode) => {
    setData((p) => ({ ...p, mode: m }));
    if (m === 'cyber') setCyberTab('bounties');
  }, []);

  const flipWeek = useCallback((d: number) => {
    const next = shiftWeek(ref.current.weekKey, d);
    setData((p) => (p.weeks[next] ? p : { ...p, weeks: { ...p.weeks, [next]: emptyWeek(next, p.weeks[ref.current.weekKey]?.routines) } }));
    setWeekKey(next);
    setDayIdx(weekRelation(next) === 'current' ? todayIdx() : 0);
    setDir(d);
    setFlipCount((c) => c + 1);
  }, []);

  // Free notepad: standalone notes (typed + optional sketch), independent of weeks/days.
  const newNote = useCallback(() => {
    const id = uid(), now = Date.now();
    setData((p) => ({ ...p, notes: [{ id, title: '', body: '', ink: [], created: now, updated: now }, ...p.notes] }));
    return id;
  }, []);
  const saveNote = useCallback((id: number, patch: Partial<Pick<Note, 'title' | 'body' | 'ink'>>) => {
    setData((p) => ({ ...p, notes: p.notes.map((n) => (n.id === id ? { ...n, ...patch, updated: Date.now() } : n)) }));
  }, []);
  const deleteNote = useCallback((id: number) => setData((p) => ({ ...p, notes: p.notes.filter((n) => n.id !== id) })), []);

  const setHeader = useCallback((h: Partial<{ text: string; ink: Stroke[] }>) => setData((p) => ({ ...p, header: { ...p.header, ...h } })), []);

  // Permanent upcoming events (CTF, hackathon…) and the permanent blank notes block.
  const addEvent = useCallback((raw: string) => {
    const e = parseEvent(raw); if (!e) return;
    setData((p) => ({ ...p, events: [...p.events, { id: uid(), title: e.title, date: e.date, done: false }] }));
  }, []);
  const toggleEvent = useCallback((id: number) => setData((p) => ({ ...p, events: p.events.map((e) => (e.id === id ? { ...e, done: !e.done } : e)) })), []);
  const deleteEvent = useCallback((id: number) => setData((p) => ({ ...p, events: p.events.filter((e) => e.id !== id) })), []);
  const setScratch = useCallback((v: string) => setData((p) => ({ ...p, scratch: v })), []);

  /** Writes a line into TODAY's done log (used when a timer finishes), whatever day is selected. */
  const logToday = useCallback((text: string) => setData((p) => produce(p, (d) => {
    const k = weekKeyOf(new Date());
    if (!d.weeks[k]) d.weeks[k] = emptyWeek(k);
    d.weeks[k].days[todayIdx()].doneLog.push({ id: uid(), time: nowTime(), text });
  })), []);

  // ---- layout, names, templates, week shape ----
  const upd = useCallback((fn: (d: Persisted) => void) => setData((p) => produce(p, fn)), []);
  const label = useCallback((key: string) => data.labels[key] ?? LABEL_DEF[key] ?? '', [data.labels]);
  const setLabel = useCallback((key: string, v: string | null) => upd((d) => { if (v === null) delete d.labels[key]; else d.labels[key] = v; }), [upd]);
  const resetLabels = useCallback(() => upd((d) => { d.labels = {}; }), [upd]);
  const layoutMove = useCallback((c: Column, id: string, dir: -1 | 1) => upd((d) => {
    const a = d.layout[c], i = a.findIndex((b) => b.id === id), j = i + dir;
    if (i < 0 || j < 0 || j >= a.length) return;
    [a[i], a[j]] = [a[j], a[i]];
  }), [upd]);
  const layoutSize = useCallback((c: Column, id: string, s: BlockSize) => upd((d) => { const b = d.layout[c].find((x) => x.id === id); if (b) b.size = s; }), [upd]);
  const layoutHide = useCallback((c: Column, id: string) => upd((d) => { const b = d.layout[c].find((x) => x.id === id); if (b) b.hidden = !b.hidden; }), [upd]);
  const layoutRemove = useCallback((c: Column, id: string) => upd((d) => { d.layout[c] = d.layout[c].filter((b) => b.id !== id); }), [upd]);
  const layoutAdd = useCallback((c: Column, t: BlockType) => upd((d) => { d.layout[c].push(newCustom(t)); }), [upd]);
  const setBlockData = useCallback((id: string, data: any) => upd((d) => { (['left', 'center', 'drawer'] as Column[]).forEach((c) => { const b = d.layout[c].find((x) => x.id === id); if (b) b.data = data; }); }), [upd]);
  const setBlockTitle = useCallback((id: string, title: string) => upd((d) => { (['left', 'center', 'drawer'] as Column[]).forEach((c) => { const b = d.layout[c].find((x) => x.id === id); if (b) b.title = title; }); }), [upd]);
  const resetLayout = useCallback(() => upd((d) => { d.layout = defaultLayout(); d.labels = {}; }), [upd]);

  const setWeekDays = useCallback((n: 5 | 7) => {
    setCalendarPrefs(dataRef.current.settings.weekStart, n);
    upd((d) => { d.settings.weekDays = n; });
  }, [upd]);
  const applyTemplate = useCallback((t: Template) => {
    if (t.weekDays) setCalendarPrefs(dataRef.current.settings.weekStart, t.weekDays);
    upd((d) => { d.layout = cloneLayout(t.layout); d.labels = { ...t.labels }; if (t.weekDays) d.settings.weekDays = t.weekDays; });
  }, [upd]);
  const saveTemplate = useCallback((name: string) => upd((d) => {
    d.templates.push({ id: `user-${uid()}`, name: name || 'My layout', layout: cloneLayout(d.layout), labels: { ...d.labels }, weekDays: d.settings.weekDays });
  }), [upd]);
  const deleteTemplate = useCallback((id: string) => upd((d) => { d.templates = d.templates.filter((t) => t.id !== id); }), [upd]);
  /** Text a friend can import. No arg = the current page. */
  const templateText = useCallback((t?: Template) => {
    const cur = dataRef.current;
    return exportTemplate(t ?? { name: 'My layout', layout: cur.layout, labels: cur.labels, weekDays: cur.settings.weekDays });
  }, []);
  const importTemplate = useCallback((text: string) => {
    const t = parseTemplate(text); if (!t) return null;
    upd((d) => { d.templates.push(t); });
    return t.name;
  }, [upd]);
  /** Switch the first weekday (Mon <-> Sun): re-buckets every stored day into its true week. */
  const setWeekStart = useCallback((n: 0 | 1) => {
    setCalendarPrefs(n, dataRef.current.settings.weekDays);
    setData((p) => ({ ...p, weeks: rekeyWeeks(p.weeks), settings: { ...p.settings, weekStart: n } }));
    setWeekKey(weekKeyOf(new Date())); setDayIdx(todayIdx());
  }, []);

  /** Removes sample/old tasks, notes, events and drawings. Keeps your layout, names, templates and settings. */
  const startFresh = useCallback(() => {
    const cur = weekKeyOf(new Date());
    setData((p) => {
      const w = emptyWeek(cur);
      w.routines = [{ id: uid(), title: 'routine', exercises: [] }]; w.upcoming = [];
      return { ...p, weeks: { [cur]: w }, events: [], notes: [], scratch: '', header: { text: '', ink: [] }, northInk: [], northStar: defaultNorthStar() };
    });
    setWeekKey(cur); setDayIdx(todayIdx());
  }, []);

  const goTo = useCallback((k: string, i: number) => {
    setWeekKey(k); setDayIdx(i); setFlipCount((c) => c + 1);
  }, []);

  // Backup = the whole app state as JSON on the clipboard (no account, no network).
  const dataRef = useRef(data); dataRef.current = data;
  const exportData = useCallback(async () => { await Clipboard.setStringAsync(JSON.stringify(dataRef.current)); }, []);
  const getBackup = useCallback(() => JSON.stringify(dataRef.current), []);
  const importText = useCallback((text: string) => {
    try {
      const p = JSON.parse(text) as Persisted;
      if (!p || typeof p.weeks !== 'object' || !Array.isArray(p.northStar)) return false;
      const cur = weekKeyOf(new Date());
      Object.values(p.weeks).forEach(normalizeWeek);
      p.notes ??= [];
      p.header ??= { text: HEADER_DEFAULT, ink: [] }; p.northInk ??= [];
      p.events ??= []; p.scratch ??= '';
      p.settings = fixSettings(p.settings);
      setCalendarPrefs(p.settings.weekStart, p.settings.weekDays);
      p.layout = normalizeLayout(p.layout); p.labels ??= {}; p.templates ??= [];
      const cur2 = weekKeyOf(new Date());
      if (!p.weeks[cur2]) p.weeks[cur2] = emptyWeek(cur2);
      setData(p); setWeekKey(cur2); setDayIdx(todayIdx());
      return true;
    } catch { return false; }
  }, []);
  const importData = useCallback(async () => importText(await Clipboard.getStringAsync()), [importText]);

  const week = data.weeks[weekKey] ?? emptyWeek(weekKey);
  const value: Ctx = {
    data, week, day: week.days[dayIdx], weekKey, dayIdx, cyberTab, inkTool, ui, notice, flash, getBackup, importText, settings: data.settings, setSetting, dismissNotice,
    editLayout, setEditLayout, label, setLabel, resetLabels, layoutMove, layoutSize, layoutHide, layoutRemove, layoutAdd,
    setBlockData, setBlockTitle, resetLayout, startFresh, applyTemplate, saveTemplate, deleteTemplate, templateText, importTemplate, setWeekStart, setWeekDays,
    pen, setPen, stamp, setStamp, logToday, events: data.events, addEvent, toggleEvent, deleteEvent, scratch: data.scratch, setScratch,
    newNote, saveNote, deleteNote, header: data.header, setHeader, headerMode, setHeaderMode, goTo, exportData, importData,
    setCyberTab, setInkTool, setMode, setUi, closeUi, selectDay: setDayIdx, flipWeek, dir, flipCount, act,
  };
  return <C.Provider value={value}>{children}</C.Provider>;
}
