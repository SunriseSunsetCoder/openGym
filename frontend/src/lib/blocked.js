// Blocked exercises (fork addition): exercises a person never wants offered, such as back squats
// for a bad back. A blocked exercise leaves the exercise picker, swap and backup suggestions,
// auto-built sessions and the Coach's library (api/coach/core/library.js blockedIdsOf), and is
// flagged where an older routine still holds it.
//
//   S.blockedEx = { '<exercise id>': { on: true, _ts }, … }    unblocked: { _ts }
//
// A stamped map (lib/sync-merge.ts STAMPED_MAPS, api/sync-stamps.js), so a block made on the
// phone and an unblock made on the laptop settle by their stamps, per exercise.

const isMap = v => !!v && typeof v === 'object' && !Array.isArray(v)

/** Whether `id` is blocked. */
export function isBlocked(S, id) {
  const m = isMap(S?.blockedEx) ? S.blockedEx : null
  return !!(m && id && m[id] && m[id].on === true)
}

/** The blocked ids, in the order they were blocked. */
export function blockedIds(S) {
  const m = isMap(S?.blockedEx) ? S.blockedEx : {}
  return Object.entries(m).filter(([, v]) => v && v.on === true).sort((a, b) => (a[1]._ts || 0) - (b[1]._ts || 0)).map(([k]) => k)
}

/** S.blockedEx with `id` blocked (`on` true) or unblocked, stamped `now`. */
export function withBlocked(S, id, on, now = Date.now()) {
  const m = isMap(S?.blockedEx) ? { ...S.blockedEx } : {}
  m[id] = on ? { on: true, _ts: now } : { _ts: now }
  return m
}

/** A list without the blocked exercises (entries with an `id`). */
export function withoutBlocked(S, list) {
  const m = isMap(S?.blockedEx) ? S.blockedEx : null
  if (!m) return list
  return list.filter(e => !(e && m[e.id] && m[e.id].on === true))
}
