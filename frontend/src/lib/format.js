export const inr = (value) =>
  new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Number(value || 0))

export const rupees = (value) => `Rs ${inr(value)}`

export const tonnes = (value) => `${inr(value)} t`

export const formatDate = (value) => {
  if (!value) return '—'
  const date = new Date(`${value}T12:00:00`)
  return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short' }).format(date)
}
