export type DealStage =
  | 'quotation' | 'client_analysis' | 'poc' | 'selected'
  | 'vendor_creation' | 'signing' | 'paid' | 'lost'

export const STAGE_LABELS: Record<DealStage, string> = {
  quotation:       'Cotización',
  client_analysis: 'Análisis cliente',
  poc:             'Prueba de concepto',
  selected:        'Elegido proveedor',
  vendor_creation: 'Creación proveedor',
  signing:         'Firma y facturación',
  paid:            'Pago recibido',
  lost:            'Perdido',
}

export const ACTIVE_STAGES: DealStage[] = [
  'quotation', 'client_analysis', 'poc', 'selected', 'vendor_creation', 'signing', 'paid', 'lost',
]

// Average days per stage (hardcoded baseline)
export const STAGE_AVG_DAYS: Record<string, number> = {
  quotation:       10,
  client_analysis: 12,
  poc:             18,
  selected:         5,
  vendor_creation: 20,
  signing:         15,
}

export interface DealCard {
  id: string
  name: string
  stage: DealStage
  stage_entered_at: string
  current_value_cop: number | null
  currency: string
  expected_close_date: string | null
  company: { id: string; name: string; logo_url: string | null } | null
  assignee: { id: string; full_name: string; avatar_url: string | null } | null
}

export function nextStage(current: DealStage): DealStage | null {
  const idx = ACTIVE_STAGES.indexOf(current)
  return idx >= 0 && idx < ACTIVE_STAGES.length - 1 ? ACTIVE_STAGES[idx + 1] : null
}

// ============================================================================
// Tipo de trato y suscripción
// ============================================================================
export type DealType = 'subscription' | 'implementation' | 'consulting' | 'other'

export const DEAL_TYPE_LABELS: Record<DealType, string> = {
  subscription:   'Suscripción SaaS',
  implementation: 'Implementación / Setup',
  consulting:     'Consultoría / Servicios',
  other:          'Otro',
}

export type SubscriptionPeriod = 'quarterly' | 'semiannual' | 'annual' | 'biannual' | 'triennial'

export const SUBSCRIPTION_PERIOD_LABELS: Record<SubscriptionPeriod, string> = {
  quarterly:  'Trimestral (3 meses)',
  semiannual: 'Semestral (6 meses)',
  annual:     'Anual (12 meses)',
  biannual:   'Bianual (24 meses)',
  triennial:  'Trianual (36 meses)',
}

export const SUBSCRIPTION_PERIOD_MONTHS: Record<SubscriptionPeriod, number> = {
  quarterly: 3, semiannual: 6, annual: 12, biannual: 24, triennial: 36,
}

// Items de cotización
export type QuotationItemType =
  | 'subscription_saas' | 'addon_monthly' | 'setup' | 'implementation' | 'customization' | 'other'

export const ITEM_TYPE_LABELS: Record<QuotationItemType, string> = {
  subscription_saas: 'Suscripción SaaS',
  addon_monthly:     'Addon mensual',
  setup:             'Setup',
  implementation:    'Implementación',
  customization:     'Customización',
  other:             'Otro',
}

export const ITEM_TYPE_IS_RECURRING: Record<QuotationItemType, boolean> = {
  subscription_saas: true,
  addon_monthly:     true,
  setup:             false,
  implementation:    false,
  customization:     false,
  other:             false,
}

export interface QuotationItemInput {
  name: string
  item_type: QuotationItemType
  amount: number            // en la moneda del item
  currency: 'COP' | 'USD'
  subscription_period?: SubscriptionPeriod | null
  notes?: string | null
}

/** Normaliza un monto recurrente a valor ANUAL (para ARR). */
export function itemAnnualized(amount: number, type: QuotationItemType, period?: SubscriptionPeriod | null): number {
  if (type === 'addon_monthly') return amount * 12
  if (type === 'subscription_saas' && period) {
    return amount * (12 / SUBSCRIPTION_PERIOD_MONTHS[period])
  }
  return 0
}

export function computeSubscriptionEndDate(startDate: string, period: SubscriptionPeriod): string {
  const d = new Date(startDate + 'T12:00:00')
  d.setMonth(d.getMonth() + SUBSCRIPTION_PERIOD_MONTHS[period])
  return d.toISOString().slice(0, 10)
}

export const STAGE_DOCUMENT_TYPES: Record<string, string[]> = {
  quotation:       ['quotation'],
  client_analysis: ['client_response'],
  poc:             ['poc_scope', 'poc_results'],
  selected:        ['selection_confirmation'],
  vendor_creation: ['vendor_form'],
  signing:         ['contract', 'invoice'],
  paid:            ['payment_proof'],
}
