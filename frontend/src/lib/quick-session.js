// A conservative time budget around the native strength builder. The result is a
// preview estimate, not a wall-clock guarantee: pauses, queues and user edits can
// change it. No parallel workout history or progression engine.
import { buildSession, swapPick, QUICK_DURATIONS, FULL_BODY_TERMS } from './session-builder.js'
import { buildSessionEntry } from './session-start.js'
import { defaultConfig, modeOf } from './history.js'
import { restSecFor, transitionRestFor, warmupRestSecFor, ownSetRest } from './supersetFlow.js'
import { quickCardioInput } from './quick-entry.js'

export const QUICK_CARDIO_ID = '2197' // run on treadmill; explicit user selection
export const QUICK_CARDIO_MINUTES = [0, 5, 10, 15, 20]
export const QUICK_OVERHEAD_SEC = 120 // initial preparation and final cooldown
const SETUP_SEC = 90
const COVERAGE = [
  ['quadriceps', 'gluteal'], ['chest', 'front-delts'], ['lats', 'upper-back'],
  ['hamstring', 'gluteal'], ['abs', 'obliques'],
]
const num = (v, fallback = 0) => Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : fallback

export function quickStartConfigs(picks) {
  return picks.map(p => p.cardio ? quickCardioInput(p.cfg) : p.cfg)
}

export function estimateQuickSeconds(S, picks) {
  if (!picks.length) return 0
  const entries = quickStartConfigs(picks).map(cfg => ({ id: cfg.id, ...buildSessionEntry(S, cfg.id, cfg, null) }))
  const fallback = typeof S?.restSec === 'number' && S.restSec >= 0 ? S.restSec : 90
  let seconds = QUICK_OVERHEAD_SEC + SETUP_SEC
  entries.forEach((entry, i) => {
    const mode = modeOf({ id: entry.id, ...entry.target })
    const rest = restSecFor(entries, [i], fallback)
    entry.sets.forEach((row, j) => {
      if (mode === 'cardio') seconds += num(row.min, 20) * 60
      else if (mode === 'time') seconds += num(row.sec, 45)
      else if (mode === 'distance') seconds += Math.max(35, num(row.m, 20) * 2)
      else seconds += Math.max(35, num(row.r, 10) * 4)
      if (j < entry.sets.length - 1) seconds += ownSetRest(row) ?? warmupRestSecFor(entry, j, rest, S?.warmupRestSec)
    })
    if (i < entries.length - 1) seconds += Math.max(SETUP_SEC, transitionRestFor(entries, [i], S?.nextRestSec) ?? rest)
  })
  return Math.ceil(seconds)
}

const orderedForCoverage = picks => {
  const out = []
  for (const group of COVERAGE) {
    if (out.some(p => p.muscles.some(m => group.includes(m)))) continue
    const next = picks.find(p => !out.includes(p) && p.muscles.some(m => group.includes(m)))
    if (next) out.push(next)
  }
  return [...out, ...picks.filter(p => !out.includes(p))]
}

function fitQuickPicks(S, source, candidates, minutes, cardioMinutes) {
  const budgetSeconds = minutes * 60
  const cardio = cardioMinutes > 0 ? [{
    id: QUICK_CARDIO_ID, cardio: true, compound: false, muscles: [], why: [],
    cfg: { ...defaultConfig(QUICK_CARDIO_ID, 'cardio', S), id: QUICK_CARDIO_ID, mode: 'cardio', sets: 1, min: cardioMinutes },
  }] : []
  const picks = []
  // Keep the five primary movement slots ahead of more volume, then grow the
  // chosen slots one set at a time. Never reduce rest to squeeze in another set.
  const fits = strength => estimateQuickSeconds(S, [...strength, ...cardio]) <= budgetSeconds
  if (!source.allTired) {
    for (const p of orderedForCoverage(candidates)) {
      if (picks.length >= 5) break
      const next = { ...p, cfg: { ...p.cfg, sets: 1 } }
      if (fits([...picks, next])) picks.push(next)
    }
    for (let round = 2; round <= 3; round++) {
      for (let i = 0; i < picks.length; i++) {
        const old = picks[i]
        if (old.cfg.sets !== round - 1) continue
        const next = picks.map((p, j) => i === j ? { ...p, cfg: { ...p.cfg, sets: round } } : p)
        if (fits(next)) picks[i] = next[i]
      }
    }
  }
  // An impossible full-body plan does not silently turn into cardio only.
  const final = picks.length ? [...picks, ...cardio] : []
  const estimatedSeconds = estimateQuickSeconds(S, final)
  return { ...source, picks: final, minutes: Math.ceil(estimatedSeconds / 60),
    estimatedSeconds, budgetSeconds, cardioMinutes }
}

export function buildQuickSession(S, { minutes = 40, cardioMinutes = 0, terms = FULL_BODY_TERMS, ...opts } = {}) {
  const budget = QUICK_DURATIONS.includes(minutes) ? minutes : 40
  const cardio = QUICK_CARDIO_MINUTES.includes(cardioMinutes) && cardioMinutes <= budget - 10 ? cardioMinutes : 0
  // Ask the native builder for a wider pool so a short session doesn't spend
  // the entire budget on the first muscle in catalogue order.
  const source = buildSession(S, { ...opts, terms, minutes: 60 })
  return fitQuickPicks(S, source, source.picks, budget, cardio)
}

export function swapQuickPick(S, session, index, opts = {}) {
  const strength = session.picks.filter(p => !p.cardio)
  if (!strength[index]) return session
  const next = swapPick(S, { ...session, picks: strength }, index, opts)
  if (next === session || next.picks[index]?.id === strength[index].id) return session
  const fitted = fitQuickPicks(S, session, next.picks, session.budgetSeconds / 60, session.cardioMinutes)
  // Swapping must not remove another exercise to pay for a more expensive one.
  return fitted.picks.length === session.picks.length &&
    next.picks.every(p => fitted.picks.some(x => x.id === p.id)) ? fitted : session
}
