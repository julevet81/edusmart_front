import { ApiError, apiRequest } from './api'

export const AUTH_ENDPOINTS = {
  login: '/auth/login',
  me: '/auth/me',
  logout: '/auth/logout',
  logoutAll: '/auth/logout-all',
  password: '/auth/password',
  refresh: '/auth/refresh',
  twoFactor: '/auth/two-factor',
  challenge: '/auth/two-factor/challenge',
  disable: '/auth/two-factor/disable',
  enable: '/auth/two-factor/enable',
  recoveryCodes: '/auth/two-factor/recovery-codes',
  setup: '/auth/two-factor/setup',
} as const

const TENANT_KEY = 'edusmart_tenant'
const TOKEN_KEY = 'edusmart_auth_token'
const REFRESH_KEY = 'edusmart_auth_refresh'
const CHALLENGE_KEY = 'edusmart_auth_challenge'
const DEMO_KEY = 'edusmart:v1:auth-security'

export const demoCredentials = { tenant: 'ibnkhaldoun', email: 'amina@ibnkhaldoun.dz', password: 'Admin2026!' }
const DEMO_CODE = '123456'

export const isDemoMode = () => !import.meta.env.VITE_API_URL?.startsWith('https://')

export function isDemoPasswordChanged() {
  try {
    const raw = localStorage.getItem(DEMO_KEY)
    return raw ? Boolean((JSON.parse(raw) as Partial<DemoAuth>).passwordChanged) : false
  } catch {
    return false
  }
}

export type AuthFailure =
  | 'invalid-credentials'
  | 'invalid-password'
  | 'invalid-code'
  | 'password-weak'
  | 'password-mismatch'
  | 'password-same'
  | 'already-enabled'
  | 'not-enabled'
  | 'expired-challenge'
  | 'required'
  | 'generic'

export class AuthApiError extends Error {
  constructor(public code: AuthFailure) {
    super(code)
  }
}

export type AuthSessionKind = 'laptop' | 'phone'
export type AuthSessionLocation = 'algeria'
export type AuthSessionMeta = 'activeNow' | 'lastActive'

export interface AuthSession {
  id: string
  kind: AuthSessionKind
  location: AuthSessionLocation
  meta: AuthSessionMeta
  current: boolean
}

export interface SecurityState {
  enabled: boolean
  sessions: AuthSession[]
}

export interface LoginResult {
  twoFactorRequired: boolean
  challenge?: string
}

export interface TwoFactorSetup {
  secret: string
  otpauthUrl?: string
}

export interface RecoveryCodesResult {
  codes: string[]
}

interface DemoAuth {
  email: string
  passwordHash: string
  passwordChanged: boolean
  twoFactorEnabled: boolean
  secret: string | null
  pendingSecret: string | null
  recoveryCodeHashes: string[]
  sessions: AuthSession[]
}

const defaultSessions = (): AuthSession[] => [
  { id: 'session-current', kind: 'laptop', location: 'algeria', meta: 'activeNow', current: true },
  { id: 'session-iphone', kind: 'phone', location: 'algeria', meta: 'lastActive', current: false },
]

export function getTenant() {
  return localStorage.getItem(TENANT_KEY) || ''
}

export function saveTenant(tenant: string) {
  localStorage.setItem(TENANT_KEY, tenant)
}

export function getToken() {
  return sessionStorage.getItem(TOKEN_KEY) || ''
}

export function saveToken(token: string) {
  sessionStorage.setItem(TOKEN_KEY, token)
}

export function getChallenge() {
  return sessionStorage.getItem(CHALLENGE_KEY) || ''
}

export function saveChallenge(challenge: string) {
  sessionStorage.setItem(CHALLENGE_KEY, challenge)
}

export function clearChallenge() {
  sessionStorage.removeItem(CHALLENGE_KEY)
}

function clearTokens() {
  sessionStorage.removeItem(TOKEN_KEY)
  sessionStorage.removeItem(REFRESH_KEY)
  clearChallenge()
}

function saveTokens(token: string, refreshToken?: string) {
  saveToken(token)
  if (refreshToken) sessionStorage.setItem(REFRESH_KEY, refreshToken)
  clearChallenge()
}

