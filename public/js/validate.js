// Client-side validation (the database re-checks everything).
export const latinDigits = s => s.replace(/[\u0660-\u0669\u06F0-\u06F9]/g, d => String(d.charCodeAt(0) % 16));
export const cleanPhone = s => latinDigits(s).replace(/[\s\-()]/g, '');
export const rules = {
  name: v => v.trim().length >= 3 && v.trim().length <= 80,
  email: v => /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(v.trim()) && v.length <= 120,
  phone: v => /^\+?[0-9]{8,15}$/.test(cleanPhone(v)),
  inst: v => v.trim().length >= 2 && v.trim().length <= 120,
  level: v => v !== '',
};
