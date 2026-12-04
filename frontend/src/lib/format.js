import i18n from '../i18n/index.js'

const DATE_LOCALES = {
  en: 'en-IN',
  hi: 'hi-IN',
  pa: 'pa-IN',
}

export function formatINR(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—'
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(value))
}

export function formatNumber(value, digits = 0) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—'
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(Number(value))
}

export function formatTonnes(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—'
  return `${formatNumber(value, 1)} t`
}

export function formatDate(value, lang = i18n.language) {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return String(value)
  const locale = DATE_LOCALES[lang] || 'en-IN'
  return d.toLocaleDateString(locale, { day: '2-digit', month: 'short', year: 'numeric' })
}
