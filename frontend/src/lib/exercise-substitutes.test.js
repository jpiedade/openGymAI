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
  const source = EXIDX['0025']
  const match = id => ({ ...source, id })
  it('prioritizes eligible backups, then reviewed matches, and caps the total at five', () => {
    const pool = ['0289', '0662', '0748', '0576', '0577', '0151'].map(id => EXIDX[id])
    const ranked = rankedAlternatives([source, ...pool, pool[0]], source, ['0576', 'missing', '0576', source.id])
    expect(ranked.planned.map(e => e.id)).toEqual(['0576'])
    expect(ranked.reviewed.map(e => e.id)).toEqual(['0289', '0662', '0748', '0577'])
    expect(ranked.related).toEqual([])
  })
  it('fills remaining places with separately labelled related exercises without duplicates', () => {
    const related = match('custom-related')
    const result = rankedAlternatives([source, EXIDX['0289'], related, related], source, [])
    expect(result.planned).toEqual([])
    expect(result.reviewed.map(e => e.id)).toEqual(['0289'])
    expect(result.related.map(e => e.id)).toEqual(['custom-related'])
  })
  it('returns fewer alternatives rather than inventing unavailable equipment', () => {
    const pool = EXDB.filter(e => eqAvailable(['dumbbell'], e))
    const result = rankedAlternatives(pool, source, ['0289'])
    expect(result.planned).toEqual([])
    expect(result.reviewed.map(e => e.id)).toEqual(['0662'])
    expect([...result.reviewed, ...result.related].every(e => eqAvailable(['dumbbell'], e))).toBe(true)
  })
  it('handles empty pools and respects the explicit limit', () => {
    expect(rankedAlternatives([], source, ['0289'])).toEqual({ planned: [], reviewed: [], related: [] })
    expect(rankedAlternatives([EXIDX['0289']], source, [], 0)).toEqual({ planned: [], reviewed: [], related: [] })
  })
})
