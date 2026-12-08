/* ============================================================
   Thealight – website + admin server
   Zero dependencies. Run:  node server.js
   ============================================================ */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
const { URL } = require('url');

const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
const UPLOADS = path.join(ROOT, 'uploads');
const DATA = path.join(ROOT, 'data');
const DB_FILE = path.join(DATA, 'db.json');
const SESSIONS_FILE = path.join(DATA, 'sessions.json');
const PORT = parseInt(process.env.PORT || '3000', 10);
const MAX_UPLOAD = 30 * 1024 * 1024;
const SESSION_HOURS = 12;                                              // absolute lifetime
const IDLE_MS = Math.round(parseFloat(process.env.SESSION_IDLE_MIN || '30') * 60e3); // sliding idle timeout
const TRUST_PROXY = process.env.TRUST_PROXY === '1';
const DEFAULT_PASS = 'thealight@2026';
const DUMMY_RECORD = { salt: 'ab'.repeat(16), hash: '00'.repeat(64) };
const IMG_EXT = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];

fs.mkdirSync(DATA, { recursive: true });
fs.mkdirSync(UPLOADS, { recursive: true });

/* ---------------- tiny helpers ---------------- */
const uid = () => crypto.randomBytes(5).toString('hex');
const now = () => new Date().toISOString();
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8',
};

/* ---------------- database (JSON file, atomic writes) ---------------- */
let db;
function hashPassword(pw, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(pw, salt, 64).toString('hex');
  return { salt, hash };
}
function verifyPassword(pw, rec) {
  try {
    const h = crypto.scryptSync(pw, rec.salt, 64);
    return crypto.timingSafeEqual(h, Buffer.from(rec.hash, 'hex'));
  } catch { return false; }
}
function loadDB() {
  if (fs.existsSync(DB_FILE)) {
    db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } else {
    db = { settings: {}, ribbon: [], events: [], news: [], productions: [], workshops: [], albums: [], team: [], messages: [], subscribers: [] };
  }
  for (const k of ['ribbon', 'events', 'news', 'productions', 'workshops', 'albums', 'team', 'messages', 'subscribers']) db[k] = db[k] || [];
  db.settings = db.settings || {};
  let migrated = false;
  db.productions.forEach(p => { if (p.credits) { migrateProduction(p, db.settings); migrated = true; } });
  if (migrated) saveDB();
  if (!db.admin) {
    const id = process.env.ADMIN_ID || 'admin';
    const pw = process.env.ADMIN_PASS || DEFAULT_PASS;
    db.admin = { id, ...hashPassword(pw), isDefault: !process.env.ADMIN_PASS };
    saveDB();
    console.log(`\n  First run: admin login created.\n  ID: ${id}\n  Password: ${process.env.ADMIN_PASS ? '(from ADMIN_PASS)' : pw}\n  -> change it from Admin > Account.\n`);
  }
}
function saveDB() {
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
}
loadDB();

/* ---------------- sessions (server-side, revocable) ----------------
   The cookie holds a random 256-bit token. Only its SHA-256 hash is stored on
   the server, so a leaked sessions.json can't be replayed as a cookie.        */
const sha = t => crypto.createHash('sha256').update(t).digest('hex');
let sessions = {};
try { sessions = JSON.parse(fs.readFileSync(SESSIONS_FILE, 'utf8')); } catch { sessions = {}; }
let sessDirty = false;
{ const t0 = Date.now(); for (const k in sessions) if (t0 - sessions[k].created > SESSION_HOURS * 3600e3 || t0 - sessions[k].last > IDLE_MS) delete sessions[k]; } // drop stale entries at startup
function saveSessions() { sessDirty = false; try {
    if (!Object.keys(sessions).length) { fs.rmSync(SESSIONS_FILE, { force: true }); return; } // nothing active: remove the file entirely
    fs.writeFileSync(SESSIONS_FILE + '.tmp', JSON.stringify(sessions)); fs.renameSync(SESSIONS_FILE + '.tmp', SESSIONS_FILE); } catch (e) { console.error('session save failed', e.message); } }
setInterval(() => { const t = Date.now(); let ch = false; for (const k in sessions) if (t - sessions[k].created > SESSION_HOURS * 3600e3 || t - sessions[k].last > IDLE_MS) { delete sessions[k]; ch = true; } if (ch || sessDirty) saveSessions(); }, 30e3).unref();
function newSession(req) {
  const token = crypto.randomBytes(32).toString('base64url');
  sessions[sha(token)] = { created: Date.now(), last: Date.now(), ip: ipOf(req), ua: String(req.headers['user-agent'] || '').slice(0, 160) };
  saveSessions(); return token;
}
function getSession(req) {
  const t = cookies(req).tl_session;
  if (!t || t.length > 100) return null;
  const k = sha(t), s = sessions[k], now_ = Date.now();
  if (!s) return null;
  if (now_ - s.created > SESSION_HOURS * 3600e3 || now_ - s.last > IDLE_MS) { delete sessions[k]; saveSessions(); return null; }
  if (now_ - s.last > Math.min(15e3, IDLE_MS / 4)) { s.last = now_; sessDirty = true; }
  return { key: k, ...s };
}
function endSession(req) { const t = cookies(req).tl_session; if (t) { delete sessions[sha(t)]; saveSessions(); } }
function revokeAllExcept(keepKey) { for (const k in sessions) if (k !== keepKey) delete sessions[k]; saveSessions(); }
const cookieFlags = req => `HttpOnly; SameSite=Strict; Path=/${(req.headers['x-forwarded-proto'] === 'https' && TRUST_PROXY) || req.socket.encrypted || process.env.SECURE_COOKIE === '1' ? '; Secure' : ''}`;
const setSessionCookie = (res, req, token) => res.setHeader('Set-Cookie', `tl_session=${token}; ${cookieFlags(req)}; Max-Age=${SESSION_HOURS * 3600}`);
const clearSessionCookie = (res, req) => res.setHeader('Set-Cookie', `tl_session=; ${cookieFlags(req)}; Max-Age=0`);

/* ---------------- security log ---------------- */
function logSecurity(type, req, extra = {}) {
  db.security = db.security || [];
  db.security.unshift({ t: now(), type, ip: ipOf(req), ...extra }); db.security = db.security.slice(0, 100); saveDB();
}

function cookies(req) {
  const o = {};
  (req.headers.cookie || '').split(';').forEach(c => { const i = c.indexOf('='); if (i > 0) o[c.slice(0, i).trim()] = decodeURIComponent(c.slice(i + 1).trim()); });
  return o;
}

/* ---------------- rate limiting ---------------- */
const hits = new Map();
function limited(key, max, windowMs) {
  const t = Date.now();
  const arr = (hits.get(key) || []).filter(x => t - x < windowMs);
  arr.push(t); hits.set(key, arr);
  return arr.length > max;
}
setInterval(() => { const t = Date.now(); for (const [k, v] of hits) if (!v.some(x => t - x < 3600e3)) hits.delete(k); }, 600e3).unref();
const ipOf = req => String((TRUST_PROXY && req.headers['x-forwarded-for']) || req.socket.remoteAddress || '').split(',')[0].trim().slice(0, 64);

