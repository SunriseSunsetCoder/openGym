import { describe, it, expect } from 'vitest'
import { brainOf, withBrain, BRAIN_DEFAULTS } from './brain.js'
import { maxHrOf, zone2Of, zone2Session, zone2Between } from './hr-zones.js'
import { readinessOf } from './readiness.js'
import { todayPlan, weekTallyOf, swimSession, isLiftWorkout } from './today-plan.js'
import { mealsOf, withMeal, withMealLogged, dayTotals, proteinAverage, linkedProtein } from './meals.js'
import { weeklyRate, plateauCheck, avgOn } from './plateau.js'
import { parseIcs, travelDaysOf, eventDays } from './travel-calendar.js'
import { isBlocked, blockedIds, withBlocked, withoutBlocked } from './blocked.js'

const BENCH = '0025'
const BIKE = '2138'
const lift = (d, id = 'w' + d) => ({ id, d, entries: [{ id: BENCH, sets: [{ w: 100, r: 8, done: true }] }] })
const ride = (d, min, hr, extra = {}) => ({ id: 'c' + d, d, hr, entries: [{ id: BIKE, sets: [{ min, done: true, ...extra }] }] })
const base = (over = {}) => ({ workouts: [], routines: [], bodyweight: [], weekStart: 1, ...over })

describe('brainOf', () => {
  it('fills defaults', () => {
    expect(brainOf({})).toMatchObject({ lifts: [3, 4], z2: 4, phase: 'maintain', proteinFloor: null })
  })
  it('checks values and orders the lift range', () => {
    const b = brainOf({ brain: { lifts: [5, 2], z2: 99, phase: 'cut', proteinFloor: '155', icsUrl: 'webcal://x' } })
    expect(b.lifts).toEqual([2, 5])
    expect(b.z2).toBe(BRAIN_DEFAULTS.z2)
    expect(b.phase).toBe('cut')
    expect(b.proteinFloor).toBe(155)
    expect(b.icsUrl).toBe('')
  })
  it('stamps a patch', () => {
    expect(withBrain({ brain: { z2: 3 } }, { swim: 1 }, 5)).toEqual({ z2: 3, swim: 1, _ts: 5 })
  })
})

describe('zone 2', () => {
  it('estimates max HR from age', () => {
    expect(maxHrOf({ age: 45 })).toBe(177)
    expect(maxHrOf({ maxHr: 185, age: 45 })).toBe(185)
    expect(zone2Of({ maxHr: 180 })).toEqual([108, 126])
    expect(zone2Of({})).toBeNull()
  })
  it('counts a long ride in zone and rejects one above it', () => {
    const b = brainOf({ brain: { maxHr: 180 } })
    expect(zone2Session(ride('2026-12-14', 30, { avg: 120, max: 130 }), b)).toMatchObject({ ok: true, verified: true })
    expect(zone2Session(ride('2026-12-14', 30, { avg: 150, max: 165 }), b)).toMatchObject({ ok: false })
    expect(zone2Session(ride('2026-12-14', 10), b)).toMatchObject({ ok: false })
  })
  it('without a heart rate trusts an easy effort and refuses a hard one', () => {
    const b = brainOf({})
    expect(zone2Session(ride('2026-12-14', 30, null, { rpe: 4 }), b)).toMatchObject({ ok: true, verified: false })
    expect(zone2Session(ride('2026-12-14', 30, null, { rpe: 8 }), b)).toMatchObject({ ok: false })
    expect(zone2Session(lift('2026-12-14'), b)).toBeNull()
  })
  it('counts steady activities too', () => {
    const S = base({ workouts: [ride('2026-12-15', 30)], activities: { a1: { d: '2026-12-16', sport: 'hike', min: 60, src: 'manual', _ts: 1 }, a2: { d: '2026-12-16', sport: 'football', min: 90, src: 'manual', _ts: 1 } } })
    expect(zone2Between(S, '2026-12-14', '2026-12-20').length).toBe(2)
  })
})

describe('readiness', () => {
  const days = {}
  for (let i = 1; i <= 20; i++) days[`2026-11-${String(i).padStart(2, '0')}`] = { sleepMin: 450, rhr: 55, hrv: 60 }
  it('is unknown without signals', () => {
    expect(readinessOf({ vitals: null, S: {}, today: '2026-11-21' }).level).toBe('unknown')
  })
  it('is green on a normal night', () => {
    const v = { days: { ...days, '2026-11-21': { sleepMin: 440, rhr: 56, hrv: 58 } } }
    expect(readinessOf({ vitals: v, S: {}, today: '2026-11-21' }).level).toBe('green')
  })
  it('is red on a short night with a high resting HR', () => {
    const v = { days: { ...days, '2026-11-21': { sleepMin: 250, rhr: 66, hrv: 40 } } }
    expect(readinessOf({ vitals: v, S: {}, today: '2026-11-21' }).level).toBe('red')
  })
  it('reads a rough check-in', () => {
    const S = { dayForm: { '2026-11-21': { sleep: 1, energy: 1, sore: 5, stress: 5, _ts: 1 } } }
    expect(readinessOf({ vitals: null, S, today: '2026-11-21' }).level).toBe('red')
  })
})

