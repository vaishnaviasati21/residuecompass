import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CalendarClock, Eye, HandHelping, HelpCircle, X } from 'lucide-react'

export function PageGuideHelp({ pageKey }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)

  const prefix = `guide.pages.${pageKey}`
  const seeing = t(`${prefix}.seeing`)
  const action = t(`${prefix}.action`)
  const dates = t(`${prefix}.dates`)

  return (
    <>
      {/* Floating ? Button (bottom-right) */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={t('guide.buttonLabel')}
        aria-expanded={open}
        title={t('guide.buttonLabel')}
        style={{
          position: 'fixed',
          bottom: '20px',
          right: '20px',
          zIndex: 9999,
          width: '48px',
          height: '48px',
          borderRadius: '9999px',
          backgroundColor: '#12301F',
          border: '2px solid #D99A00',
          color: '#FFFFFF',
          boxShadow: '0 8px 24px rgba(18, 48, 31, 0.35)',
        }}
        className="sunehri-keep-white flex items-center justify-center hover:scale-105 transition-transform"
      >
        <HelpCircle className="h-6 w-6 text-white" strokeWidth={2.25} aria-hidden="true" />
      </button>

      {/* High-Contrast Contextual Help Popover Card */}
      {open && (
        <div
          style={{
            position: 'fixed',
            bottom: '78px',
            right: '20px',
            zIndex: 9999,
          }}
          className="w-[min(92vw,380px)] rounded-2xl border border-[#D4CBB3] shadow-2xl overflow-hidden"
          role="dialog"
          aria-label={t('guide.buttonLabel')}
        >
          <div
            className="px-4 py-3 flex items-center justify-between gap-2"
            style={{ backgroundColor: '#12301F', color: '#FFFFFF' }}
          >
            <div className="flex items-center gap-2">
              <HelpCircle className="h-4 w-4 text-[#F5C84C]" aria-hidden="true" />
              <span className="sunehri-keep-white text-xs font-bold tracking-wide text-white">
                {t('guide.buttonLabel')}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t('guide.close')}
              style={{ color: '#FFFFFF' }}
              className="sunehri-keep-white h-7 w-7 rounded-lg flex items-center justify-center text-white hover:bg-white/10"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div
            className="p-4 space-y-3 text-xs leading-relaxed"
            style={{ backgroundColor: '#F5F2E8', color: '#12301F' }}
          >
            <div className="flex items-start gap-2.5">
              <Eye className="h-4 w-4 shrink-0 mt-0.5 text-[#15803D]" aria-hidden="true" />
              <div>
                <div className="font-bold text-[#12301F]">{t('guide.secSeeing')}</div>
                <p className="text-[#284232]">{seeing}</p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <HandHelping className="h-4 w-4 shrink-0 mt-0.5 text-[#15803D]" aria-hidden="true" />
              <div>
                <div className="font-bold text-[#12301F]">{t('guide.secAction')}</div>
                <p className="text-[#284232]">{action}</p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 pt-2 border-t border-[#D4CBB3]">
              <CalendarClock className="h-4 w-4 shrink-0 mt-0.5 text-[#92400E]" aria-hidden="true" />
              <div>
                <div className="font-bold text-[#12301F]">{t('guide.secDates')}</div>
                <p className="text-[#284232]">{dates}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
