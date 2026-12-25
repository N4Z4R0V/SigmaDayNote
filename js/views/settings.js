// Ustawienia: język, waluta, powiadomienia, kopie zapasowe.

import { ask } from '../ui/picker.js';
import { on } from '../core/actions.js';
import { html } from '../core/dom.js';
import { t, LOCALES, getLang, setLang } from '../core/i18n.js';
import { state, commit, replaceState, freshState } from '../core/store.js';
import { addSampleData } from '../data/sample.js';
import { exportBackup, readBackup, applyBackup, shareBackup, canShareBackup } from '../services/backup.js';
import { sendToDrive, restoreFromDrive, clientId, lastSync, isConnected, loadGoogle } from '../services/drive.js';
import { GOOGLE_CLIENT_ID } from '../config.js';
import { requestPermission } from '../services/notifications.js';
import { toast } from '../ui/toast.js';
import { clearMedia } from '../services/media.js';
import { icon } from '../ui/icons.js';
import { formatDate } from '../core/dates.js';
import { rerender } from '../ui/app.js';

const CURRENCIES = ['PLN', 'UAH', 'EUR', 'USD', 'GBP'];

// Czy przeglądarka obiecała nie usuwać danych przy braku miejsca (null = jeszcze nie wiemy).
let persisted = null;
function checkPersisted() {
  navigator.storage?.persisted?.().then((value) => {
    if (value !== persisted) { persisted = value; rerender(); }
  });
}

// Przycisk "Zainstaluj" pokazujemy, gdy przeglądarka na to pozwala.
let installPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; });

function drivePanel() {
  const id = clientId();
  if (id) loadGoogle().catch(() => {}); // wcześniej, żeby okno logowania otworzyło się od razu
  const synced = lastSync();
  return html`<div class="meta-panel">
    <div class="meta-panel-title"><span class="inline-item">${icon('cloud_upload')} ${t('drive.title')}</span></div>
    <p class="hint">${t(id ? 'drive.hint' : 'drive.setup')}</p>
    ${GOOGLE_CLIENT_ID ? '' : html`<input class="form-input mt-2" id="driveClient" placeholder="….apps.googleusercontent.com" value="${state.settings.googleClientId || ''}" aria-label="${t('drive.clientId')}" data-change="drive.client">`}
    ${id ? html`
      <p class="hint mt-2">${t('drive.last')}: <b>${synced ? `${formatDate(synced.slice(0, 10))} ${new Date(synced).toTimeString().slice(0, 5)}` : t('settings.never')}</b>${isConnected() ? ` · ${t('drive.connected')}` : ''}</p>
      <button type="button" class="icon-pill-btn accent full" data-action="drive.send">${icon('cloud_upload')} ${t('drive.send')}</button>
      <button type="button" class="icon-pill-btn full mt-1.5" data-action="drive.restore">${icon('file_download')} ${t('drive.restore')}</button>` : ''}
  </div>`;
}

async function withDrive(action, done) {
  try {
    if (await action()) toast(t(done));
  } catch (err) {
    console.error(err);
    toast(t(err.message === 'offline' ? 'drive.offline' : 'drive.error'));
  }
  rerender();
}

on('drive.client', (el) => { state.settings.googleClientId = el.value.trim(); commit(); });
on('drive.send', () => withDrive(sendToDrive, 'drive.sent'));
on('drive.restore', () => withDrive(restoreFromDrive, 'settings.imported'));
on('settings.share', () => shareBackup().then(rerender).catch((err) => { if (err.name !== 'AbortError') toast(t('drive.error')); }));
on('settings.install', async () => {
  const prompt = installPrompt;
  installPrompt = null;
  await prompt?.prompt();
  rerender();
});

