import { useMemo } from 'react'
import {
  calculateLeadScore,
  NUMERO_TRABAJADORES,
  NIVEL_RIESGO_ARL,
  NUMERO_CONTRATISTAS,
  type NumeroTrabajadores,
  type NivelRiesgoARL,
  type NumeroContratistas,
  type LeadScoringResult,
} from '@/lib/leads/lead-scoring'

interface PartialScoringInput {
  numeroTrabajadores?: string
  nivelRiesgoArl?: string
  tieneContratistas?: boolean
  numeroContratistas?: string
}

function isNumeroTrabajadores(v: string): v is NumeroTrabajadores {
  return (NUMERO_TRABAJADORES as readonly string[]).includes(v)
}

function isNivelRiesgo(v: string): v is NivelRiesgoARL {
  return (NIVEL_RIESGO_ARL as readonly string[]).includes(v)
}

function isNumeroContratistas(v: string): v is NumeroContratistas {
  return (NUMERO_CONTRATISTAS as readonly string[]).includes(v)
}

export function useLeadScore(input: PartialScoringInput): {
  result: LeadScoringResult | null
  isComplete: boolean
} {
  return useMemo(() => {
    const { numeroTrabajadores, nivelRiesgoArl, tieneContratistas, numeroContratistas } = input

    const hasWorkers = !!numeroTrabajadores && isNumeroTrabajadores(numeroTrabajadores)
    const hasRisk = !!nivelRiesgoArl && isNivelRiesgo(nivelRiesgoArl)
    const needsContractorCount = tieneContratistas === true
    const hasContractorCount = !!numeroContratistas && isNumeroContratistas(numeroContratistas)

    const isComplete = hasWorkers && hasRisk && (!needsContractorCount || hasContractorCount)

    if (!hasWorkers || !hasRisk) {
      return { result: null, isComplete: false }
    }

    const result = calculateLeadScore({
      numeroTrabajadores: numeroTrabajadores as NumeroTrabajadores,
      nivelRiesgoArl: nivelRiesgoArl as NivelRiesgoARL,
      tieneContratistas: tieneContratistas ?? false,
      numeroContratistas: needsContractorCount && hasContractorCount
        ? (numeroContratistas as NumeroContratistas)
        : null,
    })

    return { result, isComplete }
  }, [input.numeroTrabajadores, input.nivelRiesgoArl, input.tieneContratistas, input.numeroContratistas])
}
