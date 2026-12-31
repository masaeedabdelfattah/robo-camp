// Read-oriented dashboard pages: overview, members, attendance, analytics, reports.
import { t } from '../i18n.js';
import { $, $$, esc, fmtDate, fmtTime } from '../ui.js';
import { db, today, active, heldDays, completedDays, recordOf, summaryOf, dayStats } from './store.js';
import { barChart } from './charts.js';
import { csv, xlsx } from './export.js';
import { membersReport, dailyReport, fullReport, memberReport } from './reports.js';

const COLORS = { present: '#1599bd', absent: '#d9598c' };
export const badge = s => `<span class="badge ${s}">${esc(t('status.' + s))}</span>`;
export const code = m => `<span class="mono">${esc(m.member_code)}</span>`;
const dayName = n => t('scan.day', { n });
const dots = m => { const held = heldDays(); return `<span class="dots" dir="ltr">${db.days.map(d => `<i class="${recordOf(m.id, d.day_no) ? 'on' : held.includes(d.day_no) ? 'off' : ''}" title="${esc(dayName(d.day_no))}"></i>`).join('')}</span>`; };
const pctText = v => (v === null ? '—' : `${v}%`);
export const table = (heads, rows) => `<div class="table glass"><table><thead><tr>${heads.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${
  rows.join('') || `<tr><td colspan="${heads.length}" class="muted">${esc(t('empty'))}</td></tr>`}</tbody></table></div>`;
const cell = (label, html) => `<td data-label="${esc(label)}">${html}</td>`;
const th = k => esc(t(k));
const noDates = () => (db.days.some(d => d.event_date) ? '' : `<p class="setup glass">${th('s.nodates')} <a href="#settings">${th('admin.settings')}</a></p>`);

function statChart() {
  const s = dayStats();
  return `<section class="glass card"><h2>${th('chart.perday')}</h2>${barChart(s.map(d => dayName(d.day)),
    [{ name: t('present'), color: COLORS.present, values: s.map(d => d.present) }, { name: t('absent'), color: COLORS.absent, values: s.map(d => d.absent) }])}</section>`;
}

export function overview(view) {
  const members = active(), day = today(), present = day ? members.filter(m => recordOf(m.id, day.day_no)).length : 0;
  const kpi = [['k.total', members.length], ['k.present', day ? present : '—'], ['k.absent', day ? members.length - present : '—'],
    ['k.pct', day && members.length ? `${Math.round(present / members.length * 100)}%` : '—'], ['k.records', db.attendance.length], ['k.done', `${completedDays()} / 7`]];
  const levels = ['high_school', 'stem', 'university', 'graduate', 'other'];
  const max = Math.max(1, ...levels.map(l => members.filter(m => m.academic_level === l).length));
  view.innerHTML = `${noDates()}<div class="kpis">${kpi.map(([k, v]) => `<div class="glass"><span>${th(k)}</span><strong>${v}</strong></div>`).join('')}</div>
    ${statChart()}<section class="glass card"><h2>${th('chart.levels')}</h2>${levels.map(l => {
      const n = members.filter(m => m.academic_level === l).length;
      return `<div class="hbar"><span>${th('level.' + l)}</span><div><i style="width:${n / max * 100}%"></i></div><b>${n}</b></div>`;
    }).join('')}</section>`;
}

const match = (m, q) => !q || `${m.full_name} ${m.member_code} ${m.email} ${m.phone}`.toLowerCase().includes(q.toLowerCase());
const state = { q: '', status: '', level: '', sort: 'member_no', dir: 1, page: 0, day: null, show: 'all', aq: '', method: '' };
const options = (list, current, label) => list.map(v => `<option value="${v}"${String(v) === String(current) ? ' selected' : ''}>${esc(label(v))}</option>`).join('');

