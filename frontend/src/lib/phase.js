// The recomp phase (fork addition): cut, maintain, lean bulk, each with a calorie target set from
// the measured maintenance (lib/trends.js maintenanceOf) and a weekly rate to judge the trend by,
// plus the moment to move on: the cut reaching its target, maintenance running its weeks.
//
// Nothing switches by itself. phaseOf says what is due; the Home card asks and one tap moves.
import { brainOf } from './brain.js'
import { KCAL_PER } from './trends.js'

const DAY = 86400000
const ms = iso => new Date(iso + 'T12:00:00').getTime()

/**
 * { phase, since, weeksIn, target: { kcal, rate } | null, goal, stretch, toGo, next }
 *   target.kcal  daily calories for the phase from the measured maintenance (null until measured)
 *   target.rate  expected weekly change in the profile's unit (negative when cutting)
 *   toGo         distance from the trend weight to the goal (cut only)
 *   next         null, or { to: 'maintain'|'bulk'|'cut', why: 'goal'|'stretch'|'weeks' } when it is time
 */
export function phaseOf(S, maintenance, trendAvg, today) {
  const b = brainOf(S)
  const per = KCAL_PER[S?.unit === 'kg' ? 'kg' : 'lb']
  const since = b.phaseSince
  const weeksIn = since ? Math.max(0, Math.floor((ms(today) - ms(since)) / (7 * DAY))) : null
  const kcal = maintenance?.kcal ?? null
  let target = null
  if (b.phase === 'cut') target = { kcal: kcal != null ? Math.round((kcal - (b.cutRate * per) / 7) / 10) * 10 : null, rate: -b.cutRate }
  else if (b.phase === 'maintain') target = { kcal, rate: 0 }
  else target = { kcal: kcal != null ? kcal + b.bulkSurplus : null, rate: Math.round(((b.bulkSurplus * 7) / per) * 100) / 100 }

  const goal = b.targetW, stretch = b.stretchW
  let next = null
  if (b.phase === 'cut' && trendAvg != null) {
    if (stretch && trendAvg <= stretch) next = { to: 'maintain', why: 'stretch' }
    else if (goal && trendAvg <= goal && !stretch) next = { to: 'maintain', why: 'goal' }
  } else if (b.phase === 'maintain' && weeksIn != null && weeksIn >= b.maintainWeeks) {
    next = { to: 'bulk', why: 'weeks' }
  }
  const reachedGoal = b.phase === 'cut' && goal != null && trendAvg != null && trendAvg <= goal
  return {
    phase: b.phase, since, weeksIn, target, goal, stretch, reachedGoal,
    toGo: b.phase === 'cut' && goal != null && trendAvg != null ? Math.round((trendAvg - (stretch && reachedGoal ? stretch : goal)) * 10) / 10 : null,
    next,
  }
}

/** The brain patch that moves to `phase` today. */
export function phasePatch(phase, today) {
  return { phase, phaseSince: today }
}
