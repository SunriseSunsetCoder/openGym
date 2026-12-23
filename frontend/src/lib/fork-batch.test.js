// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest'
import { phaseOf, phasePatch } from './phase.js'
import { dayRules, withDayRules, keptOn, adherence } from './rules.js'
import { buildForkNotifications, FORK_ID_BASE } from './fork-notify.js'
import { todayPlan } from './today-plan.js'
import { brainOf } from './brain.js'
import { likesWithSmith, SMITH_LINE } from '../components/BrainSettings.jsx'

const M = { kcal: 2300 }

describe('phaseOf', () => {
  it('sets a cut target from measured maintenance and the cut rate', () => {
    const p = phaseOf({ unit: 'lb', brain: { phase: 'cut', targetW: 187, cutRate: 0.6 } }, M, 195, '2026-12-22')
    expect(p.target).toEqual({ kcal: 2000, rate: -0.6 })
    expect(p.toGo).toBe(8)
    expect(p.next).toBeNull()
  })
  it('asks to start maintenance at the target, or keeps cutting toward a stretch goal', () => {
    expect(phaseOf({ brain: { phase: 'cut', targetW: 187 } }, M, 186.8, '2026-12-22').next).toEqual({ to: 'maintain', why: 'goal' })
    const s = phaseOf({ brain: { phase: 'cut', targetW: 187, stretchW: 182 } }, M, 186.8, '2026-12-22')
    expect(s.next).toBeNull(); expect(s.reachedGoal).toBe(true); expect(s.toGo).toBe(4.8)
    expect(phaseOf({ brain: { phase: 'cut', targetW: 187, stretchW: 182 } }, M, 181.9, '2026-12-22').next).toEqual({ to: 'maintain', why: 'stretch' })
  })
  it('offers the lean bulk after the maintenance weeks, with the surplus as target', () => {
    const p = phaseOf({ brain: { phase: 'maintain', phaseSince: '2026-11-20', maintainWeeks: 4 } }, M, 187, '2026-12-22')
    expect(p.next).toEqual({ to: 'bulk', why: 'weeks' })
    expect(phaseOf({ brain: { phase: 'bulk', bulkSurplus: 250 } }, M, 187, '2026-12-22').target.kcal).toBe(2550)
    expect(phasePatch('maintain', '2026-12-22')).toEqual({ phase: 'maintain', phaseSince: '2026-12-22' })
  })
  it('has no calorie number until maintenance is measured', () => {
    expect(phaseOf({ brain: { phase: 'cut' } }, { kcal: null }, null, '2026-12-22').target.kcal).toBeNull()
  })
})

describe('rules', () => {
  const S = { brain: { rules: { on: true, processedCap: 1, dessertCap: 1 } } }
  it('ticks and counts a day', () => {
    S.ruleLog = withDayRules(S, '2026-12-21', { anchor: true }, 1)
    S.ruleLog = withDayRules(S, '2026-12-21', { processed: 2 }, 2)
    expect(dayRules(S, '2026-12-21')).toMatchObject({ anchor: true, processed: 2, dessert: 0, logged: true })
    expect(keptOn(S, '2026-12-21')).toMatchObject({ anchor: true, processed: false, dessert: true, all: false })
  })
  it('scores adherence over ticked days only', () => {
    S.ruleLog = withDayRules(S, '2026-12-22', { anchor: true, processed: 1, dessert: 1 }, 3)
    expect(adherence(S, '2026-12-16', '2026-12-22')).toMatchObject({ days: 2, all: 50, anchor: 100, processed: 50 })
    expect(adherence(S, '2026-12-01', '2026-12-10')).toBeNull()
  })
})

