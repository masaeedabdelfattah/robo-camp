// Admin data: loaded from Supabase, derived numbers computed here.
import { sb, must, fetchAll } from '../supabase.js';

export const db = { members: [], attendance: [], days: [], projects: [], settings: {}, byMember: new Map() };

export async function loadLive() {
  [db.members, db.attendance] = await Promise.all([fetchAll('members', 'member_no'), fetchAll('attendance', 'checked_in_at')]);
  db.byMember = new Map();
  for (const a of db.attendance) {
    if (!db.byMember.has(a.member_id)) db.byMember.set(a.member_id, new Map());
    db.byMember.get(a.member_id).set(a.day_no, a);
  }
}
export async function loadStatic() {
  [db.days, db.projects, db.settings] = await Promise.all([
    sb.from('event_days').select('*').order('day_no').then(must),
    sb.from('projects').select('*').order('created_at').then(must),
    sb.from('event_settings').select('*').single().then(must)]);
}

export const todayISO = () => new Intl.DateTimeFormat('en-CA', { timeZone: db.settings.timezone || 'Africa/Cairo' }).format(new Date());
export const today = () => db.days.find(d => d.event_date === todayISO());
export const active = () => db.members.filter(m => m.status !== 'cancelled');
/** Days that have taken place (today included) — the only ones where "absent" means something. */
export const heldDays = () => db.days.filter(d => (d.event_date && d.event_date <= todayISO()) || db.attendance.some(a => a.day_no === d.day_no)).map(d => d.day_no);
export const completedDays = () => db.days.filter(d => d.event_date && d.event_date < todayISO()).length;
export const recordOf = (memberId, day) => db.byMember.get(memberId)?.get(day);

export function summaryOf(member) {
  const held = heldDays(), records = db.byMember.get(member.id);
  const attended = records?.size ?? 0, inHeld = held.filter(d => records?.has(d)).length;
  return { attended, held: held.length, pct: held.length ? Math.round(inHeld / held.length * 100) : null };
}
export function dayStats() {
  const members = active(), held = heldDays();
  return db.days.map(d => {
    const present = members.filter(m => recordOf(m.id, d.day_no)).length, isHeld = held.includes(d.day_no);
    return { day: d.day_no, held: isHeld, present, absent: isHeld ? members.length - present : 0,
      pct: isHeld && members.length ? Math.round(present / members.length * 100) : null };
  });
}
