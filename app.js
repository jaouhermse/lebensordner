'use strict';
/* Mein Leben – Oberfläche (ohne Frameworks) */
const app = document.getElementById('app');
let S = null;            // aktuelle Daten (Store.state)
let lastHash = null;

/* ---------- Konstanten ---------- */
const CONTRACT_CATS = { versicherung: 'Versicherung', vertrag: 'Vertrag / Abo', bank: 'Bank / Kredit', wohnen: 'Wohnen', haushalt: 'Haushalt', sonstiges: 'Sonstiges' };
// Vertragsart: [Bezeichnung, Gruppe, Steuer-Kategorie, Geld-Kategorie]
const CONTRACT_TYPES = {
  haftpflicht: ['Privathaftpflicht', 'versicherung', 'vorsorge', 'Versicherungen'],
  kranken: ['Krankenversicherung', 'versicherung', 'vorsorge', 'Versicherungen'],
  zahn: ['Zahn- / Krankenzusatz', 'versicherung', 'vorsorge', 'Versicherungen'],
  pflege: ['Pflegeversicherung', 'versicherung', 'vorsorge', 'Versicherungen'],
  hausrat: ['Hausrat', 'versicherung', null, 'Versicherungen'],
  kfz: ['Kfz-Versicherung', 'versicherung', 'vorsorge', 'Auto & Mobilität'],
  unfall: ['Unfallversicherung', 'versicherung', 'vorsorge', 'Versicherungen'],
  bu: ['Berufsunfähigkeit', 'versicherung', 'vorsorge', 'Versicherungen'],
  leben: ['Lebens- / Risikolebensversicherung', 'versicherung', 'vorsorge', 'Versicherungen'],
  rente: ['Rente / Altersvorsorge', 'versicherung', 'vorsorge', 'Sparen'],
  rechtsschutz: ['Rechtsschutz', 'versicherung', null, 'Versicherungen'],
  reise: ['Reiseversicherung', 'versicherung', null, 'Versicherungen'],
  vers_sonst: ['Sonstige Versicherung', 'versicherung', null, 'Versicherungen'],
  handy: ['Handy', 'vertrag', null, 'Handy & Internet'],
  internet: ['Internet / Festnetz', 'vertrag', null, 'Handy & Internet'],
  strom: ['Strom', 'wohnen', null, 'Strom & Gas'],
  gas: ['Gas / Heizung', 'wohnen', null, 'Strom & Gas'],
  miete: ['Miete', 'wohnen', null, 'Wohnen'],
  streaming: ['Streaming / Abo', 'vertrag', null, 'Streaming & Abos'],
  verein: ['Fitness / Verein', 'vertrag', null, 'Freizeit'],
  kita: ['Kita / Schule', 'vertrag', 'kinderbetreuung', 'Kita & Schule'],
  bank: ['Bank / Konto', 'bank', 'wk_sonst', 'Gebühren & Bank'],
  kredit: ['Kredit / Leasing', 'bank', null, 'Kredit & Raten'],
  haushalt: ['Haushalt (Ratenkauf Geräte, Reinigung …)', 'haushalt', null, 'Haushalt & Möbel'],
  sonstiges: ['Sonstiger Vertrag', 'sonstiges', null, 'Sonstiges'],
};
// Namen von dir und deiner Familie stehen nur verschlüsselt in deinen Daten (meta 'names'), nicht im öffentlichen Code
const nm = (k, def) => (S && metaGet('names', {})[k]) || def;
const persons = () => ({ ich: `👤 Ich${nm('ich', '') ? ` (${nm('ich', '')})` : ''}`, frau: '👩 Ehefrau', yanis: `🧒 ${nm('kind', 'Kind')}`, familie: '👨‍👩‍👦 Familie' });
const typeLabel = c => CONTRACT_TYPES[c.type]?.[0] || CONTRACT_CATS[c.category] || 'Vertrag';
const typeOpts = v => `<optgroup label="Versicherungen">${Object.entries(CONTRACT_TYPES).filter(([, t]) => t[1] === 'versicherung').map(([k, t]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${esc(t[0])}</option>`).join('')}</optgroup><optgroup label="Verträge">${Object.entries(CONTRACT_TYPES).filter(([, t]) => t[1] !== 'versicherung').map(([k, t]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${esc(t[0])}</option>`).join('')}</optgroup>`;
const INTERVALS = { monatlich: ['monatlich', 1], vierteljaehrlich: ['vierteljährlich', 3], halbjaehrlich: ['halbjährlich', 6], jaehrlich: ['jährlich', 12] };
const CLAIM_STATUS = { offen: 'offen', bearbeitung: 'in Bearbeitung', abgelehnt: 'abgelehnt', erledigt: 'erledigt' };
const MONEY_OUT = ['Wohnen', 'Strom & Gas', 'Lebensmittel', 'Drogerie', 'Restaurant & Lieferdienst', 'Auto & Mobilität', 'Bus & Bahn', 'Versicherungen', 'Kind', 'Kita & Schule', 'Gesundheit', 'Handy & Internet', 'Streaming & Abos', 'Kleidung', 'Online-Shopping', 'Arbeitsmaterial', 'Elektronik', 'Haushalt & Möbel', 'Freizeit', 'Tabak & Kiosk', 'Urlaub', 'Geschenke', 'Spenden', 'Familie & Freunde', 'Bildung', 'Gebühren & Bank', 'Kredit & Raten', 'Steuern', 'Sparen', 'Bargeld', 'Umbuchung', 'Sonstiges'];
const MONEY_IN = ['Gehalt', 'Kindergeld', 'Elterngeld', 'Erstattung', 'Steuererstattung', 'Zinsen & Dividenden', 'Verkauf', 'Geschenk erhalten', 'Von Familie & Freunden', 'Umbuchung (Eingang)', 'Sonstige Einnahme'];
const TAX_CATS = {
  wk_arbeitsmittel: ['Arbeitsmaterial / Arbeitsmittel (Schreibtisch, Laptop, Fachbuch …)', 'Anlage N – Werbungskosten'],
  wk_fahrt: ['Fahrtkosten / Dienstreisen', 'Anlage N – Werbungskosten'],
  wk_fortbildung: ['Fortbildung', 'Anlage N – Werbungskosten'],
  wk_homeoffice: ['Homeoffice', 'Anlage N – Werbungskosten'],
  wk_sonst: ['Sonstige Werbungskosten', 'Anlage N – Werbungskosten'],
  vorsorge: ['Versicherungen / Vorsorge', 'Anlage Vorsorgeaufwand'],
  spenden: ['Spenden & Mitgliedsbeiträge', 'Anlage Sonderausgaben'],
  kinderbetreuung: ['Kinderbetreuung (Kita …)', 'Anlage Kind'],
  haushalt: ['Haushaltsnahe Dienste / Handwerker', 'Anlage Haushaltsnahe Aufwendungen'],
  krankheit: ['Krankheitskosten', 'Anlage Außergewöhnliche Belastungen'],
  nachweis: ['Nachweise (Lohnsteuerbescheinigung …)', 'Hauptvordruck / Anlage N'],
  sonstiges: ['Sonstiges', '–'],
};
const TABS = [
  ['home', '🏠', 'Übersicht'], ['vertraege', '🛡️', 'Verträge'],
  ['geld', '💶', 'Geld'], ['steuer', '🧾', 'Steuer'], ['mehr', '➕', 'Mehr'],
];

/* ---------- Hilfen ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const EUR = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
const eur = c => EUR.format((c || 0) / 100);
const fd = d => d ? d.split('-').reverse().join('.') : '–';
const pad = n => String(n).padStart(2, '0');
const ds = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => ds(new Date());
const addDays = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return ds(d); };
function addMonths(s, n) {
  const [y, m, d] = s.split('-').map(Number);
  const t = new Date(y, m - 1 + n, 1, 12);
  t.setDate(Math.min(d, new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate()));
  return ds(t);
}
function nextNotice(c) {
  if (!c.renewalDate || ended(c)) return null;
  let r = c.renewalDate; const t = today();
  for (let i = 0; i < 200; i++) { const d = addMonths(r, -(c.noticeMonths || 0)); if (d >= t) return d; r = addMonths(r, 12); }
  return null;
}
const monthly = c => ended(c) || c.notCost ? 0 : Math.round((c.premiumCents || 0) / (INTERVALS[c.interval]?.[1] || 1));
function parseEuro(v) {
  let s = String(v ?? '').trim().replace(/[€\s]/g, '');
  if (!s) return 0;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) : NaN;
}
const euroInput = c => c ? (Math.abs(c) / 100).toFixed(2).replace('.', ',') : '';
const size = b => b > 1e6 ? (b / 1e6).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB';
const days = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
function relDay(d) {
  const n = days(today(), d);
  if (n === 0) return 'heute';
  if (n === 1) return 'morgen';
  if (n < 0) return `seit ${-n} Tag${n === -1 ? '' : 'en'} überfällig`;
  return `in ${n} Tagen`;
}
const byId = (col, id) => S[col].find(x => x.id === id);
const opts = (map, sel) => Object.entries(map).map(([k, v]) => `<option value="${esc(k)}" ${k === sel ? 'selected' : ''}>${esc(Array.isArray(v) ? v[0] : v)}</option>`).join('');

/* ---------- Updates ---------- */
const APP_VER = Number((document.querySelector('script[src*="app.js?v="]')?.src.match(/v=(\d+)/) || [])[1] || 0);
async function latestVer() {
  const t = await (await fetch('index.html?check=' + Date.now(), { cache: 'no-store' })).text();
  return Number((t.match(/app\.js\?v=(\d+)/) || [])[1] || 0);
}
async function appUpdate(force) {
  try {
    const v = await latestVer();
    if (!force && v <= APP_VER) return toast(`Du hast schon die neueste Version (v${APP_VER}) ✅`);
    toast('Neue Version wird geladen …');
    if ('serviceWorker' in navigator) { const r = await navigator.serviceWorker.getRegistration(); await r?.update().catch(() => {}); }
    if (window.caches) for (const k of await caches.keys()) await caches.delete(k);
    location.replace(location.pathname + '?v=' + (v || Date.now()) + location.hash);
  } catch { toast('Keine Verbindung – später nochmal versuchen', true); }
}
async function checkUpdate() {
  try {
    const v = await latestVer();
    if (v > APP_VER && !document.querySelector('.updbar')) {
      window.__newVer = v;
      const b = document.createElement('button');
      b.className = 'updbar'; b.dataset.act = 'appUpdate'; b.textContent = `🔄 Neue Version v${v} – tippen zum Aktualisieren`;
      document.body.appendChild(b);
    }
  } catch { /* offline */ }
}
setTimeout(checkUpdate, 4000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); });
function toast(msg, err) {
  document.querySelectorAll('.toast').forEach(x => x.remove());
  const t = document.createElement('div');
  t.className = 'toast' + (err ? ' err' : '');
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), err ? 5000 : 2200);
}

function reload() { S = Store.state; route(); }
function go(h) { if (location.hash === h) route(); else location.hash = h; }

/* ---------- Formulare ---------- */
function field(f, v) {
  const n = `name="${f.k}"`;
  const req = f.req ? 'required' : '';
  let input;
  switch (f.t) {
    case 'money': input = `<input ${n} inputmode="decimal" placeholder="0,00" value="${esc(euroInput(v))}" autocomplete="off">`; break;
    case 'number': input = `<input ${n} type="number" inputmode="numeric" min="0" value="${v ?? ''}">`; break;
    case 'date': input = `<input ${n} type="date" value="${esc(v || '')}" ${req}>`; break;
    case 'select': input = `<select ${n}>${f.o(v)}</select>`; break;
    case 'area': input = `<textarea ${n} rows="3">${esc(v || '')}</textarea>`; break;
    case 'check': return `<label class="check"><input ${n} type="checkbox" ${v ? 'checked' : ''}> ${esc(f.label)}</label>`;
    default: input = `<input ${n} value="${esc(v || '')}" ${req} ${f.im ? `inputmode="${f.im}"` : ''} ${f.ph ? `placeholder="${esc(f.ph)}"` : ''} autocomplete="off">`;
  }
  return `<label class="field"><span>${esc(f.label)}${f.req ? ' *' : ''}</span>${input}</label>`;
}
function readForm(form, spec) {
  const data = new FormData(form), o = {};
  for (const f of spec) {
    const v = data.get(f.k);
    if (f.t === 'money') { const c = parseEuro(v); if (Number.isNaN(c)) throw new Error(`${f.label}: ungültiger Betrag`); o[f.k] = c; }
    else if (f.t === 'number') o[f.k] = v === '' || v === null ? null : Number(v);
    else if (f.t === 'check') o[f.k] = v === 'on';
    else o[f.k] = v ?? '';
  }
  return o;
}
const SPECS = {
  contracts: () => [
    { k: 'type', label: 'Art', t: 'select', o: v => typeOpts(v || 'haftpflicht') },
    { k: 'person', label: 'Für wen?', t: 'select', o: v => opts(persons(), v || 'familie') },
    { k: 'name', label: 'Bezeichnung', req: true, ph: 'z. B. Privathaftpflicht Familie' },
    { k: 'company', label: 'Anbieter', ph: 'z. B. MVK' },
    { k: 'policyNumber', label: 'Vertrags- / Policennummer' },
    { k: 'premiumCents', label: 'Beitrag (€)', t: 'money' },
    { k: 'interval', label: 'Zahlweise', t: 'select', o: v => opts(INTERVALS, v || 'monatlich') },
    { k: 'renewalDate', label: 'Ablauf / Verlängerung am', t: 'date' },
    { k: 'noticeMonths', label: 'Kündigungsfrist (Monate vorher)', t: 'number' },
    { k: 'notCost', label: 'Zählt nicht zu festen Kosten (z. B. Gehalt, vom Lohn abgezogen, Umbuchung)', t: 'check' },
    { k: 'endDate', label: 'Gekündigt / endet am (dann nicht mehr bei laufenden Verträgen)', t: 'date' },
    { k: 'phone', label: 'Telefon', im: 'tel' },
    { k: 'email', label: 'E-Mail', im: 'email' },
    { k: 'notes', label: 'Notizen', t: 'area' },
  ],
  claims: () => [
    { k: 'title', label: 'Was ist passiert?', req: true, ph: 'z. B. Wasserschaden Gäste-WC' },
    { k: 'claimNumber', label: 'Schadennummer' },
    { k: 'contractId', label: 'Versicherung', t: 'select', o: v => `<option value="">– keine –</option>` + S.contracts.map(c => `<option value="${c.id}" ${c.id === v ? 'selected' : ''}>${esc(c.name)}${c.company ? ' (' + esc(c.company) + ')' : ''}</option>`).join('') },
    { k: 'date', label: 'Datum des Schadens', t: 'date' },
    { k: 'status', label: 'Status', t: 'select', o: v => opts(CLAIM_STATUS, v || 'offen') },
    { k: 'followUp', label: 'Nachfragen am (Erinnerung)', t: 'date' },
    { k: 'notes', label: 'Notizen / Verlauf', t: 'area' },
  ],
  deadlines: () => [
    { k: 'title', label: 'Was?', req: true, ph: 'z. B. Steuererklärung abgeben' },
    { k: 'due', label: 'Fällig am', t: 'date', req: true },
    { k: 'remindDays', label: 'Erinnern (Tage vorher)', t: 'number' },
    { k: 'done', label: 'Erledigt', t: 'check' },
    { k: 'notes', label: 'Notizen', t: 'area' },
  ],
  money: () => [
    { k: 'amountCents', label: 'Betrag (€)', t: 'money' },
    { k: 'category', label: 'Kategorie', t: 'select', o: v => `<optgroup label="Ausgaben">${MONEY_OUT.map(c => `<option ${c === v ? 'selected' : ''}>${esc(c)}</option>`).join('')}</optgroup><optgroup label="Einnahmen">${MONEY_IN.map(c => `<option ${c === v ? 'selected' : ''}>${esc(c)}</option>`).join('')}</optgroup>` },
    { k: 'date', label: 'Datum', t: 'date' },
    { k: 'acct', label: 'Konto', t: 'select', o: v => { const a = accounts(); if (v && !a.includes(v)) a.push(v); return a.map(x => `<option ${x === (v || 'Bargeld') ? 'selected' : ''}>${esc(x)}</option>`).join(''); } },
    { k: 'note', label: 'Notiz' },
  ],
  sales: () => [
    { k: 'title', label: 'Was verkaufst du?', req: true, ph: 'z. B. Lenovo ThinkPad T14 Gen 2, 16 GB, 512 GB SSD' },
    { k: 'kind', label: 'Art', t: 'select', o: v => opts(SALE_KINDS, v || 'laptop') },
    { k: 'condition', label: 'Zustand', t: 'select', o: v => opts(SALE_COND, v || 'gut') },
    { k: 'buyCents', label: 'Einkaufspreis (€)', t: 'money' },
    { k: 'buyDate', label: 'Gekauft am', t: 'date' },
    { k: 'priceCents', label: 'Verkaufspreis / Angebot (€)', t: 'money' },
    { k: 'minCents', label: 'Mindestpreis / VB ab (€)', t: 'money' },
    { k: 'status', label: 'Status', t: 'select', o: v => opts(SALE_STATUS, v || 'entwurf') },
    { k: 'pVinted', label: 'Vinted', t: 'check' },
    { k: 'pEbay', label: 'eBay', t: 'check' },
    { k: 'pKa', label: 'Kleinanzeigen', t: 'check' },
    { k: 'specs', label: 'Technische Daten', t: 'area' },
    { k: 'desc', label: 'Beschreibung / Zubehör / Mängel', t: 'area' },
    { k: 'partner', label: 'Partner (bekommt 40 % vom Verkaufspreis)', t: 'select', o: v => ['', ...salePartners()].map(p => `<option value="${esc(p)}" ${p === (v || '') ? 'selected' : ''}>${p ? esc(pName(p)) + ' – 40 %' : 'niemand – gehört mir allein'}</option>`).join('') },
    { k: 'partnerPaid', label: '40 % an Partner schon bezahlt', t: 'check' },
    { k: 'soldCents', label: 'Verkauft für (€)', t: 'money' },
    { k: 'soldDate', label: 'Verkauft am', t: 'date' },
    { k: 'cash', label: 'Bar bezahlt (wird unter Geld → Bargeld gebucht)', t: 'check' },
    { k: 'buyer', label: 'Käufer / Plattform' },
  ],
  tax: () => [
    { k: 'title', label: 'Bezeichnung', req: true, ph: 'z. B. Laptop für die Arbeit' },
    { k: 'category', label: 'Kategorie', t: 'select', o: v => opts(TAX_CATS, v || 'wk_arbeitsmittel') },
    { k: 'amountCents', label: 'Betrag (€)', t: 'money' },
    { k: 'date', label: 'Datum (Rechnung / Zahlung)', t: 'date' },
    { k: 'year', label: 'Steuerjahr', t: 'number' },
    { k: 'notes', label: 'Notizen', t: 'area' },
  ],
};
function form(col, item, back, extra = '') {
  const isNew = !item.id;
  return `<form class="card form" data-form="${col}" data-id="${item.id || ''}" data-back="${esc(back)}">
    ${SPECS[col]().map(f => field(f, item[f.k])).join('')}
    ${extra}
    <div class="row"><button class="btn primary" type="submit">Speichern</button>
    ${isNew ? '' : `<button class="btn danger" type="button" data-act="delItem" data-col="${col}" data-id="${item.id}" data-back="${esc(back)}">Löschen</button>`}</div>
  </form>`;
}

/* ---------- Dokumente ---------- */
const docIcon = m => m === 'application/pdf' ? '📄' : (m || '').startsWith('image/') ? '🖼️' : '📎';
function docRow(d, showLink) {
  let link = '';
  if (showLink) {
    const c = d.contractId && byId('contracts', d.contractId), cl = d.claimId && byId('claims', d.claimId), t = d.taxId && byId('tax', d.taxId);
    link = c ? ` · ${esc(c.name)}` : cl ? ` · Schaden: ${esc(cl.title)}` : t ? ` · Steuer ${t.year}: ${esc(t.title)}` : d.kind === 'kontoauszug' ? ` · Kontoauszug ${d.year}` : '';
  }
  return `<li class="doc"><a href="#" data-act="openDoc" data-id="${d.id}"><span>${docIcon(d.mime)}</span><span><b>${esc(d.title)}</b><small>${fd(d.added)} · ${size(d.size)}${link}${d.driveId ? '' : ' · ⏳ noch nicht hochgeladen'}</small></span></a>
    <button class="icon" data-act="delDoc" data-id="${d.id}" aria-label="Löschen">🗑️</button></li>`;
}
function uploadButtons(params) {
  const p = esc(new URLSearchParams(params).toString());
  return `<div class="row">
    <label class="btn">📷 Foto aufnehmen<input class="vh" type="file" accept="image/*" capture="environment" data-upload="${p}"></label>
    <label class="btn">📄 Datei / PDF<input class="vh" type="file" accept="image/*,application/pdf" multiple data-upload="${p}"></label>
  </div>`;
}
function docsSection(params, list) {
  return `<section class="card"><h2>Dokumente</h2>
    ${list.length ? `<ul class="list">${list.map(d => docRow(d)).join('')}</ul>` : '<p class="muted">Noch keine Dokumente.</p>'}
    ${uploadButtons(params)}</section>`;
}
async function shrink(file) {
  if (!/^image\/(jpeg|png|heic|heif|webp)$/i.test(file.type)) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.type === 'image/jpeg' && file.size < 3e6) return file;
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85));
    return blob || file;
  } catch { return file; }
}
async function uploadFiles(files, params) {
  let n = 0;
  for (const file of files) {
    toast(`Lade hoch: ${file.name || 'Foto'} …`);
    const blob = await shrink(file);
    let name = file.name || `Foto-${today()}.jpg`;
    if (blob !== file) name = name.replace(/\.[^.]+$/, '') + '.jpg';
    if (blob.size > 30e6) throw new Error(`${name}: Datei zu groß (max. 30 MB)`);
    const link = Object.fromEntries(new URLSearchParams(params));
    if (link.kid === 'new') { const k = { id: rid(), type: 'zertifikat', title: name.replace(/\.[^.]+$/, ''), date: today(), inCv: true }; Store.save('meta', { id: 'karriere', value: [...metaGet('karriere', []), k] }); link.kid = k.id; }
    await Store.addDoc(await blob.arrayBuffer(), name, blob.type || file.type || 'application/octet-stream', link);
    if (link.kind === 'karriere') cvAutoUpdate();
    n++;
  }
  if (n) toast(n === 1 ? 'Dokument gespeichert' : `${n} Dokumente gespeichert`);
}

