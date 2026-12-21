// Plateau check (fork addition): is body weight moving the way the recomp phase wants, and if not,
// which lever looks loose? Weight is read as a 7-day moving average so a salty dinner is not a trend.
//
// The phase (S.brain.phase) sets the expected direction: a cut wants the average down at least
// CUT_MIN_RATE a week, a bulk wants it up no faster than BULK_MAX_RATE, maintain wants it within
// MAINTAIN_BAND. With fewer than MIN_WEIGHINS weigh-ins over the window there is nothing to say.
import { brainOf } from './brain.js'
import { proteinAverage, linkedProtein } from './meals.js'
import { zone2Between } from './hr-zones.js'

export const WINDOW_DAYS = 21
export const MIN_WEIGHINS = 8
export const CUT_MIN_RATE = 0.25    // per week, in the profile's unit (lb or kg read the same way)
export const BULK_MAX_RATE = 0.5
export const MAINTAIN_BAND = 0.5

const DAY = 86400000
const t = iso => new Date(iso + 'T12:00:00').getTime()
const isoOf = ms => { const d = new Date(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') }

/** The 7-day moving average of weigh-ins ending on `iso`, or null with no weigh-in that week. */
export function avgOn(bodyweight, iso) {
  const end = t(iso), start = end - 6 * DAY
  const vals = (bodyweight || []).filter(b => b?.d && Number(b.w) > 0 && t(b.d) >= start && t(b.d) <= end).map(b => Number(b.w))
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null
}

/** The weekly rate of change of the moving average over the window (least squares), or null. */
export function weeklyRate(bodyweight, today, days = WINDOW_DAYS) {
  const n = (bodyweight || []).filter(b => b?.d && t(b.d) > t(today) - days * DAY && t(b.d) <= t(today)).length
  if (n < MIN_WEIGHINS) return null
  const pts = []
  for (let i = days - 1; i >= 0; i--) {
    const iso = isoOf(t(today) - i * DAY)
    const a = avgOn(bodyweight, iso)
    if (a != null) pts.push([days - 1 - i, a])
  }
  if (pts.length < 7) return null
  const mx = pts.reduce((s, p) => s + p[0], 0) / pts.length, my = pts.reduce((s, p) => s + p[1], 0) / pts.length
  let num = 0, den = 0
  for (const [x, y] of pts) { num += (x - mx) * (y - my); den += (x - mx) ** 2 }
  return den ? Math.round((num / den) * 7 * 100) / 100 : null
}

/**
 * { status: 'on-track' | 'plateau' | 'too-fast' | 'unknown', rate, avg, phase, levers: [...] }.
 * Levers are only the ones the log can show: protein under the floor, Zone 2 under the quota.
 * `nutritionDays`: openNutrition's days when this device is linked (lib/sister-nutrition.js); its
 * protein then stands in for the saved-meal log.
 */
export function plateauCheck(S, today, nutritionDays = null) {
  const brain = brainOf(S)
  const rate = weeklyRate(S?.bodyweight, today)
  const avg = avgOn(S?.bodyweight, today)
  if (rate == null) return { status: 'unknown', rate: null, avg, phase: brain.phase, levers: [] }
  let status = 'on-track'
  if (brain.phase === 'cut') status = rate > -CUT_MIN_RATE ? 'plateau' : rate < -1.5 ? 'too-fast' : 'on-track'
  else if (brain.phase === 'bulk') status = rate > BULK_MAX_RATE ? 'too-fast' : rate <= 0 ? 'plateau' : 'on-track'
  else status = Math.abs(rate) > MAINTAIN_BAND ? 'too-fast' : 'on-track'
  const levers = []
  if (status === 'plateau') {
    const prot = nutritionDays ? linkedProtein(nutritionDays, today, 7).avg : proteinAverage(S, today, 7)
    if (brain.proteinFloor && prot && prot.p < brain.proteinFloor) levers.push({ kind: 'protein', value: prot.p, target: brain.proteinFloor })
    const from = isoOf(t(today) - 13 * DAY)
    const z2 = zone2Between(S, from, today).length
    if (brain.z2 && z2 < brain.z2 * 2) levers.push({ kind: 'z2', value: z2, target: brain.z2 * 2 })
  }
  return { status, rate, avg: avg && Math.round(avg * 10) / 10, phase: brain.phase, levers }
}
