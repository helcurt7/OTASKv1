/** Browser build: same tiny API on top of localStorage (no SQLite wasm / special headers needed). */
const kv = {
  getItemSync: (k: string): string | null => { try { return window.localStorage.getItem(k); } catch { return null; } },
  setItemSync: (k: string, v: string) => { window.localStorage.setItem(k, v); }, // throws when full; the store shows a warning
};
export default kv;