// Mein Bereich (Ich, Karriere): extra Code – Prüfwert verschlüsselt in meta 'ichLock', offen für 10 Minuten
const PRIVATE_VIEWS = new Set(['ich', 'karriere', 'karriere-edit', 'lebenslauf']);
let ichOpenUntil = 0;
const ichOpen = () => Date.now() < ichOpenUntil;
function vIchLock() {
  const set = !!metaGet('ichLock', null);
  return { title: '🔒 Mein Bereich', back: '#/mehr', body: `<form class="card form" data-ichlock="${set ? 'open' : 'set'}"><h2>${set ? 'Code eingeben' : 'Eigenen Code festlegen'}</h2>
    <p class="muted small">${set ? 'Ausweis, Gesundheit, Karriere – nur mit deinem Code.' : 'Dein Bereich (Ausweis, Impfungen, Blut, Arbeit, Karriere) bekommt einen extra Code, getrennt von der App-Sperre.'}</p>
    <input name="pin" type="password" inputmode="numeric" pattern="[0-9]{4,8}" placeholder="Code (4–8 Ziffern)" required autofocus>
    ${set ? '' : '<input name="pin2" type="password" inputmode="numeric" pattern="[0-9]{4,8}" placeholder="Code wiederholen" required>'}
    <button class="btn primary">${set ? '🔓 Öffnen' : 'Code speichern'}</button></form>` };
}
/* ---------- Ich, Karriere & Lebenslauf (alle Inhalte nur verschlüsselt in meta/docs) ---------- */
const KTYPES = { arbeit: '💼 Berufserfahrung', praktikum: '🛠️ Praktika', studium: '🎓 Studium & Diplome', schule: '🏫 Schule', sprache: '🗣️ Sprachkurse', zertifikat: '📜 Zertifikate & Weiterbildungen' };
const kList = () => [...metaGet('karriere', [])].sort((a, b) => (b.to || b.from || b.date || '').localeCompare(a.to || a.from || a.date || ''));
const kDocs = id => S.docs.filter(d => d.kid === id);
const ym = d => d ? (d.length > 7 ? fd(d).slice(3) : d.length === 7 ? d.slice(5) + '/' + d.slice(0, 4) : d) : '';
const kSpan = k => k.from ? `${ym(k.from)} – ${k.to ? ym(k.to) : 'heute'}` : ym(k.date || '');
function ichMissing() {
  const cv = metaGet('cv', {}), h = metaGet('health', {}), me = nm('ich', 'Ich'), ids = metaGet('idDocs', []).filter(x => x.person === me || x.person === 'Ich');
  const has = k => S.docs.some(d => d.personId === 'ich' && d.kind === k), m = [];
  if (!ids.some(x => /Personalausweis|Reisepass/.test(x.type)) && !has('ausweis')) m.push('🪪 Ausweis / Reisepass (Foto + Ablaufdatum)');
  if (!ids.some(x => x.type === 'Führerschein') && !S.docs.some(d => d.personId === 'ich' && d.kind === 'ausweis' && /führer/i.test(d.title))) m.push('🚗 Führerschein');
  if (!has('impf')) m.push('💉 Foto vom Impfpass');
  if (!h.blood) m.push('🩸 Blutgruppe');
  if (!has('arbeitsvertrag')) m.push('💼 Arbeitsvertrag');
  if (!cv.phone) m.push('📞 Telefonnummer für den Lebenslauf');
  const ks = metaGet('karriere', []);
  for (const k of ks.filter(k => k.type === 'arbeit' && !kDocs(k.id).length)) m.push(`📄 Arbeitszeugnis / Nachweis: ${k.org || k.title}`);
  return m;
}
function missingPopup(where) {
  const m = ichMissing(), key = 'lo_miss_' + where;
  if (!m.length || localStorage.getItem(key) === today()) return;
  localStorage.setItem(key, today());
  overlay(`<h2>Es fehlt noch</h2><ul class="list">${m.map(x => `<li><span>${esc(x)}</span></li>`).join('')}</ul><p class="muted small">Einfach hier hochladen oder in Drive „Mein Leben/Importieren/Zertifikate“ legen.</p><div class="row"><a class="btn primary" href="#/ich">👤 Zu meinen Unterlagen</a></div>`);
}
function docsCard(title, kind, hint, extra = '') {
  const l = S.docs.filter(d => d.personId === 'ich' && d.kind === kind);
  return `<section class="card"><div class="split"><h2>${title}</h2>${l.length ? `<button class="btn small" data-act="docsPdf" data-kinds="${kind}" data-name="${esc(title.replace(/^\S+\s/, ''))}">📦 PDF</button>` : ''}</div>${extra}
    ${l.length ? `<ul class="list">${l.map(d => docRow(d)).join('')}</ul>` : `<p class="muted small">${hint}</p>`}${uploadButtons(new URLSearchParams({ personId: 'ich', kind }).toString())}</section>`;
}
function vIch() {
  const me = nm('ich', 'Ich'), h = metaGet('health', {}), cv = metaGet('cv', {}), t = today();
  const ids = metaGet('idDocs', []).filter(x => x.person === me || x.person === 'Ich');
  const impf = [...metaGet('impf', [])].sort((a, b) => b.date.localeCompare(a.date));
  const work = S.contracts.filter(c => c.notCost || /arbeit|gehalt/i.test(`${c.type} ${c.name}`));
  const miss = ichMissing();
  return {
    title: `👤 ${me}`, back: '#/mehr', after: () => missingPopup('ich'),
    body: `${miss.length ? `<section class="card warn"><b>Es fehlt noch (${miss.length})</b><small>${miss.map(esc).join(' · ')}</small></section>` : ''}
    <a class="card linkcard" href="#/karriere">🎓 Karriere, Zertifikate & Lebenslauf (${metaGet('karriere', []).length}) ›</a>
    ${docsCard('🪪 Ausweis & Führerschein', 'ausweis', 'Personalausweis, Reisepass, Aufenthaltstitel, Führerschein – Vorder- und Rückseite.', ids.length ? `<ul class="list">${ids.map(x => `<li><a href="#/ausweise?edit=${x.id}"><span class="grow"><b>${esc(x.type)}</b><small>gültig bis ${fd(x.until)}</small></span>${x.until < t ? '<span class="badge late">abgelaufen</span>' : ''}</a></li>`).join('')}</ul>` : '<p class="small"><a href="#/ausweise">＋ Ablaufdatum eintragen (Erinnerung im Kalender)</a></p>')}
    ${(() => { const y = String(new Date().getFullYear()), g = real(S.money).filter(m => m.date.startsWith(y)), lohn = g.filter(m => m.category === 'Gehalt' && m.amountCents > 0).reduce((s, m) => s + m.amountCents, 0), ein = g.filter(m => m.amountCents > 0).reduce((s, m) => s + m.amountCents, 0), aus = g.filter(m => m.amountCents < 0).reduce((s, m) => s - m.amountCents, 0);
      return `<section class="card grid2"><div><small>Gehalt ${y} (netto aufs Konto)</small><b class="pos">${eur(lohn)}</b></div><div><small>Gewinn ${y}</small><b class="${ein - aus >= 0 ? 'pos' : 'neg'}">${eur(ein - aus)}</b></div></section>`; })()}
    ${docsCard('💼 Arbeitsvertrag & Lohn', 'arbeitsvertrag', 'Arbeitsvertrag, Änderungen, Arbeitszeugnis.', work.length ? `<ul class="list">${work.map(c => `<li><a href="#/vertrag/${c.id}"><span class="grow"><b>${esc(c.name)}</b><small>${esc(c.company || '')}</small></span></a></li>`).join('')}</ul>` : '')}
    <section class="card"><div class="split"><h2>💉 Impfungen</h2>${S.docs.some(d => d.personId === 'ich' && d.kind === 'impf') ? '<button class="btn small" data-act="docsPdf" data-kinds="impf" data-name="Impfpass">📦 PDF</button>' : ''}</div>
      ${impf.length ? `<ul class="list">${impf.map(x => `<li><span class="date">${fd(x.date)}</span><span class="grow"><b>${esc(x.name)}</b><small>${esc(x.product || '')}${x.next ? ' · nächste: ' + fd(x.next) : ''}</small></span><button class="icon" data-act="impfDel" data-id="${x.id}">✕</button></li>`).join('')}</ul>` : '<p class="muted small">Noch keine Impfungen eingetragen.</p>'}
      <details><summary>➕ Impfung eintragen</summary><form class="form" data-impf>
        <label class="field"><span>Impfung gegen</span><input name="name" required placeholder="z. B. Tetanus, FSME, Grippe"></label>
        <label class="field"><span>Impfstoff</span><input name="product"></label>
        <label class="field"><span>Datum</span><input name="date" type="date" value="${t}" required></label>
        <label class="field"><span>Nächste Auffrischung (→ Kalender)</span><input name="next" type="date"></label>
        <button class="btn primary">Speichern</button></form></details>
      ${S.docs.filter(d => d.personId === 'ich' && d.kind === 'impf').map(d => docRow(d)).join('')}${uploadButtons(new URLSearchParams({ personId: 'ich', kind: 'impf' }).toString())}</section>
    <form class="card form" data-health><h2>🩸 Blut & Gesundheit</h2>
      <label class="field"><span>Blutgruppe</span><input name="blood" value="${esc(h.blood || '')}" placeholder="z. B. A Rh+"></label>
      <label class="field"><span>Allergien</span><input name="allergies" value="${esc(h.allergies || '')}"></label>
      <label class="field"><span>Medikamente</span><input name="meds" value="${esc(h.meds || '')}"></label>
      <label class="field"><span>Hausarzt</span><input name="doctor" value="${esc(h.doctor || '')}"></label>
      <label class="field"><span>Notfallkontakt</span><input name="emergency" value="${esc(h.emergency || '')}"></label>
      <button class="btn primary">Speichern</button></form>
    ${docsCard('🧪 Blutwerte & Befunde', 'blut', 'Laborbefunde, Arztbriefe, Atteste als Foto/PDF.')}
    ${docsCard('📄 Sonstige Unterlagen', 'ichdoc', 'Geburtsurkunde, Meldebescheinigung, Bankbestätigungen …')}`,
  };
}
function vKarriere() {
  const l = kList(), cv = metaGet('cv', {}), last = metaGet('cvLast', null);
  return {
    title: '🎓 Karriere & Lebenslauf', back: '#/ich', fab: '#/karriere-edit/neu', after: () => missingPopup('karriere'),
    body: `<section class="card"><h2>📄 Lebenslauf</h2><p class="small">Wird automatisch aus deinen Angaben und Nachweisen erstellt – lädst du etwas hoch, ist er sofort aktuell${last ? ` (zuletzt ${fd(last)}, liegt in Drive „Mein Leben/Karriere“)` : ''}.</p>
      <div class="row"><button class="btn primary" data-act="cvPdf">📄 Lebenslauf (PDF)</button><button class="btn" data-act="cvAll">📦 Lebenslauf + alle Nachweise</button><a class="btn" href="#/lebenslauf">✏️ Angaben</a></div>
      ${!cv.name ? '<p class="warn small">Bitte einmal unter ✏️ Angaben Name & Kontakt prüfen.</p>' : ''}</section>
    <section class="card"><h2>📥 Neues Zertifikat / Zeugnis</h2><p class="muted small">Foto oder PDF – wird als neuer Eintrag angelegt, danach Titel & Datum prüfen. Oder in Drive „Mein Leben/Importieren/Zertifikate“ legen.</p>${uploadButtons(new URLSearchParams({ personId: 'ich', kind: 'karriere', kid: 'new' }).toString())}</section>
    ${Object.entries(KTYPES).map(([t, lab]) => { const g = l.filter(k => k.type === t); return g.length ? `<section class="card"><div class="split"><h2>${lab}</h2><button class="btn small" data-act="docsPdf" data-ktype="${t}" data-name="${esc(lab.replace(/^\S+\s/, ''))}">📦 PDF</button></div><ul class="list">${g.map(k => `<li><a href="#/karriere-edit/${k.id}"><span class="date">${esc(kSpan(k))}</span><span class="grow"><b>${esc(k.title)}</b><small>${esc([k.org, k.place].filter(Boolean).join(', '))} · ${kDocs(k.id).length} 📎</small></span></a></li>`).join('')}</ul></section>` : ''; }).join('')}`,
  };
}
function vKarriereEdit(id) {
  const k = id === 'neu' ? { id: '', type: 'zertifikat', inCv: true } : metaGet('karriere', []).find(x => x.id === id);
  if (!k) return { title: 'Nicht gefunden', back: '#/karriere', body: '' };
  return {
    title: k.id ? k.title : 'Neuer Eintrag', back: '#/karriere',
    body: `<form class="card form" data-kitem="${k.id}">
      <label class="field"><span>Art</span><select name="type">${Object.entries(KTYPES).map(([t, l]) => `<option value="${t}" ${t === k.type ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="field"><span>Titel (Position, Abschluss, Kurs)</span><input name="title" required value="${esc(k.title || '')}"></label>
      <label class="field"><span>Firma / Schule / Anbieter</span><input name="org" value="${esc(k.org || '')}"></label>
      <label class="field"><span>Ort</span><input name="place" value="${esc(k.place || '')}"></label>
      <div class="grid2"><label class="field"><span>Von</span><input name="from" type="date" value="${esc(k.from || '')}"></label><label class="field"><span>Bis (leer = heute)</span><input name="to" type="date" value="${esc(k.to || '')}"></label></div>
      <label class="field"><span>Datum (für Zertifikate)</span><input name="date" type="date" value="${esc(k.date || '')}"></label>
      <label class="field"><span>Note / Niveau</span><input name="grade" value="${esc(k.grade || '')}"></label>
      <label class="field"><span>Aufgaben (eine pro Zeile, erscheinen im Lebenslauf)</span><textarea name="tasks" rows="4">${esc(k.tasks || '')}</textarea></label>
      <label class="small"><input type="checkbox" name="inCv" ${k.inCv !== false ? 'checked' : ''}> im Lebenslauf zeigen</label>
      <button class="btn primary">Speichern</button></form>
    ${k.id ? `<section class="card"><h2>Nachweise (${kDocs(k.id).length})</h2><ul class="list">${kDocs(k.id).map(d => docRow(d)).join('')}</ul>${uploadButtons(new URLSearchParams({ personId: 'ich', kind: 'karriere', kid: k.id }).toString())}</section>
    <div class="row pad"><button class="btn danger" data-act="kDel" data-id="${k.id}">Eintrag löschen</button></div>` : ''}`,
  };
}
function vLebenslauf() {
  const c = metaGet('cv', {});
  const f = (n, l, ph = '') => `<label class="field"><span>${l}</span><input name="${n}" value="${esc(c[n] || '')}" placeholder="${ph}"></label>`;
  return {
    title: '✏️ Lebenslauf-Angaben', back: '#/karriere',
    body: `<form class="card form" data-cv>${f('name', 'Name')}${f('title', 'Berufsbezeichnung', 'z. B. IT-Administrator')}${f('address', 'Adresse')}${f('phone', 'Telefon')}${f('email', 'E-Mail')}${f('birth', 'Geburtsdatum und -ort', 'optional')}${f('nation', 'Staatsangehörigkeit', 'optional')}
      <label class="field"><span>Kurzprofil</span><textarea name="profile" rows="4">${esc(c.profile || '')}</textarea></label>
      <label class="field"><span>IT-Kenntnisse (eine pro Zeile)</span><textarea name="skills" rows="6">${esc(c.skills || '')}</textarea></label>
      <label class="field"><span>Sprachen (eine pro Zeile)</span><textarea name="langs" rows="4">${esc(c.langs || '')}</textarea></label>
      ${f('hobbies', 'Interessen', 'optional')}
      <button class="btn primary">Speichern</button></form>`,
  };
}
// PDF: pdf-lib aus jsDelivr
let _pdflib = null;
const pdfLib = async () => _pdflib || (_pdflib = await import('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm'));
const winAnsi = s => String(s || '').replace(/[‐-‒]/g, '-').replace(/[^\x20-\x7E\xA0-\xFF–—‘’‚“”„•…€]/g, '');
async function cvPdfBytes() {
  const { PDFDocument, StandardFonts, rgb } = await pdfLib();
  const c = metaGet('cv', {}), doc = await PDFDocument.create(), F = await doc.embedFont(StandardFonts.Helvetica), B = await doc.embedFont(StandardFonts.HelveticaBold);
  doc.setTitle(`Lebenslauf ${c.name || ''}`); const W = 595.28, H = 841.89, M = 50, col = 150, acc = rgb(0.12, 0.35, 0.6), grey = rgb(0.35, 0.35, 0.35);
  let p = doc.addPage([W, H]), y = H - M;
  const need = h => { if (y - h < M) { p = doc.addPage([W, H]); y = H - M; } };
  const wrap = (t, f, s, w) => { const out = []; for (const para of winAnsi(t).split('\n')) { let line = ''; for (const word of para.split(' ')) { const tr = line ? line + ' ' + word : word; if (f.widthOfTextAtSize(tr, s) > w && line) { out.push(line); line = word; } else line = tr; } out.push(line); } return out; };
  const text = (t, x, f, s, w, color = rgb(0, 0, 0)) => { for (const l of wrap(t, f, s, w)) { need(s + 3); p.drawText(l, { x, y: y - s, size: s, font: f, color }); y -= s + 3; } };
  text(c.name || nm('ich', ''), M, B, 22, W - 2 * M, acc); if (c.title) text(c.title, M, F, 12, W - 2 * M, grey); y -= 2;
  text([c.address, c.phone, c.email].filter(Boolean).join('  |  '), M, F, 9.5, W - 2 * M, grey);
  if (c.birth || c.nation) text([c.birth && 'Geboren: ' + c.birth, c.nation && 'Staatsangehörigkeit: ' + c.nation].filter(Boolean).join('  |  '), M, F, 9.5, W - 2 * M, grey);
  y -= 6; p.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 1, color: acc }); y -= 8;
  const head = t => { y -= 8; need(40); text(t.toUpperCase(), M, B, 11.5, W - 2 * M, acc); y -= 3; };
  if (c.profile) { head('Kurzprofil'); text(c.profile, M, F, 10, W - 2 * M); }
  const ks = kList().filter(k => k.inCv !== false);
  const entry = k => { need(36); const y0 = y; text(kSpan(k), M, F, 9.5, col - 10, grey); const yd = y; y = y0;
    text(k.title, M + col, B, 10.5, W - 2 * M - col); const sub = [k.org, k.place].filter(Boolean).join(', ') + (k.grade ? ` – ${k.grade}` : ''); if (sub) text(sub, M + col, F, 9.5, W - 2 * M - col, grey);
    for (const t of String(k.tasks || '').split('\n').map(s => s.trim()).filter(Boolean)) text('• ' + t.replace(/^[-•]\s*/, ''), M + col + 6, F, 9.5, W - 2 * M - col - 6);
    y = Math.min(y, yd) - 5; };
  for (const [t, lab] of [['arbeit', 'Berufserfahrung'], ['praktikum', 'Praktika'], ['studium', 'Studium'], ['schule', 'Schulbildung'], ['zertifikat', 'Zertifikate & Weiterbildungen'], ['sprache', 'Sprachkurse']]) {
    const g = ks.filter(k => k.type === t); if (!g.length) continue; head(lab); g.forEach(entry);
  }
  const lines = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);
  if (lines(c.skills).length) { head('IT-Kenntnisse'); for (const s of lines(c.skills)) text('• ' + s, M, F, 10, W - 2 * M); }
  if (lines(c.langs).length) { head('Sprachen'); for (const s of lines(c.langs)) text('• ' + s, M, F, 10, W - 2 * M); }
  if (c.hobbies) { head('Interessen'); text(c.hobbies, M, F, 10, W - 2 * M); }
  y -= 20; text(`${(c.address || '').split(',').pop().replace(/\d+/g, '').trim() || ''}${c.address ? ', ' : ''}${fd(today())}`, M, F, 10, 300);
  const pages = doc.getPages(); pages.forEach((pg, i) => pg.drawText(winAnsi(`Lebenslauf ${c.name || ''} – Seite ${i + 1}/${pages.length}`), { x: M, y: 25, size: 8, font: F, color: grey }));
  return doc;
}
async function docsIntoPdf(doc, docs) {
  const { PDFDocument } = await pdfLib();
  for (const d of docs) {
    try {
      const bytes = await Store.docBytes(d);
      if (/pdf/i.test(d.mime || '') || /\.pdf$/i.test(d.title)) { const src = await PDFDocument.load(bytes, { ignoreEncryption: true }); (await doc.copyPages(src, src.getPageIndices())).forEach(pg => doc.addPage(pg)); continue; }
      if (!/^image/.test(d.mime || '')) continue;
      const bmp = await createImageBitmap(new Blob([bytes], { type: d.mime })), sc = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
      const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * sc); cv.height = Math.round(bmp.height * sc); cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
      const jpg = new Uint8Array(await (await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.82))).arrayBuffer()), img = await doc.embedJpg(jpg);
      const land = img.width > img.height, W = land ? 841.89 : 595.28, H = land ? 595.28 : 841.89, s = Math.min((W - 40) / img.width, (H - 40) / img.height);
      doc.addPage([W, H]).drawImage(img, { x: (W - img.width * s) / 2, y: (H - img.height * s) / 2, width: img.width * s, height: img.height * s });
    } catch (e) { console.warn('PDF', d.title, e); }
  }
  return doc;
}
const kOrder = ['arbeit', 'studium', 'schule', 'sprache', 'zertifikat', 'praktikum'];
const kDocsSorted = types => kList().filter(k => types.includes(k.type)).sort((a, b) => kOrder.indexOf(a.type) - kOrder.indexOf(b.type)).flatMap(k => kDocs(k.id));
async function saveKarrierePdf(name, bytes) {
  if (!Store.B?.connected?.() || Store.demo) return;
  const fo = await ensurePath(['Karriere']), ex = (await (await Store.B.req(`${Store.B.API}/files?q=${encodeURIComponent(`'${fo}' in parents and trashed=false and name='${name}'`)}&fields=files(id)`)).json()).files || [];
  if (ex[0]) await Store.B.update(ex[0].id, bytes); else await Store.B.create(name, fo, bytes, 'application/pdf');
}
let cvTimer = null;
function cvAutoUpdate() {
  clearTimeout(cvTimer);
  cvTimer = setTimeout(async () => { try { const b = await (await cvPdfBytes()).save(); await saveKarrierePdf('Lebenslauf.pdf', b); Store.save('meta', { id: 'cvLast', value: today() }); S = Store.state; } catch (e) { console.warn('Lebenslauf', e); } }, 4000);
}

/* ---------- Ansichten ---------- */
function vMore() {
  return { title: 'Mehr', body: `<nav class="tiles">
    ${tile('#/ich', '👤', esc(nm('ich', 'Ich')), 'Ausweis, Impfung, Arbeit')}
    ${tile('#/karriere', '🎓', 'Karriere', 'Zertifikate & Lebenslauf')}
    ${tile('#/person/yanis', '👦', esc(nm('kind', 'Kind')), 'Kita, Arzt, Dokumente')}
    ${tile('#/auto', '🚗', 'Auto', (() => { const n = metaGet('auto', {}).tuev; return n ? 'TÜV ' + fd(n) : 'TÜV, Reifen, Tanken'; })())}
    ${tile('#/ausweise', '🪪', 'Ausweise', (() => { const l = metaGet('idDocs', []).filter(d => d.until).sort((a, b) => a.until.localeCompare(b.until)); return l.length ? 'nächster: ' + fd(l[0].until) : 'Ablaufdaten'; })())}
    ${tile('#/mailordner', '📁', 'E-Mail-Ordner', `${metaGet('mailFolders', []).length} Ordner in Drive`)}
    ${tile('#/fristen', '📅', 'Alle Termine', `${S.deadlines.filter(d => !d.done).length} offen`)}
    ${tile('#/einstellungen', '⚙️', 'Einstellungen', 'Sync, Backup, Sperre')}
  </nav>` };
}
function monthStats(ym) {
  const mo = real(S.money.filter(m => (m.date || '').startsWith(ym)));
  const inc = mo.filter(m => m.amountCents > 0).reduce((s, m) => s + m.amountCents, 0), out = mo.filter(m => m.amountCents < 0).reduce((s, m) => s - m.amountCents, 0);
  const cats = {}; for (const m of mo) if (m.amountCents < 0) cats[m.category] = (cats[m.category] || 0) - m.amountCents;
  const top = Object.entries(cats).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const fix = activeContracts().reduce((s, c) => s + monthly(c), 0);
  return `<section class="card"><div class="split"><h2>📊 ${esc(monthName(ym))}</h2><a class="small muted" href="#/geld?p=m&m=${ym}">Geld ›</a></div>
    <div class="grid3"><div><small>Einnahmen</small><b class="pos">${eur(inc)}</b></div><div><small>Ausgaben</small><b class="neg">${eur(out)}</b></div><div><small>Übrig</small><b class="${inc - out < 0 ? 'neg' : 'pos'}">${inc - out >= 0 ? '+' : ''}${eur(inc - out)}</b></div></div>
    ${top.map(([c, v]) => `<a class="bar out" href="#/geld?p=m&m=${ym}&f=aus&k=${encodeURIComponent(c)}"><div class="split"><span>${esc(c)}</span><span>${eur(v)}</span></div><i style="width:${Math.max(2, Math.round(v / top[0][1] * 100))}%"></i></a>`).join('')}
    <small class="muted">Feste Kosten laut Verträgen: ${eur(fix)} / Monat</small></section>`;
}
function vHome() {
  const t = today(), due = [];
  for (const d of S.deadlines) if (!d.done && d.due && d.due <= addDays(t, 30)) due.push([d.due, d.title, `#/frist-edit/${d.id}`, 'deadlines', d.id]);
  for (const c of S.contracts) { const n = nextNotice(c); if (n && n <= addDays(t, 60) && !(c.noticeDone || '').startsWith(n)) due.push([n, `Kündigungsfrist: ${c.name}`, `#/vertrag/${c.id}`, 'contracts', c.id]); }
  for (const c of S.claims) if (c.status !== 'erledigt' && c.followUp && c.followUp <= addDays(t, 14)) due.push([c.followUp, `Schaden nachfragen: ${c.title}`, `#/schaden-edit/${c.id}`, 'claims', c.id]);
  due.sort((a, b) => a[0].localeCompare(b[0]));
  const open = S.claims.filter(c => c.status !== 'erledigt'), act = activeContracts();
  const hour = new Date().getHours();
  return {
    title: (hour < 11 ? 'Guten Morgen' : hour < 18 ? 'Hallo' : 'Guten Abend') + (nm('ich', '') ? ', ' + nm('ich', '') : ''), actions: `<a class="icon" href="#/einstellungen" aria-label="Einstellungen">⚙️</a>`,
    body: `<nav class="tiles">
      ${tile('#/vertraege', '🛡️', 'Verträge', `${act.length} · ${eur(act.reduce((s, c) => s + monthly(c), 0))}/Mon.`)}
      ${tile('#/vertraege', '🚨', 'Schäden', open.length ? `${open.length} offen` : 'keine offenen')}
      ${tile('#/frist-edit/neu', '📅', 'Termin', 'in Kalender')}
    </nav>
    ${monthStats(t.slice(0, 7))}
    <section class="card"><div class="split"><h2>Bald fällig</h2><a class="small muted" href="#/fristen">alle Termine ›</a></div>
      ${due.length ? `<ul class="list due">${due.map(([d, txt, h, col, id]) => `<li><button class="check" data-act="dueDone" data-col="${col}" data-id="${id}" data-date="${d}" aria-label="Erledigt" title="Erledigt">☐</button><a href="${h}"><span class="date ${d < t ? 'late' : ''}">${fd(d)}</span><span><b>${esc(txt)}</b><small>${relDay(d)}</small></span></a></li>`).join('')}</ul>` : '<p class="muted">Nichts in den nächsten 30 Tagen. 👍</p>'}
    </section>
    <section class="card"><h2>Offene Schäden</h2>
      ${open.length ? `<ul class="list">${open.map(claimRow).join('')}</ul>` : '<p class="muted">Keine offenen Schäden.</p>'}
    </section>`,
  };
}
const tile = (href, icon, label, sub) => `<a class="tile" href="${href}"><span>${icon}</span><b>${esc(label)}</b><small>${esc(sub)}</small></a>`;
function claimRow(c) {
  const k = c.contractId && byId('contracts', c.contractId);
  const nDocs = S.docs.filter(d => d.claimId === c.id).length;
  return `<li><a href="#/schaden-edit/${c.id}"><span class="badge s-${c.status}">${esc(CLAIM_STATUS[c.status] || c.status)}</span>
    <span><b>${esc(c.title)}</b><small>${c.claimNumber ? 'Nr. ' + esc(c.claimNumber) + ' · ' : ''}${k ? esc(k.company || k.name) + ' · ' : ''}${fd(c.date)}${nDocs ? ` · ${nDocs} Dok.` : ''}</small></span></a></li>`;
}
function monthName(ym) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
}

// laufend = nicht gekündigt/beendet (Feld „Endet am“ in der Vergangenheit oder „(gekündigt)“/„(beendet)“ im Namen)
const ended = c => (c.endDate && c.endDate < today()) || /\((gekündigt|beendet)\)/i.test(c.name || '');
const activeContracts = () => S.contracts.filter(c => !ended(c));
function vContracts() {
  const groups = {}, act = activeContracts(), old = S.contracts.filter(ended);
  const P = persons(); for (const c of act) (groups[P[c.person] ? c.person : 'familie'] ||= []).push(c);
  const open = S.claims.filter(c => c.status !== 'erledigt');
  const done = S.claims.filter(c => c.status === 'erledigt');
  return {
    title: 'Verträge & Schäden', fab: '#/vertrag-edit/neu',
    body: `
    <section class="card"><div class="split"><span>Feste Kosten (${act.length} laufende Verträge)</span><b>${eur(act.reduce((s, c) => s + monthly(c), 0))} / Monat</b></div></section>
    ${Object.keys(P).filter(k => groups[k]).map(k => `<section class="card"><div class="split"><h2>${P[k]}</h2><small>${eur(groups[k].reduce((s, c) => s + monthly(c), 0))} / Monat</small></div><ul class="list">${groups[k].sort((a, b) => typeLabel(a).localeCompare(typeLabel(b))).map(c => `
      <li><a href="#/vertrag/${c.id}"><span><b>${esc(c.name)}</b><small>${esc(typeLabel(c))}${c.company ? ' · ' + esc(c.company) : ''}${c.policyNumber ? ' · ' + esc(c.policyNumber) : ''}</small></span><span class="amt">${c.premiumCents ? eur(c.premiumCents) + '<small>' + INTERVALS[c.interval]?.[0] + '</small>' : ''}</span></a></li>`).join('')}</ul></section>`).join('')}
    ${old.length ? `<details class="card"><summary>Gekündigt / beendet (${old.length})</summary><ul class="list">${old.map(c => `<li><a href="#/vertrag/${c.id}"><span><b>${esc(c.name)}</b><small>${esc(typeLabel(c))}${c.endDate ? ' · endete ' + fd(c.endDate) : ''}</small></span></a></li>`).join('')}</ul></details>` : ''}
    ${S.contracts.length ? '' : '<section class="card"><p class="muted">Noch keine Verträge. Tippe auf ＋, um deine erste Versicherung einzutragen.</p></section>'}
    <section class="card"><div class="split"><h2>Schäden</h2><a class="btn small" href="#/schaden-edit/neu">＋ Schaden</a></div>
      ${open.length ? `<ul class="list">${open.map(claimRow).join('')}</ul>` : '<p class="muted">Keine offenen Schäden.</p>'}
      ${done.length ? `<details><summary>Erledigt (${done.length})</summary><ul class="list">${done.map(claimRow).join('')}</ul></details>` : ''}
    </section>`,
  };
}
function vContract(id) {
  const c = byId('contracts', id);
  if (!c) return notFound();
  const n = nextNotice(c);
  const claims = S.claims.filter(x => x.contractId === id);
  const row = (l, v) => v ? `<div class="split"><span class="muted">${l}</span><span>${v}</span></div>` : '';
  return {
    title: c.name, back: '#/vertraege', actions: `<a class="icon" href="#/vertrag-edit/${id}" aria-label="Bearbeiten">✏️</a>`,
    body: `<section class="card info">
      ${row('Art', esc(typeLabel(c)))}${row('Für', esc(persons()[c.person] || ''))}${row('Anbieter', esc(c.company))}${row('Nummer', esc(c.policyNumber))}
      ${row('Beitrag', c.premiumCents ? `${eur(c.premiumCents)} ${INTERVALS[c.interval]?.[0] || ''}` : '')}
      ${row('Pro Monat', c.premiumCents ? eur(monthly(c)) : '')}
      ${row('Ablauf / Verlängerung', c.renewalDate ? fd(c.renewalDate) : '')}
      ${row('Kündigen bis', n ? `<b>${fd(n)}</b> (${relDay(n)})` : '')}
      ${row('Telefon', c.phone ? `<a href="tel:${esc(c.phone.replace(/[^\d+]/g, ''))}">${esc(c.phone)}</a>` : '')}
      ${row('E-Mail', c.email ? `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : '')}
      ${c.notes ? `<p class="notes">${esc(c.notes)}</p>` : ''}
    </section>
    <section class="card"><div class="split"><h2>Schäden</h2><a class="btn small" href="#/schaden-edit/neu?vertrag=${id}">＋ Schaden</a></div>
      ${claims.length ? `<ul class="list">${claims.map(claimRow).join('')}</ul>` : '<p class="muted">Keine Schäden.</p>'}</section>
    ${docsSection({ contractId: id }, S.docs.filter(d => d.contractId === id))}`,
  };
}
function vContractEdit(id, q) {
  const c = id === 'neu' ? { type: q?.get('type') || 'haftpflicht', person: 'familie', interval: q?.get('iv') || 'monatlich', name: q?.get('name') || '', company: q?.get('name') || '', premiumCents: Number(q?.get('c')) || 0 } : byId('contracts', id);
  if (!c) return notFound();
  return { title: c.id ? 'Vertrag bearbeiten' : 'Neuer Vertrag', back: c.id ? `#/vertrag/${c.id}` : '#/vertraege', body: form('contracts', c, c.id ? `#/vertrag/${c.id}` : '#/vertraege') };
}
/* ---------- E-Mail-Ordner: E-Mails (mit Anhängen) automatisch in Drive-Ordner ablegen ---------- */
const driveLink = id => `https://drive.google.com/drive/folders/${id}`;
async function ensurePath(parts) { let p = Store.ids.root; for (const n of parts) p = await Store.B.folder(n, p); return p; }
const b64u = d => Uint8Array.from(atob(d.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const safeFile = s => (s || '').replace(/[\\/:*?"<>|\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90);
let mailBusy = null;
function mailFoldersSync(quiet) { if (!mailBusy) mailBusy = mailFoldersSyncRun(quiet).finally(() => { mailBusy = null; }); return mailBusy; }   // nie zweimal gleichzeitig (sonst doppelte Dateien)
async function mailFoldersSyncRun(quiet) {
  const rules = metaGet('mailFolders', []); if (!rules.length || !Store.B.connected()) return 0;
  const saved = { ...metaGet('mailSaved', {}) }; let n = 0;
  for (const r of rules) {
    r.folderId = await ensurePath(r.path);
    // vorhandene Dateinamen im Ordner: nichts doppelt ablegen, auch wenn 'mailSaved' verloren ging
    const have = new Set(); { let pt = ''; do { const j = await (await Store.B.req(`${Store.B.API}/files?q=${encodeURIComponent(`'${r.folderId}' in parents and trashed=false`)}&fields=nextPageToken,files(name)&pageSize=1000${pt ? '&pageToken=' + pt : ''}`)).json(); (j.files || []).forEach(f => have.add(f.name)); pt = j.nextPageToken; } while (pt); }
    let token = '', ids = [];
    do { const res = await Store.B.gm(`messages?maxResults=100&q=${encodeURIComponent(r.q + (r.after ? ' after:' + addDays(r.after, -1).replace(/-/g, '/') : ''))}${token ? '&pageToken=' + token : ''}`); ids.push(...(res.messages || []).map(m => m.id)); token = res.nextPageToken; } while (token && ids.length < 1000);
    for (const id of ids.reverse()) {
      const key = r.id + ':' + id; if (saved[key]) continue;
      const msg = await Store.B.gm(`messages/${id}?format=full`);
      const h = k => (msg.payload.headers.find(x => x.name.toLowerCase() === k) || {}).value || '';
      const date = new Date(Number(msg.internalDate)), ds = date.toISOString().slice(0, 10);
      const walk = p => [p, ...(p.parts || []).flatMap(walk)], parts = walk(msg.payload);
      const dec = d => new TextDecoder().decode(b64u(d));
      const html = parts.find(p => p.mimeType === 'text/html' && p.body?.data), txt = parts.find(p => p.mimeType === 'text/plain' && p.body?.data);
      const atts = parts.filter(p => p.filename && p.body?.attachmentId);
      const body = html ? dec(html.body.data) : `<pre style="white-space:pre-wrap;font-family:inherit">${esc(txt ? dec(txt.body.data) : msg.snippet || '')}</pre>`;
      const doc = `<!doctype html><meta charset="utf-8"><title>${esc(h('subject'))}</title><div style="font-family:sans-serif;font-size:14px;border-bottom:1px solid #ccc;padding:8px 0;margin-bottom:12px"><b>Von:</b> ${esc(h('from'))}<br><b>An:</b> ${esc(h('to'))}${h('cc') ? '<br><b>Cc:</b> ' + esc(h('cc')) : ''}<br><b>Datum:</b> ${esc(date.toLocaleString('de-DE'))}<br><b>Betreff:</b> ${esc(h('subject'))}${atts.length ? '<br><b>Anhänge:</b> ' + atts.map(a => esc(a.filename)).join(', ') : ''}</div>${body}`;
      if (!quiet) toast(`📧 ${r.name}: ${ds} ${h('subject').slice(0, 40)}`);
      const fn = `${ds} ${safeFile(h('subject')) || 'E-Mail'}.html`;
      if (!have.has(fn)) { await Store.B.create(fn, r.folderId, new TextEncoder().encode(doc), 'text/html'); have.add(fn); }
      for (const a of atts) {
        if ((a.body.size || 0) > 20e6) continue;   // sehr große Anhänge (Videos) bleiben in Gmail
        const an = `${ds} ${safeFile(a.filename)}`; if (have.has(an)) continue; have.add(an);
        const ad = await Store.B.gm(`messages/${id}/attachments/${a.body.attachmentId}`);
        await Store.B.create(an, r.folderId, b64u(ad.data), a.mimeType || 'application/octet-stream');
      }
      saved[key] = 1; n++;
      Store.save('meta', { id: 'mailSaved', value: { ...metaGet('mailSaved', {}), ...saved } });
    }
  }
  Store.save('meta', { id: 'mailSaved', value: saved }); Store.save('meta', { id: 'mailFolders', value: rules }); S = Store.state;
  return n;
}
// Videos aus Google Drive als Verknüpfung in den Schaden-Ordner legen
async function claimVideosSync(c) {
  if (!c.videoFolder || !Store.B.xConnected() || !Store.B.connected()) return { n: 0 };
  const fid = await ensurePath(c.videoFolder), done = { ...metaGet('videosLinked', {}) };
  if (c.videoFolderId !== fid) { c = Store.save('claims', { ...c, videoFolderId: fid, folderId: await ensurePath(c.videoFolder.slice(0, -1)) }); }
  // nur Videos ab dem Schadensdatum (bis 'videosUntil', sonst höchstens 4 Monate – sonst landen spätere Familienvideos im Schaden), nicht die schon aus E-Mails abgelegten Kopien
  const own = new Set(metaGet('mailFolders', []).map(r => r.folderId).filter(Boolean).concat(fid));
  const q = `mimeType contains 'video/' and trashed=false and createdTime > '${c.videosFrom || c.date || '2026-01-01'}T00:00:00'`;
  const vids = ((await Store.B.ro('files?q=' + encodeURIComponent(q) + '&fields=files(id,name,createdTime,parents,size,mimeType)&pageSize=200')).files || []).filter(v => !(v.parents || []).some(p => own.has(p)) && v.createdTime < (c.videosUntil || addDays(c.videosFrom || c.date || today(), 120)));
  let n = 0;
  for (const v of vids) {
    if (done[v.id]) continue;
    if ((v.size || 0) > 300e6) continue;   // Kopie anlegen (Verknüpfung erlaubt Google hier nicht)
    try { const bytes = await Store.B.ro(`files/${v.id}?alt=media`, true); await Store.B.create(v.name, fid, bytes, v.mimeType || 'video/mp4'); done[v.id] = 1; n++; } catch { /* später nochmal */ }
  }
  Store.save('meta', { id: 'videosLinked', value: done }); S = Store.state;
  return { n, total: vids.length, vids };
}
function claimDriveCard(c) {
  const rules = metaGet('mailFolders', []).filter(r => r.claimId === c.id);
  return `<section class="card"><h2>📁 Google Drive</h2>
    ${c.folderId ? `<a class="btn small" target="_blank" rel="noopener" href="${driveLink(c.folderId)}">📂 Schaden-Ordner öffnen</a>` : ''}
    <ul class="list">${rules.map(r => `<li><span class="grow"><b>${esc(r.name)}</b><small>${Object.keys(metaGet('mailSaved', {})).filter(k => k.startsWith(r.id + ':')).length} E-Mails gespeichert</small></span>${r.folderId ? `<a class="btn small" target="_blank" rel="noopener" href="${driveLink(r.folderId)}">öffnen</a>` : ''}</li>`).join('')}
    ${c.videoFolderId ? `<li><span class="grow"><b>🎬 Videos</b><small>${Object.keys(metaGet('videosLinked', {})).length} verknüpft</small></span><a class="btn small" target="_blank" rel="noopener" href="${driveLink(c.videoFolderId)}">öffnen</a></li>` : ''}</ul>
    <form class="row" data-mailrule="${c.id}"><input name="who" placeholder="E-Mails sammeln von (Name oder E-Mail)" style="flex:1"><button class="btn small primary">＋</button></form>
    <div class="row"><button class="btn small" data-act="mailSync">🔄 Jetzt abgleichen</button></div>
    <p class="muted small">Neue E-Mails kommen automatisch dazu (beim Öffnen der App).</p></section>`;
}
function vMailFolders() {
  const rules = metaGet('mailFolders', []), saved = Object.keys(metaGet('mailSaved', {}));
  return { title: 'E-Mail-Ordner', back: '#/mehr', body: `<p class="muted pad small">E-Mails (mit Anhängen) werden automatisch als Datei in deinen Google-Drive-Ordner „Mein Leben“ gelegt – auch neue, sobald sie ankommen.</p>
    <section class="card"><ul class="list">${rules.map(r => `<li><span class="grow"><b>${esc(r.name)}</b><small>Mein Leben/${esc(r.path.join('/'))} · ${saved.filter(k => k.startsWith(r.id + ':')).length} gespeichert</small></span>${r.folderId ? `<a class="btn small" target="_blank" rel="noopener" href="${driveLink(r.folderId)}">öffnen</a>` : ''}<button class="icon" data-act="mailRuleDel" data-id="${r.id}">🗑️</button></li>`).join('') || '<li class="muted">Noch keine.</li>'}</ul></section>
    <form class="card form" data-mailrule2><label class="field"><span>Name (z. B. N-ERGIE Strom)</span><input name="name" required></label><label class="field"><span>Suche in Gmail (Absender, E-Mail oder Wort)</span><input name="q" required placeholder="z. B. n-ergie"></label><button class="btn primary">＋ Ordner anlegen</button></form>
    <div class="row pad"><button class="btn" data-act="mailSync">🔄 Jetzt abgleichen</button></div>` };
}
function vClaimEdit(id, q) {
  const c = id === 'neu' ? { status: 'offen', date: today(), contractId: q.get('vertrag') || '' } : byId('claims', id);
  if (!c) return notFound();
  const back = c.contractId ? `#/vertrag/${c.contractId}` : '#/vertraege';
  return {
    title: c.id ? 'Schaden' : 'Neuer Schaden', back,
    body: (c.id ? claimDriveCard(c) : '') + form('claims', c, back) + (c.id ? docsSection({ claimId: c.id }, S.docs.filter(d => d.claimId === c.id)) : '<p class="muted pad">Fotos und Schreiben kannst du nach dem Speichern hinzufügen.</p>'),
  };
}

function vDeadlines() {
  const t = today();
  const open = S.deadlines.filter(d => !d.done).sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
  const done = S.deadlines.filter(d => d.done).sort((a, b) => (b.due || '').localeCompare(a.due || ''));
  const row = d => `<li class="check-row"><input type="checkbox" data-act="toggleDeadline" data-id="${d.id}" ${d.done ? 'checked' : ''} aria-label="erledigt">
    <a href="#/frist-edit/${d.id}"><span><b>${esc(d.title)}</b><small class="${!d.done && d.due < t ? 'late' : ''}">${fd(d.due)}${d.done ? '' : ' · ' + relDay(d.due)}</small></span></a></li>`;
  const notices = S.contracts.map(c => [nextNotice(c), c]).filter(x => x[0]).sort((a, b) => a[0].localeCompare(b[0]));
  return {
    title: 'Fristen', fab: '#/frist-edit/neu',
    body: `<section class="card"><h2>Offen</h2>${open.length ? `<ul class="list">${open.map(row).join('')}</ul>` : '<p class="muted">Keine offenen Fristen.</p>'}</section>
    ${notices.length ? `<section class="card"><h2>Kündigungsfristen</h2><ul class="list">${notices.map(([n, c]) => `<li><a href="#/vertrag/${c.id}"><span class="date">${fd(n)}</span><span><b>${esc(c.name)}</b><small>${relDay(n)}</small></span></a></li>`).join('')}</ul></section>` : ''}
    ${done.length ? `<section class="card"><details><summary>Erledigt (${done.length})</summary><ul class="list">${done.map(row).join('')}</ul></details></section>` : ''}
    <p class="muted pad">Tipp: Unter ⚙️ Einstellungen kannst du alle Fristen als Kalenderdatei exportieren – dann erinnert dich dein Handy.</p>`,
  };
}
function vDeadlineEdit(id) {
  const d = id === 'neu' ? { due: addDays(today(), 7), remindDays: 7 } : byId('deadlines', id);
  if (!d) return notFound();
  return { title: d.id ? 'Termin / Frist' : 'Neuer Termin', back: '#/home', body: `<p class="muted pad small">📅 Wird automatisch in deinen Google Kalender „Mein Leben“ eingetragen – mit Erinnerung.</p>` + form('deadlines', d, '#/home') };
}

function accounts() {
  const set = new Set(S.money.map(m => m.acct).filter(Boolean));
  set.add('Bargeld');
  return [...set].sort((a, b) => a === 'Bargeld' ? 1 : b === 'Bargeld' ? -1 : a.localeCompare(b));
}
const acctOf = m => m.acct || 'Bargeld';
const isXfer = m => !!m.xfer || /^Umbuchung/.test(m.category || '');
const real = rows => rows.filter(x => !isXfer(x));
const geldNav = on => `<div class="chips subnav">${[['geld', '💶 Geld'], ['schulden', '🤝 Schulden'], ['verkauf', '🏷️ Verkauf'], ['sparen', '🐷 Sparen']].map(([k, l]) => `<a class="chip ${k === on ? 'on' : ''}" href="#/${k}">${l}</a>`).join('')}</div>`;
function geldHero(y = new Date().getFullYear()) {
  const ym = y === new Date().getFullYear() ? today().slice(0, 7) : `${y}-12`;
  const yr = real(S.money.filter(m => (m.date || '').startsWith(String(y)))), mo = real(S.money.filter(m => (m.date || '').startsWith(ym)));
  const yIn = yr.filter(m => m.amountCents > 0).reduce((s, m) => s + m.amountCents, 0), yOut = yr.filter(m => m.amountCents < 0).reduce((s, m) => s - m.amountCents, 0);
  const mN = mo.reduce((s, m) => s + m.amountCents, 0);
  return `<a class="hero" href="#/geld?p=j&m=${y}-01" style="display:block;text-decoration:none"><small>Gewinn ${y}</small><div class="big">${yIn - yOut >= 0 ? '+' : ''}${eur(yIn - yOut)}</div>
      <div class="row3"><div><small>Einnahmen</small><b>${eur(yIn)}</b></div><div><small>Ausgaben</small><b>${eur(yOut)}</b></div><div><small>${esc(monthName(ym).split(' ')[0])}</small><b>${mN >= 0 ? '+' : ''}${eur(mN)}</b></div></div></a>
`;
}
function vMoney(_, q) {
  const per = q.get('p') || 'j';                        // m = Monat, j = Jahr
  const ym = q.get('m') || (q.get('p') === 'm' ? today().slice(0, 7) : today().slice(0, 4) + '-01');
  const [y, m] = ym.split('-').map(Number);
  const f = q.get('f') || 'alle', acc = q.get('a') || '', k = q.get('k');
  const link = (o = {}) => '#/geld?' + new URLSearchParams({ p: per, m: ym, f, ...(acc ? { a: acc } : {}), ...(k ? { k } : {}), ...(q.get('sel') ? { sel: q.get('sel') } : {}), ...o }).toString().replace(/&?(a|k|sel)=(?=&|$)/g, '');
  const shift = n => { const d = per === 'j' ? new Date(y + n, m - 1, 1) : new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
  const prefix = per === 'j' ? String(y) : ym;
  const period = S.money.filter(x => (x.date || '').startsWith(prefix));
  const inAcc = acc ? period.filter(x => acctOf(x) === acc) : period;
  const sum = (rows, sign) => real(rows).filter(x => sign > 0 ? x.amountCents > 0 : x.amountCents < 0).reduce((s, x) => s + Math.abs(x.amountCents), 0);
  const inc = sum(inAcc, 1), out = sum(inAcc, -1);
  const nX = inAcc.filter(isXfer).length;
  const sel = q.get('sel') === '1', qs = (q.get('q') || '').toLowerCase();
  const list = inAcc.filter(x => f === 'alle' || (f === 'um' ? isXfer(x) : !isXfer(x) && (f === 'ein' ? x.amountCents > 0 : x.amountCents < 0))).sort((a, b) => b.date.localeCompare(a.date) || (b.u || 0) - (a.u || 0));
  const shown = (k ? list.filter(x => x.category === k) : list).filter(x => !qs || `${x.name} ${x.purpose} ${x.note} ${x.category}`.toLowerCase().includes(qs));
  const breakdown = (rows, title, cls) => {
    const cats = {};
    for (const x of real(rows)) cats[x.category] = (cats[x.category] || 0) + Math.abs(x.amountCents);
    const top = Object.entries(cats).sort((a, b) => b[1] - a[1]);
    if (!top.length) return '';
    const max = top[0][1], tot = top.reduce((s, x) => s + x[1], 0);
    const prevYm = (() => { const d = new Date(y, m - 2, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; })();
    const prev = {}; if (per === 'm') for (const x of real(S.money.filter(z => (z.date || '').startsWith(prevYm) && (!acc || acctOf(z) === acc)))) if ((x.amountCents > 0) === (cls === 'in')) prev[x.category] = (prev[x.category] || 0) + Math.abs(x.amountCents);
    const cmp = (c, v) => { if (per !== 'm') return ''; const p = prev[c] || 0; if (!p) return '<small class="inl cmp new">neu</small>'; const d = Math.round((v - p) / p * 100); if (Math.abs(d) < 5) return '<small class="inl cmp">≈</small>'; const bad = cls === 'in' ? d < 0 : d > 0; return `<small class="inl cmp ${bad ? 'up' : 'down'}">${d > 0 ? '↑' : '↓'} ${Math.abs(d)} %</small>`; };
    return `<section class="card"><h2>${title}${per === 'm' ? ' <small class="inl">vs. Vormonat</small>' : ''}</h2>${top.map(([c, v]) => `<a class="bar ${cls}" href="${link({ f: cls === 'in' ? 'ein' : 'aus', k: c })}"><div class="split"><span>${esc(c)} ${cmp(c, v)}</span><span>${eur(v)} <small class="inl">${Math.round(v / tot * 100)} %</small></span></div><i style="width:${Math.max(2, Math.round(v / max * 100))}%"></i></a>`).join('')}</section>`;
  };
  // Statistik pro Konto
  const accs = accounts().filter(a => period.some(x => acctOf(x) === a));
  const accCard = accs.length > 1 || (accs.length === 1 && accs[0] !== 'Bargeld') ? `<section class="card"><h2>Konten</h2>
    <a class="acct ${acc ? '' : 'on'}" href="${link({ a: '', k: '' })}"><b>Alle Konten</b><span class="pos">+${eur(sum(period, 1))}</span><span class="neg">−${eur(sum(period, -1))}</span></a>
    ${accs.map(a => { const r = period.filter(x => acctOf(x) === a); return `<a class="acct ${acc === a ? 'on' : ''}" href="${link({ a, k: '' })}"><b>${a === 'PayPal' ? '🅿️ ' : a === 'Bargeld' ? '💵 ' : '🏦 '}${esc(a)}</b><span class="pos">+${eur(sum(r, 1))}</span><span class="neg">−${eur(sum(r, -1))}</span></a>`; }).join('')}</section>` : '';
  // Verlauf (nur Jahresansicht): Ausgaben pro Monat
  let trend = '';
  if (per === 'j') {
    const months = Array.from({ length: 12 }, (_, i) => { const p = `${y}-${pad(i + 1)}`; const r = inAcc.filter(x => x.date.startsWith(p)); return [i, sum(r, 1), sum(r, -1)]; });
    const mx = Math.max(1, ...months.map(x => Math.max(x[1], x[2])));
    trend = `<section class="card"><h2>Verlauf ${y}</h2><div class="trend">${months.map(([i, a, b]) => `<a href="#/geld?p=m&m=${y}-${pad(i + 1)}${acc ? '&a=' + encodeURIComponent(acc) : ''}" title="${eur(a)} / ${eur(b)}"><span class="bars"><i class="in" style="height:${Math.round(a / mx * 100)}%"></i><i class="out" style="height:${Math.round(b / mx * 100)}%"></i></span><small>${'JFMAMJJASOND'[i]}</small></a>`).join('')}</div><small class="muted">grün = Einnahmen, rot = Ausgaben · Monat antippen</small></section>`;
  }
  const chip = (o, label, on) => `<a class="chip ${on ? 'on' : ''}" href="${link(o)}">${label}</a>`;
  const rowHtml = x => sel ? `<li><label class="selrow"><input type="checkbox" data-msel="${x.id}"><span class="date">${fd(x.date).slice(0, 6)}</span><span><b>${esc(x.name || x.category)}</b><small>${esc(x.category)}${x.acct ? ' · ' + esc(x.acct) : ''}</small></span><span class="amt ${x.amountCents < 0 ? 'neg' : 'pos'}">${eur(x.amountCents)}</span></label></li>` : `<li class="${isXfer(x) ? 'xfer' : ''}"><a href="#/geld-edit/${x.id}"><span class="date">${fd(x.date).slice(0, 6)}</span><span><b>${esc(x.name || x.category)}</b><small>${x.name ? esc(x.category) : esc(x.note)}${!acc && x.acct ? ' · ' + esc(x.acct) : ''}${x.purpose ? ' · ' + esc(x.purpose.slice(0, 40)) : ''}</small></span><span class="amt ${x.amountCents < 0 ? 'neg' : 'pos'}">${eur(x.amountCents)}</span></a></li>`;
  const title = per === 'j' ? `Jahr ${y}` : monthName(ym);
  return {
    title: 'Geld', fab: `#/geld-edit/neu?m=${ym}`,
    body: `${geldNav('geld')}${geldHero(y)}
    <div class="monthnav"><a class="btn small" href="${link({ m: shift(-1) })}">‹</a><b>${esc(title)}${acc ? ' · ' + esc(acc) : ''}</b><a class="btn small" href="${link({ m: shift(1) })}">›</a></div>
    ${accCard}
    ${trend}
    ${f === 'um' ? '' : f !== 'aus' ? breakdown(inAcc.filter(x => x.amountCents > 0), 'Einnahmen nach Kategorie', 'in') : ''}
    ${f !== 'ein' && f !== 'um' ? breakdown(inAcc.filter(x => x.amountCents < 0), 'Ausgaben nach Kategorie', 'out') : ''}
    ${!(k || qs || sel) ? `<div class="row pad"><button class="btn small" data-act="yearPdf" data-year="${y}">📄 Jahresbericht ${y} (PDF)</button></div>` : `<section class="card"><div class="split"><h2>${k ? esc(k) : 'Buchungen'} (${shown.length})</h2><span>${k ? `<a class="btn small" href="${link({ k: '' })}">alle</a> ` : ''}<a class="btn small" href="${link(sel ? { sel: '' } : { sel: '1' })}">${sel ? 'Fertig' : '🗑️ Auswählen'}</a></span></div>
      <form data-msearch class="search"><input name="q" type="search" placeholder="Suchen (Name, Zweck, Kategorie)" value="${esc(q.get('q') || '')}"></form>
      ${sel ? `<div class="row"><button class="btn small" data-act="mselAll">Alle angezeigten wählen</button><button class="btn small danger" data-act="mselDel">Ausgewählte löschen</button></div>
      <div class="row"><select data-mselcat><optgroup label="Ausgaben">${MONEY_OUT.map(c => `<option>${esc(c)}</option>`).join('')}</optgroup><optgroup label="Einnahmen">${MONEY_IN.map(c => `<option>${esc(c)}</option>`).join('')}</optgroup></select><button class="btn small primary" data-act="mselCat">Kategorie setzen</button></div>
      <label class="small"><input type="checkbox" data-mselrule checked> als Regel merken (gleiche Namen künftig automatisch)</label>` : ''}
      ${shown.length ? `<ul class="list">${shown.slice(0, 400).map(rowHtml).join('')}</ul>${shown.length > 400 ? '<p class="muted small">Nur die neuesten 400 angezeigt – Monat oder Kategorie wählen.</p>' : ''}` : '<p class="muted">Keine Buchungen.</p>'}</section>`}`,
  };
}
function vMoneyEdit(id, q) {
  const ym = q.get('m');
  const x = id === 'neu' ? { date: ym && ym !== today().slice(0, 7) ? ym + '-01' : today(), category: q.get('cat') || 'Lebensmittel', amountCents: -0, acct: q.get('acct') || '' } : byId('money', id);
  if (!x) return notFound();
  const isIn = x.amountCents > 0;
  const back = `#/geld?m=${(x.date || today()).slice(0, 7)}`;
  const typ = `<div class="seg"><label><input type="radio" name="typ" value="out" ${isIn ? '' : 'checked'}><span>− Ausgabe</span></label><label><input type="radio" name="typ" value="in" ${isIn ? 'checked' : ''}><span>+ Einnahme</span></label></div>`;
  const info = x.name || x.purpose ? `<div class="card info">${x.name ? `<div class="split"><span class="muted">Name</span><span>${esc(x.name)}</span></div>` : ''}${x.purpose ? `<p class="notes">${esc(x.purpose)}</p>` : ''}<p class="muted small">Aus Kontoauszug importiert. Änderst du die Kategorie, merkt sich die App das für „${esc(x.name || '')}“.</p></div>` : '';
  const t = x.taxId && byId('tax', x.taxId);
  const taxBtn = !x.id || x.amountCents >= 0 ? '' : t ? `<a class="btn" href="#/steuer-edit/${t.id}">🧾 In Steuer ${t.year} ansehen</a>` : `<button class="btn" data-act="moneyToTax" data-id="${x.id}">🧾 Zur Steuer ${(x.date || today()).slice(0, 4)} hinzufügen</button>`;
  const bons = x.id ? S.docs.filter(d => d.moneyId === x.id || (x.taxId && d.taxId === x.taxId && /^Kassenbon/.test(d.title))) : [];
  const bonCard = x.id ? `<details class="card"><summary>🧾 Belege (${bons.length})</summary>${bons.length ? `<ul class="list">${bons.map(d => docRow(d)).join('')}</ul>` : ''}${uploadButtons(new URLSearchParams({ moneyId: x.id, taxId: x.taxId || '' }).toString())}</details>` : '';
  return { title: x.id ? 'Buchung' : 'Neue Buchung', back, body: info + bonCard + form('money', x, back).replace('<label class="field">', typ + '<label class="field">') + (taxBtn ? `<div class="row pad">${taxBtn}</div>` : '') };
}

/* ---------- Kontoauszug-Import ---------- */
let importDraft = null;
function buildDraft(st, fileName, parsed, acct = '') {
  let base = parsed || statementRows(st);
  // PayPal-Zahlungen, die schon als Bank-/Kartenbuchung da sind, nicht doppelt zählen
  const other = S.money.filter(m => acct ? m.acct !== acct : m.src !== 'paypal');
  if (/paypal/i.test(acct)) markCrossDuplicates(base, other);
  const rows = markDuplicates(base, S.money).map(r => {
    if (r.transfer || r.own) r.xfer = true;
    const s = r.transfer ? { category: r.amountCents > 0 ? 'Umbuchung (Eingang)' : 'Umbuchung', why: 'Bank ↔ PayPal' } : suggestCategory(r, S.rules, S.contracts);
    const tax = r.xfer || r.dupOther ? null : suggestTax(r, S.contracts);
    const skip = r.dup || r.dupOther;
    return { ...r, category: s.category, why: s.why, include: !skip, changed: false, tax: tax || 'sonstiges', taxOn: !!tax && !skip };
  });
  importDraft = { st, fileName, rows, account: acct };
}
/* ---------- Automatik: Kontoauszüge aus Drive-Ordner + Gmail-Rechnungen ---------- */
async function driveFolderImport(quiet) {
  const B = Store.B;
  const imp = await ensurePath(['Importieren']);   // Mein Leben/Importieren/{Kontoauszüge, Steuerbelege}
  const fq = `name='Kontoauszüge' and mimeType='application/vnd.google-apps.folder' and trashed=false and '${imp}' in parents`;
  let folders = (await B.ro('files?q=' + encodeURIComponent(fq) + '&fields=files(id,name)&pageSize=10')).files || [];
  if (!folders.length && B.connected()) { await B.folder('Kontoauszüge', imp); folders = (await B.ro('files?q=' + encodeURIComponent(fq) + '&fields=files(id,name)')).files || []; }
  const done = metaGet('driveImported', {}), log = [];
  for (const f of folders) {
    const q = `'${f.id}' in parents and trashed=false`;
    const files = ((await B.ro('files?q=' + encodeURIComponent(q) + '&fields=files(id,name,mimeType,modifiedTime)&orderBy=name&pageSize=200')).files || []).filter(x => /\.(pdf|csv|txt)$/i.test(x.name) && !done[x.id]);
    for (const x of files) {
      if (!quiet) toast(`Lese ${x.name} …`);
      try {
        const buf = (await B.ro(`files/${x.id}?alt=media`, true)).buffer;
        await draftFromFile(x.name, buf, x.mimeType);
        const r = await commitImportDraft();
        log.push({ name: x.name, n: r.n, dups: r.dups, acct: r.acct, bad: r.bad });
      } catch (err) { importDraft = null; log.push({ name: x.name, err: err.message }); }
      done[x.id] = today();
      Store.save('meta', { id: 'driveImported', value: { ...done } });
    }
  }
  // Ordner „Steuerbelege“: Rechnungen/Quittungen (PDF oder Foto) → automatisch in Steuer
  const bq = `name='Steuerbelege' and mimeType='application/vnd.google-apps.folder' and trashed=false and '${imp}' in parents`;
  let bfolders = (await B.ro('files?q=' + encodeURIComponent(bq) + '&fields=files(id,name)&pageSize=10')).files || [];
  if (!bfolders.length && B.connected()) { await B.folder('Steuerbelege', imp); bfolders = (await B.ro('files?q=' + encodeURIComponent(bq) + '&fields=files(id,name)')).files || []; }
  for (const f of bfolders) {
    const q = `'${f.id}' in parents and trashed=false`;
    const files = ((await B.ro('files?q=' + encodeURIComponent(q) + '&fields=files(id,name,mimeType,description)&orderBy=name&pageSize=200')).files || []).filter(x => /\.(pdf|jpe?g|png|heic|webp)$/i.test(x.name) && !done[x.id]);
    for (const x of files) {
      if (!quiet) toast(`Lese Beleg ${x.name} …`);
      try { log.push(await importTaxFile(x.name, x.mimeType, (await B.ro(`files/${x.id}?alt=media`, true)).buffer, x.description || '')); }
      catch (err) { log.push({ name: x.name, err: err.message }); }
      done[x.id] = today();
      Store.save('meta', { id: 'driveImported', value: { ...done } });
    }
  }
  // Zertifikate / Zeugnisse → Karriere (Lebenslauf aktualisiert sich)
  const zq = `name='Zertifikate' and mimeType='application/vnd.google-apps.folder' and trashed=false and '${imp}' in parents`;
  let zf = (await B.ro('files?q=' + encodeURIComponent(zq) + '&fields=files(id)')).files || [];
  if (!zf.length && B.connected()) { await B.folder('Zertifikate', imp); zf = (await B.ro('files?q=' + encodeURIComponent(zq) + '&fields=files(id)')).files || []; }
  for (const f of zf) {
    const files = ((await B.ro('files?q=' + encodeURIComponent(`'${f.id}' in parents and trashed=false`) + '&fields=files(id,name,mimeType,description)&pageSize=200')).files || []).filter(x => /\.(pdf|jpe?g|png|heic|webp)$/i.test(x.name) && !done[x.id]);
    for (const x of files) {
      try {
        const k = { id: rid(), type: /zeugnis|diplom|bachelor|master|licen/i.test(x.name) ? 'studium' : 'zertifikat', title: (x.description || x.name.replace(/\.[^.]+$/, '')).trim(), date: today(), inCv: true };
        Store.save('meta', { id: 'karriere', value: [...metaGet('karriere', []), k] });
        await Store.addDoc((await B.ro(`files/${x.id}?alt=media`, true)).buffer, x.name, x.mimeType, { personId: 'ich', kind: 'karriere', kid: k.id });
        log.push({ name: x.name, karriere: true }); cvAutoUpdate();
      } catch (err) { log.push({ name: x.name, err: err.message }); }
      done[x.id] = today(); Store.save('meta', { id: 'driveImported', value: { ...done } });
    }
  }
  Store.save('meta', { id: 'driveLast', value: { date: today(), ts: Date.now(), log, folders: folders.length + bfolders.length } }); S = Store.state;
  return log;
}
// Ein Steuerbeleg: lesen, passende Buchung/Steuer-Eintrag finden, speichern
// Notiz: Drive-„Beschreibung“ der Datei oder ein sprechender Dateiname (z. B. „Schreibtisch Büro.pdf“)
const fileNote = (name, desc) => (desc || '').trim() || (/^(img|dsc|pxl|scan|photo|foto|bild|dokument|document|screenshot|whatsapp|signal|file|download|rechnung[_-]?\d|rg\d|\d)/i.test(name) ? '' : name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim());
const NOTE_CATS = [[/arbeit|büro|buero|laptop|monitor|tastatur|maus|headset|schreibtisch|fachbuch|software/i, 'wk_arbeitsmittel'], [/kita|kindergarten|krippe|hort/i, 'kinderbetreuung'], [/arzt|apotheke|zahn|brille|physio|logop|medik|rezept/i, 'krankheit'], [/spende/i, 'spenden'], [/handwerker|reinigung|hausmeister|putz/i, 'haushalt'], [/fortbildung|kurs|seminar|schulung/i, 'wk_fortbildung'], [/versicherung/i, 'vorsorge'], [/internet|handy|telefon/i, 'wk_sonst']];
async function importTaxFile(name, mime, buf, desc) {
  const note = fileNote(name, desc);
  let blob = new Blob([buf], { type: mime || (/\.pdf$/i.test(name) ? 'application/pdf' : 'image/jpeg') });
  const fileLike = { name, type: blob.type, arrayBuffer: async () => buf.slice(0) };
  if (blob.type.startsWith('image/')) { try { blob = await shrink(new File([blob], name, { type: blob.type })); } catch { /* Original nehmen */ } }
  const text = await readReceiptText(fileLike, blob);
  const p = parseReceipt(text + (note ? '\n' + note : ''), name, S.contracts);
  // Betrag aus Notiz/Dateiname, z. B. „Attest 10€“ oder „Brille 189,90“ (für Handschrift-Quittungen)
  const na = (note.match(/(\d{1,5}(?:[.,]\d{1,2})?)\s?(€|eur|euro)/i) || note.match(/(\d{1,5},\d{2})/) || [])[1];
  if (na && (!p.amountCents || desc)) p.amountCents = Math.round(parseFloat(na.replace(/\.(?=\d{3})/g, '').replace(',', '.')) * 100);
  if (note) { const nc = NOTE_CATS.find(([re]) => re.test(note)); if (nc && (!p.category || p.category === 'sonstiges' || desc)) p.category = nc[1]; }
  const year = p.date ? Number(p.date.slice(0, 4)) : new Date().getFullYear();
  // Buchung mit gleichem Betrag ±10 Tage → deren Steuer-Eintrag nehmen bzw. anlegen
  const m = p.amountCents ? S.money.filter(x => x.amountCents === -Math.abs(p.amountCents) && (!p.date || Math.abs(new Date(x.date) - new Date(p.date)) <= 10 * 864e5)).sort((a, b) => (b.taxId ? 1 : 0) - (a.taxId ? 1 : 0))[0] : null;
  let t = m?.taxId ? byId('tax', m.taxId) : null;
  if (!t && m) [t] = linkTax([[m, p.category || 'sonstiges']]);
  if (!t) t = Store.save('tax', { imported: today(), year, category: p.category || 'sonstiges', title: note || p.title || name.replace(/\.[^.]+$/, ''), amountCents: Math.abs(p.amountCents || 0), date: p.date || '', notes: (note ? '📝 ' + note + '\n' : '') + 'Aus Drive-Ordner „Mein Leben/Importieren/Steuerbelege“' });
  else t = Store.save('tax', { ...t, imported: today(), ...(note && !(t.notes || '').includes(note) ? { notes: `📝 ${note}\n${t.notes || ''}` } : {}) });
  await Store.addDoc(await blob.arrayBuffer(), name, blob.type || 'application/octet-stream', { taxId: t.id, moneyId: m?.id || '' });
  S = Store.state;
  return { name, note, beleg: true, tax: t.title, cat: p.category, amount: p.amountCents, matched: !!m };
}
const GMAIL_Q = 'has:attachment filename:pdf -in:sent (rechnung OR beitragsrechnung OR invoice OR abrechnung OR bescheinigung OR quittung)';
// keine Rechnungen: Versandlabels, Händler-Pflichtinfos, Ratenkauf-Verträge, Schriftverkehr
const GM_JUNK = /agb|pflichtinfo|widerruf|datenschutz|bedingungen|preisliste|information|verkäuferprofil|harmonised|legal guarantee|credit-agreement|paketschein|^DOF-|stellungnahme|email-anhang|adobe scan/i;
const GM_SKIP_FROM = /\bdhl\b|hermes|temu|klarna|lieferando|mcdonald/i;
async function gmailMonthly() {
  const y = new Date().getFullYear(), last = metaGet('gmailLast', '') || `${y}-01-01`;
  gmailDraft = { year: y, rows: [], q: `${GMAIL_Q} after:${(last < `${y}-01-01` ? `${y}-01-01` : last).replace(/-/g, '/')}` };
  await gmailSearch(true);
  // automatisch übernehmen: erkannte Rechnungen (keine AGB/Infoblätter); Unklares bleibt zum Selbst-Zuordnen
  const junk = GM_JUNK;
  gmailDraft.rows.forEach(r => { r.sel = !r.done && !r.priv && r.cat !== 'sonstiges' && !junk.test(r.file); });
  let auto = 0; if (gmailDraft.rows.some(r => r.sel)) { auto = gmailDraft.rows.filter(r => r.sel).length; await gmailImport(true); }
  const n = gmailOpenCount();
  Store.save('meta', { id: 'gmailLast', value: today() });
  Store.save('meta', { id: 'gmailNew', value: { n, auto, date: today(), since: last } }); S = Store.state;
  return auto + n;
}
// Rechnungen, die noch niemand zugeordnet hat (ohne Junk, ohne als „privat“ markierte)
const gmailOpenCount = () => gmailDraft.rows.filter(r => !r.done && !r.priv && !GM_JUNK.test(r.file)).length;
const autoDue = (h = 1) => Date.now() - (metaGet('driveLast', {}).ts || 0) > h * 36e5 || (Date.now() - Date.parse(metaGet('gmailLast', '') || '2000-01-01')) > 864e5;
async function runAuto(quiet) {
  const out = { drive: null, gmail: null };
  try { out.drive = await driveFolderImport(quiet); } catch (e) { out.err = e.message; }
  try { if (metaGet('gmailLast', '') !== today() || !quiet) out.gmail = await gmailMonthly(); } catch (e) { out.err = e.message; }
  try { await cutAllReceipts(new Date().getFullYear(), null, true); } catch { /* später */ }
  try { out.mails = await mailFoldersSync(true); for (const c of S.claims.filter(c => c.videoFolder)) await claimVideosSync(c); } catch (e) { out.err = e.message; }
  const n = (out.drive || []).reduce((s, x) => s + (x.n || 0), 0), nb = (out.drive || []).filter(x => x.beleg).length;
  const msg = [n && `📥 ${n} neue Buchungen`, nb && `🧾 ${nb} Steuerbelege`, out.gmail && `📧 ${out.gmail} neue Rechnungen`, out.mails && `📁 ${out.mails} E-Mails abgelegt`].filter(Boolean).join(' · ');
  if (msg) toast(msg + ' aus Drive');
  else if (!quiet) toast(out.err ? out.err : 'Nichts Neues ✅', !!out.err);
  route(); return out;
}
// einmal am Tag beim Tippen automatisch prüfen (Google erlaubt den Zugriff nur nach einem Tippen)
// Läuft von selbst: beim Öffnen der App (Zugang noch gültig → sofort, sonst beim ersten Tippen), höchstens 1× pro Stunde
let autoBusy = false;
function autoTick() {
  if (autoBusy || !Store.unlocked || Store.demo || !localStorage.getItem('lo_xconsent') || localStorage.getItem('lo_auto') === '0' || !autoDue()) return;
  if (Store.B.xConnected()) { autoBusy = true; runAuto(true).finally(() => { autoBusy = false; }); }
}
function autoExtra() {
  if (!localStorage.getItem('lo_xconsent') || localStorage.getItem('lo_auto') === '0' || Store.demo) return;
  const h = e => {
    if (!Store.unlocked || !autoDue() || !Store.B.connected() || autoBusy) return;
    if (e.target.closest?.('input,textarea,select,[data-act="gconnect"]')) return;
    if (Store.B.xConnected()) return autoTick();
    if (Date.now() - (window.__autoTry || 0) < 6 * 36e5) return;   // stilles Neu-Verbinden höchstens alle 6 Std.
    window.__autoTry = Date.now();
    document.removeEventListener('pointerdown', h, true);
    autoBusy = true;
    Store.B.gmailConnect(true).then(() => runAuto(true)).catch(() => {}).finally(() => { autoBusy = false; document.addEventListener('pointerdown', h, true); });
  };
  document.addEventListener('pointerdown', h, true);
}
setTimeout(autoTick, 3000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(autoTick, 1500); });
setTimeout(autoExtra, 2500);
async function draftFromFile(name, buf, type, file) {
  importDraft = null;
  if (/\.pdf$/i.test(name) || type === 'application/pdf') {
    const text = await pdfText(buf.slice(0), 400);
    const res = parseStatementPdfText(text);
    if (!res.rows.length) throw new Error(`${name}: keine Buchungen erkannt (eingescanntes Bild? Dann CSV-Export nutzen).`);
    const acct = detectPdfAccount(text, res.format, name).replace(/ …\w+$/, '');
    buildDraft(null, name, res.rows, acct);
    importDraft.account = acct; importDraft.format = res.format; importDraft.pdf = true;
    if (res.start != null && res.end != null) importDraft.check = { expect: res.end - res.start, got: res.rows.reduce((s, r) => s + r.amountCents, 0) };
  } else {
    const st = readStatement(decodeBankFile(buf));
    buildDraft(st, name, null, detectAccount(st, name).replace(/ …\w+$/, ''));
    if (!importDraft.rows.length) throw new Error(`${name}: keine Buchungen gefunden.`);
  }
  importDraft.file = file || { name, arrayBuffer: async () => buf };
  return importDraft;
}
async function commitImportDraft() {
  const rows = importDraft.rows.filter(r => r.include);
  const saved = Store.saveMany('money', rows.map(r => ({ date: r.date, amountCents: r.amountCents, category: r.category, note: (r.name || r.purpose || '').slice(0, 80), name: r.name, purpose: r.purpose, imp: r.imp, src: r.src || 'bank', acct: importDraft.account || (r.src === 'paypal' ? 'PayPal' : 'Girokonto'), ...(r.xfer ? { xfer: true } : {}) })));
  for (const r of rows) if (r.changed && r.name) upsertRule(r.name, r.category);
  const taxRows = rows.map((r, i) => [r, saved[i]]).filter(([r]) => r.taxOn && r.amountCents < 0);
  if (taxRows.length) linkTax(taxRows.map(([r, m]) => [m, r.tax]));
  const last = rows.map(r => r.date).sort().pop() || today();
  if (importDraft.file) {
    try { await Store.addDoc(await importDraft.file.arrayBuffer(), importDraft.file.name, importDraft.pdf ? 'application/pdf' : 'text/csv', { kind: 'kontoauszug', year: last.slice(0, 4), acct: importDraft.account }); } catch { /* nicht kritisch */ }
  }
  const out = { n: rows.length, nTax: taxRows.length, last, acct: importDraft.account, dups: importDraft.rows.length - rows.length, bad: importDraft.check && importDraft.check.expect !== importDraft.check.got };
  importDraft = null; S = Store.state;
  return out;
}
function linkTax(pairs) {
  const items = Store.saveMany('tax', pairs.map(([m, cat]) => ({
    year: Number(m.date.slice(0, 4)), category: cat, title: (m.name || m.note || m.category || 'Buchung').slice(0, 120),
    amountCents: Math.abs(m.amountCents), date: m.date, notes: 'Aus Kontoauszug' + (m.purpose ? ': ' + m.purpose : ''), moneyIds: [m.id],
  })));
  const now = Date.now();
  items.forEach((t, i) => { const m = Store.state.money.find(x => x.id === pairs[i][0].id); if (m) { m.taxId = t.id; m.u = now; } });
  Store.changed();
  return items;
}
function taxSuggestions(year) {
  return S.money.filter(m => m.amountCents < 0 && (m.date || '').startsWith(String(year)) && !m.taxSkip && !(m.taxId && byId('tax', m.taxId)))
    .map(m => [m, suggestTax({ name: m.name || m.note || '', purpose: m.purpose || '', text: '', amountCents: m.amountCents, category: m.category }, S.contracts)])
    .filter(([, t]) => t);
}
function upsertRule(name, category) {
  const key = nk(name);
  if (key.length < 3) return;
  const ex = S.rules.find(r => nk(r.match) === key);
  if (ex && ex.category === category) return;
  Store.save('rules', { ...(ex || {}), match: name, category });
}
/* ---------- Schnell sortieren (Sonstiges) ---------- */
const isSonst = x => /^Sonstig/.test(x.category || '');
const personLike = n => !!n && /^[A-Za-zÄÖÜäöüßéè_.-]+( [A-Za-zÄÖÜäöüßéè-]+){0,2}$/.test(n.trim()) && !/gmbh|\bag\b|ltd|limited|\bsa\b|\bse\b|markt|shop|service|bank|verlag|\bkv\b|stadt|apotheke|amazon|paypal|google|stripe|adyen|payone|sumup|zettle|groupon|temu|ebay|vinted|kleinanzeigen/i.test(n);
let lastSort = null;
function sortGroups(t) {
  const g = new Map();
  for (const x of S.money) {
    if (!isSonst(x) || (t === 'in') !== (x.amountCents > 0)) continue;
    const n = (x.name || x.purpose || 'Ohne Namen').replace(/\s*\(PayPal\)$/, '').trim();
    const k = nk(n).slice(0, 16) || n;
    if (!g.has(k)) g.set(k, { name: n, rows: [] });
    g.get(k).rows.push(x);
  }
  return [...g.values()].map(v => ({ ...v, sum: v.rows.reduce((s, x) => s + x.amountCents, 0) })).sort((a, b) => b.rows.length - a.rows.length || Math.abs(b.sum) - Math.abs(a.sum));
}
function vSort(_, q) {
  const t = q.get('t') === 'in' ? 'in' : 'out';
  const groups = sortGroups(t), nOut = S.money.filter(x => isSonst(x) && x.amountCents < 0).length, nIn = S.money.filter(x => isSonst(x) && x.amountCents > 0).length;
  const left = groups.reduce((s, v) => s + v.rows.length, 0);
  const used = {};
  for (const x of S.money) if (!isSonst(x) && !isXfer(x) && (t === 'in') === (x.amountCents > 0)) used[x.category] = (used[x.category] || 0) + 1;
  const base = t === 'in' ? ['Verkauf', 'Erstattung', 'Von Familie & Freunden', 'Geschenk erhalten', 'Umbuchung (Eingang)'] : ['Familie & Freunde', 'Restaurant & Lieferdienst', 'Lebensmittel', 'Online-Shopping', 'Freizeit', 'Urlaub', 'Kind', 'Elektronik', 'Umbuchung'];
  const quick = [...new Set([...base, ...Object.entries(used).sort((a, b) => b[1] - a[1]).map(x => x[0])])].filter(c => !/^Sonstig/.test(c)).slice(0, 14);
  const all = t === 'in' ? MONEY_IN : MONEY_OUT;
  const learn = localStorage.getItem('lo_sortrule') !== '0';
  const card = (v, i) => {
    const sug = personLike(v.name) ? (t === 'in' ? 'Von Familie & Freunden' : 'Familie & Freunde') : '';
    const ids = v.rows.map(x => x.id).join(',');
    const dates = [...new Set(v.rows.map(x => fd(x.date).slice(0, 6)))].slice(0, 4).join(', ') + (v.rows.length > 4 ? ' …' : '');
    const acc = [...new Set(v.rows.map(x => x.acct).filter(Boolean))].join(', ');
    const pur = v.rows.map(x => x.purpose).find(p => p && nk(p) !== nk(v.name)) || '';
    return `<section class="card sortg"><div class="split"><b>${esc(v.name)}</b><span class="amt ${v.sum < 0 ? 'neg' : 'pos'}">${eur(v.sum)}</span></div>
      <small class="muted">${v.rows.length}× · ${dates}${acc ? ' · ' + esc(acc) : ''}${pur ? '<br>' + esc(pur.slice(0, 80)) : ''}</small>
      <div class="chips wrap">${(sug ? [sug, ...quick.filter(c => c !== sug)] : quick).map(c => `<button class="chip ${c === sug ? 'on' : ''}" data-act="sortSet" data-ids="${ids}" data-name="${esc(v.name)}" data-v="${esc(c)}">${esc(c)}</button>`).join('')}
        <select class="chip" data-sortsel data-ids="${ids}" data-name="${esc(v.name)}"><option value="">andere …</option>${all.filter(c => !quick.includes(c) && !/^Sonstig/.test(c)).map(c => `<option>${esc(c)}</option>`).join('')}</select></div>
      ${v.rows.length > 1 ? `<details><summary class="small">einzeln ansehen (${v.rows.length})</summary><ul class="list">${v.rows.map(x => `<li><a href="#/geld-edit/${x.id}"><span class="date">${fd(x.date).slice(0, 6)}</span><span><b>${esc(x.name || '')}</b><small>${esc((x.purpose || '').slice(0, 50))}</small></span><span class="amt ${x.amountCents < 0 ? 'neg' : 'pos'}">${eur(x.amountCents)}</span></a></li>`).join('')}</ul></details>` : ''}</section>`;
  };
  return {
    title: 'Sortieren', back: '#/geld',
    body: `<div class="chips"><a class="chip ${t === 'out' ? 'on' : ''}" href="#/sortieren">− Ausgaben (${nOut})</a><a class="chip ${t === 'in' ? 'on' : ''}" href="#/sortieren?t=in">+ Einnahmen (${nIn})</a></div>
    <section class="card"><div class="split"><b>${left ? `Noch ${left} Buchungen in „${t === 'in' ? 'Sonstige Einnahme' : 'Sonstiges'}“` : 'Alles sortiert 🎉'}</b>${lastSort ? `<button class="btn small" data-act="sortUndo">↩ Rückgängig</button>` : ''}</div>
      <small class="muted">Gleiche Händler sind zusammengefasst – ein Tipp sortiert alle. Hervorgehoben = Vorschlag.</small>
      <label class="small"><input type="checkbox" data-sortrule ${learn ? 'checked' : ''}> als Regel merken (künftig automatisch)</label></section>
    ${groups.slice(0, 30).map(card).join('')}
    ${groups.length > 30 ? `<p class="muted pad small">+ ${groups.length - 30} weitere Händler – erscheinen, sobald du oben sortierst.</p>` : ''}`,
  };
}
function sortApply(ids, name, cat) {
  const now = Date.now(), prev = [];
  for (const id of ids) { const m = Store.state.money.find(x => x.id === id); if (!m) continue; prev.push([m, m.category, m.xfer]); m.category = cat; m.xfer = /^Umbuchung/.test(cat) || undefined; m.u = now; }
  if (localStorage.getItem('lo_sortrule') !== '0' && name && name !== 'Ohne Namen') upsertRule(name, cat);
  lastSort = { prev };
  Store.changed(); S = Store.state; toast(`${prev.length}× → ${cat}`); route();
}
function vRules() {
  const rules = [...S.rules].sort((a, b) => a.match.localeCompare(b.match));
  return {
    title: 'Kategorie-Regeln', back: '#/geld',
    body: `<div class="row pad"><button class="btn primary" data-act="applyRules">🔄 Regeln auf alle ${S.money.length} Buchungen anwenden</button></div><p class="muted pad small">Die App lernt automatisch: Wenn du bei einer importierten Buchung die Kategorie änderst, wird hier eine Regel gespeichert. Bekannte Firmen (REWE, Aral, Telekom …) und deine Versicherungen erkennt sie auch ohne Regel.</p>
    <section class="card">${rules.length ? `<ul class="list">${rules.map(r => `<li><span class="grow"><b>${esc(r.match)}</b><small>→ ${esc(r.category)}</small></span><button class="icon" data-act="delRule" data-id="${r.id}" aria-label="Löschen">🗑️</button></li>`).join('')}</ul>` : '<p class="muted">Noch keine eigenen Regeln.</p>'}</section>`,
  };
}

function vTax(_, q) {
  const y = Number(q.get('j')) || new Date().getFullYear();
  const items = S.tax.filter(t => t.year === y).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const sums = {};
  for (const t of items) { const f = TAX_CATS[t.category]?.[1] || '–'; sums[f] = (sums[f] || 0) + t.amountCents; }
  const total = items.reduce((s, t) => s + t.amountCents, 0);
  const missing = items.filter(t => !t.noCut && !S.docs.some(d => d.taxId === t.id)).length;
  return {
    title: `Steuer ${y}`, fab: `#/steuer-edit/neu?j=${y}`,
    body: `<div class="monthnav"><a class="btn small" href="#/steuer?j=${y - 1}">‹ ${y - 1}</a><b>Steuerjahr ${y}</b><a class="btn small" href="#/steuer?j=${y + 1}">${y + 1} ›</a></div>
    <section class="card"><h2>Summen nach Formular</h2>
      ${Object.keys(sums).length ? Object.entries(sums).map(([f, s]) => `<div class="split"><span>${esc(f)}</span><span><b>${eur(s)}</b> <button class="btn small" data-act="taxPdf" data-year="${y}" data-form="${esc(f)}" title="Alle Belege dieser Anlage als eine PDF">📄 PDF</button></span></div>`).join('') + `<div class="split total"><span>Gesamt</span><span><b>${eur(total)}</b> <button class="btn small" data-act="taxPdf" data-year="${y}" data-form="" title="Alles als eine PDF">📄 PDF</button></span></div>` : '<p class="muted">Noch keine Belege für dieses Jahr.</p>'}
      ${missing ? `<p class="warn">⚠️ ${missing} Eintrag/Einträge ohne Beleg-Datei.</p>` : ''}
    </section>
    ${taxCalcCard(y)}
    ${(() => { const c = elsterChecks(y), d = c.filter(x => x.ok).length; return `<details class="card"><summary>☑️ Checkliste ELSTER ${y}: <b>${d}/${c.length}</b> erledigt</summary>${elsterCard(y)}</details>`; })()}
    ${taxTipsCard(y)}
    <div class="row quick"><a class="btn primary" href="#/elster?j=${y}">🧭 ELSTER-Ausfüllhilfe</a></div>
    ${items.length ? `<div class="row quick"><button class="btn" data-act="exportTax" data-year="${y}">⬇️ ZIP für ELSTER</button></div>` : ''}
    <p class="muted pad small">Neue Belege kommen von selbst: Fotos/PDFs in den Drive-Ordner „Mein Leben/Importieren/Steuerbelege“ legen, Rechnungen aus Gmail werden täglich gesucht und eingeordnet.${(() => { const g = metaGet('gmailNew', null); return g && g.n ? ` <a href="#/gmail-belege?j=${y}">📧 ${g.n} unklare Rechnung(en) selbst zuordnen ›</a>` : ''; })()}</p>
    ${(() => { const sg = taxSuggestions(y); return sg.length ? `<section class="card"><div class="split"><h2>Vorschläge aus Kontoauszügen (${sg.length})</h2><button class="btn small" data-act="taxAcceptAll" data-year="${y}">Alle übernehmen</button></div>
      <ul class="list">${sg.slice(0, 50).map(([m, t]) => `<li><span class="grow"><b>${esc(m.name || m.note || m.category)}</b><small>${fd(m.date)} · ${esc(TAX_CATS[t][0])}</small></span><span class="amt neg">${eur(m.amountCents)}</span>
        <button class="icon" data-act="taxAccept" data-id="${m.id}" data-cat="${t}" aria-label="Übernehmen">＋</button><button class="icon" data-act="taxSkip" data-id="${m.id}" aria-label="Ignorieren">✕</button></li>`).join('')}</ul></section>` : ''; })()}
    ${(() => { const nw = items.filter(t => t.imported && t.imported >= addDays(today(), -14)); return nw.length ? `<section class="card"><h2>🆕 Neu importiert (${nw.length})</h2><p class="muted small">Kurze Notiz dazuschreiben (z. B. „Monitor fürs Homeoffice“) – wird gespeichert, sobald du weitertippst.</p>
      ${nw.map(t => `<div class="field"><span><a href="#/steuer-edit/${t.id}">${esc(t.title)}</a> · ${esc(TAX_CATS[t.category]?.[0] || t.category)} · ${eur(t.amountCents)}</span><input data-taxnote="${t.id}" placeholder="📝 Notiz …" value="${esc(/^📝 /.test(t.notes || '') ? t.notes.split('\n')[0].slice(2).trim() : '')}"></div>`).join('')}</section>` : ''; })()}
    <section class="card"><h2>Belege</h2>${items.length ? `<ul class="list">${items.map(t => {
      const n = S.docs.filter(d => d.taxId === t.id).length;
      return `<li><a href="#/steuer-edit/${t.id}"><span><b>${esc(t.title)}</b><small>${/^📝 /.test(t.notes || '') ? esc(t.notes.split('\n')[0]) + ' · ' : ''}${esc(TAX_CATS[t.category]?.[0] || t.category)} · ${fd(t.date)} · ${n ? n + ' Datei' + (n > 1 ? 'en' : '') : t.noCut ? 'ohne Beleg ✅' : '<span class="late">kein Beleg</span>'}</small></span><span class="amt">${t.amountCents ? eur(t.amountCents) : ''}</span></a></li>`;
    }).join('')}</ul>` : '<p class="muted">Fotografiere Rechnungen und Bescheinigungen direkt, wenn du sie bekommst – dann ist im nächsten Jahr alles fertig.</p>'}</section>
    <p class="muted pad small">📂 Deine Kontoauszüge liegen jetzt unter <a href="#/geld?p=j&m=${y}-01">Geld</a> beim jeweiligen Konto – sie kommen automatisch mit ins ZIP für ELSTER.</p>`,
  };
}
/* Steuerberechnung (z. B. vom Lohnsteuerhilfeverein) – Daten liegen verschlüsselt in meta 'taxCalc' */
function taxCalcCard(y) {
  const c = metaGet('taxCalc', []).find(x => x.year === y); if (!c) return '';
  const pos = c.refundCents >= 0;
  return `<section class="card"><h2>🧾 Steuerberechnung ${y}${c.from ? ' · ' + esc(c.from) : ''}</h2>
    <div class="split total"><span>${pos ? 'Erstattung' : 'Nachzahlung'} (voraussichtlich)</span><span class="amt ${pos ? 'pos' : 'neg'}"><b>${eur(Math.abs(c.refundCents))}</b></span></div>
    ${(c.lines || []).map(([l, v]) => `<div class="split"><span>${esc(l)}</span><span>${typeof v === 'number' ? eur(v) : esc(v)}</span></div>`).join('')}
    <p class="muted small">Stand ${fd(c.date)} · unverbindlich, maßgeblich ist der Bescheid vom Finanzamt.${c.fileId ? ` <a href="https://drive.google.com/file/d/${c.fileId}/view" target="_blank" rel="noopener">📄 PDF öffnen</a>` : ''}</p></section>`;
}
/* ---------- Belege aus Kontoauszügen ausschneiden ---------- */
const stmtCache = new Map();
async function stmtIndex(d) {
  if (stmtCache.has(d.id)) return stmtCache.get(d.id);
  const bytes = await Store.docBytes(d);
  if (!_pdfjs) { _pdfjs = await import(PDFJS + 'pdf.min.mjs'); _pdfjs.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.mjs'; }
  const pdf = await _pdfjs.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false }).promise;
  const lines = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p), c = await page.getTextContent(), rows = {};
    for (const it of c.items) { if (!it.str?.trim()) continue; const y = Math.round(it.transform[5] / 2.5); (rows[y] ||= []).push(it); }
    for (const y of Object.keys(rows).sort((a, b) => b - a)) { const its = rows[y].sort((a, b) => a.transform[4] - b.transform[4]); lines.push({ p, y: its[0].transform[5], h: Math.max(...its.map(i => i.height || 8)), text: its.map(i => i.str).join(' ') }); }
  }
  const idx = { pdf, lines };
  stmtCache.set(d.id, idx); return idx;
}
const amtStr = c => (Math.abs(c) / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
async function findInStatements(m) {
  const amt = amtStr(m.amountCents), [y, mo, da] = m.date.split('-'), dd = `${da}.${mo}.`, dd2 = `${da}.${mo}.${y}`, dd3 = `${da}/${mo}/${y}`;
  const docs = S.docs.filter(d => d.kind === 'kontoauszug' && /pdf/i.test(d.mime || '') && (!d.year || Number(d.year) === Number(y)));
  for (const d of docs) {
    let idx; try { idx = await stmtIndex(d); } catch { continue; }
    const L = idx.lines;
    for (let i = 0; i < L.length; i++) {
      if (!L[i].text.includes(amt)) continue;
      const near = [L[i - 2], L[i - 1], L[i], L[i + 1]].filter(x => x && x.p === L[i].p).map(x => x.text).join(' ');
      if (!(near.includes(dd) || near.includes(dd2) || near.includes(dd3))) continue;
      // Start = Zeile mit Datum (bis 2 Zeilen davor), Ende = bis zur nächsten Buchung (max. 5 Zeilen)
      const hasDate = x => x.text.includes(dd) || x.text.includes(dd2) || x.text.includes(dd3);
      const isAmt = x => /[+-]\s?\d{1,3}(\.\d{3})*,\d{2}\s?(EUR|€)?/.test(x.text);
      let a = i; if (!hasDate(L[i]) && L[i - 1] && L[i - 1].p === L[i].p && hasDate(L[i - 1]) && !isAmt(L[i - 1])) a = i - 1;
      let b = i; for (let k = i + 1; k < Math.min(L.length, i + 7); k++) { if (L[k].p !== L[i].p || isAmt(L[k]) || (/^\s*\d{2}[./]\d{2}[./]/.test(L[k].text) && !hasDate(L[k]))) break; b = k; }
      // Name muss im Ausschnitt vorkommen (sonst falsche Buchung mit gleichem Betrag)
      const band = nk(L.slice(Math.max(0, a - 1), b + 1).filter(x => x.p === L[i].p).map(x => x.text).join(' '));
      const words = (m.name || '').replace(/\(paypal\)/i, '').split(/[^\p{L}\p{N}]+/u).map(w => nk(w)).filter(w => w.length >= 4);
      if (words.length && !band.includes(words[0])) continue;
      return { d, idx, page: L[i].p, top: L[a].y + L[a].h + 3, bottom: L[b].y - 4 };
    }
  }
  return null;
}
async function cutReceipt(m) {
  const hit = await findInStatements(m);
  const S2 = 2, cv = document.createElement('canvas'), g = cv.getContext('2d');
  if (hit) {
    const page = await hit.idx.pdf.getPage(hit.page), vp = page.getViewport({ scale: S2 });
    const pc = document.createElement('canvas'); pc.width = vp.width; pc.height = vp.height;
    await page.render({ canvasContext: pc.getContext('2d'), viewport: vp }).promise;
    const y1 = Math.max(0, Math.round(vp.height - hit.top * S2) - 8), y2 = Math.min(vp.height, Math.round(vp.height - hit.bottom * S2) + 8), top = 56;
    cv.width = vp.width; cv.height = top + (y2 - y1) + 50;
    g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
    g.fillStyle = '#333'; g.font = 'bold 22px sans-serif'; g.fillText(`Kontoauszug ${m.acct || ''} – „${hit.d.title}“, Seite ${hit.page}`, 20, 34);
    g.drawImage(pc, 0, y1, vp.width, y2 - y1, 0, top, vp.width, y2 - y1);
    g.strokeStyle = '#e11d48'; g.lineWidth = 4; g.strokeRect(6, top - 4, vp.width - 12, y2 - y1 + 8);
    g.fillStyle = '#555'; g.font = '20px sans-serif'; g.fillText(`Beleg für die Steuererklärung · Buchung vom ${fd(m.date)} · ${eur(m.amountCents)}`, 20, cv.height - 16);
  } else {
    // Kein PDF (z. B. CSV-Export): Beleg aus den Buchungsdaten erzeugen
    cv.width = 1200; cv.height = 420; g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
    g.fillStyle = '#111'; g.font = 'bold 34px sans-serif'; g.fillText(`Kontoumsatz – ${m.acct || 'Konto'}`, 40, 60);
    g.font = '26px sans-serif'; g.fillStyle = '#333';
    [['Buchungstag', fd(m.date)], ['Empfänger / Auftraggeber', m.name || ''], ['Verwendungszweck', (m.purpose || '').slice(0, 70)], ['Betrag', eur(m.amountCents)]].forEach(([k, v], i) => { g.fillStyle = '#777'; g.fillText(k, 40, 130 + i * 60); g.fillStyle = '#111'; g.fillText(v, 420, 130 + i * 60); });
    g.fillStyle = '#888'; g.font = '20px sans-serif'; g.fillText('Aus dem Umsatz-Export (CSV) der Bank – Original-Auszug bei der Bank abrufbar.', 40, 395);
    g.strokeStyle = '#e11d48'; g.lineWidth = 4; g.strokeRect(20, 90, 1160, 250);
  }
  const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.85));
  return { blob, found: !!hit };
}
async function cutAllReceipts(y, only, quiet) {
  const items = S.tax.filter(t => t.year === y && !t.noCut && (!only || t.id === only));
  let n = 0, csv = 0, todo = [];
  for (const t of items) for (const id of taxMoneyIds(t)) { const m = byId('money', id); if (m && !S.docs.some(d => d.cutFor === id)) todo.push([t, m]); }
  if (!todo.length) return quiet ? 0 : toast('Alle Belege sind schon ausgeschnitten ✅');
  for (const [t, m] of todo) {
    ++n; if (!quiet) toast(`✂️ ${n}/${todo.length}: ${m.name || ''} ${eur(m.amountCents)}`);
    try {
      const r = await cutReceipt(m);
      const doc = await Store.addDoc(await r.blob.arrayBuffer(), `Auszug ${m.date} ${(m.name || '').replace(/[^\p{L}\p{N} .-]/gu, '').slice(0, 30)} ${amtStr(m.amountCents)}.jpg`, 'image/jpeg', { taxId: t.id, moneyId: m.id });
      doc.cutFor = m.id; if (!r.found) csv++;
    } catch (e) { console.warn(e); }
  }
  Store.changed(); S = Store.state;
  if (!quiet) { toast(`✂️ ${todo.length} Belege gespeichert${csv ? ` (${csv} aus CSV-Daten, kein PDF vorhanden)` : ''} ✅`); route(); }
  return todo.length;
}
function vTaxEdit(id, q) {
  const y = Number(q.get('j')) || new Date().getFullYear();
  const t = id === 'neu' ? { year: y, date: today(), category: 'wk_arbeitsmittel' } : byId('tax', id);
  if (!t) return notFound();
  const back = `#/steuer?j=${t.year}`;
  const files = t.id ? '' : `<div class="field"><span>Beleg</span>
    <div class="row"><label class="btn">📷 Foto aufnehmen<input class="vh" type="file" accept="image/*" capture="environment" data-preview></label>
    <label class="btn">📄 Datei / PDF<input class="vh" type="file" accept="image/*,application/pdf" multiple data-preview></label></div><small class="muted" data-preview-out>Noch keine Datei gewählt.</small></div>`;
  return {
    title: t.id ? 'Steuerbeleg' : 'Neuer Steuerbeleg', back,
    body: taxTxSection(t) + form('tax', t, back, files) + (t.id ? (t.noCut && !S.docs.some(d => d.taxId === t.id) ? '<p class="muted pad small">✅ Für diesen Eintrag sind keine Belege nötig.</p>' : `<details class="card"><summary>📎 Belege (${S.docs.filter(d => d.taxId === t.id).length}) – antippen zum Anzeigen</summary>${docsSection({ taxId: t.id }, S.docs.filter(d => d.taxId === t.id))}</details>`) : ''),
  };
}
// Buchungen hinter einem Steuer-Eintrag: anzeigen, einzeln entfernen, falsche Buchung ganz löschen
function taxTxSection(t) {
  const ids = taxMoneyIds(t);
  const rows = ids.map(id => byId('money', id)).filter(Boolean).sort((a, b) => a.date.localeCompare(b.date));
  if (!rows.length) return '';
  const sum = rows.reduce((s, m) => s - m.amountCents, 0);
  return `<section class="card"><div class="split"><h2>Buchungen (${rows.length})</h2><b>${eur(sum)}</b></div>
    <p class="muted small">Stimmt eine Buchung nicht? „Entfernen“ nimmt sie aus diesem Steuer-Eintrag (Betrag wird neu berechnet). 🗑️ löscht die Buchung ganz.</p>
    <ul class="list">${rows.map(m => `<li><span class="date">${fd(m.date).slice(0, 6)}</span><span class="grow"><b>${esc(m.name || m.category)}</b><small>${esc((m.purpose || '').slice(0, 60))} · ${esc(m.acct || '')}</small></span><span class="amt neg">${eur(m.amountCents)}</span>
      <button class="icon" data-act="taxTxOut" data-tax="${t.id}" data-id="${m.id}" aria-label="Aus Steuer entfernen">✕</button><button class="icon" data-act="taxTxDel" data-tax="${t.id}" data-id="${m.id}" aria-label="Buchung löschen">🗑️</button></li>`).join('')}</ul></section>`;
}
function taxRecalc(t, removeId) {
  const ids = taxMoneyIds(t).filter(id => id !== removeId && byId('money', id));
  const sum = ids.reduce((s, id) => s - byId('money', id).amountCents, 0);
  const notes = (t.notes || '').split('\n').filter(l => { if (!/^\d{4}-\d{2}-\d{2}\s/.test(l)) return true; const m = removeId && byId('money', removeId); return !(m && l.startsWith(m.date) && l.includes((-m.amountCents / 100).toFixed(2).replace('.', ','))); }).join('\n');
  Store.save('tax', { ...t, moneyIds: ids, moneyId: undefined, amountCents: t.fixedCents ? t.amountCents : sum, notes });
}
// alte Einträge haben nur 'moneyId' (eine Buchung), neue 'moneyIds' (Liste) – beides zusammen lesen
function taxMoneyIds(t) { return [...new Set([...(t.moneyIds || []), t.moneyId].filter(Boolean))]; }

function vDocs() {
  const docs = S.docs.filter(d => d.personId !== 'ich' || ichOpen()).sort((a, b) => (b.added || '').localeCompare(a.added || ''));
  return {
    title: 'Dokumente',
    body: `<section class="card"><h2>Neues Dokument</h2><p class="muted">Für Verträge, Schäden oder Steuer am besten direkt dort hochladen – dann ist es verknüpft.</p>${uploadButtons({})}</section>
    <section class="card"><h2>Alle Dokumente (${docs.length})</h2>${docs.length ? `<ul class="list">${docs.map(d => docRow(d, true)).join('')}</ul>` : '<p class="muted">Noch keine Dokumente.</p>'}</section>`,
  };
}

function vSettings() {
  const st = { ok: '✅ Mit Google Drive synchronisiert', syncing: '🔄 Synchronisiere …', auth: '⚠️ Nicht verbunden', error: '⚠️ Fehler beim Synchronisieren', offline: '⚠️ Nicht verbunden' }[Store.status];
  return {
    title: 'Einstellungen', back: '#/mehr',
    body: `<a class="card linkcard" href="#/dokumente">📁 Alle Dokumente ansehen ›</a>
    <section class="card"><h2>Speicher</h2>
      ${Store.demo ? '<p class="warn">Demo-Modus: Daten liegen nur in diesem Browser. Für Google Drive die Client-ID in config.js eintragen (siehe Anleitung).</p>' : `<p>${st}</p><p class="muted small">Deine Daten liegen in Google Drive im Ordner „Mein Leben“ – verschlüsselt. Google kann sie nicht lesen. Tägliche Sicherungen: Unterordner „Sicherungen“ (30 Tage).</p>`}
      <div class="row"><button class="btn" data-act="gconnect">🔄 Jetzt synchronisieren</button></div></section>
    <section class="card"><h2>Google Kalender</h2>
      <p class="muted">Termine, Fristen, Kündigungsfristen und Schaden-Nachfragen stehen automatisch im Kalender <b>„Mein Leben“</b> in deinem Google Kalender – mit Erinnerung. Auf dem iPhone: Einstellungen → Kalender → Accounts → Google hinzufügen, dann erscheint er auch dort.</p>
      <p class="small">${Store.demo ? 'Im Demo-Modus nicht verfügbar.' : Store.calStatus === 'ok' ? '✅ Kalender ist abgeglichen' : Store.calStatus ? '⚠️ ' + esc(Store.calStatus) : 'Wird beim nächsten Abgleich eingerichtet.'}</p>
      <div class="row"><button class="btn primary" data-act="calSync">📅 Jetzt abgleichen</button><button class="btn small" data-act="exportIcs">Kalenderdatei (.ics)</button></div></section>
    <section class="card"><h2>⚡ Automatik</h2><p class="small">Läuft von selbst beim Öffnen: neue Kontoauszüge aus dem Drive-Ordner <b>„Mein Leben/Importieren/Kontoauszüge“</b> und Rechnungen/Fotos aus <b>„Mein Leben/Importieren/Steuerbelege“</b> einlesen, täglich neue Rechnungen in Gmail suchen und die <a href="#/mailordner">E-Mail-Ordner</a> in Drive auffüllen.</p>
      <p class="muted small">${metaGet('driveLast', null) ? `Zuletzt: ${fd(metaGet('driveLast', {}).date)} · ${Object.keys(metaGet('driveImported', {})).length} Dateien eingelesen` : 'Noch nie gelaufen.'}</p>
      <label class="small"><input type="checkbox" data-autotoggle ${localStorage.getItem('lo_auto') !== '0' ? 'checked' : ''}> automatisch prüfen</label>
      <div class="row"><button class="btn primary" data-act="autoRun">⚡ Jetzt prüfen</button></div></section>
    <section class="card"><h2>🔄 App-Version</h2><p class="small">Installiert: <b>v${APP_VER}</b>${window.__newVer > APP_VER ? ` · <b class="pos">neu: v${window.__newVer}</b>` : ''}</p>
      <div class="row"><button class="btn primary" data-act="appUpdate">🔄 Neue Version laden</button></div><p class="muted small">Gilt für die Android-App (APK), iPhone und Browser. Deine Daten bleiben erhalten.</p></section>
    <section class="card"><h2>💾 Backup</h2><p class="muted small">Alle Daten (Verträge, Geld, Steuer, Sparen, Schulden, Verkauf …) als verschlüsselte Datei – z. B. auf USB-Stick oder NAS. Öffnen nur mit deinem Passwort. Dateien/Fotos sind nicht enthalten (die liegen verschlüsselt in Google Drive).</p>
      <div class="row"><button class="btn primary" data-act="backupOut">💾 Backup herunterladen</button><label class="btn">♻️ Backup einspielen<input class="vh" type="file" accept=".enc,application/octet-stream" data-backupin></label></div></section>
    <section class="card"><h2>🔒 App-Sperre</h2><p class="muted small">Sperrt die App, wenn sie ${LOCK_MIN} Minuten im Hintergrund war. Entsperren mit PIN${window.PublicKeyCredential ? ' oder Face-ID/Fingerabdruck' : ''}. Gilt nur für dieses Gerät.</p>
      ${localStorage.getItem('lo_pin') ? `<p class="ok small">✅ Sperre ist aktiv${localStorage.getItem('lo_bio') ? ' (mit Face-ID/Fingerabdruck)' : ''}.</p><div class="row">${window.PublicKeyCredential && !localStorage.getItem('lo_bio') ? '<button class="btn" data-act="bioOn">Face-ID/Fingerabdruck einschalten</button>' : ''}<button class="btn" data-act="lockNow">Jetzt sperren</button><button class="btn danger" data-act="pinOff">Sperre aus</button></div>`
        : `<form class="row" data-pinset><input name="pin" type="password" inputmode="numeric" pattern="[0-9]{4,8}" placeholder="PIN (4–8 Ziffern)" required style="flex:1"><button class="btn primary">Sperre einschalten</button></form>`}</section>
    ${(() => { const n = metaGet('names', {}); return `<form class="card form" data-names><h2>👥 Namen</h2><p class="muted small">Nur verschlüsselt in deinen Daten gespeichert.</p>
      <label class="field"><span>Dein Name</span><input name="ich" value="${esc(n.ich || '')}"></label>
      <label class="field"><span>Ehefrau</span><input name="frau" value="${esc(n.frau || '')}"></label>
      <label class="field"><span>Kind</span><input name="kind" value="${esc(n.kind || '')}"></label>
      <label class="field"><span>Verkaufs-Partner (Kürzel=Name, mit Komma getrennt)</span><input name="partners" value="${esc(salePartners().map(k => k + '=' + (n.partners?.[k] || '')).join(', '))}"></label>
      <button class="btn primary" type="submit">Speichern</button></form>`; })()}
    <form class="card form" data-pw><h2>Passwort ändern</h2>
      <input type="text" name="username" value="lebensordner" autocomplete="username" class="vh" tabindex="-1" aria-hidden="true">
      <label class="field"><span>Aktuelles Passwort</span><input type="password" name="old" autocomplete="current-password" required></label>
      <label class="field"><span>Neues Passwort (mind. 10 Zeichen)</span><input type="password" name="new" autocomplete="new-password" minlength="10" required></label>
      <label class="field"><span>Neues Passwort wiederholen</span><input type="password" name="new2" autocomplete="new-password" minlength="10" required></label>
      <button class="btn primary" type="submit">Passwort ändern</button></form>
    <section class="card"><h2>App installieren</h2><p class="muted small">Android-App (APK) und Anleitung fürs iPhone.</p><a class="btn" href="install.html" target="_blank" rel="noopener">📲 Installationsseite öffnen</a></section>
    <section class="card"><h2>Sicherheit</h2><p class="muted">Ohne dein Passwort kann niemand die Daten lesen – auch Google nicht. <b>Passwort vergessen = Daten weg.</b> Bewahre es im Passwort-Manager auf.</p>
      <button class="btn danger" data-act="logout">Auf diesem Gerät abmelden</button></section>`,
  };
}
function notFound() { return { title: 'Nicht gefunden', back: '#/home', body: '<p class="muted pad">Dieser Eintrag existiert nicht mehr.</p>' }; }

const VIEWS = {
  home: vHome, vertraege: vContracts, vertrag: vContract, 'vertrag-edit': vContractEdit, 'schaden-edit': vClaimEdit,
  fristen: vDeadlines, 'frist-edit': vDeadlineEdit, geld: vMoney, 'geld-edit': vMoneyEdit,
  steuer: vTax, 'steuer-edit': vTaxEdit, regeln: vRules, dokumente: vDocs, einstellungen: vSettings, budget: vBudget, sparen: vSparen, verkauf: vSales, 'verkauf-edit': vSaleEdit, 'gmail-belege': vGmail, mehr: vMore, mailordner: vMailFolders, sortieren: vSort, elster: vElster, schulden: vDebts, person: vPerson, auto: vAuto, ausweise: vIds, ich: vIch, karriere: vKarriere, 'karriere-edit': vKarriereEdit, lebenslauf: vLebenslauf,
};
const TAB_OF = { sparen: 'geld', schulden: 'geld', verkauf: 'geld', vertrag: 'vertraege', 'vertrag-edit': 'vertraege', 'schaden-edit': 'vertraege', 'frist-edit': 'home', fristen: 'home', 'geld-edit': 'geld', regeln: 'geld', 'steuer-edit': 'steuer', sortieren: 'geld', elster: 'steuer', budget: 'geld', 'verkauf-edit': 'geld', 'gmail-belege': 'steuer', person: 'mehr', mailordner: 'mehr', auto: 'mehr', ausweise: 'mehr', einstellungen: 'mehr', ich: 'mehr', karriere: 'mehr', 'karriere-edit': 'mehr', lebenslauf: 'mehr' };

function syncBadge() {
  if (Store.demo) return '<span class="sync demo" title="Demo-Modus">Demo</span>';
  const m = { ok: ['✓', 'Synchronisiert'], syncing: ['⟳', 'Synchronisiere …'], auth: ['⚠ Verbinden', 'Tippen, um mit Google zu verbinden'], error: ['⚠ Fehler', 'Tippen zum Wiederholen'], offline: ['⚠ Verbinden', 'Tippen, um mit Google zu verbinden'] }[Store.status];
  return `<button class="sync s-${Store.status}" data-act="gconnect" title="${m[1]}">${m[0]}</button>`;
}
function route() {
  if (!S) return;
  const [p, qs] = (location.hash.slice(1) || '/home').split('?');
  const parts = p.split('/').filter(Boolean);
  const name = VIEWS[parts[0]] ? parts[0] : 'home';
  const v = PRIVATE_VIEWS.has(name) && !ichOpen() ? vIchLock() : VIEWS[name](parts[1], new URLSearchParams(qs || ''));
  const tab = TAB_OF[name] || name;
  app.innerHTML = `<header class="top">${v.back ? `<a class="icon" href="${v.back}" aria-label="Zurück">‹</a>` : '<span class="logo">📒</span>'}<h1>${esc(v.title)}</h1>${syncBadge()}${v.actions || ''}</header>
    <main>${v.body}</main>
    ${v.fab ? `<a class="fab" href="${v.fab}" aria-label="Neu">＋</a>` : ''}
    <nav class="tabs">${TABS.map(([k, i, l]) => `<a href="#/${k}" class="${k === tab ? 'on' : ''}"><span>${i}</span><small>${l}</small></a>`).join('')}</nav>`;
  if (location.hash !== lastHash) { window.scrollTo(0, 0); lastHash = location.hash; }
  if (v.after) setTimeout(v.after, 0);
}

/* ---------- Anmeldung / Einrichtung ---------- */
function screen(inner) {
  S = null;
  app.innerHTML = `<div class="login"><div class="card"><div class="logo big">📒</div><h1>Mein Leben</h1>${inner}</div></div>`;
}
function showConnect(msg) {
  screen(`<p class="muted">${Store.demo ? '<b>Demo-Modus</b> – Daten bleiben nur in diesem Browser.' : 'Deine Daten liegen verschlüsselt in deinem Google Drive.'}</p>
    ${msg ? `<p class="warn">${esc(msg)}</p>` : ''}
    <button class="btn primary" data-act="gstart">${Store.demo ? 'Demo starten' : '🔐 Mit Google anmelden'}</button>
    ${Store.demo ? '' : '<p class="small" style="margin-top:14px"><a href="#" data-act="gredirect">Klappt nicht? Anmeldung ohne Popup</a></p>'}`);
}
function showSetup() {
  screen(`<p class="muted">Lege dein Passwort fest. Es verschlüsselt alle Daten, bevor sie zu Google gehen. <b>Ohne Passwort sind die Daten verloren</b> – im Passwort-Manager speichern!</p>
    <form class="form" data-login="setup">
      <input type="text" name="username" value="lebensordner" autocomplete="username" class="vh" tabindex="-1" aria-hidden="true">
      <label class="field"><span>Passwort (mind. 10 Zeichen)</span><input type="password" name="pw" required minlength="10" autocomplete="new-password"></label>
      <label class="field"><span>Passwort wiederholen</span><input type="password" name="pw2" required minlength="10" autocomplete="new-password"></label>
      <label class="check"><input type="checkbox" name="remember" checked> Auf diesem Gerät merken</label>
      <button class="btn primary" type="submit">Einrichten</button></form>`);
}
function showUnlock() {
  screen(`<p class="muted">Passwort eingeben, um deine Daten zu entschlüsseln.</p>
    <form class="form" data-login="unlock">
      <input type="text" name="username" value="lebensordner" autocomplete="username" class="vh" tabindex="-1" aria-hidden="true">
      <label class="field"><span>Passwort</span><input type="password" name="pw" required autocomplete="current-password"></label>
      <label class="check"><input type="checkbox" name="remember" checked> Auf diesem Gerät merken</label>
      <button class="btn primary" type="submit">Entsperren</button></form>`);
}
async function startApp() { lastHash = null; reload(); }

/* ---------- Anzeigen / Teilen von Dateien ---------- */
function overlay(html) {
  closeOverlay();
  const o = document.createElement('div');
  o.className = 'overlay';
  o.innerHTML = `<div class="sheet"><button class="icon close" data-act="closeOverlay" aria-label="Schließen">✕</button>${html}</div>`;
  document.body.appendChild(o);
}
function closeOverlay() {
  document.querySelectorAll('.overlay').forEach(o => { o.querySelectorAll('[data-blob]').forEach(x => URL.revokeObjectURL(x.dataset.blob)); o.remove(); });
}
let shareFile = null;
function showFile(blob, name, preview) {
  const url = URL.createObjectURL(blob);
  shareFile = new File([blob], name, { type: blob.type });
  const canShare = !!(navigator.canShare && navigator.canShare({ files: [shareFile] }));
  overlay(`<h2>${esc(name)}</h2>
    ${preview && blob.type.startsWith('image/') ? `<img class="preview" src="${url}" alt="">` : `<p class="muted">${size(blob.size)}</p>`}
    <div class="row" data-blob="${url}">
      ${canShare ? '<button class="btn primary" data-act="shareFile">📤 Öffnen / Teilen / Sichern</button>' : ''}
      <a class="btn ${canShare ? '' : 'primary'}" href="${url}" download="${esc(name)}">⬇️ Herunterladen</a>
      ${blob.type === 'application/pdf' && !canShare ? `<a class="btn" href="${url}" target="_blank" rel="noopener">Im Browser öffnen</a>` : ''}
    </div>`);
}

/* ---------- Steuer-ZIP und Kalender ---------- */
const safeName = s => String(s).replace(/[^\p{L}\p{N}._ -]+/gu, '_').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Datei';
const EXT = { 'application/pdf': '.pdf', 'image/jpeg': '.jpg', 'image/png': '.png', 'image/heic': '.heic', 'image/webp': '.webp' };
async function exportTax(year) {
  const items = S.tax.filter(t => t.year === year).sort((a, b) => (a.category + a.date).localeCompare(b.category + b.date));
  const files = [], rows = [], sums = {};
  const csv = ['﻿Nr;Kategorie;Formular;Datum;Bezeichnung;Betrag;Belege;Notiz'];
  const q = s => `"${String(s ?? '').replace(/"/g, '""')}"`;
  let missing = 0;
  for (const [i, t] of items.entries()) {
    const nr = String(i + 1).padStart(3, '0');
    const [label, formName] = TAX_CATS[t.category] || [t.category, '–'];
    const docs = S.docs.filter(d => d.taxId === t.id);
    const names = [];
    for (const [j, d] of docs.entries()) {
      const ext = (d.title.match(/\.[^.]+$/) || [EXT[d.mime] || ''])[0];
      const name = `${nr}${docs.length > 1 ? '-' + (j + 1) : ''}_${t.date || ''}_${safeName(d.title).replace(/\.[^.]+$/, '')}${ext}`;
      try { files.push({ name: 'Belege/' + name, data: await Store.docBytes(d) }); names.push(name); } catch { missing++; }
    }
    sums[formName] = (sums[formName] || 0) + t.amountCents;
    csv.push([nr, q(label), q(formName), fd(t.date), q(t.title), (t.amountCents / 100).toFixed(2).replace('.', ','), q(names.join(', ')), q(t.notes)].join(';'));
    rows.push(`<tr><td>${nr}</td><td>${esc(label)}<br><small>${esc(formName)}</small></td><td>${fd(t.date)}</td><td>${esc(t.title)}${t.notes ? `<br><small>${esc(t.notes)}</small>` : ''}</td><td class="r">${eur(t.amountCents)}</td><td>${names.map(esc).join('<br>')}</td></tr>`);
  }
  const total = items.reduce((s, t) => s + t.amountCents, 0);
  const html = `<!doctype html><html lang="de"><meta charset="utf-8"><title>Steuer ${year} – Belegübersicht</title>
<style>body{font:14px system-ui,sans-serif;margin:24px;color:#111}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:6px;vertical-align:top;text-align:left}.r{text-align:right;white-space:nowrap}small{color:#555}h1{font-size:20px}</style>
<h1>Steuererklärung ${year} – Belegübersicht</h1><p>Erstellt am ${fd(today())} mit Mein Leben. Keine Steuerberatung – Beträge und Zuordnung bitte in ELSTER prüfen.</p>
<h2>Summen nach Formular</h2><table>${Object.entries(sums).map(([f, s]) => `<tr><td>${esc(f)}</td><td class="r">${eur(s)}</td></tr>`).join('')}<tr><th>Gesamt</th><th class="r">${eur(total)}</th></tr></table>
<h2>Einzelne Belege</h2><table><tr><th>Nr</th><th>Kategorie</th><th>Datum</th><th>Bezeichnung</th><th>Betrag</th><th>Datei</th></tr>${rows.join('')}</table></html>`;
  for (const d of S.docs.filter(x => x.kind === 'kontoauszug' && Number(x.year) === year)) {
    try { files.push({ name: 'Kontoauszuege/' + safeName(d.title), data: await Store.docBytes(d) }); } catch { missing++; }
  }
  files.unshift({ name: `Uebersicht-${year}.html`, data: enc8.encode(html) }, { name: `Uebersicht-${year}.csv`, data: enc8.encode(csv.join('\r\n')) });
  if (missing) toast(`${missing} Datei(en) konnten nicht geladen werden (mit Google verbinden?)`, true);
  showFile(makeZip(files), `Steuer-${year}-Belege.zip`, false);
}
function calendarEvents() {
  const ev = [];
  for (const d of S.deadlines) if (!d.done && d.due) ev.push({ uid: `frist-${d.id}`, date: d.due, title: d.title, desc: d.notes, alarmDays: d.remindDays || 0 });
  for (const c of S.contracts) { const n = nextNotice(c); if (n && !(c.noticeDone || '').startsWith(n)) ev.push({ uid: `kuendigung-${c.id}`, date: n, title: `Kündigungsfrist: ${c.name}`, desc: `${typeLabel(c)} · ${c.company} ${c.policyNumber}`.trim(), alarmDays: 14 }); }
  for (const c of S.claims) if (c.status !== 'erledigt' && c.followUp) ev.push({ uid: `schaden-${c.id}`, date: c.followUp, title: `Schaden nachfragen: ${c.title}`, desc: c.claimNumber ? `Schadennummer ${c.claimNumber}` : '', alarmDays: 0 });
  for (const d of metaGet('idDocs', [])) if (d.until) { const r = addDays(d.until, -90); ev.push({ uid: `ausweis-${d.id}`, date: r < today() ? d.until : r, title: `🪪 ${d.type} (${d.person}) läuft ab am ${fd(d.until)}`, desc: 'Rechtzeitig neu beantragen (Termin im Bürgerbüro).', alarmDays: 7 }); }
  for (const x of metaGet('impf', [])) if (x.next) ev.push({ uid: `impf-${x.id}`, date: x.next, title: `💉 Auffrischung: ${x.name}`, desc: x.product || '', alarmDays: 14 });
  // erledigte Termine auch aus dem Kalender löschen (egal auf welchem Gerät sie angelegt wurden)
  ev.remove = [...S.deadlines.filter(d => d.done).map(d => `frist-${d.id}`), ...S.claims.filter(c => c.status === 'erledigt').map(c => `schaden-${c.id}`), ...S.contracts.filter(c => ended(c) || c.noticeDone).map(c => `kuendigung-${c.id}`)];
  // Monatliche Erinnerung: Kontoauszüge hochladen (nächste 12 Monate, jeweils am 3.)
  const d0 = new Date(); for (let i = 1; i <= 12; i++) { const d = new Date(d0.getFullYear(), d0.getMonth() + i, 3); const ym = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; ev.push({ uid: `auszug-${ym}`, date: `${ym}-03`, title: '📥 Kontoauszüge hochladen (Mein Leben)', desc: 'PSD Bank, C24, PayPal, Commerzbank – CSV oder PDF des Vormonats in „Mein Leben → Geld → Kontoauszug“ hochladen.', alarmDays: 0 }); }
  return ev;
}
function exportIcs() {
  const ev = [];
  for (const d of S.deadlines) if (!d.done && d.due) ev.push({ uid: `frist-${d.id}`, date: d.due, title: d.title, desc: d.notes, alarmDays: d.remindDays || 0 });
  for (const c of S.contracts) { const n = nextNotice(c); if (n) ev.push({ uid: `kuendigung-${c.id}-${n}`, date: n, title: `Kündigungsfrist: ${c.name}`, desc: `${c.company} ${c.policyNumber}`.trim(), alarmDays: 14 }); }
  for (const c of S.claims) if (c.status !== 'erledigt' && c.followUp) ev.push({ uid: `schaden-${c.id}-${c.followUp}`, date: c.followUp, title: `Schaden nachfragen: ${c.title}`, desc: c.claimNumber ? `Schadennummer ${c.claimNumber}` : '', alarmDays: 0 });
  if (!ev.length) return toast('Keine offenen Termine zum Exportieren');
  showFile(makeIcs(ev), 'MeinLeben-Fristen.ics', false);
}

/* ---------- Ereignisse ---------- */
// Google-Zugang läuft nach 1 Stunde ab. Beim ersten Tippen irgendwo in der App still neu verbinden
// (Google erlaubt das nur nach einem Tippen) – kein extra Klick auf „Verbinden“ nötig.
function autoReconnect() {
  if (!localStorage.getItem('lo_gconsent') || Store.demo) return;
  const h = e => {
    if (e.target.closest?.('[data-act="gconnect"],[data-act="gstart"],input,textarea,select')) return;
    document.removeEventListener('pointerdown', h, true);
    if (Store.B.connected()) return;
    Store.connect().then(() => Store.sync()).catch(() => Store.setStatus('auth'));
  };
  document.addEventListener('pointerdown', h, true);
}
setInterval(() => { if (Store.unlocked && !Store.demo && !Store.B.connected() && Store.status !== 'auth') { Store.setStatus('auth'); autoReconnect(); } }, 60000);
async function afterConnect() {
  const hasKey = await Store.openDrive();
  if (!hasKey) return showSetup();
  if (Store.unlocked) { await Store.sync(); return startApp(); }
  showUnlock();
}
document.addEventListener('submit', async e => {
  const f = e.target;
  if (f.dataset.form === 'sales' && f.dataset.id === '') { /* neu: nach dem Speichern direkt zu Fotos */ setTimeout(() => { const n = S.sales[S.sales.length - 1]; if (n) go('#/verkauf-edit/' + n.id); }, 50); }
  if (f.dataset.pinset !== undefined) { e.preventDefault(); await setPin(new FormData(f).get('pin')); toast('App-Sperre aktiv 🔒'); route(); return; }
  if (f.dataset.unlockpin !== undefined) { e.preventDefault(); if (await checkPin(new FormData(f).get('pin'))) unlockApp(); else { toast('Falsche PIN', true); f.reset(); } return; }
  if (f.dataset.ichlock !== undefined) {
    e.preventDefault(); const d = Object.fromEntries(new FormData(f)), L = metaGet('ichLock', null);
    if (f.dataset.ichlock === 'set') { if (d.pin !== d.pin2) return toast('Codes sind nicht gleich', true); const salt = rid(); Store.save('meta', { id: 'ichLock', value: { salt, hash: await sha(salt + d.pin) } }); S = Store.state; }
    else if (!L || await sha(L.salt + d.pin) !== L.hash) return toast('Falscher Code', true);
    ichOpenUntil = Date.now() + 10 * 60e3; route(); return;
  }
  if (f.dataset.kitem !== undefined) {
    e.preventDefault(); const d = Object.fromEntries(new FormData(f)); const l = [...metaGet('karriere', [])], id = f.dataset.kitem || rid();
    const k = { ...(l.find(x => x.id === id) || {}), id, type: d.type, title: d.title.trim(), org: d.org.trim(), place: d.place.trim(), from: d.from, to: d.to, date: d.date, grade: d.grade.trim(), tasks: d.tasks, inCv: !!d.inCv };
    Store.save('meta', { id: 'karriere', value: [...l.filter(x => x.id !== id), k] }); S = Store.state; cvAutoUpdate(); toast('Gespeichert – Lebenslauf wird aktualisiert'); go(f.dataset.kitem ? '#/karriere' : '#/karriere-edit/' + id); return;
  }
  if (f.dataset.cv !== undefined) { e.preventDefault(); Store.save('meta', { id: 'cv', value: { ...metaGet('cv', {}), ...Object.fromEntries(new FormData(f)) } }); S = Store.state; cvAutoUpdate(); toast('Gespeichert'); go('#/karriere'); return; }
  if (f.dataset.health !== undefined) { e.preventDefault(); Store.save('meta', { id: 'health', value: { ...metaGet('health', {}), ...Object.fromEntries(new FormData(f)) } }); S = Store.state; toast('Gespeichert'); route(); return; }
  if (f.dataset.impf !== undefined) { e.preventDefault(); const d = Object.fromEntries(new FormData(f)); Store.save('meta', { id: 'impf', value: [...metaGet('impf', []), { id: rid(), name: d.name.trim(), product: d.product.trim(), date: d.date, next: d.next || '' }] }); S = Store.state; toast(d.next ? 'Gespeichert – Erinnerung im Kalender' : 'Gespeichert'); route(); return; }
  if (f.dataset.names !== undefined) {
    e.preventDefault(); const d = Object.fromEntries(new FormData(f)); const partners = {};
    for (const part of String(d.partners || '').split(',')) { const [k, v] = part.split('=').map(x => (x || '').trim()); if (k) partners[k.toUpperCase()] = v || ''; }
    Store.save('meta', { id: 'names', value: { ich: String(d.ich || '').trim(), frau: String(d.frau || '').trim(), kind: String(d.kind || '').trim(), partners } });
    if (Object.keys(partners).length) Store.save('meta', { id: 'salePartners', value: Object.keys(partners) });
    S = Store.state; toast('Gespeichert'); route(); return;
  }
  if (f.dataset.plog !== undefined) {
    e.preventDefault(); const d = Object.fromEntries(new FormData(f)); const id = 'person-' + f.dataset.plog, l = [...metaGet(id, [])];
    l.push({ id: rid(), date: d.date || today(), kind: d.kind, title: String(d.title || '').trim(), note: String(d.note || '') });
    Store.save('meta', { id, value: l }); if (d.next) Store.save('deadlines', { title: `${f.dataset.plog === 'yanis' ? nm('kind', 'Kind') : f.dataset.plog}: ${d.title}`, due: d.next, remindDays: 2, done: false, notes: d.note || '' });
    S = Store.state; toast('Gespeichert'); route(); return;
  }
  if (f.dataset.autoinfo !== undefined) {
    e.preventDefault(); const d = Object.fromEntries(new FormData(f)); const v = { ...metaGet('auto', {}), ...d };
    Store.save('meta', { id: 'auto', value: v });
    const dl = (t, due, n) => { if (!due) return; const ex = S.deadlines.find(x => x.title === t); Store.save('deadlines', { ...(ex || {}), title: t, due, remindDays: 14, done: false, notes: n }); };
    dl('🚗 TÜV / HU fällig', v.tuev, `${v.car || 'Auto'} ${v.plate || ''}`); dl('🛞 Reifenwechsel', v.tires, 'Winter-/Sommerreifen'); dl('🔧 Inspektion', v.service, '');
    S = Store.state; toast('Gespeichert – Termine im Kalender'); route(); return;
  }
  if (f.dataset.autolog !== undefined) {
    e.preventDefault(); const d = Object.fromEntries(new FormData(f)); const l = [...metaGet('autoLog', [])];
    l.push({ id: rid(), date: d.date || today(), kind: d.kind, km: Number(d.km) || 0, cents: Math.abs(parseEuro(String(d.cost || '0'))) || 0, note: d.note || '' });
    Store.save('meta', { id: 'autoLog', value: l }); S = Store.state; toast('Eingetragen'); route(); return;
  }
  if (f.dataset.iddoc !== undefined) {
    e.preventDefault(); const d = Object.fromEntries(new FormData(f)); const l = [...metaGet('idDocs', [])];
    const x = { id: f.dataset.iddoc || rid(), type: d.type, person: d.person, until: d.until, note: d.note || '' };
    const i = l.findIndex(y => y.id === x.id); if (i >= 0) l[i] = x; else l.push(x);
    Store.save('meta', { id: 'idDocs', value: l }); S = Store.state; toast('Gespeichert – Erinnerung 3 Monate vorher im Kalender'); go('#/ausweise'); return;
  }
  if (f.dataset.mailrule2 !== undefined) {
    e.preventDefault();
    const d = new FormData(f), name = String(d.get('name') || '').trim(), q0 = String(d.get('q') || '').trim(); if (!name || !q0) return;
    const list = [...metaGet('mailFolders', []), { id: rid(), name, q: q0.includes('@') ? `from:${q0} OR to:${q0}` : q0, path: ['Rechnungen & E-Mails', name] }];
    Store.save('meta', { id: 'mailFolders', value: list }); S = Store.state; route(); return;
  }
  if (f.dataset.mailrule !== undefined) {
    e.preventDefault();
    const who = String(new FormData(f).get('who') || '').trim(); if (!who) return;
    const c = byId('claims', f.dataset.mailrule), list = [...metaGet('mailFolders', [])];
    list.push({ id: rid(), name: `E-Mails ${who}`, q: who.includes('@') ? `from:${who} OR to:${who}` : `"${who}"`, path: ['Schäden', c.title.slice(0, 60), `E-Mails ${who}`], claimId: c.id });
    Store.save('meta', { id: 'mailFolders', value: list }); S = Store.state; toast('Ordner angelegt – E-Mails werden gesammelt …');
    try { await mailFoldersSync(false); toast('Fertig ✅'); } catch (err) { toast(err.message, true); }
    route(); return;
  }
  if (f.dataset.debt !== undefined) {
    e.preventDefault();
    const d = new FormData(f), list = [...metaGet('debts', [])];
    const x = { id: f.dataset.debt || rid(), person: String(d.get('person') || '').trim(), dir: d.get('dir') === 'mir' ? 'mir' : 'ich', amount: Math.abs(parseEuro(String(d.get('amount') || '0'))) || 0, date: String(d.get('date') || today()), due: String(d.get('due') || ''), note: String(d.get('note') || ''), rate: Math.abs(parseEuro(String(d.get('rate') || '0'))) || 0, rateStart: String(d.get('rateStart') || '') };
    if (!x.person || !x.amount) return toast('Person und Betrag eingeben', true);
    const i = list.findIndex(y => y.id === x.id); if (i >= 0) list[i] = { ...list[i], ...x }; else list.push({ ...x, pays: [] });
    Store.save('meta', { id: 'debts', value: list }); S = Store.state; toast('Gespeichert'); go('#/schulden'); return;
  }
  if (f.dataset.debtpay !== undefined) {
    e.preventDefault();
    const c = parseEuro(String(new FormData(f).get('amt') || '')); if (Number.isNaN(c) || !c) return toast('Betrag eingeben', true);
    const list = metaGet('debts', []).map(x => x.id === f.dataset.debtpay ? { ...x, pays: [...(x.pays || []), { d: today(), c: Math.abs(c) }] } : x);
    Store.save('meta', { id: 'debts', value: list }); S = Store.state; toast('Zahlung erfasst ✅'); route(); return;
  }
  if (f.dataset.goal !== undefined) {
    e.preventDefault();
    const d = new FormData(f), goals = [...metaGet('goals', [])];
    const g = { id: f.dataset.goal || rid(), name: String(d.get('name') || 'Sparziel').trim(), target: Math.abs(parseEuro(String(d.get('target') || '0'))) || 0, monthly: Math.abs(parseEuro(String(d.get('monthly') || '0'))) || 0, until: String(d.get('until') || ''), icon: String(d.get('icon') || '🎯'), konto: String(d.get('konto') || '').trim() };
    const i = goals.findIndex(x => x.id === g.id); if (i >= 0) goals[i] = { ...goals[i], ...g }; else goals.push({ ...g, saved: 0, log: [] });
    Store.save('meta', { id: 'goals', value: goals }); S = Store.state; toast('Sparziel gespeichert'); go('#/sparen'); return;
  }
  if (f.dataset.deposit !== undefined) {
    e.preventDefault();
    const c = parseEuro(String(new FormData(f).get('amt') || '')); if (Number.isNaN(c) || !c) return toast('Betrag eingeben', true);
    const goals = metaGet('goals', []).map(g => g.id === f.dataset.deposit ? { ...g, saved: (g.saved || 0) + c, log: [...(g.log || []), { d: today(), c }].slice(-50) } : g);
    Store.save('meta', { id: 'goals', value: goals }); S = Store.state; toast(c > 0 ? 'Eingezahlt 🐷' : 'Entnommen'); route(); return;
  }
  if (f.dataset.taxnotes !== undefined) {
    e.preventDefault();
    Store.save('meta', { id: 'taxNotes' + f.dataset.taxnotes, value: String(new FormData(f).get('n') || '') }); S = Store.state; toast('Notiz gespeichert'); return;
  }
  if (f.dataset.budget !== undefined) {
    e.preventDefault();
    const v = {}; for (const [k, val] of new FormData(f)) { const c = parseEuro(String(val)); if (val && !Number.isNaN(c) && c > 0) v[k] = Math.abs(c); }
    Store.save('meta', { id: 'budgets', value: v }); S = Store.state; toast('Budget gespeichert'); route(); return;
  }
  if (f.dataset.elster !== undefined) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(f)); const v = {}; for (const k in d) v[k] = Number(String(d[k]).replace(',', '.')) || 0;
    Store.save('meta', { id: 'elster' + f.dataset.elster, value: v }); applyElster(Number(f.dataset.elster), v); S = Store.state; toast('Gespeichert – Fahrten & Homeoffice neu berechnet'); route(); return;
  }
  if (f.dataset.msearch !== undefined) {
    e.preventDefault();
    const h = location.hash.split('?'), p = new URLSearchParams(h[1] || '');
    const v = new FormData(f).get('q'); v ? p.set('q', v) : p.delete('q');
    go(h[0] + '?' + p.toString()); return;
  }
  if (f.dataset.login) {
    e.preventDefault();
    const d = new FormData(f), btn = f.querySelector('[type=submit]');
    try {
      btn.disabled = true; btn.textContent = 'Bitte warten …';
      if (f.dataset.login === 'setup') {
        if (d.get('pw') !== d.get('pw2')) throw new Error('Passwörter stimmen nicht überein');
        await Store.setup(d.get('pw'), d.get('remember') === 'on');
      } else await Store.unlock(d.get('pw'), d.get('remember') === 'on');
      startApp();
    } catch (err) {
      toast(err.needAuth ? 'Google-Verbindung abgelaufen – bitte neu anmelden' : err.message, true);
      if (err.needAuth) return showConnect();
      btn.disabled = false; btn.textContent = f.dataset.login === 'setup' ? 'Einrichten' : 'Entsperren';
    }
    return;
  }
  if (f.dataset.pw !== undefined) {
    e.preventDefault();
    const d = new FormData(f);
    try {
      if (d.get('new') !== d.get('new2')) throw new Error('Neue Passwörter stimmen nicht überein');
      await Store.changePassword(d.get('old'), d.get('new'));
      f.reset(); toast('Passwort geändert');
    } catch (err) { toast(err.message, true); }
    return;
  }
  if (!f.dataset.form) return;
  e.preventDefault();
  const col = f.dataset.form, id = f.dataset.id;
  const btn = f.querySelector('[type=submit]');
  try {
    btn.disabled = true;
    const item = readForm(f, SPECS[col]());
    if (col === 'money') {
      const isIn = f.elements.typ?.value === 'in';
      item.amountCents = Math.abs(item.amountCents) * (isIn ? 1 : -1);
      if (!item.amountCents) throw new Error('Bitte einen Betrag eingeben');
    }
    if (col === 'tax' && !item.year) item.year = new Date().getFullYear();
    if (col === 'deadlines' && item.remindDays === null) item.remindDays = 0;
    if (col === 'contracts') item.category = CONTRACT_TYPES[item.type]?.[1] || 'sonstiges';
    const old = id ? byId(col, id) : null;
    const saved = Store.save(col, id ? { ...old, ...item, id } : item);
    if (col === 'sales' && saved.status === 'verkauft' && !saved.soldCents && saved.priceCents) { saved.soldCents = saved.priceCents; saved.soldDate ||= today(); Store.save('sales', saved); }
    if (col === 'sales' && saved.status === 'verkauft' && saved.cash && saved.soldCents && !saved.moneyId) {
      const m = Store.save('money', { date: saved.soldDate || today(), amountCents: saved.soldCents, category: 'Verkauf', note: saved.title.slice(0, 80), name: saved.buyer || 'Barverkauf', purpose: saved.title, acct: 'Bargeld', src: 'bar' });
      Store.save('sales', { ...saved, moneyId: m.id }); toast('Barverkauf unter Geld → Bargeld gebucht');
    }
    if (col === 'money' && old?.name && old.category !== item.category) {
      upsertRule(old.name, item.category);
      const same = S.money.filter(x => x.id !== id && x.name && nk(x.name) === nk(old.name) && x.category !== item.category && (x.amountCents > 0) === (item.amountCents > 0));
      if (same.length && confirm(`Auch die anderen ${same.length} Buchungen von „${old.name}“ auf „${item.category}“ setzen?`)) {
        const now = Date.now();
        for (const x of same) { x.category = item.category; x.u = now; }
        Store.changed();
      }
      toast(`Gemerkt: ${old.name} → ${item.category}`);
    }
    if (col === 'tax' && !id) {
      const files = [...f.querySelectorAll('input[type=file]')].flatMap(i => [...i.files]);
      if (files.length) await uploadFiles(files, { taxId: saved.id });
    }
    if (!(col === 'money' && old?.name && old.category !== item.category)) toast('Gespeichert');
    S = Store.state;
    let back = f.dataset.back;
    if (col === 'money') back = `#/geld?m=${(item.date || today()).slice(0, 7)}`;
    if (col === 'tax') back = `#/steuer?j=${item.year}`;
    if (col === 'claims' && !id) back = `#/schaden-edit/${saved.id}`;
    go(back);
  } catch (err) { toast(err.message, true); btn.disabled = false; }
});

