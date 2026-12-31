import { t } from './i18n.js';
import { sb, configured, rpc, errorText } from './supabase.js';
import { $, setupBanner } from './ui.js';

const form = $('#login'), button = $('#submit'), error = $('#form-error');
const wanted = new URLSearchParams(location.search).get('next');
const go = role => location.replace(role === 'admin' && wanted !== 'scanner' ? 'admin.html' : 'scanner.html');

if (!configured) { setupBanner($('main')); button.disabled = true; }
else sb.auth.getSession().then(async ({ data }) => { if (data.session) { const r = await rpc('my_role'); if (r) go(r); } }).catch(console.error);

form.addEventListener('submit', async e => {
  e.preventDefault();
  if (!configured) return;
  button.disabled = true; error.textContent = '';
  try {
    const { error: authError } = await sb.auth.signInWithPassword({ email: form.email.value.trim(), password: form.password.value });
    if (authError) { error.textContent = authError.status === 400 ? t('login.bad') : errorText(authError); return; }
    const role = await rpc('my_role');
    if (!role) { await sb.auth.signOut({ scope: 'local' }); error.textContent = t('login.norole'); return; }
    go(role);
  } catch (err) { error.textContent = errorText(err); }
  finally { button.disabled = false; }
});
