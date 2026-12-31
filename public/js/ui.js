import { t, locale } from './i18n.js';
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fmtDate = d => (d ? new Intl.DateTimeFormat(locale(), { dateStyle: 'medium' }).format(new Date(d)) : '—');
export const fmtTime = d => (d ? new Intl.DateTimeFormat(locale(), { dateStyle: 'medium', timeStyle: 'medium' }).format(new Date(d)) : '—');

export function toast(message, kind = 'ok') {
  let box = $('#toasts');
  if (!box) { box = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'toasts' })); box.setAttribute('role', 'status'); }
  const n = box.appendChild(Object.assign(document.createElement('div'), { className: `toast ${kind}`, textContent: message }));
  setTimeout(() => n.remove(), 3500);
}

/** Visible "not connected" state instead of pretending the backend works. */
export function setupBanner(target) {
  target.insertAdjacentHTML('afterbegin',
    `<div class="setup glass" role="alert"><strong data-i18n="setup.title">${esc(t('setup.title'))}</strong>
     <p data-i18n="setup.text">${esc(t('setup.text'))}</p></div>`);
}

export function download(name, blob) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
