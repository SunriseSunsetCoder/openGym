/* Travel days from a calendar (fork addition). Hand copy of frontend/src/lib/travel-calendar.js
 * (the api image cannot import the frontend): change both together; the tests mirror each other
 * (frontend/src/lib/brain-fork.test.js, api/test/travel-calendar.test.js). Plus the fetch: the
 * private ICS address of a calendar, read here because a browser cannot fetch another site's
 * calendar. Public internet only (net-guard outboundLookup), https only, 2 MB at most. */
import https from 'node:https';
import { outboundLookup } from './net-guard.js';

export const TRAVEL_WORDS = /\b(flight|fly|flying|hotel|airport|trip|travel|travell?ing|conference|offsite|check-?in|layover|airbnb|marriott|hilton|hyatt|ua\d+|aa\d+|dl\d+|wn\d+)\b/i;
export const ICS_MAX_BYTES = 2 * 1024 * 1024;

const unfold = text => String(text || '').replace(/\r?\n[ \t]/g, '');
function parseDate(v) {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?/.exec(v || '');
  if (!m) return null;
  const [, y, mo, d, h, mi, s, z] = m;
  if (!h) return { allDay: true, date: new Date(Number(y), Number(mo) - 1, Number(d), 12) };
  const date = z ? new Date(Date.UTC(+y, mo - 1, +d, +h, +mi, +s)) : new Date(+y, mo - 1, +d, +h, +mi, +s);
  return { allDay: false, date };
}
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

export function parseIcs(text) {
  const out = [];
  let cur = null;
  for (const raw of unfold(text).split(/\r?\n/)) {
    if (raw === 'BEGIN:VEVENT') { cur = {}; continue; }
    if (raw === 'END:VEVENT') { if (cur?.start) out.push(cur); cur = null; continue; }
    if (!cur) continue;
    const i = raw.indexOf(':');
    if (i < 0) continue;
    const key = raw.slice(0, i).split(';')[0].toUpperCase();
    const val = raw.slice(i + 1);
    if (key === 'SUMMARY') cur.title = val.replace(/\\,/g, ',').replace(/\\n/g, ' ');
    else if (key === 'LOCATION') cur.location = val.replace(/\\,/g, ',');
    else if (key === 'DTSTART') { const p = parseDate(val); if (p) { cur.start = p.date; cur.allDay = p.allDay; } }
    else if (key === 'DTEND') { const p = parseDate(val); if (p) cur.end = p.date; }
  }
  return out;
}

export function eventDays(ev) {
  const days = [];
  const start = new Date(ev.start);
  let end = ev.end ? new Date(ev.end) : new Date(ev.start);
  if (ev.allDay && ev.end) end = new Date(end.getTime() - 86400000);
  const d = new Date(start.getFullYear(), start.getMonth(), start.getDate(), 12);
  const last = new Date(end.getFullYear(), end.getMonth(), end.getDate(), 12);
  for (let n = 0; d <= last && n < 60; n++) { days.push(iso(d)); d.setDate(d.getDate() + 1); }
  return days;
}

export function travelDaysOf(text, from, to) {
  const set = new Set();
  for (const ev of parseIcs(text)) {
    if (!TRAVEL_WORDS.test(`${ev.title || ''} ${ev.location || ''}`)) continue;
    for (const d of eventDays(ev)) if (d >= from && d <= to) set.add(d);
  }
  return [...set].sort();
}

/** The address as one we will fetch: webcal:// read as https://, anything not https refused. */
export function icsUrlOf(raw) {
  const s = String(raw || '').trim().replace(/^webcal:\/\//i, 'https://');
  try {
    const u = new URL(s);
    return u.protocol === 'https:' ? u : null;
  } catch { return null; }
}

const LOOKUP = outboundLookup();

/** The calendar's text, following at most two redirects. */
export function fetchIcs(url, { redirects = 2, timeoutMs = 10000 } = {}) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { lookup: LOOKUP, timeout: timeoutMs, headers: { Accept: 'text/calendar' } }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && redirects > 0) {
        res.resume();
        const next = icsUrlOf(new URL(res.headers.location, url).href);
        if (!next) return reject(new Error('redirect-refused'));
        return resolve(fetchIcs(next, { redirects: redirects - 1, timeoutMs }));
      }
      if (res.statusCode !== 200) { res.resume(); return reject(new Error('status-' + res.statusCode)); }
      let size = 0;
      const chunks = [];
      res.on('data', c => {
        size += c.length;
        if (size > ICS_MAX_BYTES) { req.destroy(new Error('too-large')); return; }
        chunks.push(c);
      });
      res.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
      res.on('error', reject);
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
  });
}
