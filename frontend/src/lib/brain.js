// The training brain's settings (fork addition): weekly quotas, heart-rate zones, protein floor,
// recomp phase and the travel calendar. One object in the profile, so it syncs as a unit:
//
//   S.brain = { lifts: [min, max], z2: n, z2Min: minutes, swim: n, age, maxHr, proteinFloor,
//               phase: 'cut' | 'maintain' | 'bulk', targetW, icsUrl, swimDrills: [names],
//               phaseSince, stretchW, cutRate, maintainWeeks, bulkSurplus, travelRoutine,
//               rules: { on, anchorBy, anchorG, processedCap, dessertCap }, weeklySummary,
//               preferSmith, _ts }
//
// Every field is optional; brainOf fills the defaults so readers never check for missing keys.

export const PHASES = ['cut', 'maintain', 'bulk']

export const DEFAULT_DRILLS = [
  'Push-off glide',
  'Back kick',
  'Face-down kick',
  'Vertical kick',
  'Single-arm freestyle',
]

export const BRAIN_DEFAULTS = Object.freeze({
  lifts: [3, 4],
  z2: 4,
  z2Min: 25,
  swim: 0,
  age: null,
  maxHr: null,
  proteinFloor: null,
  phase: 'maintain',
  targetW: null,
  icsUrl: '',
  swimDrills: DEFAULT_DRILLS,
  phaseSince: null,
  stretchW: null,
  cutRate: 0.6,
  maintainWeeks: 4,
  bulkSurplus: 250,
  travelRoutine: null,
  rules: Object.freeze({ on: false, anchorBy: '10:00', anchorG: 30, processedCap: 1, dessertCap: 1 }),
  weeklySummary: false,
  preferSmith: false,
})

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/

const isMap = v => !!v && typeof v === 'object' && !Array.isArray(v)
const int = (v, lo, hi) => {
  const n = Math.round(Number(v))
  return Number.isFinite(n) && n >= lo && n <= hi ? n : null
}

/** The profile's brain settings with every default filled in and every value checked. */
export function brainOf(S) {
  const b = isMap(S?.brain) ? S.brain : {}
  const d = BRAIN_DEFAULTS
  const lo = int(b.lifts?.[0], 0, 7), hi = int(b.lifts?.[1], 0, 7)
  const lifts = lo != null && hi != null ? [Math.min(lo, hi), Math.max(lo, hi)] : d.lifts
  const drills = Array.isArray(b.swimDrills) ? b.swimDrills.filter(x => typeof x === 'string' && x.trim()).slice(0, 12) : []
  return {
    lifts,
    z2: int(b.z2, 0, 14) ?? d.z2,
    z2Min: int(b.z2Min, 10, 180) ?? d.z2Min,
    swim: int(b.swim, 0, 7) ?? d.swim,
    age: int(b.age, 10, 100),
    maxHr: int(b.maxHr, 120, 230),
    proteinFloor: int(b.proteinFloor, 20, 400),
    phase: PHASES.includes(b.phase) ? b.phase : d.phase,
    targetW: Number(b.targetW) > 0 ? Number(b.targetW) : null,
    icsUrl: typeof b.icsUrl === 'string' && /^https?:\/\//i.test(b.icsUrl.trim()) ? b.icsUrl.trim() : '',
    swimDrills: drills.length ? drills : d.swimDrills,
    phaseSince: typeof b.phaseSince === 'string' && ISO_RE.test(b.phaseSince) ? b.phaseSince : null,
    stretchW: Number(b.stretchW) > 0 ? Number(b.stretchW) : null,
    cutRate: Number(b.cutRate) >= 0.1 && Number(b.cutRate) <= 2.5 ? Number(b.cutRate) : d.cutRate,
    maintainWeeks: int(b.maintainWeeks, 1, 26) ?? d.maintainWeeks,
    bulkSurplus: int(b.bulkSurplus, 50, 1000) ?? d.bulkSurplus,
    travelRoutine: typeof b.travelRoutine === 'string' && b.travelRoutine ? b.travelRoutine : null,
    rules: {
      on: b.rules?.on === true,
      anchorBy: TIME_RE.test(b.rules?.anchorBy || '') ? b.rules.anchorBy : d.rules.anchorBy,
      anchorG: int(b.rules?.anchorG, 5, 120) ?? d.rules.anchorG,
      processedCap: int(b.rules?.processedCap, 0, 9) ?? d.rules.processedCap,
      dessertCap: int(b.rules?.dessertCap, 0, 9) ?? d.rules.dessertCap,
    },
    weeklySummary: b.weeklySummary === true,
    preferSmith: b.preferSmith === true,
  }
}

/** S.brain with `patch` applied and stamped `now`. */
export function withBrain(S, patch, now = Date.now()) {
  const cur = isMap(S?.brain) ? S.brain : {}
  return { ...cur, ...patch, _ts: now }
}
