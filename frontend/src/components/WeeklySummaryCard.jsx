// Home → Weekly summary (fork addition): on Sunday and Monday, the last seven days in one card:
// trend weight change, food, protein, sessions against targets, rules kept and maintenance
// (lib/trends.js). Tapping it opens Trends. A phone notification on Sunday evening points here
// (lib/fork-notify.js).
import { useNavigate } from 'react-router-dom'
import { t } from '../lib/i18n.js'
import { todayISO } from '../lib/format.ts'
import { brainOf } from '../lib/brain.js'
import { weeksOf, maintenanceOf } from '../lib/trends.js'
import CardHead from './CardHead.jsx'
import { useNutritionLink } from './SisterApps.jsx'
import CopyForClaude from './CopyForClaude.jsx'
import { useVitalsStore } from '../views/Trends.jsx'

export default function WeeklySummaryCard({ S }) {
  const nav = useNavigate()
  const link = useNutritionLink()
  const vitals = useVitalsStore()
  const b = brainOf(S)
  const day = new Date().getDay()
  if (!b.weeklySummary || (day !== 0 && day !== 1)) return null
  const today = todayISO()
  // Sunday: the week ending today. Monday: the week that ended yesterday.
  const end = day === 1 ? (() => { const d = new Date(); d.setDate(d.getDate() - 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') })() : today
  const [, w] = weeksOf(S, link?.days || null, null, end, 2)
  const m = maintenanceOf(S, link?.days || null, end, 28)
  const unit = S.unit || 'lb'
  const rows = []
  if (w.delta != null) rows.push(t('Trend weight {0} {1}', (w.delta > 0 ? '+' : '') + w.delta, unit))
  else if (w.weight != null) rows.push(t('Trend weight {0} {1}', w.weight, unit))
  if (w.kcal != null) rows.push(t('{0} kcal a day over {1} logged days', w.kcal.toLocaleString(), w.foodDays))
  if (w.protein != null) rows.push(t('Protein {0} g a day', w.protein) + (b.proteinFloor ? ' · ' + t('floor {0}', b.proteinFloor) : ''))
  rows.push(t('Lifts {0} of {1} · Zone 2 {2} of {3}', w.lifts, b.lifts[0], w.z2, b.z2))
  if (w.rules) rows.push(t('Rules kept on {0}% of days', w.rules.all))
  if (m.kcal != null) rows.push(t('Maintenance {0} kcal', m.kcal.toLocaleString()))
  if (!rows.length) return null
  return <div className="card tap-host fork-summary">
    <CardHead icon="calendar" tint="var(--blue)" eyebrow={t('Your week')} title={t('Week ending {0}', new Date(end + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' }))}
      open={{ onClick: () => nav('/trends') }} />
    <ul className="fork-summary-list">{rows.map(r => <li key={r}>{r}</li>)}</ul>
    <CopyForClaude S={S} days={link?.days || null} vitals={vitals} end={end} />
  </div>
}
