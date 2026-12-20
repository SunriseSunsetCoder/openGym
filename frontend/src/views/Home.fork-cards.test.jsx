// @vitest-environment happy-dom
import React, { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRoot } from 'react-dom/client'
import { DEF, useStore } from '../store/useStore.js'
import Home from './Home.jsx'

vi.mock('react-router-dom', () => ({ useNavigate: () => vi.fn() }))
vi.mock('../sheets.jsx', () => ({
  starterPlanSheet: vi.fn(), bwSheet: vi.fn(), goalSheet: vi.fn(), dayOverrideSheet: vi.fn(),
  calendarSheet: vi.fn(), startFlow: vi.fn(), bwDeltaColor: () => '',
}))

const clone = v => JSON.parse(JSON.stringify(v))
let host, root, errs
beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host)
  errs = []; vi.spyOn(console, 'error').mockImplementation((...a) => errs.push(a.map(String).join(' ')))
})
afterEach(() => { act(() => root.unmount()); host.remove(); vi.restoreAllMocks() })
const mountWith = extra => {
  useStore.setState({ S: { ...clone(DEF), routines: [], workouts: [], bodyweight: [], dayPlan: {}, week: {}, active: null, ...extra }, user: null })
  act(() => root.render(<Home />))
}

describe('fork cards on Home', () => {
  it('shows the Today plan on a new profile', () => {
    mountWith({})
    expect(errs.join('\n')).toBe('')
    expect(host.querySelector('.fork-today')).toBeTruthy()
  })
  it('shows the Protein card once a floor is set', () => {
    mountWith({ brain: { proteinFloor: 155, _ts: 1 } })
    expect(host.querySelector('.fork-fuel')).toBeTruthy()
  })
})
