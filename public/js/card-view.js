import { $, toast } from './ui.js';
import { t } from './i18n.js';
import { drawCard, savePNG, savePDF } from './card.js';

export const cardLink = token => new URL(`card.html#${token}`, location.href).href;   // token stays out of server logs

export async function showCard(member) {
  const canvas = $('#card');
  $('#card-view').hidden = false;
  await drawCard(canvas, member);
  $('#dl-png').onclick = () => savePNG(canvas, member);
  $('#dl-pdf').onclick = () => savePDF(canvas, member);
  $('#copy-link').onclick = async () => {
    const link = cardLink(member.qr_token);
    try { await navigator.clipboard.writeText(link); toast(t('card.copied')); } catch { prompt(t('card.link'), link); }
  };
  document.addEventListener('langchange', () => drawCard(canvas, member));
}
