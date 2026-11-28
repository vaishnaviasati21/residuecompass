export const inr = (value) =>
  new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Number(value || 0))

export const rupees = (value) => `₹${inr(value)}`

export const tonnes = (value) => `${inr(value)} T`

export const compactTonnes = (value) => {
  const n = Number(value || 0)
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K Tonnes`
  return `${inr(n)} Tonnes`
}

export const formatDate = (value) => {
  if (!value) return '—'
  const date = new Date(`${String(value).slice(0, 10)}T12:00:00`)
  return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short' }).format(date)
}

export const formatFullDate = (value) => {
  if (!value) return '—'
  const date = new Date(`${String(value).slice(0, 10)}T12:00:00`)
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}
