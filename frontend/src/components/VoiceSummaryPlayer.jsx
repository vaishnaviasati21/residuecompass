import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pause, Play, RotateCcw, Volume2 } from 'lucide-react'
import { withGreeting } from '../lib/voiceSummaries.js'

const LANG_BCP47 = {
  en: 'en-IN',
  hi: 'hi-IN',
  pa: 'pa-IN',
}

function pickVoice(voices, targetLocale) {
  if (!voices || voices.length === 0) return null
  const exact = voices.find((v) => v.lang?.toLowerCase() === targetLocale.toLowerCase())
  if (exact) return exact
  const prefix = targetLocale.split('-')[0].toLowerCase()
  const partial = voices.find((v) => v.lang?.toLowerCase().startsWith(prefix))
  if (partial) return partial
  if (prefix === 'pa') {
    const hiFallback = voices.find((v) => v.lang?.toLowerCase().startsWith('hi'))
    if (hiFallback) return hiFallback
  }
  return voices.find((v) => v.lang?.toLowerCase().startsWith('en')) || voices[0]
}

function getSpeechRate() {
  try {
    return localStorage.getItem('sunehri_speech_rate') === '0.85' ? 0.85 : 1.0
  } catch {
    return 1.0
  }
}

export function VoiceSummaryPlayer({ title, text, selectedDate, defaultShowTranscript = false }) {
  const { t, i18n } = useTranslation()
  const [status, setStatus] = useState('idle') // 'idle' | 'speaking' | 'paused'
  const [showTranscript, setShowTranscript] = useState(defaultShowTranscript)
  const utteranceRef = useRef(null)

  const spokenText = withGreeting(text, i18n.language)
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window

  const stopSpeech = () => {
    if (!supported) return
    try {
      window.speechSynthesis.cancel()
    } catch {
      // ignore
    }
    utteranceRef.current = null
    setStatus('idle')
  }

  // Stop & reset whenever date, language, or summary text changes
  useEffect(() => {
    stopSpeech()
    return () => stopSpeech()
  }, [spokenText, i18n.language, selectedDate])

  const startSpeaking = () => {
    if (!supported || !spokenText) return
    stopSpeech()

    const utter = new SpeechSynthesisUtterance(spokenText)
    const locale = LANG_BCP47[i18n.language] || 'en-IN'
    utter.lang = locale
    utter.rate = getSpeechRate()
    const voices = window.speechSynthesis.getVoices()
    const matched = pickVoice(voices, locale)
    if (matched) utter.voice = matched

    utter.onstart = () => setStatus('speaking')
    utter.onend = () => setStatus('idle')
    utter.onerror = () => setStatus('idle')

    utteranceRef.current = utter
    setStatus('speaking')
    window.speechSynthesis.speak(utter)
  }

  const handlePlayPause = () => {
    if (!supported) return
    if (status === 'speaking') {
      window.speechSynthesis.pause()
      setStatus('paused')
    } else if (status === 'paused') {
      window.speechSynthesis.resume()
      setStatus('speaking')
    } else {
      startSpeaking()
    }
  }

  return (
    <div className="rounded-xl border border-[#1E4D33] overflow-hidden shadow-sm">
      <div
        className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
        style={{ backgroundColor: '#12301F', color: '#FFFFFF' }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="h-7 w-7 rounded-full flex items-center justify-center shrink-0"
            style={{
              backgroundColor: status === 'speaking' ? '#D99A00' : 'rgba(255,255,255,0.12)',
              color: status === 'speaking' ? '#12301F' : '#FFFFFF',
            }}
          >
            <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="sunehri-keep-white text-xs font-bold text-white truncate">{title}</div>
            {status === 'speaking' && (
              <div className="text-[10px] font-semibold text-[#F5C84C]">{t('voice.speaking')}</div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {supported ? (
            <>
              <button
                type="button"
                onClick={handlePlayPause}
                style={{
                  backgroundColor: status === 'speaking' ? '#D99A00' : '#1E4D33',
                  color: status === 'speaking' ? '#12301F' : '#FFFFFF',
                  borderColor: '#D99A00',
                }}
                className="inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-bold transition-all"
              >
                {status === 'speaking' ? (
                  <>
                    <Pause className="h-3 w-3" aria-hidden="true" />
                    <span>{t('voice.pause')}</span>
                  </>
                ) : status === 'paused' ? (
                  <>
                    <Play className="h-3 w-3" aria-hidden="true" />
                    <span>{t('voice.resume')}</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3 w-3" aria-hidden="true" />
                    <span>{t('voice.play')}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={startSpeaking}
                aria-label={t('voice.replay')}
                title={t('voice.replay')}
                style={{ backgroundColor: 'rgba(255,255,255,0.1)', color: '#FFFFFF' }}
                className="sunehri-keep-white inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/20"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span className="hidden sm:inline">{t('voice.replay')}</span>
              </button>
            </>
          ) : (
            <span className="text-[10px] text-[#D1E7DD]">{t('voice.unsupported')}</span>
          )}

          <button
            type="button"
            onClick={() => setShowTranscript((v) => !v)}
            style={{ backgroundColor: 'rgba(255,255,255,0.1)', color: '#FFFFFF' }}
            className="sunehri-keep-white rounded-full px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/20"
          >
            {showTranscript ? t('voice.hideTranscript') : t('voice.showTranscript')}
          </button>
        </div>
      </div>

      {showTranscript && (
        <div
          className="px-3.5 py-2.5 text-xs leading-relaxed border-t border-[#D4CBB3]"
          style={{ backgroundColor: '#F5F2E8', color: '#12301F' }}
        >
          {spokenText}
        </div>
      )}
    </div>
  )
}
