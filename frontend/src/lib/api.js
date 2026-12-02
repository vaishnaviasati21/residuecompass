import {
  mockVillages,
  mockMatches,
  mockBurnEvents,
  mockBuyers,
  mockForecastFor,
  mockDecisionFor,
} from './mock.js'

export const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/v1'
export const USE_MOCK_FILL = String(import.meta.env.VITE_USE_MOCK_FILL ?? 'true') !== 'false'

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
    try {
      detail = await response.json()
    } catch {
      detail = { detail: response.statusText }
    }
    throw new Error(
      detail?.detail?.error?.message || detail?.detail || `Request failed (${response.status})`
    )
  }
  return response.status === 204 ? null : response.json()
}

export const api = {
  health: () => request('/health'),

  async login(username, password) {
    const body = new URLSearchParams({ username, password })
    try {
      return await request('/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      })
    } catch (err) {
      // Only fall back to demo offline login if network itself is unreachable AND mock fill is enabled
      if (USE_MOCK_FILL && err instanceof TypeError) {
        const lower = String(username || '').toLowerCase()
        const role = lower.includes('farmer')
          ? 'farmer'
          : lower.includes('buyer')
            ? 'buyer'
            : 'officer'
        const names = { officer: 'Arjun Singh', farmer: 'Gurpreet Singh', buyer: 'Verbio India Biogas' }
        return {
          access_token: 'sample-offline-token',
          token_type: 'bearer',
          user: {
            id: role === 'farmer' ? 'U-FARM-0142' : role === 'buyer' ? 'U-BUY-012' : 'U-OFF-001',
            name: names[role],
            role,
            village_id: role === 'farmer' ? 'PB-SNG-0142' : null,
            buyer_id: role === 'buyer' ? 'B-012' : null,
            language: 'en',
          },
          _sample: true,
        }
      }
      throw err
    }
  },

  me: () => request('/auth/me'),

  async villages(district) {
    let live = []
    let hasLive = false
    try {
      live = await request(`/villages${district ? `?district=${encodeURIComponent(district)}` : ''}`)
      hasLive = true
    } catch {
      if (!USE_MOCK_FILL) throw new Error('Unable to load villages')
    }
    if (!USE_MOCK_FILL) return { items: live, hasMock: false }

    const liveIds = new Set(live.map((v) => v.village_id))
    const fill = mockVillages
      .filter((v) => !liveIds.has(v.village_id) && (!district || v.district === district))
      .map((v) => ({ ...v, _sample: true }))
    return { items: [...live, ...fill], hasMock: fill.length > 0 || !hasLive }
  },

  async village(id) {
    try {
      return await request(`/villages/${id}`)
    } catch {
      if (!USE_MOCK_FILL) throw new Error('Village not found')
      const found = mockVillages.find((v) => v.village_id === id) || mockVillages[0]
      return { ...found, _sample: true }
    }
  },

  async forecast(id) {
    try {
      return await request(`/villages/${id}/forecast`)
    } catch {
      if (!USE_MOCK_FILL) throw new Error('Forecast not available')
      const v = mockVillages.find((x) => x.village_id === id)
      return { ...mockForecastFor(v), _sample: true }
    }
  },

  async decision(id) {
    try {
      return await request(`/villages/${id}/decision`)
    } catch {
      if (!USE_MOCK_FILL) throw new Error('Decision not available')
      return { ...mockDecisionFor(id), _sample: true }
    }
  },

  async matches(params = {}) {
    let live = []
    let hasLive = false
    try {
      const qs = new URLSearchParams()
      if (params.status) qs.set('status', params.status)
      if (params.village_id) qs.set('village_id', params.village_id)
      live = await request(`/matches${qs.size ? `?${qs}` : ''}`)
      hasLive = true
    } catch {
      if (!USE_MOCK_FILL) throw new Error('Unable to load matches')
    }
    if (!USE_MOCK_FILL) return { items: live, hasMock: false }

    const liveIds = new Set(live.map((m) => m.match_id))
    const fill = mockMatches
      .filter((m) => {
        if (liveIds.has(m.match_id)) return false
        if (params.status && m.status !== params.status) return false
        if (params.village_id && m.village_id !== params.village_id) return false
        return true
      })
      .map((m) => ({ ...m, _sample: true }))
    return { items: [...live, ...fill], hasMock: fill.length > 0 || !hasLive }
  },

  async burnEvents() {
    let live = []
    let hasLive = false
    try {
      live = await request('/burn-events')
      hasLive = true
    } catch {
      if (!USE_MOCK_FILL) throw new Error('Unable to load burn events')
    }
    if (!USE_MOCK_FILL) return { items: live, hasMock: false }

    const liveIds = new Set(live.map((b) => b.event_id))
    const fill = mockBurnEvents
      .filter((b) => !liveIds.has(b.event_id))
      .map((b) => ({ ...b, _sample: true }))
    return { items: [...live, ...fill], hasMock: fill.length > 0 || !hasLive }
  },

  async buyers() {
    // Buyers list is not exposed as a standalone backend endpoint; served from sample registry
    return { items: mockBuyers.map((b) => ({ ...b, _sample: true })), hasMock: true }
  },

  async confirmMatch(matchId) {
    try {
      return await request(`/matches/${matchId}/confirm`, { method: 'POST' })
    } catch {
      if (USE_MOCK_FILL) return { match_id: matchId, status: 'CONFIRMED', _sample: true }
      throw new Error('Unable to confirm match')
    }
  },
}
