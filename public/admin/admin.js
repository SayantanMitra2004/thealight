/* =========================================================
   Thealight admin panel (single page app, no dependencies)
   ========================================================= */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));
const getp = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
const setp = (o, p, v) => { const ks = p.split('.'); let a = o; ks.slice(0, -1).forEach(k => { if (a[k] == null) a[k] = /^\d+$/.test(ks[ks.indexOf(k) + 1]) ? [] : {}; a = a[k]; }); a[ks[ks.length - 1]] = v; };
const IC = {
  home: '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.300l2-1.600-2-3.400-2.400 1a7 7 0 0 0-2.200-1.300L14 3h-4l-.4 2.400a7 7 0 0 0-2.200 1.300l-2.400-1-2 3.400 2 1.600A7 7 0 0 0 5 12c0 .4 0 .9.1 1.300l-2 1.600 2 3.400 2.400-1c.7.600 1.400 1 2.200 1.300L10 21h4l.4-2.400c.8-.3 1.500-.7 2.200-1.300l2.400 1 2-3.400-2-1.600c.1-.4.100-.9 0-1.300z"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.500" cy="8.500" r="1.200"/>', cal: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>', news: '<path d="M4 5h13v14H5a1 1 0 0 1-1-1zM17 9h3v9a1 1 0 0 1-1 1h-2"/><path d="M7 9h7M7 13h7"/>',
  film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 4v16M16 4v16M3 9h5M3 15h5M16 9h5M16 15h5"/>', book: '<path d="M4 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4zM20 4h-6a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h7z"/>', img: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 8"/>',
  users: '<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20a6.500 6.500 0 0 1 13 0M16 4.500a3.500 3.500 0 0 1 0 7M18 14.500a6.500 6.500 0 0 1 3.500 5.500"/>', folder: '<path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 7l9 6 9-6"/>', list: '<path d="M8 6h13M8 12h13M8 18h13M3.500 6h.01M3.500 12h.01M3.500 18h.01"/>', key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>',
  send: '<path d="M22 3L11 14M22 3l-7 19-4-8-8-4z"/>', up: '<path d="M12 19V5M5 12l7-7 7 7"/>', down: '<path d="M12 5v14M5 12l7 7 7-7"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', plus: '<path d="M12 5v14M5 12h14"/>', ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>', out: '<path d="M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5M15 8l4 4-4 4M19 12H9"/>',
};
const svg = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;

/* ---------- toasts + dialogs ---------- */
function toast(msg, bad) {
  const t = document.createElement('div'); t.className = 'toast' + (bad ? ' bad' : ''); t.textContent = msg; $('#toasts').appendChild(t);
  setTimeout(() => { t.style.transition = 'opacity .4s'; t.style.opacity = 0; setTimeout(() => t.remove(), 400); }, bad ? 5000 : 2600);
}
function dialog({ title, body, ok = 'OK', cancel = 'Cancel', danger, input }) {
  return new Promise(res => {
    const m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = `<div class="box" role="dialog" aria-modal="true"><h3>${esc(title)}</h3><div>${body || ''}</div>${input ? `<div class="field" style="margin-top:12px"><input type="text" id="dlgIn" value="${esc(input.value || '')}" placeholder="${esc(input.placeholder || '')}"></div>` : ''}
      <div class="acts">${cancel ? `<button class="btn ghost" data-c>${cancel}</button>` : ''}<button class="btn ${danger ? 'danger' : ''}" data-o>${ok}</button></div></div>`;
    document.body.appendChild(m);
    const done = v => { m.remove(); res(v); };
    $('[data-o]', m).onclick = () => done(input ? $('#dlgIn', m).value : true);
    const c = $('[data-c]', m); if (c) c.onclick = () => done(input ? null : false);
    m.addEventListener('click', e => { if (e.target === m) done(input ? null : false); });
    m.addEventListener('keydown', e => { if (e.key === 'Enter' && input) $('[data-o]', m).click(); if (e.key === 'Escape') done(input ? null : false); });
    setTimeout(() => ($('#dlgIn', m) || $('[data-o]', m)).focus(), 50);
  });
}
const confirmBox = (title, body, ok = 'Delete') => dialog({ title, body: `<p>${body}</p>`, ok, danger: true });

/* ---------- api ---------- */
let S = { data: null, me: null, view: 'dashboard' };
async function api(method, path, body) {
  const r = await fetch('/api/admin/' + path, { method, headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'tl' }, body: body !== undefined ? JSON.stringify(body) : undefined });
  if (r.status === 401) { showLogin('Your session ended. Please sign in again.'); throw new Error('auth'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { if (j.mustChange) forcePasswordChange(); throw new Error(j.error || 'Something went wrong'); }
  return j;
}
async function refresh() { S.data = await api('GET', 'data'); }
const guard = async fn => { try { return await fn(); } catch (e) { if (e.message !== 'auth') toast(e.message, true); } };

/* ---------- login ---------- */
function showLogin(msg) {
  $('#root').innerHTML = `<div class="login"><form class="login-card" id="lf">
    <img src="/uploads/branding/thealight-logo.png" alt="">
    <h1>Admin sign in</h1><p>Manage the Thealight website: events, productions, gallery, team and more.</p>
    <div class="field"><label for="uid">Admin ID</label><input id="uid" type="text" autocomplete="username" required></div>
    <div class="field"><label for="upw">Password</label><input id="upw" type="password" autocomplete="current-password" required></div>
    <button class="btn block" type="submit">Sign in</button><p class="err" id="lerr" role="alert">${esc(msg || '')}</p>
    <p style="margin:12px 0 0;font-size:14px"><a href="/">← Back to website</a></p></form></div>`;
  $('#uid').focus();
  $('#lf').onsubmit = async e => {
    e.preventDefault(); const b = $('#lf button'); b.disabled = true;
    try {
      const r = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: $('#uid').value.trim(), password: $('#upw').value }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error);
      S.view = 'dashboard'; await boot();
    } catch (er) { $('#lerr').textContent = er.message; b.disabled = false; }
  };
}

