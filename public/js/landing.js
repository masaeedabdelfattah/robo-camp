import { t, pick, lang } from './i18n.js';
import { sb, configured, must, rpc } from './supabase.js';
import { $, $$, esc, fmtDate, setupBanner } from './ui.js';
import { icon } from './icons.js';

// Programme shown before the database is connected; the live one comes from the event_days table.
const FALLBACK = [['robot','مدخل إلى عالم الروبوتكس','Intro to Robotics'],['circuit','الإلكترونيات والدوائر','Electronics & Circuits'],
  ['code','برمجة المتحكمات','Microcontroller Programming'],['sensor','الحساسات','Sensors'],['motor','المحركات والحركة','Motors & Motion'],
  ['build','بناء المشروع','Project Build'],['trophy','يوم المنافسة','Competition Day']]
  .map(([i, a, e], n) => ({ day_no: n + 1, icon: i, title_ar: a, title_en: e }));
let days = FALLBACK, projects = [], settings = null;

$$('[data-icon]').forEach(s => { s.innerHTML = icon(s.dataset.icon); });

function render() {
  $('#days').innerHTML = days.map(d => `
    <article class="tile glass day"><span class="num">${d.day_no}</span><svg class="ico" viewBox="0 0 24 24">${icon(d.icon)}</svg>
      <h3><span class="muted">${esc(t('scan.day', { n: d.day_no }))}</span><br>${esc(pick(d, 'title'))}</h3>
      ${d.event_date ? `<p class="muted">${esc(fmtDate(d.event_date))}</p>` : ''}
      <p>${esc(pick(d, 'desc'))}</p>
      ${pick(d, 'outcome') ? `<p class="outcome"><b>${esc(t('journey.outcome'))}</b>${esc(pick(d, 'outcome'))}</p>` : ''}
    </article>`).join('');
  $('#projects').innerHTML = projects.length
    ? projects.map(p => `<article class="tile glass"><h3>${esc(p.title)}</h3><p class="mono">${esc(p.team)}</p><p>${esc(p.description)}</p></article>`).join('')
    : `<p class="muted">${esc(t('comp.noprojects'))}</p>`;
  $('#prizes').textContent = settings ? pick(settings, 'prizes')
    : (lang === 'ar' ? 'جوائز للفرق الفائزة وشهادات للمتسابقين.' : 'Prizes for winning teams and certificates for competitors.');
  if (!settings) return;
  $('#venue').textContent = pick(settings, 'venue');
  // Only links that were actually configured are shown (no dead buttons).
  const contact = [settings.contact_email && `<a href="mailto:${esc(settings.contact_email)}">${esc(settings.contact_email)}</a>`,
    settings.contact_phone && `<a class="mono" href="tel:${esc(settings.contact_phone)}">${esc(settings.contact_phone)}</a>`].filter(Boolean);
  $('#contact').hidden = !contact.length;
  $('#contact-links').innerHTML = contact.join('<br>');
  const social = ['facebook', 'instagram', 'linkedin'].filter(n => /^https:\/\//.test(settings[`${n}_url`]));
  $('#social').hidden = !social.length;
  $('#social-links').innerHTML = social.map(n => `<a class="btn sm" target="_blank" rel="noopener" href="${esc(settings[`${n}_url`])}">${n}</a>`).join('');
}

async function load() {
  if (!configured) return setupBanner($('main'));
  try {
    const [d, p, s, stats] = await Promise.all([
      sb.from('event_days').select('*').order('day_no').then(must),
      sb.from('projects').select('*').order('created_at').then(must),
      sb.from('event_settings').select('*').single().then(must),
      rpc('public_stats'),
    ]);
    [days, projects, settings] = [d, p, s];
    $$('[data-stat]').forEach(n => { n.textContent = stats[n.dataset.stat]; });
    render();
  } catch (e) { console.error(e); }
}

// Mobile menu
const nav = $('#nav'), btn = $('#menu-btn');
btn.addEventListener('click', () => btn.setAttribute('aria-expanded', nav.classList.toggle('open')));
nav.addEventListener('click', () => { nav.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); });

// Scroll reveal
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .05 });
$$('.reveal').forEach(n => io.observe(n));

// Particle network, paused when the tab is hidden and disabled for reduced motion.
const c = $('#particles'), x = c.getContext('2d');
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  let pts = [];
  const size = () => {
    c.width = innerWidth; c.height = innerHeight;
    pts = Array.from({ length: Math.min(70, innerWidth / 18 | 0) }, () => ({ x: Math.random() * c.width, y: Math.random() * c.height, vx: (Math.random() - .5) * .3, vy: (Math.random() - .5) * .3 }));
  };
  const frame = () => {
    x.clearRect(0, 0, c.width, c.height);
    pts.forEach((p, i) => {
      p.x = (p.x + p.vx + c.width) % c.width; p.y = (p.y + p.vy + c.height) % c.height;
      x.fillStyle = 'rgba(34,211,238,.6)'; x.fillRect(p.x, p.y, 2, 2);
      for (const q of pts.slice(i + 1)) {
        const d = Math.hypot(p.x - q.x, p.y - q.y);
        if (d < 120) { x.strokeStyle = `rgba(139,92,246,${.22 * (1 - d / 120)})`; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(q.x, q.y); x.stroke(); }
      }
    });
    requestAnimationFrame(frame);
  };
  addEventListener('resize', size); size(); frame();
}
document.addEventListener('langchange', render);
render(); load();
