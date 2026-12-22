// The brain's settings (fork addition), folded open under the Today plan card: weekly quotas,
// heart-rate zone, protein floor, recomp phase and target, the travel calendar and the swim drills.
// Each field saves as you leave it (lib/brain.js withBrain).
import { useState } from 'react'
import { useStore } from '../store/useStore.js'
import { t } from '../lib/i18n.js'
import { brainOf, withBrain, PHASES, DEFAULT_DRILLS } from '../lib/brain.js'
import { maxHrOf, zone2Of } from '../lib/hr-zones.js'
import { blockedIds, withBlocked } from '../lib/blocked.js'
import { exerciseOf } from '../lib/exercises.ts'
import { exerciseNameFor } from '../lib/i18n.js'

export const SMITH_LINE = 'Prefers Smith machine versions of barbell lifts (squats, presses, lunges, rows) when the gym has one.'

/** S.coach.profile.likes with the Smith preference added or taken out. */
export function likesWithSmith(likes, on) {
  const rest = String(likes || '').split('\n').map(x => x.trim()).filter(x => x && x !== SMITH_LINE)
  return (on ? [...rest, SMITH_LINE] : rest).join('\n').slice(0, 300)
}

function Toggle({ label, checked, onChange, hint }) {
  return <label className="fork-field fork-toggle">
    <span>{label}{hint && <i> {hint}</i>}</span>
    <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} />
  </label>
}

const PHASE_LABEL = { cut: () => t('Cut'), maintain: () => t('Maintain'), bulk: () => t('Lean bulk') }

function NumField({ label, value, onSave, min, max, step = 1, hint }) {
  const [v, setV] = useState(value ?? '')
  return <label className="fork-field">
    <span>{label}{hint && <i> {hint}</i>}</span>
    <input type="number" inputMode="decimal" min={min} max={max} step={step} value={v}
      onChange={e => setV(e.target.value)} onBlur={() => onSave(v === '' ? null : Number(v))} />
  </label>
}

