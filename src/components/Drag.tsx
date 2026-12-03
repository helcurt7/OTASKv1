import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollLock } from './scrollLock';
import { View, ViewStyle } from 'react-native';
import { Text } from './primitives';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { Loc } from '../types';
import { useZoom } from './PanZoom';
import { INK, handBox } from './ui';

export type Payload = { type: 'ring' } | { type: 'task'; loc: Loc; id: number; label: string };
type Target = { ref: React.RefObject<any>; accepts: Payload['type']; onDrop: (p: Payload) => void };
type Api = {
  register: (id: string, t: Target) => () => void;
  begin: (p: Payload) => void; move: (px: number, py: number) => void;
  end: (px: number, py: number) => void; cancel: () => void; prepare: () => void;
};
const DragCtx = createContext<Api>(null as unknown as Api);
const useDrag = () => useContext(DragCtx);

/**
 * Drag & drop inside the paper spread. Finger position is converted to spread
 * coordinates (so it works at any pan/zoom) and hit-tested against drop targets,
 * measured relative to the spread root at drop time.
 */
export function DragProvider({ rootRef, children }: { rootRef: React.RefObject<any>; children: React.ReactNode }) {
  const zoom = useZoom();
  const targets = useRef(new Map<string, Target>());
  const payload = useRef<Payload | null>(null);
  const [active, setActive] = useState<Payload | null>(null);
  const gx = useSharedValue(0), gy = useSharedValue(0);

  const api = useMemo<Api>(() => ({
    register: (id, t) => { targets.current.set(id, t); return () => { targets.current.delete(id); }; },
    prepare: () => zoom.refreshOrigin(),
    begin: (p) => { payload.current = p; setActive(p); },
    move: (px, py) => { const pt = zoom.toDesign(px, py); gx.value = pt.x; gy.value = pt.y; },
    cancel: () => { payload.current = null; setActive(null); },
    end: async (px, py) => {
      const p = payload.current; payload.current = null; setActive(null);
      if (!p) return;
      const pt = zoom.toDesign(px, py);
      const hits = await Promise.all([...targets.current.values()]
        .filter((t) => t.accepts === p.type && t.ref.current)
        .map((t) => new Promise<{ t: Target; area: number } | null>((res) => {
          // measureLayout is in unscaled layout units on both phone and browser, same as our page coordinates
          (t.ref.current as any).measureLayout(rootRef.current, (x: number, y: number, w: number, h: number) =>
            res(pt.x >= x && pt.x <= x + w && pt.y >= y && pt.y <= y + h ? { t, area: w * h } : null), () => res(null));
        })));
      const best = hits.filter((h): h is { t: Target; area: number } => !!h).sort((a, b) => a.area - b.area)[0];
      best?.t.onDrop(p);
    },
  }), [zoom, rootRef]);

  const ghost = useAnimatedStyle(() => ({ transform: [{ translateX: gx.value }, { translateY: gy.value }] }));

  return (
    <DragCtx.Provider value={api}>
      {children}
      {active && (
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, zIndex: 999 }, ghost]}>
          {active.type === 'ring' ? (
            <View style={{ width: 34, height: 34, marginLeft: -17, marginTop: -17, borderRadius: 17, borderWidth: 3, borderColor: INK, backgroundColor: 'rgba(255,255,255,0.9)' }} />
          ) : (
            <View style={[handBox, { marginLeft: -30, marginTop: -14, backgroundColor: '#fff', paddingHorizontal: 8, paddingVertical: 3, maxWidth: 160 }]}>
              <Text numberOfLines={1} style={{ fontFamily: 'PatrickHand_400Regular', fontSize: 14, color: INK }}>{active.label}</Text>
            </View>
          )}
        </Animated.View>
      )}
    </DragCtx.Provider>
  );
}

export function useDropTarget(id: string, accepts: Payload['type'], onDrop: (p: Payload) => void) {
  const api = useDrag();
  const ref = useRef<any>(null);
  const cb = useRef(onDrop); cb.current = onDrop;
  useEffect(() => api.register(id, { ref, accepts, onDrop: (p) => cb.current(p) }), [api, id, accepts]);
  return ref;
}

/** Tap = onTap. Move > 8px = drag (drops on matching targets). Refuses to be stolen by pan/zoom. */
export function Draggable({ payload, onTap, children, style }: { payload: Payload; onTap?: () => void; children: React.ReactNode; style?: ViewStyle }) {
  const api = useDrag();
  const lock = useContext(ScrollLock);
  const s = useRef({ x: 0, y: 0, dragging: false });
  return (
    <View
      style={style}
      onStartShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => { s.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY, dragging: false }; api.prepare(); lock(true); }}
      onResponderMove={(e) => {
        const { pageX, pageY } = e.nativeEvent;
        if (!s.current.dragging && Math.hypot(pageX - s.current.x, pageY - s.current.y) > 8) { s.current.dragging = true; api.begin(payload); }
        if (s.current.dragging) api.move(pageX, pageY);
      }}
      onResponderRelease={(e) => { lock(false); if (s.current.dragging) api.end(e.nativeEvent.pageX, e.nativeEvent.pageY); else onTap?.(); s.current.dragging = false; }}
      onResponderTerminate={() => { lock(false); if (s.current.dragging) api.cancel(); s.current.dragging = false; }}
    >
      {children}
    </View>
  );
}
