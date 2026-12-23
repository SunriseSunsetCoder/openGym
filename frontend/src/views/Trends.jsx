// Trends (fork addition): openGym and openNutrition on one screen. Maintenance calories measured
// from your own log, where the cut is heading, and a week-by-week table of food, weight, training
// and recovery (lib/trends.js). Food comes from this device's openNutrition link; without it the
// screen still shows training and weight and says what linking adds.
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { t } from '../lib/i18n.js'
import { useStore } from '../store/useStore.js'
import { todayISO } from '../lib/format.ts'
import { brainOf } from '../lib/brain.js'
import { avgOn } from '../lib/plateau.js'
import { maintenanceOf, weeksOf, weeksToTarget, strengthOf } from '../lib/trends.js'
import { phaseOf } from '../lib/phase.js'
import { exerciseOf } from '../lib/exercises.ts'
import { exerciseNameFor } from '../lib/i18n.js'
import { loadHealth, onHealthChange } from '../lib/health-sync.js'
import { useNutritionLink } from '../components/SisterApps.jsx'
import LineChart from '../components/LineChart.jsx'
import CopyForClaude from '../components/CopyForClaude.jsx'
import '../components/fork.css'

const RANGES = [4, 12, 26]
const ms = iso => new Date(iso + 'T12:00:00').getTime()
const back = (iso, n) => { const d = new Date(ms(iso) - n * 86400000); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') }
const short = iso => new Date(ms(iso)).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

export function useVitalsStore() {
  const [v, setV] = useState(null)
  useEffect(() => {
    let live = true
    loadHealth().then(h => { if (live) setV(h?.readVitals ? h.vitals : null) }).catch(() => {})
    const off = onHealthChange(h => setV(h?.readVitals ? h.vitals : null))
    return () => { live = false; off() }
  }, [])
  return v
}

export default function Trends() {
  const S = useStore(s => s.S)
  const nav = useNavigate()
  const [n, setN] = useState(12)
  const today = todayISO()
  const link = useNutritionLink({ from: back(today, n * 7 - 1), to: today })
  const vitals = useVitalsStore()
  const days = link?.days || null
  const m = useMemo(() => maintenanceOf(S, days, today, 28), [S, days, today])
  const weeks = useMemo(() => weeksOf(S, days, vitals, today, n), [S, days, vitals, today, n])
  const brain = brainOf(S)
  const target = brain.targetW || S.targetW || null
  const avg = avgOn(S.bodyweight, today)
  const eta = m.kcal != null ? weeksToTarget(avg, target, m.rate) : null
  const unit = S.unit || 'lb'
  const phase = phaseOf(S, m, avg, today)
  const lifts = useMemo(() => strengthOf(S, back(today, n * 7 - 1), today, 4), [S, today, n])
  const anyRules = weeks.some(w => w.rules)

  const pts = (key) => weeks.filter(w => w[key] != null).map(w => ({ t: ms(w.to), y: w[key], d: w.to }))
  const rate = m.kcal != null ? m.rate : null

  return <div className="page fork-trends">
    <div className="row between" style={{ alignItems: 'center', gap: 8 }}>
      <h1 style={{ margin: 0 }}>{t('Trends')}</h1>
      <div className="seg seg-inline" role="tablist" aria-label={t('Range')}>
        {RANGES.map(r => <button key={r} role="tab" aria-selected={n === r} className={n === r ? 'on' : ''} onClick={() => setN(r)}>{t('{0} wk', r)}</button>)}
      </div>
    </div>

    {!link && <div className="card fork-note-card">
      <p>{t('Link openNutrition on this device to add food: maintenance calories, intake and protein all come from there.')}</p>
      <button className="btn" onClick={() => nav('/settings')}>{t('Open Settings')}</button>
    </div>}

    <div className="card fork-maint">
      <div className="lbl2">{t('Maintenance calories, measured')}</div>
      {m.kcal != null ? <>
        <div className="fork-big">{t('{0} kcal a day', m.kcal.toLocaleString())}</div>
        <p className="fork-note">{t('Last 28 days: you ate {0} kcal a day on average and your trend weight moved {1} {2}. Confidence: {3}.',
          m.intake.toLocaleString(), (m.change > 0 ? '+' : '') + m.change, unit, t(m.confidence))}</p>
        <div className="fork-stats">
          <div><b>{(rate > 0 ? '+' : '') + rate} {unit}</b><span>{t('per week')}</span></div>
          <div><b>{m.intake - m.kcal > 0 ? '+' : ''}{(m.intake - m.kcal).toLocaleString()}</b><span>{t('kcal a day vs maintenance')}</span></div>
          {target ? <div><b>{eta == null ? '–' : eta === 0 ? t('There') : t('{0} wk', eta)}</b><span>{t('to {0} {1}', target, unit)}</span></div> : null}
          {phase.target.kcal != null && <div><b>{phase.target.kcal.toLocaleString()}</b><span>{t('kcal a day for this phase')}</span></div>}
        </div>
      </> : <>
        <div className="fork-big muted">{t('Not enough data yet')}</div>
        <p className="fork-note">{t('Needs {0} more logged food days and {1} more weigh-ins in the last 28 days. Log full days in openNutrition and weigh in most mornings.', m.need.foodDays, m.need.weighIns)}</p>
      </>}
    </div>

    <div className="card">
      <div className="lbl2">{t('Trend weight')}</div>
      {pts('weight').length > 1 ? <div className="chart"><LineChart points={pts('weight')} h={150} unit={unit} goal={target} ariaLabel={t('Trend weight')} /></div>
        : <p className="fork-note">{t('Shows once there are two weeks of weigh-ins.')}</p>}
    </div>

    {link && <div className="card">
      <div className="lbl2">{t('Calories eaten')}{m.kcal != null ? ' · ' + t('line at maintenance') : ''}</div>
      {pts('kcal').length > 1 ? <div className="chart"><LineChart points={pts('kcal')} h={150} unit="kcal" goal={m.kcal ?? null} color="var(--orange)" ariaLabel={t('Calories eaten')} /></div>
        : <p className="fork-note">{t('Shows once two weeks have logged food.')}</p>}
    </div>}

    {link && <div className="card">
      <div className="lbl2">{t('Protein')}{brain.proteinFloor ? ' · ' + t('line at your floor') : ''}</div>
      {pts('protein').length > 1 ? <div className="chart"><LineChart points={pts('protein')} h={130} unit="g" goal={brain.proteinFloor || null} color="var(--green)" ariaLabel={t('Protein')} /></div>
        : <p className="fork-note">{t('Shows once two weeks have logged food.')}</p>}
    </div>}

    <div className="card">
      <div className="lbl2">{t('Strength, estimated 1RM')}</div>
      {lifts.length ? <>
        <div className="chart"><LineChart points={lifts[0].points} h={130} unit={unit} color="var(--purple)" ariaLabel={t('Estimated 1RM')} /></div>
        <ul className="fork-summary-list">{lifts.map(l => <li key={l.id}>
          {exerciseOf(l.id) ? exerciseNameFor(exerciseOf(l.id)) : l.id}: <b>{l.last} {unit}</b>
          {l.change != null && <span className={l.change >= 0 ? 'fork-up' : 'fork-down'}> {(l.change > 0 ? '+' : '') + l.change} ({(l.pct > 0 ? '+' : '') + l.pct}%)</span>}
        </li>)}</ul>
        <p className="fork-note">{t('Holding or climbing during a cut means you are keeping your muscle. Pick the lifts shown under Stats, Key lifts.')}</p>
      </> : <p className="fork-note">{t('Shows once you log weighted sets.')}</p>}
    </div>

    <div className="card fork-weeks">
      <div className="lbl2">{t('Week by week')}</div>
      <div className="fork-table-wrap">
        <table className="fork-table">
          <thead><tr>
            <th>{t('Week')}</th><th>{unit}</th><th>±</th>
            {link && <th>kcal</th>}{link && <th>{t('Protein')}</th>}
            <th>{t('Lifts')}</th><th>{t('Zone 2')}</th><th>{t('Sleep')}</th><th>{t('RHR')}</th><th>{t('HRV')}</th>{anyRules && <th>{t('Rules')}</th>}
          </tr></thead>
          <tbody>{weeks.slice().reverse().map(w => <tr key={w.to}>
            <td>{short(w.from)}</td>
            <td>{w.weight ?? '–'}</td>
            <td className={w.delta < 0 ? 'down' : w.delta > 0 ? 'up' : ''}>{w.delta == null ? '–' : (w.delta > 0 ? '+' : '') + w.delta}</td>
            {link && <td title={t('{0} days logged', w.foodDays)}>{w.kcal ?? '–'}</td>}
            {link && <td className={w.targets.protein && w.protein != null && w.protein < w.targets.protein ? 'low' : ''}>{w.protein ?? '–'}</td>}
            <td className={w.targets.lifts && w.lifts < w.targets.lifts ? 'low' : ''}>{w.lifts}</td>
            <td className={w.targets.z2 && w.z2 < w.targets.z2 ? 'low' : ''} title={t('{0} min', w.z2min)}>{w.z2}</td>
            <td>{w.sleepH ?? '–'}</td>
            <td>{w.rhr ?? '–'}</td>
            <td>{w.hrv ?? '–'}</td>
            {anyRules && <td className={w.rules && w.rules.all < 70 ? 'low' : ''}>{w.rules ? w.rules.all + '%' : '–'}</td>}
          </tr>)}</tbody>
        </table>
      </div>
      <p className="fork-note">{t('Red marks a week under your target. Calories count only fully logged days.')}</p>
    </div>

    <CopyForClaude S={S} days={days} vitals={vitals} end={today} />
    <button className="btn" onClick={() => nav('/progress-photos')}>{t('Compare progress photos')}</button>
  </div>
}
