// Router, session guard and realtime synchronisation for the dashboard.
import { t } from '../i18n.js';
import { sb, configured, errorText } from '../supabase.js';
import { $, esc, setupBanner } from '../ui.js';
import { requireStaff, signOut, goLogin } from '../auth.js';
import { loadLive, loadStatic } from './store.js';
import * as views from './views.js';
import { profile, editMember, settings, setAttendance } from './manage.js';

const view = $('#view'), side = $('#side'), menu = $('#menu-btn');
const routes = { overview: views.overview, members: views.members, attendance: views.attendance, analytics: views.analytics, reports: views.reports, settings, member: profile };
let ready = false, online = false, timer;

const current = () => { const [name, arg] = location.hash.slice(1).split('/'); return routes[name] ? [name, arg] : ['overview']; };

function render() {
  const [name, arg] = current();
  $('#page-title').textContent = t(name === 'member' ? 'm.personal' : `admin.${name}`);
  document.querySelectorAll('[data-route]').forEach(a => a.classList.toggle('on', a.dataset.route === (name === 'member' ? 'members' : name)));
  $('#dot').className = online ? 'on' : '';
  $('#sync-text').textContent = t(online ? 'scan.live' : 'scan.offline');
  if (ready) routes[name](view, arg);
}

/** Refresh after a realtime event without wiping a form or an open control. */
function live() {
  clearTimeout(timer);
  timer = setTimeout(async () => {
    try {
      await loadLive();
      const busy = view.contains(document.activeElement) && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
      if (current()[0] !== 'settings' && !busy && !$('#modal').open) render(); else if (busy) live();
    } catch (e) { console.error(e); }
  }, 800);
}

function closeMenu() { side.classList.remove('open'); menu.setAttribute('aria-expanded', 'false'); }
menu.onclick = () => menu.setAttribute('aria-expanded', side.classList.toggle('open'));
side.addEventListener('click', e => { if (e.target.closest('a')) closeMenu(); });
view.addEventListener('click', e => {
  const edit = e.target.closest('[data-edit]'), att = e.target.closest('[data-att]');
  if (edit) editMember(edit.dataset.edit, render);
  if (att) setAttendance(att.dataset.att, att.dataset.day, att.dataset.present === 'true', render);
});
addEventListener('hashchange', () => { closeMenu(); scrollTo(0, 0); render(); });
document.addEventListener('langchange', () => { $('#modal').close(); render(); });
$('#logout').onclick = () => signOut().catch(() => goLogin());

async function init() {
  if (!configured) { view.innerHTML = ''; setupBanner(view); $('#logout').hidden = true; return render(); }
  const role = await requireStaff();
  if (!role) return;
  if (role !== 'admin') { view.innerHTML = `<p class="setup glass">${esc(t('admin.only'))} <a href="scanner.html">${esc(t('admin.scanner'))}</a></p>`; return; }
  await Promise.all([loadStatic(), loadLive()]);
  ready = true; render();
  sb.channel('admin')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'attendance' }, live)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'members' }, live)
    .subscribe(status => { online = status === 'SUBSCRIBED'; $('#dot').className = online ? 'on' : ''; $('#sync-text').textContent = t(online ? 'scan.live' : 'scan.offline'); if (online) live(); });
  setInterval(live, 60000);
}
init().catch(e => {
  view.innerHTML = `<p class="setup glass">${esc(errorText(e))}</p><button class="btn">${esc(t('retry'))}</button>`;
  $('button', view).onclick = () => location.reload();
});