async function hashValue(value: string) {
  const normalized = value.trim()
  if (globalThis.crypto?.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(normalized))
    return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, '0')).join('')
  }
  let hash = 2166136261
  for (let index = 0; index < normalized.length; index += 1) {
    hash ^= normalized.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return `fnv-${(hash >>> 0).toString(16)}`
}

function randomBytes(length: number) {
  const bytes = new Uint8Array(length)
  if (typeof globalThis.crypto?.getRandomValues === 'function') crypto.getRandomValues(bytes)
  else for (let index = 0; index < length; index += 1) bytes[index] = Math.floor(Math.random() * 256)
  return bytes
}

function randomString(length: number, alphabet: string) {
  const bytes = randomBytes(length)
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join('')
}

function generateRecoveryCodes(count = 6) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return Array.from({ length: count }, () => `ES-${randomString(4, alphabet)}-${randomString(4, alphabet)}`)
}

function generateSecret() {
  return randomString(32, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567')
}

async function readDemo(): Promise<DemoAuth> {
  const raw = localStorage.getItem(DEMO_KEY)
  if (!raw) {
    const seed: DemoAuth = {
      email: demoCredentials.email,
      passwordHash: await hashValue(demoCredentials.password),
      passwordChanged: false,
      twoFactorEnabled: false,
      secret: null,
      pendingSecret: null,
      recoveryCodeHashes: [],
      sessions: defaultSessions(),
    }
    writeDemo(seed)
    return seed
  }
  try {
    const parsed = JSON.parse(raw) as Partial<DemoAuth>
    return {
      email: parsed.email || demoCredentials.email,
      passwordHash: parsed.passwordHash || await hashValue(demoCredentials.password),
      passwordChanged: Boolean(parsed.passwordChanged),
      twoFactorEnabled: Boolean(parsed.twoFactorEnabled),
      secret: parsed.secret ?? null,
      pendingSecret: parsed.pendingSecret ?? null,
      recoveryCodeHashes: Array.isArray(parsed.recoveryCodeHashes) ? parsed.recoveryCodeHashes : [],
      sessions: Array.isArray(parsed.sessions) && parsed.sessions.length ? parsed.sessions : defaultSessions(),
    }
  } catch {
    const seed: DemoAuth = {
      email: demoCredentials.email,
      passwordHash: await hashValue(demoCredentials.password),
      passwordChanged: false,
      twoFactorEnabled: false,
      secret: null,
      pendingSecret: null,
      recoveryCodeHashes: [],
      sessions: defaultSessions(),
    }
    writeDemo(seed)
    return seed
  }
}

function writeDemo(db: DemoAuth) {
  localStorage.setItem(DEMO_KEY, JSON.stringify(db))
}

async function assertPassword(db: DemoAuth, password: string, code: AuthFailure = 'invalid-password') {
  if (!password || await hashValue(password) !== db.passwordHash) throw new AuthApiError(code)
}

async function assertDemoCode(db: DemoAuth, code: string) {
  const value = code.trim()
  if (/^\d{6}$/.test(value)) {
    if (value === DEMO_CODE) return
    throw new AuthApiError('invalid-code')
  }
  const hash = await hashValue(value)
  const index = db.recoveryCodeHashes.indexOf(hash)
  if (index >= 0) {
    db.recoveryCodeHashes.splice(index, 1)
    writeDemo(db)
    return
  }
  throw new AuthApiError('invalid-code')
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? value as Record<string, unknown> : {}
}

function readString(sources: Record<string, unknown>[], ...keys: string[]) {
  for (const source of sources) {
    for (const key of keys) {
      const value = source[key]
      if (typeof value === 'string' && value.trim()) return value.trim()
    }
  }
  return ''
}

function readCodes(value: unknown) {
  const root = asRecord(value)
  const data = asRecord(root.data)
  for (const candidate of [root.recovery_codes, root.codes, data.recovery_codes, data.codes]) {
    if (Array.isArray(candidate)) return candidate.filter((code): code is string => typeof code === 'string' && code.trim().length > 0).map((code) => code.trim())
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim().split(/[\s,]+/).filter(Boolean)
  }
  return []
}

function mapApiError(error: unknown, fallback: AuthFailure): never {
  if (error instanceof AuthApiError) throw error
  if (error instanceof ApiError) {
    if (error.status === 401) throw new AuthApiError(fallback === 'generic' ? 'invalid-credentials' : fallback)
    const fields = Object.keys(error.problem.errors ?? {}).join(' ')
    if (/code|otp/i.test(fields)) throw new AuthApiError('invalid-code')
    if (/password/i.test(fields)) throw new AuthApiError('password-weak')
    throw new AuthApiError(fallback)
  }
  throw new AuthApiError('generic')
}

async function apiCall<T>(path: string, options: RequestInit = {}, fallback: AuthFailure = 'generic'): Promise<T> {
  if (isDemoMode()) throw new AuthApiError('generic')
  try {
    return await apiRequest<T>(path, {
      ...options,
      tenant: getTenant() || undefined,
      token: getToken() || undefined,
    })
  } catch (error) {
    mapApiError(error, fallback)
  }
}

function post<T>(path: string, body?: unknown, fallback: AuthFailure = 'generic') {
  return apiCall<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) }, fallback)
}

