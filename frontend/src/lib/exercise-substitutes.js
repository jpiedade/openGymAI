// Reviewed catalogue IDs only: names alone also match stretches, holds and different movements.
// shortcut: unclassified movements use a labelled muscle/type fallback; extend families after review.
export const SUBSTITUTE_FAMILIES = {
  'flat press': ['0025', '0289', '1254', '0151', '0576', '0577', '0748', '0662'],
  'incline press': ['0047', '0314', '4544', '0169', '0757'],
  'decline press': ['0033', '0301', '0753'],
  'overhead press': ['0997', '0219', '0405', '0587', '1454', '0603', '0765', '0766'],
  row: ['3899', '0027', '3859', '3896', '0861', '0293', '1350', '1359'],
  'vertical pull': ['0198', '1326', '0652'],
  deadlift: ['4618', '0032', '0157', '0300', '3322', '0578', '0752'],
  'romanian deadlift': ['0085', '6552', '1459', '4861'],
  squat: ['1004', '0042', '3593', '3349', '2966', '0413', '0533', '10673', '1595', '0770', '1197'],
  lunge: ['0054', '3351', '0336'],
  curl: ['4063', '0031', '0868', '0294', '5857', '4336'],
  'hammer curl': ['0897', '0166', '0313'],
  pushdown: ['1502', '0201'],
  'lying triceps extension': ['0061', '0187', '0351'],
  'leg curl': ['0911', '6161', '0586', '0599'],
  'calf raise': ['0894', '1372', '1375', '0417', '5854', '0605'],
  'lateral raise': ['0907', '0178', '0334', '3740', '0584'],
}

const familyOf = new Map(Object.entries(SUBSTITUTE_FAMILIES).flatMap(([family, ids]) => ids.map(id => [id, family])))

// The caller applies equipment/search filters and favourite order before asking for suggestions.
export function suggestedSubstitutes(list, exercise, limit = 3) {
  const family = !exercise?.custom && familyOf.get(exercise?.id)
  if (!family || !exercise.tg) return []
  return list.filter(candidate => !candidate.custom && candidate.id !== exercise.id &&
    candidate.tg === exercise.tg && familyOf.get(candidate.id) === family).slice(0, limit)
}

// Prefer the same type and primary muscle, then related muscles, then a labelled type change.
export function relatedSubstitutes(list, exercise, limit = 3) {
  if (!exercise?.tg || !exercise.cat) return []
  const candidates = list.filter(candidate => candidate.id !== exercise.id)
  const sameType = candidates.filter(candidate => candidate.cat === exercise.cat)
  const sameMuscle = sameType.filter(candidate => candidate.tg === exercise.tg)
  if (sameMuscle.length) return sameMuscle.slice(0, limit)
  const muscles = new Set([exercise.tg, exercise.mg, ...(exercise.sm || [])].filter(Boolean))
  const related = sameType.filter(candidate => [candidate.tg, candidate.mg, ...(candidate.sm || [])].some(muscle => muscle && muscles.has(muscle)))
  return (related.length ? related : candidates.filter(candidate => candidate.tg === exercise.tg)).slice(0, limit)
}

// Keep reviewed matches and fallback suggestions separate so the UI never labels a
// different movement as an equivalent. The caller supplies the equipment-filtered,
// favourite-ranked catalogue. Planned backups are accepted only from that eligible pool.
export function rankedAlternatives(list, exercise, backups = [], limit = 5) {
  const max = Number.isInteger(limit) ? Math.min(5, Math.max(0, limit)) : 5
  const byId = new Map()
  for (const candidate of list || []) {
    if (candidate?.id && candidate.id !== exercise?.id && !byId.has(candidate.id)) byId.set(candidate.id, candidate)
  }
  const planned = []
  for (const id of Array.isArray(backups) ? backups : []) {
    if (planned.length >= max) break
    if (!byId.has(id)) continue
    planned.push(byId.get(id))
    byId.delete(id)
  }
  const reviewed = suggestedSubstitutes([...byId.values()], exercise, max - planned.length)
  for (const e of reviewed) byId.delete(e.id)
  const related = relatedSubstitutes([...byId.values()], exercise, max - planned.length - reviewed.length)
  return { planned, reviewed, related }
}
