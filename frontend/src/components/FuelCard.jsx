// Home → Protein (fork addition): today's protein against your floor, your saved meals as one-tap
// buttons, and a small form to save a new one (lib/meals.js). Hidden until a protein floor is set
// or a meal is saved, so a profile that never asked for it never sees it.
// Once this device is linked to openNutrition (Settings, Integrations, Sister apps), the card reads
// that day's totals from there instead, and the meal buttons give way to a link to openNutrition,
// where the food is logged.
import { useState } from 'react'
import { useStore } from '../store/useStore.js'
import { t } from '../lib/i18n.js'
import { todayISO } from '../lib/format.ts'
import { brainOf } from '../lib/brain.js'
import { mealsOf, withMeal, withMealLogged, dayLog, dayTotals, proteinAverage, linkedProtein } from '../lib/meals.js'
import { fmtAgo } from '../lib/format.ts'
import { Button } from './ui.jsx'
import CardHead from './CardHead.jsx'
import { useNutritionLink } from './SisterApps.jsx'
import { useTravelDays } from './TodayPlanCard.jsx'
import { isTravelDay } from '../lib/today-plan.js'
import { brainOf as brainOfFuel } from '../lib/brain.js'
import { useStore as useStoreFuel } from '../store/useStore.js'
import './fork.css'

export default function FuelCard({ S }) {
  const b = brainOf(S)
  const meals = mealsOf(S)
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState('')
  const [p, setP] = useState('')
  const [kcal, setKcal] = useState('')
  const link = useNutritionLink()
  const today = todayISO()
  if (link) return <LinkedFuel S={S} link={link} floor={b.proteinFloor} today={today} />
  if (!b.proteinFloor && !meals.length) return null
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

/** The card while this device reads openNutrition: its numbers, no meal buttons. */
function LinkedFuel({ S, link, floor, today }) {
  const { today: day, avg } = linkedProtein(link.days, today, 7)
  const target = floor || day?.target?.protein || 0
  const p = day?.protein != null ? Math.round(day.protein) : null
  const pct = target && p != null ? Math.min(100, Math.round((p / target) * 100)) : 0
  const parts = []
  if (day?.kcal != null) parts.push(day.target?.kcal ? t('{0} of {1} kcal', Math.round(day.kcal), Math.round(day.target.kcal)) : t('{0} kcal', Math.round(day.kcal)))
  if (avg) parts.push(t('7-day average {0} g over {1} logged days', avg.p, avg.days))
  return <div className="card fork-fuel">
    <CardHead icon="bolt" tint="var(--green)" eyebrow={t('Protein today · openNutrition')}
      title={p == null ? t('Nothing logged yet today') : target ? t('{0} of {1} g', p, target) : t('{0} g', p)}
      sub={parts.join(' · ') || null} />
    {target > 0 && p != null && <div className="fork-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div style={{ width: pct + '%' }} className={pct >= 100 ? 'ok' : ''} />
    </div>}
    {day?.partial && <p className="fork-note">{t('Some of today’s entries have no calories, so these are lower bounds.')}</p>}
    {link.error && <p className="fork-note">{t('Could not refresh from openNutrition just now. Showing what it read last.')}</p>}
    <div className="fork-actions">
      <a className="fork-link" href={link.url} target="_blank" rel="noopener noreferrer">{t('Log food in openNutrition')}</a>
      {link.at > 0 && <span className="fork-note">{t('Updated {0}', fmtAgo(link.at))}</span>}
    </div>
    <TravelPicks S={S} />
  </div>
}

/** Travel days (fork): protein that works from hotels, airports and client dinners. */
export const TRAVEL_PICKS = [
  () => t('Ready-to-drink shake (Fairlife or similar): about 30 g, fits a carry-on'),
  () => t('Airport: Greek yogurt cups, egg bites, jerky, a protein box'),
  () => t('Client dinner: fish or steak with vegetables, sauce on the side'),
  () => t('Hotel breakfast: eggs and Greek yogurt before the pastries'),
]

export function TravelPicks({ S }) {
  const user = useStoreFuel(s => s.user)
  const days = useTravelDays(!!user, brainOfFuel(S).icsUrl)
  if (!isTravelDay(S, todayISO(), days)) return null
  return <div className="fork-travel-picks">
    <div className="fork-group">{t('Travel day protein')}</div>
    <ul>{TRAVEL_PICKS.map((f, i) => <li key={i}>{f()}</li>)}</ul>
  </div>
}
