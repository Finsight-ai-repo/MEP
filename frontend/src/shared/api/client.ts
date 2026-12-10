import axios from 'axios'

export const BASE_URL = import.meta.env.VITE_API_URL ?? '/api/v1'

/**
 * Auth-free API client.
 * All requests go to the backend via the Vite dev proxy (/api → localhost:3000).
 * No tokens, no interceptors — backend accepts all requests as guest/admin.
 */
export const apiClient = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 30_000,
})