/* ---------- definitions ---------- */
const T = (k, label, extra = {}) => ({ k, label, type: 'text', ...extra });
const PUB = { k: 'published', label: 'Show on website', type: 'bool', def: true };
const COLS = {
  ribbon: { label: 'Event ribbon', one: 'ribbon message', icon: 'tag', order: true, folder: 'general',
    intro: 'The red scrolling strip at the very top of every page. Use it for short announcements.',
    fields: [T('text', 'Message', { req: true, hint: 'Keep it short, for example "Eka Noti · 21 Dec · Rabindra Sadan"' }), T('link', 'Link (optional)', { type: 'url', hint: 'A page like events.html, or a full web address' }), PUB],
    title: i => i.text, sub: i => i.link || 'No link' },
  events: { label: 'Events', one: 'event', icon: 'cal', folder: 'events', date: true,
    intro: 'Events appear in the News & Events section. The next upcoming event is featured on the home page.',
    fields: [T('title', 'Event name', { req: true }), { k: 'date', label: 'Date', type: 'date', req: true }, T('timeNote', 'Time note', { hint: 'For example "6:25 onwards"' }), T('venue', 'Venue'),
      { k: 'image', label: 'Event image', type: 'image', folder: 'events' }, T('summaryTitle', 'Headline line', { hint: 'One bold line under the name' }), { k: 'summary', label: 'Short description', type: 'textarea' },
      { k: 'slots', label: 'Schedule (shows / time slots)', type: 'rep', add: 'Add a time slot', sub: [T('time', 'Time', { ph: '6:30' }), T('title', 'Show'), T('sub', 'Details', { ph: 'By Shampa Das Sarkar, 45 minutes' })] },
      T('bookUrl', 'Ticket link (optional)', { type: 'url', hint: 'If empty and booking is on, visitors send a booking request that lands in your Inbox.' }),
      { k: 'bookingOpen', label: 'Show the "Book now" button', type: 'bool' }, { k: 'featured', label: 'Feature on home page if nothing is upcoming', type: 'bool' }, PUB],
    title: i => i.title, sub: i => [i.date, i.venue].filter(Boolean).join(' · '), thumb: i => i.image, tag: i => i.date && i.date < new Date().toISOString().slice(0, 10) ? 'Past' : 'Upcoming' },
  news: { label: 'News', one: 'news post', icon: 'news', folder: 'news', date: true,
    intro: 'News posts appear in the News & Events section and on their own page.',
    fields: [T('title', 'Headline', { req: true }), { k: 'date', label: 'Date', type: 'date', req: true }, { k: 'image', label: 'Cover image', type: 'image', folder: 'news' }, T('excerpt', 'Short summary', { hint: 'Shown on cards' }), { k: 'body', label: 'Full story', type: 'textarea', tall: true, hint: 'Leave a blank line between paragraphs.' }, PUB],
    title: i => i.title, sub: i => i.date, thumb: i => i.image },
  productions: { label: 'Productions', one: 'production', icon: 'film', order: true, folder: 'productions',
    intro: 'Plays that Thealight has staged. Drag order with the arrows: the first one shows first on the website.',
    fields: [T('title', 'Title', { req: true }), T('subtitle', 'Tagline', { hint: 'For example "A Thealight production"' }), { k: 'poster', label: 'Poster', type: 'image', folder: 'productions' },
      { type: 'row', fields: [T('year', 'Year'), T('duration', 'Duration', { ph: '1h 45m' })] }, { type: 'row', fields: [T('genre', 'Genre'), T('language', 'Language')] },
      { k: 'about', label: 'About the play', type: 'textarea', tall: true },
      { k: 'cast', label: 'Cast (round photos on the play page)', type: 'rep', add: 'Add a cast member', sub: [T('name', 'Actor name'), T('role', 'Character', { ph: 'Plays...' }), { k: 'image', label: 'Photo', type: 'image', folder: 'cast' }] },
      { k: 'crew', label: 'Crew (direction, music, lights...)', type: 'rep', add: 'Add a crew member', sub: [T('name', 'Name'), T('role', 'Role', { ph: 'Direction, Music, Lights...' }), { k: 'image', label: 'Photo', type: 'image', folder: 'crew' }] },
      T('trailerUrl', 'Trailer (YouTube link)', { type: 'url' }), T('bookUrl', 'Ticket link (optional)', { type: 'url', hint: 'If empty, the button opens a booking request form.' }), PUB],
    title: i => i.title, sub: i => [i.subtitle, `${(i.cast || []).length} cast · ${(i.crew || []).length} crew`].filter(Boolean).join(' · '), thumb: i => i.poster },
  workshops: { label: 'Workshops', one: 'workshop', icon: 'book', order: true, folder: 'workshops',
    intro: 'Workshops and training programmes shown on the home page.',
    fields: [T('title', 'Title', { req: true }), { k: 'image', label: 'Photo', type: 'image', folder: 'workshops' }, T('when', 'When / where', { hint: 'Optional' }), { k: 'description', label: 'Description', type: 'textarea' }, PUB],
    title: i => i.title, sub: i => i.when || i.description, thumb: i => i.image },
  albums: { label: 'Gallery', one: 'album', icon: 'img', order: true, folder: 'gallery',
    intro: 'Albums of photos and videos. You can add photos from the media library, upload new ones, or import a whole folder at once.',
    fields: [T('title', 'Album title', { req: true }), { k: 'date', label: 'Date (optional)', type: 'date' }, T('description', 'Short description'), { k: 'cover', label: 'Cover (uses the first photo if empty)', type: 'image', folder: 'gallery' },
      { k: 'items', label: 'Photos and videos', type: 'items' }, PUB],
    title: i => i.title, sub: i => `${(i.items || []).length} item(s)`, thumb: i => i.cover || i.items?.[0]?.src },
  team: { label: 'Team', one: 'team member', icon: 'users', order: true, folder: 'members',
    intro: 'People shown on the Team page and the home page. Clicking a member opens their summary and Facebook / Instagram links. "Core team" members are listed first.',
    fields: [T('name', 'Name', { req: true }), T('role', 'Role', { ph: 'Actor, Musician...' }), { k: 'group', label: 'Group', type: 'select', opts: [['core', 'Core team (listed first)'], ['member', 'Member']], def: 'member' }, { k: 'image', label: 'Photo', type: 'image', folder: 'members' }, { k: 'bio', label: 'Summary about this member', type: 'textarea', hint: 'Shown when a visitor clicks the member. A few lines about their journey, roles and achievements.' },
      { type: 'row', fields: [T('facebook', 'Facebook profile link', { hint: 'e.g. facebook.com/yourname', ph: 'https://facebook.com/...' }), T('instagram', 'Instagram profile link', { hint: 'Link or @username', ph: '@username' })] }, PUB],
    title: i => i.name, sub: i => [i.role, i.facebook && 'Facebook', i.instagram && 'Instagram'].filter(Boolean).join(' · '), thumb: i => i.image },
};
const SETTING_TABS = [
  { id: 'hero', label: 'Home hero', fields: [T('hero.kicker', 'Badge text', { hint: 'Small pill above the headline' }), { k: 'hero.title', label: 'Headline', type: 'textarea', hint: 'Press Enter for a new line, or leave it and lines wrap automatically.' }, { k: 'hero.subtitle', label: 'Intro text', type: 'textarea' },
    { k: 'hero.image', label: 'Hero photo (shown inside the circle)', type: 'image', folder: 'hero' }, { k: 'hero.badgeImage', label: 'Small round badge (jubilee logo)', type: 'image', folder: 'branding' }, { type: 'row', fields: [T('hero.ctaText', 'Button text'), T('hero.ctaLink', 'Button link', { hint: 'events.html' })] },
    { k: 'stats', label: 'Numbers under the headline', type: 'rep', add: 'Add a number', sub: [T('value', 'Number', { ph: '25' }), T('label', 'Label', { ph: 'years on stage' })] }] },
  { id: 'director', label: 'Director', fields: [{ type: 'row', fields: [T('director.name', 'Name'), T('director.role', 'Role')] }, { k: 'director.image', label: 'Photo', type: 'image', folder: 'director' }, { k: 'director.quote', label: 'Quote (optional)', type: 'textarea' }, { k: 'director.bio', label: 'Biography', type: 'textarea', tall: true, hint: 'The first paragraph is shown on the home page. The rest opens with "Read the full story".' }] },
  { id: 'about', label: 'Mission & objectives', fields: [T('mission.title', 'Mission heading'), { k: 'mission.text', label: 'Mission text', type: 'textarea' }, T('objectives.title', 'Objectives heading'), { k: 'objectives.text', label: 'Objectives text', type: 'textarea' }] },
  { id: 'support', label: 'Donate / support', fields: [T('support.title', 'Heading'), { k: 'support.text', label: 'Text', type: 'textarea' }, { k: 'support.image', label: 'Image', type: 'image', folder: 'support' }, T('support.donateLink', 'Online donation link (optional)', { type: 'url' }), T('support.upiId', 'UPI ID (optional)', { hint: 'Shown with a copy button' }), { k: 'support.note', label: 'Extra note', type: 'textarea' }] },
  { id: 'contact', label: 'Contact & social', fields: [{ type: 'row', fields: [T('contact.email', 'Email'), T('contact.phone', 'Phone')] }, { k: 'contact.address', label: 'Address', type: 'textarea' }, T('contact.mapLink', 'Map link', { type: 'url' }), { type: 'row', fields: [T('social.facebook', 'Facebook', { type: 'url' }), T('social.youtube', 'YouTube', { type: 'url' })] }, { type: 'row', fields: [T('social.instagram', 'Instagram', { type: 'url' }), T('social.whatsapp', 'WhatsApp link', { type: 'url', hint: 'https://wa.me/91XXXXXXXXXX' })] }, T('footerNote', 'Footer copyright note')] },
  { id: 'brand', label: 'Branding', fields: [T('siteName', 'Site name'), T('tagline', 'Tagline'), { k: 'logo', label: 'Logo', type: 'image', folder: 'branding' }, { k: 'favicon', label: 'Browser tab icon', type: 'image', folder: 'branding' }] },
];