document.addEventListener('change', async e => {
  const inp = e.target;
  if (inp.dataset.sortsel !== undefined && inp.value) return sortApply(inp.dataset.ids.split(','), inp.dataset.name, inp.value);
  if (inp.dataset.marketshot !== undefined && inp.files?.length) {
    const files = [...inp.files], id = inp.dataset.marketshot; inp.value = '';
    try {
      let all = [];
      for (const [i, f] of files.entries()) { toast(`Lese Screenshot ${i + 1}/${files.length} …`); all = all.concat(parseSoldPrices(await ocrText(await shrink(f)))); }
      if (all.length < 2) throw new Error('Keine Preise erkannt – bitte Screenshot der eBay-Liste „Verkaufte Artikel“ nehmen.');
      const x = byId('sales', id); Store.save('sales', { ...x, market: { n: all.length, med: median(all), min: Math.min(...all), max: Math.max(...all), date: today() } });
      S = Store.state; toast(`${all.length} verkaufte Preise erkannt, Mitte ${eur(median(all))}`); route();
    } catch (err) { toast(err.message, true); }
    return;
  }
  if (inp.dataset.taxnote !== undefined) {
    const t = byId('tax', inp.dataset.taxnote), v = inp.value.trim(), rest = (t.notes || '').replace(/^📝 [^\n]*\n?/, '');
    const nc = v && NOTE_CATS.find(([re]) => re.test(v));
    Store.save('tax', { ...t, notes: (v ? `📝 ${v}\n` : '') + rest, ...(nc && t.category === 'sonstiges' ? { category: nc[1] } : {}) }); S = Store.state; toast('Notiz gespeichert'); return;
  }
  if (inp.dataset.autotoggle !== undefined) { localStorage.setItem('lo_auto', inp.checked ? '1' : '0'); return; }
  if (inp.dataset.sortrule !== undefined) { localStorage.setItem('lo_sortrule', inp.checked ? '1' : '0'); return; }
  if (inp.dataset.upload !== undefined && inp.files?.length) {
    try { await uploadFiles([...inp.files], new URLSearchParams(inp.dataset.upload)); reload(); }
    catch (err) { toast(err.message, true); }
    inp.value = '';
  }
  if (inp.dataset.backupin !== undefined && inp.files?.length) {
    const file = inp.files[0]; inp.value = '';
    try {
      const st = JSON.parse(new TextDecoder().decode(await aesDecrypt(Store.dek, new Uint8Array(await file.arrayBuffer()))));
      if (!confirm('Backup einspielen? Es wird mit den aktuellen Daten zusammengeführt (nichts geht verloren).')) return;
      Store.state = normState(merge(Store.state, normState(st))); Store.changed(); S = Store.state; toast('Backup eingespielt ✅'); route();
    } catch { toast('Backup konnte nicht gelesen werden (anderes Passwort?)', true); }
    return;
  }
  if (inp.dataset.saleshot !== undefined && inp.files?.length) {
    const files = [...inp.files]; inp.value = '';
    try { await saleFromShots(files); } catch (err) { toast(err.message, true); }
    return;
  }
  if (inp.dataset.preview !== undefined) {
    const all = [...inp.form.querySelectorAll('input[data-preview]')].flatMap(i => [...i.files]);
    inp.form.querySelector('[data-preview-out]').textContent = all.length ? '✅ ' + all.map(f => f.name || 'Foto').join(', ') : 'Noch keine Datei gewählt.';
  }
  if (inp.dataset.act === 'toggleDeadline') {
    const d = byId('deadlines', inp.dataset.id);
    Store.save('deadlines', { ...d, done: inp.checked }); reload();
  }
});

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]');
  if (!b || b.dataset.act === 'toggleDeadline') return;
  e.preventDefault();
  const a = b.dataset.act;
  try {
    if (a === 'gstart' || a === 'gconnect') {
      // Popup muss direkt im Tippen geöffnet werden – deshalb kein await davor
      const p = Store.B.connected() ? Promise.resolve() : Store.connect();
      await p;
      if (a === 'gstart' || !Store.unlocked) return afterConnect();
      if (!Store.ids.root) await Store.openDrive();
      await Store.sync(); toast('Synchronisiert');
    } else if (a === 'gredirect') { Store.B.connectRedirect(); }
    else if (a === 'reload') { location.reload(); }
    else if (a === 'openDoc') {
      const d = byId('docs', b.dataset.id);
      toast('Öffne …');
      const bytes = await Store.docBytes(d);
      document.querySelectorAll('.toast').forEach(x => x.remove());
      showFile(new Blob([bytes], { type: d.mime }), d.title, true);
    } else if (a === 'shareFile') {
      try { await navigator.share({ files: [shareFile], title: shareFile.name }); }
      catch (err) { if (err.name !== 'AbortError') toast('Teilen nicht möglich – bitte „Herunterladen“ nutzen', true); }
    } else if (a === 'closeOverlay') { closeOverlay(); }
    else if (a === 'exportTax') { toast('Erstelle ZIP …'); await exportTax(Number(b.dataset.year)); }
    else if (a === 'exportIcs') { exportIcs(); }
    else if (a === 'calSync') {
      if (!Store.B.connected()) await Store.connect();
      if (!Store.B.calOk && !Store.demo) { toast('Bitte bei Google den Kalender-Zugriff erlauben', true); localStorage.removeItem('lo_gconsent'); await Store.connect(); }
      toast('Gleiche Kalender ab …'); await Store.syncCalendar(calendarEvents());
      toast(Store.calStatus === 'ok' ? 'Kalender abgeglichen ✅' : 'Kalender: ' + Store.calStatus, Store.calStatus !== 'ok'); route();
    }
    else if (a === 'taxAccept') { const m = byId('money', b.dataset.id); linkTax([[m, b.dataset.cat]]); toast('In Steuer übernommen'); reload(); }
    else if (a === 'taxAcceptAll') { const sg = taxSuggestions(Number(b.dataset.year)); linkTax(sg); toast(`${sg.length} Einträge in Steuer übernommen`); reload(); }
    else if (a === 'taxSkip') { const m = byId('money', b.dataset.id); Store.save('money', { ...m, taxSkip: true }); reload(); }
    else if (a === 'moneyToTax') {
      const m = byId('money', b.dataset.id);
      const cat = suggestTax({ name: m.name || m.note || '', purpose: m.purpose || '', text: '', amountCents: m.amountCents }, S.contracts) || 'sonstiges';
      const [t] = linkTax([[m, cat]]);
      toast('In Steuer eingetragen – Kategorie prüfen und Beleg anhängen'); S = Store.state; go(`#/steuer-edit/${t.id}`);
    }
    else if (a === 'taxTxOut' || a === 'taxTxDel') {
      const t = byId('tax', b.dataset.tax), id = b.dataset.id;
      if (a === 'taxTxDel' && !confirm('Diese Buchung ganz löschen (auch unter Geld)?')) return;
      taxRecalc(t, id);
      if (a === 'taxTxDel') Store.remove('money', id);
      S = Store.state; toast(a === 'taxTxDel' ? 'Buchung gelöscht' : 'Aus Steuer entfernt'); route();
    }
    else if (a === 'applyRules') {
      const now = Date.now(); let n = 0;
      for (const m of Store.state.money) {
        if (m.xfer && /^Umbuchung/.test(m.category || '')) continue;
        const s = suggestCategory({ name: m.name || m.note || '', purpose: m.purpose || '', text: '', amountCents: m.amountCents }, Store.state.rules, Store.state.contracts);
        if (s.category && s.category !== m.category && (s.why || /^Sonstig/.test(m.category || ''))) { m.category = s.category; if (/^Umbuchung/.test(s.category)) m.xfer = true; m.u = now; n++; }
      }
      Store.changed(); S = Store.state; toast(`${n} Buchungen neu einsortiert`); route();
    }
    else if (a === 'saleText') {
      const x = byId('sales', b.dataset.id), txt = saleText(x, b.dataset.plat || 'ka');
      try { await navigator.clipboard.writeText(txt); toast('Anzeigentext kopiert 📋'); } catch { prompt('Text kopieren:', txt); }
    }
    else if (a === 'backupOut') {
      const enc = await Store.encState();
      showFile(new Blob([enc], { type: 'application/octet-stream' }), `MeinLeben-Backup-${today()}.enc`, false);
    }
    else if (a === 'yearPdf') { b.disabled = true; try { await yearPdf(Number(b.dataset.year)); } catch (err) { toast(err.message, true); } b.disabled = false; }
    else if (a === 'pinOff') { if (!confirm('App-Sperre ausschalten?')) return; localStorage.removeItem('lo_pin'); localStorage.removeItem('lo_bio'); route(); }
    else if (a === 'lockNow') { lockApp(); }
    else if (a === 'bioOn') { try { await bioRegister(); toast('Face-ID/Fingerabdruck aktiv'); route(); } catch (err) { toast('Nicht möglich: ' + err.message, true); } }
    else if (a === 'bioUnlock') { try { if (await bioCheck()) unlockApp(); } catch { toast('Nicht erkannt – PIN nutzen', true); } }
    else if (a === 'delMeta') {
      if (!confirm('Löschen?')) return; const id = b.dataset.meta; Store.save('meta', { id, value: metaGet(id, []).filter(x => x.id !== b.dataset.id) }); S = Store.state; route();
    }
    else if (a === 'delDebt') {
      if (!confirm('Eintrag löschen?')) return;
      Store.save('meta', { id: 'debts', value: metaGet('debts', []).filter(x => x.id !== b.dataset.id) }); S = Store.state; route();
    }
    else if (a === 'taxPdf') {
      b.disabled = true; try { await taxPdf(Number(b.dataset.year), b.dataset.form); } catch (err) { toast('PDF: ' + err.message, true); } b.disabled = false;
    }
    else if (a === 'partnerPay') {
      const p = b.dataset.p; if (!confirm(`Alles an ${pName(p)} als bezahlt markieren?`)) return;
      for (const x of Store.state.sales) if (x.partner === p && x.status === 'verkauft' && !x.partnerPaid) Store.save('sales', { ...x, partnerPaid: true });
      S = Store.state; toast(`${pName(p)}: bezahlt ✅`); route();
    }
    else if (a === 'gmConnect') {
      try { await Store.B.gmailConnect(true); toast('Gmail verbunden'); await gmailSearch(); } catch (err) { toast(err.message, true); }
    }
    else if (a === 'gmSearch') { await gmailSearch(); }
    else if (a === 'cvPdf' || a === 'cvAll' || a === 'docsPdf') {
      b.disabled = true; toast('Erstelle PDF …');
      try {
        let doc, name;
        if (a === 'docsPdf') { const { PDFDocument } = await pdfLib(); doc = await PDFDocument.create(); const ds = b.dataset.ktype ? kDocsSorted([b.dataset.ktype]) : S.docs.filter(d => d.personId === 'ich' && b.dataset.kinds.split(',').includes(d.kind)); await docsIntoPdf(doc, ds); name = `${b.dataset.name || 'Unterlagen'}.pdf`; }
        else { doc = await cvPdfBytes(); name = 'Lebenslauf.pdf'; if (a === 'cvAll') { await docsIntoPdf(doc, kDocsSorted(kOrder)); name = 'Bewerbungsunterlagen.pdf'; } }
        const bytes = await doc.save(); showFile(new Blob([bytes], { type: 'application/pdf' }), name.replace(/[^\wäöüÄÖÜß .&-]/g, ''), false);
        if (a !== 'docsPdf') saveKarrierePdf(name, bytes).catch(() => {});
      } finally { b.disabled = false; }
    }
    else if (a === 'kDel') { if (confirm('Eintrag löschen? Die Nachweise bleiben unter Dokumente.')) { Store.save('meta', { id: 'karriere', value: metaGet('karriere', []).filter(x => x.id !== b.dataset.id) }); S = Store.state; cvAutoUpdate(); go('#/karriere'); } }
    else if (a === 'impfDel') { Store.save('meta', { id: 'impf', value: metaGet('impf', []).filter(x => x.id !== b.dataset.id) }); S = Store.state; route(); }
    else if (a === 'gmPriv' || a === 'gmPrivRest') {
      const pv = { ...metaGet('gmailPrivate', {}) }, rows = gmailDraft.rows;
      const pick = a === 'gmPriv' ? [rows[Number(b.dataset.i)]] : rows.filter((r, i) => !r.done && !r.priv && !document.querySelector(`[data-gmi="${i}"]`)?.checked);
      for (const r of pick.filter(Boolean)) { const k = r.id + '/' + r.file; r.priv = a === 'gmPriv' ? !r.priv : true; if (r.priv) { pv[k] = 1; r.sel = false; } else delete pv[k]; }
      Store.save('meta', { id: 'gmailPrivate', value: pv }); Store.save('meta', { id: 'gmailNew', value: { ...metaGet('gmailNew', {}), n: gmailOpenCount() } });
      S = Store.state; route();
    }
    else if (a === 'gmAll' || a === 'gmNone') { document.querySelectorAll('[data-gmi]:not([disabled])').forEach(c => { c.checked = a === 'gmAll'; }); }
    else if (a === 'gmImport') { await gmailImport(); }
    else if (a === 'elsterTick') {
      const id = 'elsterDone' + b.dataset.year, m = { ...metaGet(id, {}) }; m[b.dataset.key] = !m[b.dataset.key];
      Store.save('meta', { id, value: m }); S = Store.state; const keep = window.scrollY; route(); window.scrollTo(0, keep);
    }
    else if (a === 'dueDone') {
      const { col, id, date } = b.dataset, x = byId(col, id); if (!x) return;
      b.textContent = '☑';
      if (col === 'deadlines') Store.save('deadlines', { ...x, done: true, doneAt: today() });
      else if (col === 'claims') { const n = prompt('Erledigt – nächste Nachfrage am? (leer = keine)', addDays(today(), 14)); Store.save('claims', { ...x, followUp: n || '', notes: `${today()}: nachgefragt\n${x.notes || ''}` }); }
      else if (col === 'contracts') Store.save('contracts', { ...x, noticeDone: date });
      S = Store.state; toast('Erledigt ✅'); setTimeout(route, 300);
    }
    else if (a === 'delGoal') {
      if (!confirm('Sparziel löschen?')) return;
      Store.save('meta', { id: 'goals', value: metaGet('goals', []).filter(g => g.id !== b.dataset.id) }); S = Store.state; route();
    }
    else if (a === 'autoSetup' || a === 'autoRun') {
      try { if (!Store.B.xConnected()) await Store.B.gmailConnect(a === 'autoRun'); toast('Prüfe Drive-Ordner und Gmail …'); await runAuto(false); } catch (err) { toast(err.message, true); }
    }
    else if (a === 'copyVal') { try { await navigator.clipboard.writeText(b.dataset.v); toast('Kopiert: ' + b.dataset.v); } catch { prompt('Kopieren:', b.dataset.v); } }
    else if (a === 'salePriceUse') { const x = byId('sales', b.dataset.id), h = salePriceHint(x); Store.save('sales', { ...x, priceCents: h.offer, minCents: h.min }); S = Store.state; toast(`Preis ${eur(h.offer)}, VB ab ${eur(h.min)}`); route(); }
    else if (a === 'mailRuleDel') { if (!confirm('Regel löschen? (Die Dateien in Drive bleiben.)')) return; Store.save('meta', { id: 'mailFolders', value: metaGet('mailFolders', []).filter(r => r.id !== b.dataset.id) }); S = Store.state; route(); }
    else if (a === 'mailSync') {
      try { if (!Store.B.xConnected()) await Store.B.gmailConnect(true); toast('Sammle E-Mails …'); const n = await mailFoldersSync(false); let v = { n: 0 }; for (const c of S.claims.filter(c => c.videoFolder)) v = await claimVideosSync(c); toast(`${n} neue E-Mails${v.n ? `, ${v.n} Videos` : ''} abgelegt ✅`); route(); } catch (err) { toast(err.message, true); }
    }
    else if (a === 'appUpdate') appUpdate(b.classList.contains('updbar'));
    else if (a === 'sortSet') sortApply(b.dataset.ids.split(','), b.dataset.name, b.dataset.v);
    else if (a === 'sortUndo') {
      if (!lastSort) return;
      for (const [m, c, xf] of lastSort.prev) { m.category = c; m.xfer = xf; m.u = Date.now(); }
      lastSort = null; Store.changed(); S = Store.state; toast('Rückgängig gemacht'); route();
    }
    else if (a === 'mselCat') {
      const ids = [...document.querySelectorAll('[data-msel]:checked')].map(x => x.dataset.msel);
      const cat = document.querySelector('[data-mselcat]').value, learn = document.querySelector('[data-mselrule]')?.checked;
      if (!ids.length) return toast('Nichts ausgewählt', true);
      const now = Date.now(), names = new Set();
      for (const id of ids) { const m = Store.state.money.find(x => x.id === id); if (!m) continue; m.category = cat; m.xfer = /^Umbuchung/.test(cat) || undefined; m.u = now; if (m.name) names.add(m.name.replace(/\s*\(PayPal\)$/, '')); }
      if (learn) for (const n of names) upsertRule(n, cat);
      Store.changed(); S = Store.state; toast(`${ids.length} Buchungen → ${cat}`); route();
    }
    else if (a === 'mselAll') { document.querySelectorAll('[data-msel]').forEach(x => { x.checked = true; }); }
    else if (a === 'mselDel') {
      const ids = [...document.querySelectorAll('[data-msel]:checked')].map(x => x.dataset.msel);
      if (!ids.length) return toast('Nichts ausgewählt', true);
      if (!confirm(`${ids.length} Buchung(en) wirklich löschen?`)) return;
      Store.removeMany ? Store.removeMany('money', ids) : ids.forEach(id => Store.remove('money', id));
      toast(`${ids.length} gelöscht`); S = Store.state; route();
    }
    else if (a === 'delRule') { Store.remove('rules', b.dataset.id); reload(); }
    else if (a === 'delDoc') {
      if (!confirm('Dokument wirklich löschen?')) return;
      await Store.removeDoc(b.dataset.id); toast('Gelöscht'); reload();
    } else if (a === 'delItem') {
      if (!confirm('Wirklich löschen?')) return;
      Store.remove(b.dataset.col, b.dataset.id); toast('Gelöscht');
      S = Store.state; go(b.dataset.col === 'claims' ? '#/vertraege' : b.dataset.back);
    } else if (a === 'logout') {
      if (!confirm('Auf diesem Gerät abmelden? Deine Daten in Google Drive bleiben erhalten.')) return;
      await Store.forgetDevice(); showConnect();
    }
  } catch (err) {
    if (err.needAuth) toast('Bitte oben auf „Verbinden“ tippen', true);
    else toast(err.message, true);
  }
});
// Download-Link im Overlay soll normal funktionieren
document.addEventListener('click', e => { if (e.target.closest('.overlay a[download], .overlay a[target]')) setTimeout(closeOverlay, 500); }, true);