describe('todayPlan', () => {
  // Monday 2026-12-14 to Sunday 2026-12-20.
  it('is done when today already holds a workout', () => {
    expect(todayPlan({ S: base({ workouts: [lift('2026-12-16')] }), today: '2026-12-16' }).kind).toBe('done')
  })
  it('lifts the planned routine at the start of the week', () => {
    const p = todayPlan({ S: base(), today: '2026-12-14', plannedIds: ['r1'] })
    expect(p.kind).toBe('lift')
    expect(p.routineIds).toEqual(['r1'])
  })
  it('takes Zone 2 the day after a lift when there is slack', () => {
    const p = todayPlan({ S: base({ workouts: [lift('2026-12-14')] }), today: '2026-12-15', plannedIds: ['r1'] })
    expect(p.kind).toBe('zone2')
  })
  it('lifts when the lifts still needed fill the days left', () => {
    const p = todayPlan({ S: base({ workouts: [lift('2026-12-14')] }), today: '2026-12-19' })
    expect(p.kind).toBe('lift')
    expect(p.reasons).toContain('lifts-tight')
  })
  it('says the target is out of reach on the last day of an empty week', () => {
    const p = todayPlan({ S: base(), today: '2026-12-20' })
    expect(p.kind).toBe('lift')
    expect(p.reasons).toContain('lifts-catchup')
    expect(p.reasons).not.toContain('lifts-tight')
  })
  it('swaps lifting for Zone 2 on a red day', () => {
    const p = todayPlan({ S: base(), today: '2026-12-14', plannedIds: ['r1'], readiness: { level: 'red' } })
    expect(p.kind).toBe('zone2')
  })
  it('goes lighter on an amber day', () => {
    const p = todayPlan({ S: base(), today: '2026-12-14', plannedIds: ['r1'], readiness: { level: 'amber' } })
    expect(p).toMatchObject({ kind: 'lift', lighter: true })
  })
  it('rests once the week is covered', () => {
    const w = ['2026-12-14', '2026-12-16', '2026-12-18'].map(d => lift(d))
    const z = ['2026-12-15', '2026-12-17', '2026-12-19'].map(d => ride(d, 30))
    const S = base({ workouts: [...w, ...z, ride('2026-12-19b', 30)], brain: { z2: 3 } })
    S.workouts.at(-1).d = '2026-12-19'
    expect(todayPlan({ S, today: '2026-12-20' }).kind).toBe('rest')
  })
  it('picks a swim when the week wants one', () => {
    const S = base({ workouts: [lift('2026-12-14')], brain: { swim: 1 } })
    expect(todayPlan({ S, today: '2026-12-15', plannedIds: ['r1'] }).kind).toBe('swim')
  })
  it('marks a travel day', () => {
    const p = todayPlan({ S: base(), today: '2026-12-14', plannedIds: ['r1'], travelDays: ['2026-12-14'] })
    expect(p.travel).toBe(true)
    expect(p.reasons).toContain('travel-lift')
  })
  it('tallies the week', () => {
    const S = base({ workouts: [lift('2026-12-14'), ride('2026-12-15', 30)] })
    expect(weekTallyOf(S, '2026-12-16')).toMatchObject({ lifts: 1, z2: 1, daysLeft: 5 })
    expect(isLiftWorkout(ride('2026-12-15', 30))).toBe(false)
  })
  it('lays out a swim session with fins only in the second half', () => {
    const s = swimSession(['A', 'B', 'C'], 30)
    expect(s.finsFrom).toBe(15)
    expect(s.drills.every(d => !d.fins)).toBe(true)
  })
})

describe('meals', () => {
  it('saves, logs and totals', () => {
    let S = { meals: withMeal({}, 'm1', { name: 'Salmon bowl', p: 40, kcal: 550 }, 1) }
    S.meals = withMeal(S, 'm2', { name: 'Fairlife', p: 30, kcal: 150 }, 2)
    S.mealLog = withMealLogged(S, '2026-12-19', 'm1', 1, 3)
    S.mealLog = withMealLogged(S, '2026-12-19', 'm2', 2, 4)
    expect(mealsOf(S).map(m => m.id)).toEqual(['m1', 'm2'])
    expect(dayTotals(S, '2026-12-19')).toEqual({ p: 100, kcal: 850, n: 3 })
    S.mealLog = withMealLogged(S, '2026-12-19', 'm2', -2, 5)
    expect(dayTotals(S, '2026-12-19').p).toBe(40)
  })
  it('clears a meal with a stamp', () => {
    const S = { meals: withMeal({}, 'm1', { name: 'Eggs', p: 24 }, 1) }
    S.meals = withMeal(S, 'm1', null, 2)
    expect(S.meals.m1).toEqual({ _ts: 2 })
    expect(mealsOf(S)).toEqual([])
  })
  it('reads linked openNutrition days, skipping days not logged', () => {
    const days = { '2026-12-12': { protein: 999 }, '2026-12-17': { protein: 150 }, '2026-12-19': { protein: 170, kcal: 2100 } }
    const r = linkedProtein(days, '2026-12-19', 7)
    expect(r.today).toEqual({ protein: 170, kcal: 2100 })
    expect(r.avg).toEqual({ p: 160, days: 2 })
    expect(linkedProtein(null, '2026-12-19')).toEqual({ today: null, avg: null })
  })
  it('averages protein over logged days', () => {
    const S = { meals: { m1: { name: 'A', p: 100, _ts: 1 } }, mealLog: { '2026-12-18': { items: { m1: 1 }, _ts: 1 }, '2026-12-19': { items: { m1: 2 }, _ts: 1 } } }
    expect(proteinAverage(S, '2026-12-19')).toEqual({ p: 150, days: 2 })
  })
})