describe('fork notifications', () => {
  it('reminds 30 minutes before the anchor on unticked days, and on Sunday evenings', () => {
    const now = new Date(2026, 11, 22, 6, 0) // a Tuesday morning
    const S = { brain: { rules: { on: true, anchorBy: '10:00', anchorG: 30 }, weeklySummary: true }, ruleLog: { '2026-12-23': { anchor: true, _ts: 1 } } }
    const n = buildForkNotifications(S, now)
    const anchors = n.filter(x => x.id < FORK_ID_BASE + 14)
    expect(anchors[0].schedule.at.getHours()).toBe(9)
    expect(anchors[0].schedule.at.getMinutes()).toBe(30)
    expect(anchors.some(x => x.schedule.at.getDate() === 23)).toBe(false)
    const sundays = n.filter(x => x.id >= FORK_ID_BASE + 14)
    expect(sundays).toHaveLength(2)
    expect(sundays.every(x => x.schedule.at.getDay() === 0 && x.schedule.at.getHours() === 18)).toBe(true)
  })
  it('queues nothing when both are off', () => {
    expect(buildForkNotifications({ brain: { weeklySummary: false } }, new Date(2026, 11, 22))).toEqual([])
  })
})

describe('travel mode', () => {
  it('swaps the day’s lift for the travel routine on a travel day', () => {
    const S = { routines: [{ id: 'a', name: 'A' }, { id: 'h', name: 'Hotel' }], workouts: [], brain: { lifts: [3, 4], z2: 0, travelRoutine: 'h' } }
    const p = todayPlan({ S, today: '2026-12-22', plannedIds: ['a'], travelDays: ['2026-12-22'] })
    expect(p.kind).toBe('lift')
    expect(p.routineIds).toEqual(['h'])
    expect(p.reasons).toContain('travel-routine')
    const home = todayPlan({ S, today: '2026-12-22', plannedIds: ['a'], travelDays: [] })
    expect(home.routineIds).toEqual(['a'])
  })
})

describe('settings', () => {
  it('fills the new brain defaults', () => {
    const b = brainOf({})
    expect(b).toMatchObject({ cutRate: 0.6, maintainWeeks: 4, bulkSurplus: 250, weeklySummary: false, preferSmith: false })
    expect(b.rules).toEqual({ on: false, anchorBy: '10:00', anchorG: 30, processedCap: 1, dessertCap: 1 })
  })
  it('adds and removes the Smith line in the Coach likes', () => {
    const on = likesWithSmith('Rowing', true)
    expect(on).toBe('Rowing\n' + SMITH_LINE)
    expect(likesWithSmith(on, true)).toBe(on)
    expect(likesWithSmith(on, false)).toBe('Rowing')
  })
})

import { weekSummaryText } from './claude-summary.js'
import { nutritionForCoach } from './nutrition-for-coach.js'

describe('Copy for Claude and the Coach food summary', () => {
  const iso = n => { const d = new Date('2026-12-27T12:00:00'); d.setDate(d.getDate() - n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') }
  const days = {}, bw = []
  for (let i = 27; i >= 0; i--) { days[iso(i)] = { kcal: 2000, protein: 150 }; bw.push({ d: iso(i), w: 200 - 0.1 * (27 - i) }) }
  const S = { unit: 'lb', bodyweight: bw, workouts: [], brain: { phase: 'cut', targetW: 187, proteinFloor: 155, lifts: [3, 4], z2: 4 },
    coach: { log: [{ id: 'x', at: '2026-12-26T18:00:00Z', kind: 'review', summary: 'Swapped back squat for Smith squat' }] } }
  it('writes one plain block with the week, maintenance, phase and Coach changes', () => {
    const txt = weekSummaryText(S, days, null, '2026-12-27')
    expect(txt).toContain('openGym weekly log, 2026-12-21 to 2026-12-27')
    expect(txt).toContain('Measured maintenance: 2350 kcal/day')
    expect(txt).toContain('Phase: cut, target 2050 kcal/day, goal 187 lb')
    expect(txt).toContain('protein 150 g/day (floor 155)')
    expect(txt).toContain('Coach this week: 12-26 Swapped back squat for Smith squat')
  })
  it('summarises food for the Coach only when the device is linked', () => {
    const n = nutritionForCoach(S, '2026-12-27', { days })
    expect(n.avg7).toEqual({ kcal: 2000, protein: 150, days: 7 })
    expect(n.maintenance.kcal).toBe(2350)
    expect(n.phase).toMatchObject({ phase: 'cut', targetKcal: 2050, goal: 187 })
    expect(n.days).toHaveLength(28)
    expect(nutritionForCoach(S, '2026-12-27', null)).toBeNull()
  })
})