export function members(view) {
  view.innerHTML = `<div class="filters"><input id="q" type="search" value="${esc(state.q)}" placeholder="${th('search')}" aria-label="${th('search')}">
    <select id="f-status" aria-label="${th('col.status')}"><option value="">${th('col.status')}: ${th('filter.all')}</option>${options(['registered', 'confirmed', 'cancelled'], state.status, v => t('status.' + v))}</select>
    <select id="f-level" aria-label="${th('f.level')}"><option value="">${th('f.level')}: ${th('filter.all')}</option>${options(['high_school', 'stem', 'university', 'graduate', 'other'], state.level, v => t('level.' + v))}</select>
    <button class="btn" id="exp">${th('export.members')}</button></div><div id="list"></div>`;
  const filtered = () => {
    const val = m => (state.sort === 'attendance' ? summaryOf(m).attended : m[state.sort]);
    return db.members.filter(m => match(m, state.q) && (!state.status || m.status === state.status) && (!state.level || m.academic_level === state.level))
      .sort((a, b) => state.dir * (typeof val(a) === 'number' ? val(a) - val(b) : String(val(a)).localeCompare(String(val(b)))));
  };
  const draw = () => {
    const rows = filtered(), size = 50, pages = Math.max(1, Math.ceil(rows.length / size));
    state.page = Math.min(state.page, pages - 1);
    const cols = [['member_no', 'card.id'], ['full_name', 'f.name'], ['email', 'f.email'], ['phone', 'f.phone'], ['created_at', 'col.date'], ['attendance', 'col.summary'], ['status', 'col.status']];
    $('#list').innerHTML = table(
      [...cols.map(([k, l]) => `<button data-sort="${k}">${th(l)} ${state.sort === k ? (state.dir > 0 ? '▲' : '▼') : ''}</button>`), th('col.actions')],
      rows.slice(state.page * size, (state.page + 1) * size).map(m => `<tr>${cell(t('card.id'), code(m))}${cell(t('f.name'), esc(m.full_name))}${cell(t('f.email'), `<bdi>${esc(m.email)}</bdi>`)}${cell(t('f.phone'), `<bdi dir="ltr">${esc(m.phone)}</bdi>`)}${cell(t('col.date'), esc(fmtDate(m.created_at)))}${cell(t('col.summary'), `${dots(m)} ${summaryOf(m).attended}/7`)}${cell(t('col.status'), badge(m.status))}${cell(t('col.actions'), `<a class="btn sm" href="#member/${m.id}">${th('view')}</a> <button class="btn sm" data-edit="${m.id}">${th('edit')}</button>`)}</tr>`)) +
      `<div class="row pager"><button class="btn sm" data-page="-1" ${state.page ? '' : 'disabled'}>${th('prev')}</button><span>${state.page + 1} ${th('of')} ${pages} (${rows.length})</span><button class="btn sm" data-page="1" ${state.page < pages - 1 ? '' : 'disabled'}>${th('next')}</button></div>`;
  };
  $('#q').oninput = e => { state.q = e.target.value; state.page = 0; draw(); };
  $('#f-status').onchange = e => { state.status = e.target.value; state.page = 0; draw(); };
  $('#f-level').onchange = e => { state.level = e.target.value; state.page = 0; draw(); };
  $('#exp').onclick = () => csv('members', membersReport(filtered()));
  $('#list').onclick = e => {
    const sort = e.target.closest('[data-sort]')?.dataset.sort, page = e.target.closest('[data-page]')?.dataset.page;
    if (sort) { state.dir = state.sort === sort ? -state.dir : 1; state.sort = sort; draw(); }
    if (page) { state.page += Number(page); draw(); }
  };
  draw();
}

