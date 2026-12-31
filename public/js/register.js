import { t } from './i18n.js';
import { configured, rpc, errorText } from './supabase.js';
import { $, setupBanner } from './ui.js';
import { rules, cleanPhone } from './validate.js';
import { showCard, cardLink } from './card-view.js';

const form = $('#form'), button = $('#submit'), bad = new Set();
if (!configured) { setupBanner($('main')); button.disabled = true; }

function check(name) {
  const input = form.elements[name], ok = rules[name](input.value);
  ok ? bad.delete(name) : bad.add(name);
  input.setAttribute('aria-invalid', !ok);
  $(`#${name}-err`).textContent = ok ? '' : t(`v.${name}`);
  return ok;
}
form.addEventListener('input', e => { if (bad.has(e.target.name)) check(e.target.name); });
document.addEventListener('langchange', () => { [...bad].forEach(check); $('#form-error').textContent = ''; });

form.addEventListener('submit', async e => {
  e.preventDefault();
  if (!configured) return;
  const invalid = Object.keys(rules).filter(n => !check(n));
  if (invalid.length) return form.elements[invalid[0]].focus();
  const v = Object.fromEntries(new FormData(form));
  button.disabled = true; button.textContent = t('f.sending'); $('#form-error').textContent = '';
  try {
    const member = await rpc('register_member', { p_full_name: v.name, p_email: v.email, p_phone: cleanPhone(v.phone), p_institution: v.inst, p_level: v.level, p_notes: v.notes });
    $('#form-view').hidden = true;
    const heading = $('#card-heading'); heading.dataset.i18n = 'card.success'; heading.textContent = t('card.success');
    history.replaceState(null, '', cardLink(member.qr_token));   // refreshing keeps the card
    await showCard(member);
    scrollTo(0, 0);
  } catch (err) {
    $('#form-error').textContent = errorText(err);
    button.disabled = false; button.textContent = t('f.submit');
  }
});
