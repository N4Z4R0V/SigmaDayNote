// Synchronizacja z Dyskiem Google. Kopia leży w ukrytym folderze aplikacji
// (appDataFolder) — aplikacja nie widzi innych plików użytkownika.
// Dostęp daje Google Identity Services: token żyje około godziny, tylko w pamięci.

import { state, subscribe } from '../core/store.js';
import { t } from '../core/i18n.js';
import { formatDate } from '../core/dates.js';
import { GOOGLE_CLIENT_ID } from '../config.js';
import { buildBackup, readBackup, applyBackup, backedUp } from './backup.js';
import { ask } from '../ui/picker.js';
import { toast } from '../ui/toast.js';

const SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const API = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const NAME = 'sigmadaynote-backup.json';
const META = 'sigmadaynote-drive'; // tylko to urządzenie, nie trafia do kopii
const AUTO_DELAY = 15000;

let token = null; // { value, expires }
let timer = null;

export const clientId = () => GOOGLE_CLIENT_ID || state.settings.googleClientId || '';
export const isConnected = () => !!token && token.expires > Date.now();

const readMeta = () => { try { return JSON.parse(localStorage.getItem(META)) || {}; } catch { return {}; } };
const writeMeta = (meta) => localStorage.setItem(META, JSON.stringify(meta));
export const lastSync = () => readMeta().syncedAt || '';

// Czy od ostatniej synchronizacji coś się zmieniło.
const signature = () => {
  const text = JSON.stringify([state.schemas, state.fragments, state.records, state.reminders, state.settings.lang, state.settings.currency]);
  let hash = 0;
  for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) | 0;
  return `${text.length}:${hash}`;
};

// Skrypt Google ładujemy dopiero, gdy ktoś korzysta z Dysku.
let loading = null;
export function loadGoogle() {
  loading ||= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.onload = resolve;
    script.onerror = () => { loading = null; script.remove(); reject(new Error('offline')); };
    document.head.append(script);
  });
  return loading;
}

export async function connect() {
  if (isConnected()) return;
  await loadGoogle();
  await new Promise((resolve, reject) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId(),
      scope: SCOPE,
      callback: (res) => {
        if (res.error) return reject(new Error(res.error));
        token = { value: res.access_token, expires: Date.now() + (Number(res.expires_in) - 60) * 1000 };
        resolve();
      },
      error_callback: (err) => reject(new Error(err.type))
    });
    client.requestAccessToken({ prompt: '' });
  });
}

async function call(url, options = {}) {
  const response = await fetch(url, { ...options, headers: { ...options.headers, Authorization: `Bearer ${token.value}` } });
  if (response.status === 401) token = null;
  if (!response.ok) throw new Error(`Drive ${response.status}`);
  return response;
}

async function findRemote() {
  const query = new URLSearchParams({ spaces: 'appDataFolder', q: `name='${NAME}'`, fields: 'files(id,modifiedTime)', orderBy: 'modifiedTime desc' });
  return (await (await call(`${API}?${query}`)).json()).files[0] || null;
}

// Wysyłka "resumable" przyjmuje też duże kopie ze zdjęciami.
async function upload(remote) {
  const sig = signature();
  const text = await buildBackup();
  const start = await call(`${UPLOAD}${remote ? `/${remote.id}` : ''}?uploadType=resumable&fields=id,modifiedTime`, {
    method: remote ? 'PATCH' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(remote ? {} : { name: NAME, parents: ['appDataFolder'] })
  });
  const saved = await (await call(start.headers.get('Location'), {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: text
  })).json();
  writeMeta({ remoteTime: saved.modifiedTime, syncedAt: new Date().toISOString(), sig });
  backedUp();
}

const when = (iso) => `${formatDate(iso.slice(0, 10))} ${new Date(iso).toTimeString().slice(0, 5)}`;

export async function sendToDrive() {
  await connect();
  const remote = await findRemote();
  // Na Dysku leży coś, czego ten telefon nie zna — pytamy, zanim nadpiszemy.
  if (remote && remote.modifiedTime !== readMeta().remoteTime
    && !(await ask(t('drive.overwrite', { date: when(remote.modifiedTime) })))) return false;
  await upload(remote);
  return true;
}

export async function restoreFromDrive() {
  await connect();
  const remote = await findRemote();
  if (!remote) { toast(t('drive.empty')); return false; }
  const backup = await readBackup(await (await call(`${API}/${remote.id}?alt=media`)).blob());
  const question = `${t('drive.copyFrom', { date: when(remote.modifiedTime) })} ${t('confirm.import', { records: backup.data.records.length, reminders: backup.data.reminders.length })}`;
  if (!(await ask(question))) return false;
  await applyBackup(backup);
  writeMeta({ remoteTime: remote.modifiedTime, syncedAt: new Date().toISOString(), sig: signature() });
  return true;
}

// Po zmianie danych (gdy jesteśmy połączeni) wysyłamy kopię sami. Tylko po tym,
// jak użytkownik choć raz wysłał lub przywrócił dane — nowy, pusty telefon
// nie może nadpisać kopii.
async function autoSync() {
  const meta = readMeta();
  if (!isConnected() || !meta.remoteTime || meta.sig === signature()) return;
  try {
    const remote = await findRemote();
    if (remote && remote.modifiedTime !== meta.remoteTime) return toast(t('drive.conflict'));
    await upload(remote);
  } catch (err) {
    console.error(err);
    toast(t('drive.error'));
  }
}

export function startDriveSync() {
  subscribe(() => {
    clearTimeout(timer);
    timer = setTimeout(autoSync, AUTO_DELAY);
  });
}
