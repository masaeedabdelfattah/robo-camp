import ar from './locales/ar.js';
import en from './locales/en.js';
const dicts = { ar, en };
const read = () => { try { return localStorage.getItem('lang'); } catch { return null; } };
export let lang = read() === 'en' ? 'en' : 'ar';   // Arabic is the default

export const t = (key, vars = {}) =>
  (dicts[lang][key] ?? key).replace(/\{(\w+)\}/g, (_, v) => vars[v] ?? '');
export const locale = () => (lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB');
export const pick = (row, field) => row?.[`${field}_${lang}`] ?? '';

/** Translate static markup. Attributes: data-i18n (text), data-i18n-ph, data-i18n-label. */
export function apply(root = document) {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  root.querySelectorAll('[data-i18n]').forEach(n => { n.textContent = t(n.dataset.i18n); });
  root.querySelectorAll('[data-i18n-ph]').forEach(n => { n.placeholder = t(n.dataset.i18nPh); });
  root.querySelectorAll('[data-i18n-label]').forEach(n => n.setAttribute('aria-label', t(n.dataset.i18nLabel)));
}
/** Switch language in place (no reload); dynamic views listen for "langchange". */
export function setLang(next) {
  lang = next;
  try { localStorage.setItem('lang', next); } catch { /* private mode */ }
  apply();
  document.dispatchEvent(new CustomEvent('langchange'));
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-lang-toggle]')) setLang(lang === 'ar' ? 'en' : 'ar');
});
apply();
