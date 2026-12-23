// Fork: "Copy for Claude", one plain-text block of the week to paste into a Claude chat or project
// as a running log. Built from the same numbers as Trends (lib/trends.js), the phase and the rules.
// Nothing leaves the device unless you paste it somewhere yourself.
import { weeksOf, maintenanceOf, strengthOf } from './trends.js'
import { phaseOf } from './phase.js'
import { avgOn } from './plateau.js'
import { brainOf } from './brain.js'
import { exerciseOf } from './exercises.ts'
import { exerciseNameFor } from './i18n.js'

const isoBack = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() - n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') }
const sign = v => (v > 0 ? '+' : '') + v
const or = (v, s = '') => (v == null ? 'not logged' : v + s)

export function weekSummaryText(S, nutritionDays, vitals, end) {
  const unit = S?.unit === 'kg' ? 'kg' : 'lb'
  const b = brainOf(S)
  const [prevW, w] = weeksOf(S, nutritionDays, vitals, end, 2)
  const m = maintenanceOf(S, nutritionDays, end, 28)
  const avg = avgOn(S?.bodyweight, end)
  const p = phaseOf(S, m, avg, end)
  const lifts = strengthOf(S, isoBack(end, 27), end, 4)
  const from = isoBack(end, 6)
  const coach = (S?.coach?.log || []).filter(e => typeof e.at === 'string' && e.at.slice(0, 10) >= from && e.at.slice(0, 10) <= end && e.summary)
  const delta = w.weight != null && prevW.weight != null ? Math.round((w.weight - prevW.weight) * 10) / 10 : null
  const L = []
  L.push(`openGym weekly log, ${from} to ${end}`)
  L.push(`Phase: ${p.phase}${p.target.kcal != null ? `, target ${p.target.kcal} kcal/day` : ''}${p.goal ? `, goal ${p.goal} ${unit}` : ''}${p.stretch ? ` (stretch ${p.stretch})` : ''}${p.weeksIn != null ? `, week ${p.weeksIn + 1}` : ''}`)
  L.push(`Trend weight: ${or(w.weight, ' ' + unit)}${delta != null ? ` (${sign(delta)} vs prior week)` : ''}`)
  L.push(`Food: ${or(w.kcal, ' kcal/day')} over ${w.foodDays}/7 logged days; protein ${or(w.protein, ' g/day')}${b.proteinFloor ? ` (floor ${b.proteinFloor})` : ''}`)
  L.push(m.kcal != null ? `Measured maintenance: ${m.kcal} kcal/day (${m.confidence} confidence, 28 days, ${sign(m.rate)} ${unit}/week)` : `Measured maintenance: not enough data yet (needs ${m.need.foodDays} food days, ${m.need.weighIns} weigh-ins)`)
  L.push(`Training: lifts ${w.lifts}/${b.lifts[0]}, Zone 2 ${w.z2}/${b.z2} (${w.z2min} min), swims ${w.swims}`)
  if (lifts.length) L.push('Strength (est. 1RM, 4 weeks): ' + lifts.map(l => `${exerciseOf(l.id) ? exerciseNameFor(exerciseOf(l.id)) : l.id} ${l.last} ${unit}${l.pct != null ? ` (${sign(l.pct)}%)` : ''}`).join('; '))
  if (w.sleepH != null || w.rhr != null || w.hrv != null) L.push(`Recovery: sleep ${or(w.sleepH, ' h')}, resting HR ${or(w.rhr)}, HRV ${or(w.hrv)}`)
  if (w.rules) L.push(`Daily rules kept: ${w.rules.all}% of ${w.rules.days} logged days (anchor ${w.rules.anchor}%, processed protein ${w.rules.processed}%, dessert ${w.rules.dessert}%)`)
  if (coach.length) L.push('Coach this week: ' + coach.map(e => `${e.at.slice(5, 10)} ${String(e.summary).replace(/\s+/g, ' ').slice(0, 140)}`).join(' | '))
  return L.join('\n')
}

/** Copies `text`; true when it worked. */
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true } catch { /* fall through */ }
  try {
    const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'
    document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok
  } catch { return false }
}
