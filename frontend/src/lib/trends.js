// Trends (fork addition): openGym and openNutrition side by side, week by week, and the one number a
// cut lives on: maintenance calories measured from your own log, not guessed from a formula.
//
// Maintenance = average intake − (trend weight change × energy per unit ÷ days). The weight change
// is read off the 7-day moving average (lib/plateau.js avgOn), so water swings wash out. It is only
// offered once the window has enough logged food days and weigh-ins to mean something, and its
// confidence says how much of the window was actually logged. A day with no food logged is left out
// of the intake average, never counted as zero.
//
// Weight is in the profile's unit (S.unit: 'lb' or 'kg'); energy per unit follows it.
import { brainOf } from './brain.js'
import { avgOn } from './plateau.js'
import { isLiftWorkout, isSwimWorkout } from './today-plan.js'
import { zone2Between } from './hr-zones.js'
import { adherence } from './rules.js'
import { topLiftsOf } from './report.js'
import { keyLiftsOf } from './key-lifts.ts'
import { e1rmSeries } from './onerm.ts'

export const KCAL_PER = { lb: 3500, kg: 7700 }
export const MAINT_MIN_FOOD_DAYS = 10
export const MAINT_MIN_WEIGHINS = 6

const DAY = 86400000
const ms = iso => new Date(iso + 'T12:00:00').getTime()
const isoOf = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') }
const back = (iso, n) => isoOf(ms(iso) - n * DAY)
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null
const num = v => (v != null && Number.isFinite(+v) ? +v : null)

/** Food days from the openNutrition link's cache within [from, to]: [{ d, kcal, protein, complete }]. */
export function foodDays(nutritionDays, from, to) {
  const out = []
  for (const [d, v] of Object.entries(nutritionDays || {})) {
    if (d < from || d > to || !v) continue
    const kcal = num(v.kcal ?? v.energy), protein = num(v.protein)
    if (kcal == null && protein == null) continue
    out.push({ d, kcal, protein, complete: v.partial !== true && v.complete !== false })
  }
  return out.sort((a, b) => (a.d < b.d ? -1 : 1))
}

/**
 * Maintenance over the `days` ending on `today`:
 * { kcal, intake, change, rate, foodDays, weighIns, confidence: 'high'|'medium'|'low' } or
 * { kcal: null, need: { foodDays, weighIns } } saying what is still missing.
 */
export function maintenanceOf(S, nutritionDays, today, days = 28) {
  const from = back(today, days - 1)
  const food = foodDays(nutritionDays, from, today).filter(f => f.kcal != null && f.complete)
  const weighIns = (S?.bodyweight || []).filter(b => b?.d >= from && b.d <= today && Number(b.w) > 0).length
  const startAvg = avgOn(S?.bodyweight, back(from, -6))   // first full week of the window
  const endAvg = avgOn(S?.bodyweight, today)
  if (food.length < MAINT_MIN_FOOD_DAYS || weighIns < MAINT_MIN_WEIGHINS || startAvg == null || endAvg == null) {
    return { kcal: null, need: { foodDays: Math.max(0, MAINT_MIN_FOOD_DAYS - food.length), weighIns: Math.max(0, MAINT_MIN_WEIGHINS - weighIns) } }
  }
  const per = KCAL_PER[S?.unit === 'kg' ? 'kg' : 'lb']
  const span = days - 7                                    // days between the two averages' midpoints
  const change = endAvg - startAvg
  const intake = mean(food.map(f => f.kcal))
  const kcal = Math.round((intake - (change * per) / span) / 10) * 10
  const share = food.length / days
  return {
    kcal, intake: Math.round(intake), change: Math.round(change * 10) / 10,
    rate: Math.round((change / span) * 7 * 100) / 100,
    foodDays: food.length, weighIns,
    confidence: share >= 0.8 && weighIns >= 12 ? 'high' : share >= 0.55 ? 'medium' : 'low',
  }
}

