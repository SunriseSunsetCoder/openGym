// Your plan's daily rules (fork addition): the morning protein anchor, at most N processed
// proteins, at most N desserts. Ticked by hand on the Home card, one day at a time.
//
//   S.ruleLog = { 'YYYY-MM-DD': { anchor: bool, processed: n, dessert: n, _ts }, … }
//
// A stamped map (lib/sync-merge.ts STAMPED_MAPS, api/sync-stamps.js), so a day ticked on the phone
// and the laptop keeps the later version. Caps come from S.brain.rules (lib/brain.js).
import { brainOf } from './brain.js'

const isMap = v => !!v && typeof v === 'object' && !Array.isArray(v)
const cnt = v => { const n = Math.round(Number(v)); return Number.isFinite(n) && n > 0 ? Math.min(n, 9) : 0 }

/** The day's ticks: { anchor, processed, dessert, logged } (logged: anything was ticked). */
export function dayRules(S, iso) {
  const e = isMap(S?.ruleLog) ? S.ruleLog[iso] : null
  const r = { anchor: e?.anchor === true, processed: cnt(e?.processed), dessert: cnt(e?.dessert) }
  return { ...r, logged: !!e && (r.anchor || 'processed' in e || 'dessert' in e) }
}

/** S.ruleLog with `iso` patched ({ anchor } or { processed } / { dessert } as absolute counts). */
export function withDayRules(S, iso, patch, now = Date.now()) {
  const map = isMap(S?.ruleLog) ? { ...S.ruleLog } : {}
  const cur = isMap(map[iso]) ? map[iso] : {}
  const next = { ...cur, ...patch, _ts: now }
  if ('processed' in patch) next.processed = cnt(patch.processed)
  if ('dessert' in patch) next.dessert = cnt(patch.dessert)
  if ('anchor' in patch) next.anchor = patch.anchor === true
  map[iso] = next
  return map
}

/** Whether a day kept every rule it was ticked for: { anchor, processed, dessert, all }. */
export function keptOn(S, iso) {
  const b = brainOf(S).rules
  const d = dayRules(S, iso)
  const k = { anchor: d.anchor, processed: d.processed <= b.processedCap, dessert: d.dessert <= b.dessertCap }
  return { ...k, all: k.anchor && k.processed && k.dessert, logged: d.logged }
}

/** Adherence over [from, to]: share of ticked days that kept all rules, and per rule. null without ticks. */
export function adherence(S, from, to) {
  const map = isMap(S?.ruleLog) ? S.ruleLog : {}
  const days = Object.keys(map).filter(d => d >= from && d <= to).map(d => keptOn(S, d)).filter(k => k.logged)
  if (!days.length) return null
  const pct = f => Math.round((days.filter(f).length / days.length) * 100)
  return { days: days.length, all: pct(k => k.all), anchor: pct(k => k.anchor), processed: pct(k => k.processed), dessert: pct(k => k.dessert) }
}