/* ---------- form builder ---------- */
function fieldHTML(f, draft, base = '') {
  if (f.type === 'row') return `<div class="grid2">${f.fields.map(x => fieldHTML(x, draft, base)).join('')}</div>`;
  const path = base + f.k, v = getp(draft, path), id = 'f_' + path.replace(/\W/g, '_');
  const hint = f.hint ? `<span class="hint">${esc(f.hint)}</span>` : '';
  switch (f.type) {
    case 'bool': return `<div class="field"><label style="display:flex;align-items:center;gap:12px;font-weight:600"><span class="switch"><input type="checkbox" data-path="${path}" ${v ?? f.def ? 'checked' : ''}><i></i></span>${esc(f.label)}</label>${hint}</div>`;
    case 'textarea': return `<div class="field"><label for="${id}">${esc(f.label)}</label>${hint}<textarea id="${id}" class="${f.tall ? 'tall' : ''}" data-path="${path}">${esc(v)}</textarea></div>`;
    case 'select': return `<div class="field"><label for="${id}">${esc(f.label)}</label><select id="${id}" data-path="${path}">${f.opts.map(([a, b]) => `<option value="${a}" ${(v || f.def) === a ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select></div>`;
    case 'image': return `<div class="field"><span class="lbl">${esc(f.label)}</span>${hint}<div class="imgfield"><div class="pv">${v ? `<img src="${esc(v)}" alt="">` : 'No image'}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn ghost sm" data-act="pick" data-path="${path}" data-folder="${f.folder || 'general'}">${v ? 'Change image' : 'Choose or upload image'}</button>${v ? `<button type="button" class="btn danger sm" data-act="clear" data-path="${path}">Remove</button>` : ''}</div></div></div>`;
    case 'rep': {
      const arr = v || [];
      return `<div class="field"><span class="lbl">${esc(f.label)}</span><div class="rep">${arr.map((it, i) => `<div class="rep-item"><div class="rh"><span>#${i + 1}</span><div>
        <button type="button" class="icon" data-act="rep-up" data-path="${path}" data-i="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Move up">${svg('up')}</button>
        <button type="button" class="icon" data-act="rep-down" data-path="${path}" data-i="${i}" ${i === arr.length - 1 ? 'disabled' : ''} aria-label="Move down">${svg('down')}</button>
        <button type="button" class="icon" data-act="rep-del" data-path="${path}" data-i="${i}" aria-label="Remove">${svg('trash')}</button></div></div>
        ${f.sub.map(s => s.type === 'image' ? `<div class="field" style="margin:0"><label style="font-weight:600;font-size:13px">${esc(s.label)}</label><div class="imgfield" style="gap:10px"><div class="pv" style="width:64px;height:64px;border-radius:50%">${it[s.k] ? `<img src="${esc(it[s.k])}" alt="">` : 'None'}</div><button type="button" class="btn ghost sm" data-act="pick" data-path="${path}.${i}.${s.k}" data-folder="${s.folder || 'general'}">${it[s.k] ? 'Change' : 'Choose or upload'}</button>${it[s.k] ? `<button type="button" class="btn danger sm" data-act="clear" data-path="${path}.${i}.${s.k}">Remove</button>` : ''}</div></div>` : `<div class="field" style="margin:0"><label style="font-weight:600;font-size:13px">${esc(s.label)}</label><input type="text" data-path="${path}.${i}.${s.k}" value="${esc(it[s.k])}" placeholder="${esc(s.ph || '')}"></div>`).join('')}</div>`).join('')}
        <button type="button" class="btn ghost sm" style="justify-self:start" data-act="rep-add" data-path="${path}">${svg('plus').replace('<svg', '<svg width="16" height="16" style="fill:none;stroke:currentColor;stroke-width:2.4"')} ${esc(f.add)}</button></div></div>`;
    }
    case 'items': {
      const arr = v || [];
      return `<div class="field"><span class="lbl">${esc(f.label)} (${arr.length})</span>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px"><button type="button" class="btn sm" data-act="add-photos" data-path="${path}">Add photos from library / upload</button><button type="button" class="btn ghost sm" data-act="add-video" data-path="${path}">Add YouTube video</button></div>
        ${arr.length ? `<div class="items-grid">${arr.map((it, i) => `<div class="it"><div class="im">${it.type === 'video' ? `<div class="vd">Video<br><small>${esc(it.url)}</small></div>` : `<img src="${esc(it.src)}" alt="" loading="lazy">`}
          <div class="bar"><button type="button" class="icon" data-act="rep-up" data-path="${path}" data-i="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Move earlier">${svg('up')}</button><button type="button" class="icon" data-act="rep-down" data-path="${path}" data-i="${i}" ${i === arr.length - 1 ? 'disabled' : ''} aria-label="Move later">${svg('down')}</button><button type="button" class="icon" data-act="rep-del" data-path="${path}" data-i="${i}" aria-label="Remove">${svg('x')}</button></div></div>
          <input type="text" data-path="${path}.${i}.caption" value="${esc(it.caption)}" placeholder="Caption (optional)" aria-label="Caption"></div>`).join('')}</div>` : '<div class="empty" style="padding:24px">No photos yet.</div>'}</div>`;
    }
    default: return `<div class="field"><label for="${id}">${esc(f.label)}${f.req ? ' *' : ''}</label>${hint}<input id="${id}" type="${f.type === 'url' ? 'text' : f.type}" data-path="${path}" value="${esc(v)}" placeholder="${esc(f.ph || '')}" ${f.type === 'url' ? 'inputmode="url"' : ''}></div>`;
  }
}
function bindForm(root, draft, rerender) {
  root.addEventListener('input', e => { const p = e.target.dataset.path; if (p && e.target.type !== 'checkbox') setp(draft, p, e.target.value); });
  root.addEventListener('change', e => { const p = e.target.dataset.path; if (p) setp(draft, p, e.target.type === 'checkbox' ? e.target.checked : e.target.value); });
  root.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const p = b.dataset.path, i = +b.dataset.i, act = b.dataset.act;
    const arr = () => { let a = getp(draft, p); if (!Array.isArray(a)) { a = []; setp(draft, p, a); } return a; };
    if (act === 'pick') { const url = await pickImage({ folder: b.dataset.folder }); if (url) { setp(draft, p, url); rerender(); } }
    else if (act === 'clear') { setp(draft, p, ''); rerender(); }
    else if (act === 'rep-add') { const f = findField(p); const o = {}; (f?.sub || []).forEach(s => o[s.k] = ''); arr().push(o); rerender(); }
    else if (act === 'rep-del') { arr().splice(i, 1); rerender(); }
    else if (act === 'rep-up' && i > 0) { const a = arr(); [a[i - 1], a[i]] = [a[i], a[i - 1]]; rerender(); }
    else if (act === 'rep-down') { const a = arr(); if (i < a.length - 1) { [a[i + 1], a[i]] = [a[i], a[i + 1]]; rerender(); } }
    else if (act === 'add-photos') { const urls = await pickImage({ folder: 'gallery', multi: true }); if (urls?.length) { const a = arr(); urls.forEach(u => { if (!a.some(x => x.src === u)) a.push({ type: 'image', src: u, url: '', caption: '' }); }); rerender(); } }
    else if (act === 'add-video') {
      const u = await dialog({ title: 'Add a YouTube video', body: '<p class="hint">Paste the video link.</p>', ok: 'Add video', input: { placeholder: 'https://www.youtube.com/watch?v=...' } });
      if (u && /(youtu\.be\/|youtube\.com\/)/.test(u)) { arr().push({ type: 'video', src: '', url: u.trim(), caption: '' }); rerender(); } else if (u) toast('That does not look like a YouTube link.', true);
    }
  });
}
let FIELD_LOOKUP = [];
const findField = p => { const key = p.replace(/\.\d+.*/, ''); return FIELD_LOOKUP.flatMap(f => f.type === 'row' ? f.fields : [f]).find(f => f.k === key); };

/* ---------- drawer editor ---------- */
function drawer({ title, fields, draft, onSave, saveLabel = 'Save' }) {
  FIELD_LOOKUP = fields;
  const scrim = document.createElement('div'); scrim.className = 'scrim';
  const dr = document.createElement('aside'); dr.className = 'drawer'; dr.setAttribute('role', 'dialog'); dr.setAttribute('aria-modal', 'true'); dr.setAttribute('aria-label', title);
  dr.innerHTML = `<header><h2>${esc(title)}</h2><button class="icon" data-close aria-label="Close">${svg('x')}</button></header><div class="body"></div><footer><button class="btn ghost" data-close>Cancel</button><button class="btn" data-save>${saveLabel}</button></footer>`;
  document.body.append(scrim, dr);
  requestAnimationFrame(() => { scrim.classList.add('open'); dr.classList.add('open'); });
  const body = $('.body', dr);
  const render = () => { const st = body.scrollTop; body.innerHTML = fields.map(f => fieldHTML(f, draft)).join(''); body.scrollTop = st; };
  render(); bindForm(body, draft, render);
  const close = () => { scrim.classList.remove('open'); dr.classList.remove('open'); setTimeout(() => { scrim.remove(); dr.remove(); }, 450); document.removeEventListener('keydown', esck); };
  const esck = e => { if (e.key === 'Escape' && !$('.modal')) close(); };
  document.addEventListener('keydown', esck);
  scrim.onclick = close; $$('[data-close]', dr).forEach(b => b.onclick = close);
  $('[data-save]', dr).onclick = async ev => {
    const btn = ev.currentTarget; btn.disabled = true;
    try { if (await onSave(draft) !== false) close(); } catch (e) { if (e.message !== 'auth') toast(e.message, true); }
    btn.disabled = false;
  };
  setTimeout(() => $('input[type=text],textarea', body)?.focus(), 400);
}

