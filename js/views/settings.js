// Ustawienia: język, waluta, powiadomienia, kopie zapasowe.

import { on } from '../core/actions.js';
import { html } from '../core/dom.js';
import { t, LOCALES, getLang, setLang } from '../core/i18n.js';
import { state, commit, replaceState, freshState } from '../core/store.js';
import { addSampleData } from '../data/sample.js';
import { exportBackup, readBackup } from '../services/backup.js';
import { requestPermission } from '../services/notifications.js';
import { toast } from '../ui/toast.js';

const CURRENCIES = ['PLN', 'UAH', 'EUR', 'USD', 'GBP'];

export const settingsView = {
  id: 'settings',
  icon: '⚙️',
  titleKey: 'settings.title',
  inNav: false,
  render() {
    return html`<div class="content">
      <div class="meta-panel">
        <label class="form-label" for="setLang">🌐 ${t('settings.language')}</label>
        <select class="form-select" id="setLang" data-change="settings.lang">
          ${Object.entries(LOCALES).map(([code, l]) => html`<option value="${code}" ${getLang() === code ? 'selected' : ''}>${l.meta.name}</option>`)}
        </select>
        <label class="form-label" for="setCurrency" style="margin-top:10px">💱 ${t('settings.currency')}</label>
        <select class="form-select" id="setCurrency" data-change="settings.currency">
          ${CURRENCIES.map((c) => html`<option ${state.settings.currency === c ? 'selected' : ''}>${c}</option>`)}
        </select>
      </div>
      <div class="meta-panel">
        <div class="meta-panel-title">🔔 ${t('settings.notifications')}</div>
        <p class="hint">${t('settings.notifyHint')}</p>
        <button type="button" class="icon-pill-btn block" data-action="settings.notify">${t('settings.enableNotify')}</button>
      </div>
      <div class="meta-panel">
        <div class="meta-panel-title">💾 ${t('settings.backup')}</div>
        <p class="hint">${t('settings.backupHint')}</p>
        <button type="button" class="icon-pill-btn block" data-action="settings.export">📤 ${t('settings.export')}</button>
        <label class="icon-pill-btn block" style="display:block; text-align:center; margin-top:6px">
          📥 ${t('settings.import')}
          <input type="file" accept=".json,application/json" data-change="settings.import" hidden>
        </label>
      </div>
      <div class="meta-panel">
        <button type="button" class="icon-pill-btn block" data-action="settings.sample">✨ ${t('settings.sample')}</button>
        <button type="button" class="icon-pill-btn danger block" style="margin-top:6px" data-action="settings.reset">↺ ${t('settings.reset')}</button>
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
    const data = await readBackup(file);
    if (!confirm(t('confirm.import', { records: data.records.length, reminders: data.reminders.length }))) return;
    await replaceState(data);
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
on('settings.reset', () => {
  if (!confirm(t('confirm.reset'))) return;
  replaceState(freshState(state.settings));
});
