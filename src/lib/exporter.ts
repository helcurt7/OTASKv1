import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as Print from 'expo-print';
import { iso } from './dates';
import { notify } from './dialog';

const isWeb = Platform.OS === 'web';

/** Browser: trigger a normal file download. */
function webDownload(name: string, content: string, mime: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

async function share(uri: string, mime: string, title: string) {
  if (!(await Sharing.isAvailableAsync())) return notify('Sharing not available', 'This device cannot open the share sheet.');
  await Sharing.shareAsync(uri, { mimeType: mime, dialogTitle: title });
}

/** Phone: cache file + share sheet (Files / Drive / iCloud…). Desktop browser: downloads the file. */
export async function shareTextFile(name: string, content: string, mime: string): Promise<boolean> {
  try {
    if (isWeb) { webDownload(name, content, mime); return true; }
    const f = new File(Paths.cache, name);
    f.create({ overwrite: true });
    await f.write(content);
    await share(f.uri, mime, name);
    return true;
  } catch (e) { notify('Export failed', String(e)); return false; }
}

/** Phone: makes a PDF file. Desktop browser: opens the print dialog (choose "Save as PDF"). */
export async function sharePdf(html: string, title: string): Promise<boolean> {
  try {
    if (isWeb) { await Print.printAsync({ html }); return true; }
    const { uri } = await Print.printToFileAsync({ html });
    await share(uri, 'application/pdf', title);
    return true;
  } catch (e) { notify('Export failed', String(e)); return false; }
}

export const backupName = () => `otask-backup-${iso(new Date())}.json`;
export const shareBackup = (json: string) => shareTextFile(backupName(), json, 'application/json');

export async function readTextFile(uri: string): Promise<string> {
  if (isWeb) return (await fetch(uri)).text();
  return new File(uri).text();
}