/* ---------- uploads ---------- */
async function prepareFile(file, optimize) {
  if (!optimize || !/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 700 * 1024) return file;
  try {
    const bmp = await createImageBitmap(file); const max = 2400, sc = Math.min(1, max / Math.max(bmp.width, bmp.height));
    if (sc === 1 && file.size < 2.5e6) return file;
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * sc); c.height = Math.round(bmp.height * sc);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
    const blob = await new Promise(r => c.toBlob(r, type, .86));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, type === 'image/png' ? '.png' : '.jpg'), { type });
  } catch { return file; }
}
function xhrUpload(file, folder, onprog) {
  return new Promise((res, rej) => {
    const fd = new FormData(); fd.append('folder', folder); fd.append('file', file, file.name);
    const x = new XMLHttpRequest(); x.open('POST', '/api/admin/media/upload'); x.setRequestHeader('X-Requested-With', 'tl');
    x.upload.onprogress = e => e.lengthComputable && onprog(e.loaded / e.total);
    x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch { } x.status === 200 ? res(j) : rej(new Error(j.error || 'Upload failed')); };
    x.onerror = () => rej(new Error('Network error while uploading')); x.send(fd);
  });
}
/* items: [{file, folder}] */
async function uploadAll(items, optimize = true) {
  const imgs = items.filter(i => /^image\//.test(i.file.type) || /\.(jpe?g|png|webp|gif)$/i.test(i.file.name));
  if (!imgs.length) { toast('No images found. Use JPG, PNG, WebP or GIF.', true); return []; }
  const box = document.createElement('div'); box.className = 'prog'; box.innerHTML = '<b>Uploading…</b><div class="bar-o"><i></i></div><small></small>'; document.body.appendChild(box);
  const bar = $('i', box), small = $('small', box), out = []; let done = 0, failed = 0;
  const queue = [...imgs];
  const worker = async () => {
    while (queue.length) {
      const it = queue.shift();
      small.textContent = it.file.name;
      try { const f = await prepareFile(it.file, optimize); out.push(await xhrUpload(f, it.folder, p => bar.style.width = ((done + p) / imgs.length * 100) + '%')); }
      catch (e) { failed++; toast(`${it.file.name}: ${e.message}`, true); }
      done++; bar.style.width = (done / imgs.length * 100) + '%'; $('b', box).textContent = `Uploading ${Math.min(done + 1, imgs.length)} of ${imgs.length}…`;
    }
  };
  await Promise.all([worker(), worker()]);
  box.remove();
  if (out.length) toast(`Uploaded ${out.length} image${out.length > 1 ? 's' : ''}${failed ? `, ${failed} failed` : ''}`);
  return out;
}
/* read dropped folders */
async function filesFromDrop(dt) {
  const out = [];
  const walk = async (entry, prefix) => {
    if (entry.isFile) await new Promise(r => entry.file(f => { out.push({ file: f, rel: prefix + f.name }); r(); }, r));
    else if (entry.isDirectory) {
      const rd = entry.createReader(); let batch;
      do { batch = await new Promise(r => rd.readEntries(r, () => r([]))); for (const e of batch) await walk(e, prefix + entry.name + '/'); } while (batch.length);
    }
  };
  const entries = [...dt.items].map(i => i.webkitGetAsEntry?.()).filter(Boolean);
  if (entries.length) for (const e of entries) await walk(e, ''); else [...dt.files].forEach(f => out.push({ file: f, rel: f.name }));
  return out;
}
const relFolder = rel => rel.split('/').slice(0, -1).join('/');

/* ---------- media browser (used by library + picker) ---------- */
function mountMedia(host, { pick, multi, folder, onChange }) {
  let folders = [], cur = folder || '', sel = new Set(), optimize = true;
  const mediaCount = f => f.files.length;
  const load = async () => { folders = (await api('GET', 'media')).folders; if (cur && !folders.some(f => f.path === cur)) cur = folders[0]?.path || ''; if (!cur) cur = folders[0]?.path || ''; paint(); };
  const curF = () => folders.find(f => f.path === cur);
  const paint = () => {
    const f = curF();
    host.innerHTML = `<div class="media"><div class="folders"><button class="btn sm" data-a="newf" style="margin-bottom:8px">${svg('plus').replace('<svg', '<svg width="16" height="16" style="fill:none;stroke:#fff;stroke-width:2.4"')} New folder</button>
      ${folders.map(x => `<button class="folder ${x.path === cur ? 'on' : ''}" data-f="${esc(x.path)}">${svg('folder')}<span>${esc(x.path)}</span><small>${mediaCount(x)}</small></button>`).join('') || '<p class="hint">No folders yet. Create one or upload a folder.</p>'}</div>
      <div><div class="drop" id="drop">Drop images or whole folders here<small>or use the buttons below. Photos in this folder: ${cur ? esc(cur) : 'none selected'}</small></div>
      <div class="m-tools"><button class="btn sm" data-a="up" ${cur ? '' : 'disabled'}>Upload images</button><button class="btn ghost sm" data-a="upf">Upload a folder from your computer</button>
        <label style="display:flex;gap:8px;align-items:center;font-size:13.5px;font-weight:600"><input type="checkbox" id="opt" ${optimize ? 'checked' : ''}> Shrink very large photos</label><span class="sp"></span>
        ${pick && multi && f ? `<button class="btn ghost sm" data-a="all">Select all ${f.files.length}</button>` : ''}
        ${!pick && f ? `<button class="btn ghost sm" data-a="renf">Rename folder</button><button class="btn danger sm" data-a="delf">Delete folder</button>` : ''}</div>
      ${f && f.files.length ? `<div class="thumbs">${f.files.map(x => `<button class="th2 ${sel.has(x.url) ? 'sel' : ''}" data-u="${esc(x.url)}" title="${esc(x.name)}"><img src="${esc(x.url)}" alt="" loading="lazy">${pick && multi ? `<span class="ck">${sel.has(x.url) ? '✓' : ''}</span>` : ''}<span class="nm">${esc(x.name)} · ${(x.size / 1024).toFixed(0)} KB</span></button>`).join('')}</div>` : `<div class="empty"><b>${cur ? 'This folder is empty' : 'No folder selected'}</b>Drop photos here or press "Upload images".</div>`}
      ${!pick && sel.size ? `<div class="m-tools" style="margin-top:14px;position:sticky;bottom:0;background:#fff;padding:10px;border:1px solid var(--line);border-radius:14px"><b>${sel.size} selected</b><span class="sp"></span><button class="btn ghost sm" data-a="mv">Move to folder</button><button class="btn danger sm" data-a="del">Delete</button></div>` : ''}
      </div></div>`;
    $('#opt', host).onchange = e => optimize = e.target.checked;
    const drop = $('#drop', host);
    ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', async e => {
      const files = await filesFromDrop(e.dataTransfer);
      const hasDirs = files.some(f => f.rel.includes('/'));
      await doUpload(files.map(f => ({ file: f.file, folder: hasDirs ? relFolder(f.rel) : cur })).filter(x => x.folder));
    });
  };
  const doUpload = async items => { if (!items.length) { toast('Pick a folder first.', true); return; } const r = await uploadAll(items, optimize); if (r.length) { cur = r[0].folder; await load(); onChange && onChange(); } };
  const chooser = (dirMode) => { const i = document.createElement('input'); i.type = 'file'; i.multiple = true; i.accept = 'image/*'; if (dirMode) i.webkitdirectory = true; i.onchange = () => {
    const files = [...i.files]; if (dirMode) doUpload(files.map(f => ({ file: f, folder: relFolder(f.webkitRelativePath) }))); else doUpload(files.map(f => ({ file: f, folder: cur }))); }; i.click(); };
  host.addEventListener('click', async e => {
    const fb = e.target.closest('[data-f]'); if (fb) { cur = fb.dataset.f; if (!multi) sel.clear(); paint(); return; }
    const th = e.target.closest('[data-u]');
    if (th) {
      const u = th.dataset.u;
      if (pick && !multi) { host.dispatchEvent(new CustomEvent('picked', { detail: [u] })); return; }
      sel.has(u) ? sel.delete(u) : sel.add(u); paint(); if (pick) host.dispatchEvent(new CustomEvent('selchange', { detail: [...sel] })); return;
    }
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
    await guard(async () => {
      if (a === 'newf') { const n = await dialog({ title: 'New folder', ok: 'Create folder', input: { placeholder: 'e.g. Rangmanch 2026' } }); if (n) { const r = await api('POST', 'media/folder', { name: n }); cur = r.path; await load(); onChange && onChange(); } }
      else if (a === 'up') chooser(false); else if (a === 'upf') chooser(true);
      else if (a === 'all') { curF().files.forEach(x => sel.add(x.url)); paint(); host.dispatchEvent(new CustomEvent('selchange', { detail: [...sel] })); }
      else if (a === 'renf') { const n = await dialog({ title: 'Rename folder', ok: 'Rename', input: { value: cur } }); if (n && n !== cur) { const r = await api('POST', 'media/rename-folder', { from: cur, to: n }); cur = r.path; await refresh(); await load(); toast('Folder renamed. Image links were updated.'); } }
      else if (a === 'delf') { if (await confirmBox('Delete this folder?', `Delete "<b>${esc(cur)}</b>" and all ${curF().files.length} image(s) inside it? Pages that use these images will show gaps. This cannot be undone.`)) { await api('DELETE', 'media/folder?path=' + encodeURIComponent(cur)); cur = ''; await load(); toast('Folder deleted'); } }
      else if (a === 'del') { if (await confirmBox('Delete selected images?', `${sel.size} image(s) will be deleted permanently. Pages that use them will show gaps.`)) { for (const u of sel) await api('DELETE', 'media/file?url=' + encodeURIComponent(u)); sel.clear(); await load(); toast('Deleted'); } }
      else if (a === 'mv') { const n = await dialog({ title: 'Move to folder', body: '<p class="hint">Type an existing or new folder name. Links on the website are updated automatically.</p>', ok: 'Move', input: { value: cur } }); if (n) { for (const u of sel) await api('POST', 'media/move', { url: u, folder: n }); sel.clear(); cur = n; await refresh(); await load(); toast('Moved'); } }
    });
  });
  host.getSelection = () => [...sel]; host.currentFolder = () => curF();
  host.currentTree = () => folders.filter(x => x.path === cur || x.path.startsWith(cur + '/')).flatMap(x => x.files);
  guard(load);
  return host;
}
function pickImage({ folder, multi }) {
  return new Promise(res => {
    const m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = `<div class="box wide" role="dialog" aria-modal="true" aria-label="Choose image"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px"><h3 style="margin:0">${multi ? 'Choose photos' : 'Choose an image'}</h3><button class="icon" data-x aria-label="Close">${svg('x')}</button></div>
      <p class="hint" style="margin:0 0 12px">${multi ? 'Tick the photos to add, or select a folder and add all of its photos at once.' : 'Click a picture to use it, or upload a new one below.'}</p><div id="pk"></div>
      ${multi ? '<div class="acts"><button class="btn ghost" data-folder>Add whole folder (with subfolders)</button><button class="btn" data-ok>Add selected</button></div>' : ''}</div>`;
    document.body.appendChild(m);
    const host = $('#pk', m); const done = v => { m.remove(); res(v); };
    mountMedia(host, { pick: true, multi, folder });
    host.addEventListener('picked', e => done(e.detail[0]));
    $('[data-x]', m).onclick = () => done(null);
    m.addEventListener('mousedown', e => { if (e.target === m) done(null); });
    if (multi) {
      $('[data-ok]', m).onclick = () => { const s = host.getSelection(); s.length ? done(s) : toast('Tick at least one photo.', true); };
      $('[data-folder]', m).onclick = () => { const all = host.currentTree(); all.length ? done(all.map(x => x.url)) : toast('This folder has no images.', true); };
    }
  });
}

