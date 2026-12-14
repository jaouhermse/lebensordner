'use strict';
/*
 * Kontoauszug-Import (CSV) – erkennt die Exporte deutscher Banken automatisch
 * (Sparkasse, ING, DKB, Volksbank/Raiffeisen, comdirect, Commerzbank, Postbank, N26 …)
 * und schlägt Kategorien vor (gelernte Regeln > Verträge > Stichwörter).
 */

/* ---------- Datei lesen ---------- */
function decodeBankFile(buf) {
  const u8 = new Uint8Array(buf);
  let text;
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(u8); }
  catch { text = new TextDecoder('windows-1252').decode(u8); }
  return text.replace(/^﻿/, '');
}
function parseCsv(text, delim) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; }
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === delim) { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cur); rows.push(row); row = []; cur = '';
    } else cur += c;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows.map(r => r.map(x => x.trim()));
}
function detectDelimiter(text) {
  const sample = text.split(/\r?\n/).slice(0, 40).join('\n');
  const count = d => (sample.match(new RegExp(d === '\t' ? '\\t' : '\\' + d, 'g')) || []).length;
  return [';', ',', '\t'].sort((a, b) => count(b) - count(a))[0];
}

/* ---------- Spalten erkennen ---------- */
const nh = s => String(s).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9*]/g, '');
const COLUMN_RULES = {
  date: [/^buchungstag$/, /^buchungsdatum$/, /^buchung$/, /^datum$/, /^date$/, /^buchungstagdatum/, /^wertstellung/, /^valuta/],
  amount: [/^betrag(eur|euro|€)?$/, /^umsatz(ineur|eur)?$/, /^brutto$/, /^gross$/, /^amount$/, /^betrag/, /^umsatz/, /^amount/, /^netto$/, /^net$/],
  debit: [/^soll$/, /^belastung/, /^ausgang/],
  credit: [/^haben$/, /^gutschrift/, /^eingang/],
  sign: [/^sollhaben$/, /^sh$/],
  payer: [/zahlungspflichtig/],
  payee: [/zahlungsempfaenger/],
  name: [/beguenstigterzahlungspflichtiger/, /namezahlungsbeteiligter/, /auftraggeberempfaenger/, /^name$/, /zahlungsbeteiligter/, /empfaenger/, /auftraggeber/, /gegenpartei/, /payee/, /beguenstigter/],
  purpose: [/verwendungszweck/, /^zweck/, /^reference/, /^beschreibung/, /^betreff$/, /^subject$/, /^artikelbezeichnung/, /^itemtitle/, /^hinweis$/, /^note$/],
  text: [/^buchungstext$/, /^vorgang$/, /^umsatzart$/, /^umsatztyp$/, /^buchungsart$/, /^transaktionstyp/, /^typ$/, /^type$/],
  status: [/^status$/],
  currency: [/^waehrung$/, /^currency$/],
  txid: [/^transaktionscode$/, /^transactionid$/],
  ownIban: [/^auftragskonto$/, /^ibanauftragskonto$/, /^kontonummerauftragskonto/],
  acctName: [/^kontoname$/, /^bezeichnungauftragskonto$/],
};
const EXCLUDE = {
  amount: /saldo|ursprung|auslagen|fremdwaehrung|kontostand|gebuehr|versand|versicherung|steuer|shipping|insurance|tax/,
  name: /email|adresse|iban|konto|bic|code/, payer: /email|adresse|iban|konto|bic/, payee: /email|adresse|iban|konto|bic/,
};
function findColumns(header) {
  const h = header.map(nh), used = new Set(), cols = {};
  for (const [key, patterns] of Object.entries(COLUMN_RULES)) {
    for (const p of patterns) {
      const i = h.findIndex((x, j) => !used.has(j) && p.test(x) && !(EXCLUDE[key] && EXCLUDE[key].test(x)));
      if (i >= 0) { cols[key] = i; used.add(i); break; }
    }
  }
  return cols;
}
function parseDate(s) {
  s = String(s || '').trim();
  let m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2}|\d{4})$/);
  if (m) { const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]); return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; }
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  return null;
}
function parseAmount(s) {
  let t = String(s || '').replace(/[€\s ]|EUR/gi, '');
  if (!t) return null;
  let neg = false;
  if (/^\(.*\)$/.test(t)) { neg = true; t = t.slice(1, -1); }
  if (/-$/.test(t)) { neg = true; t = t.slice(0, -1); }
  if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');      // 1.234,56
  else if (/\.\d{1,2}$/.test(t)) t = t.replace(/,/g, '');                   // 1,234.56
  else t = t.replace(/[.,]/g, '');
  const n = Number(t);
  if (!Number.isFinite(n)) return null;
  return Math.round(n * 100) * (neg ? -1 : 1);
}

