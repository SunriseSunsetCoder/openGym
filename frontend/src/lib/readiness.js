// Readiness (fork addition): one word for how ready the body looks today, from what the phone's
// health store read (lib/vitals.js: last night's sleep, resting heart rate, HRV) and the Daily form
// check-in (lib/daily-form.js), when there is one.
//
//   green: train as planned · amber: train, keep it moderate · red: swap hard lifting for easy work
//
// Each signal is compared with your own usual (the 30 days before), never with a population norm.
// Two amber signals make red; one red signal is red. No signal at all is 'unknown', which the
// Today plan treats as green.
import { vitalsSummary } from './vitals.js'
import { formOf, formScore } from './daily-form.js'

// Resting heart rate above your usual by this many bpm.
export const RHR_AMBER = 5
export const RHR_RED = 9
// HRV below your usual by this share.
export const HRV_AMBER = 0.15
export const HRV_RED = 0.25
// Sleep, in hours: under this is amber / red outright, or 1.5 h under your usual is amber.
export const SLEEP_AMBER_H = 6
export const SLEEP_RED_H = 4.5

const fresh = (x, today) => !!x && x.d >= dayBefore(today)
function dayBefore(iso) {
  const d = new Date(iso + 'T12:00:00')
  d.setDate(d.getDate() - 1)
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
}

/**
 * { level: 'green' | 'amber' | 'red' | 'unknown', signals: [{ kind, level, text }] }.
 * `vitals` is the stored vitals ({ days }), `S` the profile (for the check-in), `today` ISO.
 */
export function readinessOf({ vitals, S, today }) {
  const sum = vitals ? vitalsSummary(vitals, today) : {}
  const signals = []
  const sleep = fresh(sum.sleep, today) ? sum.sleep : null
  if (sleep) {
    const h = sleep.v / 60, usual = sleep.usual ? sleep.usual / 60 : null
    const lvl = h < SLEEP_RED_H ? 'red' : h < SLEEP_AMBER_H || (usual && h < usual - 1.5) ? 'amber' : 'green'
    signals.push({ kind: 'sleep', level: lvl, value: Math.round(h * 10) / 10, usual: usual && Math.round(usual * 10) / 10 })
  }
  const rhr = fresh(sum.rhr, today) ? sum.rhr : null
  if (rhr && rhr.usual) {
    const up = rhr.v - rhr.usual
    signals.push({ kind: 'rhr', level: up >= RHR_RED ? 'red' : up >= RHR_AMBER ? 'amber' : 'green', value: rhr.v, usual: rhr.usual })
  }
  const hrv = fresh(sum.hrv, today) ? sum.hrv : null
  if (hrv && hrv.usual) {
    const drop = (hrv.usual - hrv.v) / hrv.usual
    signals.push({ kind: 'hrv', level: drop >= HRV_RED ? 'red' : drop >= HRV_AMBER ? 'amber' : 'green', value: hrv.v, usual: hrv.usual })
  }
  const score = formScore(formOf(S, today))
  if (score != null) signals.push({ kind: 'form', level: score <= 2 ? 'red' : score <= 2.75 ? 'amber' : 'green', value: score })
  if (!signals.length) return { level: 'unknown', signals }
  const reds = signals.filter(s => s.level === 'red').length
  const ambers = signals.filter(s => s.level === 'amber').length
  const level = reds || ambers >= 2 ? 'red' : ambers ? 'amber' : 'green'
  return { level, signals }
}