/* ---------- views ---------- */
const NAV = [
  ['Overview', [['dashboard', 'Dashboard', 'home']]],
  ['Content', [['col:events', 'Events', 'cal'], ['col:ribbon', 'Event ribbon', 'tag'], ['col:news', 'News', 'news'], ['col:productions', 'Productions', 'film'], ['col:workshops', 'Workshops', 'book'], ['col:albums', 'Gallery', 'img'], ['col:team', 'Team', 'users']]],
  ['Site', [['settings', 'Site settings', 'gear'], ['media', 'Media library', 'folder']]],
  ['People', [['inbox', 'Inbox', 'mail'], ['subs', 'Subscribers', 'list'], ['mail', 'Email settings', 'send']]],
  ['Account', [['account', 'Password & backup', 'key']]],
];
function shell() {
  const unread = S.data.messages.filter(m => !m.read).length;
  $('#root').innerHTML = `<div class="shell"><aside class="side" id="side"><a class="brand" href="/" target="_blank" rel="noopener"><img src="/uploads/branding/thealight-logo.png" alt=""><div><b>Thealight</b><small>Admin panel</small></div></a>
    ${NAV.map(([h, items]) => `<h4>${h}</h4>${items.map(([id, l, ic]) => `<button class="nav ${S.view === id ? 'on' : ''}" data-v="${id}">${svg(ic)}<span>${l}</span>${id === 'inbox' && unread ? `<span class="count">${unread}</span>` : ''}</button>`).join('')}`).join('')}
    <div class="foot"><a class="btn ghost sm" href="/" target="_blank" rel="noopener">View website ${svg('ext').replace('<svg', '<svg width="15" height="15" style="fill:none;stroke:currentColor;stroke-width:2.2"')}</a><button class="btn danger sm" id="logout">${svg('out').replace('<svg', '<svg width="15" height="15" style="fill:none;stroke:currentColor;stroke-width:2.2"')} Sign out</button></div></aside>
    <main class="main" id="main"></main></div>`;
  $$('[data-v]').forEach(b => b.onclick = () => { S.view = b.dataset.v; $('#side').classList.remove('open'); render(); });
  $('#logout').onclick = async () => { await fetch('/api/logout', { method: 'POST' }); showLogin(); };
}
function render() {
  shell();
  const m = $('#main'), v = S.view;
  const menu = '<button class="menu-btn" id="menu" aria-label="Open menu">☰ Menu</button>';
  const head = (t, sub, acts = '') => `<div class="top"><div style="display:flex;gap:12px;align-items:center">${menu}<div><h1>${t}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div></div><div class="acts">${acts}</div></div>`;
  if (v === 'dashboard') viewDashboard(m, head);
  else if (v.startsWith('col:')) viewCollection(m, v.slice(4), head);
  else if (v === 'settings') viewSettings(m, head);
  else if (v === 'media') viewMedia(m, head);
  else if (v === 'inbox') viewInbox(m, head);
  else if (v === 'subs') viewSubs(m, head);
  else if (v === 'mail') viewMail(m, head);
  else if (v === 'account') viewAccount(m, head);
  $('#menu')?.addEventListener('click', () => $('#side').classList.toggle('open'));
  window.scrollTo(0, 0);
}

function viewDashboard(m, head) {
  const d = S.data, today = new Date().toISOString().slice(0, 10);
  const photos = d.albums.reduce((n, a) => n + (a.items || []).length, 0);
  const stat = (n, l, v) => `<button class="stat" data-go="${v}"><b>${n}</b><span>${l}</span></button>`;
  m.innerHTML = head('Welcome back', 'Everything you change here appears on the website straight away.', '<a class="btn ghost" href="/" target="_blank" rel="noopener">View website</a>') +
    (d.isDefault ? `<div class="warn"><b>Change the default password.</b> You are still using the starting password.<button class="btn sm" data-go="account">Change it now</button></div>` : '') +
    `<div class="stats">${stat(d.events.filter(e => e.date >= today).length, 'Upcoming events', 'col:events')}${stat(d.news.length, 'News posts', 'col:news')}${stat(d.productions.length, 'Productions', 'col:productions')}${stat(d.workshops.length, 'Workshops', 'col:workshops')}${stat(photos, 'Gallery photos & videos', 'col:albums')}${stat(d.team.length, 'Team members', 'col:team')}${stat(d.messages.filter(x => !x.read).length, 'Unread messages', 'inbox')}${stat(d.subscribers.length, 'Subscribers', 'subs')}</div>
    <div class="card"><h2>Quick actions</h2><div class="quick"><button class="btn" data-add="events">+ New event</button><button class="btn" data-add="news">+ New news post</button><button class="btn" data-add="ribbon">+ Ribbon message</button><button class="btn" data-add="productions">+ New production</button><button class="btn" data-add="albums">+ New gallery album</button><button class="btn" data-add="team">+ Team member</button><button class="btn ghost" data-go="media">Upload images</button></div></div>
    <div class="card"><h2>Latest messages</h2>${d.messages.length ? d.messages.slice(0, 4).map(x => `<div class="msg ${x.read ? '' : 'unread'}" style="margin-bottom:10px"><div class="mh"><b>${esc(x.name)}</b><span class="row"><span class="tag" style="margin:0">${x.type === 'booking' ? 'Booking' : 'Message'}</span></span></div><div class="meta">${esc(x.subject || '')} · ${new Date(x.createdAt).toLocaleString()}</div></div>`).join('') + '<button class="btn ghost sm" data-go="inbox">Open inbox</button>' : '<p class="hint">No messages yet. Contact form and booking requests land here.</p>'}</div>`;
  $$('[data-go]', m).forEach(b => b.onclick = () => { S.view = b.dataset.go; render(); });
  $$('[data-add]', m).forEach(b => b.onclick = () => { S.view = 'col:' + b.dataset.add; render(); editItem(b.dataset.add); });
}

function viewCollection(m, key, head) {
  const c = COLS[key], items = [...S.data[key]];
  if (c.date) items.sort((a, b) => (b.date || '').localeCompare(a.date || '')); else items.sort((a, b) => (a.order || 0) - (b.order || 0));
  m.innerHTML = head(c.label, c.intro, `<button class="btn" id="add">+ Add ${c.one}</button>`) +
    (items.length ? `<div class="list">${items.map((it, i) => `<div class="row"><div class="th">${c.thumb && c.thumb(it) ? `<img src="${esc(c.thumb(it))}" alt="" loading="lazy">` : esc((c.title(it) || '?')[0])}</div>
      <div class="t"><b>${esc(c.title(it))}${c.tag ? `<span class="tag">${c.tag(it)}</span>` : ''}${it.published === false ? '<span class="tag draft">Hidden</span>' : ''}</b><span>${esc(c.sub ? c.sub(it) : '')}</span></div>
      <div class="acts"><label class="switch" title="Show on website"><input type="checkbox" data-pub="${it.id}" ${it.published !== false ? 'checked' : ''} aria-label="Show on website"><i></i></label>
        ${c.order ? `<button class="icon" data-mv="${it.id}" data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="Move up">${svg('up')}</button><button class="icon" data-mv="${it.id}" data-d="1" ${i === items.length - 1 ? 'disabled' : ''} aria-label="Move down">${svg('down')}</button>` : ''}
        <button class="icon" data-edit="${it.id}" aria-label="Edit">${svg('edit')}</button><button class="icon" data-del="${it.id}" aria-label="Delete">${svg('trash')}</button></div></div>`).join('')}</div>`
      : `<div class="empty"><b>No ${c.label.toLowerCase()} yet</b>Press "Add ${c.one}" to create the first one.</div>`);
  $('#add', m).onclick = () => editItem(key);
  $$('[data-edit]', m).forEach(b => b.onclick = () => editItem(key, S.data[key].find(x => x.id === b.dataset.edit)));
  $$('[data-del]', m).forEach(b => b.onclick = () => guard(async () => {
    const it = S.data[key].find(x => x.id === b.dataset.del);
    if (await confirmBox(`Delete this ${c.one}?`, `"<b>${esc(c.title(it))}</b>" will be removed from the website.`)) { await api('DELETE', `${key}/${it.id}`); await refresh(); render(); toast('Deleted'); }
  }));
  $$('[data-pub]', m).forEach(b => b.onchange = () => guard(async () => { const it = S.data[key].find(x => x.id === b.dataset.pub); await api('PUT', `${key}/${it.id}`, { ...it, published: b.checked }); await refresh(); render(); toast(b.checked ? 'Now visible on the website' : 'Hidden from the website'); }));
  $$('[data-mv]', m).forEach(b => b.onclick = () => guard(async () => {
    const ids = items.map(x => x.id), i = ids.indexOf(b.dataset.mv), j = i + (+b.dataset.d);
    [ids[i], ids[j]] = [ids[j], ids[i]]; await api('POST', `${key}/reorder`, { ids }); await refresh(); render();
  }));
}
function editItem(key, item) {
  const c = COLS[key], draft = clone(item || {});
  c.fields.flatMap(f => f.type === 'row' ? f.fields : [f]).forEach(f => { if (draft[f.k] === undefined) draft[f.k] = f.type === 'bool' ? !!f.def : f.type === 'rep' || f.type === 'items' ? [] : f.def || ''; });
  if (!item && c.date && !draft.date) draft.date = new Date().toISOString().slice(0, 10);
  drawer({ title: `${item ? 'Edit' : 'Add'} ${c.one}`, fields: c.fields, draft, saveLabel: item ? 'Save changes' : `Add ${c.one}`,
    onSave: async d => {
      for (const f of c.fields.flatMap(f => f.type === 'row' ? f.fields : [f])) if (f.req && !String(d[f.k] || '').trim()) { toast(`"${f.label.replace(' *', '')}" is required.`, true); return false; }
      if (key === 'albums' && !d.cover && d.items?.find(i => i.src)) d.cover = d.items.find(i => i.src).src;
      if (key === 'events') d.slots = (d.slots || []).filter(s => s.time || s.title);
      if (key === 'productions') { d.cast = (d.cast || []).filter(x => (x.name || '').trim()); d.crew = (d.crew || []).filter(x => (x.name || '').trim()); }
      await api(item ? 'PUT' : 'POST', item ? `${key}/${item.id}` : key, d);
      await refresh(); render(); toast(item ? 'Saved' : `${c.one[0].toUpperCase() + c.one.slice(1)} added`);
    } });
}

