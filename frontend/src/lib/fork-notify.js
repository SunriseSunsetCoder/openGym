// Fork phone notifications, queued with the app's own reminders (lib/mobile.js syncReminder):
// the protein anchor at its time on days it is not ticked yet (lib/rules.js), and the weekly
// summary on Sunday at 18:00 (components/WeeklySummaryCard.jsx). Requeued after every save, so
// ticking the anchor drops today's.
import { brainOf } from './brain.js'
import { dayRules } from './rules.js'
import { t } from './i18n.js'

export const FORK_ID_BASE = 6000
export const FORK_WINDOW_DAYS = 14
const isoOf = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')

/** Whether any fork notification is switched on (so permission is worth asking for). */
export function forkNotifyOn(S) {
  const b = brainOf(S)
  return b.rules.on || b.weeklySummary
}

/** The notifications for the next FORK_WINDOW_DAYS from `now`. */
export function buildForkNotifications(S, now = new Date()) {
  const b = brainOf(S)
  const out = []
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12)
  const [ah, am] = b.rules.anchorBy.split(':').map(Number)
  for (let i = 0; i < FORK_WINDOW_DAYS; i++) {
    const day = new Date(base); day.setDate(base.getDate() + i)
    const iso = isoOf(day)
    if (b.rules.on && !dayRules(S, iso).anchor) {
      const at = new Date(day); at.setHours(ah, am, 0, 0)
      // A nudge just before the anchor's deadline, so there is still time to drink it.
      at.setMinutes(at.getMinutes() - 30)
      if (at > now) out.push({ id: FORK_ID_BASE + i, title: t('Protein anchor'), body: t('{0} g of protein by {1}: the shake counts.', b.rules.anchorG, b.rules.anchorBy), schedule: { at, allowWhileIdle: true } })
    }
    if (b.weeklySummary && day.getDay() === 0) {
      const at = new Date(day); at.setHours(18, 0, 0, 0)
      if (at > now) out.push({ id: FORK_ID_BASE + FORK_WINDOW_DAYS + i, title: t('Your week'), body: t('Your weekly summary is ready: weight, food, training and rules in one card.'), schedule: { at, allowWhileIdle: true } })
    }
  }
  return out
}
