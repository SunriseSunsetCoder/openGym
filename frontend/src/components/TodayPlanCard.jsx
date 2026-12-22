// Home → Today plan (fork addition): what to do today and why, from the week's quotas, today's plan,
// readiness (lib/readiness.js) and travel days (lib/travel-calendar.js through GET /api/brain/travel).
// The decision is lib/today-plan.js; this card only shows it and starts it. Its settings fold open
// under "Adjust" (components/BrainSettings.jsx).
import { useEffect, useMemo, useState } from 'react'
import { useStore } from '../store/useStore.js'
import { t } from '../lib/i18n.js'
import { todayISO } from '../lib/format.ts'
import { effectiveRoutineIds } from '../lib/history.ts'
import { MOBILE } from '../lib/mobile.js'
import { loadHealth, onHealthChange } from '../lib/health-sync.js'
import { api } from '../lib/api.js'
import { brainOf } from '../lib/brain.js'
import { zone2Of } from '../lib/hr-zones.js'
import { readinessOf } from '../lib/readiness.js'
import { todayPlan, swimSession } from '../lib/today-plan.js'
import { startOrPreview, startPickerSheet } from './StartSheets.jsx'
import { Button } from './ui.jsx'
import CardHead from './CardHead.jsx'
import BrainSettings from './BrainSettings.jsx'
import './fork.css'

const TITLE = {
  lift: () => t('Lift today'),
  zone2: () => t('Zone 2 today'),
  swim: () => t('Swim today'),
  rest: () => t('Rest day'),
  done: () => t('Done for today'),
}
const ICON = { lift: 'dumbbell', zone2: 'heart', swim: 'swim', rest: 'moon', done: 'check' }
const TINT = { lift: 'var(--orange)', zone2: 'var(--red)', swim: 'var(--blue)', rest: 'var(--purple)', done: 'var(--green)' }
const REASON = {
  done: () => t('You already trained today. Nice work.'),
  planned: () => t('It is on your plan for today.'),
  'lifts-behind': () => t('You are behind on lifts this week.'),
  'lifts-tight': () => t('The lifts left this week need every day that is left.'),
  'lifts-catchup': () => t('The weekly lift target is out of reach now, but one good session still counts.'),
  'travel-lift': () => t('Travel day: use the hotel gym, swaps are fine.'),
  'travel-routine': () => t('Travel day: your travel routine instead of the usual one.'),
  'readiness-amber': () => t('Readiness is moderate: keep the weights about 10% lighter.'),
  'readiness-red': () => t('Readiness is low: skip hard lifting today.'),
  'z2-finisher': () => t('Add a Zone 2 finisher: the week is short on both.'),
  'z2-due': () => t('Zone 2 is still due this week.'),
  'travel-z2': () => t('Travel day: a hotel bike or a brisk walk counts.'),
  'swim-due': () => t('A swim is still due this week.'),
  'recover-day': () => t('You lifted yesterday, so today is easy aerobic work.'),
  'week-covered': () => t('Your week is covered. Recover well.'),
}

const TRAVEL_KEY = 'fork_travel_days'

export function useTravelDays(signedIn, icsUrl) {
  const [days, setDays] = useState(() => { try { return JSON.parse(sessionStorage.getItem(TRAVEL_KEY) || '[]') } catch { return [] } })
  useEffect(() => {
    if (!signedIn || !icsUrl) return
    let live = true
    api('/api/brain/travel').then(r => {
      if (!live || !Array.isArray(r?.days)) return
      setDays(r.days)
      try { sessionStorage.setItem(TRAVEL_KEY, JSON.stringify(r.days)) } catch { /* private mode */ }
    }).catch(() => {})
    return () => { live = false }
  }, [signedIn, icsUrl])
  return icsUrl ? days : []
}

function useVitals() {
  const [vitals, setVitals] = useState(null)
  useEffect(() => {
    if (!MOBILE) return
    let live = true
    loadHealth().then(h => { if (live) setVitals(h?.readVitals ? h.vitals : null) }).catch(() => {})
    const off = onHealthChange(h => setVitals(h?.readVitals ? h.vitals : null))
    return () => { live = false; off() }
  }, [])
  return vitals
}

