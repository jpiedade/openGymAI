// Daily 5 is a fixed-duration, equipment-free circuit using native catalogue IDs.
// A station is an interval of movement, not an instruction to work to failure.
import { PREP_SEC, plannedLength, stationsOf } from './circuit.js'

export const DAILY_FIVE_GROUP = 'opengymai-daily-five'
export const DAILY_FIVE_NAME = 'Daily 5'
export const DAILY_FIVE_CLOCK = { mode: 'intervals', work: 40, rest: 20, rounds: 1 }

// Each family was checked against the catalogue: floor/bodyweight or wall only.
// Squat, horizontal push, hip extension, upper back, core.
export const DAILY_FIVE_FAMILIES = [
  ['3948', '1197', '4714', '0783'],
  ['0662', '1182', '0659', '3145'],
  ['2471', '3561', '3013', '6435'],
  ['5042', '5041', '5822', '5040'],
  ['0463', '0276', '5159', '1243'],
]
export const dailyFiveAlternatives = id => (DAILY_FIVE_FAMILIES.find(f => f.includes(id)) || []).filter(x => x !== id)

const timed = () => ({ mode: 'time', sets: 1, sec: DAILY_FIVE_CLOCK.work, weight: 0, bodyweight: true, warmup: 'none' })

export function dailyFiveConfig(id) {
  const subs = dailyFiveAlternatives(id)
  if (!subs.length) return null
  return { id, ...timed(), sg: DAILY_FIVE_GROUP, sgName: DAILY_FIVE_NAME,
    sgCircuit: { ...DAILY_FIVE_CLOCK }, subs,
    subCfg: Object.fromEntries(subs.map(alt => [alt, timed()])) }
}

export function dailyFivePlan(selected = []) {
  return DAILY_FIVE_FAMILIES.map((family, i) => dailyFiveConfig(family.includes(selected[i]) ? selected[i] : family[0]))
}

// Use the native entry shape, but do not inherit historic timed loads, duration or warm-ups.
export function dailyFiveEntry(cfg) {
  const target = dailyFiveConfig(cfg?.id)
  if (!target) return null
  return { id: target.id, sg: DAILY_FIVE_GROUP, target, plan: null, noProg: true,
    sets: [{ sec: DAILY_FIVE_CLOCK.work, w: 0, done: false }] }
}

export function dailyFiveSeconds(plan = dailyFivePlan()) {
  const entries = plan.map(dailyFiveEntry)
  if (entries.some(e => !e)) return null
  const stations = stationsOf(entries, entries.map((_, i) => i))
  return PREP_SEC + plannedLength(DAILY_FIVE_CLOCK, stations)
}
