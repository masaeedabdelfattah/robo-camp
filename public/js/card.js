// Draws the membership card on a canvas, so PNG/PDF downloads match the screen exactly.
import { t, lang } from './i18n.js';
import { download } from './ui.js';

export const qrPayload = token => `RB1:${token}`;

export function drawQR(ctx, text, x, y, size) {
  const qr = window.qrcode(0, 'M'); qr.addData(text); qr.make();
  const n = qr.getModuleCount(), quiet = 3, cell = Math.floor(size / (n + quiet * 2)), pad = (size - cell * n) / 2;
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(x, y, size, size, 28); ctx.fill();
  ctx.fillStyle = '#090817';
  for (let r = 0; r < n; r++) for (let col = 0; col < n; col++)
    if (qr.isDark(r, col)) ctx.fillRect(Math.round(x + pad + col * cell), Math.round(y + pad + r * cell), cell, cell);
}

export async function drawCard(canvas, m) {
  await Promise.all(['800 40px Cairo', '400 28px Cairo', '800 40px Orbitron', '600 30px Orbitron']
    .map(f => document.fonts.load(f, 'ABC أبج')));
  const c = canvas.getContext('2d'), W = canvas.width, H = canvas.height, mid = W / 2;
  const bg = c.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#1c1548'); bg.addColorStop(.55, '#0d0b22'); bg.addColorStop(1, '#0a2740');
  c.fillStyle = bg; c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(139,92,246,.14)'; c.lineWidth = 1;
  for (let i = 0; i < H; i += 40) { c.beginPath(); c.moveTo(0, i); c.lineTo(W, i); c.moveTo(i, 0); c.lineTo(i, H); c.stroke(); }
  const line = c.createLinearGradient(0, 0, W, 0); line.addColorStop(0, '#8B5CF6'); line.addColorStop(1, '#22D3EE');
  c.fillStyle = line; c.fillRect(0, 0, W, 14); c.fillRect(0, H - 14, W, 14);

  const text = (s, y, font, color = '#F8FAFC', dir = lang === 'ar' ? 'rtl' : 'ltr') => {
    c.font = font; c.fillStyle = color; c.textAlign = 'center'; c.direction = dir; c.fillText(s, mid, y, W - 70);
  };
  text('ROBO CAMP', 100, '800 54px Orbitron', '#F8FAFC', 'ltr');
  text(t('hero.title'), 152, '600 28px Cairo', '#22D3EE');
  text(m.full_name, 250, '800 46px Cairo', '#F8FAFC', /[\u0600-\u06FF]/.test(m.full_name) ? 'rtl' : 'ltr');
  text(t('card.id'), 302, '400 24px Cairo', '#A9A7C7');
  text(m.member_code, 356, '800 46px Orbitron', '#c4b5fd', 'ltr');
  drawQR(c, qrPayload(m.qr_token), mid - 240, 400, 480);
  text(`${t('card.status')}: ${t('status.' + m.status)}`, 956, '600 30px Cairo', m.status === 'cancelled' ? '#FB7185' : '#34D399');
  text(t('card.foot'), 1040, '400 24px Cairo', '#A9A7C7');
}

export const savePNG = (canvas, m) => canvas.toBlob(b => download(`${m.member_code}.png`, b), 'image/png');
export function savePDF(canvas, m) {
  const pdf = new window.jspdf.jsPDF({ unit: 'mm', format: [90, 140] });
  pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, 90, 140);
  pdf.save(`${m.member_code}.pdf`);
}