window.addEventListener('hashchange', route);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && Store.unlocked && Store.B.connected()) Store.sync().catch(() => {});
});

Store.onChange = () => { if (S) { S = Store.state; if (!document.querySelector('form:focus-within') && !document.querySelector('.overlay')) route(); } };
Store.onSynced = () => { if (Store.unlocked) Store.syncCalendar(calendarEvents()).catch(() => {}); };
Store.onStatus = () => { const el = document.querySelector('header .sync'); if (el) el.outerHTML = syncBadge(); };

(async function init() {
  try {
    await Store.init();
    let fromRedirect = false;
    try { fromRedirect = !Store.demo && Store.B.takeRedirectToken(); } catch (err) { toast(err.message, true); }
    if (fromRedirect) { try { return await afterConnect(); } catch (err) { return showConnect(err.message); } }
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
    if (Store.unlocked) { startApp(); if (Store.demo) { await Store.connect(); Store.sync().catch(() => {}); } else if (Store.B.connected()) Store.sync().catch(() => {}); else { Store.setStatus('auth'); autoReconnect(); } }
    else showConnect();
  } catch (err) {
    screen(`<p class="warn">${esc(err.message)}</p><button class="btn primary" data-act="reload">Neu laden</button>`);
  }
})();

/* ---------- Steuer-Belege farbig nach Google Drive ---------- */
const TAX_COLORS = { kinderbetreuung: '#7c3aed', vorsorge: '#0891b2', spenden: '#db2777', wk_fahrt: '#2563eb', wk_homeoffice: '#16a34a', wk_arbeitsmittel: '#ea580c', wk_sonst: '#0d9488', wk_fortbildung: '#4f46e5', haushalt: '#ca8a04', krankheit: '#dc2626', nachweis: '#64748b', sonstiges: '#64748b' };
/* ---------- Meta-Helfer ---------- */
const metaGet = (id, def) => S.meta.find(m => m.id === id)?.value ?? def;

