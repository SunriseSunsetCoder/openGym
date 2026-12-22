// The Today plan (fork addition): what to do today, picked from the week's quotas, today's plan,
// readiness and travel. Pure: everything it needs comes in as arguments.
//
// The rules, in order:
//   1. Already trained today: done.
//   2. Readiness red: no hard lifting. Zone 2 if the week still needs it, else rest.
//   3. A lift is due when today's plan holds a routine and the week is under its max, or when the
//      lifts still needed fill the days left. Lifting the day after a lift is avoided while there is
//      slack. When the days left are tight for both, a Zone 2 finisher rides on the lift.
//   4. Otherwise Zone 2 (a swim instead when the week wants a swim) while the week needs it.
//   5. Otherwise rest.
// A travel day (calendar, or a day note tagged Travelling) keeps the same rules but marks the
// session for the hotel gym and caps Zone 2 at what a hotel bike or a brisk walk can give.
import { brainOf } from './brain.js'
import { zone2Between, workoutCardioMin } from './hr-zones.js'
import { isCardio } from './exercises.ts'
import { kindOfEntry } from './cardio-goals.js'
import { activitiesOf } from './activities.js'
import { dayNoteOf } from './day-notes.js'
import { startOfWeek, weekStartOf, isoOf } from './format.ts'

const DAY = 86400000
const addDays = (iso, n) => isoOf(new Date(new Date(iso + 'T12:00:00').getTime() + n * DAY))

const doneSet = s => s && (s.done === true || !!s.sides) && !(s.phase === 'warmup' || s.warmup)

/** Whether a workout holds lifting: a non-cardio exercise with a finished work set. */
export function isLiftWorkout(w) {
  return (w?.entries || []).some(e => e && !isCardio(e.id) && (e.sets || []).some(doneSet))
}

/** Whether a workout holds a swim (a cardio exercise whose name says swim). */
export function isSwimWorkout(w, S) {
  return (w?.entries || []).some(e => e && isCardio(e.id) && kindOfEntry(e, S) === 'swim' && (e.sets || []).some(doneSet))
}

/** This week's tally up to and including `today`. */
export function weekTallyOf(S, today) {
  const ws = weekStartOf(S)
  const from = isoOf(startOfWeek(today, ws))
  const inWeek = (S?.workouts || []).filter(w => w?.d >= from && w.d <= today)
  const liftDays = new Set(inWeek.filter(isLiftWorkout).map(w => w.d))
  const swims = inWeek.filter(w => isSwimWorkout(w, S)).length + activitiesOf(S).filter(a => a.sport === 'swim' && a.d >= from && a.d <= today).length
  const z2 = zone2Between(S, from, today)
  const offset = Math.round((new Date(today + 'T12:00:00') - new Date(from + 'T12:00:00')) / DAY)
  return { from, lifts: liftDays.size, z2: z2.length, swims, daysLeft: 7 - offset, liftDays }
}

/** Whether `iso` is a travel day: on the calendar's list, or a day note tagged Travelling. */
export function isTravelDay(S, iso, travelDays = []) {
  return (Array.isArray(travelDays) && travelDays.includes(iso)) || dayNoteOf(S, iso)?.tag === 'travel'
}

/**
 * The plan for `today`:
 *   { kind: 'lift' | 'zone2' | 'swim' | 'rest' | 'done', routineIds, finisher, minutes, lighter,
 *     travel, reasons: [code], tally, targets }
 * `plannedIds` are the routine ids today's plan holds (lib/history effectiveRoutineIds), `readiness`
 * comes from lib/readiness.js, `travelDays` from the calendar read.
 */
export function todayPlan({ S, today, plannedIds = [], readiness = null, travelDays = [] }) {
  const brain = brainOf(S)
  const tally = weekTallyOf(S, today)
  const targets = { lifts: brain.lifts, z2: brain.z2, swim: brain.swim, z2Min: brain.z2Min }
  const travel = isTravelDay(S, today, travelDays)
  const base = { routineIds: [], finisher: false, minutes: 0, lighter: false, travel, reasons: [], tally, targets }
  const level = readiness?.level || 'unknown'

  const trainedToday = (S?.workouts || []).some(w => w?.d === today && (isLiftWorkout(w) || workoutCardioMin(w) >= 10))
    || activitiesOf(S).some(a => a.d === today && a.min >= 10)
  if (trainedToday) return { ...base, kind: 'done', reasons: ['done'] }

  const needLifts = Math.max(0, brain.lifts[0] - tally.lifts)
  const roomLifts = Math.max(0, brain.lifts[1] - tally.lifts)
  const needZ2 = Math.max(0, brain.z2 - tally.z2)
  const needSwim = Math.max(0, brain.swim - tally.swims)
  const days = tally.daysLeft
  const z2Min = travel ? Math.min(brain.z2Min + 5, 35) : brain.z2Min + 5
  const cardio = (why) => {
    if (needSwim && !travel) return { ...base, kind: 'swim', minutes: Math.max(30, brain.z2Min), reasons: [...why, 'swim-due'] }
    return { ...base, kind: 'zone2', minutes: z2Min, reasons: [...why, travel ? 'travel-z2' : 'z2-due'] }
  }

  if (level === 'red') {
    if (needZ2 || needSwim) return { ...cardio(['readiness-red']), kind: 'zone2' }
    return { ...base, kind: 'rest', reasons: ['readiness-red', 'week-covered'] }
  }

  const liftedYesterday = tally.liftDays.has(addDays(today, -1))
  const planned = Array.isArray(plannedIds) ? plannedIds.filter(Boolean) : []
  const tightLifts = needLifts >= days
  const tight = needLifts + needZ2 > days
  const wantLift = roomLifts > 0 && (tightLifts || (planned.length && !(liftedYesterday && !tight && needLifts < days - 1)) || (!planned.length && needLifts && needLifts >= days - 1 && !liftedYesterday))

  if (wantLift) {
    const reasons = [planned.length ? 'planned' : 'lifts-behind']
    // More lifts still needed than days left: the target is out of reach this week, so say so
    // rather than claiming every day is needed; one good session still counts.
    if (needLifts > days) reasons.push('lifts-catchup')
    else if (tightLifts) reasons.push('lifts-tight')
    // Travel mode: a routine picked for the road (S.brain.travelRoutine) stands in for the day's.
    const road = travel && brain.travelRoutine && (S?.routines || []).some(r => r.id === brain.travelRoutine) ? brain.travelRoutine : null
    if (travel) reasons.push(road ? 'travel-routine' : 'travel-lift')
    const lighter = level === 'amber'
    if (lighter) reasons.push('readiness-amber')
    const finisher = tight && needZ2 > 0
    if (finisher) reasons.push('z2-finisher')
    return { ...base, kind: 'lift', routineIds: road ? [road] : planned, finisher, minutes: finisher ? brain.z2Min : 0, lighter, reasons }
  }
  if (needZ2 || needSwim) return cardio(liftedYesterday && planned.length ? ['recover-day'] : [])
  return { ...base, kind: 'rest', reasons: ['week-covered'] }
}

/** The swim session for `minutes`: the drills in order across the first half, fins only after it. */
export function swimSession(drills, minutes = 30) {
  const list = Array.isArray(drills) && drills.length ? drills : []
  const warm = 5, half = Math.round(minutes / 2)
  const per = list.length ? Math.max(2, Math.floor((half - warm) / list.length)) : 0
  return {
    warm,
    drills: list.map(name => ({ name, min: per, fins: false })),
    finsFrom: half,
    main: Math.max(0, minutes - half),
  }
}
