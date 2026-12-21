// Saved meals and daily protein (fork addition). Meals you eat again and again, logged with one tap,
// and the day's protein against your floor (S.brain.proteinFloor).
//
//   S.meals   = { '<id>': { name, p, kcal, _ts }, … }               a cleared meal is { _ts }
//   S.mealLog = { 'YYYY-MM-DD': { items: { '<mealId>': count }, _ts }, … }
//
// Both are stamped maps (lib/sync-merge.ts STAMPED_MAPS, api/sync-stamps.js): the phone and the
// laptop each keep the meals they saved, and a day logged on both keeps the later version.

const isMap = v => !!v && typeof v === 'object' && !Array.isArray(v)
const num = (v, max) => {
  const n = Math.round(Number(v) * 10) / 10
  return Number.isFinite(n) && n >= 0 && n <= max ? n : null
}
export const MEALS_MAX = 60
export const COUNT_MAX = 9

/** A stored meal read back, or null for a cleared or malformed one. */
export function readMeal(e) {
  if (!isMap(e) || typeof e.name !== 'string' || !e.name.trim()) return null
  return { name: e.name.trim().slice(0, 60), p: num(e.p, 300) ?? 0, kcal: num(e.kcal, 5000) ?? 0 }
}

/** The saved meals, most protein first: [{ id, name, p, kcal }]. */
export function mealsOf(S) {
  const map = isMap(S?.meals) ? S.meals : {}
  const out = []
  for (const [id, e] of Object.entries(map)) { const m = readMeal(e); if (m) out.push({ id, ...m }) }
  return out.sort((a, b) => b.p - a.p || a.name.localeCompare(b.name))
}

/** S.meals with a meal saved (new id when `id` is null) or cleared (`meal` null). */
export function withMeal(S, id, meal, now = Date.now()) {
  const map = isMap(S?.meals) ? { ...S.meals } : {}
  const key = id || 'm' + now.toString(36) + Math.random().toString(36).slice(2, 6)
  if (!meal) { map[key] = { _ts: now }; return map }
  const m = readMeal(meal)
  if (!m) return map
  if (!id && Object.values(map).filter(readMeal).length >= MEALS_MAX) return map
  map[key] = { ...m, _ts: now }
  return map
}

/** The day's log: { mealId: count }. */
export function dayLog(S, iso) {
  const e = isMap(S?.mealLog) ? S.mealLog[iso] : null
  const items = isMap(e?.items) ? e.items : {}
  const out = {}
  for (const [k, v] of Object.entries(items)) { const n = Math.round(Number(v)); if (n > 0) out[k] = Math.min(n, COUNT_MAX) }
  return out
}

/** S.mealLog with `mealId` on `iso` moved by `delta` (+1 to log, -1 to take one back). */
export function withMealLogged(S, iso, mealId, delta, now = Date.now()) {
  const map = isMap(S?.mealLog) ? { ...S.mealLog } : {}
  const items = { ...dayLog(S, iso) }
  const n = Math.max(0, Math.min(COUNT_MAX, (items[mealId] || 0) + delta))
  if (n) items[mealId] = n
  else delete items[mealId]
  map[iso] = { items, _ts: now }
  return map
}

/** The day's totals: { p, kcal, n } from the saved meals (a meal since cleared counts as nothing). */
export function dayTotals(S, iso) {
  const meals = Object.fromEntries(mealsOf(S).map(m => [m.id, m]))
  let p = 0, kcal = 0, n = 0
  for (const [id, c] of Object.entries(dayLog(S, iso))) {
    const m = meals[id]
    if (!m) continue
    p += m.p * c; kcal += m.kcal * c; n += c
  }
  return { p: Math.round(p), kcal: Math.round(kcal), n }
}

/** The mean daily protein over the logged days of the `days` up to `today`, or null with none logged. */
export function proteinAverage(S, today, days = 7) {
  const vals = []
  const d = new Date(today + 'T12:00:00')
  for (let i = 0; i < days; i++) {
    const iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
    const t = dayTotals(S, iso)
    if (t.n) vals.push(t.p)
    d.setDate(d.getDate() - 1)
  }
  return vals.length ? { p: Math.round(vals.reduce((a, b) => a + b, 0) / vals.length), days: vals.length } : null
}

/**
 * Protein from openNutrition (fork addition), when this device is linked (lib/sister-nutrition.js).
 * `days` is the link's cache ({ iso: { date, protein, kcal, target } }). Returns the day itself and
 * the average over the logged days among the last `n`, or nulls. A day not logged is not a zero.
 */
export function linkedProtein(days, today, n = 7) {
  const map = days && typeof days === 'object' ? days : {}
  const d = new Date(today + 'T12:00:00')
  const vals = []
  for (let i = 0; i < n; i++) {
    const iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
    const v = map[iso]?.protein
    if (v != null && Number.isFinite(+v)) vals.push(+v)
    d.setDate(d.getDate() - 1)
  }
  const day = map[today] || null
  return {
    today: day,
    avg: vals.length ? { p: Math.round(vals.reduce((a, b) => a + b, 0) / vals.length), days: vals.length } : null,
  }
}
