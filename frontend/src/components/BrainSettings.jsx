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
    <NumField label={t('Protein floor, grams a day')} value={b.proteinFloor} min={20} max={400} onSave={n => save({ proteinFloor: n })} />

    <div className="fork-group">{t('Travel calendar')}</div>
    <label className="fork-field fork-wide">
      <span>{t('Private calendar address (ICS)')}</span>
      <input type="url" placeholder="https://calendar.google.com/calendar/ical/.../basic.ics" value={ics}
        onChange={e => setIcs(e.target.value)} onBlur={() => save({ icsUrl: ics.trim() })} />
    </label>
    <p className="fork-note">{t('In Google Calendar: Settings, your calendar, Integrate calendar, Secret address in iCal format. Days with a flight, hotel or trip become travel days. Needs a signed-in server.')}</p>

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
