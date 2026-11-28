import { mockVillages, mockMatches, mockBurnEvents } from './mock.js'

export const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/v1'
export const USE_MOCK = String(import.meta.env.VITE_USE_MOCK ?? 'true') !== 'false'

const token = () => localStorage.getItem('rcx_token')

async function request(path, options = {}) {
  const headers = { Accept: 'application/json', ...(options.headers || {}) }
  if (token()) headers.Authorization = `Bearer ${token()}`
  const response = await fetch(`${API_BASE}${path}`, { ...options, headers })
  if (response.status === 401) {
    localStorage.removeItem('rcx_token')
    localStorage.removeItem('rcx_user')
    window.dispatchEvent(new Event('rcx:unauthorized'))
  }
  if (!response.ok) {
    let detail
    try { detail = await response.json() } catch { detail = { detail: response.statusText } }
    throw new Error(detail?.detail?.error?.message || detail?.detail || `Request failed (${response.status})`)
  }
  return response.status === 204 ? null : response.json()
}

export const api = {
  async login(username, password) {
    if (USE_MOCK) {
      const role = username.startsWith('officer') ? 'officer' : username.startsWith('farmer') ? 'farmer' : 'buyer'
      const names = { officer: 'Arjun Singh', farmer: 'Gurpreet Singh', buyer: 'Neha Kapoor' }
      return {
        access_token: 'sample-demo-token',
        token_type: 'bearer',
        user: {
          id: role === 'farmer' ? 'U-FARM-0142' : role === 'buyer' ? 'U-BUY-012' : 'U-OFF-001',
          name: names[role],
          role,
          village_id: role === 'farmer' ? 'PB-SNG-0142' : null,
          buyer_id: role === 'buyer' ? 'B-012' : null,
          language: 'en',
        },
      }
    }
    const body = new URLSearchParams({ username, password })
    return request('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body })
  },
  me: () => request('/auth/me'),
  villages: (district) => request(`/villages${district ? `?district=${encodeURIComponent(district)}` : ''}`),
  village: (id) => request(`/villages/${id}`),
  forecast: (id) => request(`/villages/${id}/forecast`),
  decision: (id) => request(`/villages/${id}/decision`),
  matches: (params = {}) => {
    const qs = new URLSearchParams()
    if (params.status) qs.set('status', params.status)
    if (params.village_id) qs.set('village_id', params.village_id)
    return request(`/matches${qs.size ? `?${qs}` : ''}`)
  },
  burnEvents: () => request('/burn-events'),
  async simulateDecision(input) {
    if (USE_MOCK) return input
    throw new Error('POST /decisions/simulate is not available yet')
  },
  confirmMatch: async (matchId) => {
    if (USE_MOCK) return { match_id: matchId, status: 'CONFIRMED', sample: true }
    throw new Error('POST /matches/{id}/confirm is not available yet')
  },
  buyers: async () => {
    if (USE_MOCK) return [
      { id: 'B-012', name: 'GreenPellet Sangrur', type: 'PELLET' },
      { id: 'B-004', name: 'Tarn Taran Biogas', type: 'BIOGAS' },
    ]
  },
}

export async function apiList(type, district) {
  if (USE_MOCK) {
    if (type === 'villages') return mockVillages.filter(v => !district || v.district === district)
    if (type === 'matches') return mockMatches
    if (type === 'burn') return mockBurnEvents
  }
  if (type === 'villages') return api.villages(district)
  if (type === 'matches') return api.matches()
  if (type === 'burn') return api.burnEvents()
  return []
}
