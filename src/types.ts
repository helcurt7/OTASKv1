export type Stroke = { id: number; pts: number[]; w: number; c?: string; a?: number };
export type Stamp = { id: number; x: number; y: number; ch: string };
export type Sticky = { id: number; x: number; y: number; text: string };
export type Check = { id: number; text: string; done: boolean };
export type Kill = { id: number; time: string; text: string };

/** A task with N rings. Every ring filled = task complete. */
export type Task = { id: number; text: string; rings: boolean[]; minutes?: number; ink?: Stroke[]; remindAt?: number; remindId?: string };

export type Day = {
  h: Task | null; // the 1/1 [H] heavy task for this day
  hNotes: string;
  hInk: Stroke[];
  normalTasks: Task[];
  onTheSpot: Check[]; // 当天 row — locked on future days
  doneLog: Kill[];
  reflect: string; // evening 'what went well' line (no scores)
  mood: string; // emoji
  energyInk: Stroke[]; // daily energy doodle
};

/** A weekly routine: `dots` = one circle per time you do it this week; sets x reps is the work per session. */
export type GymExercise = { id: number; label: string; icon: 'stretch' | 'press' | 'lunge'; dots: boolean[]; sets: number; reps: number; ink: Stroke[] };
/** One row of weekly routines (user-named, e.g. 'gym', 'study'). Up to 2 rows, up to 3 activities each. */
export type Routine = { id: number; title: string; exercises: GymExercise[] };
export type EventItem = { id: number; title: string; date: string; done: boolean }; // date = ISO or ''

export type Week = {
  key: string; // ISO date of Monday
  headerNotes: string;
  headerInk: Stroke[];
  bounties: Task[]; // weekly pool — NOT pre-planned to a date
  days: Day[]; // 7
  routines: Routine[];
  upcoming: Check[];
  doodle: Stroke[]; // free-draw layer over the whole page
  stamps: Stamp[];
  stickies: Sticky[];
  cover: { title: string; ink: Stroke[] };
};

export type Loc = { k: 'board' } | { k: 'day'; i: number } | { k: 'h'; i: number };
export type Ui = {
  sheet: { loc: Loc; id: number } | null;
  hand: { loc: Loc; id: number } | null;
  gym: { b: number; id: number | 'new' } | null; // b = routine row index
  notes: 'board' | number | null;
  settings: boolean; cover: boolean; review: boolean; search: boolean;
  report: boolean; timers: boolean; calendar: boolean; customize: boolean; addBlock: Column | null;
  notepad: null | 'list' | number; northstar: boolean; // 'list' or the id of the note being edited
};
export type Note = { id: number; title: string; body: string; ink: Stroke[]; created: number; updated: number };
export type Settings = { preplanNotice: boolean; paper: 'lined' | 'dotted' | 'grid' | 'plain'; cream: boolean; weeklyBackup: boolean; lastBackup: number; timerPresets: number[];
  weekDays: 5 | 7; weekStart: 0 | 1; ink: string; font: 'hand' | 'clean' | 'mono'; cyberTheme: string; welcomed: boolean };

export type NorthNode = { id: number; label: string; status: 'queued' | 'active' | 'done' };
export type Mode = 'paper' | 'cyber';
export type CyberTab = 'bounties' | 'donelog' | 'northstar';
export type InkTool = 'type' | 'draw' | 'eraser' | 'stamp' | 'note' | 'move';

/* ---- Customizable layout ---- */
export type BlockType =
  | 'board' | 'routines' | 'scratch' | 'events' | 'ring' | 'header' | 'days' | 'northstar' | 'hmain' | 'spot' | 'log' | 'evening'
  | 'habit' | 'counter' | 'checklist' | 'quote' | 'countdown' | 'sketch';
export type BlockSize = 'S' | 'M' | 'L';
/** One block on the page. Built-in ids equal their type; custom blocks get unique ids and keep their own `data`. */
export type BlockCfg = { id: string; type: BlockType; size: BlockSize; hidden: boolean; title?: string; data?: any };
export type Layout = { left: BlockCfg[]; center: BlockCfg[]; drawer: BlockCfg[] };
export type Column = keyof Layout;
export type Template = { id: string; name: string; blurb?: string; layout: Layout; labels: Record<string, string>; weekDays?: 5 | 7 };

export type Persisted = { weeks: Record<string, Week>; northStar: NorthNode[]; mode: Mode; settings: Settings; notes: Note[]; header: { text: string; ink: Stroke[] }; northInk: Stroke[]; events: EventItem[]; scratch: string;
  layout: Layout; labels: Record<string, string>; templates: Template[] };