export const settingsView = {
  id: 'settings',
  icon: 'settings',
  titleKey: 'settings.title',
  inNav: false,
  render() {
    checkPersisted();
    return html`<div class="content">
      <div class="meta-panel">
        <label class="form-label" for="setLang">${icon('language')} ${t('settings.language')}</label>
        <select class="form-select" id="setLang" data-change="settings.lang">
          ${Object.entries(LOCALES).map(([code, l]) => html`<option value="${code}" ${getLang() === code ? 'selected' : ''}>${l.meta.name}</option>`)}
        </select>
        <label class="form-label" for="setCurrency" style="margin-top:10px">${icon('payments')} ${t('settings.currency')}</label>
        <select class="form-select" id="setCurrency" data-change="settings.currency">
          ${CURRENCIES.map((c) => html`<option ${state.settings.currency === c ? 'selected' : ''}>${c}</option>`)}
        </select>
      </div>
      <div class="meta-panel">
        <div class="meta-panel-title"><span class="inline-item">${icon('notifications')} ${t('settings.notifications')}</span></div>
        <p class="hint">${t('settings.notifyHint')}</p>
        <button type="button" class="icon-pill-btn full" data-action="settings.notify">${t('settings.enableNotify')}</button>
      </div>
      <div class="meta-panel">
        <div class="meta-panel-title"><span class="inline-item">${icon('save')} ${t('settings.backup')}</span></div>
        <p class="hint">${t('settings.backupHint')}</p>
        <p class="hint">${t('settings.lastBackup')}: <b>${state.settings.lastBackupAt ? formatDate(state.settings.lastBackupAt) : t('settings.never')}</b></p>
        ${persisted === null ? '' : html`<p class="hint">${t(persisted ? 'settings.persistOn' : 'settings.persistOff')}</p>`}
        <button type="button" class="icon-pill-btn full" data-action="settings.export">${icon('file_upload')} ${t('settings.export')}</button>
        ${canShareBackup() ? html`<button type="button" class="icon-pill-btn full" style="margin-top:6px" data-action="settings.share">${icon('share')} ${t('settings.share')}</button>` : ''}
        <label class="icon-pill-btn full" style="margin-top:6px">
          ${icon('file_download')} ${t('settings.import')}
          <input type="file" accept=".json,.txt,application/json,text/plain" data-change="settings.import" hidden>
        </label>
      </div>
      ${drivePanel()}
      <div class="meta-panel">
        <div class="meta-panel-title"><span class="inline-item">${icon('folder_copy')} ${t('settings.builder')}</span></div>
        <p class="hint">${t('settings.builderHint')}</p>
        <button type="button" class="icon-pill-btn full" data-action="app.go" data-view="databases">${t('settings.builderOpen')}</button>
      </div>
      <div class="meta-panel">
        ${installPrompt ? html`<button type="button" class="icon-pill-btn accent full mb-1.5" data-action="settings.install">${icon('file_download')} ${t('settings.install')}</button>` : ''}
        <button type="button" class="icon-pill-btn full" data-action="settings.sample">${icon('auto_awesome')} ${t('settings.sample')}</button>
        <button type="button" class="icon-pill-btn danger full" style="margin-top:6px" data-action="settings.reset">${icon('restart_alt')} ${t('settings.reset')}</button>
      </div>
    </div>`;
  }
};

on('settings.lang', (el) => { state.settings.lang = el.value; setLang(el.value); commit(); });
on('settings.currency', (el) => { state.settings.currency = el.value; commit(); });
on('settings.notify', async () => toast(t(`notify.${await requestPermission()}`)));
on('settings.export', () => exportBackup());
on('settings.import', async (el) => {
  const file = el.files[0];
  el.value = '';
  if (!file) return;
  try {
    const backup = await readBackup(file);
    if (!(await ask(t('confirm.import', { records: backup.data.records.length, reminders: backup.data.reminders.length })))) return;
    await applyBackup(backup);
    toast(t('settings.imported'));
  } catch (err) {
    console.error(err);
    toast(t('settings.importError'));
  }
});
on('settings.sample', () => {
  if (!addSampleData(state)) return toast(t('settings.sampleExists'));
  commit();
  toast(t('settings.sampleAdded'));
});
on('settings.reset', async () => {
  if (!(await ask(t('confirm.reset')))) return;
  const { lang, currency, wide } = state.settings;
  replaceState(freshState({ lang, currency, wide }));
  clearMedia().catch(console.error);
});
