import { BlockCfg, BlockSize, BlockType, Column, Layout, Template } from '../types';
import { uid } from './seed';

/** Every renamable piece of text on the page. Defaults are the original wording; '' = no title shown until you give it one. */
export const LABELS: { key: string; def: string; group: string }[] = [
  { key: 'p1p2', def: 'P1 → P2', group: 'Left column' },
  { key: 'board', def: 'weekly bounty board', group: 'Left column' },
  { key: 'boardHint', def: 'drag a task into a day column ▸', group: 'Left column' },
  { key: 'routines', def: '', group: 'Left column' },
  { key: 'scratch', def: '', group: 'Left column' },
  { key: 'events', def: 'upcoming', group: 'Left column' },
  { key: 'ring', def: '◀ drag this ring onto a task = +1 ring · tap a ring to fill it black', group: 'Center column' },
  { key: 'header', def: 'header · always here ✦', group: 'Center column' },
  { key: 'days', def: '', group: 'Center column' },
  { key: 'northstar', def: 'years (northstar)', group: 'Center column' },
  { key: 'cover', def: 'name this week', group: 'Top bar' },
  { key: 'hTag', def: '[H]', group: 'Drawer' },
  { key: 'hmain', def: '', group: 'Drawer' },
  { key: 'spot', def: '当天', group: 'Drawer' },
  { key: 'log', def: 'done log', group: 'Drawer' },
  { key: 'evening', def: 'evening', group: 'Drawer' },
];
export const LABEL_DEF: Record<string, string> = Object.fromEntries(LABELS.map((l) => [l.key, l.def]));
export const LABEL_NAME: Record<string, string> = {
  p1p2: 'Bracket title', board: 'Bounty board title', boardHint: 'Board hint', routines: 'Routines title', scratch: 'Notes block title', events: 'Upcoming title',
  ring: 'Ring token hint', header: 'Header title', days: 'Day columns title', northstar: 'North Star title', cover: 'Week name placeholder',
  hTag: 'Heavy-task tag', hmain: 'Heavy-task section title', spot: 'On-the-spot title', log: 'Done-log title', evening: 'Evening title',
};

export const BLOCK_LABEL_KEY: Partial<Record<BlockType, string>> = {
  board: 'board', routines: 'routines', scratch: 'scratch', events: 'events', header: 'header', ring: 'ring', days: 'days',
  northstar: 'northstar', hmain: 'hmain', spot: 'spot', log: 'log', evening: 'evening',
};
export const BLOCK_NAME: Record<BlockType, string> = {
  board: 'Bounty board', routines: 'Routines', scratch: 'Notes', events: 'Upcoming', ring: 'Ring token', header: 'Header', days: 'Day columns',
  northstar: 'North Star', hmain: 'Heavy task', spot: 'On-the-spot', log: 'Done log', evening: 'Evening',
  habit: 'Habit grid', counter: 'Counter', checklist: 'Checklist', quote: 'Quote', countdown: 'Countdown', sketch: 'Sketch pad',
};
export const CUSTOM_TYPES: { type: BlockType; name: string; blurb: string; icon: string }[] = [
  { type: 'habit', name: 'Habit grid', blurb: 'Tick a circle each day, per habit', icon: '◉' },
  { type: 'counter', name: 'Counter', blurb: 'A number you count up or down', icon: '＋' },
  { type: 'checklist', name: 'Checklist', blurb: 'A plain list to tick off', icon: '☑' },
  { type: 'quote', name: 'Quote', blurb: 'A line that keeps you going', icon: '❝' },
  { type: 'countdown', name: 'Countdown', blurb: 'Days left until a date', icon: '⏳' },
  { type: 'sketch', name: 'Sketch pad', blurb: 'A free drawing area', icon: '✎' },
];
export const isCustom = (t: BlockType) => CUSTOM_TYPES.some((c) => c.type === t);

const blk = (type: BlockType, over: Partial<BlockCfg> = {}): BlockCfg => ({ id: type, type, size: 'M', hidden: false, ...over });

export function defaultData(type: BlockType): any {
  switch (type) {
    case 'habit': return { habits: [{ id: uid(), name: 'habit', done: {} }] };
    case 'counter': return { value: 0 };
    case 'checklist': return { items: [] };
    case 'quote': return { text: 'Small steps, every day.' };
    case 'countdown': return { label: 'countdown', date: '' };
    case 'sketch': return { ink: [] };
    default: return undefined;
  }
}
export const defaultTitle = (type: BlockType) => ({ habit: 'habit tracker', counter: 'counter', checklist: 'checklist', quote: 'quote', countdown: 'countdown', sketch: 'sketch pad' } as Record<string, string>)[type] ?? '';
export const newCustom = (type: BlockType, size: BlockSize = 'M', title?: string): BlockCfg =>
  ({ id: `${type}-${uid()}`, type, size, hidden: false, title: title ?? defaultTitle(type), data: defaultData(type) });

export const defaultLayout = (): Layout => ({
  left: [blk('board'), blk('routines'), blk('scratch'), blk('events')],
  center: [blk('ring'), blk('header'), blk('days'), blk('northstar')],
  drawer: [blk('hmain'), blk('spot'), blk('log'), blk('evening')],
});