/* ---------- Abo-Finder ---------- */
/* ---------- Budget ---------- */
const budgetBar = (k, s, max, ym) => `<a class="bar ${s > max ? 'over' : s > max * 0.8 ? 'near' : 'out'}" href="#/geld?p=m&m=${ym}&f=aus&k=${encodeURIComponent(k)}"><div class="split"><span>${esc(k)}</span><span>${eur(s)} / ${eur(max)}</span></div><i style="width:${Math.min(100, Math.round(s / max * 100))}%"></i></a>`;
function vBudget() {
  const b = metaGet('budgets', {}), ym = today().slice(0, 7);
  // Durchschnitt der letzten 3 vollen Monate als Hilfe
  const avg = {}; const ms = [1, 2, 3].map(i => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; });
  for (const m of real(S.money)) if (m.amountCents < 0 && ms.includes((m.date || '').slice(0, 7))) avg[m.category] = (avg[m.category] || 0) - m.amountCents / 3;
  const spent = {}; for (const m of real(S.money)) if (m.amountCents < 0 && (m.date || '').startsWith(ym)) spent[m.category] = (spent[m.category] || 0) - m.amountCents;
  const cats = MONEY_OUT.filter(c => !/^Umbuchung|Sparen/.test(c)).sort((x, y) => (avg[y] || 0) - (avg[x] || 0));
  return {
    title: 'Budget pro Monat', back: '#/geld',
    body: `${Object.keys(b).length ? `<section class="card"><h2>${esc(monthName(ym))}</h2>${Object.keys(b).map(k => budgetBar(k, spent[k] || 0, b[k], ym)).join('')}</section>` : ''}
    <form class="card form" data-budget><p class="muted small">Leer lassen = kein Budget. Grau = dein Durchschnitt der letzten 3 Monate.</p>
    ${cats.map(c => `<label class="field budgetrow"><span>${esc(c)} <small class="muted">Ø ${eur(Math.round(avg[c] || 0))}</small></span><input name="${esc(c)}" inputmode="decimal" placeholder="—" value="${b[c] ? (b[c] / 100).toFixed(0) : ''}"></label>`).join('')}
    <div class="row"><button class="btn primary" type="submit">Speichern</button></div></form>`,
  };
}

