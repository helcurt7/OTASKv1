import React, { useState } from 'react';
import { Platform, Pressable, View, ViewStyle } from 'react-native';
import { Text, TextInput } from './primitives';
import { openTyping } from '../lib/typing';
import Svg, { Circle, Line, Polyline, Pattern, Rect, Defs } from 'react-native-svg';
import { Canvas, Group, Path } from '@shopify/react-native-skia';
import { Stroke } from '../types';
import { toPath } from './InkCanvas';

/** Live values (changed from Settings). Components read them at render; the app re-mounts when they change. */
export let INK = '#111111';
export function setInkColor(c: string) { INK = c; }
/** Surface colours for popups — flip with Paper/Cyber mode. */
export let PAPER = '#ffffff', SOFT = '#F3F4F6', RULE = '#E6E6E6', ONINK = '#ffffff', MUTED = '#9CA3AF';
export function setSurface(cyber: boolean) {
  PAPER = cyber ? '#0B1220' : '#ffffff'; SOFT = cyber ? '#16213A' : '#F3F4F6'; RULE = cyber ? '#243049' : '#E6E6E6';
  ONINK = cyber ? '#070B14' : '#ffffff'; MUTED = cyber ? '#64748B' : '#9CA3AF';
}
export let CYAN = '#00F0FF';
export function setCyberAccent(c: string) { CYAN = c; }

/** Hand-drawn border styles (RN can't do elliptical radii, so corners are deliberately uneven). */
export const handBox: ViewStyle = {
  borderWidth: 1.8, get borderColor() { return INK; },
  borderTopLeftRadius: 14, borderTopRightRadius: 5, borderBottomRightRadius: 12, borderBottomLeftRadius: 6,
};
export const handOval: ViewStyle = {
  borderWidth: 1.8, get borderColor() { return INK; }, backgroundColor: '#fff',
  borderTopLeftRadius: 999, borderTopRightRadius: 999, borderBottomRightRadius: 999, borderBottomLeftRadius: 999,
};
export const openBottom: ViewStyle = {
  borderTopWidth: 2, borderLeftWidth: 2, borderRightWidth: 2, get borderColor() { return INK; },
  borderTopLeftRadius: 6, borderTopRightRadius: 9,
};
export const openRight: ViewStyle = {
  borderTopWidth: 2, borderLeftWidth: 2, borderBottomWidth: 2, get borderColor() { return INK; },
  borderTopLeftRadius: 6, borderBottomLeftRadius: 6,
};

/** Ink circle: empty / filled / half. The 'o' of the notebook. */
export function Dot({ on, half, size = 12, onPress }: { on?: boolean; half?: boolean; size?: number; onPress?: () => void }) {
  const body = (
    <View style={{
      width: size, height: size, borderRadius: size, borderWidth: 1.6, borderColor: INK, overflow: 'hidden',
      backgroundColor: on ? INK : '#fff', flexDirection: 'row',
    }}>
      {half && <View style={{ width: '50%', height: '100%', backgroundColor: INK }} />}
    </View>
  );
  if (!onPress) return body;
  return <Pressable onPress={onPress} hitSlop={8}>{body}</Pressable>;
}

export function PaperInput({ placeholder, onAdd, className = '' }: { placeholder: string; onAdd: (t: string) => void; className?: string }) {
  const [v, setV] = useState('');
  // Phones: typing happens in a panel at the top of the screen, so the keyboard never covers it.
  if (Platform.OS !== 'web') {
    return (
      <Pressable onPress={() => openTyping({ title: placeholder.replace(/^\+\s*/, '') || 'Add', placeholder, submitLabel: 'Add', onSubmit: (t) => onAdd(t) })}
        className={`border-b border-dashed border-paper-ink py-0.5 ${className}`}>
        <Text className="font-hand text-[13px]" style={{ color: '#6B7280' }}>{placeholder}</Text>
      </Pressable>
    );
  }
  return (
    <TextInput
      value={v} onChangeText={setV} placeholder={placeholder} placeholderTextColor="#6B7280"
      onSubmitEditing={() => { if (v.trim()) onAdd(v.trim()); setV(''); }} blurOnSubmit={false}
      className={`font-hand text-[13px] text-paper-ink border-b border-dashed border-paper-ink py-0.5 ${className}`}
    />
  );
}