/** Make sure every built-in block exists (older saves / future blocks) and nothing is duplicated. */
export function normalizeLayout(l?: Partial<Layout>): Layout {
  const base = defaultLayout();
  const out: Layout = { left: l?.left ?? base.left, center: l?.center ?? base.center, drawer: l?.drawer ?? base.drawer };
  (['left', 'center', 'drawer'] as Column[]).forEach((c) => {
    const have = new Set(out[c].map((b) => b.id));
    base[c].forEach((b) => { if (!have.has(b.id) && !(['left', 'center', 'drawer'] as Column[]).some((o) => out[o].some((x) => x.id === b.id))) out[c].push({ ...b, hidden: true }); });
  });
  return out;
}

/** Copy a layout, giving custom blocks fresh ids/data so templates never share state with the page. */
export function cloneLayout(l: Layout): Layout {
  const c = (b: BlockCfg): BlockCfg => (isCustom(b.type) ? { ...b, id: `${b.type}-${uid()}`, data: JSON.parse(JSON.stringify(b.data ?? defaultData(b.type) ?? null)) } : { ...b });
  return { left: l.left.map(c), center: l.center.map(c), drawer: l.drawer.map(c) };
}

type Spec = BlockType | [BlockType, Partial<BlockCfg>];
const mk = (s: Spec): BlockCfg => (typeof s === 'string' ? (isCustom(s) ? newCustom(s) : blk(s)) : isCustom(s[0]) ? { ...newCustom(s[0]), ...s[1] } : blk(s[0], s[1]));
const lay = (left: Spec[], center: Spec[], drawer: Spec[]): Layout => normalizeLayout({ left: left.map(mk), center: center.map(mk), drawer: drawer.map(mk) });

export const BUILTIN_TEMPLATES: Template[] = [
  { id: 'classic', name: 'Classic', blurb: 'The original paper spread', layout: defaultLayout(), labels: {}, weekDays: 7 },
  {
    id: 'student', name: 'Student', blurb: 'Assignments, study habit, exam dates',
    layout: lay(['board', ['habit', { title: 'study habit' }], ['scratch', { size: 'L' }], 'events'], ['ring', 'header', 'days', 'northstar'], ['hmain', 'spot', 'log', 'evening']),
    labels: { board: 'assignments', events: 'exams & deadlines', northstar: 'goals', scratch: 'notes' }, weekDays: 7,
  },
  {
    id: 'developer', name: 'Developer / CTF', blurb: 'Challenges, practice streak, CTF dates',
    layout: lay([['board', { size: 'L' }], ['habit', { title: 'daily practice' }], ['checklist', { title: 'learning log' }], 'scratch', 'events'], ['ring', 'header', 'days', 'northstar'], ['hmain', 'spot', 'log', 'evening']),
    labels: { board: 'challenges', events: 'CTFs & hackathons', northstar: 'skills ladder', scratch: 'scratchpad' }, weekDays: 7,
  },
  {
    id: 'fitness', name: 'Fitness', blurb: 'Routines first, water & protein trackers',
    layout: lay([['routines', { size: 'L' }], ['habit', { title: 'water · sleep' }], ['counter', { title: 'protein (g)' }], ['board', { size: 'S' }], 'events'], ['ring', 'header', 'days', 'northstar'], ['hmain', 'spot', 'log', 'evening']),
    labels: { board: 'to-do', events: 'races & check-ins', northstar: 'goals' }, weekDays: 7,
  },
  {
    id: 'cooking', name: 'Cooking', blurb: 'Dishes, shopping list, recipe notes',
    layout: lay([['board', { size: 'M' }], ['checklist', { title: 'shopping list' }], ['scratch', { size: 'L' }], 'events'], [['ring', { hidden: true }], 'header', 'days', ['northstar', { hidden: true }]], ['hmain', 'spot', 'log', ['evening', { hidden: true }]]),
    labels: { board: 'dishes to cook', events: 'dinners & guests', scratch: 'recipe notes', header: 'chef’s note ✦' }, weekDays: 7,
  },
  {
    id: 'minimal', name: 'Minimal', blurb: 'Board + days. Nothing else.',
    layout: lay(['board', ['routines', { hidden: true }], ['scratch', { hidden: true }], ['events', { hidden: true }]], [['ring', { hidden: true }], ['header', { hidden: true }], 'days', ['northstar', { hidden: true }]], ['hmain', ['spot', { hidden: true }], 'log', ['evening', { hidden: true }]]),
    labels: {}, weekDays: 5,
  },
];

export const TEMPLATE_KIND = 'otask-template';
export const exportTemplate = (t: { name: string; layout: Layout; labels: Record<string, string>; weekDays?: 5 | 7 }) =>
  JSON.stringify({ kind: TEMPLATE_KIND, v: 1, name: t.name, layout: t.layout, labels: t.labels, weekDays: t.weekDays });
export function parseTemplate(text: string): Template | null {
  try {
    const o = JSON.parse(text);
    if (!o || o.kind !== TEMPLATE_KIND || !o.layout) return null;
    return { id: `user-${uid()}`, name: String(o.name || 'Imported'), layout: normalizeLayout(o.layout), labels: o.labels && typeof o.labels === 'object' ? o.labels : {}, weekDays: o.weekDays === 5 ? 5 : 7 };
  } catch { return null; }
}
