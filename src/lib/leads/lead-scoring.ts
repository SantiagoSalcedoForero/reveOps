// Lead Scoring para Verifty CRM
// Modelo de calificación automática basado en firmografía B2B (SG-SST Colombia)
// Total máximo: 15 puntos

export const NUMERO_TRABAJADORES = ['1-9', '10-50', '51-100', '101-250', '250+'] as const
export type NumeroTrabajadores = (typeof NUMERO_TRABAJADORES)[number]

export const NIVEL_RIESGO_ARL = ['I', 'II', 'III', 'IV', 'V'] as const
export type NivelRiesgoARL = (typeof NIVEL_RIESGO_ARL)[number]

export const NUMERO_CONTRATISTAS = ['0-3', '4-7', '8-12', '12+'] as const
export type NumeroContratistas = (typeof NUMERO_CONTRATISTAS)[number]

export const LEAD_CLASSIFICATIONS = ['NO_CALIFICA', 'TIBIO', 'CALIFICADO', 'VIP'] as const
export type LeadClassification = (typeof LEAD_CLASSIFICATIONS)[number]

export interface LeadScoringInput {
  numeroTrabajadores: NumeroTrabajadores
  nivelRiesgoArl: NivelRiesgoARL
  tieneContratistas: boolean
  numeroContratistas: NumeroContratistas | null
}

export interface LeadScoringBreakdown {
  puntosTrabajadores: number
  puntosRiesgo: number
  puntosContratistas: number
  puntosNumeroContratistas: number
}

export interface LeadScoringResult {
  score: number
  classification: LeadClassification
  breakdown: LeadScoringBreakdown
  hardStop: 'no_califica' | 'vip' | null
}

// Tablas de puntos
const PUNTOS_TRABAJADORES: Record<NumeroTrabajadores, number> = {
  '1-9': 0,
  '10-50': 1,
  '51-100': 2,
  '101-250': 4,
  '250+': 5,
}

const PUNTOS_RIESGO: Record<NivelRiesgoARL, number> = {
  'I': 0,
  'II': 0,
  'III': 1,
  'IV': 2,
  'V': 3,
}

const PUNTOS_NUM_CONTRATISTAS: Record<NumeroContratistas, number> = {
  '0-3': 1,
  '4-7': 2,
  '8-12': 4,
  '12+': 5,
}

function classify(score: number): LeadClassification {
  if (score <= 4) return 'NO_CALIFICA'
  if (score <= 7) return 'TIBIO'
  if (score <= 11) return 'CALIFICADO'
  return 'VIP'
}

export function calculateLeadScore(input: LeadScoringInput): LeadScoringResult {
  const { numeroTrabajadores, nivelRiesgoArl, tieneContratistas, numeroContratistas } = input

  const breakdown: LeadScoringBreakdown = {
    puntosTrabajadores: PUNTOS_TRABAJADORES[numeroTrabajadores],
    puntosRiesgo: PUNTOS_RIESGO[nivelRiesgoArl],
    puntosContratistas: tieneContratistas ? 2 : 0,
    puntosNumeroContratistas: tieneContratistas && numeroContratistas
      ? PUNTOS_NUM_CONTRATISTAS[numeroContratistas]
      : 0,
  }

  const score =
    breakdown.puntosTrabajadores +
    breakdown.puntosRiesgo +
    breakdown.puntosContratistas +
    breakdown.puntosNumeroContratistas

  // Hard stop: empresa de menos de 10 empleados SIN contratistas significativos (4+)
  // Si tiene 4+ contratistas, sigue siendo interesante aunque tenga pocos empleados
  const tieneContratistasSignificativos = tieneContratistas && numeroContratistas &&
    numeroContratistas !== '0-3'

  const hardStopNoCalifica =
    numeroTrabajadores === '1-9' && !tieneContratistasSignificativos

  if (hardStopNoCalifica) {
    return { score, classification: 'NO_CALIFICA', breakdown, hardStop: 'no_califica' }
  }

  // Hard stop: 250+ empleados → VIP automático
  if (numeroTrabajadores === '250+') {
    return { score, classification: 'VIP', breakdown, hardStop: 'vip' }
  }

  return { score, classification: classify(score), breakdown, hardStop: null }
}

// Labels para UI
export const TRABAJADORES_LABELS: Record<NumeroTrabajadores, string> = {
  '1-9': '1 – 9',
  '10-50': '10 – 50',
  '51-100': '51 – 100',
  '101-250': '101 – 250',
  '250+': '250+',
}

export const RIESGO_LABELS: Record<NivelRiesgoARL, string> = {
  'I': 'Riesgo I',
  'II': 'Riesgo II',
  'III': 'Riesgo III',
  'IV': 'Riesgo IV',
  'V': 'Riesgo V',
}

export const CONTRATISTAS_LABELS: Record<NumeroContratistas, string> = {
  '0-3': '0 – 3',
  '4-7': '4 – 7',
  '8-12': '8 – 12',
  '12+': '12+',
}
