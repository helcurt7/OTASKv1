import { Platform } from 'react-native';
import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { GestureResponderEvent, LayoutChangeEvent, View } from 'react-native';
import { Canvas, Path, Skia } from '@shopify/react-native-skia';
import { InkTool, Stroke } from '../types';
import { ScrollLock } from './scrollLock';
import { useZoomMaybe } from './PanZoom';

export const toPath = (pts: number[]) => {
  const p = Skia.PathBuilder.Make();
  if (pts.length < 2) return p.build();
  p.moveTo(pts[0], pts[1]);
  if (pts.length === 2) p.lineTo(pts[0] + 0.1, pts[1]); // dot
  for (let i = 2; i < pts.length; i += 2) p.lineTo(pts[i], pts[i + 1]);
  return p.build();
};

const ERASE_R = 20;

const distToSeg = (px: number, py: number, x1: number, y1: number, x2: number, y2: number) => {
  const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l)) : 0;
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
};
/** True if the eraser circle touches ANY part of the stroke (segments, not just recorded points). */
const touches = (s: Stroke, x: number, y: number, r: number) => {
  const p = s.pts, rr = r + s.w / 2;
  if (p.length < 4) return p.length >= 2 && Math.hypot(p[0] - x, p[1] - y) < rr;
  for (let i = 0; i + 3 < p.length; i += 2) if (distToSeg(x, y, p[i], p[i + 1], p[i + 2], p[i + 3]) < rr) return true;
  return false;
};

/**
 * Freehand ink layer (Skia). Transparent overlay: in 'type' mode it ignores touches,
 * in 'draw'/'eraser' it owns the touch. One finger draws/erases; a second finger hands
 * the gesture to pan/zoom (the half-drawn stroke is discarded, never smeared).
 * Eraser: drag across a line and the whole line goes.
 */
export function InkCanvas({ strokes, onChange, tool, color = '#111111', hl = false }: {
  strokes: Stroke[]; onChange: (s: Stroke[]) => void; tool: InkTool; color?: string; hl?: boolean;
}) {
  const lock = useContext(ScrollLock);
  const zoomApi = useZoomMaybe();
  // in browsers locationX/Y are measured in on-screen px, so undo the page zoom
  const inv = () => (Platform.OS === 'web' && zoomApi ? 1 / zoomApi.scale() : 1);
  const [live, setLive] = useState<Stroke[] | null>(null);
  const cur = useRef<Stroke[]>([]);
  const lastPt = useRef<[number, number] | null>(null);
  const dirty = useRef(false);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => { setLive(null); }, [strokes]);

  const shown = live ?? strokes;
  const paths = useMemo(() => shown.map((s) => ({ id: s.id, w: s.w, c: s.c, a: s.a, path: toPath(s.pts) })), [shown]);

  const active = tool === 'draw' || tool === 'eraser';
  const multi = (e: GestureResponderEvent) => (e.nativeEvent.touches?.length ?? 1) >= 2;

  const erase = (x: number, y: number) => {
    // sample along the finger path so fast drags don't skip over lines
    const from = lastPt.current ?? [x, y];
    const n = Math.max(1, Math.ceil(Math.hypot(x - from[0], y - from[1]) / (ERASE_R / 2)));
    let list = cur.current;
    for (let k = 1; k <= n; k++) {
      const px = from[0] + ((x - from[0]) * k) / n, py = from[1] + ((y - from[1]) * k) / n;
      const next = list.filter((s) => !touches(s, px, py, ERASE_R));
      if (next.length !== list.length) list = next;
    }
    lastPt.current = [x, y];
    if (list.length !== cur.current.length) { cur.current = list; dirty.current = true; setLive(list); }
  };

  const reset = () => { lastPt.current = null; dirty.current = false; };

  return (
    <View
      pointerEvents={active ? 'auto' : 'none'}
      style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}
      onLayout={(e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      onStartShouldSetResponder={() => active}
      onMoveShouldSetResponder={() => active}
      // a second finger = the user wants to move/zoom the page, not draw
      onResponderTerminationRequest={(e) => (e.nativeEvent.touches?.length ?? 1) >= 2}
      onResponderGrant={(e) => {
        if (multi(e)) return;
        lock(true); reset();
        cur.current = [...strokes];
        const x = e.nativeEvent.locationX * inv(), y = e.nativeEvent.locationY * inv();
        if (tool === 'eraser') erase(x, y);
        else { cur.current = [...cur.current, { id: Date.now(), pts: [x, y], w: hl ? 14 : 1.8, c: color, a: hl ? 0.35 : undefined }]; dirty.current = true; setLive(cur.current); }
      }}
      onResponderMove={(e) => {
        if (multi(e)) return;
        const x = e.nativeEvent.locationX * inv(), y = e.nativeEvent.locationY * inv();
        if (tool === 'eraser') return erase(x, y);
        const last = cur.current[cur.current.length - 1];
        if (!last) return;
        cur.current = [...cur.current.slice(0, -1), { ...last, pts: [...last.pts, x, y] }];
        setLive(cur.current);
      }}
      onResponderRelease={() => { lock(false); if (dirty.current) onChange(cur.current); reset(); }}
      onResponderTerminate={() => { lock(false); cur.current = [...strokes]; setLive(null); reset(); }}
    >
      {size.w > 0 && (
        <Canvas pointerEvents="none" style={{ width: size.w, height: size.h }}>
          {paths.map((p) => (
            <Path key={p.id} path={p.path} style="stroke" strokeWidth={p.w} color={p.c ?? color} opacity={p.a ?? 1} strokeCap="round" strokeJoin="round" />
          ))}
        </Canvas>
      )}
    </View>
  );
}