/* Liest eine CSV-Datei und liefert { header, rows, cols, delim } */
function readStatement(text, colsOverride) {
  const delim = detectDelimiter(text);
  const all = parseCsv(text, delim).filter(r => r.some(x => x !== ''));
  let hi = -1, cols = null;
  for (let i = 0; i < Math.min(all.length, 40); i++) {
    const c = findColumns(all[i]);
    if (c.date !== undefined && (c.amount !== undefined || c.debit !== undefined)) { hi = i; cols = c; break; }
  }
  if (hi < 0) throw new Error('Keine Kopfzeile mit Datum und Betrag gefunden. Ist das ein CSV-Export deiner Bank?');
  const header = all[hi];
  if (colsOverride) cols = { ...cols, ...colsOverride };
  const source = cols.txid !== undefined || /paypal/i.test(all.slice(0, hi + 1).flat().join(' ')) ? 'paypal' : 'bank';
  return { header, data: all.slice(hi + 1), cols, delim, source, pre: all.slice(0, hi + 1).flat().join(' ') };
}
function statementRows(st) {
  const { data, cols } = st, out = [];
  const get = (r, k) => cols[k] !== undefined && cols[k] !== -1 ? (r[cols[k]] || '') : '';
  for (const r of data) {
    const date = parseDate(get(r, 'date'));
    if (!date) continue;
    let amount = cols.amount !== undefined && cols.amount !== -1 ? parseAmount(get(r, 'amount')) : null;
    if (amount === null && (cols.debit !== undefined || cols.credit !== undefined)) {
      const d = parseAmount(get(r, 'debit')), c = parseAmount(get(r, 'credit'));
      amount = c ? Math.abs(c) : d ? -Math.abs(d) : null;
    }
    if (amount === null || amount === 0) continue;
    if (/vorgemerkt|ausstehend|pending|storniert|abgelehnt|denied|reversed|canceled|cancelled/i.test(get(r, 'status'))) continue;
    const cur = get(r, 'currency').trim().toUpperCase();
    if (cur && cur !== 'EUR' && cur !== '€') continue;
    const sign = get(r, 'sign').trim().toUpperCase();
    if (sign === 'S' && amount > 0) amount = -amount;
    if (sign === 'H' && amount < 0) amount = -amount;
    let name = get(r, 'name');
    if (cols.payer !== undefined || cols.payee !== undefined) name = (amount < 0 ? get(r, 'payee') : get(r, 'payer')) || get(r, 'payee') || get(r, 'payer') || name;
    let purpose = get(r, 'purpose');
    const text = get(r, 'text');
    if (!name && text) { // comdirect u. a.: Name steckt im Buchungstext
      const m = text.match(/(?:Auftraggeber|Empfänger|Empfaenger):\s*(.+?)(?:\s+Buchungstext:|$)/i);
      name = m ? m[1] : '';
      if (!purpose) purpose = text.replace(/^.*Buchungstext:\s*/i, '');
    }
    const row = { date, amountCents: amount, name: name.replace(/\s+/g, ' ').trim(), purpose: purpose.replace(/\s+/g, ' ').trim(), text: text.trim(), src: st.source || 'bank' };
    if (/umbuchung/i.test(row.text) || OWN_NAMES.test(row.name) || (/umbuchung/i.test(row.purpose) && OWN_NAMES.test(r.join(' ')))) row.own = true;
    const ppm = row.name.match(/^paypal\s*\*\s*(.+)$/i);
    if (ppm) { row.name = ppm[1].trim() + ' (PayPal)'; row.viaPaypal = true; }
    // PayPal: Auf-/Abbuchungen vom Bankkonto sind nur Umbuchungen (stehen schon im Bank-Auszug)
    if (row.src === 'paypal' && PAYPAL_TRANSFER.test(`${row.text} ${row.name}`)) row.transfer = true;
    if (row.src === 'bank' && /paypal/i.test(row.name)) row.viaPaypal = true;
    out.push(row);
  }
  return out;
}

const PAYPAL_TRANSFER = /bankgutschrift|bankeinzahlung|einzahlung|abbuchung|auszahlung auf|bank deposit|withdrawal|transfer to bank|waehrungsumrechnung|währungsumrechnung|currency conversion|kartenbestaetigung|kartenbestätigung|autorisierung|authorization|allgemeine (abbuchung|gutschrift)|guthabenaufladung/i;

/* ---------- Text aus Screenshot (über Live Text / Google Lens kopiert) ---------- */
const MONTHS = { jan: 1, januar: 1, feb: 2, februar: 2, mrz: 3, maer: 3, märz: 3, maerz: 3, mar: 3, apr: 4, april: 4, mai: 5, jun: 6, juni: 6, jul: 7, juli: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9, okt: 10, oktober: 10, nov: 11, november: 11, dez: 12, dezember: 12 };
function pastedDate(line, ref) {
  const l = line.toLowerCase().trim();
  const y0 = ref.getFullYear();
  const ymd = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const back = (m, d) => { let y = y0; if (new Date(y, m - 1, d) > ref) y--; return ymd(y, m, d); }; // ohne Jahr: letzte 12 Monate
  if (/^(heute|today)\b/.test(l)) return ymd(y0, ref.getMonth() + 1, ref.getDate());
  if (/^(gestern|yesterday)\b/.test(l)) { const d = new Date(ref); d.setDate(d.getDate() - 1); return ymd(d.getFullYear(), d.getMonth() + 1, d.getDate()); }
  let m = l.match(/(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})?(?!\d)/);
  if (m) { const d = +m[1], mo = +m[2]; if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) return m[3] ? ymd(m[3].length === 2 ? 2000 + +m[3] : +m[3], mo, d) : back(mo, d); }
  m = l.match(/(\d{1,2})\.?\s+([a-zäö]{3,9})\.?(?:\s+(\d{4}))?/);
  if (m && MONTHS[m[2]]) { const d = +m[1]; return m[3] ? ymd(+m[3], MONTHS[m[2]], d) : back(MONTHS[m[2]], d); }
  return null;
}
const AMOUNT_RE = /([+\-−–]\s?)?(\d{1,3}(?:[.\s]\d{3})*|\d+),(\d{2})\s?(€|eur)?(\s?[+\-−–](?=\s|$)|\s[SH](?=\s|$))?/i;
function parsePastedText(text, ref = new Date()) {
  const lines = text.split(/\r?\n/).map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const out = []; let curDate = null, buf = [];
  for (const line of lines) {
    if (/kontostand|saldo|verfügbar|verfuegbar|guthaben|dispo|kreditrahmen|balance/i.test(line)) { buf = []; continue; }
    const am = line.match(AMOUNT_RE);
    const dt = pastedDate(line, ref);
    if (!am) {
      if (dt && line.replace(/[\d.,\s]|heute|gestern|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|mo|di|mi|do|fr|sa|so|[a-zäö]+\.?/gi, '').length === 0 && line.length < 30) { curDate = dt; buf = []; continue; }
      if (dt && line.length < 30) { curDate = dt; continue; }
      buf.push(line); continue;
    }
    const trail = (am[5] || '').trim().toUpperCase();
    const sign = (am[1] || '').trim() || (trail === 'H' ? '+' : trail === 'S' ? '-' : trail);
    let cents = Number(am[2].replace(/[.\s]/g, '')) * 100 + Number(am[3]);
    const signed = sign !== '';
    if (!sign || /[\-−–]/.test(sign)) cents = -cents;
    const before = line.slice(0, am.index).replace(/\b\d{1,2}\.\d{1,2}\.(\d{2,4})?/g, ' ').replace(/^(mo|di|mi|do|fr|sa|so)\.?,?\s/i, '').replace(/[\s|·•]+$/, '').replace(/\s+/g, ' ').trim();
    const parts = [...buf, before].filter(x => x && !AMOUNT_RE.test(x) && !/^(lastschrift|kartenzahlung|überweisung|ueberweisung|gutschrift|dauerauftrag|zahlung|payment|abgeschlossen|completed)$/i.test(x));
    const date = dt || buf.map(b => pastedDate(b, ref)).find(Boolean) || curDate || pastedDate('heute', ref);
    const name = (parts.find(p => !pastedDate(p, ref)) || '').slice(0, 80);
    const purpose = parts.filter(p => p !== name && !pastedDate(p, ref)).join(' · ').slice(0, 200);
    out.push({ date, amountCents: cents, name, purpose, text: buf.join(' '), src: 'text', unsigned: !signed });
    buf = [];
  }
  return out;
}

