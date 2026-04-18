// All date formatting uses America/Bogota timezone.
// Timestamps in the DB are stored as UTC — we convert for display only.

export const BOGOTA_TZ = 'America/Bogota'

export function formatRelativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins  = Math.floor(diff / 60_000)
  const hours = Math.floor(diff / 3_600_000)
  const days  = Math.floor(diff / 86_400_000)
  const months = Math.floor(days / 30)

  if (diff < 60_000)   return 'ahora mismo'
  if (mins  < 60)      return `hace ${mins} ${mins  === 1 ? 'minuto' : 'minutos'}`
  if (hours < 24)      return `hace ${hours} ${hours === 1 ? 'hora'   : 'horas'}`
  if (days  < 30)      return `hace ${days}  ${days  === 1 ? 'día'    : 'días'}`
  return `hace ${months} ${months === 1 ? 'mes' : 'meses'}`
}

export function formatCOP(amount: number): string {
  return new Intl.NumberFormat('es-CO', {
    style:                 'currency',
    currency:              'COP',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

export function formatDate(dateStr: string): string {
  return new Intl.DateTimeFormat('es-CO', {
    day: 'numeric', month: 'short', year: 'numeric',
    timeZone: BOGOTA_TZ,
  }).format(new Date(dateStr))
}

export function formatDateTime(dateStr: string): string {
  return new Intl.DateTimeFormat('es-CO', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    timeZone: BOGOTA_TZ,
  }).format(new Date(dateStr))
}

export function formatDateTimeShort(dateStr: string): string {
  return new Intl.DateTimeFormat('es-CO', {
    day: 'numeric', month: 'short',
    hour: '2-digit', minute: '2-digit',
    timeZone: BOGOTA_TZ,
  }).format(new Date(dateStr))
}
