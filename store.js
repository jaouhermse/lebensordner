'use strict';
/* fetch mit Zeitlimit: ein hängender Netz-Request soll keinen Abgleich blockieren */
function tfetch(url, opt = {}, ms = 120000) { const c = new AbortController(); const t = setTimeout(() => c.abort(), ms); return fetch(url, { ...opt, signal: c.signal }).finally(() => clearTimeout(t)); }
/*
 * Mein Leben – Datenhaltung
 * - Verschlüsselung im Browser (WebCrypto): Passwort -> PBKDF2 -> Schlüssel, der den Datenschlüssel (AES-256-GCM) schützt
 * - Speicher: Google Drive (Ordner „Mein Leben“) oder Demo-Modus (nur dieser Browser)
 * - Abgleich zwischen Geräten: Einträge mit Zeitstempel, neuerer gewinnt; Löschungen werden gemerkt
 */

/* ---------- kleine Hilfen ---------- */
const enc8 = new TextEncoder(), dec8 = new TextDecoder();
const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const rid = () => b64(crypto.getRandomValues(new Uint8Array(9))).replace(/\+/g, '-').replace(/\//g, '_');
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
async function hexId(s) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', enc8.encode(s)));
  return [...h.slice(0, 16)].map(b => b.toString(16).padStart(2, '0')).join('');
}
class NeedAuth extends Error { constructor() { super('Bitte erneut mit Google verbinden'); this.needAuth = true; } }

/* ---------- IndexedDB (lokaler Zwischenspeicher, alles verschlüsselt außer dem Gerät-Schlüssel) ---------- */
const idb = {
  _db: null,
  open() {
    return this._db ||= new Promise((res, rej) => {
      const r = indexedDB.open('lebensordner', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
  },
  async op(mode, fn) {
    const db = await this.open();
    return new Promise((res, rej) => {
      const r = fn(db.transaction('kv', mode).objectStore('kv'));
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
  },
  get(k) { return this.op('readonly', s => s.get(k)); },
  set(k, v) { return this.op('readwrite', s => s.put(v, k)); },
  del(k) { return this.op('readwrite', s => s.delete(k)); },
  clear() { return this.op('readwrite', s => s.clear()); },
};

/* ---------- Kryptografie ---------- */
const PBKDF2_ITER = 600000;
async function kekFrom(password, salt) {
  const base = await crypto.subtle.importKey('raw', enc8.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PBKDF2_ITER }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function aesEncrypt(key, data) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, data));
  const out = new Uint8Array(3 + 12 + ct.length);
  out.set(enc8.encode('LO2')); out.set(iv, 3); out.set(ct, 15);
  return out;
}
async function aesDecrypt(key, data) {
  if (dec8.decode(data.subarray(0, 3)) !== 'LO2') throw new Error('Unbekanntes Dateiformat');
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: data.subarray(3, 15) }, key, data.subarray(15)));
}
async function wrapKey(rawDek, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const wrapped = await aesEncrypt(await kekFrom(password, salt), rawDek);
  return { v: 1, kdf: 'PBKDF2-SHA256', iter: PBKDF2_ITER, salt: b64(salt), wrapped: b64(wrapped) };
}
async function unwrapKey(keyJson, password) {
  try { return await aesDecrypt(await kekFrom(password, unb64(keyJson.salt)), unb64(keyJson.wrapped)); }
  catch { return null; }
}
const importDek = raw => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);