function viewSettings(m, head) {
  const draft = clone(S.data.settings);
  ['hero', 'director', 'mission', 'objectives', 'support', 'contact', 'social'].forEach(k => draft[k] = draft[k] || {}); draft.stats = draft.stats || [];
  let tab = S.settingsTab || 'hero';
  const paint = () => {
    const t = SETTING_TABS.find(x => x.id === tab); FIELD_LOOKUP = t.fields;
    m.innerHTML = head('Site settings', 'Text and images for the home page, director, contact details and more.', '<button class="btn" id="save">Save settings</button>') +
      `<div class="tabs">${SETTING_TABS.map(x => `<button class="tab ${x.id === tab ? 'on' : ''}" data-t="${x.id}">${x.label}</button>`).join('')}</div><div class="card" id="sf" style="max-width:820px">${t.fields.map(f => fieldHTML(f, draft)).join('')}</div>`;
    $$('[data-t]', m).forEach(b => b.onclick = () => { tab = S.settingsTab = b.dataset.t; paint(); });
    bindForm($('#sf', m), draft, () => { const y = scrollY; paint(); scrollTo(0, y); });
    $('#save', m).onclick = () => guard(async () => { await api('PUT', 'settings', draft); await refresh(); toast('Settings saved'); });
    $('#menu', m)?.addEventListener('click', () => $('#side').classList.toggle('open'));
  };
  paint();
}

function viewMedia(m, head) {
  m.innerHTML = head('Media library', 'All images live in folders. Upload single images, or pick a whole folder from your computer. Then choose them anywhere on the site.') + '<div class="card"><div id="mh"></div></div>';
  mountMedia($('#mh', m), { pick: false, onChange: refresh });
}

function viewInbox(m, head) {
  const msgs = S.data.messages;
  const confirmedInfo = c => c ? `<div class="okbox"><b>Confirmed</b> · ${esc(c.show)}${c.date ? ' · ' + esc(c.date) : ''}${c.time ? ' · ' + esc(c.time) : ''}<br>Seats: <b>${esc(c.seats)}</b> · ${c.emailed ? 'Email sent to ' + esc(c.sentTo) : 'No email sent'} · ${new Date(c.at).toLocaleString()}</div>` : '';
  m.innerHTML = head('Inbox', 'Contact messages and booking requests from the website.') +
    (msgs.length ? `<div class="list">${msgs.map(x => `<div class="msg ${x.read ? '' : 'unread'}"><div class="mh"><b>${esc(x.name)}</b><span class="tag" style="background:${x.type === 'booking' ? 'var(--red)' : 'var(--blush-2)'};color:${x.type === 'booking' ? '#fff' : 'var(--red-deep)'};padding:1px 10px;border-radius:99px;font-size:12px;font-weight:700">${x.type === 'booking' ? (x.status === 'confirmed' ? 'Booking confirmed' : 'Booking request') : 'Message'}</span>
      <span class="meta" style="margin-left:auto">${new Date(x.createdAt).toLocaleString()}</span></div>
      ${x.subject ? `<div><b>${esc(x.subject)}</b>${x.seats ? ` · ${esc(x.seats)} seat(s) requested` : ''}</div>` : ''}${x.message ? `<div class="body">${esc(x.message)}</div>` : ''}
      <div class="kv">${x.phone ? `<a href="tel:${esc(x.phone)}">${esc(x.phone)}</a>` : ''}${x.email ? `<a href="mailto:${esc(x.email)}">${esc(x.email)}</a>` : ''}</div>
      ${x.type === 'booking' ? confirmedInfo(x.confirmation) : ''}
      <div style="display:flex;gap:8px;margin-top:6px;flex-wrap:wrap">${x.type === 'booking' ? `<button class="btn sm" data-c="${x.id}">${x.status === 'confirmed' ? 'Resend / edit confirmation' : 'Confirm booking'}</button>` : ''}<button class="btn ghost sm" data-r="${x.id}">${x.read ? 'Mark unread' : 'Mark as read'}</button><button class="btn danger sm" data-d="${x.id}">Delete</button></div></div>`).join('')}</div>` : '<div class="empty"><b>Inbox is empty</b>Messages from the contact form and booking requests will show up here.</div>');
  $$('[data-c]', m).forEach(b => b.onclick = () => confirmBooking(msgs.find(y => y.id === b.dataset.c)));
  $$('[data-r]', m).forEach(b => b.onclick = () => guard(async () => { const x = msgs.find(y => y.id === b.dataset.r); await api('PATCH', `messages/${x.id}`, { read: !x.read }); await refresh(); render(); }));
  $$('[data-d]', m).forEach(b => b.onclick = () => guard(async () => { if (await confirmBox('Delete this message?', 'It will be removed permanently.')) { await api('DELETE', `messages/${b.dataset.d}`); await refresh(); render(); } }));
}