export async function login(input: { tenant: string; email: string; password: string }): Promise<LoginResult> {
  if (!input.tenant || !input.email || !input.password) throw new AuthApiError('required')
  saveTenant(input.tenant.trim())

  if (isDemoMode()) {
    const db = await readDemo()
    const validEmail = input.email.trim().toLowerCase() === db.email.toLowerCase()
    if (!validEmail || await hashValue(input.password) !== db.passwordHash) throw new AuthApiError('invalid-credentials')
    if (db.twoFactorEnabled) {
      const challenge = randomString(64, 'abcdef0123456789')
      saveChallenge(challenge)
      return { twoFactorRequired: true, challenge }
    }
    saveToken(`demo-${randomString(16, 'abcdef0123456789')}`)
    clearChallenge()
    return { twoFactorRequired: false }
  }

  const response = asRecord(await post<unknown>(AUTH_ENDPOINTS.login, {
    email: input.email.trim(),
    password: input.password,
    device_name: 'edusmart-web',
  }, 'invalid-credentials'))
  if (response.two_factor_required && response.challenge) {
    const challenge = String(response.challenge)
    saveChallenge(challenge)
    return { twoFactorRequired: true, challenge }
  }
  const token = readString([response], 'token', 'access_token')
  if (!token) throw new AuthApiError('generic')
  saveTokens(token, readString([response], 'refresh_token'))
  return { twoFactorRequired: false }
}

export async function verifyChallenge(input: { challenge: string; code: string }): Promise<void> {
  if (!input.challenge) throw new AuthApiError('expired-challenge')
  if (!input.code.trim()) throw new AuthApiError('required')

  if (isDemoMode()) {
    if (input.challenge !== getChallenge()) throw new AuthApiError('expired-challenge')
    const db = await readDemo()
    await assertDemoCode(db, input.code)
    saveTokens(`demo-${randomString(16, 'abcdef0123456789')}`)
    return
  }

  const response = asRecord(await post<unknown>(AUTH_ENDPOINTS.challenge, { challenge: input.challenge, code: input.code.trim() }, 'invalid-code'))
  const token = readString([response], 'token', 'access_token')
  if (!token) throw new AuthApiError('generic')
  saveTokens(token, readString([response], 'refresh_token'))
}

export async function getSecurityState(): Promise<SecurityState> {
  if (isDemoMode()) {
    const db = await readDemo()
    return { enabled: db.twoFactorEnabled, sessions: db.sessions.map((session) => ({ ...session })) }
  }
  const response = asRecord(await apiCall<unknown>(AUTH_ENDPOINTS.twoFactor, { method: 'GET' }))
  const data = asRecord(response.data)
  return {
    enabled: response.enabled === true || response.two_factor_enabled === true || data.enabled === true || data.two_factor_enabled === true,
    sessions: defaultSessions(),
  }
}

