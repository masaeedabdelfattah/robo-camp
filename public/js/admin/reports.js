// Report rows (first row = headers) in the current language.
import { t } from '../i18n.js';
import { fmtDate, fmtTime } from '../ui.js';
import { db, active, heldDays, recordOf, summaryOf } from './store.js';

const state = (memberId, day) => (recordOf(memberId, day) ? t('present') : heldDays().includes(day) ? t('absent') : t('upcoming'));

export const membersReport = list => [
  [t('card.id'), t('f.name'), t('f.email'), t('f.phone'), t('f.inst'), t('f.level'), t('col.status'), t('col.date'), t('m.total'), t('f.notes')],
  ...list.map(m => [m.member_code, m.full_name, m.email, m.phone, m.institution, t('level.' + m.academic_level), t('status.' + m.status), fmtDate(m.created_at), summaryOf(m).attended, m.notes ?? ''])];

export const dailyReport = day => [
  [t('card.id'), t('f.name'), t('col.day'), t('col.status'), t('col.time'), t('col.method')],
  ...active().map(m => { const r = recordOf(m.id, day); return [m.member_code, m.full_name, day, state(m.id, day), r ? fmtTime(r.checked_in_at) : '', r ? t('method.' + r.method) : '']; })];

export const fullReport = () => [
  [t('card.id'), t('f.name'), ...db.days.map(d => t('scan.day', { n: d.day_no })), t('m.total'), t('col.pct')],
  ...active().map(m => { const s = summaryOf(m); return [m.member_code, m.full_name, ...db.days.map(d => state(m.id, d.day_no)), s.attended, s.pct === null ? '' : `${s.pct}%`]; })];

export const memberReport = m => [
  [t('card.id'), t('f.name'), t('col.day'), t('s.date'), t('col.status'), t('col.time'), t('col.method')],
  ...db.days.map(d => { const r = recordOf(m.id, d.day_no); return [m.member_code, m.full_name, d.day_no, d.event_date ? fmtDate(d.event_date) : '', state(m.id, d.day_no), r ? fmtTime(r.checked_in_at) : '', r ? t('method.' + r.method) : '']; })];
