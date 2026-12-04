import { createContext, useContext, useEffect, useState } from 'react'
import { api, clearSessionStorage, getAccessToken, saveTokens } from './api.js'
import { setLanguage } from '../i18n/index.js'

const AuthContext = createContext(null)
const USER_KEY = 'sunehri_user'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem(USER_KEY)
      return raw ? JSON.parse(raw) : null
    } catch {
      return null
    }
  })
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const onUnauthorized = () => {
      clearSessionStorage()
      setUser(null)
    }
    window.addEventListener('sunehri:unauthorized', onUnauthorized)
    return () => window.removeEventListener('sunehri:unauthorized', onUnauthorized)
  }, [])

  // Refresh /auth/me on mount if token exists
  useEffect(() => {
    if (!getAccessToken()) return
    api.me()
      .then((me) => {
        localStorage.setItem(USER_KEY, JSON.stringify(me))
        setUser(me)
      })
      .catch(() => {
        clearSessionStorage()
        setUser(null)
      })
  }, [])

  const completeAuth = async (tokenResp) => {
    saveTokens(tokenResp.access_token, tokenResp.refresh_token)
    const me = await api.me()
    localStorage.setItem(USER_KEY, JSON.stringify(me))
    setUser(me)
    if (me?.language) {
      setLanguage(me.language)
    }
    return me
  }

  const login = async (username, password) => {
    setLoading(true)
    try {
      const tokenResp = await api.login(username, password)
      return await completeAuth(tokenResp)
    } finally {
      setLoading(false)
    }
  }

  const loginWithOtp = async (phone, code) => {
    setLoading(true)
    try {
      const tokenResp = await api.verifyOtp(phone, code)
      return await completeAuth(tokenResp)
    } finally {
      setLoading(false)
    }
  }

  const registerWithInvite = async (payload) => {
    setLoading(true)
    try {
      const tokenResp = await api.registerInvite(payload)
      return await completeAuth(tokenResp)
    } finally {
      setLoading(false)
    }
  }

  const logout = async () => {
    try {
      if (getAccessToken()) {
        await api.logout()
      }
    } catch {
      // Ignore logout network error; always clear local session
    } finally {
      clearSessionStorage()
      setUser(null)
    }
  }

  return (
    <AuthContext.Provider value={{ user, login, loginWithOtp, registerWithInvite, logout, loading }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)

export const homeFor = (role) =>
  ({
    officer: '/officer',
    farmer: '/farmer',
    buyer: '/buyer',
  }[role] || '/login')