export async function setupTwoFactor(password: string): Promise<TwoFactorSetup> {
  if (!password) throw new AuthApiError('required')
  if (isDemoMode()) {
    const db = await readDemo()
    await assertPassword(db, password)
    if (db.twoFactorEnabled) throw new AuthApiError('already-enabled')
    const secret = generateSecret()
    db.pendingSecret = secret
    writeDemo(db)
    return { secret, otpauthUrl: `otpauth://totp/EduSmart?secret=${secret}&issuer=EduSmart` }
  }
  const response = asRecord(await post<unknown>(AUTH_ENDPOINTS.setup, { password }, 'invalid-password'))
  const data = asRecord(response.data)
  const secret = readString([response, data], 'secret', 'secret_key', 'otp_secret', 'secretKey')
  return {
    secret,
    otpauthUrl: readString([response, data], 'otpauth_url', 'qr_code', 'qr', 'uri'),
  }
}

export async function enableTwoFactor(code: string): Promise<RecoveryCodesResult> {
  if (!code.trim()) throw new AuthApiError('required')
  if (isDemoMode()) {
    const db = await readDemo()
    if (db.twoFactorEnabled) throw new AuthApiError('already-enabled')
    if (!db.pendingSecret) throw new AuthApiError('expired-challenge')
    await assertDemoCode(db, code)
    const codes = generateRecoveryCodes()
    db.twoFactorEnabled = true
    db.secret = db.pendingSecret
    db.pendingSecret = null
    db.recoveryCodeHashes = await Promise.all(codes.map((item) => hashValue(item)))
    writeDemo(db)
    return { codes }
  }
  const response = await post<unknown>(AUTH_ENDPOINTS.enable, { code: code.trim() }, 'invalid-code')
  return { codes: readCodes(response) }
}

export async function disableTwoFactor(password: string, code: string): Promise<void> {
  if (!password || !code.trim()) throw new AuthApiError('required')
  if (isDemoMode()) {
    const db = await readDemo()
    if (!db.twoFactorEnabled) throw new AuthApiError('not-enabled')
    await assertPassword(db, password)
    await assertDemoCode(db, code)
    db.twoFactorEnabled = false
    db.secret = null
    db.pendingSecret = null
    db.recoveryCodeHashes = []
    writeDemo(db)
    return
  }
  await post<void>(AUTH_ENDPOINTS.disable, { password, code: code.trim() }, 'invalid-password')
}

export async function regenerateRecoveryCodes(password: string, code: string): Promise<RecoveryCodesResult> {
  if (!password || !code.trim()) throw new AuthApiError('required')
  if (isDemoMode()) {
    const db = await readDemo()
    if (!db.twoFactorEnabled) throw new AuthApiError('not-enabled')
    await assertPassword(db, password)
    await assertDemoCode(db, code)
    const codes = generateRecoveryCodes()
    db.recoveryCodeHashes = await Promise.all(codes.map((item) => hashValue(item)))
    writeDemo(db)
    return { codes }
  }
  const response = await post<unknown>(AUTH_ENDPOINTS.recoveryCodes, { password, code: code.trim() }, 'invalid-password')
  return { codes: readCodes(response) }
}

export async function changePassword(input: { currentPassword: string; newPassword: string }): Promise<void> {
  if (!input.currentPassword || !input.newPassword) throw new AuthApiError('required')
  if (input.currentPassword === input.newPassword) throw new AuthApiError('password-same')
  if (input.newPassword.length < 8) throw new AuthApiError('password-weak')
  if (isDemoMode()) {
    const db = await readDemo()
    await assertPassword(db, input.currentPassword)
    db.passwordHash = await hashValue(input.newPassword)
    db.passwordChanged = true
    db.sessions = db.sessions.filter((session) => session.current)
    writeDemo(db)
    return
  }
  await post<void>(AUTH_ENDPOINTS.password, { current_password: input.currentPassword, password: input.newPassword }, 'invalid-password')
}

export async function logoutAll(): Promise<void> {
  if (isDemoMode()) {
    const db = await readDemo()
    db.sessions = db.sessions.filter((session) => session.current)
    writeDemo(db)
    return
  }
  await post<void>(AUTH_ENDPOINTS.logoutAll, undefined)
}

export async function logout(): Promise<void> {
  if (!isDemoMode()) {
    try {
      await post<void>(AUTH_ENDPOINTS.logout)
    } catch {
      /* local sign-out still applies when the API is unreachable */
    }
  }
  clearTokens()
}
