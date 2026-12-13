import { describe, expect, it } from 'vitest'
import { EXDB, EXIDX } from './exercises.js'
import { eqAvailable } from './equipment.js'
import { SUBSTITUTE_FAMILIES, suggestedSubstitutes, relatedSubstitutes, rankedAlternatives } from './exercise-substitutes.js'

describe('reviewed substitutes', () => {
  it('covers every catalogue exercise, without relying on a manually mapped movement family', () => {
    const missing = EXDB.filter(exercise => !relatedSubstitutes(EXDB, exercise).length)
    expect(missing.map(e => ({ id: e.id, name: e.n }))).toEqual([])
    expect(relatedSubstitutes(EXDB, EXIDX['8877']).every(e => e.tg === 'forearms')).toBe(true)
    expect(relatedSubstitutes(EXDB, EXIDX['5897']).every(e => e.cat === 'yoga')).toBe(true)
  }, 20000)
  it('offers lat stretches for dead hang without suggesting loaded pulls or unavailable hanging equipment', () => {
    const ex = EXIDX['5055']
    expect(suggestedSubstitutes(EXDB, ex)).toEqual([])
    const available = EXDB.filter(e => eqAvailable([], e))
    const related = relatedSubstitutes(available, ex)
    expect(related).toHaveLength(3)
    expect(related.every(e => e.tg === 'lats' && e.cat === 'stretching' && e.id !== ex.id)).toBe(true)
    expect(available.some(e => e.id === '10438')).toBe(false)
    expect(eqAvailable(['pull-up bar'], EXIDX['10438'])).toBe(true)
    expect(relatedSubstitutes(EXDB, { tg: 'lats' })).toEqual([])
    expect(relatedSubstitutes(EXDB, null)).toEqual([])
  })
  it('has unique, existing catalogue IDs and excludes self, other muscles and fly movements', () => {
    const ids = Object.values(SUBSTITUTE_FAMILIES).flat()
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids.filter(id => !EXIDX[id])).toEqual([])
    const candidates = ['0025', '0308', '0405', '0289', '0662'].map(id => EXIDX[id])
    expect(suggestedSubstitutes(candidates, EXIDX['0025']).map(e => e.id)).toEqual(['0289', '0662'])
  })
  it('respects equipment and accessories, preserves favourite order and caps suggestions', () => {
    const available = EXDB.filter(e => eqAvailable(['dumbbell'], e))
    const suggestions = suggestedSubstitutes(available, EXIDX['0025'])
    expect(suggestions.map(e => e.id)).toEqual(['0662'])
    const ordered = ['0662', '0289', '0748', '0576'].map(id => EXIDX[id])
    expect(suggestedSubstitutes(ordered, EXIDX['0025']).map(e => e.id)).toEqual(['0662', '0289', '0748'])
  })
  it('does not guess for unknown, custom or missing exercise metadata', () => {
    expect(suggestedSubstitutes(EXDB, { id: 'custom', n: 'bench press', tg: 'pectorals' })).toEqual([])
    expect(suggestedSubstitutes(EXDB, { ...EXIDX['0025'], custom: true })).toEqual([])
    expect(suggestedSubstitutes(EXDB, null)).toEqual([])
    expect(suggestedSubstitutes(EXDB, { id: '0025' })).toEqual([])
  })
})

describe('ranked alternatives', () => {
  const exercise = { id: '0025', tg: 'pectorals', cat: 'strength' }
  const candidate = (id, cat = 'strength') => ({ id, tg: 'pectorals', cat })
  it('prioritizes eligible backups, reviewed movement matches, then related; no duplicates', () => {
    const list = ['0289', '0662', '0748', 'other1', 'other2', 'other3'].map(id => candidate(id))
    const result = rankedAlternatives([exercise, ...list, list[0]], exercise, ['missing', '0025', 'other2', 'other2', '0289'])
    expect(result.planned.map(x => x.id)).toEqual(['other2', '0289'])
    expect(result.reviewed.map(x => x.id)).toEqual(['0662', '0748'])
    expect(result.related.map(x => x.id)).toEqual(['other1'])
  })
  it('does not exceed five or invent unavailable options', () => {
    const list = ['a', 'b', 'c', 'd', 'e', 'f'].map(id => candidate(id))
    expect(rankedAlternatives(list, exercise, [], 99).related).toHaveLength(5)
    expect(rankedAlternatives(list, exercise, ['a'], 0)).toEqual({ planned: [], reviewed: [], related: [] })
    expect(rankedAlternatives([], exercise, ['a'])).toEqual({ planned: [], reviewed: [], related: [] })
  })
})