/* ---------- Duplikate ---------- */
const nk = s => String(s || '').toLowerCase().replace(/[^a-z0-9äöüß]/g, '');
const importKey = r => `${r.date}|${r.amountCents}|${nk(r.name).slice(0, 40)}|${nk(r.purpose).slice(0, 60)}`;
function markDuplicates(rows, existing) {
  const have = new Map();
  for (const m of existing) if (m.imp) { const base = m.imp.replace(/#\d+$/, ''); have.set(base, (have.get(base) || 0) + 1); }
  const seen = new Map();
  for (const r of rows) {
    const base = importKey(r), n = (seen.get(base) || 0) + 1;
    seen.set(base, n);
    r.imp = `${base}#${n}`;
    r.dup = (have.get(base) || 0) >= n;
  }
  return rows;
}

/* ---------- Kategorien ---------- */
const KEYWORDS = [
  // häufige Händler (zuerst geprüft)
  ['Erstattung', /auslagen|kulanz|cnfans|^douglas|r(ü|ue)ckzahlung/i, 1],
  ['Zinsen & Dividenden', /^c24 bank/i, 1],
  ['Tabak & Kiosk', /tabak|tobacco|sgat-vr|ls stresemannplatz|kiosk|lottoannahme|lotto/i, -1],
  ['Freizeit', /legoland|lego |freizeitland|liga der roboter|thewheel|gelateria|eisdiele/i, -1],
  ['Restaurant & Lieferdienst', /chicken|al king|brezen|holidays snc|bar gelateria|grill|kebap|kebab/i, -1],
  ['Streaming & Abos', /^google\b|google play|youtube|idrive\.com|livecareer/i, -1],
  ['Erstattung', /amazon payments|check24 vp hotel|mobilet|deutsche post|kaufland-marktplatz|^temu/i, 1],
  ['Familie & Freunde', /western union|moneygram|ria money|remitly|wise\.com/i, -1],
  ['Kind', /schwimmschule|schwimmkurs|monkey town|kinderturnen|spielplatz/i, -1],
  ['Spenden', /\bdlrg\b|avaaz/i, -1],
  ['Gesundheit', /\bapo\b|apo am|apogroup|medicon/i, -1],
  ['Urlaub', /tunisie|sfax|medina|agence |yasminet|garda|brennero|fraport|check24 vergleichsportal flu|flug/i, -1],
  ['Auto & Mobilität', /contipark|air-serv|parkplatz/i, -1],
  ['Freizeit', /groupon|cinecitta|hallenbad|laser|minigolf|bowling/i, -1],
  ['Restaurant & Lieferdienst', /sumup|zettle|gastro|gastr\b|frittenland|asia palast|panjabi|pinwei/i, -1],
  ['Lebensmittel', /\btgtg\b|minimarket/i, -1],
  ['Elektronik', /\bexpert\b|comhelp|comtrada/i, -1],
  ['Gebühren & Bank', /girocard|jahrespreis|sparkasse/i, -1],
  ['Online-Shopping', /kleinanzeigen\.de/i, -1],
  ['Online-Shopping', /paypal europe.*pp\.9181|^nya\*|internet downl/i, -1],
  ['Erstattung', /storno|abbuchung vom paypa|r(ü|ue)ckerstattung|gutschrift.*(amazon|temu|ebay)|aok-bayern/i, 1],
  ['Streaming & Abos', /apple services|apple\.com\/bill|disneyplus|disney\+|netflix|spotify|dazn|google one|youtube premium/i, -1],
  ['Bus & Bahn', /logpay|vag n(ü|ue)rnberg|\brvv\b|deutsche bahn|db vertrieb|flixbus/i, -1],
  ['Auto & Mobilität', /paybyphone|easypark|parkster|marktgarage|parkhaus|autopflege|autowasch|imo-auto|\bimo\b|tankstelle|aral|shell|esso|jet tank|total energies/i, -1],
  ['Restaurant & Lieferdienst', /takeaway|lieferando|grillmeister|amrest|kfc|burger king|mcdonald|five diner|pide|sofra|aladeen|nessma|saba jemen|street bar|sunrise gastro|con gusto|d(ö|oe)ner|pizzeria|restaurant|imbiss|caf(e|é)|wolt|uber eats/i, -1],
  ['Lebensmittel', /der beck|b(ä|ae|a)cker|baeckerei|backstube|brothaus|papperts|wuensche|w(ü|ue)nsche|too good to go|za-ra markt|inter-markt|netto|lidl|aldi|rewe|edeka|kaufland|penny|norma|globus/i, -1],
  ['Online-Shopping', /temu|ebay|amazon|cnfans|hood media|otto\.de|zalando|shein|aliexpress|hermes|deutsche post|\bdhl\b|mms e-commerce|kaufland-marktplatz/i, -1],
  ['Kredit & Raten', /ratepay|riverty|klarna|intrum|coeo|inkasso|creditreform|anyfin|ep bank/i, -1],
  ['Freizeit', /lotto|sala giochi|24 play|cinemaxx|kino|stadtbibliothek|cotton ?candy|spielhalle|bowling|freizeitpark|therme/i, -1],
  ['Kita & Schule', /kitafino|rotes kreuz kv|brk kv|kinderzentren|kita|kindergarten|kigaroo|kitea/i, -1],
  ['Gesundheit', /logop(ä|ae)die|apotheke|phcie|pharmacie|zahnarzt|praxis|klinik|physio/i, -1],
  ['Urlaub', /hotel|scandic|duty free|bytetravel|intair|newrest|booking\.com|airbnb|ryanair|lufthansa|tunisair|eurowings|condor/i, -1],
  ['Kleidung', /siemes|schuh|nkd|\bc&a\b|h&m|primark|deichmann|kik\b|tk ?maxx/i, -1],
  ['Drogerie', /douglas|\bdm\b|dm-drogerie|rossmann|m(ü|ue)ller drog/i, -1],
  ['Handy & Internet', /1\+1|1&1|drillisch|winsim|telefonica|\bo2\b|vodafone|telekom/i, -1],
  ['Gebühren & Bank', /b(ü|ue)rgerb(ü|ue)ro|stadt bamberg|stadt regensburg|stadt n(ü|ue)rnberg|abschluss|kontof(ü|ue)hrung|c24 bank/i, -1],
  ['Wohnen', /mieterhilfe|miete\b|hausverwaltung/i, -1],
  ['Spenden', /zeffy|islamisches zentrum|spende/i, -1],
  // Einnahmen (+)
  ['Gehalt', /\b(gehalt|lohn|bezuege|bezüge|entgelt|salary)\b/i, 1],
  ['Kindergeld', /kindergeld|familienkasse/i, 1],
  ['Elterngeld', /elterngeld/i, 1],
  ['Steuererstattung', /finanzamt|steuererstattung|est-erstattung/i, 1],
  ['Zinsen & Dividenden', /\b(zinsen|zinsgutschrift|dividende|ertragsgutschrift|ausschüttung|ausschuettung)\b/i, 1],
  ['Verkauf', /kleinanzeigen|\bebay\b|vinted|momox|rebuy/i, 1],
  ['Erstattung', /erstattung|rueckzahlung|rückzahlung|retoure|refund|gutschrift storno|rückerstattung/i, 1],
  ['Umbuchung (Eingang)', /umbuchung|übertrag|uebertrag|eigenes konto|tagesgeld/i, 1],
  // Ausgaben (−)
  ['Umbuchung', /umbuchung|übertrag auf|uebertrag auf|eigenes konto|an tagesgeld/i, -1],
  ['Sparen', /\b(sparplan|tagesgeld|depot|trade republic|scalable|sparkonto|bausparen|etf|wertpapier)\b/i, -1],
  ['Kredit & Raten', /\b(klarna|ratenkauf|ratenkredit|darlehen|tilgung|kreditrate|paypal ratenzahlung|santander|consors finanz)\b/i, -1],
  ['Steuern', /kfz-steuer|kraftfahrzeugsteuer|hauptzollamt|finanzamt|grundsteuer|hundesteuer/i, -1],
  ['Spenden', /spende|donation|unicef|caritas|diakonie|rotes kreuz|\bdrk\b|ärzte ohne grenzen|aerzte ohne grenzen|islamisches zentrum|moschee|zeffy|greenpeace|wwf|welthungerhilfe/i, -1],
  ['Kita & Schule', /\b(kita|kitea|kindergarten|krippe|schule|hort|kigaroo|tagesmutter|essensgeld)\b/i, -1],
  ['Strom & Gas', /stadtwerke|\bstrom\b|\bgas\b|e\.on|\beon\b|vattenfall|enbw|n-ergie|rewag|eprimo|tibber|octopus energy|ostrom|abschlag/i, -1],
  ['Wohnen', /\b(miete|vermieter|hausverwaltung|nebenkosten|rundfunk|ard zdf|wohnungsbau|wohnbau)\b/i, -1],
  ['Versicherungen', /versicherung|\b(huk|allianz|ergo|axa|generali|r\+v|devk|lvm|debeka|mvk|cosmos|signal iduna|wgv|hanse ?merkur|barmenia|check24 versich)\b/i, -1],
  ['Handy & Internet', /\b(telekom|vodafone|o2|telefonica|1&1|1und1|congstar|aldi talk|fraenk|freenet|winsim|pyur|netcologne|m-net|drillisch)\b/i, -1],
  ['Streaming & Abos', /\b(netflix|spotify|disney|dazn|sky|amazon prime|prime video|youtube|apple\.com\/bill|icloud|google one|google play|playstation|xbox|steam|audible|chatgpt|openai|microsoft 365|adobe)\b/i, -1],
  ['Lebensmittel', /\b(rewe|edeka|aldi|lidl|netto|penny|kaufland|norma|globus|tegut|denn'?s|alnatura|bio company|marktkauf|hit markt|baecker|bäcker|backhaus|metzger|hofladen|asia ?markt|türkischer markt|getränke)\b/i, -1],
  ['Drogerie', /\b(dm|dm-drogerie|rossmann|müller|mueller|budni)\b/i, -1],
  ['Restaurant & Lieferdienst', /\b(restaurant|lieferando|wolt|uber eats|mcdonald|burger king|kfc|subway|starbucks|cafe|café|döner|doener|pizza|imbiss|bistro)\b/i, -1],
  ['Bus & Bahn', /\b(db vertrieb|deutsche bahn|bahn\.de|flixbus|flixtrain|mvg|vgn|rvv|vrr|bvg|hvv|deutschlandticket|db fernverkehr)\b/i, -1],
  ['Auto & Mobilität', /\b(aral|shell|esso|total|jet|agip|eni|avia|tankstelle|parken|parkhaus|apcoa|adac|kfz|werkstatt|atu|autodoc|leasing|tesla|ladestation|carsharing|share now|sixt|europcar)\b/i, -1],
  ['Gesundheit', /apothek|zahnarzt|arztpraxis|physiotherap|krankenhaus|klinik|\b(arzt|praxis|optik|fielmann|shop-apotheke|docmorris|physio)\b/i, -1],
  ['Elektronik', /\b(mediamarkt|media markt|saturn|cyberport|notebooksbilliger|alternate|mindfactory|conrad|apple store|samsung|reichelt)\b/i, -1],
  ['Haushalt & Möbel', /\b(ikea|obi|bauhaus|hornbach|toom|hagebau|poco|xxxlutz|höffner|hoeffner|roller|jysk|depot|kik|action|tedi|woolworth)\b/i, -1],
  ['Kind', /\b(mytoys|baby-walz|babywalz|smyths|toys|kinderschuhe|windeln|jako-o)\b/i, -1],
  ['Kleidung', /\b(zalando|h&m|c&a|primark|zara|about you|deichmann|snipes|tk ?maxx|peek|bershka|uniqlo|shein)\b/i, -1],
  ['Bildung', /\b(udemy|coursera|volkshochschule|vhs|sprachkurs|fahrschule|thalia|hugendubel|buch)\b/i, -1],
  ['Freizeit', /\b(kino|cinema|fitness|mcfit|clever fit|tennis|sportverein|verein|schwimmbad|zoo|freizeitpark|eventim|ticketmaster)\b/i, -1],
  ['Urlaub', /\b(booking\.com|airbnb|expedia|lufthansa|ryanair|eurowings|condor|tui|hotel|check24 reise|holidaycheck)\b/i, -1],
  ['Gebühren & Bank', /kontoführung|kontofuehrung|entgelt|gebühr|gebuehr|zinsen soll|dispozins|kartenpreis/i, -1],
  ['Bargeld', /\b(geldautomat|bargeld|atm|auszahlung|cash)\b/i, -1],
];
function suggestCategory(r, rules, contracts) {
  const hay = `${r.name} ${r.purpose} ${r.text || ''}`;
  const lower = nk(hay);
  const isIn = r.amountCents > 0;
  if (r.own || /ines allaya/i.test(r.name || '')) return { category: isIn ? 'Umbuchung (Eingang)' : 'Umbuchung', why: 'eigenes Konto / Familie' };
  if (/^paypal\b|paypal europe|paypal \(europe\)/i.test(r.name || '') && !/ihr einkauf bei/i.test(r.purpose || '')) return { category: isIn ? 'Umbuchung (Eingang)' : 'Umbuchung', why: 'PayPal ↔ Bank' };
  const fits = cat => MONEY_IN.includes(cat) === isIn;
  // 1. eigene, gelernte Regeln (längste Übereinstimmung zuerst)
  const own = [...rules].sort((a, b) => b.match.length - a.match.length).find(x => x.match && lower.includes(nk(x.match)) && fits(x.category));
  if (own) return { category: own.category, why: 'Regel' };
  // 2. eigene Verträge (z. B. MVK -> Versicherungen)
  if (!isIn) for (const c of contracts) {
    const key = nk(c.company) || nk(c.name);
    if (key.length >= 3 && lower.includes(key)) {
      const t = typeof CONTRACT_TYPES !== 'undefined' ? CONTRACT_TYPES[c.type] : null;
      const cat = t?.[3] || (c.category === 'versicherung' ? 'Versicherungen' : c.category === 'wohnen' ? 'Wohnen' : null);
      if (cat) return { category: cat, why: 'Vertrag' };
    }
  }
  // 3. bekannte Stichwörter
  for (const [cat, re, sign] of KEYWORDS) if ((sign > 0) === isIn && re.test(hay)) return { category: cat, why: 'Stichwort' };
  return { category: isIn ? 'Sonstige Einnahme' : 'Sonstiges', why: '' };
}

/* ---------- Steuer-Vorschläge (nur Ausgaben) ----------
 * Hinweis: nur Vorschläge – ob und in welcher Höhe etwas absetzbar ist, entscheidet das Finanzamt.
 */
const TAX_KEYWORDS = [
  ['kinderbetreuung', /rotes kreuz kv|brk kv|kitea|kinderzentren|kigaroo|\b(kita|kindertagesstaette|kindertagesstätte|kindergarten|krippe|hort|tagesmutter|tagesvater|kinderbetreuung|ogs|mittagsbetreuung)\b/i],
  ['spenden', /zeffy|islamisches zentrum/i],
  ['vorsorge', /n(ü|ue)rnberger kranken|privathaftpflicht/i],
  ['spenden', /spende|donation|\b(unicef|caritas|diakonie|drk|rotes kreuz|aerzte ohne grenzen|ärzte ohne grenzen|misereor|brot fuer die welt|brot für die welt|welthungerhilfe|sos[- ]kinderdorf|greenpeace|wwf|nabu|amnesty|islamic relief|moschee|kirchengemeinde)\b/i],
  ['wk_sonst', /\b(gewerkschaft|ver\.?di|ig metall|igbce|gew|dbb|kontofuehrung|kontoführung|kontofuehrungsentgelt)\b/i],
  ['kinderbetreuung', /\b(kita|kindertagesstaette|kindertagesstätte|kindergarten|krippe|hort|tagesmutter|tagesvater|kinderbetreuung|ogs|mittagsbetreuung)\b/i],
  ['haushalt', /\b(handwerker|schornsteinfeger|kaminkehrer|hausmeister|gebaeudereinigung|gebäudereinigung|reinigungsservice|gartenpflege|winterdienst|elektro|sanitaer|sanitär|installateur|maler|fliesen|rohrreinigung|helpling|putzhilfe)\b/i],
  ['krankheit', /apotheke|arztpraxis|praxis dr|dr\.? med|zahnarzt|zahnaerzt|kieferorthop|physiotherap|krankengymnast|heilpraktiker|klinik|krankenhaus|\boptik|fielmann|hoergeraet|hörgerät|zuzahlung/i],
  ['wk_fortbildung', /\b(seminar|schulung|weiterbildung|fortbildung|zertifizierung|pruefungsgebuehr|prüfungsgebühr|udemy|coursera|linkedin learning|ihk|tuev akademie|tüv akademie|comptia|microsoft learn|pearson vue)\b/i],
  ['wk_arbeitsmittel', /\b(notebooksbilliger|cyberport|alternate|mindfactory|conrad|reichelt|fachbuch|fachliteratur|heise|c't|microsoft 365|office 365|adobe|jetbrains)\b/i],
  ['vorsorge', /\b(haftpflicht|unfallversicherung|berufsunfaehig|berufsunfähig|risikolebens|lebensversicherung|rentenversicherung|riester|ruerup|rürup|basisrente|pflegezusatz|krankenzusatz|zahnzusatz|kfz-?versicherung|autoversicherung)\b/i],
];
function suggestTax(r, contracts) {
  if (r.amountCents >= 0) return null;
  if (r.category === 'Arbeitsmaterial') return 'wk_arbeitsmittel';
  if (/kitafino|^umbuchung/i.test(`${r.name} ${r.category || ''}`)) return null;
  const hay = `${r.name} ${r.purpose} ${r.text || ''}`;
  for (const [key, re] of TAX_KEYWORDS) if (re.test(hay)) return key;
  const lower = nk(hay);
  for (const c of contracts || []) {
    const k = nk(c.company) || nk(c.name);
    if (k.length < 3 || !lower.includes(k)) continue;
    const t = typeof CONTRACT_TYPES !== 'undefined' ? CONTRACT_TYPES[c.type] : null;
    if (t) { if (t[2]) return t[2]; continue; }
    if (c.category === 'versicherung') return 'vorsorge';
  }
  return null;
}


/* ---------- Steuerbelege lesen (PDF-Text bzw. Texterkennung bei Fotos) ---------- */
const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/';
let _pdfjs = null, _ocr = null;
async function pdfText(buf, maxPages = 4) {
  if (!_pdfjs) {
    _pdfjs = await import(PDFJS + 'pdf.min.mjs');
    _pdfjs.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.mjs';
  }
  const doc = await _pdfjs.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise;
  let out = '';
  for (let i = 1; i <= Math.min(doc.numPages, maxPages); i++) {
    const c = await (await doc.getPage(i)).getTextContent();
    const rows = {};
    for (const it of c.items) { if (!it.str) continue; const y = Math.round(it.transform[5] / 3); (rows[y] ||= []).push(it); }
    out += Object.keys(rows).sort((a, b) => b - a).map(y => rows[y].sort((a, b) => a.transform[4] - b.transform[4]).map(x => x.str).join(' ')).join('\n') + '\n';
  }
  return out;
}
async function ocrText(blob, onProgress) {
  if (!_ocr) {
    const T = await import('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.esm.min.js');
    _ocr = await (T.default || T).createWorker('deu', 1, { logger: m => onProgress?.(m) });
  }
  const r = await _ocr.recognize(blob);
  return r.data.text || '';
}
async function readReceiptText(file, blob, onProgress) {
  try {
    if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) return await pdfText(await file.arrayBuffer());
    if ((file.type || '').startsWith('image/')) return await ocrText(blob || file, onProgress);
  } catch (e) { console.warn('Lesen fehlgeschlagen', e); }
  return '';
}
const TAX_TEXT = [
  ['nachweis', /lohnsteuerbescheinigung|elektronischen lohnsteuer|bescheinigung über|steuerbescheinigung|elster/i],
  ['spenden', /zuwendungsbest|spendenbescheinigung|spendenquittung|spende\b|mitgliedsbeitrag/i],
  ['kinderbetreuung', /kita|kindertages|kindergarten|kinderbetreuung|krippe|\bhort\b|tagesmutter|betreuungsbeitrag|betreuungsgeb/i],
  ['haushalt', /handwerker|nebenkostenabrechnung|betriebskostenabrechnung|haushaltsnah|§\s?35a|schornsteinfeger|kaminkehrer|hausmeister|treppenhausreinigung|gartenpflege/i],
  ['krankheit', /apotheke|zahnarzt|arztrechnung|privatrechnung|\brezept\b|eigenanteil|zuzahlung|brillengl|optik|physiotherap|heilpraktik|klinik|krankenhaus/i],
  ['vorsorge', /beitragsbescheinigung|krankenversicherung|pflegeversicherung|haftpflicht|unfallversicherung|berufsunf|lebensversicherung|rentenversicherung|riester|rürup|ruerup|versicherungsschein|beitragsrechnung/i],
  ['wk_homeoffice', /home.?office|homeoffice|arbeitszimmer|tagespauschale/i],
  ['wk_fortbildung', /seminar|schulung|weiterbildung|fortbildung|lehrgang|zertifizierung|prüfungsgeb|pruefungsgeb|teilnahmegeb|udemy|kursgeb/i],
  ['wk_fahrt', /fahrkarte|bahncard|deutschlandticket|db fernverkehr|deutsche bahn|reisekosten|hotelrechnung|übernachtung/i],
  ['wk_arbeitsmittel', /laptop|notebook|computer|monitor|bildschirm|tastatur|\bmaus\b|drucker|schreibtisch|bürostuhl|buerostuhl|headset|webcam|docking|software|lizenz|fachbuch|fachliteratur|smartphone|tablet/i],
  ['wk_sonst', /gewerkschaft|kontoführung|kontofuehrung|bewerbung|arbeitskleidung|berufskleidung|steuerberat|lohnsteuerhilfe/i],
];
function taxCategoryFromText(text, contracts) {
  for (const [k, re] of TAX_TEXT) if (re.test(text)) return k;
  return suggestTax({ name: text.slice(0, 400), purpose: '', text: '', amountCents: -1 }, contracts) || 'sonstiges';
}
function parseReceipt(text, fileName, contracts) {
  const all = `${text}\n${fileName}`;
  const lines = text.split(/\n/).map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
  let best = null;
  const re = /(\d{1,3}(?:[.\s]\d{3})*|\d+),(\d{2})(?!\d)/g;
  for (const l of lines) {
    const strong = /(gesamtbetrag|rechnungsbetrag|endbetrag|zu zahlen|zahlbetrag|gesamtsumme|summe brutto|brutto gesamt|total)/i.test(l);
    const weak = /(gesamt|summe|betrag|brutto|eur|€)/i.test(l);
    if (/mwst|ust\.|umsatzsteuer|netto|rabatt|saldo/i.test(l) && !strong) continue;
    for (const m of l.matchAll(re)) {
      const c = Number(m[1].replace(/[.\s]/g, '')) * 100 + Number(m[2]);
      if (c <= 0 || c > 5e7) continue;
      const score = (strong ? 2e9 : weak ? 1e9 : 0) + c;
      if (!best || score > best.score) best = { c, score };
    }
  }
  let date = null;
  const dl = lines.find(l => /(rechnungsdatum|belegdatum|datum|date)/i.test(l) && /\d{1,2}\.\d{1,2}\.\d{2,4}/.test(l)) || lines.find(l => /\d{1,2}\.\d{1,2}\.\d{4}/.test(l));
  if (dl) date = parseDate((dl.match(/\d{1,2}\.\d{1,2}\.(?:\d{4}|\d{2})/) || [])[0]);
  const base = fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  const vendor = lines.slice(0, 8).find(l => /[a-zäöü]{3}/i.test(l) && l.length <= 60 && !/rechnung|invoice|seite|page|datum|kunden|nr\.|beleg|quittung|www\.|@/i.test(l));
  const category = taxCategoryFromText(all, contracts);
  const title = (vendor && !/^(img|image|scan|foto|photo|dok|pxl)/i.test(vendor) ? vendor : base) || 'Beleg';
  return { amountCents: best?.c || 0, date, title: title.slice(0, 80), category, hasText: text.trim().length > 20 };
}


/* ---------- Konto erkennen (Bank / PayPal) ---------- */
function detectAccount(st, fileName) {
  if (!st) return '';
  if (st.source === 'paypal') return 'PayPal';
  if (st.cols && st.cols.acctName !== undefined) { const n = (st.data.find(r => r[st.cols.acctName]) || [])[st.cols.acctName]; if (n) return n.trim(); }
  const hay = `${st.pre || ''} ${fileName || ''}`.toLowerCase();
  const banks = [['ing', /\bing\b|ing-diba|umsatzanzeige/], ['DKB', /\bdkb\b|kontostand vom/], ['Sparkasse', /sparkasse|\bspk\b|camt/], ['comdirect', /comdirect/],
    ['Volksbank', /volksbank|raiffeisen|\bvr[ -]?bank|bezeichnung auftragskonto/], ['N26', /\bn26\b/], ['Postbank', /postbank/], ['Commerzbank', /commerzbank/],
    ['Revolut', /revolut/], ['Deutsche Bank', /deutsche bank/], ['Targobank', /targo/], ['Consorsbank', /consors/]];
  let name = '';
  for (const [n, re] of banks) if (re.test(hay)) { name = n === 'ing' ? 'ING' : n; break; }
  if (!name && st.cols.ownIban !== undefined) name = 'Sparkasse'; // CSV-CAMT-Format nutzen v. a. Sparkassen
  let iban = '';
  if (st.cols.ownIban !== undefined) iban = (st.data.find(r => r[st.cols.ownIban]) || [])[st.cols.ownIban] || '';
  if (!iban) iban = ((st.pre || '').match(/DE\d{2}[\d ]{12,30}/) || [''])[0];
  const tail = iban.replace(/\s/g, '').slice(-4);
  return (name || 'Girokonto') + (tail ? ` …${tail}` : '');
}

/* ---------- Spezielle PDF-Formate ---------- */
const OWN_NAMES = /jaouher\s+mselmi|mselmi\s+jaouher/i;
function detectPdfFormat(text) {
  if (/Transaktions(übersicht|uebersicht)/i.test(text) && /Brutto\s+Geb(ü|ue)hr\s+Netto/i.test(text)) return 'paypal';
  if (/Ums(ä|ae)tze/i.test(text) && /(Endsaldo|Startsaldo|Filterparameter)/i.test(text)) return 'vr';
  return 'generic';
}
// Volksbank/Raiffeisen/PSD „Umsätze“-PDF: Kopfzeile „Name  ±Betrag EUR“, dann „IBAN  Datum“, dann Verwendungszweck
function parseVrPdf(text) {
  const lines = text.split(/\n/).map(x => x.replace(/\s+/g, ' ').trim());
  const out = []; let cur = null; let start = null, end = null;
  const head = /^(.*?)\s*([+-]\d{1,3}(?:\.\d{3})*,\d{2}) ?EUR$/;
  const flush = () => { if (cur && cur.date) out.push(cur); cur = null; };
  for (const l of lines) {
    if (!l) continue;
    if (/Seite \d+ von \d+|Wir machen den Weg frei|Genossenschaftlichen FinanzGruppe/i.test(l)) continue;
    let m;
    if ((m = l.match(/\((Endsaldo|Startsaldo)\)\s*([+-][\d.]+,\d{2})/))) { const v = parseAmount(m[2]); if (/End/.test(m[1])) end = v; else start = v; continue; }
    if ((m = l.match(head)) && !/saldo/i.test(l)) {
      flush();
      cur = { name: m[1].trim(), amountCents: parseAmount(m[2]), date: null, purpose: '' };
      continue;
    }
    if (!cur) continue;
    if (!cur.date) {
      const ds = l.match(/\d{2}\.\d{2}\.\d{4}/g);
      if (ds) { cur.date = parseDate(ds[ds.length - 1]); const iban = l.match(/^[A-Z]{2}\d{2}[A-Z0-9]+/); if (iban) cur.iban = iban[0]; continue; }
    }
    cur.purpose = (cur.purpose + ' ' + l).trim();
  }
  flush();
  for (const r of out) {
    r.text = '';
    r.purpose = r.purpose.replace(/\s*(EREF|MREF|CRED|IBAN|BIC):.*$/i, '').trim();
    const pp = r.purpose.match(/Ihr Einkauf bei (.+?)(?:\s*$)/i);
    if (/paypal/i.test(r.name)) { r.viaPaypal = true; if (pp) { r.name = pp[1].replace(/\s*,.*$/, '').trim() + ' (PayPal)'; } }
    if (OWN_NAMES.test(r.name)) r.own = true;
    r.src = 'bank';
  }
  return { rows: out, start, end };
}
// PayPal „Transaktionsübersicht“-PDF
function parsePaypalPdf(text) {
  const lines = text.split(/\n/).map(x => x.replace(/\s+/g, ' ').trim());
  const out = []; let buf = [];
  const re = /^(\d{2}\.\d{2}\.\d{4})\s*(.*?)\s*(Abgeschlossen|Ausstehend|Storniert|Abgelehnt|Zurückerstattet|Rückgängig gemacht|Teilweise erstattet)\s+([A-Z]{3})\s+(-?[\d.]+,\d{2})\s+(-?[\d.]+,\d{2})\s+(-?[\d.]+,\d{2})/;
  for (const l of lines) {
    if (!l || /^Seite \d+|^Datum Beschreibung|bis \w+ \d{2}, \d{4}|^Transaktions(übersicht|uebersicht)$|@|^Jaouher Mselmi$/i.test(l)) continue;
    if (/^ID:/.test(l)) { buf = []; continue; }
    const m = l.match(re);
    if (!m) { buf.push(l); continue; }
    const desc = [...buf, m[2]].join(' ').replace(/\s+/g, ' ').trim();
    buf = [];
    const [type, ...rest] = desc.split(':');
    const merchant = rest.join(':').trim();
    const row = { date: parseDate(m[1]), status: m[3], currency: m[4], amountCents: parseAmount(m[5]), fee: parseAmount(m[6]), name: merchant || type.trim(), purpose: type.trim(), text: desc, src: 'paypal' };
    if (row.currency !== 'EUR' || row.status !== 'Abgeschlossen') continue;
    if (/autorisierung|einbehaltung|freigabe/i.test(type)) continue;              // nur Vormerkungen
    if (/bankgutschrift|abbuchung|auszahlung|einzahlung|w(ä|ae)hrungsumrechnung|guthabenaufladung|ach-|kreditkarte/i.test(type)) { row.transfer = true; }
    row.purpose = type.replace(/^Transaktions(übersicht|uebersicht)\s*/i, '').trim();
    out.push(row);
  }
  return { rows: out };
}
// Abgleich: Buchungen, die es in einem anderen Konto schon gibt (z. B. PayPal ↔ Bank)
function markCrossDuplicates(rows, existing) {
  const pool = existing.map(m => ({ d: new Date(m.date + 'T12:00:00').getTime(), a: m.amountCents, used: false }));
  for (const r of rows) {
    if (r.src !== 'paypal' || r.transfer) continue;
    const d = new Date(r.date + 'T12:00:00').getTime();
    const hit = pool.find(p => !p.used && p.a === r.amountCents && Math.abs(p.d - d) <= 6 * 864e5);
    if (hit) { hit.used = true; r.dupOther = true; }
  }
  return rows;
}
function parseStatementPdfText(text) {
  const f = detectPdfFormat(text);
  if (f === 'vr') return { format: 'vr', ...parseVrPdf(text) };
  if (f === 'paypal') return { format: 'paypal', ...parsePaypalPdf(text) };
  return { format: 'generic', rows: parsePastedText(text, new Date()) };
}

function detectPdfAccount(text, format, fileName) {
  if (format === 'paypal') return 'PayPal';
  const t = text.slice(0, 4000);
  const iban = (t.match(/IBAN\s+([A-Z]{2}\d{2}[\d ]{10,30})/) || [])[1] || (fileName.match(/DE\d{20}/) || [''])[0];
  const tail = iban ? ' …' + iban.replace(/\s/g, '').slice(-4) : '';
  if (/\bPSD\b|GENODEF1P17/i.test(t)) return 'PSD Bank' + tail;
  if (format === 'vr') return 'Volksbank' + tail;
  return detectAccount({ pre: t, cols: {}, data: [] }, fileName);
}
