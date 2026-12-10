import axios from 'axios'

export const USE_MOCK_API = import.meta.env.VITE_USE_MOCK !== 'false'

export const httpClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json'
  }
})

httpClient.interceptors.request.use((config) => {
  const token = window.localStorage.getItem('grain_safe_v1_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})
