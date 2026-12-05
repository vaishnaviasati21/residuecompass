import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api.js'
import { useDate } from '../context/DateContext.jsx'

export function useDashboardSummary(options = {}) {
  const { selectedDate } = useDate()
  return useQuery({
    queryKey: ['dashboard-summary', selectedDate],
    queryFn: () => api.dashboardSummary({ as_of: selectedDate }),
    ...options,
  })
}

export function useVillages(params = {}, options = {}) {
  const { selectedDate } = useDate()
  return useQuery({
    queryKey: ['villages', params, selectedDate],
    queryFn: () => api.villages({ ...params, as_of: selectedDate }),
    ...options,
  })
}

export function useVillagesGeoJson(params = {}, options = {}) {
  const { selectedDate } = useDate()
  return useQuery({
    queryKey: ['villages-geojson', params, selectedDate],
    queryFn: () => api.villagesGeoJson({ ...params, as_of: selectedDate }),
    ...options,
  })
}

export function useVillageDetail(villageId, options = {}) {
  const { selectedDate } = useDate()
  return useQuery({
    queryKey: ['village', villageId, selectedDate],
    queryFn: () => api.village(villageId, { as_of: selectedDate }),
    enabled: Boolean(villageId),
    ...options,
  })
}

export function useVillageForecast(villageId, options = {}) {
  const { selectedDate } = useDate()
  return useQuery({
    queryKey: ['forecast', villageId, selectedDate],
    queryFn: () => api.forecast(villageId, { as_of: selectedDate }),
    enabled: Boolean(villageId),
    ...options,
  })
}

export function useBurnEvents(params = {}, options = {}) {
  const { selectedDate } = useDate()
  return useQuery({
    queryKey: ['burn-events', params, selectedDate],
    queryFn: () => api.burnEvents({ ...params, as_of: selectedDate }),
    ...options,
  })
}

export function useBurnSummary(params = {}, options = {}) {
  const { selectedDate } = useDate()
  return useQuery({
    queryKey: ['burn-summary', params, selectedDate],
    queryFn: () => api.burnSummary({ ...params, as_of: selectedDate }),
    ...options,
  })
}

export function useMatches(params = {}, options = {}) {
  const { selectedDate } = useDate()
  return useQuery({
    queryKey: ['matches', params, selectedDate],
    queryFn: () => api.matches({ ...params, as_of: selectedDate }),
    ...options,
  })
}
