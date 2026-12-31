import { $, setupBanner } from './ui.js';
import { configured, rpc, errorText } from './supabase.js';
import { showCard } from './card-view.js';

const token = location.hash.slice(1), msg = $('#card-msg');
const show = key => { msg.hidden = false; msg.dataset.i18n = key; import('./i18n.js').then(i => { msg.textContent = i.t(key); }); };
addEventListener('hashchange', () => location.reload());

async function load() {
  if (!configured) { msg.hidden = true; return setupBanner($('main')); }
  if (!/^[0-9a-f-]{36}$/i.test(token)) return show('card.notfound');
  try {
    const member = await rpc('get_card', { p_token: token });
    if (!member) return show('card.notfound');
    msg.hidden = true; await showCard(member);
  } catch (e) { msg.removeAttribute('data-i18n'); msg.textContent = errorText(e); }
}
load();
