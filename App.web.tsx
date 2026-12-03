import React, { useEffect } from 'react';
import { Text, View } from 'react-native';
import { WithSkiaWeb } from '@shopify/react-native-skia/lib/module/web';

/** Browser entry: load Skia's WebAssembly first, then the real app. Also registers the offline service worker + install manifest. */
/** Folder the app is served from: '' at a site root, '/repo' on GitHub Pages. */
const BASE = new URL('.', location.href).pathname.replace(/\/$/, '');

export default function App() {
  useEffect(() => {
    try {
      if (!document.querySelector('link[rel=manifest]')) {
        const l = document.createElement('link'); l.rel = 'manifest'; l.href = `${BASE}/manifest.webmanifest`; document.head.appendChild(l);
      }
      document.title = 'otask';
      // desktop: dragging must move things, not select text; the page itself never scrolls
      const st = document.createElement('style');
      st.textContent = 'html,body,#root{height:100%;overflow:hidden;overscroll-behavior:none}*{-webkit-user-select:none;user-select:none}input,textarea{-webkit-user-select:text;user-select:text}';
      document.head.appendChild(st);
      if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register(`${BASE}/sw.js`).catch(() => {});
    } catch {}
  }, []);
  return (
    <WithSkiaWeb
      getComponent={() => import('./src/Root')}
      opts={{ locateFile: (file: string) => `${BASE}/${file}` }}
      fallback={<View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 16 }}>Loading otask…</Text></View>}
    />
  );
}
