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
  it('reads the Protein card from openNutrition when this device is linked', () => {
    const today = new Date(); const iso = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0')
    localStorage.setItem('gym_sister_nutrition_v1', JSON.stringify({ url: 'https://n.example', hint: 'abcd', linkedAt: 1, at: Date.now(), days: { [iso]: { date: iso, protein: 120, kcal: 1800 } } }))
    try {
      mountWith({ brain: { proteinFloor: 160, _ts: 1 } })
      expect(errs.join('\n')).toBe('')
      const card = host.querySelector('.fork-fuel')
      expect(card.textContent).toContain('120 of 160 g')
      expect(card.textContent).toContain('openNutrition')
      expect(card.querySelector('.fork-meal-add')).toBeNull()
    } finally { localStorage.removeItem('gym_sister_nutrition_v1') }
  })
  it('names the routines the Today plan picked', () => {
    const r = { id: 'ra', name: 'Coach Upper', ex: [] }
    const wd = new Date().getDay()
    mountWith({ routines: [r], week: { [wd]: ['ra'] }, brain: { lifts: [1, 7], z2: 0, swim: 0, _ts: 1 } })
    expect(host.querySelector('.fork-routines')?.textContent || '').toContain('Coach Upper')
  })
  it('shows the Trends card once openNutrition is linked', () => {
    localStorage.setItem('gym_sister_nutrition_v1', JSON.stringify({ url: 'https://n.example', hint: 'abcd', linkedAt: 1, at: Date.now(), days: {} }))
    try {
      mountWith({})
      expect(errs.join('\n')).toBe('')
      expect(host.querySelector('.fork-trends-card')?.textContent || '').toContain('Maintenance shows after')
    } finally { localStorage.removeItem('gym_sister_nutrition_v1') }
  })
  it('shows the rules card when the rules are on, and the phase card with a target', () => {
    mountWith({ brain: { rules: { on: true }, phase: 'cut', targetW: 187, _ts: 1 } })
    expect(errs.join('\n')).toBe('')
    expect(host.querySelector('.fork-rules')?.textContent || '').toContain('Protein anchor')
    expect(host.querySelector('.fork-phase')?.textContent || '').toContain('Cut')
  })
})
