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

      <section
        aria-label="Sign in to SUNEHRI"
        style={{
          backgroundColor: 'var(--login-card-bg)',
          borderColor: 'var(--login-card-border)',
          boxShadow: 'var(--login-card-shadow)',
          borderRadius: 'var(--login-card-radius)',
          backdropFilter: 'blur(var(--login-card-blur))',
          WebkitBackdropFilter: 'blur(var(--login-card-blur))',
          color: 'var(--login-text-primary)',
        }}
        className="relative z-10 w-full max-w-[440px] border px-6 pt-7 pb-6 sm:px-[34px] sm:pt-8 sm:pb-[26px]"
      >
        <div className="flex flex-col items-center text-center mb-5">
          <SunehriLogo size={54} showWordmark={false} darkText />
          <h1
            className="mt-1.5 text-[26px] font-extrabold tracking-[0.02em] leading-tight"
            style={{ color: 'var(--login-title-color)' }}
          >
            SUNEHRI
          </h1>
          <p
            className="mt-1 text-[12.5px] font-medium leading-[1.35] max-w-[340px]"
            style={{ color: 'var(--login-text-secondary)' }}
          >
            {t('tagline')}
          </p>
          <p className="mt-0.5 text-[12px] font-medium" style={{ color: 'var(--login-text-secondary)' }}>
            {t('pilot_scope')}
          </p>
        </div>

        {/* Role tabs */}
        <div
          role="tablist"
          aria-label="Account role"
          style={{ backgroundColor: 'var(--login-tab-track)' }}
          className="grid grid-cols-3 gap-1 rounded-[10px] p-1 h-[40px] mb-5"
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
                className={`rounded-[8px] text-[13.5px] transition-all ${
                  active
                    ? 'bg-white text-[#16231C] font-semibold shadow-xs'
                    : 'text-[#3B4A40] font-medium hover:text-[#16231C]'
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
            className="mb-4 flex items-start gap-2 rounded-[8px] border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {!otpMode ? (
          <form onSubmit={handlePasswordSubmit} className="space-y-3.5">
            <div>
              <label
                htmlFor="login-username"
                className="block text-[13px] font-medium mb-1.5"
                style={{ color: 'var(--login-text-secondary)' }}
              >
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
                style={{
                  backgroundColor: 'var(--login-input-bg)',
                  borderColor: 'var(--login-input-border)',
                  color: 'var(--login-text-primary)',
                }}
                className="w-full h-[42px] rounded-[8px] border px-3.5 text-[13.5px] placeholder-[#8B968E] focus:border-[#216E39] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-[13px] font-medium mb-1.5"
                style={{ color: 'var(--login-text-secondary)' }}
              >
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
                  style={{
                    backgroundColor: 'var(--login-input-bg)',
                    borderColor: 'var(--login-input-border)',
                    color: 'var(--login-text-primary)',
                  }}
                  className="w-full h-[42px] rounded-[8px] border pl-3.5 pr-11 text-[13.5px] placeholder-[#8B968E] focus:border-[#216E39] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[#5A685F] hover:text-[#16231C]"
                >
                  {showPw ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              style={{ backgroundColor: 'var(--login-btn-primary)' }}
              className="w-full h-[42px] mt-1 rounded-[8px] hover:brightness-90 disabled:opacity-60 text-white text-[14px] font-semibold shadow-xs transition-all"
            >
              {loading ? t('login.signing_in') : t('login.submit')}
            </button>
          </form>
        ) : (
          <div className="space-y-3.5">
            <form onSubmit={handleSendOtp} className="space-y-1.5">
              <label
                htmlFor="otp-phone"
                className="block text-[13px] font-medium"
                style={{ color: 'var(--login-text-secondary)' }}
              >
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
                  style={{
                    backgroundColor: 'var(--login-input-bg)',
                    borderColor: 'var(--login-input-border)',
                    color: 'var(--login-text-primary)',
                  }}
                  className="flex-1 h-[42px] rounded-[8px] border px-3.5 text-[13.5px] placeholder-[#8B968E] focus:border-[#216E39] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sendingOtp}
                  style={{ backgroundColor: 'var(--login-btn-primary)' }}
                  className="h-[42px] px-4 rounded-[8px] text-white text-xs font-semibold whitespace-nowrap disabled:opacity-60"
                >
                  {sendingOtp ? '...' : t('login.send_otp')}
                </button>
              </div>
            </form>

            {otpSentMsg && (
              <div className="flex items-center gap-2 rounded-[8px] bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                <span>{otpSentMsg}</span>
              </div>
            )}

            <form onSubmit={handleVerifyOtp} className="space-y-3">
              <div>
                <label
                  htmlFor="otp-input"
                  className="block text-[13px] font-medium"
                  style={{ color: 'var(--login-text-secondary)' }}
                >
                  {t('login.otp_label')}
                </label>
                <p id="otp-format-hint" className="text-[11px] mb-1.5" style={{ color: 'var(--login-text-muted)' }}>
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
                  style={{
                    backgroundColor: 'var(--login-input-bg)',
                    borderColor: 'var(--login-input-border)',
                    color: 'var(--login-text-primary)',
                  }}
                  className="w-full h-[42px] rounded-[8px] border px-3.5 text-center font-mono tracking-[0.35em] text-base focus:border-[#216E39] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                style={{ backgroundColor: 'var(--login-btn-primary)' }}
                className="w-full h-[42px] rounded-[8px] text-white text-[14px] font-semibold disabled:opacity-60"
              >
                {loading ? t('login.signing_in') : t('login.verify_otp')}
              </button>
            </form>
          </div>
        )}

        <div className="my-2.5 flex justify-center">
          <ChevronDown className="h-4 w-4" style={{ color: 'var(--login-text-muted)' }} aria-hidden="true" />
        </div>

        <button
          type="button"
          onClick={() => {
            setError('')
            setOtpMode((v) => !v)
          }}
          style={{
            backgroundColor: 'var(--login-input-bg)',
            borderColor: 'var(--login-input-border)',
            color: 'var(--login-text-primary)',
          }}
          className="w-full h-[42px] rounded-[8px] border hover:bg-[#F8FAF6] text-[13.5px] font-medium flex items-center justify-center gap-2 shadow-xs transition-colors"
        >
          <KeyRound className="h-4 w-4 text-[#216E39]" aria-hidden="true" />
          <span>{otpMode ? t('login.back_to_password') : t('login.otp_toggle')}</span>
        </button>

        {/* Language links */}
        <div className="mt-4 flex items-center justify-center gap-5 text-[12.5px]">
          {[
            { code: 'pa', label: 'Punjabi' },
            { code: 'hi', label: 'Hindi' },
            { code: 'en', label: 'English' },
          ].map((lang) => {
            const active = i18n.language === lang.code
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => setLanguage(lang.code)}
                className={`transition-colors ${
                  active
                    ? 'font-bold text-[#216E39] underline underline-offset-4'
                    : 'font-medium text-[#2D3D32] hover:text-[#16231C]'
                }`}
              >
                {lang.label}
              </button>
            )
          })}
        </div>

        {/* Real status footer */}
        <div
          className="mt-3 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11.5px]"
          style={{ color: 'var(--login-text-muted)' }}
        >
          <span>Sangrur &amp; Tarn Taran: 1,078 villages</span>
          <span aria-hidden="true">|</span>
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
