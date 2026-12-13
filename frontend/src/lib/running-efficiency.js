// Read-only treadmill comparison from the native workout log. One entry may have
// several cardio rows (speed/incline segments); never count them as separate runs.
import { distanceKmOf } from './distance.js'
import { sanitizeHr } from './heart-rate.js'
import { hasCompletedWork, isWarmupRow, modeForEntry } from './workout-model.js'
import { exerciseOf } from './exercises.js'
import { kindOfEntry } from './cardio-goals.js'
import { workoutDay } from './history.js'

const positive = n => Number.isFinite(Number(n)) && Number(n) > 0
const grade = row => row.incline == null || row.incline === '' ? 0 : Number(row.incline)
const spread = list => Math.max(...list) - Math.min(...list)

// Use minutes as the weights, not the number of segments. A missing HR is never
// replaced by a session HR (which could include lifting), or by zero.
export function summarizeRunEntry(entry) {
  const rows = (Array.isArray(entry?.sets) ? entry.sets : [])
    .filter(row => hasCompletedWork(row) && !isWarmupRow(row))
  if (!rows.length) return null
  let minutes = 0, km = 0, hrMinutes = 0, hrSum = 0, maxHr = 0, gradeSum = 0
  const speeds = [], grades = []
  for (const row of rows) {
    const min = Number(row.min), dist = distanceKmOf(row), incline = grade(row)
    if (!positive(min) || !positive(dist) || !Number.isFinite(incline) || incline < 0 || incline > 40) return null
    minutes += min
    km += dist
    speeds.push(dist * 60 / min)
    grades.push(incline)
    gradeSum += incline * min
    const hr = sanitizeHr(row.hr)
    if (hr) {
      hrMinutes += min
      hrSum += hr.avg * min
      maxHr = Math.max(maxHr, hr.max)
    }
  }
  if (!Number.isFinite(minutes) || !Number.isFinite(km)) return null
  // Only fully covered runs are compared. Partial observations stay unreported
  // rather than implying the missing (potentially harder) parts were measured.
  const completeHr = hrMinutes === minutes
  return {
    minutes, km, speed: km * 60 / minutes, incline: gradeSum / minutes,
    segments: rows.length, steady: spread(speeds) <= 0.4 && spread(grades) <= 0.5,
    hrCoverage: hrMinutes / minutes,
    avgHr: completeHr ? Math.round(hrSum / minutes) : null,
    maxHr: completeHr ? maxHr : null,
  }
}

const exOf = (S, id) => (Array.isArray(S?.customEx) ? S.customEx.find(e => e?.id === id) : null) || exerciseOf(id)
const treadmill = (S, e) => {
  const ex = exOf(S, e.id)
  return modeForEntry(e) === 'cardio' && kindOfEntry(e, S) === 'run' &&
    /treadmill/i.test(String(ex?.n || ex?.name || ''))
}
const strength = e => !!e && modeForEntry(e) === 'reps' && Array.isArray(e.sets) && e.sets.some(row => !isWarmupRow(row) && hasCompletedWork(row))

// Compare steady runs only, same catalogue/custom ID and logged strength context.
// Conditions such as temperature, sleep, caffeine and actual session order are
// not known; this is a descriptive comparison, not a fitness/VO2max estimate.
export function comparableRuns(a, b) {
  if (!a || !b || a.workoutKey === b.workoutKey || a.id !== b.id ||
      a.strengthBefore !== b.strengthBefore || a.hasStrength !== b.hasStrength ||
      !a.steady || !b.steady || a.avgHr == null || b.avgHr == null) return false
  return Math.abs(a.speed - b.speed) <= 0.3 + 1e-9 &&
    Math.abs(a.incline - b.incline) <= 0.5 + 1e-9 &&
    Math.min(a.minutes, b.minutes) / Math.max(a.minutes, b.minutes) >= 0.8
}

export function runningEfficiency(S) {
  const runs = []
  for (const [wi, w] of (Array.isArray(S?.workouts) ? S.workouts : []).entries()) {
    const day = workoutDay(w)
    if (!day || !Array.isArray(w.entries)) continue
    const hasStrength = w.entries.some(strength)
    for (const [ei, e] of w.entries.entries()) {
      if (!e || !treadmill(S, e)) continue
      const summary = summarizeRunEntry(e)
      if (!summary) continue
      runs.push({ ...summary, id: e.id, day, at: Number(w.start) || 0,
        workoutKey: w.id ?? wi, ei, hasStrength, strengthBefore: w.entries.slice(0, ei).some(strength) })
    }
  }
  runs.sort((a, b) => b.day.localeCompare(a.day) || b.at - a.at || b.ei - a.ei)
  const latest = runs[0] || null
  const previous = latest ? runs.slice(1).find(r => comparableRuns(latest, r)) || null : null
  return { latest, previous, deltaHr: previous ? latest.avgHr - previous.avgHr : null }
}
