import { createContext, useContext, useEffect, useState } from 'react'
import { api } from './api.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('rcx_user')) } catch { return null }
  })
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const unauthorized = () => setUser(null)
    window.addEventListener('rcx:unauthorized', unauthorized)
    return () => window.removeEventListener('rcx:unauthorized', unauthorized)
  }, [])

  const login = async (username, password) => {
    setLoading(true)
    try {
      const data = await api.login(username, password)
      localStorage.setItem('rcx_token', data.access_token)
      localStorage.setItem('rcx_user', JSON.stringify(data.user))
      setUser(data.user)
      return data.user
    } finally {
      setLoading(false)
    }
  }

  const logout = () => {
    localStorage.removeItem('rcx_token')
    localStorage.removeItem('rcx_user')
    setUser(null)
  }

  return <AuthContext.Provider value={{ user, login, logout, loading }}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)

export const homeFor = (role) => ({
  officer: '/officer',
  farmer: '/farmer',
  buyer: '/buyer',
}[role] || '/login')
