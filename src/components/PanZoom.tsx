import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, PanResponder, Platform, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

type ZoomApi = {
  /** screen (page) point -> content coordinates, honoring current pan/zoom */
  toDesign: (px: number, py: number) => { x: number; y: number };
  refreshOrigin: () => void;
  scale: () => number;
};
const ZoomCtx = createContext<ZoomApi>(null as unknown as ZoomApi);
export const useZoom = () => useContext(ZoomCtx);
/** Same as useZoom but returns null outside a PanZoom (modals etc). */
export const useZoomMaybe = (): ZoomApi | null => useContext(ZoomCtx) ?? null;
export type ZoomControl = { zoomBy: (factor: number) => void };

const MAX_SCALE = 4;

/**
 * Pinch-to-zoom + drag-to-pan container for the paper spread.
 * One finger dragging on empty paper pans, two fingers pinch/pan. Taps, typing and
 * child drag gestures (which refuse termination) are untouched.
 * zoom='fit' fits the page; zoom='pan' shows it at 100% from the top-left.
 */
export function PanZoom({ cw, ch, zoom, children, panAnywhere = false, controlRef }: { cw: number; ch: number; zoom: 'fit' | 'pan'; children: React.ReactNode; panAnywhere?: boolean; controlRef?: React.MutableRefObject<ZoomControl | null> }) {
  const anyRef = useRef(panAnywhere); anyRef.current = panAnywhere;
  const leftRef = useRef(0); // (kept for the wheel handler: 0 = whole page pans)
  const tx = useSharedValue(0), ty = useSharedValue(0), sc = useSharedValue(1);
  const cur = useRef({ x: 0, y: 0, s: 1 });
  const box = useRef({ w: 0, h: 0 });
  const origin = useRef({ x: 0, y: 0 });
  const boxRef = useRef<any>(null);
  const [ready, setReady] = useState(false);

  const fitScale = () => Math.min(box.current.w / cw, box.current.h / ch);

  const apply = (x: number, y: number, s: number) => {
    const { w, h } = box.current;
    s = Math.min(MAX_SCALE, Math.max(fitScale() * 0.98, s));
    const sw = cw * s, sh = ch * s;
    x = sw <= w ? (w - sw) / 2 : Math.min(0, Math.max(w - sw, x));
    y = sh <= h ? (h - sh) / 2 : Math.min(0, Math.max(h - sh, y));
    cur.current = { x, y, s };
    tx.value = x; ty.value = y; sc.value = s;
  };

  const refreshOrigin = () => boxRef.current?.measure((_x: number, _y: number, _w: number, _h: number, px: number, py: number) => { origin.current = { x: px, y: py }; });

  const reset = () => {
    if (!box.current.w) return;
    if (zoom === 'fit') apply(0, 0, fitScale());
    else { cur.current = { x: 0, y: 0, s: 1 }; apply(0, 0, 1); }
  };

  useEffect(() => { reset(); }, [zoom, ready]);

  const onLayout = (e: LayoutChangeEvent) => {
    box.current = { w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height };
    refreshOrigin();
    if (!ready) setReady(true);
    else apply(cur.current.x, cur.current.y, cur.current.s); // keep zoom, just re-clamp
  };

  const g = useRef<{ pinch: null | { d: number; s: number; x: number; y: number; cx: number; cy: number }; last: null | { x: number; y: number } }>({ pinch: null, last: null });

  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponderCapture: (e, st) => {
      const n = e.nativeEvent;
      if (n.touches.length >= 2) return true;
      if (Math.hypot(st.dx, st.dy) <= 10) return false;
      // ✋ Move tool: any drag pans. Otherwise a mostly-horizontal drag pans the page and a vertical one is left to scroll the column under the finger.
      if (anyRef.current) return true;
      return Math.abs(st.dx) > Math.abs(st.dy) * 1.5;
    },
    onPanResponderGrant: () => { refreshOrigin(); g.current = { pinch: null, last: null }; },
    onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (e) => {
      const t = e.nativeEvent.touches;
      if (t.length >= 2) {
        const [a, b] = t;
        const d = Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
        const cx = (a.pageX + b.pageX) / 2 - origin.current.x, cy = (a.pageY + b.pageY) / 2 - origin.current.y;
        if (!g.current.pinch) g.current.pinch = { d, s: cur.current.s, x: cur.current.x, y: cur.current.y, cx, cy };
        const p = g.current.pinch;
        const s = Math.min(MAX_SCALE, Math.max(fitScale() * 0.98, p.s * (d / p.d)));
        const k = s / p.s;
        apply(cx - (p.cx - p.x) * k, cy - (p.cy - p.y) * k, s);
        g.current.last = null;
      } else if (t.length === 1) {
        g.current.pinch = null;
        const l = g.current.last;
        if (l) apply(cur.current.x + (t[0].pageX - l.x), cur.current.y + (t[0].pageY - l.y), cur.current.s);
        g.current.last = { x: t[0].pageX, y: t[0].pageY };
      }
    },
    onPanResponderRelease: () => { g.current = { pinch: null, last: null }; },
    onPanResponderTerminate: () => { g.current = { pinch: null, last: null }; },
  }), [cw, ch]);

  if (controlRef) controlRef.current = {
    zoomBy: (f) => {
      const { w, h } = box.current, c = cur.current, s = c.s * f, k = s / c.s;
      apply(w / 2 - (w / 2 - c.x) * k, h / 2 - (h / 2 - c.y) * k, s);
    },
  };

  // Desktop browsers: ctrl/⌘ + wheel (and trackpad pinch) zooms at the cursor; plain wheel pans when zoomed in.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const el = boxRef.current as any;
    if (!el?.addEventListener) return;
    const onWheel = (e: WheelEvent) => {
      const r = el.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, c = cur.current;
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const s = c.s * Math.exp(-e.deltaY * 0.0025), k = s / c.s;
        apply(px - (px - c.x) * k, py - (py - c.y) * k, s);
        return;
      }
      if (e.shiftKey || anyRef.current) { e.preventDefault(); apply(c.x - (e.deltaX || e.deltaY), c.y - (e.shiftKey ? 0 : e.deltaY), c.s); } // plain wheel scrolls the column under the cursor
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [ready, cw, ch]);

  const api = useMemo<ZoomApi>(() => ({
    scale: () => cur.current.s,
    toDesign: (px, py) => ({ x: (px - origin.current.x - cur.current.x) / cur.current.s, y: (py - origin.current.y - cur.current.y) / cur.current.s }),
    refreshOrigin,
  }), []);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }, { scale: sc.value }],
  }));

  return (
    <View ref={boxRef} collapsable={false} style={[{ flex: 1, overflow: 'hidden' }, Platform.OS === 'web' ? ({ touchAction: 'none' } as any) : null]} onLayout={onLayout} {...pan.panHandlers}>
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: cw, height: ch, transformOrigin: 'top left' }, style]}>
        <ZoomCtx.Provider value={api}>{children}</ZoomCtx.Provider>
      </Animated.View>
    </View>
  );
}
