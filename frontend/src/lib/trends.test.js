import { describe, it, expect } from 'vitest'
import { maintenanceOf, weeksOf, weeksToTarget, foodDays, KCAL_PER } from './trends.js'

const iso = (base, i) => { const d = new Date(base + 'T12:00:00'); d.setDate(d.getDate() + i); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') }
const TODAY = '2026-12-28'
const START = iso(TODAY, -27)
// 28 days, weight falling 0.1 lb a day (0.7 a week), eating 2000 every day
const bw = Array.from({ length: 28 }, (_, i) => ({ d: iso(START, i), w: 200 - 0.1 * i }))
const food = Object.fromEntries(Array.from({ length: 28 }, (_, i) => [iso(START, i), { protein: 160, kcal: 2000 }]))

describe('maintenanceOf', () => {
  it('measures maintenance from intake and the trend weight', () => {
    const m = maintenanceOf({ unit: 'lb', bodyweight: bw }, food, TODAY)
    // losing 0.1 lb a day = 350 kcal a day under maintenance
    expect(m.kcal).toBe(2350)
    expect(m.intake).toBe(2000)
    expect(m.rate).toBe(-0.7)
    expect(m.confidence).toBe('high')
  })
  it('uses 7700 kcal per kg on a kg profile', () => {
    const kg = bw.map(b => ({ d: b.d, w: 90 - 0.05 * (200 - b.w) * 10 }))
    const m = maintenanceOf({ unit: 'kg', bodyweight: kg }, food, TODAY)
    expect(KCAL_PER.kg).toBe(7700)
    expect(m.kcal).toBe(Math.round((2000 + 0.05 * 7700) / 10) * 10)
  })
  it('says what is missing instead of guessing', () => {
    const few = Object.fromEntries(Object.entries(food).slice(0, 4))
    const m = maintenanceOf({ unit: 'lb', bodyweight: bw.slice(0, 3) }, few, TODAY)
    expect(m.kcal).toBeNull()
    expect(m.need).toEqual({ foodDays: 6, weighIns: 3 })
  })
  it('leaves out days with partial calories, never counting them as zero', () => {
    const partial = { ...food, [iso(START, 5)]: { kcal: 300, partial: true } }
    expect(foodDays(partial, START, TODAY).find(f => f.d === iso(START, 5)).complete).toBe(false)
    expect(maintenanceOf({ unit: 'lb', bodyweight: bw }, partial, TODAY).intake).toBe(2000)
  })
})

describe('weeksOf', () => {
  it('lays weeks oldest first with weight change and food averages', () => {
    const w = weeksOf({ unit: 'lb', bodyweight: bw, workouts: [] }, food, null, TODAY, 4)
    expect(w).toHaveLength(4)
    expect(w[3].to).toBe(TODAY)
    expect(w[3].kcal).toBe(2000)
    expect(w[3].protein).toBe(160)
    expect(w[0].delta).toBeNull()
    expect(w[3].delta).toBe(-0.7)
  })
  it('averages sleep, resting heart rate and HRV from the phone', () => {
    const vitals = { days: { [TODAY]: { sleepMin: 420, rhr: 58, hrv: 40 }, [iso(TODAY, -1)]: { sleepMin: 480, rhr: 60, hrv: 50 } } }
    const w = weeksOf({ unit: 'lb', bodyweight: bw, workouts: [] }, food, vitals, TODAY, 1)
    expect(w[0]).toMatchObject({ sleepH: 7.5, rhr: 59, hrv: 45 })
  })
})

describe('weeksToTarget', () => {
  it('projects only when the rate heads toward the target', () => {
    expect(weeksToTarget(195, 187, -1)).toBe(8)
    expect(weeksToTarget(195, 187, 0.5)).toBeNull()
    expect(weeksToTarget(187.2, 187, -1)).toBe(0)
  })
})