export function attendance(view) {
  state.day ??= today()?.day_no ?? heldDays().at(-1) ?? 1;
  view.innerHTML = `${noDates()}<div class="filters">
    <select id="day" aria-label="${th('col.day')}">${options(db.days.map(d => d.day_no), state.day, dayName)}</select>
    <input id="q" type="search" value="${esc(state.aq)}" placeholder="${th('search')}" aria-label="${th('search')}">
    <select id="show" aria-label="${th('col.status')}">${options(['all', 'present', 'absent'], state.show, v => t(v === 'all' ? 'filter.all' : v))}</select>
    <select id="method" aria-label="${th('col.method')}"><option value="">${th('col.method')}: ${th('filter.all')}</option>${options(['qr', 'manual', 'admin'], state.method, v => t('method.' + v))}</select></div><div id="list"></div>`;
  const draw = () => {
    const day = Number(state.day), members = active(), held = heldDays().includes(day);
    const present = members.filter(m => recordOf(m.id, day)).length;
    const rows = members.filter(m => {
      const r = recordOf(m.id, day);
      return match(m, state.aq) && (state.show === 'all' || (state.show === 'present' ? r : !r && held)) && (!state.method || r?.method === state.method);
    });
    $('#list').innerHTML = `<p class="row"><span class="badge ok">${th('present')}: ${present}</span><span class="badge bad">${th('absent')}: ${held ? members.length - present : '—'}</span></p>` +
      table([th('card.id'), th('f.name'), th('col.status'), th('col.time'), th('col.method'), th('col.actions')], rows.map(m => {
        const r = recordOf(m.id, day);
        return `<tr>${cell(t('card.id'), code(m))}${cell(t('f.name'), `<a href="#member/${m.id}">${esc(m.full_name)}</a>`)}${cell(t('col.status'), `<span class="badge ${r ? 'ok' : held ? 'bad' : 'muted'}">${th(r ? 'present' : held ? 'absent' : 'upcoming')}</span>`)}${cell(t('col.time'), r ? esc(fmtTime(r.checked_in_at)) : '—')}${cell(t('col.method'), r ? th('method.' + r.method) : '—')}${cell(t('col.actions'), `<button class="btn sm ${r ? 'danger' : ''}" data-att="${m.id}" data-day="${day}" data-present="${!r}">${th(r ? 'm.unmark' : 'm.mark')}</button>`)}</tr>`;
      }));
  };
  $('#day').onchange = e => { state.day = e.target.value; draw(); };
  $('#q').oninput = e => { state.aq = e.target.value; draw(); };
  $('#show').onchange = e => { state.show = e.target.value; draw(); };
  $('#method').onchange = e => { state.method = e.target.value; draw(); };
  draw();
}

export function analytics(view) {
  const members = active(), held = heldDays();
  const all = members.filter(m => db.days.every(d => recordOf(m.id, d.day_no)));
  const low = held.length ? members.filter(m => summaryOf(m).pct < 50) : [];
  const list = arr => arr.length ? `<ul class="people">${arr.map(m => `<li><a href="#member/${m.id}">${esc(m.full_name)}</a> ${code(m)} <b>${summaryOf(m).attended}/7</b></li>`).join('')}</ul>` : `<p class="muted">${th('an.none')}</p>`;
  view.innerHTML = `${statChart()}${table([th('col.day'), th('present'), th('absent'), th('col.pct')], dayStats().map(d =>
      `<tr>${cell(t('col.day'), esc(dayName(d.day)))}${cell(t('present'), d.held ? d.present : '—')}${cell(t('absent'), d.held ? d.absent : '—')}${cell(t('col.pct'), pctText(d.pct))}</tr>`))}
    <div class="two"><section class="glass card"><h2>${th('an.all')} (${all.length})</h2>${list(all)}</section>
    <section class="glass card"><h2>${th('an.low')} (${low.length})</h2>${list(low)}</section></div>`;
}

export function reports(view) {
  const buttons = id => `<div class="row"><button class="btn sm" data-report="${id}" data-format="csv">CSV</button><button class="btn sm" data-report="${id}" data-format="xlsx">Excel</button></div>`;
  view.innerHTML = `<div class="two">
    <section class="glass card"><h2>${th('r.members')}</h2>${buttons('members')}</section>
    <section class="glass card"><h2>${th('r.daily')}</h2><select id="r-day" aria-label="${th('col.day')}">${options(db.days.map(d => d.day_no), today()?.day_no ?? 1, dayName)}</select>${buttons('daily')}</section>
    <section class="glass card"><h2>${th('r.full')}</h2>${buttons('full')}</section>
    <section class="glass card"><h2>${th('r.one')}</h2><select id="r-member" aria-label="${th('r.pick')}">${db.members.map(m => `<option value="${m.id}">${esc(m.member_code)} — ${esc(m.full_name)}</option>`).join('')}</select>${db.members.length ? buttons('one') : `<p class="muted">${th('empty')}</p>`}</section></div>`;
  $$('[data-report]', view).forEach(b => { b.onclick = () => {
    const kind = b.dataset.report, save = b.dataset.format === 'csv' ? csv : xlsx;
    if (kind === 'members') save('members', membersReport(db.members));
    if (kind === 'daily') { const d = Number($('#r-day').value); save(`attendance-day-${d}`, dailyReport(d)); }
    if (kind === 'full') save('attendance-7-days', fullReport());
    if (kind === 'one') { const m = db.members.find(x => x.id === $('#r-member').value); save(`${m.member_code}-attendance`, memberReport(m)); }
  }; });
}
