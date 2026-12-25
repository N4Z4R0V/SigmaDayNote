// Obliczenia fragmentów "Zapas" (stock) i "Cykl" (cycle). Same funkcje, bez ekranu.

import { todayISO, addDays, diffDays, shiftDate, parseDate } from './dates.js';

export const FORECAST_KINDS = ['stock', 'cycle'];

export const emptyData = (kind, today = todayISO()) => (kind === 'stock'
  ? { qty: '', unit: '', perDay: '', dose: '1', pack: '', warnDays: '7', auto: false, since: today }
  : { every: '', period: 'months', lastDate: today, everyKm: '', lastKm: '', kmNow: '', kmDate: '', warnDays: '14', warnKm: '500', history: [] });

const num = (v) => (v === '' || v === null || v === undefined || Number.isNaN(Number(v)) ? null : Number(v));
const round = (n) => Math.round(n * 100) / 100;

// Ile zostało dziś. W trybie "samo ubywa" odejmujemy zużycie za minione dni.
export function stockNow(data, today = todayISO()) {
  const qty = num(data.qty);
  if (qty === null) return null;
  const passed = data.auto && data.since ? Math.max(0, -diffDays(data.since, today)) : 0;
  return round(Math.max(0, qty - passed * (num(data.perDay) || 0)));
}

function stockStatus(data, today) {
  const current = stockNow(data, today);
  if (current === null) return null;
  const perDay = num(data.perDay);
  const daysLeft = perDay > 0 ? Math.floor(current / perDay + 1e-9) : null;
  const level = current <= 0 ? 'over' : daysLeft !== null && daysLeft <= (num(data.warnDays) ?? 0) ? 'soon' : 'ok';
  return { level, current, daysLeft, date: daysLeft === null ? '' : addDays(today, daysLeft) };
}

function addInterval(date, count, period) {
  if (period === 'days') return addDays(date, count);
  const day = parseDate(date).getDate();
  let next = date;
  for (let i = 0; i < count; i++) next = shiftDate(next, 'monthly', day);
  return next;
}

function cycleStatus(data, today) {
  const every = Math.min(Math.floor(num(data.every) || 0), 1200);
  const byTime = every > 0 && data.lastDate ? addInterval(data.lastDate, every, data.period) : '';

  const everyKm = num(data.everyKm);
  const lastKm = num(data.lastKm);
  const kmNow = num(data.kmNow);
  const kmLeft = everyKm > 0 && lastKm !== null && kmNow !== null ? Math.round(lastKm + everyKm - kmNow) : null;

  // Ze średniego przebiegu dziennego szacujemy, kiedy skończą się kilometry.
  let byKm = '';
  if (kmLeft !== null && data.kmDate && data.lastDate && kmNow > lastKm) {
    const days = -diffDays(data.lastDate, data.kmDate);
    const rate = days > 0 ? (kmNow - lastKm) / days : 0;
    if (rate > 0) byKm = addDays(data.kmDate, Math.min(3650, Math.max(0, Math.floor(kmLeft / rate))));
  }
  const date = [byTime, byKm].filter(Boolean).sort()[0] || '';
  if (!date && kmLeft === null) return null;

  const daysLeft = date ? diffDays(date, today) : null;
  const over = (daysLeft !== null && daysLeft < 0) || (kmLeft !== null && kmLeft <= 0);
  const soon = (daysLeft !== null && daysLeft <= (num(data.warnDays) ?? 0)) || (kmLeft !== null && kmLeft <= (num(data.warnKm) ?? 0));
  return { level: over ? 'over' : soon ? 'soon' : 'ok', daysLeft, date, kmLeft };
}

export const forecast = (kind, data, today = todayISO()) =>
  (!data || Array.isArray(data) ? null : kind === 'stock' ? stockStatus(data, today) : cycleStatus(data, today));

// Zmiany zwracają nowy obiekt, więc łatwo je cofnąć.
const rebase = (data, qty, today) => ({ ...data, qty: String(round(Math.max(0, qty))), since: today });

export const useStock = (data, today = todayISO()) => rebase(data, (stockNow(data, today) || 0) - (num(data.dose) || 1), today);
export const refillStock = (data, today = todayISO()) => rebase(data, (stockNow(data, today) || 0) + (num(data.pack) || 0), today);
export const setAuto = (data, auto, today = todayISO()) => ({ ...rebase(data, stockNow(data, today) || 0, today), qty: data.qty === '' ? '' : String(stockNow(data, today)), auto });

export function completeCycle(data, today = todayISO()) {
  return {
    ...data, lastDate: today, lastKm: data.kmNow !== '' ? data.kmNow : data.lastKm, kmDate: data.kmNow !== '' ? today : data.kmDate,
    history: [{ date: today, km: data.kmNow }, ...(data.history || [])].slice(0, 50)
  };
}
