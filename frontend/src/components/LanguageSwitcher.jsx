import { useTranslation } from 'react-i18next'

const LANG_OPTIONS = [
  { code: 'pa', label: 'ਪੰਜਾਬੀ' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'en', label: 'English' },
]

export function LanguageSwitcher({ variant = 'pill', className = '' }) {
  const { i18n } = useTranslation()
  const active = i18n.language || 'en'

  if (variant === 'light-links') {
    return (
      <div className={`flex items-center justify-center gap-6 ${className}`}>
        {LANG_OPTIONS.map((l) => {
          const isActive = active === l.code
          return (
            <button
              key={l.code}
              type="button"
              aria-pressed={isActive}
              onClick={() => i18n.changeLanguage(l.code)}
              className={`text-[13.5px] transition-colors ${
                isActive ? 'text-[#216E39] font-bold underline underline-offset-4' : 'text-[#243229] hover:text-[#216E39]'
              }`}
            >
              {l.label}
            </button>
          )
        })}
      </div>
    )
  }

  if (variant === 'grid') {
    return (
      <div className={`grid grid-cols-3 gap-2 ${className}`}>
        {LANG_OPTIONS.map((l) => {
          const isActive = active === l.code
          return (
            <button
              key={l.code}
              type="button"
              aria-pressed={isActive}
              onClick={() => i18n.changeLanguage(l.code)}
              className={`rounded-xl py-2.5 px-2 text-xs font-semibold border transition-colors ${
                isActive
                  ? 'bg-[#1E6B43] border-[var(--accent-green)] text-white'
                  : 'bg-[var(--bg-subcard)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-white'
              }`}
            >
              {l.label}
            </button>
          )
        })}
      </div>
    )
  }

  return (
    <div
      className={`inline-flex items-center h-9 rounded-full border border-[var(--border-pill)] bg-[#101C17]/85 px-1.5 gap-1 text-xs ${className}`}
    >
      {LANG_OPTIONS.map((l) => {
        const isActive = active === l.code
        return (
          <button
            key={l.code}
            type="button"
            aria-pressed={isActive}
            onClick={() => i18n.changeLanguage(l.code)}
            className={`px-2.5 py-1 rounded-full font-semibold transition-colors whitespace-nowrap ${
              isActive ? 'bg-[#163D27] text-[var(--accent-green-bright)]' : 'text-[var(--text-muted)] hover:text-white'
            }`}
          >
            {l.label}
          </button>
        )
      })}
    </div>
  )
}
