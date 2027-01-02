// accountText.js — how account events, devices and plans read in the console.
// Shared by the user sheet (pages/Users.jsx) and the Account activity tab.
import { CATEGORIES } from '../../constants.js';

export const ROLE_LABEL = { student: 'Student', teacher: 'Teacher', admin: 'Admin' };
export const METHOD_LABEL = { password: 'Password', google: 'Google', 'magic-link': 'Email link' };
export const CAT_LABEL = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label]));

export const ACTION_LABEL = {
  password_reset:    'Password reset',
  signed_out_all:    'Signed out everywhere',
  signed_out_device: 'Signed out a device',
  account_updated:   'Account edited',
  account_deleted:   'Account deleted',
};
const FIELD_LABEL = { full_name: 'name', email: 'email', phone: 'phone', role: 'role', approval_status: 'approval', church_id: 'church' };

/** One line of detail under an account event. */
export function describeEvent(e) {
  const d = e.detail || {};
  if (e.action === 'password_reset') {
    const bits = [d.generated ? 'Temporary password generated' : 'Password set by an admin'];
    if (d.temporary) bits.push('expires in 72 hours');
    if (d.emailed) bits.push('emailed to the user');
    if (d.signed_out_devices) bits.push(`${d.signed_out_devices} device(s) signed out`);
    return bits.join(', ');
  }
  if (e.action === 'signed_out_all') return `${d.devices || 0} device(s)`;
  if (e.action === 'signed_out_device') return d.device || '';
  if (e.action === 'account_updated') {
    if (d.removed_from_church) return 'Removed from the church';
    const bits = ['Changed ' + (d.fields || []).map((f) => FIELD_LABEL[f] || f).join(', ')];
    if (d.from) bits.push(`email ${d.from} to ${d.to}`);
    if (d.role) bits.push(`role ${d.role[0]} to ${d.role[1]}`);
    if (d.teacher_email_sent === true) bits.push('approval email sent');
    if (d.teacher_email_sent === false) bits.push('approval email failed');
    return bits.join(', ');
  }
  if (e.action === 'account_deleted') return [d.name, d.role].filter(Boolean).join(', ');
  return '';
}

/** A friendly device name from a session's User-Agent-ish label. */
export function deviceName(label) {
  const s = String(label || '');
  if (/okhttp|android/i.test(s)) return 'Android phone (Gospelar app)';
  if (/iphone|ipad|cfnetwork|darwin/i.test(s)) return 'iPhone or iPad (Gospelar app)';
  if (/mozilla|chrome|safari|firefox|edg/i.test(s)) return 'Web browser';
  return s || 'Unknown device';
}

/** A temporary password's state, or null when the user set their own. */
export function tempPassword(expires) {
  if (!expires) return null;
  const left = new Date(expires).getTime() - Date.now();
  return left > 0
    ? { tone: 'warning', label: `Temporary, ${Math.ceil(left / 3600e3)} h left` }
    : { tone: 'neutral', label: 'Temporary, expired' };
}

/** What a user has paid for, from a /api/admin/users row. */
export function planOf(u) {
  if (!u) return null;
  if (u.is_trial) return { tone: 'info', label: 'Free trial' };
  if (u.plan_type === 'all') return { tone: 'success', label: 'Premium' };
  if (u.plan_type && u.plan_type.startsWith('book_')) return { tone: 'neutral', label: 'Book purchase' };
  return null;
}
