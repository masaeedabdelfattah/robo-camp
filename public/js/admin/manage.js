// Pages that change data: member profile, member editor, settings.
import { t, pick } from '../i18n.js';
import { sb, must, rpc, errorText } from '../supabase.js';
import { $, $$, esc, fmtDate, fmtTime, toast } from '../ui.js';
import { db, loadLive, loadStatic, recordOf, summaryOf, heldDays } from './store.js';
import { badge, code, table } from './views.js';
import { drawCard, savePNG, savePDF } from '../card.js';
import { cardLink } from '../card-view.js';
import { csv, xlsx } from './export.js';
import { memberReport } from './reports.js';
import { cleanPhone, rules } from '../validate.js';

const th = k => esc(t(k));

export async function setAttendance(member, day, present, redraw) {
  if (!present && !confirm(t('m.confirm'))) return;
  try { await rpc('set_attendance', { p_member: member, p_day: Number(day), p_present: present }); await loadLive(); redraw(); toast(t('saved')); }
  catch (e) { toast(errorText(e), 'bad'); }
}

export function profile(view, id) {
  const m = db.members.find(x => x.id === id);
  if (!m) { view.innerHTML = `<p class="muted">${th('empty')}</p>`; return; }
  const s = summaryOf(m), held = heldDays();
  const info = [['f.email', m.email], ['f.phone', m.phone], ['f.inst', m.institution], ['f.level', t('level.' + m.academic_level)],
    ['col.date', fmtDate(m.created_at)], ['m.competing', m.competing ? '✓' : '—'], ['f.notes', m.notes || '—']];
  view.innerHTML = `<div class="row"><a class="btn sm" href="#members">${th('back')}</a><button class="btn sm" data-edit="${m.id}">${th('edit')}</button></div>
  <div class="two"><section class="glass card"><h2>${esc(m.full_name)}</h2><p>${code(m)} ${badge(m.status)}</p>
    <h3>${th('m.personal')}</h3><dl>${info.map(([k, v]) => `<dt>${th(k)}</dt><dd><bdi>${esc(v)}</bdi></dd>`).join('')}</dl>
    <div class="row"><div class="mini"><span>${th('m.total')}</span><strong>${s.attended} / 7</strong></div><div class="mini"><span>${th('col.pct')}</span><strong>${s.pct === null ? '—' : s.pct + '%'}</strong></div></div></section>
  <section class="glass card center"><canvas id="pcard" width="720" height="1120"></canvas>
    <div class="row"><button class="btn sm" id="png">${th('card.png')}</button><button class="btn sm" id="pdf">${th('card.pdf')}</button><button class="btn sm" id="link">${th('card.link')}</button></div></section></div>
  <h2>${th('m.history')}</h2>
  ${table([th('col.day'), th('col.status'), th('col.time'), th('col.method'), th('col.actions')], db.days.map(d => {
    const r = recordOf(m.id, d.day_no), isHeld = held.includes(d.day_no);
    return `<tr><td data-label="${th('col.day')}">${esc(t('scan.day', { n: d.day_no }))} — ${esc(pick(d, 'title'))}</td><td data-label="${th('col.status')}"><span class="badge ${r ? 'ok' : isHeld ? 'bad' : 'muted'}">${th(r ? 'present' : isHeld ? 'absent' : 'upcoming')}</span></td><td data-label="${th('col.time')}">${r ? esc(fmtTime(r.checked_in_at)) : '—'}</td><td data-label="${th('col.method')}">${r ? th('method.' + r.method) : '—'}</td><td data-label="${th('col.actions')}"><button class="btn sm ${r ? 'danger' : ''}" data-att="${m.id}" data-day="${d.day_no}" data-present="${!r}">${th(r ? 'm.unmark' : 'm.mark')}</button></td></tr>`;
  }))}
  <div class="row"><button class="btn sm" id="r-csv">CSV</button><button class="btn sm" id="r-xlsx">Excel</button></div>`;
  const canvas = $('#pcard'); drawCard(canvas, m);
  $('#png').onclick = () => savePNG(canvas, m);
  $('#pdf').onclick = () => savePDF(canvas, m);
  $('#link').onclick = async () => { const l = cardLink(m.qr_token); try { await navigator.clipboard.writeText(l); toast(t('card.copied')); } catch { prompt(t('card.link'), l); } };
  $('#r-csv').onclick = () => csv(`${m.member_code}-attendance`, memberReport(m));
  $('#r-xlsx').onclick = () => xlsx(`${m.member_code}-attendance`, memberReport(m));
}