/* ---------- Speicher: Google Drive ---------- */
const CAL_SCOPE = 'https://www.googleapis.com/auth/calendar.app.created';
const GoogleDrive = {
  name: 'google', token: null, exp: 0, client: null, _res: null, _rej: null, calOk: false,
  CAL: 'https://www.googleapis.com/calendar/v3',
  API: 'https://www.googleapis.com/drive/v3', UP: 'https://www.googleapis.com/upload/drive/v3',
  async init() {
    for (let i = 0; i < 100 && !window.google?.accounts?.oauth2; i++) await new Promise(r => setTimeout(r, 100));
    if (!window.google?.accounts?.oauth2) throw new Error('Google-Anmeldung konnte nicht geladen werden. Internetverbindung prüfen.');
    this.client = google.accounts.oauth2.initTokenClient({
      client_id: window.LO_CONFIG.googleClientId,
      scope: 'https://www.googleapis.com/auth/drive.file ' + CAL_SCOPE,
      include_granted_scopes: true,
      callback: r => {
        if (r.error) return this._rej?.(new Error('Google: ' + r.error));
        this.token = r.access_token; this.exp = Date.now() + (Number(r.expires_in) - 60) * 1000;
        try { this.calOk = google.accounts.oauth2.hasGrantedAllScopes(r, CAL_SCOPE); } catch { this.calOk = false; }
        localStorage.setItem('lo_gconsent', '1');
        try { localStorage.setItem('lo_tok', JSON.stringify([this.token, this.exp, this.calOk])); } catch {}
        this._res?.();
      },
      error_callback: e => this._rej?.(new Error(e?.type === 'popup_closed' ? 'Google-Anmeldung abgebrochen' : 'Google-Anmeldung fehlgeschlagen (Popup erlaubt?)')),
    });
  },
  // muss direkt aus einem Tippen/Klick aufgerufen werden (Popup)
  connect() {
    return new Promise((res, rej) => {
      this._res = res; this._rej = rej;
      this.client.requestAccessToken({ prompt: localStorage.getItem('lo_gconsent') ? '' : 'consent' });
    });
  },
  // Anmeldung per Weiterleitung (ohne Popup) – Ergebnis kommt im URL-Fragment zurück
  connectRedirect() {
    const st = rid();
    sessionStorage.setItem('lo_oauth_state', st);
    const p = new URLSearchParams({ client_id: window.LO_CONFIG.googleClientId, redirect_uri: location.origin + location.pathname,
      response_type: 'token', scope: 'https://www.googleapis.com/auth/drive.file ' + CAL_SCOPE, include_granted_scopes: 'true', state: st,
      prompt: localStorage.getItem('lo_gconsent') ? 'select_account' : 'consent' });
    location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + p;
  },
  takeRedirectToken() {
    const h = location.hash;
    if (!/access_token=|error=/.test(h)) return false;
    const p = new URLSearchParams(h.slice(1));
    history.replaceState(null, '', location.pathname + location.search);
    if (p.get('state') !== sessionStorage.getItem('lo_oauth_state')) return false;
    sessionStorage.removeItem('lo_oauth_state');
    if (!p.get('access_token')) throw new Error('Google-Anmeldung abgebrochen');
    this.token = p.get('access_token'); this.exp = Date.now() + (Number(p.get('expires_in') || 3600) - 60) * 1000;
    this.calOk = (p.get('scope') || '').includes('calendar.app.created');
    localStorage.setItem('lo_gconsent', '1');
    try { localStorage.setItem('lo_tok', JSON.stringify([this.token, this.exp, this.calOk])); } catch {}
    return true;
  },
  connected() {
    if (!this.token) { try { const [t, e, c] = JSON.parse(localStorage.getItem('lo_tok') || '[]'); if (t && Date.now() < e) { this.token = t; this.exp = e; this.calOk = c; } } catch {} }
    return !!this.token && Date.now() < this.exp;
  },
  // Gmail (nur lesen) – eigener Token, wird nur auf Wunsch angefragt
  gmail: null, gmailExp: 0,
  gmailConnect(silent) {
    return new Promise((res, rej) => {
      const c = google.accounts.oauth2.initTokenClient({ client_id: window.LO_CONFIG.googleClientId, scope: 'https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/drive.readonly',
        callback: r => { if (r.error) return rej(new Error('Google: ' + r.error)); this.gmail = r.access_token; this.gmailExp = Date.now() + (Number(r.expires_in) - 60) * 1000;
          localStorage.setItem('lo_xconsent', '1'); try { localStorage.setItem('lo_xtok', JSON.stringify([this.gmail, this.gmailExp])); } catch {} res(); },
        error_callback: e => rej(new Error(e?.type === 'popup_closed' ? 'Abgebrochen' : 'Google-Anmeldung fehlgeschlagen (Popup erlaubt?)')) });
      c.requestAccessToken({ prompt: silent && localStorage.getItem('lo_xconsent') ? '' : 'consent' });
    });
  },
  xConnected() {
    if (!this.gmail || Date.now() >= this.gmailExp) { try { const [t, e] = JSON.parse(localStorage.getItem('lo_xtok') || '[]'); if (t && Date.now() < e) { this.gmail = t; this.gmailExp = e; } } catch {} }
    return !!this.gmail && Date.now() < this.gmailExp;
  },
  // Google Drive nur lesen (für den Ordner „Kontoauszüge“, in den du selbst Dateien legst)
  async ro(path, raw) {
    if (!this.xConnected()) throw new Error('Bitte zuerst „Automatik verbinden“ tippen');
    const r = await tfetch('https://www.googleapis.com/drive/v3/' + path, { headers: { Authorization: 'Bearer ' + this.gmail } });
    if (r.status === 401) { this.gmail = null; localStorage.removeItem('lo_xtok'); throw new Error('Google: bitte neu verbinden'); }
    if (!r.ok) throw new Error('Drive-Fehler ' + r.status + (r.status === 403 ? ' – ist die Google-Drive-API erlaubt?' : ''));
    return raw ? new Uint8Array(await r.arrayBuffer()) : r.json();
  },
  async gm(path) {
    this.xConnected();
    const r = await tfetch('https://www.googleapis.com/gmail/v1/users/me/' + path, { headers: { Authorization: 'Bearer ' + this.gmail } });
    if (r.status === 401) { this.gmail = null; throw new Error('Gmail: bitte neu verbinden'); }
    if (!r.ok) throw new Error('Gmail-Fehler ' + r.status + (r.status === 403 ? ' – ist die Gmail-API im Google-Cloud-Projekt eingeschaltet?' : ''));
    return r.json();
  },
  disconnect() {
    if (this.token) try { google.accounts.oauth2.revoke(this.token, () => {}); } catch { /* egal */ }
    this.token = null; localStorage.removeItem('lo_gconsent');
  },
  async req(url, opt = {}) {
    if (!this.connected()) throw new NeedAuth();
    const r = await tfetch(url, { ...opt, headers: { ...(opt.headers || {}), Authorization: 'Bearer ' + this.token } });
    if (r.status === 401) { this.token = null; throw new NeedAuth(); }
    if (!r.ok) { const t = await r.text().catch(() => ''); const e = new Error(`Google Drive Fehler ${r.status}: ${t.slice(0, 160)}`); e.status = r.status; throw e; }
    return r;
  },
  q: s => String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'"),
  async find(name, parent, folder) {
    let q = `name='${this.q(name)}' and trashed=false`;
    if (parent) q += ` and '${this.q(parent)}' in parents`;
    if (folder) q += ` and mimeType='application/vnd.google-apps.folder'`;
    const j = await (await this.req(`${this.API}/files?q=${encodeURIComponent(q)}&fields=files(id,name,version)&spaces=drive&orderBy=createdTime&pageSize=10`)).json();
    return j.files?.[0] || null;
  },
  async folder(name, parent) {
    const f = await this.find(name, parent, true);
    if (f) return f.id;
    const r = await this.req(`${this.API}/files?fields=id`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, mimeType: 'application/vnd.google-apps.folder', ...(parent ? { parents: [parent] } : {}) }) });
    return (await r.json()).id;
  },
  async create(name, parent, bytes, mime = 'application/octet-stream') {
    const b = 'lo' + rid().replace(/[^a-z0-9]/gi, '');
    const meta = JSON.stringify({ name, parents: [parent], mimeType: mime });
    const body = new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${b}\r\nContent-Type: ${mime}\r\n\r\n`, bytes, `\r\n--${b}--`]);
    return (await this.req(`${this.UP}/files?uploadType=multipart&fields=id,version`, { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${b}` }, body })).json();
  },
  async update(id, bytes) {
    return (await this.req(`${this.UP}/files/${id}?uploadType=media&fields=id,version`, { method: 'PATCH', headers: { 'Content-Type': 'application/octet-stream' }, body: bytes })).json();
  },
  async meta(id) { return (await this.req(`${this.API}/files/${id}?fields=id,version,trashed`)).json(); },
  async download(id) { return new Uint8Array(await (await this.req(`${this.API}/files/${id}?alt=media`)).arrayBuffer()); },
  async trash(id) { await this.req(`${this.API}/files/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ trashed: true }) }); },
  async copy(id, name, parent) { return (await this.req(`${this.API}/files/${id}/copy?fields=id`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, parents: [parent] }) })).json(); },
  /* Google Kalender: eigener Kalender „Mein Leben“ */
  async calExists(id) {
    try { await this.req(`${this.CAL}/calendars/${encodeURIComponent(id)}`); return true; }
    catch (e) { if (e.status === 404 || e.status === 403) return false; throw e; }
  },
  async calCreate(name) {
    const r = await this.req(`${this.CAL}/calendars`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ summary: name, timeZone: 'Europe/Berlin', description: 'Fristen aus der App „Mein Leben“' }) });
    return (await r.json()).id;
  },
  async evPut(cal, id, body) {
    const base = `${this.CAL}/calendars/${encodeURIComponent(cal)}/events`;
    try { await this.req(`${base}/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
    catch (e) {
      if (e.status !== 404) throw e;
      await this.req(base, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, id }) });
    }
  },
  async evDel(cal, id) {
    try { await this.req(`${this.CAL}/calendars/${encodeURIComponent(cal)}/events/${id}`, { method: 'DELETE' }); }
    catch (e) { if (![404, 410].includes(e.status)) throw e; }
  },
  async list(parent) {
    const q = `'${this.q(parent)}' in parents and trashed=false`;
    return (await (await this.req(`${this.API}/files?q=${encodeURIComponent(q)}&fields=files(id,name)&orderBy=name&pageSize=500`)).json()).files || [];
  },
};

