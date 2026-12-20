// Zone 2 (fork addition): the heart-rate band of easy aerobic work, and whether a session stayed in it.
//
// Max heart rate is the one you set (S.brain.maxHr), or else estimated from age with Tanaka's
// 208 - 0.7 x age. Zone 2 is 60 to 70 % of max. A cardio session counts as Zone 2 when it lasted at
// least `z2Min` minutes and, where a heart rate was read (w.hr from Health Connect or a watch), its
// average sat inside the band. With no heart rate it still counts when its logged effort was easy
// (RPE 5 or less, or RIR 5 or more), or when nothing says otherwise; those are marked unverified.
import { brainOf } from './brain.js'
import { cardioMinOf } from './challenges.js'
import { isCardio } from './exercises.ts'
import { activitiesOf } from './activities.js'

export const Z2_LOW = 0.6
export const Z2_HIGH = 0.7
// Activities that are usually steady aerobic work; a football match is not.
const STEADY = new Set(['run', 'ride', 'swim', 'hike', 'row', 'ski'])

/** Max heart rate: the one set, else from age (Tanaka), else null. */
export function maxHrOf(brain) {
  if (brain?.maxHr) return brain.maxHr
  if (brain?.age) return Math.round(208 - 0.7 * brain.age)
  return null
}

/** The Zone 2 band [low, high] in bpm, or null with no max heart rate to go by. */
export function zone2Of(brain) {
  const max = maxHrOf(brain)
  return max ? [Math.round(max * Z2_LOW), Math.round(max * Z2_HIGH)] : null
}

const easyEffort = s => (Number(s?.rpe) > 0 ? Number(s.rpe) <= 5 : Number(s?.rir) >= 5 ? true : null)

/** The cardio minutes in a workout. */
export function workoutCardioMin(w) {
  let m = 0
  for (const e of w?.entries || []) if (isCardio(e?.id)) m += cardioMinOf(e)
  return Math.round(m)
}

/**
 * Whether one workout is a Zone 2 session: { ok, verified, min, avg } or null when it holds no
 * cardio at all.
 */
export function zone2Session(w, brain) {
  const min = workoutCardioMin(w)
  if (!min) return null
  const band = zone2Of(brain)
  const avg = Number(w?.hr?.avg) || null
  if (min < brain.z2Min) return { ok: false, verified: !!avg, min, avg }
  if (avg && band) return { ok: avg >= band[0] && avg <= band[1] + 3, verified: true, min, avg }
  const efforts = (w.entries || []).flatMap(e => (isCardio(e?.id) ? e.sets || [] : [])).map(easyEffort).filter(v => v != null)
  const hard = efforts.length && efforts.every(v => v === false)
  return { ok: !hard, verified: false, min, avg }
}

/** The Zone 2 sessions between `from` and `to` (ISO, inclusive): workouts and steady activities. */
export function zone2Between(S, from, to) {
  const brain = brainOf(S)
  const out = []
  for (const w of S?.workouts || []) {
    if (!w?.d || w.d < from || w.d > to) continue
    const z = zone2Session(w, brain)
    if (z?.ok) out.push({ d: w.d, min: z.min, verified: z.verified, src: 'workout', id: w.id })
  }
  for (const a of activitiesOf(S)) {
    if (a.d < from || a.d > to || !STEADY.has(a.sport) || !(a.min >= brain.z2Min)) continue
    out.push({ d: a.d, min: a.min, verified: false, src: 'activity', id: a.id, sport: a.sport })
  }
  return out.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0))
}