export function editMember(id, redraw) {
  const m = db.members.find(x => x.id === id), dlg = $('#modal');
  const input = (n, l, type = 'text') => `<div class="field"><label for="e-${n}">${th(l)}</label><input id="e-${n}" name="${n}" type="${type}" value="${esc(m[n])}"></div>`;
  const select = (n, l, list, prefix) => `<div class="field"><label for="e-${n}">${th(l)}</label><select id="e-${n}" name="${n}">${list.map(v => `<option value="${v}"${m[n] === v ? ' selected' : ''}>${th(prefix + v)}</option>`).join('')}</select></div>`;
  dlg.innerHTML = `<form><h2>${th('edit')} — ${code(m)}</h2>${input('full_name', 'f.name')}${input('email', 'f.email', 'email')}${input('phone', 'f.phone', 'tel')}${input('institution', 'f.inst')}
    ${select('academic_level', 'f.level', ['high_school', 'stem', 'university', 'graduate', 'other'], 'level.')}${select('status', 'col.status', ['registered', 'confirmed', 'cancelled'], 'status.')}
    ${input('notes', 'f.notes')}<label class="check"><input type="checkbox" name="competing" ${m.competing ? 'checked' : ''}> ${th('m.competing')}</label>
    <p class="form-error" role="alert"></p><div class="row"><button class="btn primary">${th('save')}</button><button class="btn" type="button" id="x">${th('cancel')}</button></div></form>`;
  $('#x', dlg).onclick = () => dlg.close();
  $('form', dlg).onsubmit = async e => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.target)), error = $('.form-error', dlg);
    const failed = [['name', v.full_name], ['email', v.email], ['phone', v.phone], ['inst', v.institution]].find(([r, value]) => !rules[r](value));
    if (failed) { error.textContent = t('v.' + failed[0]); return; }
    try {
      must(await sb.from('members').update({ ...v, phone: cleanPhone(v.phone), notes: v.notes || null, competing: Boolean(v.competing) }).eq('id', id).select('id').single());
      await loadLive(); dlg.close(); redraw(); toast(t('saved'));
    } catch (err) { error.textContent = String(err.message).includes('members_email_unique') ? t('err.EMAIL_EXISTS') : errorText(err); }
  };
  dlg.showModal();
}