/* ---------------- security headers ---------------- */
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https://img.youtube.com; frame-src https://www.youtube.com https://www.youtube-nocookie.com; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";
const SECHEAD = {
  'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()', 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Resource-Policy': 'same-origin',
};
function secHeaders(req) { return process.env.SECURE_COOKIE === '1' || req.headers['x-forwarded-proto'] === 'https' && TRUST_PROXY ? { ...SECHEAD, 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' } : SECHEAD; }

/* ---------------- response helpers ---------------- */
function send(res, code, body, headers = {}) {
  res.writeHead(code, { ...(res.secHead || SECHEAD), ...headers });
  res.end(body);
}
function json(res, code, obj) { send(res, code, JSON.stringify(obj), { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); }
const fail = (res, code, msg) => json(res, code, { error: msg });
function readBody(req, limit = 2e6) {
  return new Promise((resolve, reject) => {
    const chunks = []; let n = 0;
    req.on('data', c => { n += c.length; if (n > limit) { reject(new Error('Too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
async function readJSON(req, limit) {
  const b = await readBody(req, limit);
  try { return JSON.parse(b.toString('utf8') || '{}'); } catch { throw new Error('Invalid JSON'); }
}

/* ---------------- schemas (whitelist + type coercion) ----------------
   s=short text  t=long text  b=bool  n=number  i=image path  u=url  d=date
   [ 'a', {...} ] = array of objects                                      */
const SCHEMAS = {
  ribbon: { text: 's', link: 'u', published: 'b', order: 'n' },
  events: {
    title: 's', date: 'd', timeNote: 's', venue: 's', image: 'i', summaryTitle: 's', summary: 't',
    slots: ['a', { time: 's', title: 's', sub: 's' }], bookUrl: 'u', bookingOpen: 'b', featured: 'b', published: 'b', order: 'n',
  },
  news: { title: 's', date: 'd', image: 'i', excerpt: 's', body: 't', published: 'b', order: 'n' },
  productions: {
    title: 's', subtitle: 's', poster: 'i', year: 's', duration: 's', genre: 's', language: 's', about: 't',
    cast: ['a', { name: 's', role: 's', image: 'i' }], crew: ['a', { name: 's', role: 's', image: 'i' }], trailerUrl: 'u', bookUrl: 'u', featured: 'b', published: 'b', order: 'n',
  },
  workshops: { title: 's', image: 'i', description: 't', when: 's', published: 'b', order: 'n' },
  albums: {
    title: 's', date: 'd', cover: 'i', description: 's',
    items: ['a', { type: 's', src: 'i', url: 'u', caption: 's' }], published: 'b', order: 'n',
  },
  team: { name: 's', role: 's', image: 'i', bio: 't', facebook: 'sn:facebook', instagram: 'sn:instagram', group: 's', published: 'b', order: 'n' },
};
function clean(type, v, depth = 0) {
  if (Array.isArray(type)) {
    if (!Array.isArray(v) || depth > 1) return [];
    return v.slice(0, 500).map(o => cleanObj(type[1], o, depth + 1));
  }
  if (typeof type === 'string' && type.startsWith('sn:')) {
    // social profile: accepts a full link, "facebook.com/name", or (for Instagram) "@handle"
    let s = String(v ?? '').trim().slice(0, 300);
    if (!s) return '';
    if (type === 'sn:instagram' && /^@?[\w.]{1,30}$/.test(s)) s = 'https://www.instagram.com/' + s.replace(/^@/, '');
    else if (!/^https?:\/\//i.test(s)) s = 'https://' + s.replace(/^\/+/, '');
    try { const u = new URL(s); if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.')) return ''; return u.href.replace(/["'<>]/g, ''); } catch { return ''; }
  }
  switch (type) {
    case 'b': return v === true || v === 'true' || v === 1;
    case 'n': { const n = Number(v); return Number.isFinite(n) ? n : 0; }
    case 's': return String(v ?? '').trim().slice(0, 400);
    case 't': return String(v ?? '').replace(/\r\n/g, '\n').trim().slice(0, 30000);
    case 'd': { const s = String(v ?? '').trim().slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''; }
    case 'i': case 'u': {
      const s = String(v ?? '').trim().slice(0, 600);
      if (!s) return '';
      if (/^(\/uploads\/|https?:\/\/)/i.test(s) && !s.includes('..') && !/[<>"']/.test(s)) return s;
      return '';
    }
  }
  return '';
}
function cleanObj(schema, o, depth = 0) {
  const out = {};
  o = o && typeof o === 'object' ? o : {};
  for (const k of Object.keys(schema)) out[k] = clean(schema[k], o[k], depth);
  return out;
}

/* Settings: nested but whitelisted */
const SETTINGS_SCHEMA = {
  siteName: 's', tagline: 's',
  hero: { kicker: 's', title: 't', subtitle: 't', image: 'i', ctaText: 's', ctaLink: 's', badgeImage: 'i' },
  stats: ['a', { value: 's', label: 's' }],
  logo: 'i', favicon: 'i',
  director: { name: 's', role: 's', image: 'i', bio: 't', quote: 't' },
  mission: { title: 's', text: 't' },
  objectives: { title: 's', text: 't' },
  support: { title: 's', text: 't', image: 'i', donateLink: 's', upiId: 's', note: 't' },
  contact: { email: 's', phone: 's', address: 's', mapLink: 's' },
  social: { facebook: 'u', youtube: 'u', instagram: 'u', whatsapp: 'u' },
  footerNote: 's',
};
function cleanSettings(schema, v) {
  const out = {};
  v = v && typeof v === 'object' ? v : {};
  for (const k of Object.keys(schema)) {
    const t = schema[k];
    if (Array.isArray(t)) out[k] = clean(t, v[k]);
    else if (typeof t === 'object') out[k] = cleanSettings(t, v[k]);
    else out[k] = clean(t, v[k]);
  }
  return out;
}

/* ---------------- uploads / media library ---------------- */
function safeSeg(s) {
  return String(s || '').normalize('NFKD').replace(/[^\w.\- ()]+/g, '').replace(/\.{2,}/g, '.').trim().replace(/^\.+/, '').slice(0, 80);
}
function safeFolder(f) {
  const parts = String(f || '').split(/[\\/]+/).map(safeSeg).filter(Boolean).slice(0, 4);
  return parts.join('/');
}
function resolveUpload(rel) {
  const full = path.resolve(UPLOADS, rel);
  if (full !== UPLOADS && !full.startsWith(UPLOADS + path.sep)) return null;
  return full;
}
function listMedia() {
  const folders = [];
  function walk(dir, rel) {
    let entries = [];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    const files = entries.filter(e => e.isFile() && IMG_EXT.includes(path.extname(e.name).toLowerCase()))
      .map(e => { const st = fs.statSync(path.join(dir, e.name)); return { name: e.name, url: '/uploads/' + (rel ? rel + '/' : '') + encodeURI(e.name).replace(/#/g, '%23'), size: st.size, mtime: st.mtimeMs }; })
      .sort((a, b) => b.mtime - a.mtime);
    if (rel) folders.push({ path: rel, files });
    for (const e of entries) if (e.isDirectory()) walk(path.join(dir, e.name), rel ? rel + '/' + e.name : e.name);
  }
  walk(UPLOADS, '');
  folders.sort((a, b) => a.path.localeCompare(b.path));
  return folders;
}
function parseMultipart(buf, boundary) {
  const parts = [];
  const delim = Buffer.from('--' + boundary);
  let pos = buf.indexOf(delim);
  while (pos !== -1) {
    const start = pos + delim.length;
    if (buf.slice(start, start + 2).toString() === '--') break;
    const hdrEnd = buf.indexOf('\r\n\r\n', start);
    if (hdrEnd === -1) break;
    const header = buf.slice(start, hdrEnd).toString('utf8');
    const next = buf.indexOf(delim, hdrEnd);
    if (next === -1) break;
    const body = buf.slice(hdrEnd + 4, next - 2);
    const name = /name="([^"]*)"/.exec(header)?.[1];
    const filename = /filename="([^"]*)"/.exec(header)?.[1];
    parts.push({ name, filename, body });
    pos = next;
  }
  return parts;
}
function sniffImage(b) {
  if (b.length < 12) return null;
  if (b[0] === 0xFF && b[1] === 0xD8) return '.jpg';
  if (b.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]))) return '.png';
  if (b.slice(0, 3).toString() === 'GIF') return '.gif';
  if (b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP') return '.webp';
  return null;
}
function uniqueName(dir, name) {
  const ext = path.extname(name), base = path.basename(name, ext);
  let n = name, i = 1;
  while (fs.existsSync(path.join(dir, n))) n = `${base}-${i++}${ext}`;
  return n;
}

/* ---------------- public data ---------------- */
const byOrder = (a, b) => (a.order || 0) - (b.order || 0);
function publicData() {
  const pub = arr => arr.filter(x => x.published !== false);
  return {
    settings: db.settings,
    ribbon: pub(db.ribbon).sort(byOrder),
    events: pub(db.events).sort((a, b) => (b.date || '').localeCompare(a.date || '')),
    news: pub(db.news).sort((a, b) => (b.date || '').localeCompare(a.date || '')),
    productions: pub(db.productions).sort(byOrder),
    workshops: pub(db.workshops).sort(byOrder),
    albums: pub(db.albums).sort(byOrder),
    team: pub(db.team).sort(byOrder),
  };
}

/* ---------------- API ---------------- */
async function api(req, res, url) {
  const p = url.pathname;
  const m = req.method;

  /* ---- public ---- */
  if (p === '/api/public' && m === 'GET') return json(res, 200, publicData());

  if (p === '/api/enquiry' && m === 'POST') {
    if (limited('enq:' + ipOf(req), 8, 3600e3)) return fail(res, 429, 'Too many messages. Please try again later.');
    const b = await readJSON(req, 50e3);
    if (b.website) return json(res, 200, { ok: true }); // honeypot
    const msg = {
      id: uid(), type: b.type === 'booking' ? 'booking' : 'contact', createdAt: now(), read: false,
      name: clean('s', b.name), phone: clean('s', b.phone), email: clean('s', b.email),
      subject: clean('s', b.subject), seats: clean('s', b.seats), message: clean('t', b.message).slice(0, 4000),
      refId: /^[\w-]{1,24}$/.test(String(b.refId || '')) ? String(b.refId) : '', refKind: b.refKind === 'event' ? 'event' : b.refKind === 'production' ? 'production' : '',
      status: b.type === 'booking' ? 'pending' : '',
    };
    if (!msg.name || (!msg.phone && !msg.email)) return fail(res, 400, 'Please add your name and a phone number or email.');
    db.messages.unshift(msg); db.messages = db.messages.slice(0, 2000); saveDB();
    return json(res, 200, { ok: true });
  }

  if (p === '/api/subscribe' && m === 'POST') {
    if (limited('sub:' + ipOf(req), 6, 3600e3)) return fail(res, 429, 'Too many attempts.');
    const b = await readJSON(req, 5e3);
    const email = clean('s', b.email).toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail(res, 400, 'Please enter a valid email address.');
    if (!db.subscribers.some(s => s.email === email)) { db.subscribers.unshift({ id: uid(), email, createdAt: now() }); saveDB(); }
    return json(res, 200, { ok: true });
  }

  /* ---- auth ---- */
  if (p === '/api/login' && m === 'POST') {
    const ip = ipOf(req);
    if (limited('login:' + ip, 8, 600e3)) { logSecurity('login_blocked', req); return fail(res, 429, 'Too many attempts. Wait 10 minutes and try again.'); }
    const b = await readJSON(req, 5e3);
    // Always do the expensive hash check, whatever the ID was, so timing doesn't reveal if the ID exists.
    const idOk = crypto.timingSafeEqual(crypto.createHash('sha256').update(String(b.id ?? '')).digest(), crypto.createHash('sha256').update(db.admin.id).digest());
    const pwOk = verifyPassword(String(b.password ?? '').slice(0, 200), idOk ? db.admin : DUMMY_RECORD);
    if (idOk && pwOk) {
      hits.delete('login:' + ip);
      setSessionCookie(res, req, newSession(req));
      logSecurity('login_ok', req, { ua: String(req.headers['user-agent'] || '').slice(0, 80) });
      return json(res, 200, { ok: true, id: db.admin.id, isDefault: !!db.admin.isDefault });
    }
    logSecurity('login_failed', req);
    await new Promise(r => setTimeout(r, 600 + Math.random() * 400)); // slows guessing
    return fail(res, 401, 'Wrong ID or password.');
  }
  if (p === '/api/logout' && m === 'POST') {
    endSession(req); clearSessionCookie(res, req);
    return json(res, 200, { ok: true });
  }
  if (p === '/api/me' && m === 'GET') {
    return getSession(req) ? json(res, 200, { id: db.admin.id, isDefault: !!db.admin.isDefault }) : fail(res, 401, 'Not signed in');
  }

  /* ---- everything below needs admin ---- */
  if (!p.startsWith('/api/admin/')) return fail(res, 404, 'Not found');
  const sess = getSession(req);
  if (!sess) return fail(res, 401, 'Please sign in again.');
  if (m !== 'GET' && req.headers['x-requested-with'] !== 'tl') return fail(res, 403, 'Blocked');
  const seg = p.slice('/api/admin/'.length).split('/').map(decodeURIComponent);
  // The starting password must be replaced before anything else can be changed.
  if (db.admin.isDefault && !['data', 'password'].includes(seg[0])) return json(res, 403, { error: 'Please set a new password first.', mustChange: true });

  if (seg[0] === 'data' && m === 'GET') {
    const { admin, ...rest } = db;
    return json(res, 200, { ...rest, adminId: admin.id, isDefault: !!admin.isDefault });
  }
  if (seg[0] === 'sessions' && m === 'GET') {
    return json(res, 200, { sessions: Object.entries(sessions).map(([k, v]) => ({ current: k === sess.key, ip: v.ip, ua: v.ua, created: v.created, last: v.last })).sort((a, b) => b.last - a.last) });
  }
  if (seg[0] === 'sessions' && seg[1] === 'revoke-others' && m === 'POST') {
    revokeAllExcept(sess.key); logSecurity('sessions_revoked', req); return json(res, 200, { ok: true });
  }

  if (seg[0] === 'settings' && m === 'PUT') {
    const b = await readJSON(req, 500e3);
    db.settings = cleanSettings(SETTINGS_SCHEMA, b);
    saveDB(); return json(res, 200, db.settings);
  }

  /* collections */
  if (Object.prototype.hasOwnProperty.call(SCHEMAS, seg[0])) {
    const col = seg[0], schema = SCHEMAS[col];
    if (m === 'POST' && !seg[1]) {
      const item = { id: uid(), createdAt: now(), ...cleanObj(schema, await readJSON(req, 500e3)) };
      if (!item.order) item.order = db[col].reduce((mx, x) => Math.max(mx, x.order || 0), 0) + 1;
      db[col].push(item); saveDB(); return json(res, 200, item);
    }
    if (m === 'POST' && seg[1] === 'reorder') {
      const { ids } = await readJSON(req, 100e3);
      if (Array.isArray(ids)) ids.forEach((id, i) => { const it = db[col].find(x => x.id === id); if (it) it.order = i + 1; });
      saveDB(); return json(res, 200, { ok: true });
    }
    if (seg[1]) {
      const idx = db[col].findIndex(x => x.id === seg[1]);
      if (idx < 0) return fail(res, 404, 'Item not found');
      if (m === 'PUT') {
        const old = db[col][idx];
        db[col][idx] = { ...old, ...cleanObj(schema, await readJSON(req, 500e3)), id: old.id, createdAt: old.createdAt, updatedAt: now() };
        saveDB(); return json(res, 200, db[col][idx]);
      }
      if (m === 'DELETE') { db[col].splice(idx, 1); saveDB(); return json(res, 200, { ok: true }); }
    }
  }

  /* messages + subscribers */
  if (seg[0] === 'messages') {
    if (m === 'PATCH' && seg[1]) {
      const it = db.messages.find(x => x.id === seg[1]); if (!it) return fail(res, 404, 'Not found');
      const b = await readJSON(req, 5e3); it.read = !!b.read; saveDB(); return json(res, 200, it);
    }
    if (m === 'DELETE' && seg[1]) { db.messages = db.messages.filter(x => x.id !== seg[1]); saveDB(); return json(res, 200, { ok: true }); }
  }
  if (seg[0] === 'subscribers') {
    if (m === 'DELETE' && seg[1]) { db.subscribers = db.subscribers.filter(x => x.id !== seg[1]); saveDB(); return json(res, 200, { ok: true }); }
    if (m === 'GET' && seg[1] === 'csv') {
      const csv = 'email,subscribed\n' + db.subscribers.map(s => `${/^[=+\-@]/.test(s.email) ? "'" : ''}${s.email},${s.createdAt}`).join('\n');
      return send(res, 200, csv, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="subscribers.csv"' });
    }
  }

  /* email settings */
  if (seg[0] === 'mail') {
    if (m === 'GET' && !seg[1]) {
      const c = mailConfig();
      return json(res, 200, c ? { configured: true, source: c.source, host: c.host, port: c.port, secure: c.secure, user: c.user, fromEmail: c.fromEmail, fromName: c.fromName, replyTo: c.replyTo, hasPassword: !!c.pass } : { configured: false });
    }
    if (m === 'PUT' && !seg[1]) {
      if (process.env.SMTP_HOST) return fail(res, 400, 'Email is configured by the server (SMTP_HOST), so it cannot be changed here.');
      const old = mailConfig();
      const cfg = cleanMailConfig(await readJSON(req, 20e3), old);
      fs.writeFileSync(MAIL_FILE + '.tmp', JSON.stringify(cfg, null, 2), { mode: 0o600 }); fs.renameSync(MAIL_FILE + '.tmp', MAIL_FILE);
      logSecurity('mail_settings_changed', req); return json(res, 200, { ok: true });
    }
    if (m === 'POST' && seg[1] === 'test') {
      if (limited('mail:' + ipOf(req), 20, 3600e3)) return fail(res, 429, 'Too many emails. Try again later.');
      const b = await readJSON(req, 5e3); const to = clean('s', b.to).toLowerCase();
      if (!EMAIL_RE.test(to)) return fail(res, 400, 'Enter a valid email address to send the test to.');
      const site = db.settings.siteName || 'Thealight';
      await sendMail({ to, subject: `Test email from ${site}`, text: `This is a test email from your ${site} website.\n\nIf you can read this, booking confirmations will reach your customers.`, html: `<div style="font-family:Arial,sans-serif;font-size:16px"><h2 style="color:#A2332F;font-family:Georgia,serif">Test email from ${he(site)}</h2><p>If you can read this, booking confirmations will reach your customers.</p></div>` });
      return json(res, 200, { ok: true });
    }
  }
  /* booking confirmations */
  if (seg[0] === 'bookings' && m === 'POST' && seg[1] && (seg[2] === 'preview' || seg[2] === 'confirm')) {
    const msg = db.messages.find(x => x.id === seg[1] && x.type === 'booking');
    if (!msg) return fail(res, 404, 'Booking not found');
    const input = await readJSON(req, 20e3);
    const c = cleanConfirmInput({ ...input, name: msg.name });
    if (seg[2] === 'preview') {
      const em = confirmationEmail(c, { preview: true });
      return json(res, 200, { subject: em.subject, html: em.html, imageSkipped: em.imageSkipped });
    }
    if (limited('send:' + ipOf(req), 60, 3600e3)) return fail(res, 429, 'Too many emails. Try again later.');
    let emailed = false, imageSkipped = 0;
    if (!c.skipEmail) {
      const em = confirmationEmail(c); imageSkipped = em.imageSkipped;
      await sendMail({ to: c.email, subject: em.subject, html: em.html, text: em.text, inline: em.inline });
      emailed = true;
    }
    msg.status = 'confirmed'; msg.read = true;
    msg.confirmation = { show: c.show, date: c.date, time: c.time, venue: c.venue, seats: c.seats, seatCount: c.seatCount, note: c.note, sentTo: emailed ? c.email : '', emailed, at: now() };
    saveDB(); logSecurity(emailed ? 'booking_confirmed_emailed' : 'booking_confirmed', req);
    return json(res, 200, { ok: true, message: msg, emailed, imageSkipped });
  }

  /* media library */
  if (seg[0] === 'media') {
    if (m === 'GET' && !seg[1]) return json(res, 200, { folders: listMedia() });
    if (m === 'POST' && seg[1] === 'folder') {
      const b = await readJSON(req, 5e3); const f = safeFolder(b.name);
      if (!f) return fail(res, 400, 'Enter a folder name.');
      fs.mkdirSync(resolveUpload(f), { recursive: true }); return json(res, 200, { path: f });
    }
    if (m === 'POST' && seg[1] === 'rename-folder') {
      const b = await readJSON(req, 5e3); const from = safeFolder(b.from), to = safeFolder(b.to);
      const a = resolveUpload(from), z = resolveUpload(to);
      if (!from || !to || !a || !z || !fs.existsSync(a)) return fail(res, 400, 'Invalid folder.');
      if (fs.existsSync(z)) return fail(res, 400, 'A folder with that name already exists.');
      fs.mkdirSync(path.dirname(z), { recursive: true }); fs.renameSync(a, z);
      // keep references working
      const oldP = '/uploads/' + from + '/', newP = '/uploads/' + to + '/';
      const s = JSON.stringify(db).split(oldP).join(newP).split(encodeURI(oldP)).join(encodeURI(newP));
      const { admin } = db; db = JSON.parse(s); db.admin = admin; saveDB();
      return json(res, 200, { path: to });
    }
    if (m === 'DELETE' && seg[1] === 'folder') {
      const f = safeFolder(url.searchParams.get('path')); const full = f && resolveUpload(f);
      if (!full || !fs.existsSync(full)) return fail(res, 404, 'Folder not found');
      fs.rmSync(full, { recursive: true, force: true }); return json(res, 200, { ok: true });
    }
    if (m === 'DELETE' && seg[1] === 'file') {
      const rel = decodeURIComponent(String(url.searchParams.get('url') || '').replace(/^\/uploads\//, ''));
      const full = resolveUpload(rel);
      if (!full || !fs.existsSync(full) || !fs.statSync(full).isFile()) return fail(res, 404, 'File not found');
      fs.unlinkSync(full); return json(res, 200, { ok: true });
    }
    if (m === 'POST' && seg[1] === 'move') {
      const b = await readJSON(req, 5e3);
      const rel = decodeURIComponent(String(b.url || '').replace(/^\/uploads\//, ''));
      const src = resolveUpload(rel), folder = safeFolder(b.folder);
      if (!src || !folder || !fs.existsSync(src)) return fail(res, 400, 'Invalid move.');
      const dstDir = resolveUpload(folder); fs.mkdirSync(dstDir, { recursive: true });
      const nm = uniqueName(dstDir, path.basename(src)); fs.renameSync(src, path.join(dstDir, nm));
      const oldU = '/uploads/' + rel, newU = '/uploads/' + folder + '/' + nm;
      const s = JSON.stringify(db).split(oldU).join(newU).split(encodeURI(oldU)).join(encodeURI(newU));
      const { admin } = db; db = JSON.parse(s); db.admin = admin; saveDB();
      return json(res, 200, { url: newU });
    }
    if (m === 'POST' && seg[1] === 'upload') {
      const ct = req.headers['content-type'] || '';
      const bm = /boundary=(.+)$/.exec(ct);
      if (!bm) return fail(res, 400, 'Expected a file upload.');
      let buf;
      try { buf = await readBody(req, MAX_UPLOAD + 1e6); } catch { return fail(res, 413, 'File is too large (max 30 MB).'); }
      const parts = parseMultipart(buf, bm[1].replace(/^"|"$/g, ''));
      const folder = safeFolder(parts.find(x => x.name === 'folder' && !x.filename)?.body.toString() || 'general') || 'general';
      const file = parts.find(x => x.filename !== undefined && x.name === 'file');
      if (!file || !file.body.length) return fail(res, 400, 'No file received.');
      if (file.body.length > MAX_UPLOAD) return fail(res, 413, 'File is too large (max 30 MB).');
      const realExt = sniffImage(file.body);
      if (!realExt) return fail(res, 400, `"${file.filename}" is not a supported image (use JPG, PNG, WebP or GIF).`);
      const dir = resolveUpload(folder); fs.mkdirSync(dir, { recursive: true });
      let base = safeSeg(path.basename(file.filename || 'image', path.extname(file.filename || ''))) || 'image';
      const ext = realExt;
      const name = uniqueName(dir, base + ext);
      fs.writeFileSync(path.join(dir, name), file.body);
      return json(res, 200, { url: '/uploads/' + folder + '/' + encodeURI(name).replace(/#/g, '%23'), name, folder });
    }
  }

  /* account + backup */
  if (seg[0] === 'password' && m === 'POST') {
    if (limited('pw:' + ipOf(req), 8, 600e3)) return fail(res, 429, 'Too many attempts. Try again later.');
    const b = await readJSON(req, 5e3);
    if (!verifyPassword(String(b.current || ''), db.admin)) { logSecurity('password_change_failed', req); return fail(res, 400, 'Current password is wrong.'); }
    const nid = clean('s', b.newId).replace(/[^\w.@-]/g, '') || db.admin.id;
    const npw = String(b.newPassword || '').slice(0, 200);
    if (db.admin.isDefault && !npw) return fail(res, 400, 'Please choose a new password.');
    if (npw) {
      if (npw.length < 10) return fail(res, 400, 'New password must be at least 10 characters.');
      if (!/[A-Za-z]/.test(npw) || !/\d/.test(npw)) return fail(res, 400, 'New password needs at least one letter and one number.');
      if (npw === DEFAULT_PASS || npw.toLowerCase() === nid.toLowerCase()) return fail(res, 400, 'Choose a password that is different from the default and from your ID.');
    }
    db.admin = { id: nid, ...(npw ? hashPassword(npw) : { salt: db.admin.salt, hash: db.admin.hash }), isDefault: false };
    saveDB();
    revokeAllExcept('');                       // every old session ends, including other devices
    setSessionCookie(res, req, newSession(req));
    logSecurity('password_changed', req);
    return json(res, 200, { ok: true });
  }
  if (seg[0] === 'backup' && m === 'GET') {
    const { admin, security, ...rest } = db;
    return send(res, 200, JSON.stringify(rest, null, 2), { 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="thealight-backup-${now().slice(0, 10)}.json"` });
  }
  if (seg[0] === 'restore' && m === 'POST') {
    const b = await readJSON(req, 20e6);
    if (!b || typeof b !== 'object' || !Array.isArray(b.productions)) return fail(res, 400, 'This does not look like a Thealight backup file.');
    const next = sanitizeImport(b);
    db = { ...next, admin: db.admin, security: db.security || [] }; saveDB(); logSecurity('backup_restored', req);
    return json(res, 200, { ok: true });
  }
  return fail(res, 404, 'Not found');
}
/* Every restored item is re-validated against the same schemas used for normal edits. */
function sanitizeImport(b) {
  const out = { settings: cleanSettings(SETTINGS_SCHEMA, b.settings) };
  for (const col of Object.keys(SCHEMAS)) {
    out[col] = (Array.isArray(b[col]) ? b[col] : []).slice(0, 2000).map(raw => {
      raw = raw && typeof raw === 'object' ? raw : {};
      if (col === 'productions') raw = migrateProduction(raw, out.settings);
      if (raw.published === undefined) raw.published = true;
      const id = /^[\w-]{1,24}$/.test(String(raw.id)) ? String(raw.id) : uid();
      return { id, createdAt: typeof raw.createdAt === 'string' ? raw.createdAt.slice(0, 30) : now(), ...cleanObj(SCHEMAS[col], raw) };
    });
  }
  out.messages = (Array.isArray(b.messages) ? b.messages : []).slice(0, 2000).map(x => ({ id: /^[\w-]{1,24}$/.test(String(x?.id)) ? String(x.id) : uid(), type: x?.type === 'booking' ? 'booking' : 'contact', createdAt: String(x?.createdAt || now()).slice(0, 30), read: !!x?.read,
    name: clean('s', x?.name), phone: clean('s', x?.phone), email: clean('s', x?.email), subject: clean('s', x?.subject), seats: clean('s', x?.seats), message: clean('t', x?.message),
    refId: /^[\w-]{1,24}$/.test(String(x?.refId || '')) ? String(x.refId) : '', refKind: x?.refKind === 'event' || x?.refKind === 'production' ? x.refKind : '', status: x?.status === 'confirmed' ? 'confirmed' : x?.type === 'booking' ? 'pending' : '',
    ...(x?.confirmation && x.status === 'confirmed' ? { confirmation: { show: clean('s', x.confirmation.show), date: clean('s', x.confirmation.date), time: clean('s', x.confirmation.time), venue: clean('s', x.confirmation.venue), seats: clean('s', x.confirmation.seats), seatCount: Number(x.confirmation.seatCount) || 0, note: clean('t', x.confirmation.note), sentTo: clean('s', x.confirmation.sentTo), emailed: !!x.confirmation.emailed, at: String(x.confirmation.at || '').slice(0, 30) } } : {}) }));
  out.subscribers = (Array.isArray(b.subscribers) ? b.subscribers : []).slice(0, 20000).filter(x => /^[^@\s,"]+@[^@\s,"]+\.[^@\s,"]+$/.test(String(x?.email))).map(x => ({ id: uid(), email: String(x.email).toLowerCase().slice(0, 200), createdAt: String(x.createdAt || now()).slice(0, 30) }));
  return out;
}
/* Older data had a simple "credits" list. It becomes the Crew list (with the director's photo where the name matches). */
function migrateProduction(p, settings) {
  if (Array.isArray(p.credits) && p.credits.length && !Array.isArray(p.crew)) {
    const dn = String(settings?.director?.name || '').toLowerCase(), di = settings?.director?.image || '';
    p.crew = p.credits.map(c => ({ name: c.name, role: c.role, image: dn && String(c.name || '').toLowerCase() === dn ? di : '' }));
  }
  delete p.credits;
  return p;
}


/* =========================================================
   Email: tiny built-in SMTP client (no libraries needed)
   Works with Gmail / Outlook / Zoho / any hosting SMTP login.
   ========================================================= */
const net = require('net');
const tls = require('tls');
const os = require('os');
const MAIL_FILE = path.join(DATA, 'mail.json');
const EMAIL_RE = /^[^\s@<>",;:\\()\[\]]{1,64}@[^\s@<>",;:\\()\[\]]{1,190}\.[^\s@<>",;:\\()\[\]]{2,}$/;

function mailConfig() {
  const e = process.env;
  if (e.SMTP_HOST) {
    const port = parseInt(e.SMTP_PORT || '587', 10);
    return { source: 'env', host: e.SMTP_HOST, port, secure: e.SMTP_SECURE || (port === 465 ? 'ssl' : 'starttls'), user: e.SMTP_USER || '', pass: e.SMTP_PASS || '', fromEmail: e.SMTP_FROM || e.SMTP_USER || '', fromName: e.SMTP_FROM_NAME || 'Thealight', replyTo: e.SMTP_REPLY_TO || '' };
  }
  try { const c = JSON.parse(fs.readFileSync(MAIL_FILE, 'utf8')); return c && c.host ? { source: 'file', ...c } : null; } catch { return null; }
}
const isLocalHost = h => /^(localhost|127\.0\.0\.1|::1)$/i.test(h);
function cleanMailConfig(b, old) {
  const host = clean('s', b.host).toLowerCase();
  if (!/^[a-z0-9.\-]{1,200}$/.test(host)) throw new Error('Enter the mail server address, for example smtp.gmail.com');
  const port = parseInt(b.port, 10);
  if (!(port > 0 && port < 65536)) throw new Error('Port must be a number such as 587 or 465.');
  const secure = ['ssl', 'starttls', 'none'].includes(b.secure) ? b.secure : 'starttls';
  if (secure === 'none' && !isLocalHost(host) && process.env.SMTP_ALLOW_PLAIN !== '1') throw new Error('Unencrypted mail is only allowed for a server on this same computer. Choose SSL or STARTTLS.');
  const fromEmail = clean('s', b.fromEmail);
  if (!EMAIL_RE.test(fromEmail)) throw new Error('Enter a valid "From" email address.');
  const replyTo = clean('s', b.replyTo);
  if (replyTo && !EMAIL_RE.test(replyTo)) throw new Error('Reply-to is not a valid email address.');
  const pass = b.clearPassword ? '' : (String(b.pass || '') ? String(b.pass).slice(0, 300) : (old?.pass || ''));
  return { host, port, secure, user: clean('s', b.user), pass, fromEmail, fromName: clean('s', b.fromName) || 'Thealight', replyTo };
}
const oneLine = v => String(v ?? '').replace(/[\r\n\u2028\u2029]+/g, ' ').trim();
function encHeader(v) {                       // RFC 2047, safe for any language (Bengali etc.)
  v = oneLine(v); if (/^[\x20-\x7e]*$/.test(v)) return v;
  const words = []; let cur = '';
  for (const ch of v) { if (Buffer.byteLength(cur + ch) > 42) { words.push(cur); cur = ''; } cur += ch; }
  if (cur) words.push(cur);
  return words.map(w => '=?UTF-8?B?' + Buffer.from(w).toString('base64') + '?=').join('\r\n ');
}
const addr = (name, email) => (name ? encHeader(name).replace(/^([\x20-\x7e]*)$/, m => /[",<>@]/.test(m) ? '"' + m.replace(/"/g, '') + '"' : m) + ' ' : '') + '<' + oneLine(email) + '>';
const b64wrap = buf => Buffer.from(buf).toString('base64').replace(/(.{76})/g, '$1\r\n');

function buildMime({ cfg, to, subject, html, text, inline = [] }) {
  const bd = () => '=_' + crypto.randomBytes(12).toString('hex');
  const b1 = bd(), b2 = bd();
  const domain = (cfg.fromEmail.split('@')[1] || 'localhost');
  let m = '';
  m += `From: ${addr(cfg.fromName, cfg.fromEmail)}\r\nTo: ${addr('', to)}\r\n`;
  if (cfg.replyTo) m += `Reply-To: ${addr('', cfg.replyTo)}\r\n`;
  m += `Subject: ${encHeader(subject)}\r\nDate: ${new Date().toUTCString().replace('GMT', '+0000')}\r\nMessage-ID: <${crypto.randomBytes(12).toString('hex')}@${domain}>\r\nMIME-Version: 1.0\r\n`;
  m += `Content-Type: multipart/alternative; boundary="${b1}"\r\n\r\n`;
  m += `--${b1}\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64wrap(text)}\r\n`;
  m += `--${b1}\r\nContent-Type: multipart/related; boundary="${b2}"\r\n\r\n`;
  m += `--${b2}\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64wrap(html)}\r\n`;
  for (const a of inline) m += `--${b2}\r\nContent-Type: ${a.type}; name="${a.filename}"\r\nContent-Transfer-Encoding: base64\r\nContent-ID: <${a.cid}>\r\nContent-Disposition: inline; filename="${a.filename}"\r\n\r\n${b64wrap(a.data)}\r\n`;
  m += `--${b2}--\r\n--${b1}--\r\n`;
  return m;
}

function smtpSend(cfg, to, rawMessage) {
  return new Promise((resolve, reject) => {
    let sock, buf = '', waiter = null, done = false;
    const friendly = e => {
      const c = e && e.code;
      if (c === 'ENOTFOUND') return `Could not find the mail server "${cfg.host}". Check the address.`;
      if (c === 'ECONNREFUSED') return `The mail server refused the connection on port ${cfg.port}. Check the port and security type.`;
      if (c === 'ETIMEDOUT' || c === 'ECONNRESET') return 'Could not reach the mail server (timed out). Check the address, port and your internet connection.';
      if (/certificate|self.signed|CERT_/i.test(String(e && (e.code || e.message)))) return 'The mail server\'s security certificate was not accepted.';
      return (e && e.message) || String(e);
    };
    const fail = e => { if (done) return; done = true; clearTimeout(timer); try { sock && sock.destroy(); } catch { } reject(new Error(friendly(e))); };
    const timer = setTimeout(() => fail(new Error('The mail server took too long to answer.')), 30000);
    const takeReply = () => {
      let idx = 0; const lines = [];
      for (;;) { const e = buf.indexOf('\r\n', idx); if (e < 0) return null; const line = buf.slice(idx, e); lines.push(line); idx = e + 2; if (/^\d{3}( |$)/.test(line)) { buf = buf.slice(idx); return { code: +line.slice(0, 3), text: lines.join('\n') }; } }
    };
    const drain = () => { if (!waiter) return; const r = takeReply(); if (r) { const w = waiter; waiter = null; w(r); } };
    const attach = s => { s.on('data', d => { buf += d.toString('utf8'); drain(); }); s.on('error', fail); s.on('close', () => fail(new Error('The mail server closed the connection.'))); };
    const read = () => new Promise(r => { waiter = r; drain(); });
    const cmd = async (c, ok, hide) => { sock.write(c + '\r\n'); const r = await read(); if (!ok.includes(r.code)) throw new Error(`The mail server said: ${r.text.replace(/\n/g, ' ').slice(0, 220)}`); return r; };
    const insecure = process.env.SMTP_INSECURE_TLS === '1';
    (async () => {
      try {
        sock = cfg.secure === 'ssl' ? tls.connect({ host: cfg.host, port: cfg.port, servername: cfg.host, rejectUnauthorized: !insecure }) : net.connect({ host: cfg.host, port: cfg.port });
        attach(sock);
        let r = await read(); if (r.code !== 220) throw new Error('Unexpected greeting from the mail server: ' + r.text.slice(0, 120));
        const name = (os.hostname() || 'localhost').replace(/[^\w.-]/g, '') || 'localhost';
        let caps = (await cmd('EHLO ' + name, [250])).text;
        if (cfg.secure === 'starttls') {
          if (!/STARTTLS/i.test(caps)) throw new Error('This mail server does not support STARTTLS. Try SSL (port 465).');
          await cmd('STARTTLS', [220]);
          const raw = sock; raw.removeAllListeners('data'); raw.removeAllListeners('close'); buf = '';
          sock = tls.connect({ socket: raw, servername: cfg.host, rejectUnauthorized: !insecure }); attach(sock);
          caps = (await cmd('EHLO ' + name, [250])).text;
        }
        if (cfg.user) {
          if (cfg.secure === 'none' && !isLocalHost(cfg.host)) throw new Error('Refusing to send a password without encryption.');
          if (/AUTH[^\n]*PLAIN/i.test(caps)) await cmd('AUTH PLAIN ' + Buffer.from('\0' + cfg.user + '\0' + cfg.pass).toString('base64'), [235]);
          else if (/AUTH[^\n]*LOGIN/i.test(caps)) { await cmd('AUTH LOGIN', [334]); await cmd(Buffer.from(cfg.user).toString('base64'), [334]); await cmd(Buffer.from(cfg.pass).toString('base64'), [235]); }
          else throw new Error('The mail server did not offer a supported login method.');
        }
        await cmd(`MAIL FROM:<${cfg.fromEmail}>`, [250]);
        await cmd(`RCPT TO:<${to}>`, [250, 251]);
        await cmd('DATA', [354]);
        sock.write(rawMessage.replace(/\r?\n/g, '\r\n').replace(/^\./gm, '..') + '\r\n.\r\n');
        r = await read(); if (r.code !== 250) throw new Error(`The mail server said: ${r.text.replace(/\n/g, ' ').slice(0, 220)}`);
        try { sock.write('QUIT\r\n'); } catch { }
        done = true; clearTimeout(timer); setTimeout(() => { try { sock.destroy(); } catch { } }, 200); resolve();
      } catch (e) { fail(e); }
    })();
  });
}
async function sendMail({ to, subject, html, text, inline }) {
  const cfg = mailConfig();
  if (!cfg) throw new Error('Email is not set up yet. Open Admin → Email settings first.');
  if (!EMAIL_RE.test(String(to))) throw new Error('The customer email address is not valid.');
  await smtpSend(cfg, to, buildMime({ cfg, to, subject, html, text, inline }));
}

/* ---- the confirmation email template ---- */
const he = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function longDate(d) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ''); return m ? `${+m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}` : ''; }
function loadInlineImage(url) {
  if (!url || !/^\/uploads\//.test(url)) return null;
  const full = resolveUpload(decodeURIComponent(url.slice('/uploads/'.length)));
  if (!full || !fs.existsSync(full) || !fs.statSync(full).isFile()) return null;
  const st = fs.statSync(full); if (st.size > 2.5 * 1024 * 1024) return { tooBig: st.size };
  const data = fs.readFileSync(full), ext = sniffImage(data); if (!ext) return null;
  return { cid: 'showimage@thealight', filename: 'show' + ext, type: { '.jpg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.webp': 'image/webp' }[ext], data };
}
function confirmationEmail(c, opts = {}) {
  const st = db.settings || {}, site = st.siteName || 'Thealight', ct = st.contact || {};
  const img = c.imageUrl ? loadInlineImage(c.imageUrl) : null;
  const useImg = img && !img.tooBig;
  const imgSrc = opts.preview ? he(c.imageUrl) : 'cid:showimage@thealight';
  const rows = [['Show', c.show], ['Date', c.date], ['Time', c.time], ['Venue', c.venue], [c.seatCount > 1 ? 'Your seats' : 'Your seat', c.seats + (c.seatCount ? ` (${c.seatCount} ${c.seatCount > 1 ? 'seats' : 'seat'})` : '')]].filter(r => r[1]);
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Booking confirmed</title></head>
<body style="margin:0;padding:0;background:#FDF1EF;font-family:Helvetica,Arial,sans-serif;color:#2B1B1A">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FDF1EF"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:18px;overflow:hidden">
<tr><td style="background:#C9453F;padding:22px 28px;color:#ffffff"><div style="font-family:Georgia,'Times New Roman',serif;font-size:26px;font-weight:bold;letter-spacing:.5px">${he(site)}</div><div style="font-size:13px;opacity:.9;margin-top:2px">${he(st.tagline || '')}</div></td></tr>
${useImg ? `<tr><td style="padding:0;line-height:0"><img src="${imgSrc}" width="600" alt="${he(c.show)}" style="display:block;width:100%;max-width:600px;height:auto;border:0"></td></tr>` : ''}
<tr><td style="padding:30px 28px 8px"><div style="font-family:Georgia,'Times New Roman',serif;font-size:27px;line-height:1.2;color:#A2332F;font-weight:bold">Your booking is confirmed</div>
<p style="font-size:16px;line-height:1.6;margin:16px 0 0">Dear ${he(c.name)},</p>
<p style="font-size:16px;line-height:1.6;margin:10px 0 0">Thank you for booking with ${he(site)}. We are delighted to confirm your seats. Your show details are below.</p></td></tr>
<tr><td style="padding:18px 28px 6px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #EFD7D4;border-radius:12px;border-collapse:separate;overflow:hidden">
${rows.map((r, i) => `<tr><td style="padding:12px 16px;width:32%;font-size:14px;color:#6E5A58;background:${i === rows.length - 1 ? '#F7D9D6' : '#FDF1EF'};border-bottom:${i === rows.length - 1 ? '0' : '1px solid #EFD7D4'}">${he(r[0])}</td><td style="padding:12px 16px;font-size:${i === rows.length - 1 ? '19px' : '16px'};font-weight:bold;color:${i === rows.length - 1 ? '#A2332F' : '#2B1B1A'};background:${i === rows.length - 1 ? '#F7D9D6' : '#ffffff'};border-bottom:${i === rows.length - 1 ? '0' : '1px solid #EFD7D4'}">${he(r[1])}</td></tr>`).join('')}
</table></td></tr>
${c.note ? `<tr><td style="padding:14px 28px 0"><div style="border-left:4px solid #C9453F;background:#FDF1EF;padding:12px 16px;font-size:15px;line-height:1.55;white-space:pre-wrap">${he(c.note)}</div></td></tr>` : ''}
<tr><td style="padding:22px 28px 6px"><p style="font-size:16px;line-height:1.6;margin:0">Please keep this email handy and show it at the venue. We look forward to welcoming you, and thank you for supporting live theatre.</p>
<p style="font-size:16px;line-height:1.6;margin:14px 0 0">With warm regards,<br><b>Team ${he(site)}</b></p></td></tr>
<tr><td style="padding:20px 28px 26px"><div style="border-top:1px solid #EFD7D4;padding-top:14px;font-size:13px;line-height:1.6;color:#6E5A58">Questions about your booking? ${ct.phone ? `Call ${he(ct.phone)}` : ''}${ct.phone && ct.email ? ' or ' : ''}${ct.email ? `write to ${he(ct.email)}` : ''}.${ct.address ? `<br>${he(ct.address)}` : ''}</div></td></tr>
</table></td></tr></table></body></html>`;
  const text = [`${site.toUpperCase()}`, '', 'YOUR BOOKING IS CONFIRMED', '', `Dear ${c.name},`, '', `Thank you for booking with ${site}. We are delighted to confirm your seats.`, '', ...rows.map(r => `${r[0]}: ${r[1]}`), '', ...(c.note ? [c.note, ''] : []), 'Please keep this email handy and show it at the venue. We look forward to welcoming you.', '', `With warm regards,`, `Team ${site}`, '', [ct.phone && `Phone: ${ct.phone}`, ct.email && `Email: ${ct.email}`, ct.address].filter(Boolean).join('\n')].join('\n');
  return { subject: `Booking confirmed: ${c.show}${c.date ? ' · ' + c.date : ''}`, html, text, inline: useImg ? [img] : [], imageSkipped: img && img.tooBig ? img.tooBig : 0 };
}
function cleanConfirmInput(b) {
  const c = {
    name: clean('s', b.name), show: clean('s', b.show), date: b.date ? (longDate(clean('d', b.date)) || clean('s', b.date)) : '', time: clean('s', b.time), venue: clean('s', b.venue),
    seats: clean('s', b.seats), seatCount: Math.max(0, Math.min(200, parseInt(b.seatCount, 10) || 0)), note: clean('t', b.note).slice(0, 1200),
    imageUrl: b.includeImage ? clean('i', b.imageUrl) : '', email: clean('s', b.email).toLowerCase(), skipEmail: !!b.skipEmail,
  };
  if (!c.show) throw new Error('Enter the show name.');
  if (!c.seats) throw new Error('Enter the seat number(s) you are giving this customer.');
  if (!c.skipEmail && !EMAIL_RE.test(c.email)) throw new Error('Enter a valid customer email, or choose "Mark as confirmed without sending an email".');
  return c;
}

/* ---------------- static files ---------------- */
function serveFile(req, res, file, cache) {
  const sec = res.secHead || SECHEAD;
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return send(res, 404, 'Not found', { 'Content-Type': 'text/plain' });
    const ext = path.extname(file).toLowerCase();
    const type = MIME[ext] || 'application/octet-stream';
    const etag = `"${st.size.toString(16)}-${Math.round(st.mtimeMs).toString(16)}"`;
    const headers = { ...sec, 'Content-Type': type, 'ETag': etag, 'Cache-Control': cache };
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, headers); return res.end(); }
    const compressible = /html|css|javascript|json|svg|text/.test(type);
    if (compressible && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
      headers['Content-Encoding'] = 'gzip'; headers['Vary'] = 'Accept-Encoding';
      res.writeHead(200, headers);
      fs.createReadStream(file).pipe(zlib.createGzip()).pipe(res);
    } else {
      headers['Content-Length'] = st.size;
      res.writeHead(200, headers);
      if (req.method === 'HEAD') return res.end();
      fs.createReadStream(file).pipe(res);
    }
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    let pathname;
    try { pathname = decodeURIComponent(url.pathname); } catch { return send(res, 400, 'Bad request'); }

    res.secHead = secHeaders(req);
    if (pathname.includes('\0')) return send(res, 400, 'Bad request');
    if (pathname.startsWith('/api/')) {
      // Cross-site writes are refused: if the browser says where the request came from, it must be this site.
      if (req.method !== 'GET' && req.method !== 'HEAD' && req.headers.origin) {
        let okOrigin = false; try { okOrigin = new URL(req.headers.origin).host === req.headers.host; } catch { }
        if (!okOrigin) return fail(res, 403, 'Blocked');
      }
      if (limited('api:' + ipOf(req), 600, 60e3)) return fail(res, 429, 'Too many requests. Slow down.');
      try { return await api(req, res, url); }
      catch (e) { console.error(e); return fail(res, 400, e.message || 'Bad request'); }
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed');

    if (pathname.startsWith('/uploads/')) {
      const f = resolveUpload(pathname.slice('/uploads/'.length));
      if (!f || !IMG_EXT.includes(path.extname(f).toLowerCase())) return send(res, 404, 'Not found');
      return serveFile(req, res, f, 'public, max-age=86400');
    }
    if (pathname === '/admin') { res.writeHead(302, { Location: '/admin/' }); return res.end(); }
    let rel = pathname === '/' ? '/index.html' : pathname.endsWith('/') ? pathname + 'index.html' : pathname;
    if (!path.extname(rel)) rel += '.html';
    const f = path.resolve(PUBLIC, '.' + rel);
    if (!f.startsWith(PUBLIC + path.sep) || /(^|[\\/])\./.test(path.relative(PUBLIC, f))) return send(res, 403, 'Forbidden');
    return serveFile(req, res, f, 'no-cache');
  } catch (e) {
    console.error(e); send(res, 500, 'Server error');
  }
});

server.headersTimeout = 15e3; server.requestTimeout = 120e3; server.keepAliveTimeout = 5e3; server.maxHeadersCount = 60;
server.listen(PORT, () => {
  console.log(`\n  Thealight website running → http://localhost:${PORT}`);
  console.log(`  Admin panel               → http://localhost:${PORT}/admin/\n`);
});