/* ---------- Speicher: Demo (nur dieser Browser, zum Ausprobieren) ---------- */
const DemoDrive = {
  name: 'demo', ok: false,
  _load() { try { return JSON.parse(localStorage.getItem('lo_demo_drive')) || { files: {} }; } catch { return { files: {} }; } },
  _save(d) { localStorage.setItem('lo_demo_drive', JSON.stringify(d)); },
  async init() {},
  connect() { this.ok = true; return Promise.resolve(); },
  connected() { return this.ok; },
  disconnect() { this.ok = false; },
  async find(name, parent, folder) {
    const d = this._load();
    const e = Object.entries(d.files).find(([, f]) => f.name === name && (f.parent || null) === (parent || null) && !f.trashed && (!folder || f.folder));
    return e ? { id: e[0], name, version: String(e[1].version) } : null;
  },
  async folder(name, parent) {
    const f = await this.find(name, parent, true); if (f) return f.id;
    const d = this._load(), id = rid(); d.files[id] = { name, parent: parent || null, folder: true, version: 1 }; this._save(d); return id;
  },
  async create(name, parent, bytes) { const d = this._load(), id = rid(); d.files[id] = { name, parent, version: 1, data: b64(new Uint8Array(bytes)) }; this._save(d); return { id, version: '1' }; },
  async update(id, bytes) { const d = this._load(); const f = d.files[id]; f.data = b64(new Uint8Array(bytes)); f.version++; this._save(d); return { id, version: String(f.version) }; },
  async meta(id) { const f = this._load().files[id]; if (!f) throw Object.assign(new Error('404'), { status: 404 }); return { id, version: String(f.version) }; },
  async download(id) { return unb64(this._load().files[id].data); },
  async trash(id) { const d = this._load(); if (d.files[id]) d.files[id].trashed = true; this._save(d); },
  async copy(id, name, parent) { const d = this._load(), n = rid(); d.files[n] = { ...d.files[id], name, parent, version: 1 }; this._save(d); return { id: n }; },
  async list(parent) { return Object.entries(this._load().files).filter(([, f]) => f.parent === parent && !f.trashed).map(([id, f]) => ({ id, name: f.name })).sort((a, b) => a.name.localeCompare(b.name)); },
};

