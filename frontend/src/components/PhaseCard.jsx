// Home → Phase (fork addition): where you are in cut → maintain → lean bulk, the day's calorie target
// set from your measured maintenance, the rate to expect, and a one-tap move when the next phase is
// due (lib/phase.js). Nothing switches without the tap.
import { useStore } from '../store/useStore.js'
import { t } from '../lib/i18n.js'
import { todayISO } from '../lib/format.ts'
import { brainOf, withBrain } from '../lib/brain.js'
import { avgOn } from '../lib/plateau.js'
import { maintenanceOf } from '../lib/trends.js'
import { phaseOf, phasePatch } from '../lib/phase.js'
import CardHead from './CardHead.jsx'
import { useNutritionLink } from './SisterApps.jsx'

const NAME = { cut: () => t('Cut'), maintain: () => t('Maintain'), bulk: () => t('Lean bulk') }

export default function PhaseCard({ S }) {
  const link = useNutritionLink()
  const b = brainOf(S)
  if (!b.targetW && !S.brain?.phase) return null
  const today = todayISO()
  const unit = S.unit || 'lb'
  const m = maintenanceOf(S, link?.days || null, today, 28)
  const avg = avgOn(S.bodyweight, today)
  const p = phaseOf(S, m, avg, today)
  const move = to => useStore.getState().update(s => { s.brain = withBrain(s, phasePatch(to, today)) })
  const rate = p.target.rate === 0 ? t('hold steady') : t('{0} {1} a week', (p.target.rate > 0 ? '+' : '') + p.target.rate, unit)
  const title = p.target.kcal != null ? t('{0}: {1} kcal a day', NAME[p.phase](), p.target.kcal.toLocaleString()) : NAME[p.phase]()
  const bits = [rate]
  if (p.toGo != null && p.toGo > 0) bits.push(t('{0} {1} to go', p.toGo, unit))
  if (p.weeksIn != null) bits.push(t('week {0}', p.weeksIn + 1))
  if (p.target.kcal == null) bits.push(t('calories once maintenance is measured'))
  const ask = p.next && {
    maintain: p.next.why === 'stretch' ? t('You reached your stretch goal. Start the maintenance month?') : t('You reached {0} {1}. Start the maintenance month, or keep cutting toward your stretch goal?', p.goal, unit),
    bulk: t('Maintenance has run {0} weeks. Start the lean bulk?', p.weeksIn),
  }[p.next.to]
  return <div className="card fork-phase">
    <CardHead icon="target" tint="var(--purple)" eyebrow={t('Phase')} title={title} sub={bits.join(' · ')} />
    {p.reachedGoal && p.stretch && !p.next && <p className="fork-note">{t('Goal reached. Still cutting toward your stretch goal of {0} {1}.', p.stretch, unit)}</p>}
    {ask && <div className="fork-ask">
      <p>{ask}</p>
      <div className="fork-actions">
        <button className="btn" onClick={() => move(p.next.to)}>{p.next.to === 'maintain' ? t('Start maintenance') : t('Start lean bulk')}</button>
        <button className="fork-link" onClick={() => useStore.getState().update(s => { s.brain = withBrain(s, { phaseSince: today }) })}>{t('Not yet')}</button>
      </div>
    </div>}
  </div>
}
