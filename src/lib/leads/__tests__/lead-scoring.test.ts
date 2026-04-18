import { describe, it, expect } from 'vitest'
import { calculateLeadScore, type LeadScoringInput } from '../lead-scoring'

function score(input: LeadScoringInput) {
  return calculateLeadScore(input)
}

describe('calculateLeadScore', () => {
  describe('hard stops', () => {
    it('hard stop NO_CALIFICA: 1-9 trabajadores sin contratistas', () => {
      const r = score({ numeroTrabajadores: '1-9', nivelRiesgoArl: 'V', tieneContratistas: false, numeroContratistas: null })
      expect(r.classification).toBe('NO_CALIFICA')
      expect(r.hardStop).toBe('no_califica')
    })

    it('hard stop NO_CALIFICA: 1-9 trabajadores con pocos contratistas (0-3)', () => {
      const r = score({ numeroTrabajadores: '1-9', nivelRiesgoArl: 'V', tieneContratistas: true, numeroContratistas: '0-3' })
      expect(r.classification).toBe('NO_CALIFICA')
      expect(r.hardStop).toBe('no_califica')
    })

    it('NO hard stop: 1-9 trabajadores pero con 4+ contratistas (es interesante)', () => {
      const r = score({ numeroTrabajadores: '1-9', nivelRiesgoArl: 'V', tieneContratistas: true, numeroContratistas: '4-7' })
      expect(r.hardStop).toBeNull()
      expect(r.classification).not.toBe('NO_CALIFICA')
    })

    it('NO hard stop: 1-9 trabajadores con 12+ contratistas', () => {
      const r = score({ numeroTrabajadores: '1-9', nivelRiesgoArl: 'IV', tieneContratistas: true, numeroContratistas: '12+' })
      expect(r.hardStop).toBeNull()
    })

    it('NO hard stop: 10-50 trabajadores (ya no es hard stop)', () => {
      const r = score({ numeroTrabajadores: '10-50', nivelRiesgoArl: 'III', tieneContratistas: false, numeroContratistas: null })
      expect(r.hardStop).toBeNull()
    })

    it('NO hard stop: riesgo I ya no es hard stop', () => {
      const r = score({ numeroTrabajadores: '51-100', nivelRiesgoArl: 'I', tieneContratistas: false, numeroContratistas: null })
      expect(r.hardStop).toBeNull()
    })

    it('NO hard stop: riesgo II ya no es hard stop', () => {
      const r = score({ numeroTrabajadores: '101-250', nivelRiesgoArl: 'II', tieneContratistas: false, numeroContratistas: null })
      expect(r.hardStop).toBeNull()
    })

    it('hard stop VIP: 250+ trabajadores', () => {
      const r = score({ numeroTrabajadores: '250+', nivelRiesgoArl: 'III', tieneContratistas: false, numeroContratistas: null })
      expect(r.classification).toBe('VIP')
      expect(r.hardStop).toBe('vip')
    })
  })

  describe('score boundaries', () => {
    it('minimum score: 0', () => {
      const r = score({ numeroTrabajadores: '1-9', nivelRiesgoArl: 'I', tieneContratistas: false, numeroContratistas: null })
      expect(r.score).toBe(0)
    })

    it('maximum score: 15', () => {
      const r = score({ numeroTrabajadores: '250+', nivelRiesgoArl: 'V', tieneContratistas: true, numeroContratistas: '12+' })
      expect(r.score).toBe(15)
    })
  })

  describe('real Verifty cases', () => {
    it('Caso 1 - AES Colombia: 400 empleados, riesgo V, 15 contratistas → VIP', () => {
      const r = score({ numeroTrabajadores: '250+', nivelRiesgoArl: 'V', tieneContratistas: true, numeroContratistas: '12+' })
      expect(r.score).toBe(15)
      expect(r.classification).toBe('VIP')
      expect(r.hardStop).toBe('vip')
    })

    it('Caso 2 - Empresa pequeña sin contratistas: 5 empleados, riesgo IV → NO_CALIFICA', () => {
      const r = score({ numeroTrabajadores: '1-9', nivelRiesgoArl: 'IV', tieneContratistas: false, numeroContratistas: null })
      expect(r.classification).toBe('NO_CALIFICA')
      expect(r.hardStop).toBe('no_califica')
    })

    it('Caso 3 - Empresa pequeña CON contratistas: 8 empleados, riesgo V, 8 contratistas → Califica por contratistas', () => {
      const r = score({ numeroTrabajadores: '1-9', nivelRiesgoArl: 'V', tieneContratistas: true, numeroContratistas: '8-12' })
      expect(r.hardStop).toBeNull()
      expect(r.score).toBe(9) // 0+3+2+4
      expect(r.classification).toBe('CALIFICADO')
    })

    it('Caso 4 - Empresa mediana: 30 empleados, riesgo IV, 5 contratistas → TIBIO', () => {
      const r = score({ numeroTrabajadores: '10-50', nivelRiesgoArl: 'IV', tieneContratistas: true, numeroContratistas: '4-7' })
      expect(r.hardStop).toBeNull()
      expect(r.score).toBe(7) // 1+2+2+2
      expect(r.classification).toBe('TIBIO')
    })

    it('Caso 5 - Manufactura: 150 empleados, riesgo IV, sin contratistas → TIBIO', () => {
      const r = score({ numeroTrabajadores: '101-250', nivelRiesgoArl: 'IV', tieneContratistas: false, numeroContratistas: null })
      expect(r.score).toBe(6)
      expect(r.classification).toBe('TIBIO')
      expect(r.hardStop).toBeNull()
    })

    it('Caso 6 - Construcción: 200 empleados, riesgo V, 12+ contratistas → VIP por score', () => {
      const r = score({ numeroTrabajadores: '101-250', nivelRiesgoArl: 'V', tieneContratistas: true, numeroContratistas: '12+' })
      expect(r.score).toBe(14)
      expect(r.classification).toBe('VIP')
      expect(r.hardStop).toBeNull()
    })
  })

  describe('classification thresholds', () => {
    it('score 4 → NO_CALIFICA', () => {
      // 51-100 (2) + IV (2) + no contratistas (0) = 4
      const r = score({ numeroTrabajadores: '51-100', nivelRiesgoArl: 'IV', tieneContratistas: false, numeroContratistas: null })
      expect(r.score).toBe(4)
      expect(r.classification).toBe('NO_CALIFICA')
    })

    it('score 5 → TIBIO', () => {
      // 51-100 (2) + V (3) + no contratistas (0) = 5
      const r = score({ numeroTrabajadores: '51-100', nivelRiesgoArl: 'V', tieneContratistas: false, numeroContratistas: null })
      expect(r.score).toBe(5)
      expect(r.classification).toBe('TIBIO')
    })

    it('score 8 → CALIFICADO', () => {
      // 101-250 (4) + IV (2) + contratistas sí (2) = 8
      const r = score({ numeroTrabajadores: '101-250', nivelRiesgoArl: 'IV', tieneContratistas: true, numeroContratistas: null })
      expect(r.score).toBe(8)
      expect(r.classification).toBe('CALIFICADO')
    })

    it('score 12+ → VIP', () => {
      const r = score({ numeroTrabajadores: '101-250', nivelRiesgoArl: 'V', tieneContratistas: true, numeroContratistas: '8-12' })
      expect(r.score).toBe(13)
      expect(r.classification).toBe('VIP')
    })
  })

  describe('breakdown', () => {
    it('returns correct breakdown values', () => {
      const r = score({ numeroTrabajadores: '101-250', nivelRiesgoArl: 'V', tieneContratistas: true, numeroContratistas: '4-7' })
      expect(r.breakdown).toEqual({
        puntosTrabajadores: 4,
        puntosRiesgo: 3,
        puntosContratistas: 2,
        puntosNumeroContratistas: 2,
      })
      expect(r.score).toBe(11)
    })

    it('numero_contratistas is 0 when tieneContratistas is false', () => {
      const r = score({ numeroTrabajadores: '51-100', nivelRiesgoArl: 'III', tieneContratistas: false, numeroContratistas: null })
      expect(r.breakdown.puntosContratistas).toBe(0)
      expect(r.breakdown.puntosNumeroContratistas).toBe(0)
    })

    it('numero_contratistas is 0 when tieneContratistas is true but no count provided', () => {
      const r = score({ numeroTrabajadores: '51-100', nivelRiesgoArl: 'III', tieneContratistas: true, numeroContratistas: null })
      expect(r.breakdown.puntosContratistas).toBe(2)
      expect(r.breakdown.puntosNumeroContratistas).toBe(0)
    })
  })
})