/* ---------- Store ---------- */
const COLS = ['contracts', 'claims', 'deadlines', 'money', 'tax', 'docs', 'rules', 'meta', 'sales'];
const emptyState = () => ({ v: 1, contracts: [], claims: [], deadlines: [], money: [], tax: [], docs: [], rules: [], meta: [], sales: [], deleted: {} });
const normState = st => { for (const c of COLS) if (!Array.isArray(st[c])) st[c] = []; st.deleted ||= {}; return st; };

function merge(a, b) {
  const out = emptyState();
  out.deleted = { ...a.deleted };
  for (const [id, t] of Object.entries(b.deleted || {})) out.deleted[id] = Math.max(out.deleted[id] || 0, t);
  for (const c of COLS) {
    const m = new Map();
    for (const x of [...(a[c] || []), ...(b[c] || [])]) { const cur = m.get(x.id); if (!cur || (x.u || 0) > (cur.u || 0)) m.set(x.id, x); }
    out[c] = [...m.values()].filter(x => !(out.deleted[x.id] >= (x.u || 0)));
  }
  return out;
}

const Store = {
  B: null, dek: null, state: null, version: null, dirty: false, ids: {},
  pending: new Map(),   // docId -> verschlüsselte Bytes, noch nicht hochgeladen
  status: 'offline',    // offline | syncing | ok | auth | error
  onChange: () => {}, onStatus: () => {}, onSynced: () => {}, calStatus: '',
  demo: false, _timer: null, _syncing: null, _again: false,

  async init() {
    const id = window.LO_CONFIG?.googleClientId || '';
    this.demo = !/\.apps\.googleusercontent\.com$/.test(id) || new URLSearchParams(location.search).has('demo');
    this.B = this.demo ? DemoDrive : GoogleDrive;
    // gemerkter Schlüssel + lokaler Stand -> App sofort nutzbar, Abgleich nach Google-Verbindung
    const dek = await idb.get('dek').catch(() => null);
    if (dek) {
      this.dek = dek;
      const cached = await idb.get('state');
      this.version = await idb.get('version') || null;
      this.dirty = !!(await idb.get('dirty'));
      this.ids = (await idb.get('ids')) || {};
      this.state = normState(cached ? JSON.parse(dec8.decode(await aesDecrypt(dek, cached))) : emptyState());
    }
    try { await this.B.init(); }
    catch (e) { if (!this.unlocked) throw e; this.initError = e; }   // offline: mit lokalem Stand weiterarbeiten
  },
  get unlocked() { return !!this.dek && !!this.state; },
  setStatus(s) { this.status = s; this.onStatus(s); },

  connect() {   // aus Tippen aufrufen
    if (this.initError) return Promise.reject(new Error('Keine Verbindung zu Google – bist du online?'));
    return this.B.connect();
  },
  async openDrive() {
    this.ids.root = await this.B.folder('Mein Leben');
    const key = await this.B.find('key.json', this.ids.root);
    this.ids.key = key?.id || null;
    await idb.set('ids', this.ids);
    return !!key;
  },
  async setup(password, remember) {
    const raw = crypto.getRandomValues(new Uint8Array(32));
    const keyJson = await wrapKey(raw, password);
    this.ids.key = (await this.B.create('key.json', this.ids.root, enc8.encode(JSON.stringify(keyJson)), 'application/json')).id;
    this.dek = await importDek(raw);
    this.state = emptyState();
    const r = await this.B.create('data.enc', this.ids.root, await this.encState());
    this.ids.data = r.id; this.version = r.version;
    await this.ensureFolders();
    await this.afterUnlock(remember);
  },
  async unlock(password, remember) {
    const keyJson = JSON.parse(dec8.decode(await this.B.download(this.ids.key)));
    const raw = await unwrapKey(keyJson, password);
    if (!raw) throw new Error('Passwort falsch');
    this.dek = await importDek(raw);
    this.state = emptyState(); this.version = null;
    await this.ensureFolders();
    await this.afterUnlock(remember);
    await this.sync(true);
  },
  async afterUnlock(remember) {
    if (remember) await idb.set('dek', this.dek); else await idb.del('dek');
    await this.persistLocal();
  },
  async ensureFolders() {
    this.ids.files = await this.B.folder('Dateien', this.ids.root);
    this.ids.snaps = await this.B.folder('Sicherungen', this.ids.root);
    if (!this.ids.data) this.ids.data = (await this.B.find('data.enc', this.ids.root))?.id || null;
    await idb.set('ids', this.ids);
  },
  async changePassword(oldPw, newPw) {
    const keyJson = JSON.parse(dec8.decode(await this.B.download(this.ids.key)));
    const raw = await unwrapKey(keyJson, oldPw);
    if (!raw) throw new Error('Aktuelles Passwort falsch');
    await this.B.update(this.ids.key, enc8.encode(JSON.stringify(await wrapKey(raw, newPw))));
  },
  async forgetDevice() {
    this.B.disconnect();
    await idb.clear();
    this.dek = null; this.state = null; this.version = null; this.dirty = false; this.ids = {}; this.pending.clear();
  },

  async encState() { return aesEncrypt(this.dek, enc8.encode(JSON.stringify(this.state))); },
  async persistLocal() {
    await idb.set('state', await this.encState());
    await idb.set('version', this.version);
    await idb.set('dirty', this.dirty);
  },
  changed() {
    this.dirty = true;
    this.persistLocal().catch(() => {});
    this.onChange();
    clearTimeout(this._timer);
    this._timer = setTimeout(() => this.sync().catch(() => {}), 600);
  },

  /* Einträge */
  save(col, item) {
    const x = { ...item, id: item.id || rid(), u: Date.now() };
    const list = this.state[col], i = list.findIndex(y => y.id === x.id);
    if (i >= 0) list[i] = x; else list.push(x);
    this.changed();
    return x;
  },
  saveMany(col, items) {
    const now = Date.now();
    const out = items.map((it, i) => ({ ...it, id: it.id || rid(), u: now + i }));
    this.state[col].push(...out);
    this.changed();
    return out;
  },
  remove(col, id) {
    this.state[col] = this.state[col].filter(x => x.id !== id);
    this.state.deleted[id] = Date.now();
    const key = { contracts: 'contractId', claims: 'claimId', tax: 'taxId' }[col];
    if (key) for (const d of this.state.docs) if (d[key] === id) { d[key] = ''; d.u = Date.now(); }
    if (col === 'contracts') for (const c of this.state.claims) if (c.contractId === id) { c.contractId = ''; c.u = Date.now(); }
    this.changed();
  },

  removeMany(col, ids) {
    const set = new Set(ids), now = Date.now();
    this.state[col] = this.state[col].filter(x => !set.has(x.id));
    for (const id of ids) this.state.deleted[id] = now;
    if (col === 'money') for (const t of this.state.tax) { const ids = (t.moneyIds || []).filter(x => !set.has(x)); if (set.has(t.moneyId) || ids.length !== (t.moneyIds || []).length) { t.moneyId = ''; t.moneyIds = ids; t.u = now; } }
    this.changed();
  },

  /* Dokumente */
  async addDoc(bytes, name, mime, link) {
    const id = rid();
    const encBytes = await aesEncrypt(this.dek, new Uint8Array(bytes));
    this.pending.set(id, encBytes);
    await idb.set('f:' + id, encBytes);
    const doc = { id, title: name, mime, size: bytes.byteLength, added: todayStr(), contractId: link.contractId || '', claimId: link.claimId || '', taxId: link.taxId || '', kind: link.kind || '', saleId: link.saleId || '', personId: link.personId || '', kid: link.kid || '', moneyId: link.moneyId || '', year: link.year ? Number(link.year) : '', driveId: '', u: Date.now() };
    this.state.docs.push(doc);
    this.changed();
    return doc;
  },
  async uploadPending() {
    for (const [id, bytes] of [...this.pending]) {
      const doc = this.state.docs.find(d => d.id === id);
      if (!doc) { this.pending.delete(id); continue; }
      if (!this.ids.files) await this.ensureFolders();
      const r = await this.B.create(id + '.enc', this.ids.files, bytes);
      doc.driveId = r.id; doc.u = Date.now();
      this.pending.delete(id);
      idb.del('f:' + id).catch(() => {});
      this.dirty = true;
    }
  },
  async removeDoc(id) {
    const d = this.state.docs.find(x => x.id === id);
    this.pending.delete(id);
    idb.del('f:' + id).catch(() => {});
    this.remove('docs', id);
    if (d?.driveId && this.B.connected()) this.B.trash(d.driveId).catch(() => {});
  },
  async docBytes(doc) {
    let e = this.pending.get(doc.id) || await idb.get('f:' + doc.id).catch(() => null);
    if (!e) {
      if (!doc.driveId) throw new Error('Datei noch auf dem anderen Gerät – dort einmal synchronisieren.');
      e = await this.B.download(doc.driveId);
      idb.set('f:' + doc.id, e).catch(() => {});
    }
    return aesDecrypt(this.dek, e);
  },

  /* Abgleich mit Google Drive */
  async sync(force) {
    if (!this.unlocked) return;
    if (!this.B.connected()) { this.setStatus('auth'); return; }
    if (this._syncing) { this._again = true; return this._syncing; }
    this._syncing = (async () => {
      this.setStatus('syncing');
      try {
        do {
          this._again = false;
          // Dateien aus dem Cache, die noch nie hochgeladen wurden (z. B. offline erfasst)
          for (const d of this.state.docs) if (!d.driveId && !this.pending.has(d.id)) {
            const e = await idb.get('f:' + d.id).catch(() => null);
            if (e) this.pending.set(d.id, e);
          }
          if (!this.ids.data) await this.ensureFolders();
          if (!this.ids.data) {
            const r = await this.B.create('data.enc', this.ids.root, await this.encState());
            this.ids.data = r.id; this.version = r.version; await idb.set('ids', this.ids);
          }
          let meta = await this.B.meta(this.ids.data);
          if (meta.trashed) {   // Datei wurde im Papierkorb gelandet → aktuelle data.enc suchen, nie in eine gelöschte schreiben
            const f = await this.B.find('data.enc', this.ids.root);
            if (f && f.id !== this.ids.data) { this.ids.data = f.id; this.version = null; await idb.set('ids', this.ids); meta = await this.B.meta(f.id); force = true; }
          }
          if (force || meta.version !== this.version) {
            const remote = JSON.parse(dec8.decode(await aesDecrypt(this.dek, await this.B.download(this.ids.data))));
            this.state = this.dirty ? merge(this.state, remote) : merge(remote, emptyState());
            this.version = meta.version;
            force = false;
            this.onChange();
          }
          await this.uploadPending();
          if (this.dirty) {
            const r = await this.B.update(this.ids.data, await this.encState());
            this.version = r.version; this.dirty = false;
            await this.snapshot();
          }
          await this.persistLocal();
        } while (this._again);
        this.setStatus('ok');
        setTimeout(() => this.onSynced(), 0);
      } catch (e) {
        this.setStatus(e.needAuth ? 'auth' : 'error');
        if (e.status === 404) { this.ids.data = null; }
        throw e;
      } finally { this._syncing = null; }
    })();
    return this._syncing;
  },
  async syncCalendar(events) {
    if (this.demo || !this.unlocked || !this.B.connected()) return;
    if (!this.B.calOk) { this.calStatus = 'nicht freigegeben'; return; }
    if (this._calBusy) return; this._calBusy = true;
    try {
      let calId = this.state.meta.find(m => m.id === 'calendar')?.value;
      if (!calId || !(await this.B.calExists(calId))) {
        calId = await this.B.calCreate('Mein Leben');
        this.save('meta', { id: 'calendar', value: calId });
      }
      const prev = (await idb.get('calSynced')) || {};
      const done = prev._cal === calId ? prev : { _cal: calId };
      const want = {};
      for (const e of events) {
        const id = await hexId(e.uid);
        const end = new Date(e.date + 'T12:00:00'); end.setDate(end.getDate() + 1);
        const endStr = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`;
        const body = { summary: e.title, description: (e.desc ? e.desc + '\n\n' : '') + 'Aus der App „Mein Leben“', start: { date: e.date }, end: { date: endStr },
          status: 'confirmed', transparency: 'transparent',
          reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: e.alarmDays > 0 ? Math.min(40320, e.alarmDays * 1440 - 540) : 900 }] } };
        const h = JSON.stringify(body);
        want[id] = h;
        if (done[id] !== h) { await this.B.evPut(calId, id, body); done[id] = h; }
      }
      for (const id of Object.keys(done)) if (id !== '_cal' && !want[id] && !id.startsWith('x')) { await this.B.evDel(calId, id); delete done[id]; }
      // Erledigtes auch löschen, wenn der Termin auf einem anderen Gerät angelegt wurde
      for (const uid of events.remove || []) { const id = await hexId(uid); if (!want[id] && !done['x' + id]) { await this.B.evDel(calId, id); done['x' + id] = 1; delete done[id]; } }
      await idb.set('calSynced', done);
      this.calStatus = 'ok';
    } catch (e) { this.calStatus = e.needAuth ? 'nicht verbunden' : 'Fehler: ' + e.message; }
    finally { this._calBusy = false; }
  },
  async snapshot() {
    const day = todayStr();
    if (localStorage.getItem('lo_snap') === day) return;
    try {
      if (!this.ids.snaps) await this.ensureFolders();
      if (!(await this.B.find(`data-${day}.enc`, this.ids.snaps))) await this.B.copy(this.ids.data, `data-${day}.enc`, this.ids.snaps);
      const all = (await this.B.list(this.ids.snaps)).filter(f => f.name.startsWith('data-'));
      for (const f of all.slice(0, Math.max(0, all.length - 30))) await this.B.trash(f.id);
      localStorage.setItem('lo_snap', day);
    } catch { /* Sicherung ist nicht kritisch */ }
  },
};

/* ---------- ZIP (ohne Kompression) ---------- */
const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function makeZip(entries) {
  const now = new Date();
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const parts = [], central = []; let offset = 0; const used = new Set();
  for (const e of entries) {
    let name = e.name, k = 2;
    while (used.has(name)) name = e.name.replace(/(\.[^.]*)?$/, `-${k++}$1`);
    used.add(name);
    const nb = enc8.encode(name), data = e.data, crc = crc32(data);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
    lh.setUint16(10, time, true); lh.setUint16(12, date, true); lh.setUint32(14, crc, true);
    lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, nb.length, true); lh.setUint16(28, 0, true);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
    ch.setUint16(12, time, true); ch.setUint16(14, date, true); ch.setUint32(16, crc, true);
    ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, nb.length, true); ch.setUint32(42, offset, true);
    parts.push(new Uint8Array(lh.buffer), nb, data); central.push(new Uint8Array(ch.buffer), nb);
    offset += 30 + nb.length + data.length;
  }
  const cdSize = central.reduce((s, x) => s + x.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true);
  end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type: 'application/zip' });
}

/* ---------- Kalenderdatei (ICS) ---------- */
function makeIcs(events) {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const t = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  const fold = line => { const out = []; let cur = ''; for (const ch of line) { if (enc8.encode(cur + ch).length > 73) { out.push(cur); cur = ' ' + ch; } else cur += ch; } out.push(cur); return out.join('\r\n'); };
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Lebensordner//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Mein Leben'];
  for (const e of events) {
    const end = new Date(e.date + 'T12:00:00'); end.setDate(end.getDate() + 1);
    const endStr = `${end.getFullYear()}${String(end.getMonth() + 1).padStart(2, '0')}${String(end.getDate()).padStart(2, '0')}`;
    lines.push('BEGIN:VEVENT', `UID:${e.uid}@lebensordner`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${e.date.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${endStr}`, fold(`SUMMARY:${t(e.title)}`));
    if (e.desc) lines.push(fold(`DESCRIPTION:${t(e.desc)}`));
    if (e.alarmDays > 0) lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', fold(`DESCRIPTION:${t(e.title)}`), `TRIGGER:-P${e.alarmDays}D`, 'END:VALARM');
    lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', fold(`DESCRIPTION:${t(e.title)}`), 'TRIGGER:PT9H', 'END:VALARM', 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/calendar' });
}
