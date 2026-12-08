/* =========================================================
   Thealight – public site renderer
   Loads /api/public and renders each page. All user content is
   HTML-escaped; URLs are validated before use.
   ========================================================= */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = u => { u = String(u || '').trim(); return /^(https?:\/\/|mailto:|tel:|\/|[\w\-./]+\.html|#)/i.test(u) && !/^javascript:/i.test(u) ? u : ''; };
const paras = t => String(t || '').split(/\n{2,}/).map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) document.documentElement.classList.add('reduced');
const page = document.body.dataset.page;
const qs = new URLSearchParams(location.search);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_L = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const parts = d => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ''); return m ? { y: +m[1], m: +m[2] - 1, d: +m[3] } : null; };
const longDate = d => { const p = parts(d); return p ? `${p.d} ${MONTHS_L[p.m]} ${p.y}` : ''; };
const today = () => { const t = new Date(); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
const isPast = e => e.date && e.date < today();

const ICON = {
  arrow: '<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  left: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  right: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
  pin: '<svg viewBox="0 0 24 24"><path d="M12 22s7-6.200 7-12a7 7 0 1 0-14 0c0 5.800 7 12 7 12z"/><circle cx="12" cy="10" r="2.500"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  cal: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  mail: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 7l9 6 9-6"/></svg>',
  phone: '<svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>',
  fb: '<svg viewBox="0 0 24 24"><path d="M14 8h2V4h-3a4 4 0 0 0-4 4v2H7v4h2v8h4v-8h2.500l.5-4h-3V8.500A.5.5 0 0 1 14 8z"/></svg>',
  yt: '<svg viewBox="0 0 24 24"><rect x="2.500" y="5.500" width="19" height="13" rx="4"/><path d="M10 9.500v5l4.500-2.500z"/></svg>',
  ig: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.500" cy="6.500" r=".6"/></svg>',
  wa: '<svg viewBox="0 0 24 24"><path d="M3 21l1.600-4.600A8.500 8.500 0 1 1 8 19.400L3 21z"/><path d="M9 9c0 3 3 6 6 6l1-2-2-1-1 .8c-1-.4-1.800-1.200-2.200-2.200L11.600 10l-1-2z"/></svg>',
};

/* ---------- data ---------- */
let D;
async function load() {
  const r = await fetch('/api/public', { cache: 'no-store' });
  if (!r.ok) throw new Error('Could not load site data');
  D = await r.json();
}

/* ---------- shared pieces ---------- */
const NAV = [['index.html', 'Home', 'home'], ['about.html', 'About', 'about'], ['productions.html', 'Productions', 'productions'],
  ['events.html', 'News & Events', 'events'], ['gallery.html', 'Gallery', 'gallery'], ['team.html', 'Team', 'team'], ['contact.html', 'Contact', 'contact']];

function renderRibbon() {
  const items = D.ribbon;
  const host = $('#ribbon');
  if (!items.length) { host.remove(); return; }
  const one = items.map(i => {
    const u = safeUrl(i.link);
    return (u ? `<a href="${esc(u)}">` : '<span class="it">') + `<i></i>${esc(i.text)}` + (u ? '</a>' : '</span>');
  }).join('');
  // repeat the set so the loop is seamless
  let set = one; while (set.length < 1400 && set.length > 0 && set.split('<i>').length < 14) set += one;
  host.className = 'ribbon';
  host.setAttribute('aria-label', 'Announcements');
  host.innerHTML = `<div class="ribbon-track"><div class="ribbon-set">${set}</div><div class="ribbon-set" aria-hidden="true">${set}</div></div>`;
  const dur = Math.max(25, Math.round($('.ribbon-set', host).scrollWidth / 70));
  $('.ribbon-track', host).style.animationDuration = dur + 's';
}

function renderHeader() {
  const s = D.settings;
  const host = $('#site-header');
  host.className = 'site-header';
  host.innerHTML = `<div class="wrap nav">
    <a class="brand" href="index.html" aria-label="${esc(s.siteName)} home">${s.logo ? `<img src="${esc(s.logo)}" alt="">` : ''}<b>${esc(s.siteName || 'Thealight')}</b></a>
    <button class="burger" aria-label="Open menu" aria-expanded="false"><span></span><span></span><span></span></button>
    <nav class="nav-links" id="navlinks" aria-label="Main">
      ${NAV.map(([h, t, k]) => `<a href="${h}" ${k === page ? 'aria-current="page"' : ''}>${t}</a>`).join('')}
      <a href="#support" class="cta" data-support>Support us</a>
    </nav></div>`;
  const b = $('.burger', host);
  b.addEventListener('click', () => {
    const open = document.documentElement.classList.toggle('menu-open');
    b.setAttribute('aria-expanded', open);
    document.body.style.overflow = open ? 'hidden' : '';
  });
  $$('#navlinks a', host).forEach(a => a.addEventListener('click', () => { document.documentElement.classList.remove('menu-open'); document.body.style.overflow = ''; }));
  addEventListener('scroll', () => host.classList.toggle('scrolled', scrollY > 8), { passive: true });
}

function socialLinks(s) {
  const o = s.social || {};
  const l = [['facebook', 'fb', 'Facebook'], ['youtube', 'yt', 'YouTube'], ['instagram', 'ig', 'Instagram'], ['whatsapp', 'wa', 'WhatsApp']]
    .filter(([k]) => safeUrl(o[k])).map(([k, ic, n]) => `<a href="${esc(safeUrl(o[k]))}" target="_blank" rel="noopener" aria-label="${n}">${ICON[ic]}</a>`);
  return l.length ? `<div class="social">${l.join('')}</div>` : '';
}

function renderFooter() {
  const s = D.settings, c = s.contact || {};
  const host = $('#site-footer');
  host.className = 'site-footer';
  host.innerHTML = `<div class="wrap f-grid">
    <div><div class="f-brand">${s.logo ? `<img src="${esc(s.logo)}" alt="">` : ''}<b>${esc(s.siteName)}</b></div>
      <p>${esc(s.tagline)}</p>${socialLinks(s)}</div>
    <div><h4>Explore</h4><div class="f-links">${NAV.map(([h, t]) => `<a href="${h}">${t}</a>`).join('')}</div></div>
    <div><h4>Contact us</h4><div class="f-links">
      ${c.email ? `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : ''}
      ${c.phone ? `<a href="tel:${esc(c.phone.replace(/[^\d+]/g, ''))}">${esc(c.phone)}</a>` : ''}
      ${c.address ? `<p>${esc(c.address)}</p>` : ''}
      ${safeUrl(c.mapLink) ? `<a href="${esc(safeUrl(c.mapLink))}" target="_blank" rel="noopener">Open in maps</a>` : ''}</div></div>
    <div><h4>Get show updates</h4><p>New plays and events, straight to your inbox.</p>
      <form class="news-form" id="subForm"><label class="sr" for="subEmail">Email address</label><input id="subEmail" type="email" placeholder="Your email" required><button>Subscribe</button></form>
      <p id="subMsg" class="form-note" role="status"></p></div>
  </div>
  <div class="wrap f-bottom"><span>© ${new Date().getFullYear()} ${esc(s.siteName)}. All rights reserved. ${esc(s.footerNote)}</span><a href="admin/">Admin</a></div>`;
  $('#subForm').addEventListener('submit', async e => {
    e.preventDefault();
    const msg = $('#subMsg');
    try {
      const r = await fetch('/api/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: $('#subEmail').value }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      e.target.reset(); msg.textContent = 'You are on the list. Thank you!';
    } catch (err) { msg.textContent = err.message; }
  });
}

/* ---------- modal / lightbox / toast ---------- */
let modalEl;
function openModal(html, mount) {
  closeModal(true);
  modalEl = document.createElement('div');
  modalEl.className = 'modal'; modalEl.setAttribute('role', 'dialog'); modalEl.setAttribute('aria-modal', 'true');
  modalEl.innerHTML = `<div class="card"><button class="x" aria-label="Close">×</button>${html}</div>`;
  document.body.appendChild(modalEl);
  requestAnimationFrame(() => modalEl.classList.add('open'));
  modalEl.addEventListener('click', e => { if (e.target === modalEl || e.target.closest('.x')) closeModal(); });
  mount && mount(modalEl);
  const f = $('input,textarea,button:not(.x)', modalEl); f && setTimeout(() => f.focus(), 120);
}
function closeModal(now) {
  if (!modalEl) return;
  const m = modalEl; modalEl = null;
  m.classList.remove('open'); setTimeout(() => m.remove(), now ? 0 : 300);
}
addEventListener('keydown', e => { if (e.key === 'Escape') { closeModal(); closeLB(); } });
let toastT;
function toast(msg) {
  let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = msg; requestAnimationFrame(() => t.classList.add('show'));
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 3200);
}

let lb, lbItems = [], lbIdx = 0;
const ytId = u => { const m = /(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/.exec(u || ''); return m ? m[1] : ''; };
function openLB(items, i) {
  lbItems = items; lbIdx = i;
  if (!lb) {
    lb = document.createElement('div'); lb.className = 'lightbox'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Photo viewer');
    lb.innerHTML = `<button class="x" aria-label="Close">×</button><div class="lb-count"></div>
      <button class="lb-btn lb-prev" aria-label="Previous">${ICON.left}</button><button class="lb-btn lb-next" aria-label="Next">${ICON.right}</button>
      <div><div class="lb-stage"></div><div class="lb-cap"></div></div>`;
    document.body.appendChild(lb);
    lb.addEventListener('click', e => { if (e.target === lb || e.target.closest('.x')) closeLB(); });
    $('.lb-prev', lb).onclick = () => stepLB(-1); $('.lb-next', lb).onclick = () => stepLB(1);
    addEventListener('keydown', e => { if (!lb.classList.contains('open')) return; if (e.key === 'ArrowLeft') stepLB(-1); if (e.key === 'ArrowRight') stepLB(1); });
    let sx = 0; lb.addEventListener('touchstart', e => sx = e.touches[0].clientX, { passive: true });
    lb.addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) stepLB(dx < 0 ? 1 : -1); });
  }
  paintLB(); lb.classList.add('open'); document.body.style.overflow = 'hidden';
}
function paintLB() {
  const it = lbItems[lbIdx]; if (!it) return;
  const id = it.type === 'video' ? ytId(it.url) : '';
  $('.lb-stage', lb).innerHTML = id ? `<iframe src="https://www.youtube.com/embed/${id}?autoplay=1" allow="autoplay; encrypted-media; fullscreen" allowfullscreen title="Video"></iframe>` : `<img src="${esc(it.src)}" alt="${esc(it.caption || '')}">`;
  $('.lb-cap', lb).textContent = it.caption || '';
  $('.lb-count', lb).textContent = `${lbIdx + 1} / ${lbItems.length}`;
  const multi = lbItems.length > 1; $('.lb-prev', lb).style.display = $('.lb-next', lb).style.display = multi ? '' : 'none';
}
function stepLB(d) { lbIdx = (lbIdx + d + lbItems.length) % lbItems.length; paintLB(); }
function closeLB() { if (lb && lb.classList.contains('open')) { lb.classList.remove('open'); $('.lb-stage', lb).innerHTML = ''; document.body.style.overflow = ''; } }

/* ---------- forms ---------- */
function bookingModal(title, kind, ref) {
  openModal(`<h3>${kind === 'event' ? 'Book your seats' : 'Book or enquire'}</h3>
    <p class="lead">${esc(title)}. Leave your details and we will call you back to confirm.</p>
    <form class="form" id="bookForm"><input class="hp" name="website" tabindex="-1" autocomplete="off">
      <div class="row2"><div class="field"><label for="bn">Your name</label><input id="bn" name="name" required autocomplete="name"></div>
      <div class="field"><label for="bp">Phone</label><input id="bp" name="phone" type="tel" autocomplete="tel"></div></div>
      <div class="row2"><div class="field"><label for="be">Email</label><input id="be" name="email" type="email" autocomplete="email"></div>
      <div class="field"><label for="bs">Number of seats</label><input id="bs" name="seats" type="number" min="1" max="50" value="2"></div></div>
      <div class="field"><label for="bm">Message (optional)</label><textarea id="bm" name="message" style="min-height:90px"></textarea></div>
      <button class="btn" type="submit">Send request</button><p class="form-note" role="status"></p></form>`,
    m => submitForm($('#bookForm', m), { type: 'booking', subject: title, refId: ref || '', refKind: kind === 'event' ? 'event' : 'production' }));
}
function submitForm(form, extra, done) {
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const note = $('.form-note', form), btn = $('button[type=submit]', form);
    const body = { ...Object.fromEntries(new FormData(form)), ...extra };
    btn.disabled = true; note.className = 'form-note'; note.textContent = 'Sending…';
    try {
      const r = await fetch('/api/enquiry', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Something went wrong.');
      note.className = 'form-note ok'; note.textContent = 'Thank you! We have received your message and will reply soon.';
      form.reset(); done && done(); setTimeout(() => closeModal(), 2200);
    } catch (err) { note.className = 'form-note err'; note.textContent = err.message; }
    btn.disabled = false;
  });
}
function supportModal() {
  const s = D.settings.support || {}, c = D.settings.contact || {};
  const dl = safeUrl(s.donateLink);
  openModal(`<h3>Support Thealight</h3><p class="lead">${esc(s.text)}</p>
    ${dl ? `<p style="margin-bottom:16px"><a class="btn" href="${esc(dl)}" target="_blank" rel="noopener">Donate online</a></p>` : ''}
    ${s.upiId ? `<div class="field" style="margin-bottom:16px"><label>UPI ID</label><div style="display:flex;gap:8px"><input readonly value="${esc(s.upiId)}" id="upi"><button class="btn sm" type="button" id="cpy">Copy</button></div></div>` : ''}
    ${s.note ? `<p style="color:var(--muted);margin-bottom:16px">${esc(s.note)}</p>` : ''}
    <div style="display:flex;gap:10px;flex-wrap:wrap">${c.email ? `<a class="btn ghost sm" href="mailto:${esc(c.email)}">Email us</a>` : ''}${c.phone ? `<a class="btn ghost sm" href="tel:${esc(c.phone.replace(/[^\d+]/g, ''))}">Call us</a>` : ''}</div>`,
    m => { const b = $('#cpy', m); b && b.addEventListener('click', () => { navigator.clipboard?.writeText(s.upiId); toast('UPI ID copied'); }); });
}

/* ---------- carousels ---------- */
function rail(root) {
  const r = $('.rail', root), prev = $('[data-prev]', root.closest('section') || document), next = $('[data-next]', root.closest('section') || document);
  const step = () => (r.firstElementChild?.getBoundingClientRect().width || 260) + 22;
  const bar = document.createElement('div'); bar.className = 'rail-bar'; bar.setAttribute('aria-hidden', 'true'); bar.innerHTML = '<i></i>'; r.after(bar);
  const upd = () => {
    prev && (prev.disabled = r.scrollLeft < 8); next && (next.disabled = r.scrollLeft + r.clientWidth > r.scrollWidth - 8);
    const sw = r.scrollWidth, cw = r.clientWidth; bar.classList.toggle('off', sw <= cw + 4);
    const t = $('i', bar); t.style.width = Math.max(12, cw / sw * 100) + '%'; t.style.left = (r.scrollLeft / sw * 100) + '%';
  };
  prev && prev.addEventListener('click', () => r.scrollBy({ left: -step() * 2, behavior: 'smooth' }));
  next && next.addEventListener('click', () => r.scrollBy({ left: step() * 2, behavior: 'smooth' }));
  r.addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd); upd();
  let down = false, sx = 0, sl = 0, moved = false;
  r.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; down = true; moved = false; sx = e.clientX; sl = r.scrollLeft; });
  addEventListener('pointermove', e => { if (!down) return; const dx = e.clientX - sx; if (Math.abs(dx) > 5) { moved = true; r.classList.add('drag'); } if (moved) r.scrollLeft = sl - dx; });
  addEventListener('pointerup', () => { if (!down) return; down = false; r.classList.remove('drag'); });
  r.addEventListener('click', e => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
}
const carNav = () => `<div class="car-nav"><button class="car-btn" data-prev aria-label="Scroll left">${ICON.left}</button><button class="car-btn" data-next aria-label="Scroll right">${ICON.right}</button></div>`;

/* ---------- templates ---------- */
function mixShots(n) {
  const lists = D.albums.map(a => a.items.filter(i => i.src || i.type === 'video').map(i => ({ ...i, caption: i.caption || a.title })));
  const out = []; for (let k = 0; out.length < n && lists.some(l => k < l.length); k++) lists.forEach(l => { if (k < l.length && out.length < n) out.push(l[k]); });
  return out;
}
const pad2 = n => String(n + 1).padStart(2, '0');
const posterCard = (p, i = 0) => `<a class="tkt" href="productions.html?id=${esc(p.id)}" draggable="false" aria-label="${esc(p.title)}">
  <div class="tkt-pic">${p.poster ? `<img src="${esc(p.poster)}" alt="${esc(p.title)} poster" loading="lazy" draggable="false">` : ''}<span class="tkt-no" aria-hidden="true">${pad2(i)}</span><span class="tkt-shine"></span><span class="tkt-go" aria-hidden="true">${ICON.arrow}</span></div>
  <div class="tkt-body"><h3>${esc(p.title)}</h3><p>${esc(p.subtitle || 'A Thealight production')}</p>${[p.language, p.genre, p.year, p.duration].filter(Boolean).slice(0, 3).length ? `<div class="tkt-meta">${[p.language, p.genre, p.year, p.duration].filter(Boolean).slice(0, 3).map(x => `<span>${esc(x)}</span>`).join('')}</div>` : ''}</div></a>`;
const wsCard = (w, i = 0) => `<button class="arc" data-ws="${esc(w.id)}" aria-label="${esc(w.title)}, view details">
  <div class="arc-art"><span class="arc-disc"></span><span class="arc-frame">${w.image ? `<img src="${esc(w.image)}" alt="" loading="lazy" draggable="false">` : ''}</span><span class="arc-no" aria-hidden="true">${pad2(i)}</span></div>
  <div class="arc-cap"><b>${esc(w.title)}</b>${w.when ? `<small>${esc(w.when)}</small>` : ''}${w.description ? `<em>${esc(w.description)}</em>` : ''}<span class="arc-more">Learn more ${ICON.arrow.replace('<svg', '<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4"')}</span></div></button>`;
const personCard = t => `<button class="person" data-bio="${esc(t.id)}" aria-haspopup="dialog" aria-label="${esc(t.name)}, ${esc(t.role)}. View profile"><div class="av">${t.image ? `<img src="${esc(t.image)}" alt="${esc(t.name)}" loading="lazy">` : ''}</div><b>${esc(t.name)}</b><small>${esc(t.role)}</small><span class="view">View profile</span></button>`;
const teamWrap = (t, i) => `<div data-reveal data-par="${i % 2 ? 0.035 : -0.035}">${personCard(t)}</div>`;
const newsCard = n => `<a class="news-card" href="events.html?news=${esc(n.id)}">${n.image ? `<div class="im"><img src="${esc(n.image)}" alt="" loading="lazy"></div>` : ''}<div class="tx"><time>${esc(longDate(n.date))}</time><h4>${esc(n.title)}</h4><p>${esc(n.excerpt)}</p></div></a>`;
const initials = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
const ccTile = c => `<div class="cc" role="listitem"><div class="cc-av">${c.image ? `<img src="${esc(c.image)}" alt="${esc(c.name)}" loading="lazy" draggable="false">` : `<span aria-hidden="true">${esc(initials(c.name))}</span>`}</div><b>${esc(c.name)}</b>${c.role ? `<small>${esc(c.role)}</small>` : ''}</div>`;
const ccSection = (title, list, tint) => (list = (list || []).filter(c => c.name)).length ? `<section class="section cc-sec ${tint ? 'tint' : ''}"><div class="wrap">${secHead(title, list.length > 4 ? carNav() : '')}<div class="carousel"><div class="rail cc-rail" role="list">${list.map(ccTile).join('')}</div></div></div></section>` : '';
const secHead = (title, extra = '') => `<div class="sec-head"><h2>${esc(title)}</h2>${extra}</div>`;

function eventCard(e) {
  const p = parts(e.date), past = isPast(e);
  let cta = '';
  if (!past) {
    if (safeUrl(e.bookUrl)) cta = `<a class="btn" href="${esc(safeUrl(e.bookUrl))}" target="_blank" rel="noopener">Book now</a>`;
    else if (e.bookingOpen) cta = `<button class="btn" data-book="${esc(e.title)}" data-kind="event" data-ref="${esc(e.id)}">Book now</button>`;
  }
  return `<article class="event-card">
    <div class="event-media">${p ? `<div class="date-disc"><b>${p.d}</b><span>${MONTHS[p.m]}</span></div>` : ''}
      <div class="curtain" data-reveal>${e.image ? `<img src="${esc(e.image)}" alt="${esc(e.title)}">` : ''}</div></div>
    <div class="event-body">
      <span class="tag ${past ? 'past' : ''}">${past ? 'Past event' : 'Upcoming'}</span>
      <h3>${esc(e.title)}</h3>
      ${e.summaryTitle || e.summary ? `<div class="event-sum">${e.summaryTitle ? `<b>${esc(e.summaryTitle)}</b>` : ''}${esc(e.summary)}</div>` : ''}
      ${e.slots?.length ? `<div class="slots">${e.slots.map(s => `<div class="slot"><div class="t">${esc(s.time)}</div><div><b>${esc(s.title)}</b><small>${esc(s.sub)}</small></div></div>`).join('')}</div>` : ''}
      <div class="meta">${e.date ? `<span>${ICON.cal}${esc(longDate(e.date))}</span>` : ''}${e.timeNote ? `<span>${ICON.clock}${esc(e.timeNote)}</span>` : ''}${e.venue ? `<span>${ICON.pin}${esc(e.venue)}</span>` : ''}</div>
      <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center">${cta}<a class="link" href="events.html?event=${esc(e.id)}">Event details ${ICON.arrow.replace('<svg', '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4"')}</a></div>
    </div></article>`;
}

/* ---------- pages ---------- */
function heroLines(t) {
  t = String(t || '').trim();
  if (t.includes('\n')) return t.split('\n');
  const w = t.split(/\s+/), lines = []; let cur = '';
  w.forEach(x => { if ((cur + ' ' + x).trim().length > 17 && cur) { lines.push(cur); cur = x; } else cur = (cur + ' ' + x).trim(); });
  if (cur) lines.push(cur); return lines;
}
function bandHTML() {
  const ps = D.productions; if (ps.length < 2) return '';
  let one = ps.map(p => `<span>${esc(p.title)}</span><i></i>`).join(''); const n = Math.max(1, Math.ceil(10 / ps.length));
  one = one.repeat(n);
  return `<div class="band" aria-hidden="true"><div class="band-track"><div class="band-set">${one}</div><div class="band-set">${one}</div></div></div>`;
}
function pageHome() {
  const s = D.settings, h = s.hero || {}, dir = s.director || {};
  const ring = `${(s.siteName || 'Thealight').toUpperCase()} • KOLKATA • SINCE 2001 • `.repeat(2);
  const upcoming = D.events.filter(e => !isPast(e)).sort((a, b) => a.date.localeCompare(b.date));
  const ev = upcoming[0] || D.events.find(e => e.featured) || D.events[0];
  const news = D.news.slice(0, 3);
  const shots = mixShots(6);
  const bioParas = String(dir.bio || '').split(/\n{2,}/);
  document.title = `${s.siteName} · Theatre in Kolkata`;
  return `
  <section class="hero"><div class="spot" aria-hidden="true"></div><div class="wrap hero-grid">
    <div>
      ${h.kicker ? `<span class="pill fade"><i></i>${esc(h.kicker)}</span>` : ''}
      <h1 aria-label="${esc(h.title)}">${heroLines(h.title).map((l, i) => `<span class="ln" aria-hidden="true"><span style="--i:${i}">${esc(l)}</span></span>`).join('')}</h1>
      <p class="hero-sub fade" style="--d:.9s">${esc(h.subtitle)}</p>
      <div class="hero-cta fade" style="--d:1.05s">
        ${h.ctaText ? `<a class="btn" href="${esc(safeUrl(h.ctaLink) || 'events.html')}">${esc(h.ctaText)}</a>` : ''}
        <a class="btn ghost" href="productions.html">Productions</a></div>
      <div class="stats fade" style="--d:1.2s">${(s.stats || []).map(x => `<div class="stat"><b data-count="${esc(x.value)}">${esc(x.value)}</b><span>${esc(x.label)}</span></div>`).join('')}</div>
    </div>
    <div class="stage" id="stage" aria-hidden="false">
      <div class="disc"></div><i class="dot"></i><i class="dot two"></i>
      <div class="photo">${h.image ? `<img src="${esc(h.image)}" alt="The Thealight company on stage">` : ''}</div>
      <svg class="ring" viewBox="0 0 400 400" aria-hidden="true" style="overflow:visible"><defs><path id="rp" d="M200,200 m-186,0 a186,186 0 1,1 372,0 a186,186 0 1,1 -372,0"/></defs><text><textPath href="#rp" textLength="1160" lengthAdjust="spacing">${esc(ring)}</textPath></text></svg>
      ${h.badgeImage ? `<div class="badge"><img src="${esc(h.badgeImage)}" alt="Silver Jubilee logo"></div>` : ''}
    </div>
    <span class="scroll-cue" aria-hidden="true"></span>
  </div></section>

  ${bandHTML()}

  ${dir.bio ? `<section class="section tint"><div class="wrap director">
    <div class="arch" data-reveal data-par="-0.1"><div class="curtain">${dir.image ? `<img src="${esc(dir.image)}" alt="${esc(dir.name)}">` : ''}</div></div>
    <div data-reveal style="--d:.15s"><span class="qmark" aria-hidden="true">“</span>
      <h2>${esc(dir.name)}</h2><div class="role">${esc(dir.role)}</div>
      <div class="prose serif">${dir.quote ? `<p><em>${esc(dir.quote)}</em></p>` : ''}<p>${esc(bioParas[0])}</p></div>
      ${bioParas.length > 1 ? `<div class="more" id="dirMore"><div class="prose serif">${bioParas.slice(1).map(p => `<p style="margin-top:1em">${esc(p)}</p>`).join('')}</div></div>
      <button class="link more-btn" id="dirBtn" aria-expanded="false">Read the full story</button>` : ''}
    </div></div></section>` : ''}

  ${ev ? `<section class="section"><div class="wrap">
    ${secHead('News & Events', `<a class="link" href="events.html">All events and news ${ICON.arrow.replace('<svg', '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4"')}</a>`)}
    ${eventCard(ev)}
    ${news.length ? `<div class="news-grid" data-stagger>${news.map(n => `<div data-reveal>${newsCard(n)}</div>`).join('')}</div>` : ''}
  </div></section>` : ''}

  ${D.productions.length ? `<section class="section tint"><div class="wrap">
    ${secHead('Productions', carNav())}
    <div class="carousel"><div class="rail" role="list" data-stagger>${D.productions.map((p, i) => `<div role="listitem" style="display:contents">${posterCard(p, i)}</div>`).join('')}</div></div>
    <p style="margin-top:8px"><a class="link" href="productions.html">See all productions ${ICON.arrow.replace('<svg', '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4"')}</a></p>
  </div></section>` : ''}

  ${D.workshops.length ? `<section class="section"><div class="wrap">
    ${secHead('Workshops', carNav())}
    <div class="carousel"><div class="rail">${D.workshops.map((w, i) => wsCard(w, i)).join('')}</div></div>
  </div></section>` : ''}

  ${shots.length ? `<section class="section tint"><div class="wrap">
    ${secHead('Photos & Videos', `<a class="link" href="gallery.html">Open the gallery ${ICON.arrow.replace('<svg', '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4"')}</a>`)}
    <div class="mosaic" id="mosaic">${shots.map((x, i) => `<button class="m curtain" data-reveal style="--d:${i * .08}s" data-i="${i}" aria-label="Open photo ${i + 1}">${x.type === 'video' ? `<img src="https://img.youtube.com/vi/${ytId(x.url)}/hqdefault.jpg" alt=""><span class="play"></span>` : `<img src="${esc(x.src)}" alt="${esc(x.caption)}" loading="lazy">`}</button>`).join('')}</div>
  </div></section>` : ''}

  ${D.team.length ? `<section class="section"><div class="wrap">
    ${secHead('Our people', `<a class="link" href="team.html">Meet everyone ${ICON.arrow.replace('<svg', '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4"')}</a>`)}
    <div class="team-grid" data-stagger>${D.team.map(teamWrap).join('')}</div>
  </div></section>` : ''}

  <section class="section tint"><div class="wrap info-grid" data-stagger>
    <div class="box white" data-reveal><h3>${esc(s.mission?.title)}</h3><p>${esc(s.mission?.text)}</p><a class="link" href="about.html">Read more</a></div>
    <div class="box red" data-reveal><h3>Take a pledge.<br>Back a stage.</h3><button class="btn white" data-support>Support us</button></div>
    <div class="box blush" data-reveal><h3>${esc(s.objectives?.title)}</h3><p>${esc(s.objectives?.text)}</p><a class="link" href="about.html">Read more</a></div>
    <div class="box white" data-reveal><h3>Photos &amp; videos</h3><p>Moments from rehearsals, workshops and opening nights.</p><a class="btn ghost" href="gallery.html">Go to gallery</a></div>
  </div></section>

  ${supportSection()}`;
}
function supportSection() {
  const s = D.settings.support || {};
  return `<section class="section" id="support"><div class="wrap support">
    <div class="pic curtain" data-reveal>${s.image ? `<img src="${esc(s.image)}" alt="">` : ''}</div>
    <div data-reveal style="--d:.15s"><h2>${esc(s.title)}</h2><p>${esc(s.text)}</p><button class="btn" data-support>Donate now</button></div>
  </div></section>`;
}

function pageProductions() {
  const id = qs.get('id');
  if (id) {
    const p = D.productions.find(x => x.id === id);
    if (p) return productionDetail(p);
  }
  document.title = `Productions · ${D.settings.siteName}`;
  return `<section class="page-hero" data-par="0.18"><div class="wrap"><h1>Productions</h1><p>Every play Thealight has staged, from our Kolkata home to festivals across India.</p></div></section>
  <section class="section"><div class="wrap">${D.productions.length ? `<div class="grid-posters" data-stagger>${D.productions.map((p, i) => `<div data-reveal>${posterCard(p, i)}</div>`).join('')}</div>` : '<div class="empty">No productions yet. Check back soon.</div>'}</div></section>`;
}
function productionDetail(p) {
  document.title = `${p.title} · ${D.settings.siteName}`;
  const vid = ytId(p.trailerUrl);
  const others = D.productions.filter(x => x.id !== p.id);
  const facts = [p.year, p.duration, p.genre, p.language].filter(Boolean);
  return `<section class="prod-hero" style="--bg:url('${esc(p.poster)}')"><div class="wrap prod-grid">
    <div class="poster curtain" data-reveal>${p.poster ? `<img src="${esc(p.poster)}" alt="${esc(p.title)} poster">` : ''}</div>
    <div data-reveal style="--d:.2s"><div class="crumbs" style="color:#f7d9d6"><a href="productions.html" style="color:#fff">Productions</a> / ${esc(p.title)}</div>
      <div class="sub">Thealight presents</div><h1>${esc(p.title)}</h1>
      ${facts.length ? `<div class="facts">${facts.map(f => `<span>${esc(f)}</span>`).join('')}</div>` : ''}
      <div style="display:flex;gap:12px;flex-wrap:wrap">
        ${safeUrl(p.bookUrl) ? `<a class="btn white" href="${esc(safeUrl(p.bookUrl))}" target="_blank" rel="noopener">Book tickets</a>` : `<button class="btn white" data-book="${esc(p.title)}" data-kind="prod" data-ref="${esc(p.id)}">Book or enquire</button>`}
        ${vid ? '<a class="btn ghost" style="color:#fff;box-shadow:inset 0 0 0 2px #fff" href="#trailer">Watch trailer</a>' : ''}</div>
    </div></div></section>
  ${p.about || vid ? `<section class="section"><div class="wrap"><div class="about-wrap" data-reveal>${p.about ? `<h2 style="font-size:2rem;margin-bottom:18px">About the play</h2><div class="prose">${paras(p.about)}</div>` : ''}
      ${vid ? `<div class="video" id="trailer"><iframe src="https://www.youtube.com/embed/${vid}" title="Trailer" allowfullscreen loading="lazy"></iframe></div>` : ''}</div></div></section>` : ''}
  ${ccSection('Cast', p.cast, !!(p.about || vid))}
  ${ccSection('Crew', p.crew, p.cast?.length ? !(p.about || vid) : !!(p.about || vid))}
  ${others.length ? `<section class="section tint"><div class="wrap">${secHead('More productions', carNav())}<div class="carousel"><div class="rail">${others.map((p, i) => posterCard(p, i)).join('')}</div></div></div></section>` : ''}`;
}

function pageEvents() {
  const ev = qs.get('event'), nw = qs.get('news');
  if (ev) { const e = D.events.find(x => x.id === ev); if (e) return eventDetail(e); }
  if (nw) { const n = D.news.find(x => x.id === nw); if (n) return newsDetail(n); }
  document.title = `News & Events · ${D.settings.siteName}`;
  const up = D.events.filter(e => !isPast(e)).sort((a, b) => a.date.localeCompare(b.date));
  const past = D.events.filter(isPast);
  const row = e => { const p = parts(e.date); return `<a class="ev-row" href="events.html?event=${esc(e.id)}">
    <div class="im">${e.image ? `<img src="${esc(e.image)}" alt="" loading="lazy">` : ''}</div>
    <div><span class="tag ${isPast(e) ? 'past' : ''}">${isPast(e) ? 'Past event' : 'Upcoming'}</span><h3>${esc(e.title)}</h3><p>${esc(e.summaryTitle || e.summary)}</p><p style="margin-top:6px">${esc(e.venue)}</p></div>
    ${p ? `<div class="ev-date"><b>${p.d}</b><span>${MONTHS[p.m]}</span></div>` : ''}</a>`; };
  const tabs = [['up', 'Upcoming', up, row], ['past', 'Past events', past, row], ['news', 'News', D.news, n => newsCard(n)]];
  const first = up.length ? 'up' : past.length ? 'past' : 'news';
  return `<section class="page-hero" data-par="0.18"><div class="wrap"><h1>News &amp; Events</h1><p>What is on stage next, what happened before, and what we have been up to.</p></div></section>
  <section class="section"><div class="wrap"><div class="tabs" role="tablist">${tabs.map(t => `<button class="tab ${t[0] === first ? 'on' : ''}" role="tab" data-tab="${t[0]}">${t[1]} (${t[2].length})</button>`).join('')}</div>
  ${tabs.map(t => `<div data-pane="${t[0]}" ${t[0] === first ? '' : 'hidden'}>${t[2].length ? `<div class="${t[0] === 'news' ? 'news-grid' : 'ev-list'}" style="${t[0] === 'news' ? 'margin-top:0' : ''}">${t[2].map(t[3]).join('')}</div>` : `<div class="empty">${t[0] === 'up' ? 'No upcoming events right now. Follow us to hear first.' : 'Nothing here yet.'}</div>`}</div>`).join('')}
  </div></section>`;
}
function eventDetail(e) {
  document.title = `${e.title} · ${D.settings.siteName}`;
  return `<section class="page-hero" data-par="0.18"><div class="wrap"><div class="crumbs"><a href="events.html">News &amp; Events</a> / ${esc(e.title)}</div><h1>${esc(e.title)}</h1></div></section>
  <section class="section"><div class="wrap">${eventCard(e)}</div></section>`;
}
function newsDetail(n) {
  document.title = `${n.title} · ${D.settings.siteName}`;
  return `<section class="section"><div class="wrap article"><div class="crumbs"><a href="events.html?tab=news">News &amp; Events</a> / News</div>
    <time style="color:var(--red-deep);font-weight:700">${esc(longDate(n.date))}</time><h1>${esc(n.title)}</h1>
    ${n.image ? `<div class="hero-img curtain" data-reveal><img src="${esc(n.image)}" alt=""></div>` : ''}
    <div class="prose" style="max-width:none">${paras(n.body || n.excerpt)}</div>
    <p style="margin-top:36px"><a class="link" href="events.html">Back to news and events</a></p></div></section>`;
}

function pageGallery() {
  document.title = `Gallery · ${D.settings.siteName}`;
  return `<section class="page-hero" data-par="0.18"><div class="wrap"><h1>Photos &amp; Videos</h1><p>Rehearsals, workshops, opening nights and everything in between.</p></div></section>
  <section class="section"><div class="wrap">${D.albums.length ? `<div class="chips" id="albumChips"><button class="chip on" data-album="all">All</button>${D.albums.map(a => `<button class="chip" data-album="${esc(a.id)}">${esc(a.title)}</button>`).join('')}</div>
  <p class="sec-sub" id="albumDesc" style="margin:-12px 0 24px"></p><div class="masonry" id="gal"></div>` : '<div class="empty">No photos yet.</div>'}</div></section>`;
}
function mountGallery() {
  const host = $('#gal'); if (!host) return;
  let cur = [];
  const paint = id => {
    const albums = id === 'all' ? D.albums : D.albums.filter(a => a.id === id);
    cur = albums.flatMap(a => a.items.map(i => ({ ...i, caption: i.caption || (id === 'all' ? a.title : '') })));
    $('#albumDesc').textContent = id === 'all' ? '' : albums[0]?.description || '';
    host.innerHTML = cur.length ? cur.map((x, i) => `<button class="m" data-i="${i}" aria-label="Open item ${i + 1}">${x.type === 'video' ? `<img src="https://img.youtube.com/vi/${ytId(x.url)}/hqdefault.jpg" alt=""><span class="play"></span>` : `<img src="${esc(x.src)}" alt="${esc(x.caption)}" loading="lazy">`}${x.caption ? `<span class="cp">${esc(x.caption)}</span>` : ''}</button>`).join('') : '<div class="empty">This album is empty.</div>';
    host.style.opacity = 0; requestAnimationFrame(() => { host.style.transition = 'opacity .5s'; host.style.opacity = 1; });
  };
  paint('all');
  $('#albumChips').addEventListener('click', e => { const b = e.target.closest('.chip'); if (!b) return; $$('.chip').forEach(c => c.classList.toggle('on', c === b)); paint(b.dataset.album); });
  host.addEventListener('click', e => { const b = e.target.closest('.m'); if (b) openLB(cur, +b.dataset.i); });
}

function pageTeam() {
  document.title = `Team · ${D.settings.siteName}`;
  const core = D.team.filter(t => t.group === 'core'), rest = D.team.filter(t => t.group !== 'core');
  const grid = a => `<div class="team-grid" data-stagger>${a.map(teamWrap).join('')}</div>`;
  return `<section class="page-hero" data-par="0.18"><div class="wrap"><h1>The people of Thealight</h1><p>Directors, actors, musicians and young artists who make every show happen.</p></div></section>
  <section class="section"><div class="wrap">${core.length ? grid(core) : ''}${rest.length ? `<h2 style="font-size:2rem;margin:64px 0 28px">Members</h2>${grid(rest)}` : ''}${!D.team.length ? '<div class="empty">No team members yet.</div>' : ''}</div></section>`;
}

function pageAbout() {
  const s = D.settings, dir = s.director || {};
  document.title = `About · ${s.siteName}`;
  return `<section class="page-hero" data-par="0.18"><div class="wrap"><h1>About Thealight</h1><p>${esc(s.tagline)}</p></div></section>
  <section class="section"><div class="wrap two-col"><div data-reveal><h2 style="font-size:2.2rem;margin-bottom:16px">${esc(s.mission?.title)}</h2><div class="prose serif">${paras(s.mission?.text)}</div>
    <h2 style="font-size:2.2rem;margin:48px 0 16px">${esc(s.objectives?.title)}</h2><div class="prose serif">${paras(s.objectives?.text)}</div></div>
    <div data-reveal style="--d:.15s"><div class="stats" style="flex-direction:column;gap:26px;margin:0">${(s.stats || []).map(x => `<div class="stat"><b data-count="${esc(x.value)}" style="font-size:3.4rem">${esc(x.value)}</b><span style="font-size:16px">${esc(x.label)}</span></div>`).join('')}</div></div></div></section>
  ${dir.bio ? `<section class="section tint"><div class="wrap director"><div class="arch" data-reveal data-par="-0.1"><div class="curtain">${dir.image ? `<img src="${esc(dir.image)}" alt="${esc(dir.name)}">` : ''}</div></div>
    <div data-reveal style="--d:.15s"><h2>${esc(dir.name)}</h2><div class="role">${esc(dir.role)}</div><div class="prose serif">${dir.quote ? `<p><em>${esc(dir.quote)}</em></p>` : ''}${paras(dir.bio)}</div></div></div></section>` : ''}
  ${supportSection()}`;
}

function pageContact() {
  const c = D.settings.contact || {};
  document.title = `Contact · ${D.settings.siteName}`;
  const item = (ic, t, v) => v ? `<div class="c-item"><div class="ic">${ICON[ic]}</div><div><b>${t}</b>${v}</div></div>` : '';
  return `<section class="page-hero" data-par="0.18"><div class="wrap"><h1>Contact us</h1><p>Tickets, workshops, collaborations or just a hello. We read everything.</p></div></section>
  <section class="section"><div class="wrap contact-grid"><div data-reveal>
    ${item('mail', 'Email', c.email ? `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : '')}
    ${item('phone', 'Phone', c.phone ? `<a href="tel:${esc(c.phone.replace(/[^\d+]/g, ''))}">${esc(c.phone)}</a>` : '')}
    ${item('pin', 'Find us', `<span>${esc(c.address)}</span>${safeUrl(c.mapLink) ? `<br><a href="${esc(safeUrl(c.mapLink))}" target="_blank" rel="noopener" style="color:var(--red-deep);font-weight:700">Open in maps</a>` : ''}`)}
    ${socialLinks(D.settings).replace('class="social"', 'class="social" style="--x:0"').replace(/<a /g, '<a style="border-color:var(--line)" ')}
  </div>
  <form class="form" id="contactForm" data-reveal style="--d:.15s"><input class="hp" name="website" tabindex="-1" autocomplete="off">
    <div class="row2"><div class="field"><label for="cn">Your name</label><input id="cn" name="name" required autocomplete="name"></div>
    <div class="field"><label for="cp">Phone</label><input id="cp" name="phone" type="tel" autocomplete="tel"></div></div>
    <div class="field"><label for="ce">Email</label><input id="ce" name="email" type="email" autocomplete="email"></div>
    <div class="field"><label for="cs">Subject</label><input id="cs" name="subject"></div>
    <div class="field"><label for="cm">Message</label><textarea id="cm" name="message" required></textarea></div>
    <button class="btn" type="submit">Send message</button><p class="form-note" role="status"></p></form></div></section>`;
}

/* ---------- behaviours ---------- */
function mountCommon() {
  $$('[data-support]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); supportModal(); }));
  $$('[data-book]').forEach(b => b.addEventListener('click', () => bookingModal(b.dataset.book, b.dataset.kind, b.dataset.ref)));
  $$('.rail').forEach(r => rail(r.parentElement));
  $$('[data-ws]').forEach(b => b.addEventListener('click', () => {
    if (b.closest('.rail')?.classList.contains('drag')) return;
    const w = D.workshops.find(x => x.id === b.dataset.ws); if (!w) return;
    openModal(`<h3>${esc(w.title)}</h3>${w.when ? `<p class="lead">${esc(w.when)}</p>` : ''}${w.image ? `<img src="${esc(w.image)}" alt="" style="border-radius:16px;margin:12px 0">` : ''}<div class="prose">${paras(w.description)}</div><p style="margin-top:20px"><a class="btn sm" href="contact.html">Ask about workshops</a></p>`);
  }));
  $$('[data-bio]').forEach(b => b.addEventListener('click', () => {
    const t = D.team.find(x => x.id === b.dataset.bio); if (!t) return;
    const fb = safeUrl(t.facebook), ig = safeUrl(t.instagram);
    openModal(`<div class="profile"><div class="p-av">${t.image ? `<img src="${esc(t.image)}" alt="${esc(t.name)}">` : ''}</div>
      <h3>${esc(t.name)}</h3><div class="p-role">${esc(t.role)}</div>
      ${t.bio ? `<div class="prose p-bio">${paras(t.bio)}</div>` : `<p class="p-bio" style="color:var(--muted)">A member of the ${esc(D.settings.siteName)} family.</p>`}
      ${fb || ig ? `<div class="p-links">${fb ? `<a class="p-link" href="${esc(fb)}" target="_blank" rel="noopener noreferrer">${ICON.fb}<span>Facebook</span></a>` : ''}${ig ? `<a class="p-link" href="${esc(ig)}" target="_blank" rel="noopener noreferrer">${ICON.ig}<span>Instagram</span></a>` : ''}</div>` : ''}</div>`);
  }));
  const mo = $('#mosaic');
  if (mo) {
    const shots = mixShots(6);
    mo.addEventListener('click', e => { const b = e.target.closest('.m'); if (b) openLB(shots, +b.dataset.i); });
  }
  const dm = $('#dirBtn');
  if (dm) dm.addEventListener('click', () => { const o = $('#dirMore').classList.toggle('open'); dm.textContent = o ? 'Show less' : 'Read the full story'; dm.setAttribute('aria-expanded', o); });
  $$('[data-tab]').forEach(t => t.addEventListener('click', () => { $$('[data-tab]').forEach(x => x.classList.toggle('on', x === t)); $$('[data-pane]').forEach(p => p.hidden = p.dataset.pane !== t.dataset.tab); }));
  if (qs.get('tab')) $(`[data-tab="${qs.get('tab')}"]`)?.click();
  const cf = $('#contactForm'); if (cf) submitForm(cf, { type: 'contact' });
  if (page === 'gallery') mountGallery();
}

function observe() {
  $$('[data-stagger]').forEach(p => {
    const cols = p.classList.contains('team-grid') ? Math.max(1, getComputedStyle(p).gridTemplateColumns.split(' ').length) : 0;
    [...p.children].forEach((c, i) => c.style.setProperty('--d', (cols ? (i % cols) * .11 : Math.min(i, 8) * .07) + 's'));
  });
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; e.target.classList.add('in'); io.unobserve(e.target);
    if (e.target.matches('[data-count]')) countUp(e.target);
  }), { threshold: .12, rootMargin: '0px 0px -6% 0px' });
  $$('[data-reveal],.curtain,.sec-head,.arch,[data-count]').forEach(el => io.observe(el));
  if (reduced) $$('[data-count]').forEach(el => el.textContent = el.dataset.count);
}
function countUp(el) {
  const m = /^(\D*)(\d[\d,]*)(.*)$/.exec(el.dataset.count || ''); if (!m || reduced) return;
  const end = +m[2].replace(/,/g, ''), t0 = performance.now(), dur = 1400;
  const tick = t => { const k = Math.min(1, (t - t0) / dur), v = Math.round(end * (1 - Math.pow(1 - k, 3))); el.textContent = m[1] + v + m[3]; if (k < 1) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}
function scrollProgress() {
  const bar = $('.progress'); if (!bar) return;
  const f = () => { const h = document.documentElement.scrollHeight - innerHeight; bar.style.transform = `scaleX(${h > 0 ? scrollY / h : 0})`; };
  addEventListener('scroll', f, { passive: true }); f();
}
function parallax() {
  const st = $('#stage'); if (!st || reduced || matchMedia('(pointer:coarse)').matches) return;
  const disc = $('.disc', st), ph = $('.photo', st), bd = $('.badge', st);
  $('.hero').addEventListener('pointermove', e => {
    const r = st.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    st.style.setProperty('--px', x); st.style.setProperty('--py', y);
    disc.style.translate = `${x * -22}px ${y * -22}px`; ph.style.translate = `${x * 12}px ${y * 12}px`; if (bd) bd.style.translate = `${x * 30}px ${y * 30}px`;
  });
}
function effects() {
  if (reduced) return;
  const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
  /* scroll parallax */
  const pars = $$('[data-par]'); let tick = false;
  const run = () => { tick = false; pars.forEach(el => { const r = el.getBoundingClientRect(); if (r.bottom < -200 || r.top > innerHeight + 200) return; el.style.setProperty('--par', ((r.top + r.height / 2 - innerHeight / 2) * parseFloat(el.dataset.par)).toFixed(1) + 'px'); }); };
  if (pars.length) { addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(run); } }, { passive: true }); run(); }
  const st = $('.hero .stage'); if (st) { st.dataset.par = '-0.05'; pars.push(st); run(); addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(run); } }, { passive: true }); }
  if (!fine) return;
  /* ticket tilt + shine, member glow */
  document.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const t = e.target.closest && e.target.closest('.tkt'), p = e.target.closest && e.target.closest('.person');
    const el = t || p; if (!el) return;
    const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    el.style.setProperty('--mx', (x * 100).toFixed(1) + '%'); el.style.setProperty('--my', (y * 100).toFixed(1) + '%');
    if (t) { el.style.setProperty('--ry', ((x - .5) * 10).toFixed(2) + 'deg'); el.style.setProperty('--rx', ((.5 - y) * 8).toFixed(2) + 'deg'); }
  }, { passive: true });
  document.addEventListener('pointerout', e => { const t = e.target.closest && e.target.closest('.tkt'); if (t && !t.contains(e.relatedTarget)) { t.style.setProperty('--rx', '0deg'); t.style.setProperty('--ry', '0deg'); } });
  /* hero spotlight follows the cursor */
  const hero = $('.hero'), spot = $('.spot');
  if (hero && spot) {
    let tx = 72, ty = 38, cx = 72, cy = 38, raf = 0;
    const loop = () => { cx += (tx - cx) * .12; cy += (ty - cy) * .12; spot.style.setProperty('--sx', cx.toFixed(1) + '%'); spot.style.setProperty('--sy', cy.toFixed(1) + '%'); raf = Math.abs(tx - cx) + Math.abs(ty - cy) > .1 ? requestAnimationFrame(loop) : 0; };
    hero.addEventListener('pointermove', e => { const r = hero.getBoundingClientRect(); tx = (e.clientX - r.left) / r.width * 100; ty = (e.clientY - r.top) / r.height * 100; if (!raf) raf = requestAnimationFrame(loop); });
  }
}
function curtainEdge() {
  const last = $$('main .section').pop(), f = $('#site-footer'); if (!f) return;
  const d = document.createElement('div'); d.className = 'scallop' + (last && last.classList.contains('tint') ? ' tint' : ''); d.setAttribute('aria-hidden', 'true'); f.before(d);
}
function pageTransitions() {
  const w = $('.wipe');
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button || a.target === '_blank' || a.hasAttribute('download')) return;
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin || u.pathname.startsWith('/admin') || (u.pathname === location.pathname && u.search === location.search)) return;
    if (reduced) return;
    e.preventDefault();
    w.style.setProperty('--wx', e.clientX + 'px'); w.style.setProperty('--wy', e.clientY + 'px');
    w.classList.add('cover'); sessionStorage.setItem('tlw', '1');
    setTimeout(() => location.href = a.href, 520);
  });
  addEventListener('pageshow', ev => { if (ev.persisted) w.classList.remove('cover'); });
  if (document.documentElement.classList.contains('wipe-in')) {
    requestAnimationFrame(() => requestAnimationFrame(() => { w.classList.add('reveal'); setTimeout(() => document.documentElement.classList.remove('wipe-in'), 900); }));
  }
}

/* ---------- boot ---------- */
(async () => {
  const app = $('#app');
  app.innerHTML = '<div class="loader"><i></i></div>';
  try { await load(); } catch (e) { app.innerHTML = `<div class="loader"><p>Sorry, the site could not load. Please refresh.</p></div>`; return; }
  const fav = document.querySelector('link[rel=icon]'); if (D.settings.favicon && fav) fav.href = D.settings.favicon;
  renderRibbon(); renderHeader();
  const pages = { home: pageHome, productions: pageProductions, events: pageEvents, gallery: pageGallery, team: pageTeam, about: pageAbout, contact: pageContact };
  app.innerHTML = (pages[page] || pageHome)();
  renderFooter(); curtainEdge(); mountCommon(); observe(); scrollProgress(); parallax(); effects(); pageTransitions();
  if (location.hash && $(location.hash)) setTimeout(() => $(location.hash).scrollIntoView(), 100);
})();
})();
