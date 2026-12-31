// Mobile-first check-in scanner. All state lives in the database; this page only displays it.
import { t, locale } from './i18n.js';
import { sb, configured, rpc, errorText } from './supabase.js';
import { $, esc, setupBanner, toast } from './ui.js';
import { requireStaff, signOut, goLogin } from './auth.js';
import { latinDigits } from './validate.js';

const video = $('#video'), toggle = $('#toggle'), torch = $('#torch'), overlay = $('#result');
let scanner, running = false, busy = false, last = { code: '', at: 0 }, summary = null, hideTimer, refreshTimer, online = false;
const recent = [];
const ICONS = {
  success: '<circle cx="26" cy="26" r="23"/><path d="M15 27l8 8 15-17"/>',
  duplicate: '<circle cx="26" cy="26" r="23"/><path d="M26 14v15M26 36v1"/>',
  error: '<circle cx="26" cy="26" r="23"/><path d="M18 18l16 16M34 18L18 34"/>',
};

function paint() {
  $('#count').textContent = summary ? `${summary.day_no ? summary.present : '—'}` : '—';
  $('#day-label').textContent = !summary ? '' : summary.day_no ? t('scan.day', { n: summary.day_no }) : t('scan.noday');
  $('#dot').className = online ? 'on' : '';
  $('#sync-text').textContent = t(online ? 'scan.live' : 'scan.offline');
  toggle.textContent = t(running ? 'scan.stop' : 'scan.start');
  $('#recent').innerHTML = recent.map(r => `<li class="glass"><span>${esc(r.full_name ?? t('scan.invalid'))}<br><small class="mono">${esc(r.member_code ?? '')}</small></span><span class="badge ${r.status === 'success' ? 'ok' : r.status === 'duplicate' ? 'registered' : 'bad'}">${esc(t('scan.' + r.status))}</span></li>`).join('');
}

async function refresh() {
  try { summary = await rpc('today_summary'); paint(); } catch (e) { console.error(e); }
}
const refreshSoon = () => { clearTimeout(refreshTimer); refreshTimer = setTimeout(refresh, 400); };

function beep(ok) {
  navigator.vibrate?.(ok ? 90 : [70, 60, 70]);
  try {
    const a = (beep.ctx ??= new AudioContext()), o = a.createOscillator(), g = a.createGain();
    o.frequency.value = ok ? 880 : 220; g.gain.value = .08; o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + .15);
  } catch { /* sound is optional */ }
}

function show(r) {
  const kind = r.status === 'success' ? 'success' : r.status === 'duplicate' ? 'duplicate' : 'error';
  overlay.className = kind; overlay.hidden = false;
  $('#result-icon').innerHTML = ICONS[kind];
  $('#result-title').textContent = r.message ?? t('scan.' + r.status);
  $('#result-name').textContent = r.full_name ?? '';
  $('#result-code').textContent = r.member_code ?? '';
  $('#result-extra').textContent = r.checked_in_at
    ? `${t('scan.day', { n: r.day_no })} · ${new Date(r.checked_in_at).toLocaleTimeString(locale())}` : '';
  beep(kind === 'success');
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => { overlay.hidden = true; }, kind === 'success' ? 1600 : 2600);
}
overlay.addEventListener('click', () => { overlay.hidden = true; });

async function checkIn(input, manual) {
  if (busy) return false;
  busy = true;
  try {
    const r = await rpc('check_in', { p_input: input, p_manual: manual });
    if (r.present !== undefined && summary) { summary.present = r.present; summary.day_no = r.day_no; }
    recent.unshift(r); recent.length = Math.min(recent.length, 8);
    show(r); paint();
    return true;
  } catch (e) {
    last = { code: '', at: 0 };                       // allow an immediate retry of the same badge
    show({ status: 'invalid', message: errorText(e) });
    return false;
  } finally { busy = false; }
}

function onDecode({ data }) {
  if (busy || !overlay.hidden) return;
  if (data === last.code && Date.now() - last.at < 4000) return;   // same badge still in front of the lens
  last = { code: data, at: Date.now() };
  checkIn(data, false);
}

async function setCamera(on) {
  if (!on) { scanner?.stop(); running = false; torch.hidden = true; torch.setAttribute('aria-pressed', 'false'); return paint(); }
  try {
    scanner ??= new window.QrScanner(video, onDecode, { preferredCamera: 'environment', maxScansPerSecond: 15, returnDetailedScanResult: true });
    await scanner.start(); running = true;
    torch.hidden = !(await scanner.hasFlash());
  } catch (e) { console.warn(e); running = false; toast(t('scan.camfail'), 'bad'); }
  paint();
}

async function init() {
  if (!configured) { setupBanner($('#scanner')); toggle.disabled = true; $('#logout').hidden = true; $('#manual button').disabled = true; return; }
  const role = await requireStaff();
  if (!role) return;
  $('#to-admin').hidden = role !== 'admin';
  await refresh();
  // Realtime keeps every phone's counter in step; polling covers dropped connections.
  sb.channel('scanner').on('postgres_changes', { event: '*', schema: 'public', table: 'attendance' }, refreshSoon)
    .subscribe(status => { online = status === 'SUBSCRIBED' && navigator.onLine; paint(); if (online) refreshSoon(); });
  setInterval(refresh, 30000);
  addEventListener('online', () => { online = true; paint(); refresh(); });
  addEventListener('offline', () => { online = false; paint(); });
}

toggle.addEventListener('click', () => setCamera(!running));
torch.addEventListener('click', async () => { await scanner.toggleFlash(); torch.setAttribute('aria-pressed', scanner.isFlashOn()); });
$('#manual').addEventListener('submit', async e => {
  e.preventDefault();
  const input = $('#code'), value = latinDigits(input.value.trim());
  if (value && await checkIn(value, true)) input.value = '';
});
$('#logout').addEventListener('click', () => signOut().catch(() => goLogin()));
document.addEventListener('visibilitychange', () => {
  if (document.hidden && running) setCamera(false); else if (!document.hidden && configured) refresh();
});
document.addEventListener('langchange', () => { overlay.hidden = true; paint(); });
paint(); init().catch(e => toast(errorText(e), 'bad'));
