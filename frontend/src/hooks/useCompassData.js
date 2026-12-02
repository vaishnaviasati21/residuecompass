import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api.js'

export function useVillages(district = '') {
  return useQuery({
    queryKey: ['villages', district],
    queryFn: () => api.villages(district),
    staleTime: 60_000,
  })
}

export function useVillage(villageId) {
  return useQuery({
    queryKey: ['village', villageId],
    queryFn: () => api.village(villageId),
    enabled: Boolean(villageId),
    staleTime: 60_000,
  })
}

export function useForecast(villageId) {
  return useQuery({
    queryKey: ['forecast', villageId],
    queryFn: () => api.forecast(villageId),
    enabled: Boolean(villageId),
    staleTime: 60_000,
  })
}

export function useDecision(villageId) {
  return useQuery({
    queryKey: ['decision', villageId],
    queryFn: () => api.decision(villageId),
    enabled: Boolean(villageId),
    staleTime: 60_000,
  })
}

export function useMatches(params = {}) {
  return useQuery({
    queryKey: ['matches', params],
    queryFn: () => api.matches(params),
    staleTime: 30_000,
  })
}

export function useBurnEvents() {
  return useQuery({
    queryKey: ['burn-events'],
    queryFn: () => api.burnEvents(),
    staleTime: 30_000,
  })
}

export function useBuyers() {
  return useQuery({
    queryKey: ['buyers'],
    queryFn: () => api.buyers(),
    staleTime: 120_000,
  })
}
