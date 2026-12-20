export interface ProblemDetails {
  type?: string
  title: string
  status?: number
  detail?: string
  errors?: Record<string, string[]>
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public problem: ProblemDetails,
  ) {
    super(problem.detail || problem.title)
  }
}

const apiUrl = import.meta.env.VITE_API_URL

export function formatMoney(centimes: number, locale = 'fr-DZ') {
  return `${new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(centimes / 100)} د.ج`
}

export function formatScore(hundredths: number, locale = 'fr-DZ') {
  return new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(hundredths / 100)
}

type ApiOptions = RequestInit & {
  tenant?: string
  token?: string
  onUnauthorized?: () => Promise<string | null>
}

export async function apiRequest<T>(path: string, options: ApiOptions = {}, refreshed = false): Promise<T> {
  if (!apiUrl?.startsWith('https://')) {
    throw new Error('VITE_API_URL must be configured with HTTPS')
  }

  const { tenant, token, onUnauthorized, headers, ...requestOptions } = options
  const platformRequest = path.startsWith('/platform/') || path.startsWith('/api/v1/platform/')
  const response = await fetch(`${apiUrl}${path}`, {
    ...requestOptions,
    credentials: 'omit',
    headers: {
      Accept: 'application/json, application/problem+json',
      ...(requestOptions.body ? { 'Content-Type': 'application/json' } : {}),
      ...(!platformRequest && tenant ? { 'X-Tenant': tenant } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
  })

  if (response.status === 401 && onUnauthorized && !refreshed) {
    const nextToken = await onUnauthorized()
    if (nextToken) return apiRequest<T>(path, { ...options, token: nextToken }, true)
  }

  if (!response.ok) {
    const fallback: ProblemDetails = { title: response.statusText || 'Request failed', status: response.status }
    const problem = await response.json().catch(() => fallback) as ProblemDetails
    throw new ApiError(response.status, problem)
  }

  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}
