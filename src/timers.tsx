import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Vibration } from 'react-native';
import Storage from './lib/kv';
import { useApp } from './store';
import { uid } from './lib/seed';
import { cancelReminder, scheduleReminder, webBeep } from './lib/remind';

type T = {
  heavyMin: 45 | 60; heavySec: number; heavyRunning: boolean;
  setHeavyMin: (m: 45 | 60) => void; toggleHeavy: () => void;
  nsdrSec: number; nsdrRunning: boolean; toggleNsdr: () => void; resetNsdr: () => void;
};
const Ctx = createContext<T>(null as unknown as T);
export const useTimers = () => useContext(Ctx);

function useCountdown(initial: number) {
  const [sec, setSec] = useState(initial);
  const [running, setRunning] = useState(false);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setSec((s) => {
      if (s <= 1) { setRunning(false); return 0; }
      return s - 1;
    }), 1000);
    return () => clearInterval(id);
  }, [running]);
  return { sec, running, setSec, setRunning };
}

export function TimerProvider({ children }: { children: React.ReactNode }) {
  const heavy = useCountdown(45 * 60);
  const nsdr = useCountdown(15 * 60);
  const [heavyMin, setMin] = useState<45 | 60>(45);
  const minRef = useRef(heavyMin); minRef.current = heavyMin;

  const value: T = {
    heavyMin, heavySec: heavy.sec, heavyRunning: heavy.running,
    setHeavyMin: (m) => { setMin(m); heavy.setRunning(false); heavy.setSec(m * 60); },
    toggleHeavy: () => {
      if (heavy.sec === 0) heavy.setSec(minRef.current * 60);
      heavy.setRunning(!heavy.running);
    },
    nsdrSec: nsdr.sec, nsdrRunning: nsdr.running,
    toggleNsdr: () => { if (nsdr.sec === 0) nsdr.setSec(15 * 60); nsdr.setRunning(!nsdr.running); },
    resetNsdr: () => { nsdr.setRunning(false); nsdr.setSec(15 * 60); },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/* ------------------------------------------------------------------ */
/*  Multi timers: a whole-session timer + any number of blocks, all    */
/*  running at once. Based on end-times, so they stay right when the   */
/*  app is backgrounded; a notification rings when each one ends.      */
/* ------------------------------------------------------------------ */
export type CookTimer = { id: number; label: string; total: number; left: number; endAt: number | null; session: boolean; nid?: string; done: boolean };
const COOK_KEY = 'otask.timers.v1';

export const remaining = (t: CookTimer, now: number) => (t.endAt ? Math.max(0, Math.ceil((t.endAt - now) / 1000)) : t.left);
export const fmtHMS = (s: number) => {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const mm = String(m).padStart(2, '0'), ss = String(sec).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
};
export const fmtDur = (s: number) => {
  const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60);
  return h ? (m ? `${h}h${m}m` : `${h}h`) : `${m}m`;
};

/** Re-renders its component every second while `active`. */
export function useNow(active: boolean) {
  const [n, setN] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    setN(Date.now());
    const id = setInterval(() => setN(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);
  return n;
}

type Cooks = {
  list: CookTimer[];
  add: (label: string, totalSec: number, session: boolean) => void;
  toggle: (id: number) => void; reset: (id: number) => void; remove: (id: number) => void;
};
const CookCtx = createContext<Cooks>(null as unknown as Cooks);
export const useCooks = () => useContext(CookCtx);

function loadCooks(): CookTimer[] {
  try { const raw = Storage.getItemSync(COOK_KEY); if (raw) return JSON.parse(raw) as CookTimer[]; } catch {}
  return [];
}

export function CooksProvider({ children }: { children: React.ReactNode }) {
  const { flash, logToday } = useApp();
  const [list, setList] = useState<CookTimer[]>(loadCooks);
  const ref = useRef(list); ref.current = list;

  useEffect(() => { try { Storage.setItemSync(COOK_KEY, JSON.stringify(list)); } catch {} }, [list]);

  const anyRunning = list.some((t) => t.endAt);
  // One light watcher: notices finished timers even when no timer screen is open.
  useEffect(() => {
    if (!anyRunning) return;
    const id = setInterval(() => {
      const now = Date.now();
      const fin = ref.current.filter((t) => t.endAt && t.endAt <= now);
      if (!fin.length) return;
      setList((l) => l.map((t) => (fin.some((f) => f.id === t.id) ? { ...t, endAt: null, left: 0, done: true, nid: undefined } : t)));
      fin.forEach((t) => {
        Vibration.vibrate([0, 500, 250, 500]); webBeep();
        flash({ text: `⏲ ${t.label || 'Timer'} — time's up`, ms: 9000 });
        logToday(`⏲ ${t.label || 'Timer'} · ${fmtDur(t.total)}`);
      });
    }, 1000);
    return () => clearInterval(id);
  }, [anyRunning]);

  const begin = (id: number) => {
    const t = ref.current.find((x) => x.id === id); if (!t) return;
    const endAt = Date.now() + t.left * 1000;
    setList((l) => l.map((x) => (x.id === id ? { ...x, endAt, done: false } : x)));
    scheduleReminder(`${t.label || 'Timer'} — time's up`, new Date(endAt), '⏲ otask timer').then((nid) => {
      if (nid) setList((l) => l.map((x) => (x.id === id ? { ...x, nid } : x)));
    });
  };

  const api: Cooks = {
    list,
    add: (label, totalSec, session) => {
      if (totalSec <= 0) return;
      const t: CookTimer = { id: uid(), label: label.trim(), total: totalSec, left: totalSec, endAt: null, session, done: false };
      ref.current = [...ref.current, t]; // so begin() can find it right away
      setList(ref.current);
      begin(t.id);
    },
    toggle: (id) => {
      const t = ref.current.find((x) => x.id === id); if (!t) return;
      if (t.endAt) {
        cancelReminder(t.nid);
        setList((l) => l.map((x) => (x.id === id ? { ...x, left: remaining(x, Date.now()), endAt: null, nid: undefined } : x)));
      } else {
        if (t.done || t.left <= 0) setList((l) => l.map((x) => (x.id === id ? { ...x, left: x.total, done: false } : x)));
        ref.current = ref.current.map((x) => (x.id === id && (x.done || x.left <= 0) ? { ...x, left: x.total, done: false } : x));
        begin(id);
      }
    },
    reset: (id) => {
      const t = ref.current.find((x) => x.id === id); if (t) cancelReminder(t.nid);
      setList((l) => l.map((x) => (x.id === id ? { ...x, left: x.total, endAt: null, done: false, nid: undefined } : x)));
    },
    remove: (id) => {
      const t = ref.current.find((x) => x.id === id); if (t) cancelReminder(t.nid);
      setList((l) => l.filter((x) => x.id !== id));
    },
  };
  return <CookCtx.Provider value={api}>{children}</CookCtx.Provider>;
}
