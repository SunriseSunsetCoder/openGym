// Fork: the "Copy for Claude" button (lib/claude-summary.js).
import { useState } from 'react'
import { t } from '../lib/i18n.js'
import { weekSummaryText, copyText } from '../lib/claude-summary.js'

export default function CopyForClaude({ S, days, vitals, end }) {
  const [done, setDone] = useState(null)
  const go = async e => {
    e.stopPropagation()
    setDone(await copyText(weekSummaryText(S, days, vitals, end)) ? 'ok' : 'fail')
    setTimeout(() => setDone(null), 2500)
  }
  return <button className="btn fork-copy" onClick={go}>
    {done === 'ok' ? t('Copied. Paste it into your Claude project.') : done === 'fail' ? t('Could not copy on this device') : t('Copy week for Claude')}
  </button>
}