export default function BrainSettings({ S }) {
  const b = brainOf(S)
  const save = patch => useStore.getState().update(s => { s.brain = withBrain(s, patch) })
  const [ics, setIcs] = useState(b.icsUrl)
  const [drills, setDrills] = useState(b.swimDrills.join('\n'))
  const band = zone2Of(b)
  const blocked = blockedIds(S)

  return <div className="fork-settings">
    <div className="fork-group">{t('Weekly targets')}</div>
    <NumField label={t('Lifts, at least')} value={b.lifts[0]} min={0} max={7} onSave={n => save({ lifts: [n ?? 0, Math.max(n ?? 0, b.lifts[1])] })} />
    <NumField label={t('Lifts, at most')} value={b.lifts[1]} min={0} max={7} onSave={n => save({ lifts: [Math.min(b.lifts[0], n ?? 0), n ?? 0] })} />
    <NumField label={t('Zone 2 sessions')} value={b.z2} min={0} max={14} onSave={n => save({ z2: n })} />
    <NumField label={t('Zone 2 minutes per session')} value={b.z2Min} min={10} max={180} onSave={n => save({ z2Min: n })} />
    <NumField label={t('Swims')} value={b.swim} min={0} max={7} onSave={n => save({ swim: n })} />

    <div className="fork-group">{t('Heart rate')}</div>
    <NumField label={t('Age')} value={b.age} min={10} max={100} onSave={n => save({ age: n })} />
    <NumField label={t('Max heart rate')} value={b.maxHr} min={120} max={230} hint={t('(optional, beats the age estimate)')} onSave={n => save({ maxHr: n })} />
    <p className="fork-note">{band ? t('Zone 2 is {0} to {1} bpm (max {2}).', band[0], band[1], maxHrOf(b)) : t('Add your age or max heart rate to check Zone 2 by heart rate.')}</p>

    <div className="fork-group">{t('Body and food')}</div>
    <label className="fork-field">
      <span>{t('Phase')}</span>
      <select value={b.phase} onChange={e => save({ phase: e.target.value })}>
        {PHASES.map(p => <option key={p} value={p}>{PHASE_LABEL[p]()}</option>)}
      </select>
    </label>
    <NumField label={t('Target weight')} value={b.targetW} min={1} max={1000} step={0.1} onSave={n => save({ targetW: n })} />
    <NumField label={t('Stretch goal')} value={b.stretchW} min={1} max={1000} step={0.1} hint={t('(optional, keeps the cut going past the target)')} onSave={n => save({ stretchW: n })} />
    <NumField label={t('Cut rate per week')} value={b.cutRate} min={0.1} max={2.5} step={0.1} onSave={n => save({ cutRate: n })} />
    <NumField label={t('Maintenance weeks')} value={b.maintainWeeks} min={1} max={26} onSave={n => save({ maintainWeeks: n })} />
    <NumField label={t('Lean bulk surplus, kcal a day')} value={b.bulkSurplus} min={50} max={1000} onSave={n => save({ bulkSurplus: n })} />
    <p className="fork-note">{b.phaseSince ? t('In this phase since {0}.', b.phaseSince) : t('Calorie targets come from your measured maintenance on the Trends screen.')}</p>
    <NumField label={t('Protein floor, grams a day')} value={b.proteinFloor} min={20} max={400} onSave={n => save({ proteinFloor: n })} />

    <div className="fork-group">{t('Travel calendar')}</div>
    <label className="fork-field fork-wide">
      <span>{t('Private calendar address (ICS)')}</span>
      <input type="url" placeholder="https://calendar.google.com/calendar/ical/.../basic.ics" value={ics}
        onChange={e => setIcs(e.target.value)} onBlur={() => save({ icsUrl: ics.trim() })} />
    </label>
    <p className="fork-note">{t('In Google Calendar: Settings, your calendar, Integrate calendar, Secret address in iCal format. Days with a flight, hotel or trip become travel days. Needs a signed-in server.')}</p>

    <label className="fork-field">
      <span>{t('Travel routine')}<i> {t('(replaces the day’s lift on travel days)')}</i></span>
      <select value={b.travelRoutine || ''} onChange={e => save({ travelRoutine: e.target.value || null })}>
        <option value="">{t('None, use the planned one')}</option>
        {(S.routines || []).map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
      </select>
    </label>
    <p className="fork-note">{t('No hotel routine yet? Ask the Coach for a 35-minute dumbbell and bodyweight routine for hotel gyms.')}</p>

    <div className="fork-group">{t('Daily rules')}</div>
    <Toggle label={t('Track my daily rules')} checked={b.rules.on} onChange={on => save({ rules: { ...b.rules, on } })} />
    {b.rules.on && <>
      <label className="fork-field">
        <span>{t('Protein anchor by')}</span>
        <input type="time" defaultValue={b.rules.anchorBy} onBlur={e => save({ rules: { ...b.rules, anchorBy: e.target.value } })} />
      </label>
      <NumField label={t('Anchor protein, grams')} value={b.rules.anchorG} min={5} max={120} onSave={n => save({ rules: { ...b.rules, anchorG: n } })} />
      <NumField label={t('Processed proteins a day, at most')} value={b.rules.processedCap} min={0} max={9} onSave={n => save({ rules: { ...b.rules, processedCap: n } })} />
      <NumField label={t('Desserts a day, at most')} value={b.rules.dessertCap} min={0} max={9} onSave={n => save({ rules: { ...b.rules, dessertCap: n } })} />
      <p className="fork-note">{t('On the phone, a reminder 30 minutes before the anchor time on days it is not ticked yet.')}</p>
    </>}
    <Toggle label={t('Weekly summary')} hint={t('(Sunday card and notification)')} checked={b.weeklySummary} onChange={on => save({ weeklySummary: on })} />

    <div className="fork-group">{t('Equipment preference')}</div>
    <Toggle label={t('Prefer Smith machine')} checked={b.preferSmith}
      onChange={on => useStore.getState().update(s => {
        s.brain = withBrain(s, { preferSmith: on })
        if (s.coach?.profile) s.coach.profile = { ...s.coach.profile, likes: likesWithSmith(s.coach.profile.likes, on) }
      })} />
    <p className="fork-note">{t('Tells the Coach to choose Smith versions of barbell lifts when it builds or reviews your plan.')}</p>

    <div className="fork-group">{t('Blocked exercises')}</div>
    {blocked.length ? blocked.map(id => <div className="fork-blocked" key={id}>
      <span>{exerciseOf(id) ? exerciseNameFor(exerciseOf(id)) : id}</span>
      <button type="button" className="fork-link" onClick={() => useStore.getState().update(s => { s.blockedEx = withBlocked(s, id, false) })}>{t('Unblock')}</button>
    </div>) : <p className="fork-note">{t('None. To block one, open the exercise and tap the X beside its star.')}</p>}

    <div className="fork-group">{t('Swim drills, one per line')}</div>
    <textarea className="fork-drills" rows={5} value={drills} onChange={e => setDrills(e.target.value)}
      onBlur={() => save({ swimDrills: drills.split('\n').map(x => x.trim()).filter(Boolean) })} />
    <button type="button" className="fork-link" onClick={() => { setDrills(DEFAULT_DRILLS.join('\n')); save({ swimDrills: DEFAULT_DRILLS }) }}>{t('Reset drills')}</button>
  </div>
}
