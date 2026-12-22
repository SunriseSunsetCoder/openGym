// Home → Trends (fork addition): the measured maintenance number, or what it still needs, and a way
// into the Trends screen (views/Trends.jsx, lib/trends.js).
import { useNavigate } from 'react-router-dom'
import { t } from '../lib/i18n.js'
import { todayISO } from '../lib/format.ts'
import { maintenanceOf } from '../lib/trends.js'
import CardHead from './CardHead.jsx'
import { useNutritionLink } from './SisterApps.jsx'

export default function TrendsCard({ S }) {
  const nav = useNavigate()
  const link = useNutritionLink()
  if (!link && !(S.bodyweight || []).length) return null
  const m = maintenanceOf(S, link?.days || null, todayISO(), 28)
  const title = m.kcal != null ? t('Maintenance {0} kcal', m.kcal.toLocaleString()) : t('Trends')
  const sub = m.kcal != null
    ? t('Eating {0} a day · {1} {2} a week', m.intake.toLocaleString(), (m.rate > 0 ? '+' : '') + m.rate, S.unit || 'lb')
    : link ? t('Maintenance shows after {0} more logged days and {1} more weigh-ins', m.need.foodDays, m.need.weighIns)
      : t('Weight and training week by week. Link openNutrition to add food.')
  return <div className="card tap-host fork-trends-card">
    <CardHead icon="chart" tint="var(--blue)" eyebrow={t('Trends · openGym + openNutrition')} title={title} sub={sub}
      open={{ onClick: () => nav("/trends") }} />
  </div>
}