/* ---------- ELSTER-Checkliste ---------- */
function elsterChecks(y) {
  const T = S.tax.filter(t => t.year === y), v = metaGet('elster' + y, {});
  const hasDoc = re => T.some(t => re.test(t.title) && S.docs.some(d => d.taxId === t.id));
  const acc = new Set(S.money.map(m => m.acct));
  const man = metaGet('elsterDone' + y, {});
  return [
    { ok: S.docs.some(d => /lohnsteuer/i.test(d.name || '')) || T.some(t => t.category === 'nachweis' && /lohnsteuer/i.test(t.title)), txt: 'Lohnsteuerbescheinigung (kommt im Februar vom Arbeitgeber)' },
    { ok: !!v.kmNbg, txt: 'Kilometer Wohnung Nürnberg → Büro eintragen' },
    { ok: v.off1 !== undefined && v.off2 !== undefined, txt: 'Urlaubs-/Krankheitstage eintragen' },
    { ok: hasDoc(/^Kita/), txt: 'Kita-Jahresbescheinigungen (BRK + Kitea) anhängen' },
    { ok: hasDoc(/^Schreibtisch/), txt: 'Amazon-Rechnung Schreibtisch anhängen' },
    { ok: [...acc].some(a => /commerzbank/i.test(a || '')), txt: 'Commerzbank-Kontoauszüge hochladen' },
    { ok: !T.some(t => !t.amountCents && !/kitafino/i.test(t.title)), txt: 'Alle Einträge haben einen Betrag' },
    { ok: !taxSuggestions(y).length, txt: 'Vorschläge aus Kontoauszügen geprüft' },
  ].map(x => ({ ...x, key: x.txt.slice(0, 30), ok: x.ok || !!man[x.txt.slice(0, 30)] }));
}
/* ---------- ELSTER-Ausfüllhilfe ---------- */
function vElster(_, q) {
  const y = Number(q.get('j')) || new Date().getFullYear(), v = metaGet('elster' + y, {});
  const items = S.tax.filter(t => t.year === y), by = c => items.filter(t => t.category === c), sum = a => a.reduce((s, t) => s + (t.amountCents || 0), 0);
  const val = (label, value, hint) => `<li><span class="grow"><b>${esc(label)}</b>${hint ? `<small>${hint}</small>` : ''}</span>${value !== '' && value != null ? `<button class="chip" data-act="copyVal" data-v="${esc(String(value))}" title="Kopieren">${esc(String(value))} 📋</button>` : ''}</li>`;
  const num = c => (c / 100).toFixed(2).replace('.', ',');
  const list = a => a.length ? `<small>${a.map(t => `${esc(t.title)}: ${eur(t.amountCents)}`).join(' · ')}</small>` : '';
  const d1 = Math.max(0, 179 - (v.off1 || 0)), d2 = Math.max(0, 28 - (v.off2 || 0)), d3 = Math.max(0, 45 - (v.off3 || 0));
  const fahrt = by('wk_fahrt'), am = by('wk_arbeitsmittel'), so = by('wk_sonst'), fb = by('wk_fortbildung'), ho = by('wk_homeoffice');
  const wk = sum(fahrt) + sum(am) + sum(so) + sum(fb) + sum(ho);
  const vs = by('vorsorge'), kb = by('kinderbetreuung'), sp = by('spenden'), kr = by('krankheit'), hh = by('haushalt');
  const sec = (title, body, note) => `<section class="card"><h2>${title}</h2><ul class="list">${body}</ul>${note ? `<p class="muted small">${note}</p>` : ''}</section>`;
  return {
    title: 'ELSTER-Hilfe ' + y, back: `#/steuer?j=${y}`,
    body: `<p class="muted pad small">In ELSTER (Mein ELSTER → Formulare → Einkommensteuer ${y}) die Anlage öffnen, das Feld mit diesem Namen suchen und den Wert eintragen. 📋 antippen = kopieren. Die Werte vom Arbeitgeber (Lohnsteuerbescheinigung) kommen über „Belegabruf“ automatisch.</p>
    ${sec('Anlage N – Werbungskosten', `
      ${val('Wege Wohnung – erste Tätigkeitsstätte (1): Arbeitstage', v.kmNbg ? d1 : '', '01.01.–20.09., einfache Entfernung ' + (v.kmNbg ? Math.floor(v.kmNbg) + ' km' : '–') + ', mit Firmenwagen')}
      ${val('… Entfernung (km)', v.kmNbg ? Math.floor(v.kmNbg) : '')}
      ${val('Wege Wohnung – erste Tätigkeitsstätte (2): Arbeitstage', d2, '21.09.–31.12., nur Mi + Fr, mit Firmenwagen')}
      ${val('… Entfernung (km)', Math.floor(v.kmRgb || 105))}
      ${val('Homeoffice-Pauschale: Anzahl der Tage', d3, 'Tage ganz zu Hause gearbeitet (6 € je Tag, max. 210 Tage)')}
      ${am.length ? val('Arbeitsmittel', num(sum(am)), list(am)) : ''}
      ${fb.length ? val('Fortbildungskosten', num(sum(fb)), list(fb)) : ''}
      ${so.length ? val('Weitere Werbungskosten (z. B. Telefon, Internet)', num(sum(so)), list(so)) : ''}`,
      `Werbungskosten gesamt ca. <b>${eur(wk)}</b> – ${wk > 123000 ? '✅ mehr als die Pauschale von 1.230 €, Eintragen lohnt sich.' : '⚠️ unter 1.230 € – das Finanzamt rechnet dann automatisch mit der Pauschale.'} Pendlerpauschale ${y >= 2026 ? '2026: 0,38 € ab dem 1. km' : ''}. Firmenwagen: im Formular „Firmenwagen“ ankreuzen.`)}
    ${vs.length ? sec('Anlage Vorsorgeaufwand', vs.map(t => val(t.title, num(t.amountCents), /haftpflicht/i.test(t.title) ? 'Feld: Haftpflichtversicherungen' : /kranken|zusatz/i.test(t.title) ? 'Feld: Wahlleistungen / Zusatzversicherungen (Kranken)' : 'Weitere sonstige Vorsorgeaufwendungen')).join(''), 'Gesetzliche Kranken-, Pflege-, Renten- und Arbeitslosenversicherung kommen automatisch von der Lohnsteuerbescheinigung. Haftpflicht & Zusatzversicherung wirken meist nur, wenn der Höchstbetrag nicht schon ausgeschöpft ist.') : ''}
    ${kb.length ? sec('Anlage Kind – Kinderbetreuungskosten', kb.map(t => val(t.title, num(t.amountCents), 'Art: Kindergarten/Kita · Zeitraum 01.01.–31.12. · Name und Anschrift der Einrichtung angeben')).join('') + val('Steuerfreie Erstattung vom Arbeitgeber', '', 'Betrag vom Arbeitgeber-Kita-Zuschuss hier eintragen – er wird abgezogen'), '80 % der Kosten, max. 4.800 € pro Kind. Nur der Teil, den du <b>selbst</b> gezahlt hast und den der Arbeitgeber nicht steuerfrei erstattet hat, zählt. Verpflegung/Essensgeld zählt nicht.') : ''}
    ${sp.length ? sec('Anlage Sonderausgaben – Spenden', sp.map(t => val(t.title, num(t.amountCents), 'Zuwendungen an steuerbegünstigte Organisationen')).join(''), 'Bis 300 € pro Spende reicht der Kontoauszug als Nachweis.') : ''}
    ${kr.length ? sec('Anlage Außergewöhnliche Belastungen – Krankheitskosten', val('Krankheitskosten gesamt', num(sum(kr)), list(kr)), 'Wirkt nur über der „zumutbaren Belastung“ (abhängig von Einkommen, Familienstand, Kindern) – ELSTER rechnet das selbst. Rezepte/Quittungen aufheben.') : ''}
    ${hh.length ? sec('Anlage Haushaltsnahe Aufwendungen', hh.map(t => val(t.title, num(t.amountCents), 'Nur Arbeitskosten laut Rechnung, per Überweisung bezahlt (nicht bar)')).join('')) : ''}
    <p class="muted pad small">Hinweis: Das ist eine Ausfüllhilfe, keine Steuerberatung. Feldnamen können sich in ELSTER leicht unterscheiden – im Zweifel die Suche in ELSTER nutzen.</p>`,
  };
}
function elsterCard(y) {
  const c = elsterChecks(y), done = c.filter(x => x.ok).length, v = metaGet('elster' + y, {});
  return `<section class="card"><div class="split"><h2>Checkliste ELSTER ${y}</h2><b>${done}/${c.length}</b></div><div class="prog"><i style="width:${Math.round(done / c.length * 100)}%"></i></div>
    <ul class="checks">${c.map(x => `<li class="${x.ok ? 'ok' : ''}"><button class="check" data-act="elsterTick" data-year="${y}" data-key="${esc(x.key)}">${x.ok ? '☑' : '☐'}</button> ${esc(x.txt)}</li>`).join('')}</ul><small class="muted">Antippen = erledigt / nicht erledigt</small>
    <details ${v.kmNbg ? '' : 'open'}><summary>Fahrten & Homeoffice berechnen</summary><form class="form" data-elster="${y}">
      <label class="field"><span>km einfach: Wohnung Nürnberg → Büro</span><input name="kmNbg" inputmode="decimal" value="${v.kmNbg || ''}" placeholder="z. B. 6"></label>
      <label class="field"><span>km einfach: Regensburg → Büro</span><input name="kmRgb" inputmode="decimal" value="${v.kmRgb || 105}"></label>
      <label class="field"><span>Urlaub/krank 01.01.–20.09. (Arbeitstage)</span><input name="off1" inputmode="numeric" value="${v.off1 ?? ''}" placeholder="z. B. 20"></label>
      <label class="field"><span>ab 21.09.: Urlaub/krank an Bürotagen (Mi/Fr)</span><input name="off2" inputmode="numeric" value="${v.off2 ?? ''}" placeholder="z. B. 3"></label>
      <label class="field"><span>ab 21.09.: Urlaub/krank an Homeoffice-Tagen</span><input name="off3" inputmode="numeric" value="${v.off3 ?? ''}" placeholder="z. B. 5"></label>
      <button class="btn primary" type="submit">Berechnen & speichern</button></form></details></section>`;
}
function applyElster(y, v) {
  const set = (re, cents, note) => { const t = S.tax.find(x => x.year === y && re.test(x.title)); if (t) Store.save('tax', { ...t, amountCents: Math.max(0, Math.round(cents)), fixedCents: true, notes: note + '\n\n' + (t.notes || '').replace(/^Berechnet:.*\n\n/s, '') }); };
  const d1 = Math.max(0, 179 - (v.off1 || 0)), d2 = Math.max(0, 28 - (v.off2 || 0)), d3 = Math.max(0, 45 - (v.off3 || 0));
  if (v.kmNbg) set(/^Fahrten Nürnberg/, d1 * Math.floor(v.kmNbg) * 38, `Berechnet: ${d1} Tage × ${Math.floor(v.kmNbg)} km × 0,38 € = ${eur(d1 * Math.floor(v.kmNbg) * 38)}`);
  set(/^Fahrten Regensburg/, d2 * Math.floor(v.kmRgb || 105) * 38, `Berechnet: ${d2} Tage × ${Math.floor(v.kmRgb || 105)} km × 0,38 € = ${eur(d2 * Math.floor(v.kmRgb || 105) * 38)}`);
  set(/^Homeoffice/, Math.min(126000, d3 * 600), `Berechnet: ${d3} Tage × 6 € = ${eur(Math.min(126000, d3 * 600))}`);
}

