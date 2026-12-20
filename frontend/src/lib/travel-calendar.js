// Travel days from a calendar (fork addition): the private ICS address of a Google (or any) calendar,
// read by the server (GET /api/brain/travel, api/travel-calendar.js: a browser cannot fetch another
// site's calendar), and turned into the set of days you are away. The parser is here, pure, and
// hand-copied into api/travel-calendar.js; the tests mirror each other.
//
// A day counts as travel when an event that day has a travel word in its title or location
// (flight, hotel, airport, trip, travel, conference), or is a multi-day all-day event with one.
// Every day an event spans counts, its last day included for a timed event, excluded for an
// all-day one (ICS all-day DTEND is the day after).

export const TRAVEL_WORDS = /\b(flight|fly|flying|hotel|airport|trip|travel|travell?ing|conference|offsite|check-?in|layover|airbnb|marriott|hilton|hyatt|ua\d+|aa\d+|dl\d+|wn\d+)\b/i

function unfold(text) {
  return String(text || '').replace(/\r?\n[ \t]/g, '')
}

function parseDate(v) {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?/.exec(v || '')
  if (!m) return null
  const [, y, mo, d, h, mi, s, z] = m
  if (!h) return { allDay: true, date: new Date(Number(y), Number(mo) - 1, Number(d), 12) }
  const date = z ? new Date(Date.UTC(+y, mo - 1, +d, +h, +mi, +s)) : new Date(+y, mo - 1, +d, +h, +mi, +s)
  return { allDay: false, date }
}

const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')

/** The events in an ICS text: [{ title, location, start: Date, end: Date, allDay }]. */
export function parseIcs(text) {
  const out = []
  let cur = null
  for (const raw of unfold(text).split(/\r?\n/)) {
    if (raw === 'BEGIN:VEVENT') { cur = {}; continue }
    if (raw === 'END:VEVENT') { if (cur?.start) out.push(cur); cur = null; continue }
    if (!cur) continue
    const i = raw.indexOf(':')
    if (i < 0) continue
    const key = raw.slice(0, i).split(';')[0].toUpperCase()
    const val = raw.slice(i + 1)
    if (key === 'SUMMARY') cur.title = val.replace(/\\,/g, ',').replace(/\\n/g, ' ')
    else if (key === 'LOCATION') cur.location = val.replace(/\\,/g, ',')
    else if (key === 'DTSTART') { const p = parseDate(val); if (p) { cur.start = p.date; cur.allDay = p.allDay } }
    else if (key === 'DTEND') { const p = parseDate(val); if (p) cur.end = p.date }
  }
  return out
}

/** The ISO days an event covers. */
export function eventDays(ev) {
  const days = []
  const start = new Date(ev.start)
  let end = ev.end ? new Date(ev.end) : new Date(ev.start)
  if (ev.allDay && ev.end) end = new Date(end.getTime() - 86400000)
  const d = new Date(start.getFullYear(), start.getMonth(), start.getDate(), 12)
  const last = new Date(end.getFullYear(), end.getMonth(), end.getDate(), 12)
  for (let n = 0; d <= last && n < 60; n++) {
    days.push(iso(d))
    d.setDate(d.getDate() + 1)
  }
  return days
}

/** The travel days in an ICS text between `from` and `to` (ISO, inclusive), sorted. */
export function travelDaysOf(text, from, to) {
  const set = new Set()
  for (const ev of parseIcs(text)) {
    if (!TRAVEL_WORDS.test(`${ev.title || ''} ${ev.location || ''}`)) continue
    for (const d of eventDays(ev)) if (d >= from && d <= to) set.add(d)
  }
  return [...set].sort()
}
