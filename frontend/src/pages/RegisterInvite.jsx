import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { AlertCircle, Eye, EyeOff } from 'lucide-react'
import heroBg from '../assets/hero.png'
import { LanguageSwitcher } from '../components/LanguageSwitcher.jsx'
import { SunehriLogo } from '../components/ui/SunehriLogo.jsx'
import { homeFor, useAuth } from '../lib/auth.jsx'

export default function RegisterInvite({ onNavigate }) {
  const { t, i18n } = useTranslation()
  const { registerWithInvite, loading } = useAuth()

  const [inviteCode, setInviteCode] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [language, setLang] = useState(i18n.language || 'en')
  const [error, setError] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    try {
      const me = await registerWithInvite({
        invite_code: inviteCode.trim(),
        name: name.trim(),
        phone: phone.trim() || null,
        email: email.trim() || null,
        password,
        language,
      })
      onNavigate(homeFor(me.role))
    } catch (err) {
      if (err?.code === 'NETWORK_ERROR' || err?.status === 0) {
        setError(t('errors.cannotReachServer'))
      } else {
        setError(err?.message || t('errors.generic'))
      }
    }
  }

  return (
    <main className="relative min-h-screen w-full flex items-center justify-center p-4 overflow-hidden">
      <img
        src={heroBg}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 h-full w-full object-cover object-center"
      />

      <section
        aria-label={t('register.title')}
        style={{
          backgroundColor: 'var(--login-card-bg)',
          borderColor: 'var(--login-card-border)',
          boxShadow: 'var(--login-card-shadow)',
          borderRadius: 'var(--login-card-radius)',
          backdropFilter: 'blur(var(--login-card-blur))',
          WebkitBackdropFilter: 'blur(var(--login-card-blur))',
          color: 'var(--login-text-primary)',
        }}
        className="relative z-10 w-full max-w-[440px] border px-6 pt-6 pb-6 sm:px-[34px]"
      >
        <div className="flex flex-col items-center text-center mb-4">
          <SunehriLogo size={46} showWordmark={false} darkText />
          <h1 className="mt-1.5 text-xl font-extrabold" style={{ color: 'var(--login-title-color)' }}>
            {t('register.title')}
          </h1>
          <p className="mt-1 text-xs" style={{ color: 'var(--login-text-muted)' }}>
            {t('register.helper')}
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-3 flex items-start gap-2 rounded-[8px] border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3 text-[13px]">
          <div>
            <label htmlFor="reg-invite" className="block font-medium mb-1" style={{ color: 'var(--login-text-secondary)' }}>
              {t('register.inviteCodeLabel')}
            </label>
            <input
              id="reg-invite"
              type="text"
              required
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              placeholder={t('register.inviteCodePlaceholder')}
              style={{ backgroundColor: 'var(--login-input-bg)', borderColor: 'var(--login-input-border)' }}
              className="w-full h-[40px] rounded-[8px] border px-3 font-mono focus:border-[#216E39] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="reg-name" className="block font-medium mb-1" style={{ color: 'var(--login-text-secondary)' }}>
              {t('register.nameLabel')}
            </label>
            <input
              id="reg-name"
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('register.namePlaceholder')}
              style={{ backgroundColor: 'var(--login-input-bg)', borderColor: 'var(--login-input-border)' }}
              className="w-full h-[40px] rounded-[8px] border px-3 focus:border-[#216E39] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="reg-phone" className="block font-medium mb-1" style={{ color: 'var(--login-text-secondary)' }}>
                {t('register.phoneLabel')}
              </label>
              <input
                id="reg-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+919876543210"
                style={{ backgroundColor: 'var(--login-input-bg)', borderColor: 'var(--login-input-border)' }}
                className="w-full h-[40px] rounded-[8px] border px-3 focus:border-[#216E39] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="reg-email" className="block font-medium mb-1" style={{ color: 'var(--login-text-secondary)' }}>
                {t('register.emailLabel')}
              </label>
              <input
                id="reg-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                style={{ backgroundColor: 'var(--login-input-bg)', borderColor: 'var(--login-input-border)' }}
                className="w-full h-[40px] rounded-[8px] border px-3 focus:border-[#216E39] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-password" className="block font-medium mb-1" style={{ color: 'var(--login-text-secondary)' }}>
              {t('login.password')}
            </label>
            <div className="relative">
              <input
                id="reg-password"
                type={showPw ? 'text' : 'password'}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t('login.password_placeholder')}
                style={{ backgroundColor: 'var(--login-input-bg)', borderColor: 'var(--login-input-border)' }}
                className="w-full h-[40px] rounded-[8px] border pl-3 pr-10 focus:border-[#216E39] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                aria-label={showPw ? t('login.hidePassword') : t('login.showPassword')}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#5A685F]"
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <p className="mt-1 text-[11px]" style={{ color: 'var(--login-text-muted)' }}>
              {t('register.passwordHint')}
            </p>
          </div>

          <div>
            <label htmlFor="reg-lang" className="block font-medium mb-1" style={{ color: 'var(--login-text-secondary)' }}>
              {t('register.languageLabel')}
            </label>
            <select
              id="reg-lang"
              value={language}
              onChange={(e) => setLang(e.target.value)}
              style={{ backgroundColor: 'var(--login-input-bg)', borderColor: 'var(--login-input-border)' }}
              className="w-full h-[40px] rounded-[8px] border px-3 focus:border-[#216E39] focus:outline-none"
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी</option>
              <option value="pa">ਪੰਜਾਬੀ</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{ backgroundColor: 'var(--login-btn-primary)' }}
            className="w-full h-[42px] rounded-[8px] text-white font-semibold disabled:opacity-60"
          >
            {loading ? t('register.submitting') : t('register.submit')}
          </button>
        </form>

        <div className="mt-3 text-center">
          <Link to="/login" className="text-xs font-semibold text-[#216E39] hover:underline">
            {t('register.backToLogin')}
          </Link>
        </div>

        <LanguageSwitcher variant="light-links" className="mt-4" />
      </section>
    </main>
  )
}
