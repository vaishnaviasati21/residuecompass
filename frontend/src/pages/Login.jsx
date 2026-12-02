import { useMemo, useState } from 'react'
import { ChevronDown, Eye, EyeOff } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import CompassLogo from '../components/ui/CompassLogo.jsx'
import { useAuth, homeFor } from '../lib/auth.jsx'
import { mockVillages } from '../lib/mock.js'

const DEMO_CREDS = {
  officer: { email: 'officer@residuecompass.in', password: 'officer123' },
  farmer:  { email: 'farmer@residuecompass.in',  password: 'officer123' },
  buyer:   { email: 'buyer@residuecompass.in',   password: 'officer123' },
}

const LANGUAGES = [
  { code: 'pa', label: 'Punjabi' },
  { code: 'hi', label: 'Hindi' },
  { code: 'en', label: 'English' },
]

function PatchworkFieldFallback() {
  return (
    <svg
      className="absolute inset-0 w-full h-full object-cover"
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="fieldSun" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#8BB64C" />
          <stop offset="55%" stopColor="#5D8C37" />
          <stop offset="100%" stopColor="#2E5B27" />
        </linearGradient>
        <pattern id="cropRows" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(-14)">
          <line x1="0" y1="0" x2="0" y2="16" stroke="rgba(255,255,255,0.08)" strokeWidth="2" />
        </pattern>
      </defs>
      <rect width="1440" height="900" fill="url(#fieldSun)" />
      {/* Patchwork polygons */}
      <polygon points="0,0 440,0 380,320 0,280" fill="#4A7E31" />
      <polygon points="440,0 920,0 840,260 380,320" fill="#A3C447" />
      <polygon points="920,0 1440,0 1440,340 840,260" fill="#639638" />
      <polygon points="0,280 380,320 310,610 0,560" fill="#C4CF3B" />
      <polygon points="380,320 840,260 910,560 310,610" fill="#3D712C" />
      <polygon points="840,260 1440,340 1440,620 910,560" fill="#D4D84A" />
      <polygon points="0,560 310,610 420,900 0,900" fill="#2A5422" />
      <polygon points="310,610 910,560 860,900 420,900" fill="#89B244" />
      <polygon points="910,560 1440,620 1440,900 860,900" fill="#4E8233" />
      {/* Crop row texture */}
      <rect width="1440" height="900" fill="url(#cropRows)" />
      {/* Tree lines / bunds */}
      <path d="M0,280 L1440,340 M380,0 L310,900 M880,0 L910,900" stroke="#1F3E1A" strokeWidth="6" opacity="0.45" />
      {/* Small red tractor/vehicle in lower-right */}
      <g transform="translate(1255, 628) rotate(-8)">
        <rect x="0" y="0" width="26" height="14" rx="3" fill="#B91C1C" />
        <rect x="14" y="-4" width="10" height="9" rx="2" fill="#DC2626" />
        <circle cx="6" cy="14" r="3.5" fill="#18181B" />
        <circle cx="21" cy="14" r="3.5" fill="#18181B" />
      </g>
    </svg>
  )
}

