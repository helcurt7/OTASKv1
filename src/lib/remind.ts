import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

const isWeb = Platform.OS === 'web';
const webTimers = new Map<string, ReturnType<typeof setTimeout>>();

/** Optional, off-by-default reminders & timer alerts. Phone: local notifications (work offline, app closed).
 *  Browser: a desktop notification + beep, as long as the tab/app window stays open. */
export function initNotifications() {
  if (isWeb) return;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
    } as any);
  } catch {}
}

/** Short triple beep (Web Audio) so a finished timer is audible in the browser. */
export function webBeep() {
  if (!isWeb) return;
  try {
    const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext; if (!Ctx) return;
    const ctx = new Ctx();
    [0, 0.35, 0.7].forEach((t) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t); g.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.25);
      o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.3);
    });
  } catch {}
}

export async function scheduleReminder(body: string, date: Date, title = 'otask'): Promise<string | null> {
  if (isWeb) {
    try {
      if (typeof Notification === 'undefined') return null;
      if (Notification.permission === 'default') await Notification.requestPermission();
      if (Notification.permission !== 'granted') return null;
      const id = `web:${Date.now()}:${Math.random()}`;
      webTimers.set(id, setTimeout(() => { try { new Notification(title, { body }); } catch {} webTimers.delete(id); }, Math.max(0, date.getTime() - Date.now())));
      return id;
    } catch { return null; }
  }
  try {
    const perm = await Notifications.requestPermissionsAsync();
    if (!perm.granted) return null;
    return await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: true },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date } as any,
    });
  } catch { return null; }
}

export async function cancelReminder(id?: string) {
  if (!id) return;
  if (isWeb) { const t = webTimers.get(id); if (t) clearTimeout(t); webTimers.delete(id); return; }
  try { await Notifications.cancelScheduledNotificationAsync(id); } catch {}
}
