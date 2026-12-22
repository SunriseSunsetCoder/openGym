// Home → Today's rules (fork addition): the morning protein anchor, processed proteins and desserts
// against your caps, ticked by hand (lib/rules.js). Shown once the rules are switched on in the
// brain settings.
import { useStore } from '../store/useStore.js'
import { t } from '../lib/i18n.js'
import { todayISO } from '../lib/format.ts'
import { brainOf } from '../lib/brain.js'
import { dayRules, withDayRules, adherence } from '../lib/rules.js'
import CardHead from './CardHead.jsx'

const back = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() - n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') }

function Counter({ label, value, cap, onChange }) {
  const over = value > cap
  return <div className={'fork-rule' + (over ? ' over' : '')}>
    <span>{label} <i>{t('{0} of {1}', value, cap)}</i></span>
    <span className="fork-steps">
      <button aria-label={t('One less')} onClick={() => onChange(Math.max(0, value - 1))} disabled={!value}>−</button>
      <button aria-label={t('One more')} onClick={() => onChange(value + 1)}>+</button>
    </span>
  </div>
}

export default function RulesCard({ S }) {
  const b = brainOf(S)
  if (!b.rules.on) return null
  const today = todayISO()
  const d = dayRules(S, today)
  const set = patch => useStore.getState().update(s => { s.ruleLog = withDayRules(s, today, patch) })
  const week = adherence(S, back(today, 6), today)
  return <div className="card fork-rules">
    <CardHead icon="check" tint="var(--teal)" eyebrow={t('Today’s rules')}
      title={d.anchor && d.processed <= b.rules.processedCap && d.dessert <= b.rules.dessertCap ? t('On track') : t('Three to keep')}
      sub={week ? t('Last 7 days: all rules kept on {0}% of logged days', week.all) : null} />
    <label className="fork-rule">
      <span>{t('Protein anchor, {0} g by {1}', b.rules.anchorG, b.rules.anchorBy)}</span>
      <input type="checkbox" checked={d.anchor} onChange={e => set({ anchor: e.target.checked })} />
    </label>
    <Counter label={t('Processed protein')} value={d.processed} cap={b.rules.processedCap} onChange={n => set({ processed: n })} />
    <Counter label={t('Dessert')} value={d.dessert} cap={b.rules.dessertCap} onChange={n => set({ dessert: n })} />
  </div>
}