/* ---------- Sparen ---------- */
function vSparen(_, q) {
  const goals = metaGet('goals', []), y = new Date().getFullYear(), edit = q.get('edit');
  const yr = real(S.money.filter(m => (m.date || '').startsWith(String(y))));
  const inc = yr.filter(m => m.amountCents > 0).reduce((s, m) => s + m.amountCents, 0), out = yr.filter(m => m.amountCents < 0).reduce((s, m) => s - m.amountCents, 0);
  const rate = inc ? Math.round((inc - out) / inc * 100) : 0;
  // Pocket / Sparkonto-Bewegungen aus Kontoauszügen
  const pocket = S.money.filter(m => /pocket|spar/i.test(`${m.name} ${m.purpose} ${m.note}`) && (m.date || '').startsWith(String(y)));
  const pocketNet = -pocket.reduce((s, m) => s + m.amountCents, 0);
  const months = new Date().getMonth() + 1;
  const total = goals.reduce((s, g) => s + (g.saved || 0), 0);
  const goalCard = g => {
    const p = g.target ? Math.min(100, Math.round((g.saved || 0) / g.target * 100)) : 0, rest = Math.max(0, (g.target || 0) - (g.saved || 0));
    const eta = g.monthly && rest ? (() => { const d = new Date(); d.setMonth(d.getMonth() + Math.ceil(rest / g.monthly)); return monthName(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`); })() : '';
    const need = g.until && rest ? (() => { const [yy, mm] = g.until.split('-').map(Number), now = new Date(); const n = Math.max(1, (yy - now.getFullYear()) * 12 + (mm - 1 - now.getMonth())); return Math.ceil(rest / n); })() : 0;
    return `<section class="card goal"><div class="split"><h2>${esc(g.icon || '🎯')} ${esc(g.name)}${g.konto ? ` <small class="muted">· ${esc(g.konto)}</small>` : ''}</h2><span><a class="icon" href="#/sparen?edit=${g.id}">✏️</a><button class="icon" data-act="delGoal" data-id="${g.id}">🗑️</button></span></div>
      <div class="split"><b class="pos">${eur(g.saved || 0)}</b><span class="muted">von ${eur(g.target || 0)}</span></div><div class="prog big"><i style="width:${p}%"></i></div>
      <small class="muted">${p} % · noch ${eur(rest)}${g.monthly ? ` · ${eur(g.monthly)}/Monat → fertig ca. ${esc(eta)}` : ''}${need ? ` · für ${esc(g.until)} nötig: ${eur(need)}/Monat` : ''}</small>
      <form class="row" data-deposit="${g.id}"><input name="amt" inputmode="decimal" placeholder="Betrag (− für Entnahme)" style="flex:1"><button class="btn small primary">🐷 Einzahlen</button></form></section>`;
  };
  const e = edit ? goals.find(g => g.id === edit) || {} : null;
  const formHtml = `<details class="card" ${e || !goals.length ? 'open' : ''}><summary>${e?.id ? 'Sparziel bearbeiten' : '➕ Neues Sparziel'}</summary><form class="form" data-goal="${e?.id || ''}">
    <label class="field"><span>Wofür?</span><input name="name" value="${esc(e?.name || '')}" placeholder="z. B. Notgroschen, Urlaub Tunesien, Auto" required></label>
    <label class="field"><span>Konto (wo liegt das Geld?)</span><input name="konto" list="sparkonten" value="${esc(e?.konto || '')}" placeholder="z. B. C24 Pocket Urlaub, PSD Tagesgeld, Bargeld"><datalist id="sparkonten">${[...new Set([...goals.map(g => g.konto).filter(Boolean), 'C24 Pocket', 'PSD Tagesgeld', 'Bargeld', 'Depot'])].map(k => `<option value="${esc(k)}">`).join('')}</datalist></label>
    <label class="field"><span>Symbol</span><input name="icon" value="${esc(e?.icon || '🎯')}" maxlength="4"></label>
    <label class="field"><span>Ziel (€)</span><input name="target" inputmode="decimal" value="${e?.target ? (e.target / 100).toFixed(0) : ''}" placeholder="z. B. 5000"></label>
    <label class="field"><span>Sparrate pro Monat (€)</span><input name="monthly" inputmode="decimal" value="${e?.monthly ? (e.monthly / 100).toFixed(0) : ''}" placeholder="z. B. 200"></label>
    <label class="field"><span>Bis wann? (optional)</span><input name="until" type="month" value="${esc(e?.until || '')}"></label>
    <button class="btn primary" type="submit">Speichern</button></form></details>`;
  return {
    title: 'Sparen',
    body: `${geldNav('sparen')}<section class="card"><div class="split"><span>Gespart gesamt</span><b class="pos">${eur(total)}</b></div></section>
    ${(() => { const ks = [...new Set(goals.map(g => g.konto || 'Ohne Konto'))]; return ks.length > 1 || (ks[0] && ks[0] !== 'Ohne Konto') ? `<section class="card"><h2>Konten</h2><ul class="list">${ks.map(k => { const gs = goals.filter(g => (g.konto || 'Ohne Konto') === k); const s = gs.reduce((a, g) => a + (g.saved || 0), 0), t = gs.reduce((a, g) => a + (g.target || 0), 0); return `<li><span class="grow"><b>🏦 ${esc(k)}</b><small>${gs.length} Ziel${gs.length > 1 ? 'e' : ''}: ${esc(gs.map(g => g.name).join(', '))}</small><span class="prog"><i style="width:${t ? Math.min(100, Math.round(s / t * 100)) : 0}%"></i></span></span><span class="amt pos">${eur(s)}<small class="inl"> / ${eur(t)}</small></span></li>`; }).join('')}</ul></section>` : ''; })()}
    ${goals.map(goalCard).join('')}
    ${formHtml}
    <details class="card"><summary>💡 Tipps</summary><ul class="small"><li>Notgroschen zuerst: ca. 3 Netto-Monatsgehälter.</li><li>Sparrate als Dauerauftrag direkt nach dem Gehalt (z. B. in einen C24-Pocket).</li><li>Unter <a href="#/abos">Abos</a> und <a href="#/budget">Budget</a> findest du, wo Geld frei wird.</li></ul></details>`,
  };
}

/* ---------- Verkaufen (Vinted, eBay, Kleinanzeigen) ---------- */
const SALE_KINDS = { laptop: '💻 Laptop', pc: '🖥️ PC', monitor: '🖵 Monitor', handy: '📱 Handy / Tablet', netzwerk: '📡 Netzwerk / Router', drucker: '🖨️ Drucker', zubehoer: '🔌 Zubehör / Kabel', komponente: '🧩 Komponente (RAM, SSD …)', konsole: '🎮 Konsole', sonstiges: '📦 Sonstiges' };
const SALE_COND = { neu: 'Neu / OVP', wieneu: 'Wie neu', sehrgut: 'Sehr gut', gut: 'Gut', ok: 'In Ordnung', defekt: 'Defekt / Bastler' };
const SALE_STATUS = { lager: '📦 Lager (noch nicht inseriert)', entwurf: '📝 Entwurf', online: '🟢 Online', reserviert: '🟡 Reserviert', verkauft: '✅ Verkauft' };
// Partner (Kürzel) bekommen 40 % vom ganzen Verkaufspreis (steht dann unter Schulden); Klarnamen nur verschlüsselt in meta 'names'.partners
const pName = p => { const n = metaGet('names', {}).partners?.[p]; return n ? `${n} (${p})` : p; };
const PARTNER_PCT = 40;
const partnerShare = x => x.partner ? Math.round((x.soldCents || x.priceCents || 0) * PARTNER_PCT / 100) : 0;
const saleProfit = x => (x.soldCents || 0) - (x.buyCents || 0) - partnerShare(x);
const saleQ = x => encodeURIComponent((x.title || '').split(',')[0].trim());
// Eckdaten aus Titel/Specs erkennen (für Text und Hashtags)
function saleFacts(x) {
  const t = `${x.title} ${x.specs || ''}`;
  const f = [];
  const cpu = t.match(/\b(i[3579]-?\s?\d{4,5}\w*|ryzen\s?[3579]\s?\w*|m[1-4]( pro| max)?|celeron\s?\w*|snapdragon\s?\w*)\b/i); if (cpu) f.push('Prozessor: ' + cpu[0]);
  const ram = t.match(/\b(\d{1,3})\s?gb\s?(ram|ddr\d?)?\b/i); if (ram) f.push('Arbeitsspeicher: ' + ram[1] + ' GB');
  const ssd = t.match(/\b(\d{3,4}\s?gb|\d\s?tb)\s?(ssd|nvme|hdd)\b/i); if (ssd) f.push('Speicher: ' + ssd[0].toUpperCase());
  const scr = t.match(/\b(\d{2}(?:[.,]\d)?)\s?("|zoll|inch)/i); if (scr) f.push('Display: ' + scr[1] + ' Zoll');
  if (/win(dows)?\s?11/i.test(t)) f.push('Windows 11'); else if (/win(dows)?\s?10/i.test(t)) f.push('Windows 10');
  return f;
}
function saleText(x, plat = 'ka') {
  const cond = SALE_COND[x.condition] || '', facts = saleFacts(x), specs = (x.specs || '').split(/\n+/).map(s => s.trim()).filter(Boolean);
  const bullets = [...new Set([...facts, ...specs])].map(s => '• ' + s.replace(/^[•\-*]\s*/, '')).join('\n');
  const price = x.priceCents ? eur(x.priceCents) : 'VB';
  if (plat === 'ebay') return `${x.title.slice(0, 80)}\n\nArtikelzustand: ${cond}\n\nTechnische Daten:\n${bullets || '• siehe Fotos'}\n${x.desc ? `\nBeschreibung / Lieferumfang:\n${x.desc}\n` : ''}\nVersand versichert mit DHL. Bei Fragen gerne melden.\n\nPrivatverkauf: keine Garantie, keine Rücknahme, keine Gewährleistung.`;
  if (plat === 'vinted') {
    const tags = [...new Set(x.title.toLowerCase().split(/[^a-z0-9äöü]+/).filter(w => w.length > 2 && !/^(mit|und|für|gb|der|die|das)$/.test(w)).slice(0, 5))].map(w => '#' + w).join(' ');
    return `${x.title}\n\nZustand: ${cond}\n${bullets}\n${x.desc ? '\n' + x.desc + '\n' : ''}\nSchneller Versand 📦\n${tags} #${(SALE_KINDS[x.kind] || '').split(' ').pop().toLowerCase()} #technik`;
  }
  return `${x.title}\n\nZustand: ${cond}\n${bullets ? '\n' + bullets + '\n' : ''}${x.desc ? '\n' + x.desc + '\n' : ''}\nPreis: ${price}${x.minCents ? ' VB' : ''}\nAbholung in Regensburg oder Versand (Käufer zahlt Versand). PayPal Freunde nur bei Abholung.\n\nPrivatverkauf – keine Garantie, Rücknahme oder Gewährleistung.`;
}
// Preisvorschlag: eigene verkaufte Geräte + ausgelesener eBay-Screenshot (verkaufte Angebote)
const median = a => { const b = [...a].sort((p, q) => p - q); return b.length ? (b.length % 2 ? b[(b.length - 1) / 2] : Math.round((b[b.length / 2 - 1] + b[b.length / 2]) / 2)) : 0; };
function salePriceHint(x) {
  const words = nk(x.title).length ? x.title.toLowerCase().split(/[^a-z0-9äöü]+/).filter(w => w.length > 2) : [];
  const sim = S.sales.filter(y => y.id !== x.id && y.status === 'verkauft' && y.soldCents && (y.kind === x.kind || !x.kind) && y.title.toLowerCase().split(/[^a-z0-9äöü]+/).filter(w => words.includes(w)).length >= 2);
  const own = sim.length ? { n: sim.length, med: median(sim.map(y => y.soldCents)) } : null;
  const mk = x.market || null;
  const base = mk?.med || own?.med || 0;
  return { own, mk, offer: base ? Math.ceil(base * 1.08 / 500) * 500 : 0, min: base ? Math.floor(base * 0.9 / 500) * 500 : 0 };
}
function parseSoldPrices(text) {
  const out = [];
  for (const l of text.split(/\n/)) {
    if (/versand|lieferung|porto|\+\s*eur|\+\s*\d/i.test(l)) continue;
    for (const m of l.matchAll(/(?:EUR|€)\s?(\d{1,4}(?:\.\d{3})*,\d{2})|(\d{1,4}(?:\.\d{3})*,\d{2})\s?(?:EUR|€)/g)) {
      const c = Math.round(parseFloat((m[1] || m[2]).replace(/\./g, '').replace(',', '.')) * 100);
      if (c >= 100 && c < 1000000) out.push(c);
    }
  }
  return out;
}
function vSales(_, q) {
  const f = q.get('f') || 'aktiv';
  const all = [...S.sales].sort((a, b) => (b.u || 0) - (a.u || 0));
  const list = all.filter(x => f === 'verkauft' ? x.status === 'verkauft' : x.status !== 'verkauft');
  const online = all.filter(x => x.status !== 'verkauft'), sold = all.filter(x => x.status === 'verkauft');
  const thumb = x => { const d = S.docs.find(d => d.saleId === x.id && /^image/.test(d.mime || '')); return d ? `<img class="thumb" data-doc="${d.id}" alt="">` : `<span class="thumb ph">${(SALE_KINDS[x.kind] || '📦').split(' ')[0]}</span>`; };
  const plats = x => [x.pVinted && 'Vinted', x.pEbay && 'eBay', x.pKa && 'Kleinanzeigen'].filter(Boolean).join(' · ');
  return {
    title: 'Verkaufen', fab: '#/verkauf-edit/neu',
    body: `${geldNav('verkauf')}
    <div class="row quick"><label class="btn primary">📸 Screenshot einer Anzeige lesen<input class="vh" type="file" accept="image/*" multiple data-saleshot></label></div>
    <div class="chips">${[['aktiv', `Im Verkauf (${online.length} · ${eur(online.reduce((s, x) => s + (x.priceCents || 0), 0))})`], ['verkauft', `Verkauft (${sold.length} · ${eur(sold.reduce((s, x) => s + (x.soldCents || x.priceCents || 0), 0))})`]].map(([k, l]) => `<a class="chip ${f === k ? 'on' : ''}" href="#/verkauf?f=${k}">${l}</a>`).join('')}</div>
    <section class="card">${list.length ? `<ul class="list sales">${list.map(x => `<li><a href="#/verkauf-edit/${x.id}">${thumb(x)}<span class="grow"><b>${esc(x.title)}</b><small>${esc(SALE_STATUS[x.status] || '')} · ${esc(SALE_COND[x.condition] || '')}${plats(x) ? ' · ' + esc(plats(x)) : ''}${x.partner ? ` · 40 % → ${esc(pName(x.partner))}${x.status === 'verkauft' ? ' (' + eur(partnerShare(x)) + (x.partnerPaid ? ' ✓' : '') + ')' : ''}` : ''}</small></span><span class="amt">${x.status === 'verkauft' ? eur(x.soldCents || x.priceCents || 0) + (x.buyCents ? `<small class="inl ${saleProfit(x) < 0 ? 'neg' : 'pos'}">${saleProfit(x) >= 0 ? '+' : ''}${eur(saleProfit(x))}</small>` : '') : x.priceCents ? eur(x.priceCents) : 'VB'}</span></a></li>`).join('')}</ul>` : '<p class="muted">Noch nichts. Tippe auf ＋, mach Fotos und trag einen Preis ein.</p>'}</section>
    <p class="muted pad small">Tipp: Bei „Preis prüfen“ siehst du, wofür gleiche Geräte bei eBay wirklich verkauft wurden. Einnahmen aus gelegentlichen privaten Verkäufen sind in der Regel steuerfrei (Ausnahmen z. B. bei Verkauf innerhalb eines Jahres nach Kauf über der Freigrenze) – im Zweifel prüfen.</p>`,
    after: hydrateThumbs,
  };
}
// Verkauft → X % (Standard 40 %) vom ganzen Verkaufspreis als Zahlung auf die gewählte Schuld buchen
function vSaleEdit(id) {
  const x = id === 'neu' ? { status: 'entwurf', condition: 'gut', kind: 'laptop', pKa: true, pEbay: true } : byId('sales', id);
  if (!x) return notFound();
  const tools = x.id ? `<section class="card"><h2>Preis prüfen</h2><div class="row wrap">
      <a class="btn small" target="_blank" rel="noopener" href="https://www.ebay.de/sch/i.html?_nkw=${saleQ(x)}&LH_Sold=1&LH_Complete=1">eBay: verkaufte Preise</a>
      <a class="btn small" target="_blank" rel="noopener" href="https://www.kleinanzeigen.de/s-${saleQ(x)}/k0">Kleinanzeigen</a>
      <a class="btn small" target="_blank" rel="noopener" href="https://www.vinted.de/catalog?search_text=${saleQ(x)}">Vinted</a></div>
    ${(() => { const h = salePriceHint(x); return `<h2>💡 Preisvorschlag</h2>
      ${h.mk ? `<p class="small">eBay verkauft (Screenshot ${fd(h.mk.date)}): <b>${h.mk.n} Preise</b>, Mitte <b>${eur(h.mk.med)}</b> (${eur(h.mk.min)}–${eur(h.mk.max)})</p>` : ''}
      ${h.own ? `<p class="small">Deine ${h.own.n} ähnlichen Verkäufe: Mitte <b>${eur(h.own.med)}</b></p>` : ''}
      ${h.offer ? `<div class="split"><span>Vorschlag: <b>${eur(h.offer)}</b>, VB ab <b>${eur(h.min)}</b></span><button class="btn small primary" data-act="salePriceUse" data-id="${x.id}">Übernehmen</button></div>` : '<p class="muted small">Noch keine Vergleichspreise. Öffne „eBay: verkaufte Preise“, mach einen Screenshot der Liste und lade ihn hier hoch.</p>'}
      <label class="btn small">📸 Screenshot „eBay verkauft“ auslesen<input class="vh" type="file" accept="image/*" multiple data-marketshot="${x.id}"></label>`; })()}
    <h2>Anzeige aufgeben</h2><div class="row wrap"><button class="btn small primary" data-act="saleText" data-id="${x.id}" data-plat="ka">📋 Text Kleinanzeigen</button><button class="btn small" data-act="saleText" data-id="${x.id}" data-plat="ebay">📋 Text eBay</button><button class="btn small" data-act="saleText" data-id="${x.id}" data-plat="vinted">📋 Text Vinted</button></div><div class="row wrap">
      ${x.pKa ? '<a class="btn small" target="_blank" rel="noopener" href="https://www.kleinanzeigen.de/p-anzeige-aufgeben.html">Kleinanzeigen ›</a>' : ''}
      ${x.pEbay ? '<a class="btn small" target="_blank" rel="noopener" href="https://www.ebay.de/sl/prelist/suggest">eBay ›</a>' : ''}
      ${x.pVinted ? '<a class="btn small" target="_blank" rel="noopener" href="https://www.vinted.de/items/new">Vinted ›</a>' : ''}</div>
    <p class="muted small">Text kopieren, Plattform öffnen, Fotos aus der Galerie wählen, Text einfügen.</p></section>` : '';
  const photos = x.id ? `<section class="card"><h2>Fotos (${S.docs.filter(d => d.saleId === x.id).length})</h2><div class="gallery">${S.docs.filter(d => d.saleId === x.id && /^image/.test(d.mime || '')).map(d => `<button class="gimg" data-act="openDoc" data-id="${d.id}"><img data-doc="${d.id}" alt=""></button>`).join('')}</div>${uploadButtons(new URLSearchParams({ saleId: x.id }).toString())}</section>` : '<p class="muted pad small">Nach dem Speichern kannst du Fotos hinzufügen.</p>';
  return { title: x.id ? 'Verkauf' : 'Neues Gerät verkaufen', back: '#/verkauf', body: photos + tools + form('sales', x, '#/verkauf'), after: hydrateThumbs };
}
const thumbCache = new Map();
async function hydrateThumbs() {
  for (const img of document.querySelectorAll('img[data-doc]')) {
    const id = img.dataset.doc;
    try { if (!thumbCache.has(id)) { const d = byId('docs', id); thumbCache.set(id, URL.createObjectURL(new Blob([await Store.docBytes(d)], { type: d?.mime || 'image/jpeg' }))); } img.src = thumbCache.get(id); } catch { /* offline */ }
  }
}

/* ---------- Rechnungen aus Gmail ---------- */
let gmailDraft = { year: 0, rows: [], q: '' };
const GM_HINTS = [
  [/1&1|1und1|vodafone|telekom|o2|telefonica|drillisch|winsim|internet|mobilfunk/i, 'Internet zu Hause|Handy/Telefon', 'wk_sonst'],
  [/kita|kindergarten|rotes kreuz|brk|kitea|kigaroo/i, 'Kita', 'kinderbetreuung'],
  [/mvk|huk|haftpflicht|versicherung|beitragsrechnung/i, 'Haftpflicht|Nürnberger', 'vorsorge'],
  [/amazon|schreibtisch|monitor|laptop|tastatur|maus/i, 'Schreibtisch', 'wk_arbeitsmittel'],
  [/spende|zeffy|zuwendungsbest/i, 'Spende', 'spenden'],
  [/apotheke|arzt|praxis|zahn|rezept|physio/i, '', 'krankheit'],
  [/handwerker|reparatur|installateur|schornstein/i, '', 'haushalt'],
  [/lohnsteuer|jahresbescheinigung|bescheinigung/i, '', 'nachweis'],
];
function gmGuess(txt) {
  for (const [re, titles, cat] of GM_HINTS) if (re.test(txt)) {
    const t = titles && S.tax.find(x => x.year === gmailDraft.year && new RegExp('^(' + titles + ')', 'i').test(x.title));
    return { cat, taxId: t?.id || '' };
  }
  return { cat: 'sonstiges', taxId: '' };
}
function vGmail(_, q) {
  const y = Number(q.get('j')) || new Date().getFullYear();
  if (gmailDraft.year !== y) gmailDraft = { year: y, rows: [], q: `${GMAIL_Q} after:${y}/01/01 before:${y + 1}/01/01` };
  const ok = Store.B?.xConnected?.();
  const items = S.tax.filter(t => t.year === y);
  const rows = gmailDraft.rows;
  return {
    title: 'Rechnungen aus Gmail', back: `#/steuer?j=${y}`,
    body: `<section class="card"><p class="small">Die App sucht in deinem Gmail nach Rechnungen (PDF) aus ${y}. Du wählst aus, welche zu welchem Steuer-Eintrag gehören – sie werden verschlüsselt in der App gespeichert <b>und</b> als normale PDF im Drive-Ordner „Steuer ${y}/Belege“ abgelegt.</p>
      <p class="muted small">Zugriff ist nur lesend und nur für diese Sitzung. Es wird nichts gesendet oder gelöscht.</p>
      ${ok ? `<label class="field"><span>Suche</span><input data-gmq value="${esc(gmailDraft.q)}"></label><button class="btn" data-act="gmSearch">🔍 Suchen</button>` : `<button class="btn primary" data-act="gmConnect">📧 Mit Gmail verbinden & suchen</button>`}</section>
    ${rows.length ? `<section class="card"><h2>${rows.length} Rechnungen gefunden</h2><ul class="list imp">${rows.map((r, i) => `<li class="${r.done || r.priv ? 'dup' : ''}"><input type="checkbox" data-gmi="${i}" ${r.sel ? 'checked' : ''} ${r.done || r.priv ? 'disabled' : ''}>
      <div class="impmain"><b>${esc(r.file)}</b><small>${esc(r.from)} · ${fd(r.date)} · ${esc(r.subject.slice(0, 70))}${r.done ? ' · ✅ übernommen' : r.priv ? ' · 🔒 privat' : ''}</small>${r.done ? '' : `<button class="btn small" data-act="gmPriv" data-i="${i}">${r.priv ? '↩︎ doch zuordnen' : '🔒 privat, nicht für Steuer'}</button>`}
      <select data-gmtax="${i}"><optgroup label="Zu bestehendem Eintrag">${items.map(t => `<option value="${t.id}" ${t.id === r.taxId ? 'selected' : ''}>${esc(t.title.slice(0, 50))}</option>`).join('')}</optgroup><optgroup label="Neuer Eintrag in Kategorie">${Object.entries(TAX_CATS).map(([k, v]) => `<option value="new:${k}" ${!r.taxId && k === r.cat ? 'selected' : ''}>➕ ${esc(v[0])}</option>`).join('')}</optgroup></select></div></li>`).join('')}</ul>
      <div class="row"><button class="btn small" data-act="gmAll">Alle wählen</button><button class="btn small" data-act="gmNone">Keine</button><button class="btn small" data-act="gmPrivRest">🔒 Nicht gewählte = privat</button></div></section>
      <div class="stickybar"><button class="btn primary" data-act="gmImport">${rows.filter(r => r.sel && !r.done).length} Belege übernehmen</button></div>` : ''}`,
  };
}
async function gmailSearch(quiet) {
  const inp = quiet ? null : document.querySelector('[data-gmq]'); if (inp) gmailDraft.q = inp.value;
  if (!quiet) toast('Suche in Gmail …');
  const res = await Store.B.gm('messages?maxResults=60&q=' + encodeURIComponent(gmailDraft.q));
  const rows = [];
  for (const m of res.messages || []) {
    const msg = await Store.B.gm(`messages/${m.id}?format=full`);
    const h = n => (msg.payload.headers.find(x => x.name.toLowerCase() === n) || {}).value || '';
    const walk = p => [p, ...(p.parts || []).flatMap(walk)];
    for (const p of walk(msg.payload)) {
      if (!p.filename || !/\.pdf$/i.test(p.filename) || !p.body?.attachmentId) continue;
      const from = h('from').replace(/<.*>/, '').replace(/"/g, '').trim() || h('from');
      const subject = h('subject'), date = new Date(Number(msg.internalDate)).toISOString().slice(0, 10);
      const g = gmGuess(`${from} ${subject} ${p.filename}`);
      const done = S.docs.some(d => d.gmailAtt === m.id + '/' + p.filename), priv = !!metaGet('gmailPrivate', {})[m.id + '/' + p.filename];
      if (date < `${new Date().getFullYear()}-01-01`) continue;   // nur ab dem aktuellen Jahr
      if ((msg.labelIds || []).includes('SENT') || GM_JUNK.test(p.filename) || GM_SKIP_FROM.test(from)) continue;
      rows.push({ id: m.id, att: p.body.attachmentId, file: p.filename, from, subject, date, cat: g.cat, taxId: g.taxId, sel: !done && !priv && g.cat !== 'sonstiges', done, priv });
    }
  }
  gmailDraft.rows = rows; if (!quiet) { toast(`${rows.length} PDF-Rechnungen gefunden`); route(); }
}
async function gmailImport(quiet) {
  if (!quiet) document.querySelectorAll('[data-gmi]').forEach(c => { gmailDraft.rows[c.dataset.gmi].sel = c.checked; });
  if (!quiet) document.querySelectorAll('[data-gmtax]').forEach(s => { const r = gmailDraft.rows[s.dataset.gmtax]; if (s.value.startsWith('new:')) { r.taxId = ''; r.cat = s.value.slice(4); } else r.taxId = s.value; });
  const sel = gmailDraft.rows.filter(r => r.sel && !r.done); if (!sel.length) return toast('Nichts ausgewählt', true);
  const y = gmailDraft.year; let folder = null;
  if (Store.B?.token && !Store.demo) { try { const f = await Store.B.folder(`Steuer ${y}`, Store.ids.root); folder = await Store.B.folder('Belege', f); } catch { folder = null; } }
  let n = 0;
  for (const r of sel) {
    ++n; if (!quiet) toast(`Lade ${n}/${sel.length}: ${r.file}`);
    const a = await Store.B.gm(`messages/${r.id}/attachments/${r.att}`);
    const bin = Uint8Array.from(atob(a.data.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    let taxId = r.taxId;
    if (!taxId) taxId = Store.save('tax', { year: y, category: r.cat, title: `${r.from} – ${r.subject}`.slice(0, 100), amountCents: 0, date: r.date, notes: `Aus Gmail: ${r.file}` }).id;
    const doc = await Store.addDoc(bin.buffer, r.file, 'application/pdf', { taxId });
    doc.gmailAtt = r.id + '/' + r.file; Store.changed();
    if (folder) { try { const t = byId('tax', taxId); await Store.B.create(`${r.date} ${(t?.title || r.from).replace(/[^\p{L}\p{N} .,()+&-]/gu, '').slice(0, 40)} – ${r.file}`, folder, bin, 'application/pdf'); } catch { /* Drive später */ } }
    r.done = true;
  }
  S = Store.state; if (!quiet) { toast(`${n} Belege gespeichert${folder ? ' + in Google Drive' : ' (Drive: bitte „Verbinden“ und nochmal)'} ✅`); route(); }
}

/* Partner-Anteile & Screenshot-Erkennung */
const salePartners = () => metaGet('salePartners', ['OZK', 'BBB', 'JB']);
function parseListing(text) {
  const t = text.replace(/\r/g, '');
  const low = t.toLowerCase();
  const platform = /vinted/.test(low) ? 'vinted' : /kleinanzeigen|ebay-kleinanzeigen|\bvb\b|anzeige aufgeben|verhandlungsbasis/.test(low) ? 'ka' : /ebay|sofort-kaufen|gebote|preisvorschlag|versand.*ebay/.test(low) ? 'ebay' : '';
  const prices = [...t.matchAll(/(\d{1,5}(?:[.,]\d{3})*(?:[.,]\d{2})?)\s?(?:€|eur\b)/gi)].map(m => Math.round(Number(m[1].replace(/\.(?=\d{3})/g, '').replace(',', '.')) * 100)).filter(c => c >= 100 && c < 1e8);
  const lines = t.split('\n').map(l => l.trim()).filter(l => l.length > 6 && !/€|kleinanzeigen|vinted|ebay|^\d+[:.]\d+|uhr|versand|nachricht|merken|teilen|anzeige|zurück|suche|angebot/i.test(l));
  const title = (lines.sort((x, y) => (/[a-z].*\d|\d.*[a-z]/i.test(y) ? 1 : 0) - (/[a-z].*\d|\d.*[a-z]/i.test(x) ? 1 : 0))[0] || 'Gerät aus Screenshot').slice(0, 90);
  const kind = /laptop|notebook|thinkpad|macbook|elitebook|latitude/i.test(t) ? 'laptop' : /iphone|galaxy|pixel|handy|smartphone|ipad|tablet/i.test(t) ? 'handy' : /monitor|bildschirm|display/i.test(t) ? 'monitor' : /router|fritz|switch|access point|ubiquiti/i.test(t) ? 'netzwerk' : /drucker|printer/i.test(t) ? 'drucker' : /ssd|ram|ddr|grafikkarte|gpu|cpu|festplatte/i.test(t) ? 'komponente' : /playstation|xbox|nintendo|switch/i.test(t) ? 'konsole' : /pc|desktop|tower|mini-pc/i.test(t) ? 'pc' : 'zubehoer';
  const sold = /verkauft|reserviert/i.test(t) ? (/verkauft/i.test(t) ? 'verkauft' : 'reserviert') : 'online';
  return { platform, priceCents: prices[0] || 0, title, kind, status: sold };
}
// Übersichts-Screenshot (z. B. eBay „Verkaufen → Aktiv“) mit mehreren Anzeigen: je Preiszeile ein Gerät
function parseListings(text) {
  const L = text.replace(/\r/g, '').split('\n').map(l => l.trim()).filter(Boolean);
  const out = [];
  for (let i = 0; i < L.length; i++) {
    const m = L[i].match(/^\W{0,3}[a-z]?\W{0,2}(\d{1,5}(?:\.\d{3})*,\d{2})\s?€/i);
    if (!m || /versand|käufer zahlt/i.test(L[i]) || !/sofort|preisvorschlag|\bvb\b|festpreis|gebot/i.test(L[i] + ' ' + (L[i + 1] || ''))) continue;
    const t = []; for (let k = i - 1; k >= Math.max(0, i - 4); k--) { if (/^beworben$|^\W*\w?\W*$/i.test(L[k])) continue; if (/€|aufruf|beobachter|bewerben|beworben|werden aktuell|artikel in|verkaufschancen|preisvorschlag|eingestellt|verlängert|aktiv\s|bestellungen/i.test(L[k])) break; t.unshift(L[k].replace(/^[^A-Za-zÄÖÜ0-9]+|^[A-Za-z]{1,2}\s+(?=[A-ZÄÖÜ])/g, '')); }
    const title = t.join(' ').replace(/\s*(\.{3}|…)\s*/g, ' ').replace(/\s+\w{1,3}$/, m => /\d/.test(m) ? m : '').trim();
    if (title.length < 6) continue;
    out.push({ title: title.slice(0, 90), priceCents: Math.round(Number(m[1].replace(/\./g, '').replace(',', '.')) * 100) });
  }
  return out;
}
async function saleFromShots(files) {
  let last = null;
  for (const [i, f] of files.entries()) {
    toast(`Lese Screenshot ${i + 1}/${files.length} … (beim ersten Mal ca. 20 s)`);
    const blob = await shrink(f);
    const text = await ocrText(blob);
    const multi = parseListings(text);
    if (multi.length) {   // mehrere Anzeigen: anlegen oder Preis aktualisieren (keine Doppelten)
      const r0 = parseListing(text);
      for (const it of multi) {
        const key = nk(it.title).slice(0, 18), ex = S.sales.find(y => y.status !== 'verkauft' && nk(y.title).slice(0, 18) === key);
        if (ex) Store.save('sales', { ...ex, priceCents: it.priceCents });
        else { const r = parseListing(it.title); last = Store.save('sales', { title: it.title, kind: r.kind, condition: 'gut', priceCents: it.priceCents, status: 'online', pVinted: r0.platform === 'vinted', pEbay: r0.platform === 'ebay' || !r0.platform, pKa: r0.platform === 'ka', desc: '', specs: '' }); await Store.addDoc(await blob.arrayBuffer(), `Screenshot-${today()}.jpg`, blob.type || 'image/jpeg', { saleId: last.id }); }
        S = Store.state;
      }
      toast(`${multi.length} Anzeige(n) erkannt – bitte kurz prüfen`); continue;
    }
    const r = parseListing(text);
    const x = Store.save('sales', { title: r.title, kind: r.kind, condition: 'gut', priceCents: r.priceCents, status: r.status, pVinted: r.platform === 'vinted', pEbay: r.platform === 'ebay', pKa: r.platform === 'ka' || !r.platform, desc: '', specs: '', partner: '', ocr: text.slice(0, 1500) });
    await Store.addDoc(await blob.arrayBuffer(), `Screenshot-${today()}.jpg`, blob.type || 'image/jpeg', { saleId: x.id });
    last = x;
    toast(`Erkannt: ${({ vinted: 'Vinted', ebay: 'eBay', ka: 'Kleinanzeigen' })[r.platform] || 'Plattform?'} · ${r.priceCents ? eur(r.priceCents) : 'Preis?'} – bitte kurz prüfen`);
  }
  S = Store.state;
  if (files.length === 1 && last) go('#/verkauf-edit/' + last.id); else route();
}

/* ---------- Steuer: alle Belege einer Anlage als eine PDF ---------- */
let _pdfLib = null;
async function taxPdf(year, form) {
  toast('Erstelle PDF …');
  _pdfLib = _pdfLib || await import('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm');
  const { PDFDocument, StandardFonts, rgb } = _pdfLib;
  const items = S.tax.filter(t => t.year === year && (!form || (TAX_CATS[t.category]?.[1] || '–') === form)).sort((a, b) => (a.category || '').localeCompare(b.category || '') || (a.date || '').localeCompare(b.date || ''));
  if (!items.length) return toast('Keine Einträge', true);
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const clean = s => String(s || '').replace(/[^\x20-\x7E -ÿ€–]/g, '').replace(/–/g, '-').replace(/€/g, 'EUR');
  const hex = h => rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
  let page = pdf.addPage([595, 842]), yy = 800;
  const line = (txt, size = 10, f = font, color = rgb(0.1, 0.1, 0.12), x = 40) => {
    for (const part of wrap(clean(txt), size, f)) { if (yy < 50) { page = pdf.addPage([595, 842]); yy = 800; } page.drawText(part, { x, y: yy, size, font: f, color }); yy -= size + 4; }
  };
  const wrap = (t, size, f) => { const out = []; for (const para of t.split('\n')) { let cur = ''; for (const w of para.split(' ')) { const nx = cur ? cur + ' ' + w : w; if (f.widthOfTextAtSize(nx, size) > 510) { out.push(cur); cur = w; } else cur = nx; } out.push(cur); } return out; };
  line(`Steuer ${year}${form ? ' - ' + form : ' - alle Belege'}`, 18, bold); yy -= 4;
  line(`Jaouher Mselmi · erstellt ${new Date().toLocaleDateString('de-DE')} mit Mein Leben`, 9, font, rgb(0.4, 0.4, 0.45)); yy -= 8;
  const total = items.reduce((s, t) => s + (t.amountCents || 0), 0);
  for (const t of items) {
    const c = hex(TAX_COLORS[t.category] || '#64748b');
    if (yy < 70) { page = pdf.addPage([595, 842]); yy = 800; }
    page.drawRectangle({ x: 36, y: yy - 3, width: 5, height: 13, color: c });
    line(`${t.title}`, 11, bold, rgb(0.1, 0.1, 0.12), 48); yy += 0;
    line(`${TAX_CATS[t.category]?.[0] || t.category} · ${t.date ? fd(t.date) : ''} · ${t.amountCents ? eur(t.amountCents) : 'Betrag offen'} · ${S.docs.filter(d => d.taxId === t.id).length} Beleg(e)`, 9, font, rgb(0.35, 0.35, 0.4), 48);
    yy -= 4;
  }
  yy -= 6; line(`Summe: ${eur(total)}`, 12, bold);
  // Notizen je Eintrag + Belege anhängen
  for (const t of items) {
    page = pdf.addPage([595, 842]); yy = 800;
    page.drawRectangle({ x: 0, y: 812, width: 595, height: 30, color: hex(TAX_COLORS[t.category] || '#64748b') });
    page.drawText(clean(t.title).slice(0, 80), { x: 40, y: 822, size: 13, font: bold, color: rgb(1, 1, 1) });
    yy = 790; line(`${TAX_CATS[t.category]?.[0] || ''} (${TAX_CATS[t.category]?.[1] || ''}) · ${t.amountCents ? eur(t.amountCents) : 'Betrag offen'}`, 10, bold); yy -= 4;
    line(t.notes || '', 9);
    for (const d of S.docs.filter(d => d.taxId === t.id)) {
      try {
        toast(`Hänge an: ${d.title}`);
        const bytes = await Store.docBytes(d);
        if (/pdf/i.test(d.mime || d.title)) { const src = await PDFDocument.load(bytes, { ignoreEncryption: true }); for (const p of await pdf.copyPages(src, src.getPageIndices())) pdf.addPage(p); }
        else if (/image/i.test(d.mime || '')) {
          const img = /png/i.test(d.mime) ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
          const pg = pdf.addPage([595, 842]); const s = Math.min(515 / img.width, 762 / img.height, 1);
          pg.drawImage(img, { x: 40, y: 802 - img.height * s, width: img.width * s, height: img.height * s });
          pg.drawText(clean(`${t.title} - ${d.title}`).slice(0, 95), { x: 40, y: 815, size: 9, font, color: rgb(0.3, 0.3, 0.35) });
        }
      } catch (e) { line(`(Beleg ${d.title} konnte nicht angehängt werden)`, 9, font, rgb(0.7, 0.1, 0.1)); }
    }
  }
  const out = await pdf.save();
  const name = `Steuer-${year}${form ? '-' + form.replace(/[^\p{L}\p{N}]+/gu, '-') : ''}.pdf`;
  showFile(new Blob([out], { type: 'application/pdf' }), name, true);
}

/* ---------- Tipps für die Steuererklärung ----------
 * Allgemeine Hinweise stehen hier; persönliche Tipps liegen verschlüsselt in den eigenen Daten (meta „taxTips<Jahr>“). */
const TAX_TIPS_GENERAL = [
  ['📅', 'Abgabe', 'Ohne Steuerberater/Lohnsteuerhilfeverein: Abgabe bis 31. Juli des Folgejahres in Mein ELSTER. Auf die Lohnsteuerbescheinigung warten (kommt meist im Februar).'],
  ['🧾', 'Belegabruf', 'In ELSTER den Belegabruf nutzen – Lohndaten, Kranken- und Rentenbeiträge werden automatisch übernommen.'],
  ['📎', 'Belege', 'Belege nur hochladen, wenn das Finanzamt sie verlangt – aber 4 Jahre aufheben. Hier: „📄 PDF“ pro Anlage.'],
];
function taxTipsCard(y) {
  const own = metaGet('taxTips' + y, []), tips = [...own, ...TAX_TIPS_GENERAL], note = metaGet('taxNotes' + y, '');
  return `<details class="card tips"><summary>💡 Tipps für die Steuererklärung ${y} (${tips.length})</summary>
    <ul class="tiplist">${tips.map(([i, h, t]) => `<li><span>${esc(i)}</span><div><b>${esc(h)}</b><small>${esc(t)}</small></div></li>`).join('')}</ul>
    <form data-taxnotes="${y}" class="form"><label class="field"><span>📝 Eigene Notizen – damit ich nichts vergesse</span><textarea name="n" rows="4" placeholder="z. B. Brille gekauft, Fortbildung im März …">${esc(note)}</textarea></label><button class="btn small" type="submit">Speichern</button></form>
    <p class="muted small">Keine Steuerberatung – im Zweifel ELSTER-Hilfe oder Lohnsteuerhilfeverein fragen.</p></details>`;
}

/* ---------- Schulden: wem schulde ich was, wer schuldet mir ---------- */
/* ---------- Schuldenfrei-Plan ---------- */
const debtRest = x => Math.max(0, (x.amount || 0) - (x.pays || []).reduce((s, p) => s + p.c, 0));
// Rate aus Feld oder aus der Notiz („100 € monatlich“), Start = erste Rate oder Fälligkeit
const debtRate = x => x.rate || Math.round(parseFloat(((x.note || '').match(/(\d+(?:[.,]\d{1,2})?)\s?€\s?(monatlich|pro monat|\/\s?monat)/i) || [])[1]?.replace(',', '.') || 0) * 100) || 0;
const debtStart = x => x.rateStart || (debtRate(x) && x.due) || '';
const monthIdx = d => { const [y, m] = d.split('-').map(Number); return y * 12 + m - 1; };
const idxLabel = i => `${monthName(`${Math.floor(i / 12)}-${pad(i % 12 + 1)}`)}`;
// durchschnittlicher Verkaufserlös pro Monat (letzte 6 Monate) × Anteil für Schulden
function saleExtraPerMonth(pct = 40) {
  const from = monthIdx(today()) - 6;
  const sold = S.sales.filter(x => x.status === 'verkauft' && x.soldDate && monthIdx(x.soldDate) >= from && monthIdx(x.soldDate) < monthIdx(today()));
  return Math.round(sold.reduce((s, x) => s + (x.soldCents || 0) - partnerShare(x), 0) / 6 * pct / 100);
}
function debtPlan(extra) {
  const now = monthIdx(today());
  const ds = metaGet('debts', []).filter(x => x.dir !== 'mir' && debtRest(x)).map(x => ({ x, rest: debtRest(x), rate: debtRate(x), start: debtStart(x) ? Math.max(now, monthIdx(debtStart(x))) : now, end: null }));
  for (let m = now; m < now + 240 && ds.some(d => d.rest > 0); m++) {
    for (const d of ds) if (d.rest > 0 && d.rate && m >= d.start) { d.rest -= Math.min(d.rate, d.rest); if (!d.rest) d.end = m; }
    let e = extra;   // Schneeball: Extra-Geld auf die kleinste offene Schuld
    while (e > 0) { const t = ds.filter(d => d.rest > 0).sort((a, b) => a.rest - b.rest)[0]; if (!t) break; const p = Math.min(e, t.rest); t.rest -= p; e -= p; if (!t.rest) t.end = m; }
  }
  const open = ds.filter(d => d.end === null);
  return { ds, end: open.length ? null : Math.max(now, ...ds.map(d => d.end)), open };
}
function debtPlanCard() {
  const all = metaGet('debts', []).filter(x => x.dir !== 'mir');
  const total = all.reduce((s, x) => s + (x.amount || 0), 0), rest = all.reduce((s, x) => s + debtRest(x), 0);
  if (!rest) return '';
  const extra = saleExtraPerMonth(), a = debtPlan(0), b = debtPlan(extra), rates = all.filter(x => debtRest(x)).reduce((s, x) => s + debtRate(x), 0);
  const line = d => `<li><span class="grow"><b>${esc(pName(d.x.person))}</b><small>${eur(debtRest(d.x))} offen${d.rate ? ` · ${eur(d.rate)}/Monat` : ' · keine feste Rate'}</small></span><span class="small">${d.end !== null ? '✅ ' + idxLabel(d.end) : '❔'}</span></li>`;
  return `<section class="card plan"><h2>🎯 Schuldenfrei-Plan</h2>
    <div class="split"><span>Abbezahlt</span><b>${eur(total - rest)} von ${eur(total)}</b></div><div class="prog"><i style="width:${Math.round((total - rest) / total * 100)}%"></i></div>
    <div class="grid2"><div><small>Nur mit Raten (${eur(rates)}/Monat)</small><b>${a.end !== null ? idxLabel(a.end) : 'offen'}</b></div><div><small>+ 40 % deiner Verkaufserlöse (≈ ${eur(extra)}/Monat)</small><b class="pos">${b.end !== null ? idxLabel(b.end) : 'offen'}</b></div></div>
    <ul class="list">${b.ds.sort((p, q) => (p.end ?? 9e9) - (q.end ?? 9e9)).map(line).join('')}</ul>
    ${b.open.length ? `<p class="muted small">❔ = noch kein Ende planbar: bei ${b.open.map(d => esc(pName(d.x.person))).join(', ')} fehlt eine Rate. Über ✏️ „Rate pro Monat“ eintragen.</p>` : ''}
    <p class="muted small">Verkaufs-Schätzung: Durchschnitt deiner Verkäufe der letzten 6 Monate (ohne Partner-Anteil) × 40 %, geht immer zuerst auf die kleinste Schuld.</p></section>`;
}
function vDebts(_, q) {
  const list = metaGet('debts', []), edit = q.get('edit'), e = edit ? list.find(x => x.id === edit) || {} : null;
  const rest = x => Math.max(0, (x.amount || 0) - (x.pays || []).reduce((s, p) => s + p.c, 0));
  // automatisch: 40 %-Anteile der Partner aus Verkäufen
  const auto = salePartners().map(p => { const r = S.sales.filter(x => x.partner === p && x.status === 'verkauft' && !x.partnerPaid); return { p, person: pName(p), n: r.length, c: r.reduce((s, x) => s + partnerShare(x), 0) }; }).filter(x => x.c);
  const ich = list.filter(x => x.dir !== 'mir' && rest(x)), mir = list.filter(x => x.dir === 'mir' && rest(x)), done = list.filter(x => !rest(x));
  const sumIch = ich.reduce((s, x) => s + rest(x), 0) + auto.reduce((s, x) => s + x.c, 0), sumMir = mir.reduce((s, x) => s + rest(x), 0);
  // pro Person zusammengefasst
  const per = {}; for (const x of ich) per[pName(x.person)] = (per[pName(x.person)] || 0) - rest(x); for (const x of mir) per[pName(x.person)] = (per[pName(x.person)] || 0) + rest(x); for (const x of auto) per[x.person] = (per[x.person] || 0) - x.c;
  const card = x => { const r = rest(x), paid = (x.amount || 0) - r; return `<section class="card"><div class="split"><h2>${x.dir === 'mir' ? '⬅️' : '➡️'} ${esc(pName(x.person))}</h2><span><a class="icon" href="#/schulden?edit=${x.id}">✏️</a><button class="icon" data-act="delDebt" data-id="${x.id}">🗑️</button></span></div>
    <div class="split"><b class="${x.dir === 'mir' ? 'pos' : 'neg'}">${eur(r)} offen</b><span class="muted">von ${eur(x.amount)}</span></div><div class="prog"><i style="width:${x.amount ? Math.round(paid / x.amount * 100) : 0}%"></i></div>
    <small class="muted">${x.dir === 'mir' ? 'schuldet mir' : 'ich schulde'}${x.rate ? ` · Rate ${eur(x.rate)}/Monat${x.rateStart ? ' ab ' + fd(x.rateStart) : ''}` : ''} · seit ${fd(x.date)}${x.due ? ` · fällig ${fd(x.due)}` : ''}${x.note ? ' · ' + esc(x.note) : ''}${(x.pays || []).length ? ` · ${x.pays.length} Zahlung(en): ${x.pays.map(p => fd(p.d).slice(0, 6) + ' ' + eur(p.c)).join(', ')}` : ''}</small>
    ${r ? `<form class="row" data-debtpay="${x.id}"><input name="amt" inputmode="decimal" placeholder="Zahlung (€)" style="flex:1"><button class="btn small primary">${x.dir === 'mir' ? 'Erhalten' : 'Bezahlt'}</button></form>` : ''}</section>`; };
  return {
    title: 'Schulden',
    body: `${geldNav('schulden')}${Object.keys(per).length ? `<section class="card"><h2>Pro Person</h2><ul class="list">${Object.entries(per).sort((a, b) => a[1] - b[1]).map(([p, c]) => `<li><span class="grow"><b>${esc(p)}</b><small>${c < 0 ? 'du schuldest' : c > 0 ? 'schuldet dir' : 'ausgeglichen'}</small></span><span class="amt ${c < 0 ? 'neg' : 'pos'}">${eur(Math.abs(c))}</span></li>`).join('')}</ul></section>` : ''}
    <section class="card grid2"><div><small>Ich schulde</small><b class="neg">${eur(sumIch)}</b></div><div><small>Mir schuldet man</small><b class="pos">${eur(sumMir)}</b></div></section>
    ${debtPlanCard()}
    ${auto.length ? `<section class="card"><h2>🏷️ Partner-Anteile aus Verkäufen (40 %)</h2><ul class="list">${auto.map(x => `<li><span class="grow"><b>${esc(x.person)}</b><small>40 % von ${x.n} verkauften Gerät(en), noch nicht bezahlt</small></span><span class="amt neg">${eur(x.c)}</span><button class="btn small" data-act="partnerPay" data-p="${esc(x.p)}">✓ bezahlt</button></li>`).join('')}</ul></section>` : ''}
    ${ich.map(card).join('')}${mir.map(card).join('')}
    <details class="card" ${e || !list.length ? 'open' : ''}><summary>${e?.id ? 'Bearbeiten' : '➕ Neue Schuld / Forderung'}</summary><form class="form" data-debt="${e?.id || ''}">
      <div class="seg"><label><input type="radio" name="dir" value="ich" ${e?.dir !== 'mir' ? 'checked' : ''}><span>➡️ Ich schulde</span></label><label><input type="radio" name="dir" value="mir" ${e?.dir === 'mir' ? 'checked' : ''}><span>⬅️ Schuldet mir</span></label></div>
      <label class="field"><span>Person</span><input name="person" list="debtppl" value="${esc(e?.person || '')}" required><datalist id="debtppl">${[...new Set([...list.map(x => x.person), ...salePartners().map(pName)])].map(p => `<option value="${esc(p)}">`).join('')}</datalist></label>
      <label class="field"><span>Betrag (€)</span><input name="amount" inputmode="decimal" value="${e?.amount ? (e.amount / 100).toFixed(2).replace('.', ',') : ''}" required></label>
      <label class="field"><span>Seit</span><input name="date" type="date" value="${esc(e?.date || today())}"></label>
      <label class="field"><span>Zurückzahlen bis (optional)</span><input name="due" type="date" value="${esc(e?.due || '')}"></label>
      <div class="grid2"><label class="field"><span>Rate pro Monat (€)</span><input name="rate" inputmode="decimal" value="${e?.rate ? (e.rate / 100).toFixed(2).replace('.', ',') : ''}" placeholder="optional"></label>
      <label class="field"><span>Erste Rate am</span><input name="rateStart" type="date" value="${esc(e?.rateStart || '')}"></label></div>
      <label class="field"><span>Wofür / Notiz</span><input name="note" value="${esc(e?.note || '')}"></label>
      <button class="btn primary" type="submit">Speichern</button></form></details>
    ${done.length ? `<details class="card"><summary>✅ Erledigt (${done.length})</summary>${done.map(card).join('')}</details>` : ''}`,
  };
}

/* ---------- 2: App-Sperre (PIN / Face-ID) ---------- */
const LOCK_MIN = 3;
let hiddenAt = 0;
const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
async function setPin(pin) { const salt = rid(); localStorage.setItem('lo_pin', salt + ':' + await sha(salt + pin)); }
async function checkPin(pin) { const [salt, h] = (localStorage.getItem('lo_pin') || ':').split(':'); return h && h === await sha(salt + pin); }
function lockApp() {
  if (!localStorage.getItem('lo_pin') || document.getElementById('lockscreen')) return;
  const d = document.createElement('div'); d.id = 'lockscreen';
  d.innerHTML = `<div class="lockbox"><div style="font-size:48px">🔒</div><h1>Mein Leben</h1><form data-unlockpin><input name="pin" type="password" inputmode="numeric" autocomplete="off" placeholder="PIN" autofocus><button class="btn primary">Entsperren</button></form>${localStorage.getItem('lo_bio') ? '<button class="btn" data-act="bioUnlock">Face-ID / Fingerabdruck</button>' : ''}</div>`;
  document.body.appendChild(d); setTimeout(() => d.querySelector('input')?.focus(), 50);
}
function unlockApp() { document.getElementById('lockscreen')?.remove(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) hiddenAt = Date.now(); else if (hiddenAt && Date.now() - hiddenAt > LOCK_MIN * 60e3) lockApp(); });
window.addEventListener('load', () => { if (localStorage.getItem('lo_pin')) setTimeout(lockApp, 300); });
async function bioRegister() {
  const cred = await navigator.credentials.create({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: 'Mein Leben' }, user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'mein-leben', displayName: 'Mein Leben' }, pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' }, timeout: 60000 } });
  localStorage.setItem('lo_bio', btoa(String.fromCharCode(...new Uint8Array(cred.rawId))));
}
async function bioCheck() {
  const id = Uint8Array.from(atob(localStorage.getItem('lo_bio') || ''), c => c.charCodeAt(0));
  const r = await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ type: 'public-key', id }], userVerification: 'required', timeout: 60000 } });
  return !!r;
}

