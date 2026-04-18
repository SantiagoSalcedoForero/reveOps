interface Props {
  amountCop: number
  amountUsd: number
  primaryCurrency?: 'COP' | 'USD'
}

function fmt(amount: number, currency: 'COP' | 'USD') {
  if (currency === 'USD') {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(amount)
  }
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(amount)
}

export function DualPrice({ amountCop, amountUsd, primaryCurrency = 'COP' }: Props) {
  const primary = primaryCurrency === 'COP' ? amountCop : amountUsd
  const secondary = primaryCurrency === 'COP' ? amountUsd : amountCop
  const primaryLabel = primaryCurrency
  const secondaryLabel = primaryCurrency === 'COP' ? 'USD' : 'COP'

  return (
    <div>
      <span className="font-bold text-gray-900">{fmt(primary, primaryLabel)}</span>
      {secondary > 0 && (
        <span className="text-[10px] text-gray-400 ml-1.5">
          ≈ {fmt(secondary, secondaryLabel)}
        </span>
      )}
    </div>
  )
}

export function DualPriceCompact({ amountCop, amountUsd, primaryCurrency = 'COP' }: Props) {
  const primary = primaryCurrency === 'COP' ? amountCop : amountUsd
  const secondary = primaryCurrency === 'COP' ? amountUsd : amountCop
  const primaryLabel = primaryCurrency
  const secondaryLabel = primaryCurrency === 'COP' ? 'USD' : 'COP'

  return (
    <span>
      <span className="font-semibold">{fmt(primary, primaryLabel)}</span>
      {secondary > 0 && (
        <span className="text-[9px] text-gray-400 ml-1">≈ {fmt(secondary, secondaryLabel)}</span>
      )}
    </span>
  )
}
