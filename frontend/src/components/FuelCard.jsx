// Home → Protein (fork addition): today's protein against your floor, your saved meals as one-tap
// buttons, and a small form to save a new one (lib/meals.js). Hidden until a protein floor is set
// or a meal is saved, so a profile that never asked for it never sees it.
import { useState } from 'react'
import { useStore } from '../store/useStore.js'
import { t } from '../lib/i18n.js'
import { todayISO } from '../lib/format.ts'
import { brainOf } from '../lib/brain.js'
import { mealsOf, withMeal, withMealLogged, dayLog, dayTotals, proteinAverage } from '../lib/meals.js'
import { Button } from './ui.jsx'
import CardHead from './CardHead.jsx'
import './fork.css'

export default function FuelCard({ S }) {
  const b = brainOf(S)
  const meals = mealsOf(S)
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState('')
  const [p, setP] = useState('')
  const [kcal, setKcal] = useState('')
  if (!b.proteinFloor && !meals.length) return null
  const today = todayISO()
  const log = dayLog(S, today)
  const tot = dayTotals(S, today)
  const avg = proteinAverage(S, today, 7)
  const floor = b.proteinFloor
  const pct = floor ? Math.min(100, Math.round((tot.p / floor) * 100)) : 0
  const up = fn => useStore.getState().update(fn)
  const add = (id, d) => up(s => { s.mealLog = withMealLogged(s, today, id, d) })
  const saveNew = () => {
    if (!name.trim()) return
    up(s => { s.meals = withMeal(s, null, { name, p: Number(p) || 0, kcal: Number(kcal) || 0 }) })
    setName(''); setP(''); setKcal('')
  }

  return <div className="card fork-fuel">
    <CardHead icon="bolt" tint="var(--green)" eyebrow={t('Protein today')}
      title={floor ? t('{0} of {1} g', tot.p, floor) : t('{0} g', tot.p)}
      sub={avg ? t('7-day average {0} g over {1} logged days', avg.p, avg.days) : null} />
    {floor > 0 && <div className="fork-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div style={{ width: pct + '%' }} className={pct >= 100 ? 'ok' : ''} />
    </div>}
    <div className="fork-meals">
      {meals.map(m => <div className="fork-meal" key={m.id}>
        <button type="button" className="fork-meal-add" onClick={() => add(m.id, 1)}>
          <b>{m.name}</b><span>{t('{0} g', m.p)}{m.kcal ? ' · ' + t('{0} kcal', m.kcal) : ''}</span>
        </button>
        {log[m.id] > 0 && <button type="button" className="fork-meal-n" aria-label={t('Take one back')} onClick={() => add(m.id, -1)}>{'×' + log[m.id]}</button>}
        {editing && <button type="button" className="fork-meal-del" aria-label={t('Delete meal')} onClick={() => up(s => { s.meals = withMeal(s, m.id, null) })}>✕</button>}
      </div>)}
    </div>
    {editing && <div className="fork-newmeal">
      <input placeholder={t('Meal name')} value={name} onChange={e => setName(e.target.value)} />
      <input type="number" inputMode="numeric" placeholder={t('Protein g')} value={p} onChange={e => setP(e.target.value)} />
      <input type="number" inputMode="numeric" placeholder={t('kcal')} value={kcal} onChange={e => setKcal(e.target.value)} />
      <Button variant="primary" onClick={saveNew}>{t('Save meal')}</Button>
    </div>}
    <button type="button" className="fork-link" onClick={() => setEditing(e => !e)}>{editing ? t('Done') : t('Edit meals')}</button>
  </div>
}
