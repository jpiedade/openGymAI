import { describe, expect, it } from 'vitest'
import { summarizeRunEntry, comparableRuns, runningEfficiency } from './running-efficiency.js'

const row = (min, speed, avg, incline = 0) => ({
  min, speed, incline, done: true, ...(avg == null ? {} : { hr: { avg, max: avg + 12 } })
})
const run = sets => ({ id: '2197', target: { mode: 'cardio' }, sets })
const strength = { id: '0025', target: { mode: 'reps' }, sets: [{ w: 40, r: 10, done: true }] }
const w = (id, d, sets, withStrength = false) => ({ id, d, entries: [...(withStrength ? [strength] : []), run(sets)] })

describe('running efficiency', () => {
  it('aggregates segments by duration rather than their count', () => {
    const r = summarizeRunEntry(run([row(10, 8, 140), row(20, 10, 160)]))
    expect(r.minutes).toBe(30)
    expect(r.km).toBeCloseTo(4.6666667)
    expect(r.speed).toBeCloseTo(9.3333333)
    expect(r.avgHr).toBe(153)
    expect(r.maxHr).toBe(172)
    expect(r.segments).toBe(2)
    expect(r.steady).toBe(false)
  })
  it('uses explicit logged distance; ignores incomplete and warmup rows', () => {
    const r = summarizeRunEntry(run([
      { ...row(20, 9, 150), km: 3.2 },
      { ...row(10, 10, 170), done: false },
      { ...row(5, 5, 100), warmup: true, phase: 'warmup' },
    ]))
    expect(r.minutes).toBe(20)
    expect(r.speed).toBeCloseTo(9.6)
    expect(r.avgHr).toBe(150)
    expect(r.segments).toBe(1)
  })
  it('never invents heart rate from partial or invalid data', () => {
    const r = summarizeRunEntry(run([row(10, 9, 150), row(10, 9, null)]))
    expect(r.hrCoverage).toBe(0.5)
    expect(r.avgHr).toBe(null)
    expect(r.maxHr).toBe(null)
    expect(summarizeRunEntry(run([row(10, 9, 500)])).avgHr).toBe(null)
    expect(summarizeRunEntry(run([row(0, 9, 150)]))).toBe(null)
  })
  it('finds the closest prior comparable run, not the faster or standalone session', () => {
    const S = { workouts: [
      w('first', '2026-01-01', [row(20, 9, 160)], true),
      w('fast', '2026-01-02', [row(20, 11, 170)], true),
      w('standalone', '2026-01-03', [row(20, 9, 140)]),
      w('latest', '2026-01-04', [row(20, 9.1, 154)], true)
    ] }
    const result = runningEfficiency(S)
    expect(result.latest.workoutKey).toBe('latest')
    expect(result.previous.workoutKey).toBe('first')
    expect(result.deltaHr).toBe(-6)
  })
  it('does not compare different incline, length, variable speed, or incomplete HR', () => {
    const a = { ...summarizeRunEntry(run([row(20, 9, 150)])), id: '2197', workoutKey: 'a', strengthBefore: true, hasStrength: true }
    const b = { ...a, workoutKey: 'b' }
    expect(comparableRuns(a, b)).toBe(true)
    expect(comparableRuns(a, { ...b, incline: 1 })).toBe(false)
    expect(comparableRuns(a, { ...b, minutes: 10 })).toBe(false)
    expect(comparableRuns(a, { ...b, steady: false })).toBe(false)
    expect(comparableRuns(a, { ...b, avgHr: null })).toBe(false)
    expect(comparableRuns(a, a)).toBe(false)
  })
  it('never silently compares an older run when the latest lacks HR', () => {
    const result = runningEfficiency({ workouts: [
      w('a', '2026-01-01', [row(20, 9, 150)]),
      w('b', '2026-01-02', [row(20, 9, 155)]),
      w('c', '2026-01-03', [row(20, 9, null)])
    ] })
    expect(result.latest.workoutKey).toBe('c')
    expect(result.previous).toBe(null)
    expect(result.deltaHr).toBe(null)
  })
})
