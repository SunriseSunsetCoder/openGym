// Home → Weight trend check (fork addition): is the 7-day average moving the way the phase wants
// (lib/plateau.js), and which lever looks loose when it is not. Quiet while on track; says nothing
// until there are enough weigh-ins.
import { t } from '../lib/i18n.js'
import { todayISO, fmtNum } from '../lib/format.ts'
import { plateauCheck } from '../lib/plateau.js'
import { brainOf } from '../lib/brain.js'
import CardHead from './CardHead.jsx'
import { useNutritionLink } from './SisterApps.jsx'
import './fork.css'

const STATUS = {
  'on-track': () => t('On track'),
  plateau: () => t('Weight has stalled'),
  'too-fast': () => t('Moving faster than planned'),
}

export default function PlateauCard({ S }) {
  const link = useNutritionLink()
  const r = plateauCheck(S, todayISO(), link ? link.days : null)
  if (r.status === 'unknown') return null
  const b = brainOf(S)
  const unit = S.unit || 'kg'
  const rate = (r.rate > 0 ? '+' : '') + fmtNum(r.rate) + ' ' + unit
  const left = b.targetW && r.avg ? Math.round((r.avg - b.targetW) * 10) / 10 : null
  return <div className="card fork-plateau">
    <CardHead icon="scale" tint={r.status === 'on-track' ? 'var(--green)' : 'var(--orange)'} eyebrow={t('Weight trend')}
      title={STATUS[r.status]()}
      sub={t('{0} a week · 7-day average {1} {2}', rate, fmtNum(r.avg), unit) + (left != null && left !== 0 ? ' · ' + t('{0} {1} to target', fmtNum(Math.abs(left)), unit) : '')} />
    {r.levers.length > 0 && <ul className="fork-reasons">
      {r.levers.map(l => <li key={l.kind}>{l.kind === 'protein'
        ? t('Protein is averaging {0} g, under your {1} g floor.', l.value, l.target)
        : t('Only {0} Zone 2 sessions in two weeks, target {1}.', l.value, l.target)}</li>)}
    </ul>}
    {r.status === 'plateau' && !r.levers.length && <p className="fork-note">{t('Training and protein look on plan. Check portions you do not weigh, or hold steady another week.')}</p>}
  </div>
}
