import { describe, expect, it } from 'vitest'
import { EXIDX } from './exercises.js'
import { exAvailable } from './equipment.js'
import { buildSessionEntry } from './session-start.js'
import { QUICK_CARDIO_DURATION } from './quick-entry.js'
import { buildQuickSession, swapQuickPick, estimateQuickSeconds, quickStartConfigs, QUICK_CARDIO_ID } from './quick-session.js'

const NOW = Date.parse('2026-11-06T12:00:00Z')
const opts = o => ({ now: NOW, today: '2026-11-06', ...o })
const base = () => ({ unit: 'kg', workouts: [], routines: [], customEx: [], bodyweight: [], restSec: 90 })

describe('quick training budget', () => {
  it.each([30, 40, 45])('fits a native strength plan into a %i-minute estimate', minutes => {
    const S = base()
    const out = buildQuickSession(S, opts({ minutes }))
    expect(out.picks.length).toBeGreaterThan(0)
    expect(out.picks.length).toBeLessThanOrEqual(5)
    expect(out.picks.every(p => !p.cardio && p.cfg.sets >= 1 && p.cfg.sets <= 3)).toBe(true)
    expect(out.estimatedSeconds).toBeLessThanOrEqual(minutes * 60)
    expect(out.estimatedSeconds).toBe(estimateQuickSeconds(S, out.picks))
    expect(out.minutes).toBeLessThanOrEqual(minutes)
  })
  it.each([30, 40, 45])('reserves one final 10-minute run within %i minutes', minutes => {
    const S = base()
    const out = buildQuickSession(S, opts({ minutes, cardioMinutes: 10 }))
    expect(out.picks.filter(p => p.cardio)).toHaveLength(1)
    expect(out.picks.at(-1)).toMatchObject({ id: QUICK_CARDIO_ID, cardio: true, cfg: { sets: 1, min: 10, mode: 'cardio' } })
    expect(out.estimatedSeconds).toBeLessThanOrEqual(minutes * 60)
    expect(EXIDX[QUICK_CARDIO_ID].n).toMatch(/treadmill/i)
  })
  it('uses the selected equipment for strength and does not add cardio without consent', () => {
    const S = { ...base(), equipFilterOn: true, activeEquipId: 'home', equipProfiles: [{ id: 'home', name: 'Home', equipment: [], accV: 3 }] }
    const before = structuredClone(S)
    const out = buildQuickSession(S, opts({ minutes: 30 }))
    expect(out.picks.length).toBeGreaterThan(0)
    expect(out.picks.every(p => exAvailable(S, EXIDX[p.id]) && !p.cardio)).toBe(true)
    expect(S).toEqual(before)
  })
  it('keeps one run at the planned duration even after a longer run in history', () => {
    const S = { ...base(), workouts: [{ id: 'w', d: '2026-11-01', start: NOW - 5 * 86400000,
      entries: [{ id: QUICK_CARDIO_ID, target: { mode: 'cardio', min: 22, speed: 8.5 },
        sets: [{ min: 22, speed: 8.5, done: true }] }] }] }
    const out = buildQuickSession(S, opts({ minutes: 40, cardioMinutes: 10 }))
    const cfg = quickStartConfigs(out.picks).at(-1)
    expect(cfg[QUICK_CARDIO_DURATION]).toBe(true)
    const built = buildSessionEntry(S, cfg.id, cfg, null)
    expect(built.sets).toHaveLength(1)
    expect(built.sets[0].min).toBe(10)
    expect(built.target.min).toBe(10)
    expect(built.target[QUICK_CARDIO_DURATION]).toBeUndefined()
  })
  it('keeps the estimate within the budget after a strength substitution', () => {
    const S = base()
    const first = buildQuickSession(S, opts({ minutes: 40, cardioMinutes: 10 }))
    const next = swapQuickPick(S, first, 0, opts({ seed: 9 }))
    expect(next.estimatedSeconds).toBeLessThanOrEqual(40 * 60)
    expect(next.picks.at(-1).id).toBe(QUICK_CARDIO_ID)
    expect(next.picks).toHaveLength(first.picks.length)
  })
})
