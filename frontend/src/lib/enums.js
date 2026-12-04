import { useTranslation } from 'react-i18next'

export function useEnumLabel() {
  const { t } = useTranslation()

  return (group, rawValue) => {
    if (rawValue === null || rawValue === undefined || rawValue === '') return '—'
    const str = String(rawValue)
    const key = `${group}.${str}`
    const translated = t(key, { defaultValue: '' })
    return translated || str
  }
}
