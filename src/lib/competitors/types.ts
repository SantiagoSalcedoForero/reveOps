export interface Competitor {
  id: string
  name: string
  website: string | null
  specialties: string[]
  notes: string | null
  created_at: string
  deal_count?: number
}

export const SPECIALTIES = [
  'SST',
  'Sistemas de gestión',
  'Recursos humanos',
  'Nómina',
  'ERP',
  'Software contable',
  'Capacitación',
  'Auditoría',
  'Consultoría',
  'Otro',
] as const
