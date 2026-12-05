const _rawApiBase = (import.meta.env.VITE_API_BASE_URL || '/api/v1').trim()
export const API_BASE = _rawApiBase.replace(/\/+$/, '') || '/api/v1'
export const USE_MOCK_FILL = String(import.meta.env.VITE_USE_MOCK_FILL ?? 'false').toLowerCase() === 'true'
export const SHOW_API_HINTS = String(import.meta.env.VITE_SHOW_API_HINTS ?? 'false').toLowerCase() === 'true'

const ACCESS_KEY = 'sunehri_access_token'
const REFRESH_KEY = 'sunehri_refresh_token'
const USER_KEY = 'sunehri_user'

export const getAccessToken = () => localStorage.getItem(ACCESS_KEY)
export const getRefreshToken = () => localStorage.getItem(REFRESH_KEY)

export function saveTokens(accessToken, refreshToken) {
  if (accessToken) localStorage.setItem(ACCESS_KEY, accessToken)
  if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken)
}

export function clearSessionStorage() {
  localStorage.removeItem(ACCESS_KEY)
  localStorage.removeItem(REFRESH_KEY)
  localStorage.removeItem(USER_KEY)
}

export class ApiError extends Error {
  constructor(message, status, code = 'API_ERROR', field = null) {
    super(message)
    this.status = status
    this.code = code
    this.field = field
  }
}

let refreshPromise = null

async function tryRefreshToken() {
  const refresh = getRefreshToken()
  if (!refresh) return false
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ refresh_token: refresh }),
    })
      .then(async (res) => {
        if (!res.ok) return false
        const data = await res.json()
        saveTokens(data.access_token, data.refresh_token)
        return true
      })
      .catch(() => false)
      .finally(() => {
        refreshPromise = null
      })
  }
  return refreshPromise
}

async function request(path, options = {}, { retryOn401 = true, authRequired = true } = {}) {
  const headers = { Accept: 'application/json', ...(options.headers || {}) }
  const tok = getAccessToken()
  if (authRequired && tok) {
    headers.Authorization = `Bearer ${tok}`
  }

  let response
  try {
    response = await fetch(`${API_BASE}${path}`, { ...options, headers })
  } catch {
    throw new ApiError('NETWORK_ERROR', 0, 'NETWORK_ERROR')
  }

  if (response.status === 401 && retryOn401 && authRequired) {
    const refreshed = await tryRefreshToken()
    if (refreshed) {
      return request(path, options, { retryOn401: false, authRequired })
    }
    clearSessionStorage()
    window.dispatchEvent(new Event('sunehri:unauthorized'))
  }

  if (!response.ok) {
    let payload = null
    try {
      payload = await response.json()
    } catch {
      payload = null
    }
    const errObj = payload?.detail?.error
    const pydanticMsg = Array.isArray(payload?.detail)
      ? payload.detail.map((d) => d.msg).filter(Boolean).join('; ')
      : null
    const msg =
      errObj?.message ||
      pydanticMsg ||
      (typeof payload?.detail === 'string' ? payload.detail : null) ||
      response.statusText ||
      `Request failed (${response.status})`
    throw new ApiError(msg, response.status, errObj?.code || `HTTP_${response.status}`, errObj?.field || null)
  }

  if (response.status === 204) return null
  return response.json()
}

function qs(params) {
  const sp = new URLSearchParams()
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') {
      sp.set(k, String(v))
    }
  })
  const str = sp.toString()
  return str ? `?${str}` : ''
}

export const api = {
  health: () => request('/health', {}, { authRequired: false, retryOn401: false }),
  ready: () => request('/ready', {}, { authRequired: false, retryOn401: false }),
  provenance: () => request('/meta/provenance', {}, { authRequired: false, retryOn401: false }),

  // Auth
  login: (username, password) =>
    request(
      '/auth/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      },
      { authRequired: false, retryOn401: false }
    ),
  me: () => request('/auth/me'),
  logout: () =>
    request(
      '/auth/logout',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: getRefreshToken() }),
      },
      { retryOn401: false }
    ),
  requestOtp: (phone) =>
    request(
      '/auth/otp/request',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      },
      { authRequired: false, retryOn401: false }
    ),
  verifyOtp: (phone, code) =>
    request(
      '/auth/otp/verify',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, code }),
      },
      { authRequired: false, retryOn401: false }
    ),
  createInvite: (payload) =>
    request('/auth/invites', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  registerUser: (payload) =>
    request('/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  registerInvite: (payload) =>
    request(
      '/auth/register-invite',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
      { authRequired: false, retryOn401: false }
    ),

  // Dashboard
  dashboardSummary: (params) => request(`/dashboard/summary${qs(params)}`),
  harvestTimeline: () => request('/dashboard/harvest-timeline'),

  // Villages & Intelligence
  villages: (params) => request(`/villages${qs(params)}`),
  villagesGeoJson: (params) => request(`/villages/geojson${qs(params)}`),
  village: (id, params) => request(`/villages/${encodeURIComponent(id)}${qs(params)}`),
  ndviSeries: (id) => request(`/villages/${encodeURIComponent(id)}/ndvi-series`),
  weatherSeries: (id) => request(`/villages/${encodeURIComponent(id)}/weather-series`),
  forecast: (id, params) => request(`/villages/${encodeURIComponent(id)}/forecast${qs(params)}`),

  // Decisions & What-If
  decision: (id) => request(`/villages/${encodeURIComponent(id)}/decision`),
  simulateDecision: (villageId, assumptions) =>
    request(`/decisions/simulate${qs({ village_id: villageId })}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(assumptions),
    }),

  // Matches & Buyers
  matches: (params) => request(`/matches${qs(params)}`),
  matchesSummary: () => request('/matches/summary'),
  confirmMatch: (matchId) => request(`/matches/${encodeURIComponent(matchId)}/confirm`, { method: 'POST' }),
  cancelMatch: (matchId) => request(`/matches/${encodeURIComponent(matchId)}/cancel`, { method: 'POST' }),
  updateMatchStage: (matchId, fulfilment_stage) =>
    request(`/matches/${encodeURIComponent(matchId)}/stage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fulfilment_stage }),
    }),
  buyers: (params) => request(`/buyers${qs(params)}`),
  buyer: (id) => request(`/buyers/${encodeURIComponent(id)}`),
  buyersCapacity: () => request('/buyers/capacity'),

  // Burn events
  burnEvents: (params) => request(`/burn-events${qs(params)}`),
  burnSummary: (params) => request(`/burn-events/summary${qs(params)}`),
  reviewBurnEvent: (eventId, review_status, review_notes) =>
    request(`/burn-events/${encodeURIComponent(eventId)}/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ review_status, review_notes: review_notes || null }),
    }),

  // Notifications & Jobs & Demo
  notifications: (params) => request(`/notifications${qs(params)}`),
  sendNotification: (payload) =>
    request('/notifications/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  runJob: (job, village_id = null) =>
    request('/jobs/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ job, village_id }),
    }),
  jobStatus: (runId) => request(`/jobs/${encodeURIComponent(runId)}`),
  demoRun: (village_id) => request(`/demo/run${qs({ village_id })}`, { method: 'POST' }),
  demoReset: () => request('/demo/reset', { method: 'POST' }),
}
