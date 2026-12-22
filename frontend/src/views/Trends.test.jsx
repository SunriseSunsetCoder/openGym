// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { createRoot } from 'react-dom/client'
import { act } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import Trends from './Trends.jsx'

globalThis.IS_REACT_ACT_ENVIRONMENT = true
let host, root
beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host) })
afterEach(() => { act(() => root.unmount()); host.remove(); localStorage.removeItem('gym_sister_nutrition_v1') })

const isoBack = n => { const d = new Date(); d.setDate(d.getDate() - n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') }

describe('Trends screen', () => {
  it('asks for more data, and to link openNutrition, on a new profile', async () => {
    useStore.setState(s => ({ S: { ...s.S, bodyweight: [], workouts: [] } }))
    await act(async () => { root.render(<MemoryRouter><Trends /></MemoryRouter>) })
    expect(host.textContent).toContain('Not enough data yet')
    expect(host.textContent).toContain('Link openNutrition')
  })
  it('measures maintenance from linked food and weigh-ins', async () => {
    const days = {}, bw = []
    for (let i = 27; i >= 0; i--) { days[isoBack(i)] = { date: isoBack(i), kcal: 2000, protein: 160 }; bw.push({ d: isoBack(i), w: 200 - 0.1 * (27 - i) }) }
    localStorage.setItem('gym_sister_nutrition_v1', JSON.stringify({ url: 'https://n.example', hint: 'abcd', linkedAt: 1, at: Date.now(), days }))
    useStore.setState(s => ({ S: { ...s.S, unit: 'lb', bodyweight: bw, workouts: [] } }))
    await act(async () => { root.render(<MemoryRouter><Trends /></MemoryRouter>) })
    expect(host.textContent).toContain('2,350 kcal a day')
    expect(host.querySelectorAll('.fork-table tbody tr').length).toBe(12)
  })
})
