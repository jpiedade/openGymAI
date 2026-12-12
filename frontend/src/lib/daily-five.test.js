import { describe, expect, it } from 'vitest'
import { EXIDX } from './exercises.js'
import { eqAvailable } from './equipment.js'
import { circuitOf, stationsOf, startRun, tickRun, PREP_SEC } from './circuit.js'
import { supersetUnits } from './history.js'
import { DAILY_FIVE_FAMILIES, DAILY_FIVE_GROUP, DAILY_FIVE_CLOCK, dailyFivePlan, dailyFiveEntry, dailyFiveAlternatives, dailyFiveSeconds } from './daily-five.js'

describe('Daily 5', () => {
  it('uses five distinct floor or wall exercises and only equipment-free catalogue alternatives', () => {
    const ids = DAILY_FIVE_FAMILIES.flat()
    expect(new Set(ids).size).toBe(20)
    for (const id of ids) {
      expect(EXIDX[id], id).toBeTruthy()
      expect(EXIDX[id].eq, id).toBe('body weight')
      expect(eqAvailable([], EXIDX[id]), id).toBe(true)
      expect(dailyFiveAlternatives(id)).toHaveLength(3)
    }
  })
  it('preserves one native circuit with five fixed stations, no inherited weights or warmups', () => {
    const plan = dailyFivePlan()
    const entries = plan.map(dailyFiveEntry)
    const unit = supersetUnits(entries)
    expect(unit).toEqual([[0, 1, 2, 3, 4]])
    expect(circuitOf(entries, unit[0], { onTarget: true })).toEqual(DAILY_FIVE_CLOCK)
    expect(entries.every(e => e.sg === DAILY_FIVE_GROUP && e.noProg)).toBe(true)
    for (const e of entries) expect(e.sets).toEqual([{ sec: 40, w: 0, done: false }])
    expect(stationsOf(entries, unit[0])).toHaveLength(5)
    expect(dailyFiveSeconds(plan)).toBe(290)
    expect(PREP_SEC).toBe(10)
  })
  it('keeps the duration and each station family when all exercises are substituted', () => {
    for (let alt = 0; alt < 4; alt++) {
      const ids = DAILY_FIVE_FAMILIES.map(f => f[alt])
      const plan = dailyFivePlan(ids)
      expect(plan.map(e => e.id)).toEqual(ids)
      expect(dailyFiveSeconds(plan)).toBe(290)
      for (const cfg of plan) {
        expect(cfg.subs).not.toContain(cfg.id)
        expect(Object.keys(cfg.subCfg)).toEqual(cfg.subs)
        expect(Object.values(cfg.subCfg).every(c => c.mode === 'time' && c.sec === 40 && c.weight === 0)).toBe(true)
      }
    }
  })
  it('rejects unknown and cross-station choices rather than adding equipment or another station', () => {
    const defaults = dailyFivePlan()
    expect(dailyFivePlan(['unknown', defaults[0].id])).toEqual(defaults)
    expect(dailyFiveEntry({ id: 'unknown' })).toBeNull()
  })
  it('native timer finishes within five minutes and logs five 40-second stations', () => {
    const entries = dailyFivePlan().map(dailyFiveEntry)
    const unit = [0, 1, 2, 3, 4]
    const now = 1000000
    const run = startRun({ wid: 'test', sg: DAILY_FIVE_GROUP, unit, cfg: DAILY_FIVE_CLOCK, stations: stationsOf(entries, unit) }, now)
    const result = tickRun(run, now + 300000)
    expect(result.run.ended).toBe('done')
    expect(result.run.endedAt - now).toBe(290000)
    expect(result.events.filter(e => e.type === 'work')).toHaveLength(5)
  })
})