describe('plateau', () => {
  const series = (start, step, n = 21) => Array.from({ length: n }, (_, i) => {
    const d = new Date('2026-11-29T12:00:00'); d.setDate(d.getDate() + i)
    return { d: d.toISOString().slice(0, 10), w: Math.round((start + step * i) * 10) / 10 }
  })
  it('needs enough weigh-ins', () => {
    expect(weeklyRate(series(195, 0, 5), '2026-12-19')).toBeNull()
  })
  it('sees a flat cut as a plateau with its levers', () => {
    const S = { bodyweight: series(195.6, 0), brain: { phase: 'cut', proteinFloor: 155, z2: 4 }, meals: { m: { name: 'x', p: 90, _ts: 1 } }, mealLog: { '2026-12-19': { items: { m: 1 }, _ts: 1 } } }
    const r = plateauCheck(S, '2026-12-19')
    expect(r.status).toBe('plateau')
    expect(r.levers.map(l => l.kind)).toEqual(['protein', 'z2'])
  })
  it('reads protein from openNutrition when linked', () => {
    const S = { bodyweight: series(195.6, 0), brain: { phase: 'cut', proteinFloor: 155, z2: 0 } }
    const low = { '2026-12-18': { date: '2026-12-18', protein: 120 }, '2026-12-19': { date: '2026-12-19', protein: 130 } }
    expect(plateauCheck(S, '2026-12-19', low).levers).toEqual([{ kind: 'protein', value: 125, target: 155 }])
    const ok = { '2026-12-19': { date: '2026-12-19', protein: 170 } }
    expect(plateauCheck(S, '2026-12-19', ok).levers).toEqual([])
  })
  it('sees a steady cut as on track', () => {
    const S = { bodyweight: series(197, -0.08), brain: { phase: 'cut' } }
    expect(plateauCheck(S, '2026-12-19').status).toBe('on-track')
    expect(avgOn(S.bodyweight, '2026-12-19')).toBeGreaterThan(195)
  })
})

describe('travel calendar', () => {
  const ics = [
    'BEGIN:VCALENDAR',
    'BEGIN:VEVENT', 'SUMMARY:Flight to San Diego', 'DTSTART:20270111T140000Z', 'DTEND:20270111T190000Z', 'END:VEVENT',
    'BEGIN:VEVENT', 'SUMMARY:Park Hyatt Aviara', 'DTSTART;VALUE=DATE:20270111', 'DTEND;VALUE=DATE:20270114', 'END:VEVENT',
    'BEGIN:VEVENT', 'SUMMARY:1:1 with team', 'DTSTART:20270115T150000Z', 'DTEND:20270115T153000Z', 'END:VEVENT',
    'BEGIN:VEVENT', 'SUMMARY:Customer visit', 'LOCATION:Hilton Garden Inn\\, Dallas', 'DTSTART;VALUE=DATE:20270120', 'DTEND;VALUE=DATE:20270121', 'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')
  it('parses events', () => {
    expect(parseIcs(ics).length).toBe(4)
  })
  it('spans all-day events without their end day', () => {
    const hotel = parseIcs(ics)[1]
    expect(eventDays(hotel)).toEqual(['2027-01-11', '2027-01-12', '2027-01-13'])
  })
  it('keeps only travel words', () => {
    expect(travelDaysOf(ics, '2027-01-01', '2027-01-31')).toEqual(['2027-01-11', '2027-01-12', '2027-01-13', '2027-01-20'])
  })
})

describe('blocked exercises', () => {
  it('blocks, lists, filters and unblocks with stamps', () => {
    const S = { blockedEx: withBlocked({}, '0043', true, 1) }
    S.blockedEx = withBlocked(S, '0025', true, 2)
    expect(isBlocked(S, '0043')).toBe(true)
    expect(blockedIds(S)).toEqual(['0043', '0025'])
    expect(withoutBlocked(S, [{ id: '0043' }, { id: '0099' }])).toEqual([{ id: '0099' }])
    S.blockedEx = withBlocked(S, '0043', false, 3)
    expect(S.blockedEx['0043']).toEqual({ _ts: 3 })
    expect(isBlocked(S, '0043')).toBe(false)
    expect(blockedIds(S)).toEqual(['0025'])
  })
  it('leaves a list alone with nothing blocked', () => {
    const list = [{ id: 'a' }]
    expect(withoutBlocked({}, list)).toBe(list)
  })
})