export default function Login({ onNavigate }) {
  const { t, i18n } = useTranslation()
  const { login, loading } = useAuth()
  const [role, setRole] = useState('officer')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [bgMissing, setBgMissing] = useState(false)

  const stats = useMemo(() => {
    const districts = new Set(mockVillages.map((v) => v.district)).size
    const totalTonnes = mockVillages.reduce((acc, v) => acc + Number(v.expected_straw_tonnes || 0), 0)
    const biomassK = `${(totalTonnes / 1000).toFixed(1)}K`
    return { districts, biomassK }
  }, [])

  const handleLanguage = (code) => {
    i18n.changeLanguage(code)
    localStorage.setItem('rcx_lang', code)
  }

  const fillDemo = () => {
    const creds = DEMO_CREDS[role]
    setEmail(creds.email)
    setPassword(creds.password)
    setError('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    try {
      const user = await login(email.trim(), password)
      if (user.role !== role) {
        setError(
          `This account is registered as "${user.role}", not "${role}". Please switch to the ${user.role} tab.`
        )
        return
      }
      onNavigate(homeFor(user.role))
    } catch (err) {
      setError(err.message || 'Unable to sign in. Please check your credentials.')
    }
  }

  return (
    <div className="relative min-h-screen w-full flex items-center justify-center overflow-hidden bg-[#2E5B27] p-4">
      {/* Aerial Patchwork Background */}
      <PatchworkFieldFallback />
      {!bgMissing && (
        <img
          src="/login-bg.jpg"
          alt=""
          onError={() => setBgMissing(true)}
          className="absolute inset-0 w-full h-full object-cover"
        />
      )}
      <div
        className="absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/25 pointer-events-none"
        aria-hidden="true"
      />

      {/* Centered Frosted Glass Card (~420px, 24px radius, 80% white + blur) */}
      <main className="relative z-10 w-full max-w-[420px] rounded-[24px] bg-[#F4F7F1]/82 backdrop-blur-[18px] border border-white/55 shadow-[0_24px_64px_rgba(10,32,20,0.28)] px-7 pt-7 pb-5 text-center">
        <div className="flex flex-col items-center">
          <CompassLogo size={52} variant="light" />
          <h1 className="mt-3 text-[17px] sm:text-[18px] font-extrabold tracking-[0.03em] text-[#12301F] uppercase">
            {t('appTitle')}
          </h1>
          <p className="mt-1 text-[11px] text-[#5B6B61] leading-snug max-w-[320px]">
            {t('subtitle1')}
          </p>
          <p className="mt-0.5 text-[10.5px] font-medium text-[#5B6B61]">
            {t('subtitle2')}
          </p>
        </div>

        {/* Segmented Role Pill Track */}
        <div
          role="tablist"
          aria-label="Select account role"
          className="mt-5 grid grid-cols-3 p-1 rounded-[10px] bg-[#DCE4D9]/80 border border-[#C9D5C6]"
        >
          {['officer', 'farmer', 'buyer'].map((r) => {
            const active = role === r
            return (
              <button
                key={r}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setRole(r)
                  setError('')
                }}
                className={`h-8 rounded-[7px] text-[12.5px] font-semibold transition-all ${
                  active
                    ? 'bg-white text-[#12301F] shadow-xs'
                    : 'text-[#5B6B61] hover:text-[#16231C]'
                }`}
              >
                {t(r)}
              </button>
            )
          })}
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="mt-4 text-left space-y-3">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="login-email" className="text-[12px] font-semibold text-[#16231C]">
                {t('email')}
              </label>
              <button
                type="button"
                onClick={fillDemo}
                className="text-[11px] font-semibold text-[#1F7A4A] hover:underline"
              >
                {t('fillDemo')}
              </button>
            </div>
            <input
              id="login-email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t('enterEmail')}
              className="w-full h-[42px] px-3.5 rounded-[10px] bg-white border border-[#D4DDD1] text-[13px] text-[#16231C] placeholder:text-[#8C9B91]"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block text-[12px] font-semibold text-[#16231C] mb-1">
              {t('password')}
            </label>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t('enterPassword')}
                className="w-full h-[42px] pl-3.5 pr-10 rounded-[10px] bg-white border border-[#D4DDD1] text-[13px] text-[#16231C] placeholder:text-[#8C9B91]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5B6B61] hover:text-[#16231C] p-1"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {error && (
            <p role="alert" className="text-[12px] font-medium text-[#B91C1C] bg-[#FEE2E2]/80 px-3 py-2 rounded-[8px]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-[46px] mt-1 rounded-[10px] bg-[#1F7A4A] hover:bg-[#18623B] text-white text-[13.5px] font-bold transition-colors disabled:opacity-60 shadow-sm"
          >
            {loading ? 'Signing in…' : t('login')}
          </button>
        </form>

        {/* Tiny Chevron Divider */}
        <div className="my-2.5 flex justify-center text-[#5B6B61]" aria-hidden="true">
          <ChevronDown size={14} />
        </div>

        {/* White Outlined OTP / Google Button */}
        <button
          type="button"
          onClick={fillDemo}
          className="w-full h-[42px] rounded-[10px] bg-white border border-[#D4DDD1] hover:bg-[#F8FAF7] text-[#16231C] text-[12.5px] font-semibold flex items-center justify-center gap-2 transition-colors"
        >
          <span
            className="inline-flex items-center justify-center w-4 h-4 rounded-full text-[13px] font-extrabold"
            style={{ color: '#4285F4' }}
            aria-hidden="true"
          >
            G
          </span>
          <span>{t('signInWithGoogle')}</span>
        </button>

        {/* Language Links */}
        <div className="mt-4 flex items-center justify-center gap-4 text-[12px] font-semibold">
          {LANGUAGES.map((lang) => {
            const active = i18n.language === lang.code
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => handleLanguage(lang.code)}
                className={`text-[#1F7A4A] hover:opacity-80 ${
                  active ? 'underline underline-offset-4' : 'opacity-80'
                }`}
              >
                {lang.label}
              </button>
            )
          })}
        </div>

        {/* Footer stats inside card */}
        <div className="mt-3 pt-2.5 border-t border-[#D4DDD1]/70 text-[10.5px] text-[#5B6B61] tabular-nums">
          {t('activeDistricts')}: {stats.districts} &nbsp;|&nbsp; {t('predictedBiomass')}: {stats.biomassK} MT
        </div>
      </main>
    </div>
  )
}