export function CyberInput({ placeholder, onAdd, accent = CYAN, cta = '+' }: { placeholder: string; onAdd: (t: string) => void; accent?: string; cta?: string }) {
  const [v, setV] = useState('');
  const submit = () => { if (v.trim()) onAdd(v.trim()); setV(''); };
  return (
    <View className="flex-row gap-2 items-center">
      <TextInput
        value={v} onChangeText={setV} placeholder={placeholder} placeholderTextColor="#64748B"
        onSubmitEditing={submit} blurOnSubmit={false}
        className="flex-1 bg-cyber-bg border border-cyber-line2 rounded-xl px-3 py-2 text-xs text-white font-cyber"
      />
      <Pressable onPress={submit} style={{ backgroundColor: accent }} className="px-3 py-2 rounded-xl active:scale-95">
        <Text className="font-mono-b text-xs text-cyber-bg">{cta}</Text>
      </Pressable>
    </View>
  );
}

export function Hatch({ w = 300, h = 300 }: { w?: number; h?: number }) {
  return (
    <Svg width="100%" height="100%" style={{ position: 'absolute' }} pointerEvents="none">
      <Defs>
        <Pattern id="h" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
          <Rect width="6" height="6" fill="#fff" fillOpacity={0.88} />
          <Rect width="6" height="3" fill="#E5E7EB" />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#h)" />
    </Svg>
  );
}

export function StickFigure({ icon, color = INK, size = 16 }: { icon: 'stretch' | 'press' | 'lunge'; color?: string; size?: number }) {
  const p = { stroke: color, strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {icon === 'stretch' && (<>
        <Circle cx="12" cy="5" r="2" {...p} /><Line x1="12" y1="7" x2="12" y2="15" {...p} />
        <Polyline points="7 4 12 8 17 4" {...p} /><Polyline points="9 21 12 15 15 21" {...p} />
      </>)}
      {icon === 'press' && (<>
        <Line x1="4" y1="3" x2="20" y2="3" {...p} /><Circle cx="12" cy="8" r="2" {...p} />
        <Line x1="12" y1="10" x2="12" y2="16" {...p} /><Polyline points="8 3 8 9 12 11 16 9 16 3" {...p} />
        <Polyline points="9 22 12 16 15 22" {...p} />
      </>)}
      {icon === 'lunge' && (<>
        <Circle cx="11" cy="5" r="2" {...p} /><Line x1="11" y1="7" x2="11" y2="14" {...p} />
        <Polyline points="7 11 11 9 15 11" {...p} /><Polyline points="11 14 16 15 16 21" {...p} />
        <Polyline points="11 14 7 18 4 21" {...p} />
      </>)}
    </Svg>
  );
}

/** Paper background: lined (default), dotted, grid or plain — 26px rhythm, #E6E6E6. */
export function RuledBg({ height, width = 2000, variant = 'lined' }: { height: number; width?: number; variant?: 'lined' | 'dotted' | 'grid' | 'plain' }) {
  if (variant === 'plain') return null;
  return (
    <Svg pointerEvents="none" width={width} height={height} style={{ position: 'absolute', left: 0, top: 0 }}>
      <Defs>
        <Pattern id="paper" width="26" height="26" patternUnits="userSpaceOnUse">
          {variant === 'lined' && <Line x1="0" y1="25.5" x2="26" y2="25.5" stroke="#E6E6E6" strokeWidth="1" />}
          {variant === 'grid' && (<><Line x1="0" y1="25.5" x2="26" y2="25.5" stroke="#E6E6E6" strokeWidth="1" /><Line x1="25.5" y1="0" x2="25.5" y2="26" stroke="#E6E6E6" strokeWidth="1" /></>)}
          {variant === 'dotted' && <Circle cx="13" cy="13" r="1.3" fill="#C9C9C9" />}
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#paper)" />
    </Svg>
  );
}

/** Read-only miniature of saved pen strokes (task handwriting, gym stick-man). */
export function InkThumb({ strokes, srcW, srcH, w, h, color = INK }: { strokes: Stroke[]; srcW: number; srcH: number; w: number; h: number; color?: string }) {
  const paths = React.useMemo(() => strokes.map((s) => ({ id: s.id, w: s.w, c: s.c, a: s.a, p: toPath(s.pts) })), [strokes]);
  const k = Math.min(w / srcW, h / srcH);
  return (
    <Canvas style={{ width: w, height: h }} pointerEvents="none">
      <Group transform={[{ scale: k }]}>
        {paths.map((x) => <Path key={x.id} path={x.p} style="stroke" strokeWidth={Math.max(x.w, 1.3 / k)} color={x.c && x.c !== '#111111' ? x.c : color} opacity={x.a ?? 1} strokeCap="round" strokeJoin="round" />)}
      </Group>
    </Canvas>
  );
}