/* ---------- 3: Wochen-Rückblick ---------- */
/* ---------- 5: Jahresbericht als PDF ---------- */
async function yearPdf(y) {
  toast('Erstelle Jahresbericht …');
  _pdfLib = _pdfLib || await import('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm');
  const { PDFDocument, StandardFonts, rgb } = _pdfLib;
  const pdf = await PDFDocument.create(), font = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const clean = s => String(s || '').replace(/€/g, 'EUR').replace(/[–—]/g, '-').replace(/[^\x20-\x7E -ÿ]/g, '');
  let page = pdf.addPage([595, 842]), yy = 790;
  const txt = (s, size = 10, f = font, x = 40, col = rgb(.1, .1, .15)) => { if (yy < 50) { page = pdf.addPage([595, 842]); yy = 800; } page.drawText(clean(s), { x, y: yy, size, font: f, color: col }); };
  const row = (l, r, f = font, col) => { txt(l, 10, f); const w = f.widthOfTextAtSize(clean(r), 10); page.drawText(clean(r), { x: 555 - w, y: yy, size: 10, font: f, color: col || rgb(.1, .1, .15) }); yy -= 15; };
  const head = s => { yy -= 10; if (yy < 90) { page = pdf.addPage([595, 842]); yy = 800; } page.drawRectangle({ x: 36, y: yy - 4, width: 523, height: 20, color: rgb(.31, .27, .9) }); page.drawText(clean(s), { x: 44, y: yy + 1, size: 11, font: bold, color: rgb(1, 1, 1) }); yy -= 24; };
  page.drawRectangle({ x: 0, y: 790, width: 595, height: 52, color: rgb(.31, .27, .9) });
  page.drawText(clean(`Jahresbericht ${y} - Mein Leben`), { x: 40, y: 810, size: 20, font: bold, color: rgb(1, 1, 1) }); yy = 765;
  const R = real(S.money.filter(m => (m.date || '').startsWith(String(y))));
  const inc = R.filter(m => m.amountCents > 0).reduce((s, m) => s + m.amountCents, 0), out = R.filter(m => m.amountCents < 0).reduce((s, m) => s - m.amountCents, 0);
  head('Überblick'); row('Einnahmen', eur(inc)); row('Ausgaben', eur(out)); row('Gewinn / übrig', eur(inc - out), bold); row('Sparquote', (inc ? Math.round((inc - out) / inc * 100) : 0) + ' %');
  const byCat = sign => { const o = {}; for (const m of R) if ((m.amountCents > 0) === (sign > 0)) o[m.category] = (o[m.category] || 0) + Math.abs(m.amountCents); return Object.entries(o).sort((a, b) => b[1] - a[1]); };
  head('Einnahmen nach Kategorie'); for (const [c, v] of byCat(1)) row(c, eur(v));
  head('Ausgaben nach Kategorie'); for (const [c, v] of byCat(-1)) row(c, eur(v));
  head('Monate'); for (let i = 1; i <= 12; i++) { const p = `${y}-${pad(i)}`, r = R.filter(m => m.date.startsWith(p)); const a = r.filter(m => m.amountCents > 0).reduce((s, m) => s + m.amountCents, 0), b = r.filter(m => m.amountCents < 0).reduce((s, m) => s - m.amountCents, 0); if (a || b) row(monthName(p), `+${eur(a)}   -${eur(b)}   = ${eur(a - b)}`); }
  const sold = S.sales.filter(x => x.status === 'verkauft' && (x.soldDate || '').startsWith(String(y)));
  head('Verkauf'); row('Verkäufe', String(sold.length)); row('Umsatz', eur(sold.reduce((s, x) => s + (x.soldCents || 0), 0))); row('Gewinn (wo Einkauf erfasst)', eur(sold.reduce((s, x) => s + saleProfit(x), 0)));
  const goals = metaGet('goals', []); if (goals.length) { head('Sparen'); for (const g of goals) row(`${g.name}${g.konto ? ' (' + g.konto + ')' : ''}`, `${eur(g.saved || 0)} von ${eur(g.target || 0)}`); }
  const debts = metaGet('debts', []).map(x => [x, Math.max(0, x.amount - (x.pays || []).reduce((s, p) => s + p.c, 0))]).filter(([, r]) => r);
  if (debts.length) { head('Offene Schulden / Forderungen'); for (const [x, r] of debts) row(`${x.dir === 'mir' ? 'schuldet mir' : 'ich schulde'}: ${x.person}`, eur(r)); }
  const T = S.tax.filter(t => t.year === y); if (T.length) { head(`Steuer ${y}`); for (const t of T) row(t.title.slice(0, 70), t.amountCents ? eur(t.amountCents) : 'offen'); }
  head('Verträge (feste Kosten)'); for (const c of S.contracts.filter(c => monthly(c))) row(`${c.name} (${c.company || ''})`.slice(0, 70), eur(monthly(c)) + '/Mon.');
  showFile(new Blob([await pdf.save()], { type: 'application/pdf' }), `Jahresbericht-${y}.pdf`, true);
}

/* ---------- 9: Personen-Ordner (Kind) ---------- */
const PLOG_KINDS = { arzt: '🩺 Arzt / U-Untersuchung', impfung: '💉 Impfung', kita: '🏫 Kita / Schule', krank: '🤒 Krankheit', foto: '📷 Erinnerung', sonst: '📝 Sonstiges' };
function vPerson(pid) {
  pid = pid || 'yanis'; const name = pid === 'yanis' ? nm('kind', 'Kind') : pid;
  const log = [...metaGet('person-' + pid, [])].sort((a, b) => b.date.localeCompare(a.date));
  const cons = S.contracts.filter(c => c.person === pid);
  const dl = S.deadlines.filter(d => !d.done && new RegExp(name, 'i').test(d.title)).sort((a, b) => a.due.localeCompare(b.due));
  const docs = S.docs.filter(d => d.personId === pid);
  return {
    title: `👦 ${name}`, back: '#/home',
    body: `<section class="card"><h2>Termine</h2>${dl.length ? `<ul class="list">${dl.map(d => `<li><a href="#/frist-edit/${d.id}"><span class="date">${fd(d.due)}</span><span><b>${esc(d.title)}</b></span></a></li>`).join('')}</ul>` : '<p class="muted small">Keine offenen Termine.</p>'}</section>
    <section class="card"><h2>Verträge (Kita, Versicherung …)</h2>${cons.length ? `<ul class="list">${cons.map(c => `<li><a href="#/vertrag/${c.id}"><span class="grow"><b>${esc(c.name)}</b><small>${esc(c.company || '')}</small></span><span class="amt">${c.premiumCents ? eur(c.premiumCents) : ''}</span></a></li>`).join('')}</ul>` : '<p class="muted small">–</p>'}</section>
    <section class="card"><h2>Verlauf</h2>${log.length ? `<ul class="list">${log.map(x => `<li><span class="date">${fd(x.date)}</span><span class="grow"><b>${esc(PLOG_KINDS[x.kind]?.split(' ')[0] || '')} ${esc(x.title)}</b>${x.note ? `<small>${esc(x.note)}</small>` : ''}</span><button class="icon" data-act="delMeta" data-meta="person-${pid}" data-id="${x.id}">🗑️</button></li>`).join('')}</ul>` : '<p class="muted small">Noch nichts eingetragen – z. B. U-Untersuchungen, Impfungen, Kita-Infos.</p>'}</section>
    <details class="card" ${log.length ? '' : 'open'}><summary>➕ Eintrag</summary><form class="form" data-plog="${pid}">
      <label class="field"><span>Art</span><select name="kind">${Object.entries(PLOG_KINDS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
      <label class="field"><span>Was?</span><input name="title" required placeholder="z. B. U9, Masern-Impfung, Elterngespräch"></label>
      <label class="field"><span>Datum</span><input name="date" type="date" value="${today()}"></label>
      <label class="field"><span>Notiz</span><input name="note"></label>
      <label class="field"><span>Nächster Termin (optional → Kalender)</span><input name="next" type="date"></label>
      <button class="btn primary">Speichern</button></form></details>
    <section class="card"><h2>Dokumente (${docs.length})</h2>${docs.length ? `<ul class="list">${docs.map(d => docRow(d)).join('')}</ul>` : '<p class="muted small">Impfpass, U-Heft, Kita-Vertrag, Geburtsurkunde … als Foto/PDF.</p>'}${uploadButtons(new URLSearchParams({ personId: pid }).toString())}</section>`,
  };
}

/* ---------- 10: Auto ---------- */
const AUTO_KINDS = { tanken: '⛽ Tanken / Laden', werkstatt: '🔧 Werkstatt', reifen: '🛞 Reifen', waesche: '🧽 Wäsche', parken: '🅿️ Parken / Maut', sonst: '📝 Sonstiges' };
function vAuto() {
  const v = metaGet('auto', {}), log = [...metaGet('autoLog', [])].sort((a, b) => b.date.localeCompare(a.date)), y = String(new Date().getFullYear());
  const auto = real(S.money).filter(m => m.category === 'Auto & Mobilität' && m.date.startsWith(y) && m.amountCents < 0);
  const sumBank = auto.reduce((s, m) => s - m.amountCents, 0), sumLog = log.filter(x => x.date.startsWith(y)).reduce((s, x) => s + x.cents, 0);
  return {
    title: '🚗 Auto', back: '#/home',
    body: `<section class="card grid2"><div><small>Auto-Kosten ${y} (Konto)</small><b class="neg">${eur(sumBank)}</b></div><div><small>Selbst erfasst ${y}</small><b class="neg">${eur(sumLog)}</b></div></section>
    <form class="card form" data-autoinfo><h2>Fahrzeug</h2>
      <label class="field"><span>Auto</span><input name="car" value="${esc(v.car || '')}" placeholder="z. B. Firmenwagen Peugeot 508"></label>
      <label class="field"><span>Kennzeichen</span><input name="plate" value="${esc(v.plate || '')}"></label>
      <label class="field"><span>TÜV / HU fällig</span><input name="tuev" type="date" value="${esc(v.tuev || '')}"></label>
      <label class="field"><span>Nächster Reifenwechsel</span><input name="tires" type="date" value="${esc(v.tires || '')}"></label>
      <label class="field"><span>Nächste Inspektion</span><input name="service" type="date" value="${esc(v.service || '')}"></label>
      <label class="field"><span>Notiz (Firmenwagen-Regeln, Tankkarte …)</span><input name="note" value="${esc(v.note || '')}"></label>
      <button class="btn primary">Speichern & Erinnerungen setzen</button></form>
    <details class="card"><summary>➕ Tanken / Werkstatt / Quittung erfassen</summary><form class="form" data-autolog>
      <label class="field"><span>Art</span><select name="kind">${Object.entries(AUTO_KINDS).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label>
      <label class="field"><span>Datum</span><input name="date" type="date" value="${today()}"></label>
      <label class="field"><span>Betrag (€)</span><input name="cost" inputmode="decimal"></label>
      <label class="field"><span>km-Stand</span><input name="km" inputmode="numeric"></label>
      <label class="field"><span>Notiz</span><input name="note"></label><button class="btn primary">Speichern</button></form></details>
    ${log.length ? `<section class="card"><h2>Fahrtenbuch & Quittungen</h2><ul class="list">${log.map(x => `<li><span class="date">${fd(x.date)}</span><span class="grow"><b>${esc(AUTO_KINDS[x.kind] || x.kind)}</b><small>${x.km ? x.km.toLocaleString('de-DE') + ' km · ' : ''}${esc(x.note)}</small></span><span class="amt neg">${x.cents ? eur(x.cents) : ''}</span><button class="icon" data-act="delMeta" data-meta="autoLog" data-id="${x.id}">🗑️</button></li>`).join('')}</ul></section>` : ''}
    <section class="card"><h2>Vom Konto (${auto.length})</h2><ul class="list">${auto.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30).map(m => `<li><a href="#/geld-edit/${m.id}"><span class="date">${fd(m.date).slice(0, 6)}</span><span><b>${esc(m.name)}</b></span><span class="amt neg">${eur(m.amountCents)}</span></a></li>`).join('')}</ul></section>
    <section class="card"><h2>Quittungen (Fotos)</h2>${S.docs.filter(d => d.personId === 'auto').map(d => docRow(d)).join('') || '<p class="muted small">Tankquittungen, Werkstattrechnungen …</p>'}${uploadButtons(new URLSearchParams({ personId: 'auto' }).toString())}</section>`,
  };
}

/* ---------- 11: Ausweise & Dokumente mit Ablaufdatum ---------- */
const ID_TYPES = ['Personalausweis', 'Reisepass', 'Führerschein', 'Aufenthaltstitel', 'Kinderreisepass', 'Krankenversicherungskarte', 'Bankkarte', 'Sonstiges'];
function vIds(_, q) {
  const l = [...metaGet('idDocs', [])].sort((a, b) => (a.until || '9').localeCompare(b.until || '9')), e = q.get('edit') ? l.find(x => x.id === q.get('edit')) : null, t = today();
  const st = u => !u ? '' : u < t ? '<span class="badge late">abgelaufen</span>' : u <= addDays(t, 90) ? '<span class="badge warnb">bald</span>' : '<span class="badge okb">gültig</span>';
  return {
    title: '🪪 Ausweise & Fristen', back: '#/home',
    body: `<p class="muted pad small">Nur Art, Person und Ablaufdatum – keine Ausweisnummern nötig. 3 Monate vorher kommt eine Erinnerung im Kalender.</p>
    <section class="card">${l.length ? `<ul class="list">${l.map(x => `<li><a href="#/ausweise?edit=${x.id}"><span class="grow"><b>${esc(x.type)} · ${esc(x.person)}</b><small>gültig bis ${x.until ? fd(x.until) : '–'}${x.note ? ' · ' + esc(x.note) : ''}</small></span>${st(x.until)}</a><button class="icon" data-act="delMeta" data-meta="idDocs" data-id="${x.id}">🗑️</button></li>`).join('')}</ul>` : '<p class="muted">Noch nichts eingetragen. Tipp: Nach der Einbürgerung den neuen deutschen Personalausweis und Reisepass eintragen.</p>'}</section>
    <details class="card" ${e || !l.length ? 'open' : ''}><summary>${e ? 'Bearbeiten' : '➕ Dokument hinzufügen'}</summary><form class="form" data-iddoc="${e?.id || ''}">
      <label class="field"><span>Art</span><select name="type">${ID_TYPES.map(x => `<option ${x === e?.type ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
      <label class="field"><span>Person</span><input name="person" list="idppl" value="${esc(e?.person || nm('ich', 'Ich'))}"><datalist id="idppl">${[nm('ich', ''), nm('frau', ''), nm('kind', '')].filter(Boolean).map(n => `<option value="${esc(n)}">`).join('')}</datalist></label>
      <label class="field"><span>Gültig bis</span><input name="until" type="date" value="${esc(e?.until || '')}" required></label>
      <label class="field"><span>Notiz</span><input name="note" value="${esc(e?.note || '')}"></label>
      <button class="btn primary">Speichern</button></form></details>`,
  };
}