export default function TodayPlanCard({ S }) {
  const user = useStore(s => s.user)
  const [adjust, setAdjust] = useState(false)
  const brain = brainOf(S)
  const today = todayISO()
  const vitals = useVitals()
  const travelDays = useTravelDays(!!user, brain.icsUrl)
  const readiness = useMemo(() => readinessOf({ vitals, S, today }), [vitals, S.dayForm, today]) // eslint-disable-line react-hooks/exhaustive-deps
  const plannedIds = effectiveRoutineIds(S, today)
  const plan = useMemo(() => todayPlan({ S, today, plannedIds, readiness, travelDays }),
    [S.workouts, S.activities, S.brain, S.dayNotes, plannedIds.join(), readiness, travelDays, today]) // eslint-disable-line react-hooks/exhaustive-deps
  const band = zone2Of(brain)
  const { tally, targets } = plan
  const swim = plan.kind === 'swim' ? swimSession(brain.swimDrills, plan.minutes) : null

  const start = () => (plan.routineIds.length ? startOrPreview(plan.routineIds) : startPickerSheet())

  return <div className="card fork-today">
    <CardHead icon={ICON[plan.kind]} tint={TINT[plan.kind]} eyebrow={plan.travel ? t('Today · travel day') : t('Today')}
      title={TITLE[plan.kind]()}
      sub={plan.kind === 'zone2' || plan.kind === 'swim'
        ? (band ? t('{0} min at {1} to {2} bpm', plan.minutes, band[0], band[1]) : t('{0} min, easy enough to talk', plan.minutes))
        : plan.kind === 'lift' && plan.finisher ? t('Then {0} min of Zone 2', plan.minutes) : null} />

    {plan.kind === 'lift' && plan.routineIds.length > 0 && <div className="fork-routines">
      {plan.routineIds.map(id => S.routines.find(r => r.id === id)).filter(Boolean).map(r =>
        <span key={r.id} className="fork-routine">{r.emoji ? r.emoji + ' ' : ''}{r.name}</span>)}
    </div>}
    {plan.kind === 'lift' && plan.routineIds.length > 1 && <p className="fork-note">{t('Your Plan puts more than one routine on today. Change it in Plan if that is not what you want.')}</p>}

    <ul className="fork-reasons">
      {plan.reasons.map(r => REASON[r] && <li key={r}>{REASON[r]()}</li>)}
    </ul>

    {swim && <div className="fork-swim">
      <div className="fork-swim-row"><span>{t('Warm-up')}</span><b>{t('{0} min easy', swim.warm)}</b></div>
      {swim.drills.map(d => <div className="fork-swim-row" key={d.name}><span>{d.name}</span><b>{t('{0} min', d.min)}</b></div>)}
      <div className="fork-swim-row"><span>{t('Fins allowed from here')}</span><b>{t('minute {0}', swim.finsFrom)}</b></div>
      <div className="fork-swim-row"><span>{t('Steady freestyle')}</span><b>{t('{0} min', swim.main)}</b></div>
    </div>}

    {readiness.level !== 'unknown' && <div className={'fork-ready fork-ready-' + readiness.level}>
      {readiness.signals.map(s => <span key={s.kind}>
        {s.kind === 'sleep' ? t('Sleep {0} h', s.value) : s.kind === 'rhr' ? t('Resting HR {0}', s.value) : s.kind === 'hrv' ? t('HRV {0}', s.value) : t('Check-in {0}/5', s.value)}
      </span>)}
    </div>}

    <div className="fork-tally">
      <span>{t('Lifts {0}/{1}', tally.lifts, targets.lifts[0])}</span>
      <span>{t('Zone 2 {0}/{1}', tally.z2, targets.z2)}</span>
      {targets.swim > 0 && <span>{t('Swims {0}/{1}', tally.swims, targets.swim)}</span>}
      <span>{tally.daysLeft === 1 ? t('Last day of the week') : t('{0} days left', tally.daysLeft)}</span>
    </div>

    <div className="fork-actions">
      {(plan.kind === 'lift' || plan.kind === 'zone2' || plan.kind === 'swim') &&
        <Button variant="primary" icon="play" onClick={start}>{plan.kind === 'lift' ? t('Start workout') : t('Log it')}</Button>}
      <Button onClick={() => setAdjust(a => !a)}>{adjust ? t('Close') : t('Adjust')}</Button>
    </div>
    {adjust && <BrainSettings S={S} />}
  </div>
}
