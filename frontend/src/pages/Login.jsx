import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ChevronDown, Eye, EyeOff, KeyRound, AlertCircle, CheckCircle2 } from 'lucide-react'
import heroBg from '../assets/hero.png'
import { SunehriLogo } from '../components/ui/SunehriLogo.jsx'
import { api } from '../lib/api.js'
import { homeFor, useAuth } from '../lib/auth.jsx'
import { setLanguage } from '../i18n/index.js'

const ROLES = ['officer', 'farmer', 'buyer']

export default function Login({ onNavigate }) {
  const { t, i18n } = useTranslation()
  const { login, loginWithOtp, loading } = useAuth()

  const [roleTab, setRoleTab] = useState('officer')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [otpMode, setOtpMode] = useState(false)
  const [otpPhone, setOtpPhone] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [otpSentMsg, setOtpSentMsg] = useState('')
  const [error, setError] = useState('')
  const [sendingOtp, setSendingOtp] = useState(false)

  const healthQuery = useQuery({
    queryKey: ['health'],
    queryFn: api.health,
    retry: 0,
    staleTime: 30_000,
  })

  const handlePasswordSubmit = async (e) => {
    e.preventDefault()
    setError('')
    try {
      const me = await login(username.trim(), password)
      onNavigate(homeFor(me.role))
    } catch (err) {
      setError(err.message || 'Login failed')
    }
  }

  const handleSendOtp = async (e) => {
    e.preventDefault()
    setError('')
    setOtpSentMsg('')
    setSendingOtp(true)
    try {
      const res = await api.requestOtp(otpPhone.trim())
      setOtpSentMsg(t('login.otp_sent_to', { phone: res.phone }))
    } catch (err) {
      setError(err.message || 'Failed to send OTP')
    } finally {
      setSendingOtp(false)
    }
  }

  const handleVerifyOtp = async (e) => {
    e.preventDefault()
    setError('')
    try {
      const me = await loginWithOtp(otpPhone.trim(), otpCode.trim())
      onNavigate(homeFor(me.role))
    } catch (err) {
      setError(err.message || 'OTP verification failed')
    }
  }

  const health = healthQuery.data

  return (
    <main className="relative min-h-screen w-full flex items-center justify-center p-4 overflow-hidden">
      <img
        src={heroBg}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 h-full w-full object-cover object-center"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-[#0B1411]/35 via-[#0B1411]/25 to-[#0B1411]/55"
      />

      <section
        aria-label="Sign in to SUNEHRI"
        className="relative z-10 w-full max-w-[440px] rounded-2xl border border-white/60 bg-[#F2F5EF]/88 backdrop-blur-md shadow-2xl px-6 py-7 sm:px-8 sm:py-8 text-[#16231C]"
      >
        <div className="flex flex-col items-center text-center mb-6">
          <SunehriLogo size={48} showWordmark={false} darkText />
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#12301F]">
            SUNEHRI
          </h1>
          <p className="mt-1 text-xs font-medium text-[#3F5246] leading-snug max-w-[320px]">
            {t('tagline')}
          </p>
        </div>

        {/* Role tabs */}
        <div
          role="tablist"
          aria-label="Account role"
          className="grid grid-cols-3 gap-1 rounded-xl bg-[#DFE6DA] p-1 mb-5"
        >
          {ROLES.map((r) => {
            const active = roleTab === r
            return (
              <button
                key={r}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setRoleTab(r)}
                className={`h-9 rounded-lg text-sm font-semibold transition-all ${
                  active
                    ? 'bg-white text-[#12301F] shadow-sm'
                    : 'text-[#4B5E52] hover:text-[#12301F]'
                }`}
              >
                {t(`roles.${r}`)}
              </button>
            )
          })}
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-800"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {!otpMode ? (
          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-username" className="block text-xs font-semibold text-[#23362B] mb-1.5">
                {t('login.email_or_phone')}
              </label>
              <input
                id="login-username"
                name="username"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={t('login.email_placeholder')}
                className="w-full h-11 rounded-xl border border-[#CED8C9] bg-white px-3.5 text-sm text-[#16231C] placeholder-[#829388] focus:border-[#1F7A4A] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs font-semibold text-[#23362B] mb-1.5">
                {t('login.password')}
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  name="password"
                  type={showPw ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t('login.password_placeholder')}
                  className="w-full h-11 rounded-xl border border-[#CED8C9] bg-white pl-3.5 pr-11 text-sm text-[#16231C] placeholder-[#829388] focus:border-[#1F7A4A] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[#5B6B61] hover:text-[#12301F]"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-xl bg-[#1F7A4A] hover:bg-[#18623B] disabled:opacity-60 text-white text-sm font-semibold shadow-sm transition-colors"
            >
              {loading ? t('login.signing_in') : t('login.submit')}
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            <form onSubmit={handleSendOtp} className="space-y-2.5">
              <label htmlFor="otp-phone" className="block text-xs font-semibold text-[#23362B]">
                {t('login.phone_label')}
              </label>
              <div className="flex gap-2">
                <input
                  id="otp-phone"
                  type="tel"
                  autoComplete="tel"
                  required
                  value={otpPhone}
                  onChange={(e) => setOtpPhone(e.target.value)}
                  placeholder={t('login.phone_placeholder')}
                  className="flex-1 h-11 rounded-xl border border-[#CED8C9] bg-white px-3.5 text-sm text-[#16231C] placeholder-[#829388] focus:border-[#1F7A4A] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sendingOtp}
                  className="h-11 px-4 rounded-xl bg-[#12301F] hover:bg-[#1F7A4A] text-white text-xs font-semibold whitespace-nowrap disabled:opacity-60"
                >
                  {sendingOtp ? '...' : t('login.send_otp')}
                </button>
              </div>
            </form>

            {otpSentMsg && (
              <div className="flex items-center gap-2 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                <span>{otpSentMsg}</span>
              </div>
            )}

            <form onSubmit={handleVerifyOtp} className="space-y-3">
              <div>
                <label htmlFor="otp-input" className="block text-xs font-semibold text-[#23362B]">
                  {t('login.otp_label')}
                </label>
                <p id="otp-format-hint" className="text-[11px] text-[#5B6B61] mb-1.5">
                  {t('login.otp_hint')}
                </p>
                <input
                  id="otp-input"
                  name="otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="\d{6}"
                  maxLength={6}
                  required
                  aria-describedby="otp-format-hint"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="w-full h-11 rounded-xl border border-[#CED8C9] bg-white px-3.5 text-center font-mono tracking-[0.35em] text-base text-[#16231C] focus:border-[#1F7A4A] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-xl bg-[#1F7A4A] hover:bg-[#18623B] disabled:opacity-60 text-white text-sm font-semibold"
              >
                {loading ? t('login.signing_in') : t('login.verify_otp')}
              </button>
            </form>
          </div>
        )}

        <div className="my-3 flex justify-center">
          <ChevronDown className="h-4 w-4 text-[#5B6B61]" aria-hidden="true" />
        </div>

        <button
          type="button"
          onClick={() => {
            setError('')
            setOtpMode((v) => !v)
          }}
          className="w-full h-11 rounded-xl border border-[#D4DFD1] bg-white hover:bg-[#F8FAF6] text-[#16231C] text-sm font-semibold flex items-center justify-center gap-2 shadow-xs transition-colors"
        >
          <KeyRound className="h-4 w-4 text-[#1F7A4A]" aria-hidden="true" />
          <span>{otpMode ? t('login.back_to_password') : t('login.otp_toggle')}</span>
        </button>

        {/* Language switcher */}
        <div className="mt-5 flex items-center justify-center gap-5 text-xs font-semibold">
          {[
            { code: 'pa', label: 'ਪੰਜਾਬੀ' },
            { code: 'hi', label: 'हिन्दी' },
            { code: 'en', label: 'English' },
          ].map((lang) => {
            const active = i18n.language === lang.code
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => setLanguage(lang.code)}
                className={`pb-0.5 transition-colors ${
                  active
                    ? 'text-[#12301F] border-b-2 border-[#1F7A4A]'
                    : 'text-[#5B6B61] hover:text-[#12301F]'
                }`}
              >
                {lang.label}
              </button>
            )
          })}
        </div>

        {/* Real status footer */}
        <div className="mt-4 pt-3 border-t border-[#D4DFD1] flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-[#4B5E52]">
          <span>{t('pilot_scope')}</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span
              className={`h-2 w-2 rounded-full ${
                health?.status === 'ok' ? 'bg-[#22C55E]' : 'bg-red-500'
              }`}
            />
            {health?.status === 'ok'
              ? `${t('login.api_online')} (${health.demo_mode ? t('login.demo_mode') : t('login.live_mode')})`
              : t('login.api_offline')}
          </span>
        </div>
      </section>
    </main>
  )
}