/* Confirm a booking: ask for seats + show details, preview the email, then send it */
async function confirmBooking(msg) {
  const d = S.data, past = e => e.date && e.date < new Date().toISOString().slice(0, 10);
  const events = [...d.events].sort((a, b) => (b.date || '').localeCompare(a.date || '')).sort((a, b) => past(a) - past(b));
  const ev0 = msg.refKind === 'event' ? d.events.find(e => e.id === msg.refId) : null;
  const pr0 = msg.refKind === 'production' ? d.productions.find(p => p.id === msg.refId) : null;
  const prev = msg.confirmation || {};
  const v = { show: prev.show || ev0?.title || pr0?.title || msg.subject || '', date: '', time: prev.time || ev0?.timeNote || '', venue: prev.venue || ev0?.venue || '', seats: prev.seats || '', seatCount: prev.seatCount || parseInt(msg.seats, 10) || '', note: prev.note || '', email: msg.email || prev.sentTo || '', image: ev0?.image || pr0?.poster || '', evId: ev0?.id || '' };
  v.date = ev0?.date || '';
  let cfgInfo = { configured: false }; try { cfgInfo = await api('GET', 'mail'); } catch { }
  const m = document.createElement('div'); m.className = 'modal';
  const slotOpts = e => (e?.slots || []).map((s, i) => `<option value="${i}">${esc(s.time)} · ${esc(s.title)}</option>`).join('');
  m.innerHTML = `<form class="box mid" role="dialog" aria-modal="true" aria-label="Confirm booking"><h3>Confirm booking for ${esc(msg.name)}</h3>
    <p class="hint" style="margin:0 0 12px">${msg.seats ? `Requested: ${esc(msg.seats)} seat(s). ` : ''}${msg.phone ? `Phone: ${esc(msg.phone)}.` : ''} A confirmation email with these details will be sent to the customer.</p>
    ${cfgInfo.configured ? '' : `<div class="warn" style="margin-bottom:12px">Email is not set up yet, so nothing can be sent. <button type="button" class="btn sm" data-setup>Set up email</button></div>`}
    <div class="field"><label for="cb_ev">Fill show details from an event (optional)</label><select id="cb_ev"><option value="">Choose an event…</option>${events.map(e => `<option value="${e.id}" ${e.id === v.evId ? 'selected' : ''}>${esc(e.title)} · ${esc(e.date || '')}${past(e) ? ' (past)' : ''}</option>`).join('')}</select></div>
    <div class="grid2"><div class="field"><label for="cb_show">Show name *</label><input id="cb_show" type="text" value="${esc(v.show)}"></div>
    <div class="field"><label for="cb_date">Date</label><input id="cb_date" type="date" value="${esc(v.date)}"></div></div>
    <div class="grid2"><div class="field"><label for="cb_time">Time</label><input id="cb_time" type="text" value="${esc(v.time)}" placeholder="6:30 PM"><select id="cb_slot" style="margin-top:6px" ${ev0?.slots?.length ? '' : 'hidden'}><option value="">Pick a time slot…</option>${slotOpts(ev0)}</select></div>
    <div class="field"><label for="cb_venue">Venue</label><input id="cb_venue" type="text" value="${esc(v.venue)}"></div></div>
    <div class="grid2"><div class="field"><label for="cb_seats">Seat number(s) you are giving *</label><input id="cb_seats" type="text" value="${esc(v.seats)}" placeholder="C12, C13"></div>
    <div class="field"><label for="cb_cnt">Number of seats</label><input id="cb_cnt" type="number" min="1" max="200" value="${esc(v.seatCount)}"></div></div>
    <div class="field"><label for="cb_email">Customer email</label><input id="cb_email" type="text" inputmode="email" value="${esc(v.email)}" placeholder="customer@example.com"></div>
    <div class="field"><label for="cb_note">Extra note for the customer (optional)</label><textarea id="cb_note" style="min-height:70px" placeholder="For example: please arrive 20 minutes early.">${esc(v.note)}</textarea></div>
    <label style="display:flex;gap:10px;align-items:center;font-weight:600;margin-bottom:6px"><input type="checkbox" id="cb_img" ${v.image ? 'checked' : 'disabled'}> Include the event image in the email ${v.image ? `<img id="cb_imgprev" src="${esc(v.image)}" alt="" style="height:38px;border-radius:8px;margin-left:auto">` : '<span class="hint">(no image available)</span>'}</label>
    <label style="display:flex;gap:10px;align-items:center;font-weight:600"><input type="checkbox" id="cb_skip"> Mark as confirmed without sending an email (for phone-only customers)</label>
    <p class="err" id="cb_err" role="alert"></p>
    <div class="acts"><button type="button" class="btn ghost" data-x>Cancel</button><button type="button" class="btn ghost" data-pv>Preview email</button><button type="submit" class="btn" id="cb_go">${msg.status === 'confirmed' ? 'Send again' : 'Confirm &amp; send email'}</button></div></form>`;
  document.body.appendChild(m); $('#cb_seats', m).focus();
  let imgUrl = v.image;
  const body = () => ({ show: $('#cb_show', m).value, date: $('#cb_date', m).value, time: $('#cb_time', m).value, venue: $('#cb_venue', m).value, seats: $('#cb_seats', m).value, seatCount: $('#cb_cnt', m).value, email: $('#cb_email', m).value, note: $('#cb_note', m).value, includeImage: $('#cb_img', m).checked && !!imgUrl, imageUrl: imgUrl, skipEmail: $('#cb_skip', m).checked });
  $('[data-x]', m).onclick = () => m.remove();
  m.addEventListener('mousedown', e => { if (e.target === m) m.remove(); });
  const setup = $('[data-setup]', m); if (setup) setup.onclick = () => { m.remove(); S.view = 'mail'; render(); };
  $('#cb_ev', m).onchange = e => {
    const ev = d.events.find(x => x.id === e.target.value); if (!ev) return;
    $('#cb_show', m).value = ev.title; $('#cb_date', m).value = ev.date || ''; $('#cb_time', m).value = ev.timeNote || ''; $('#cb_venue', m).value = ev.venue || '';
    imgUrl = ev.image || imgUrl; const ci = $('#cb_img', m); ci.disabled = !imgUrl; ci.checked = !!imgUrl;
    const sl = $('#cb_slot', m); sl.innerHTML = '<option value="">Pick a time slot…</option>' + slotOpts(ev); sl.hidden = !(ev.slots || []).length;
  };
  $('#cb_slot', m).onchange = e => {
    const ev = d.events.find(x => x.id === $('#cb_ev', m).value) || ev0; const s = ev?.slots?.[+e.target.value]; if (!s) return;
    $('#cb_time', m).value = s.time; $('#cb_show', m).value = s.title && s.title !== ev.title ? `${s.title} (${ev.title})` : ev.title;
  };
  $('[data-pv]', m).onclick = async () => {
    const err = $('#cb_err', m); err.textContent = '';
    try {
      const b = body(); b.skipEmail = true; // preview never needs an address
      const r = await api('POST', `bookings/${msg.id}/preview`, b);
      const pv = document.createElement('div'); pv.className = 'modal'; pv.style.zIndex = 140;
      pv.innerHTML = `<div class="box wide" role="dialog" aria-label="Email preview"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:8px"><h3 style="margin:0">Email preview</h3><button class="icon" data-x aria-label="Close preview">${svg('x')}</button></div><p class="hint" style="margin:0 0 10px">Subject: <b>${esc(r.subject)}</b>${r.imageSkipped ? `<br><b style="color:#b3261e">The image is ${(r.imageSkipped / 1048576).toFixed(1)} MB, too large for email, so it will be left out.</b>` : ''}</p><iframe class="pvframe" sandbox="" title="Email preview"></iframe></div>`;
      document.body.appendChild(pv); $('iframe', pv).srcdoc = r.html;
      $('[data-x]', pv).onclick = () => pv.remove(); pv.addEventListener('mousedown', e => { if (e.target === pv) pv.remove(); });
    } catch (e) { if (e.message !== 'auth') err.textContent = e.message; }
  };
  m.querySelector('form').onsubmit = async e => {
    e.preventDefault(); const err = $('#cb_err', m), go = $('#cb_go', m); err.textContent = ''; go.disabled = true;
    try {
      const r = await api('POST', `bookings/${msg.id}/confirm`, body());
      m.remove(); await refresh(); render();
      toast(r.emailed ? 'Booking confirmed. Email sent to the customer.' : 'Booking marked as confirmed.');
      if (r.imageSkipped) toast('The image was too large for email, so it was left out.', true);
    } catch (er) { if (er.message !== 'auth') err.textContent = er.message; }
    go.disabled = false;
  };
}

function viewMail(m, head) {
  m.innerHTML = head('Email settings', 'Set up the email account used to send booking confirmations to your customers.') + '<div class="card" style="max-width:720px" id="mc">Loading…</div>';
  guard(async () => {
    const c = await api('GET', 'mail'); const lock = c.source === 'env';
    $('#mc', m).innerHTML = `${lock ? '<div class="warn">Email is configured by the server (environment variables), so these fields are read-only.</div>' : ''}
      <div class="okbox" style="margin-bottom:14px">${c.configured ? '<b>Email is set up.</b> You can send a test below.' : '<b>Not set up yet.</b> Fill the form, save, then send a test email to yourself.'}</div>
      <form id="mf"><div class="grid2"><div class="field"><label for="m_host">Mail server (SMTP)</label><input id="m_host" type="text" value="${esc(c.host || '')}" placeholder="smtp.gmail.com" ${lock ? 'disabled' : ''}></div>
      <div class="field"><label for="m_port">Port</label><input id="m_port" type="number" value="${esc(c.port || 587)}" ${lock ? 'disabled' : ''}></div></div>
      <div class="field"><label for="m_sec">Security</label><select id="m_sec" ${lock ? 'disabled' : ''}><option value="starttls" ${c.secure === 'starttls' || !c.secure ? 'selected' : ''}>STARTTLS (usually port 587)</option><option value="ssl" ${c.secure === 'ssl' ? 'selected' : ''}>SSL/TLS (usually port 465)</option><option value="none" ${c.secure === 'none' ? 'selected' : ''}>None (only for a server on this computer)</option></select></div>
      <div class="grid2"><div class="field"><label for="m_user">Login / username</label><input id="m_user" type="text" autocomplete="off" value="${esc(c.user || '')}" ${lock ? 'disabled' : ''}></div>
      <div class="field"><label for="m_pass">Password / app password</label><input id="m_pass" type="password" autocomplete="new-password" placeholder="${c.hasPassword ? '•••••••• (saved, leave empty to keep)' : ''}" ${lock ? 'disabled' : ''}></div></div>
      <div class="grid2"><div class="field"><label for="m_from">"From" email address</label><input id="m_from" type="text" value="${esc(c.fromEmail || '')}" placeholder="tickets@yourdomain.com" ${lock ? 'disabled' : ''}></div>
      <div class="field"><label for="m_name">"From" name</label><input id="m_name" type="text" value="${esc(c.fromName || 'Thealight')}" ${lock ? 'disabled' : ''}></div></div>
      <div class="field"><label for="m_reply">Reply-to address (optional)</label><span class="hint">Where customer replies should go.</span><input id="m_reply" type="text" value="${esc(c.replyTo || '')}" ${lock ? 'disabled' : ''}></div>
      <p class="err" id="m_err" role="alert"></p>${lock ? '' : '<button class="btn" type="submit">Save email settings</button>'}</form>
      <hr style="border:0;border-top:1px solid var(--line);margin:22px 0"><h2 style="font-size:1.1rem">Send a test email</h2>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><input id="m_to" type="text" inputmode="email" placeholder="your@email.com" style="flex:1;min-width:200px"><button class="btn ghost" id="m_test" ${c.configured ? '' : 'disabled'}>Send test</button></div>
      <details style="margin-top:18px"><summary style="font-weight:700;cursor:pointer">Help: Gmail and other providers</summary><div class="hint" style="margin-top:8px;line-height:1.6">
      <b>Gmail:</b> server <code>smtp.gmail.com</code>, port 587, STARTTLS, login = your Gmail address, password = an <b>App password</b> (Google Account → Security → 2-Step Verification → App passwords). Your normal Gmail password will not work.<br>
      <b>Outlook / Microsoft 365:</b> <code>smtp.office365.com</code>, port 587, STARTTLS.<br><b>Zoho:</b> <code>smtp.zoho.in</code>, port 465, SSL.<br>
      <b>Your hosting provider:</b> use the SMTP details from your hosting panel. The password is stored only on your server in <code>data/mail.json</code> and is never shown again.</div></details>`;
    if (!lock) $('#mf', m).onsubmit = e => { e.preventDefault(); $('#m_err', m).textContent = ''; guard(async () => {
      try { await api('PUT', 'mail', { host: $('#m_host').value, port: $('#m_port').value, secure: $('#m_sec').value, user: $('#m_user').value, pass: $('#m_pass').value, fromEmail: $('#m_from').value, fromName: $('#m_name').value, replyTo: $('#m_reply').value }); toast('Email settings saved'); viewMail(m, head); }
      catch (er) { $('#m_err', m).textContent = er.message; }
    }); };
    $('#m_test', m).onclick = () => guard(async () => { const b = $('#m_test', m); b.disabled = true; try { await api('POST', 'mail/test', { to: $('#m_to').value }); toast('Test email sent. Check the inbox (and spam).'); } finally { b.disabled = false; } });
  });
}

