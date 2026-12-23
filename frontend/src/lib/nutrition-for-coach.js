// Fork: what the Coach is told about food, from this device's openNutrition link
// (lib/sister-nutrition.js). Sent with a review or a question; bounded again on the server
// (api/coach/core/context.js cleanNutrition). Nothing is sent when the device is not linked.
import { loadLink } from './sister-nutrition.js'
import { maintenanceOf, foodDays } from './trends.js'
import { phaseOf } from './phase.js'
import { avgOn } from './plateau.js'
import { brainOf } from './brain.js'
import { adherence } from './rules.js'

const isoBack = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() - n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') }

export function nutritionForCoach(S, today, link = loadLink()) {
  if (!link?.days) return null
  const days = foodDays(link.days, isoBack(today, 27), today)
  if (!days.length) return null
  const week = days.filter(d => d.d >= isoBack(today, 6))
  const kc = week.filter(d => d.kcal != null && d.complete).map(d => d.kcal)
  const pr = week.filter(d => d.protein != null).map(d => d.protein)
  const mean = a => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null)
  const m = maintenanceOf(S, link.days, today, 28)
  const p = phaseOf(S, m, avgOn(S?.bodyweight, today), today)
  const b = brainOf(S)
  const rules = b.rules.on ? adherence(S, isoBack(today, 6), today) : null
  return {
    unit: S?.unit === 'kg' ? 'kg' : 'lb',
    days: days.map(d => ({ d: d.d, kcal: d.kcal, protein: d.protein, ...(d.complete ? {} : { partial: true }) })),
    avg7: { kcal: mean(kc), protein: mean(pr), days: week.length },
    ...(m.kcal != null ? { maintenance: { kcal: m.kcal, confidence: m.confidence, ratePerWeek: m.rate } } : {}),
    phase: { phase: p.phase, targetKcal: p.target.kcal, goal: p.goal, stretch: p.stretch, rate: p.target.rate },
    ...(b.proteinFloor ? { proteinFloor: b.proteinFloor } : {}),
    ...(rules ? { rules } : {}),
  }
}
