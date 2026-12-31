// Small SVG bar chart: thin bars, rounded ends, 2px gap, legend, hover/focus tooltip, mirrored in RTL.
import { t, lang } from '../i18n.js';
import { esc } from '../ui.js';

export function barChart(labels, series) {
  const W = 700, H = 270, L = 40, B = 28, T = 20, rtl = lang === 'ar';
  const max = Math.max(4, ...series.flatMap(s => s.values)), top = Math.ceil(max / 4) * 4;
  const slot = (W - L * 2) / labels.length, bw = Math.min(24, (slot - 12) / series.length - 2);
  const y = v => T + (H - T - B) * (1 - v / top);
  let out = '';
  for (let i = 0; i <= 4; i++) {
    const v = top / 4 * i;
    out += `<line x1="${L}" x2="${W - L}" y1="${y(v)}" y2="${y(v)}" class="gl"/><text x="${rtl ? W - L + 8 : L - 8}" y="${y(v) + 4}" text-anchor="middle">${v}</text>`;
  }
  labels.forEach((label, i) => {
    const pos = rtl ? labels.length - 1 - i : i, cx = L + slot * pos + slot / 2;
    const width = series.length * bw + (series.length - 1) * 2;
    series.forEach((s, j) => {
      const k = rtl ? series.length - 1 - j : j, x = cx - width / 2 + k * (bw + 2), v = s.values[i];
      const h = H - B - y(v), r = Math.min(4, h);
      if (v > 0) out += `<path fill="${s.color}" d="M${x} ${H - B}v${-(h - r)}q0 ${-r} ${r} ${-r}h${bw - 2 * r}q${r} 0 ${r} ${r}v${h - r}z"/>`;
      if (j === 0 && v > 0) out += `<text x="${x + bw / 2}" y="${y(v) - 6}" text-anchor="middle" class="val">${v}</text>`;
      out += `<rect x="${x - 1}" y="${T}" width="${bw + 2}" height="${H - B - T}" fill="transparent" tabindex="0"><title>${esc(label)} — ${esc(s.name)}: ${v}</title></rect>`;
    });
    out += `<text x="${cx}" y="${H - 8}" text-anchor="middle">${esc(label)}</text>`;
  });
  const legend = series.length > 1 ? `<div class="legend">${series.map(s => `<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join('')}</div>` : '';
  return `${legend}<div class="chart"><svg viewBox="0 0 ${W} ${H}" direction="ltr" role="img" aria-label="${esc(t('chart.perday'))}">${out}</svg></div>`;
}