function viewSubs(m, head) {
  const s = S.data.subscribers;
  m.innerHTML = head('Subscribers', 'People who signed up for show updates in the website footer.', s.length ? '<a class="btn" href="/api/admin/subscribers/csv">Download CSV</a>' : '') +
    (s.length ? `<div class="card"><table class="tbl"><thead><tr><th>Email</th><th>Subscribed</th><th></th></tr></thead><tbody>${s.map(x => `<tr><td>${esc(x.email)}</td><td>${new Date(x.createdAt).toLocaleDateString()}</td><td><button class="icon" data-d="${x.id}" aria-label="Remove">${svg('trash')}</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty"><b>No subscribers yet</b>The sign-up form is in the footer of every page.</div>');
  $$('[data-d]', m).forEach(b => b.onclick = () => guard(async () => { await api('DELETE', `subscribers/${b.dataset.d}`); await refresh(); render(); }));
}
function viewAccount(m, head) {
  m.innerHTML = head('Password & backup', 'Keep your login safe and keep a copy of your content.') +
    `<div class="card" style="max-width:640px"><h2>Change login</h2><form id="pf">
      <div class="field"><label for="cp">Current password</label><input id="cp" type="password" autocomplete="current-password" required></div>
      <div class="field"><label for="ni">Admin ID</label><input id="ni" type="text" value="${esc(S.data.adminId)}" autocomplete="username"></div>
      <div class="field"><label for="np">New password</label><span class="hint">At least 10 characters, with a letter and a number. Leave empty to keep the current one.</span><input id="np" type="password" autocomplete="new-password" minlength="10"></div>
      <button class="btn" type="submit">Save login</button></form></div>
    <div class="card" style="max-width:640px"><h2>Backup & restore</h2><p class="hint" style="margin-top:0">The backup file has all text, events, team, gallery lists and messages. Images stay in the <code>uploads</code> folder, so copy that folder too.</p>
      <div class="quick"><a class="btn" href="/api/admin/backup">Download backup</a><button class="btn ghost" id="rs">Restore from backup file</button></div></div>
    <div class="card" style="max-width:640px"><h2>Where you are signed in</h2><p class="hint" style="margin-top:0">Sessions end after 30 minutes without activity, or 12 hours in total. Changing your password signs out every other device.</p><div id="sess">Loading…</div>
      <div class="quick" style="margin-top:12px"><button class="btn danger sm" id="revoke">Sign out all other devices</button></div></div>
    <div class="card" style="max-width:640px"><h2>Recent security activity</h2><div id="seclog"></div></div>`;
  guard(async () => {
    const { sessions } = await api('GET', 'sessions');
    $('#sess', m).innerHTML = sessions.map(x => `<div class="msg" style="margin-bottom:8px"><b>${x.current ? 'This device' : 'Another device'}</b><span class="meta">${esc(x.ua || 'Unknown browser').slice(0, 90)}<br>IP ${esc(x.ip)} · last active ${new Date(x.last).toLocaleString()}</span></div>`).join('') || 'No sessions';
    const L = { login_ok: 'Signed in', login_failed: 'Failed sign-in attempt', login_blocked: 'Sign-in blocked (too many attempts)', password_changed: 'Password changed', password_change_failed: 'Password change refused', sessions_revoked: 'Other devices signed out', backup_restored: 'Backup restored' };
    $('#seclog', m).innerHTML = `<table class="tbl"><tbody>${(S.data.security || []).slice(0, 15).map(x => `<tr><td>${esc(L[x.type] || x.type)}</td><td>${esc(x.ip)}</td><td>${new Date(x.t).toLocaleString()}</td></tr>`).join('') || '<tr><td>Nothing yet</td></tr>'}</tbody></table>`;
  });
  $('#revoke', m).onclick = () => guard(async () => { if (await confirmBox('Sign out other devices?', 'Every other browser or phone signed in to this admin panel will have to sign in again.', 'Sign them out')) { await api('POST', 'sessions/revoke-others'); await refresh(); render(); toast('Other devices signed out'); } });
  $('#pf', m).onsubmit = e => { e.preventDefault(); guard(async () => { await api('POST', 'password', { current: $('#cp').value, newId: $('#ni').value, newPassword: $('#np').value }); await refresh(); toast('Login updated'); e.target.reset(); $('#ni').value = S.data.adminId; }); };
  $('#rs', m).onclick = () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json'; i.onchange = () => guard(async () => {
    const txt = await i.files[0].text(); let j; try { j = JSON.parse(txt); } catch { toast('That file is not valid JSON.', true); return; }
    if (await dialog({ title: 'Restore this backup?', body: '<p>This replaces all current website content with the backup. Your login stays the same.</p>', ok: 'Restore', danger: true })) { await api('POST', 'restore', j); await refresh(); render(); toast('Backup restored'); } }); i.click(); };
}

/* ---------- boot ---------- */
function forcePasswordChange() {
  const m = document.createElement('div'); m.className = 'modal'; m.style.zIndex = 300;
  m.innerHTML = `<form class="box" role="dialog" aria-modal="true" aria-label="Set a new password"><h3>Set your own password</h3>
    <p class="hint" style="margin-top:0">You are using the starting password. For safety, choose a new one before managing the website.</p>
    <div class="field"><label for="fp0">Current (starting) password</label><input id="fp0" type="password" autocomplete="current-password" required></div>
    <div class="field"><label for="fp1">New password</label><span class="hint">At least 10 characters, with a letter and a number.</span><input id="fp1" type="password" autocomplete="new-password" minlength="10" required></div>
    <div class="field"><label for="fp2">Repeat new password</label><input id="fp2" type="password" autocomplete="new-password" required></div>
    <p class="err" id="fpe" role="alert"></p><div class="acts"><button class="btn" type="submit">Save and continue</button></div></form>`;
  document.body.appendChild(m); $('#fp0').focus();
  m.querySelector('form').onsubmit = async e => {
    e.preventDefault(); const err = $('#fpe');
    if ($('#fp1').value !== $('#fp2').value) { err.textContent = 'The two new passwords do not match.'; return; }
    try { await api('POST', 'password', { current: $('#fp0').value, newId: '', newPassword: $('#fp1').value }); m.remove(); await refresh(); render(); toast('Password updated. Other devices were signed out.'); }
    catch (er) { err.textContent = er.message; }
  };
}
let lastActive = Date.now();
['click', 'keydown', 'input', 'touchstart'].forEach(ev => addEventListener(ev, () => lastActive = Date.now(), { passive: true }));
setInterval(() => { if (S.data && Date.now() - lastActive < 10 * 60e3) fetch('/api/me').then(r => { if (r.status === 401) showLogin('Your session ended. Please sign in again.'); }).catch(() => { }); }, 4 * 60e3);

async function boot() {
  try { const r = await fetch('/api/me'); if (!r.ok) return showLogin(); S.me = await r.json(); await refresh(); render(); if (S.data.isDefault) forcePasswordChange(); }
  catch (e) { if (e.message !== 'auth') showLogin('Could not reach the server.'); }
}
boot();
})();