/** Weeks (Monday-start runs of 7 days ending on `today`), oldest first, `n` of them. */
export function weeksOf(S, nutritionDays, vitals, today, n = 12) {
  const brain = brainOf(S)
  const out = []
  for (let i = n - 1; i >= 0; i--) {
    const to = back(today, i * 7), from = back(to, 6)
    const food = foodDays(nutritionDays, from, to)
    const kc = food.filter(f => f.kcal != null && f.complete).map(f => f.kcal)
    const pr = food.filter(f => f.protein != null).map(f => f.protein)
    const ws = (S?.workouts || []).filter(w => w?.d >= from && w.d <= to)
    const vd = vitals?.days || {}
    const vIn = Object.keys(vd).filter(d => d >= from && d <= to)
    const sleep = vIn.map(d => num(vd[d]?.sleepMin)).filter(v => v > 0)
    const rhr = vIn.map(d => num(vd[d]?.rhr)).filter(v => v > 0)
    const hrv = vIn.map(d => num(vd[d]?.hrv)).filter(v => v > 0)
    const z2 = zone2Between(S, from, to)
    const w = avgOn(S?.bodyweight, to)
    out.push({
      from, to,
      weight: w == null ? null : Math.round(w * 10) / 10,
      kcal: kc.length ? Math.round(mean(kc)) : null,
      protein: pr.length ? Math.round(mean(pr)) : null,
      foodDays: food.length,
      lifts: new Set(ws.filter(isLiftWorkout).map(x => x.d)).size,
      swims: ws.filter(x => isSwimWorkout(x, S)).length,
      z2: z2.length,
      z2min: z2.reduce((s, z) => s + (z.min || 0), 0),
      sleepH: sleep.length ? Math.round((mean(sleep) / 60) * 10) / 10 : null,
      rhr: rhr.length ? Math.round(mean(rhr)) : null,
      hrv: hrv.length ? Math.round(mean(hrv)) : null,
      rules: adherence(S, from, to),
      targets: { lifts: brain.lifts?.[0] ?? null, z2: brain.z2 ?? null, protein: brain.proteinFloor || null },
    })
  }
  for (let i = 1; i < out.length; i++) {
    const a = out[i - 1].weight, b = out[i].weight
    out[i].delta = a != null && b != null ? Math.round((b - a) * 10) / 10 : null
  }
  if (out.length) out[0].delta = null
  return out
}

/** Weeks to the target weight at the current rate, or null when the rate does not head there. */
export function weeksToTarget(currentAvg, target, ratePerWeek) {
  if (currentAvg == null || !target || !ratePerWeek) return null
  const gap = target - currentAvg
  if (Math.abs(gap) < 0.5) return 0
  if (Math.sign(gap) !== Math.sign(ratePerWeek)) return null
  return Math.ceil(gap / ratePerWeek)
}

/**
 * Estimated 1RM of the lifts that matter over [from, to]: your key lifts (Stats), else the most
 * trained. [{ id, points: [{ d, t, y }], last, change, pct }]; change between the first and last
 * session in the range, pct as a share of the first.
 */
export function strengthOf(S, from, to, max = 4) {
  const keys = keyLiftsOf(S)
  const list = keys.length
    ? keys.slice(0, max).map(id => ({ id, points: e1rmSeries(S, id).filter(p => p.d >= from && p.d <= to).map(p => ({ d: p.d, t: p.t, y: p.y })) }))
    : topLiftsOf(S, (S?.workouts || []).filter(w => w?.d >= from && w.d <= to), { from, to }, max)
  return list.filter(l => l.points.length).map(l => {
    const first = l.points[0].y, last = l.points[l.points.length - 1].y
    return { id: l.id, points: l.points, last: Math.round(last * 10) / 10,
      change: l.points.length > 1 ? Math.round((last - first) * 10) / 10 : null,
      pct: l.points.length > 1 && first > 0 ? Math.round(((last - first) / first) * 1000) / 10 : null }
  })
}
