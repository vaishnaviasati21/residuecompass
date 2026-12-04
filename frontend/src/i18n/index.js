import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './locales/en.json'
import hi from './locales/hi.json'
import pa from './locales/pa.json'

const STORAGE_KEY = 'sunehri_lang'
const SUPPORTED = ['en', 'hi', 'pa']

const saved = typeof window !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null
const initialLng = SUPPORTED.includes(saved) ? saved : 'en'

if (typeof document !== 'undefined') {
  document.documentElement.lang = initialLng
}

i18n.on('languageChanged', (lng) => {
  const norm = SUPPORTED.includes(lng) ? lng : 'en'
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, norm)
  }
  if (typeof document !== 'undefined') {
    document.documentElement.lang = norm
  }
})

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    hi: { translation: hi },
    pa: { translation: pa },
  },
  lng: initialLng,
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
})

export const setLanguage = (lng) => {
  const norm = SUPPORTED.includes(lng) ? lng : 'en'
  return i18n.changeLanguage(norm)
}

export default i18n