export function settings(view) {
  const s = db.settings;
  const input = (name, label, value, type = 'text', id = name) => `<div class="field"><label for="${id}">${th(label)}</label><input id="${id}" name="${name}" type="${type}" value="${esc(value)}"></div>`;
  view.innerHTML = `
  <form id="ev" class="glass card"><h2>${th('s.event')}</h2><div class="two">
    ${input('timezone', 's.tz', s.timezone)}${input('contact_email', 's.email', s.contact_email, 'email')}${input('contact_phone', 's.phone', s.contact_phone, 'tel')}
    ${input('venue_ar', 's.venue_ar', s.venue_ar)}${input('venue_en', 's.venue_en', s.venue_en)}${input('prizes_ar', 's.prizes_ar', s.prizes_ar)}${input('prizes_en', 's.prizes_en', s.prizes_en)}
    ${['facebook', 'instagram', 'linkedin'].map(n => `<div class="field"><label for="${n}_url">${n}</label><input id="${n}_url" name="${n}_url" type="url" placeholder="https://" value="${esc(s[n + '_url'])}"></div>`).join('')}</div>
    <label class="check"><input type="checkbox" name="registration_open" ${s.registration_open ? 'checked' : ''}> ${th('s.open')}</label><button class="btn primary">${th('save')}</button></form>
  <section class="glass card"><h2>${th('s.schedule')}</h2>
    <div class="row"><label for="start">${th('s.start')}</label><input id="start" type="date" class="auto"><button class="btn sm" id="fill">${th('s.fill')}</button></div>
    <form id="days">${db.days.map(d => `<details><summary>${esc(t('scan.day', { n: d.day_no }))} — ${esc(pick(d, 'title'))} <span class="muted">${esc(d.event_date ?? '—')}</span></summary><div class="two" data-day="${d.day_no}">
      ${input('event_date', 's.date', d.event_date ?? '', 'date', `date-${d.day_no}`)}${['title_ar', 'title_en', 'desc_ar', 'desc_en', 'outcome_ar', 'outcome_en'].map(f => input(f, 's.' + f.replace('outcome', 'out'), d[f], 'text', `${f}-${d.day_no}`)).join('')}</div></details>`).join('')}
    <button class="btn primary">${th('save')}</button></form></section>
  <section class="glass card"><h2>${th('s.projects')}</h2>
    <form id="proj" class="two">${input('title', 's.ptitle', '')}${input('team', 's.pteam', '')}${input('description', 's.pdesc', '')}<div class="field"><button class="btn">${th('add')}</button></div></form>
    ${table([th('s.ptitle'), th('s.pteam'), th('s.pdesc'), th('col.actions')], db.projects.map(p => `<tr><td>${esc(p.title)}</td><td>${esc(p.team)}</td><td>${esc(p.description)}</td><td><button class="btn sm danger" data-del="${p.id}">${th('delete')}</button></td></tr>`))}</section>`;

  const run = async (fn, redraw = true) => {
    try { await fn(); await loadStatic(); if (redraw) settings(view); toast(t('saved')); }
    catch (e) { toast(/unique|duplicate/i.test(e.message) ? t('s.dupdate') : errorText(e), 'bad'); }
  };
  $('#ev').onsubmit = e => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.target)); v.registration_open = Boolean(v.registration_open);
    run(async () => must(await sb.from('event_settings').update(v).eq('id', true)));
  };
  $('#fill').onclick = () => {
    const start = $('#start').value; if (!start) return $('#start').focus();
    $$('[data-day]', view).forEach(box => { const d = new Date(`${start}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + Number(box.dataset.day) - 1); $('[name=event_date]', box).value = d.toISOString().slice(0, 10); });
    $('#days').requestSubmit();
  };
  $('#days').onsubmit = e => {
    e.preventDefault();
    const rows = $$('[data-day]', view).map(box => {
      const row = Object.fromEntries($$('input', box).map(i => [i.name, i.value.trim()]));
      return { ...row, day_no: Number(box.dataset.day), event_date: row.event_date || null };
    });
    const dates = rows.map(r => r.event_date).filter(Boolean);
    if (new Set(dates).size !== dates.length) return toast(t('s.dupdate'), 'bad');
    run(async () => {
      // Clear dates first so shifting the whole week never trips the unique-date rule midway.
      must(await sb.from('event_days').update({ event_date: null }).gte('day_no', 1));
      for (const { day_no, ...row } of rows) must(await sb.from('event_days').update(row).eq('day_no', day_no));
    });
  };
  $('#proj').onsubmit = e => { e.preventDefault(); run(async () => must(await sb.from('projects').insert(Object.fromEntries(new FormData(e.target))))); };
  $$('[data-del]', view).forEach(b => { b.onclick = () => { if (confirm(`${t('delete')}?`)) run(async () => must(await sb.from('projects').delete().eq('id', b.dataset.del))); }; });
}
