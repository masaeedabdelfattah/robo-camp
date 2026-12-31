import { sb, rpc } from './supabase.js';

export const goLogin = () => location.replace(`login.html?next=${location.pathname.includes('admin') ? 'admin' : 'scanner'}`);

/** Returns 'admin' | 'organizer', or redirects to the login page. Data is protected by RLS regardless. */
export async function requireStaff() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { goLogin(); return null; }
  const role = await rpc('my_role');
  if (!role) { await signOut(); return null; }
  sb.auth.onAuthStateChange(event => { if (event === 'SIGNED_OUT') goLogin(); });
  return role;
}

// scope 'local': signing out one phone must NOT sign out the other phones sharing the account.
export async function signOut() { await sb.auth.signOut({ scope: 'local' }); goLogin(); }
