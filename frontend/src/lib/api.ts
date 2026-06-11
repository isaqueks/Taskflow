import axios, { AxiosError } from 'axios'

export const TOKEN_KEY = 'taskflow_token'
export const USER_KEY = 'taskflow_user'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:3001',
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    const status = error.response?.status
    const url = error.config?.url ?? ''
    // Never hijack auth requests (login/register must surface their own errors)
    // and never redirect when we're already on the login page.
    const isAuthRequest = url.startsWith('/auth/login') || url.startsWith('/auth/register')
    const isOnLoginPage = window.location.pathname === '/login'
    if (status === 401 && !isAuthRequest && !isOnLoginPage) {
      localStorage.removeItem(TOKEN_KEY)
      localStorage.removeItem(USER_KEY)
      window.location.href = '/login'
    }
    return Promise.reject(error)
  },
)

interface NestError {
  statusCode?: number
  message?: string | string[]
  error?: string
}

/** Extracts a friendly pt-BR message from a NestJS error response. */
export function getApiErrorMessage(error: unknown, fallback = 'Algo deu errado. Tente novamente.'): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as NestError | undefined
    if (data?.message) {
      return Array.isArray(data.message) ? data.message[0] : data.message
    }
    if (error.code === 'ERR_NETWORK') {
      return 'Não foi possível conectar ao servidor. Verifique sua conexão.'
    }
  }
  return fallback
}
