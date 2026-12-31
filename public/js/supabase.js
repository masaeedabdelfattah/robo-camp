import { t } from './i18n.js';
const { SUPABASE_URL: url, SUPABASE_ANON_KEY: key } = window.ENV ?? {};
export const configured = Boolean(url && key);
export const sb = configured ? window.supabase.createClient(url, key) : null;

/** Unwrap a Supabase response or throw. */
export function must({ data, error }) { if (error) throw error; return data; }
export const rpc = async (name, args) => must(await sb.rpc(name, args));

/** Map any error to a translated, user-safe message. */
export function errorText(err) {
  const msg = String(err?.message ?? err);
  const code = ['EMAIL_EXISTS', 'REGISTRATION_CLOSED', 'INVALID_INPUT', 'NOT_AUTHORIZED'].find(c => msg.includes(c));
  if (code) return t(`err.${code}`);
  if (/fetch|network|load failed/i.test(msg)) return t('err.network');
  console.error(err);
  return t('err.generic');
}

/** Read every row of a table (the API returns at most 1000 per request). */
export async function fetchAll(table, order) {
  const rows = [], size = 1000;
  for (let from = 0; ; from += size) {
    const page = must(await sb.from(table).select('*').order(order).order('id').range(from, from + size - 1));
    rows.push(...page);
    if (page.length < size) return rows;
  }
}
