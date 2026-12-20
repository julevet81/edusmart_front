import { ApiError, apiRequest } from './api'

export type PlatformLocale = 'ar' | 'fr' | 'en'

export type LocalizedName = Record<PlatformLocale, string>

export interface PlatformAdmin {
  id: string
  name: string
  email: string
  role: 'platform-admin' | 'platform-support'
  permissions: string[]
}

export interface LoginChallenge {
  challengeToken: string
  expiresAt: number
  email: string
  method: 'totp'
}

export interface PlatformAuthSession {
  accessToken: string
  refreshToken?: string
  admin: PlatformAdmin
  expiresAt: number
}

export interface TenantOwner {
  name: string
  email: string
  temporaryPassword?: string
}

export type TenantStatus = 'active' | 'suspended'

export interface Tenant {
  id: string
  name: string
  slug: string
  planId: string
  status: TenantStatus
  owner: TenantOwner
  students: number
  createdAt: string
  currentPeriod: string
  lastPaymentAt?: string
}

export interface Plan {
  id: string
  code: string
  name: LocalizedName
  monthlyPrice: number
  studentLimit: number
  features: string[]
  active: boolean
}

export type SubscriptionPeriodStatus = 'paid' | 'due' | 'void'

export interface SubscriptionPeriod {
  id: string
  tenantId: string
  label: string
  amount: number
  dueDate: string
  status: SubscriptionPeriodStatus
  paidAt?: string
  voidedAt?: string
  voidReason?: string
}

export type PaymentMethod = 'card' | 'transfer' | 'cash'

export interface SubscriptionPayment {
  id: string
  tenantId: string
  periodId: string
  amount: number
  method: PaymentMethod
  reference: string
  paidAt: string
  status: 'recorded' | 'void'
}

export interface SupportSession {
  id: string
  tenantId: string
  tenantName: string
  supportAdmin: string
  reason: string
  writeAccess: boolean
  startedAt: string
  expiresAt: number
  endedAt?: string
  status: 'active' | 'ended' | 'expired'
}

export interface CreateTenantInput {
  name: string
  slug: string
  planId: string
  ownerName: string
  ownerEmail: string
  periodLabel: string
}

export interface CreatePlanInput extends Omit<Plan, 'id'> {}

export interface RecordPaymentInput {
  tenantId: string
  periodId: string
  amount: number
  method: PaymentMethod
  reference: string
  paidAt: string
}

export interface StartSupportInput {
  tenantId: string
  reason: string
  writeAccess: boolean
  durationMinutes: number
}

/**
 * Platform endpoints aligned to "EduSmart — الـ API.yml" (platform section).
 * Keep these paths/methods in sync with that file before real integration.
 */
export const PLATFORM_ENDPOINTS = {
  login: '/api/v1/platform/auth/login',
  twoFactorChallenge: '/api/v1/platform/auth/two-factor/challenge',
  logout: '/api/v1/platform/auth/logout',
  logoutAll: '/api/v1/platform/auth/logout-all',
  me: '/api/v1/platform/auth/me',
  password: '/api/v1/platform/auth/password',
  refresh: '/api/v1/platform/auth/refresh',
  twoFactor: '/api/v1/platform/auth/two-factor',
  twoFactorDisable: '/api/v1/platform/auth/two-factor/disable',
  twoFactorEnable: '/api/v1/platform/auth/two-factor/enable',
  twoFactorRecoveryCodes: '/api/v1/platform/auth/two-factor/recovery-codes',
  twoFactorSetup: '/api/v1/platform/auth/two-factor/setup',
  tenants: '/api/v1/platform/tenants',
  tenant: (tenant: string) => `/api/v1/platform/tenants/${tenant}`,
  plans: '/api/v1/platform/plans',
  plan: (id: string) => `/api/v1/platform/plans/${id}`,
  tenantSubscription: (tenant: string) => `/api/v1/platform/tenants/${tenant}/subscription`,
  tenantSubscriptions: (tenant: string) => `/api/v1/platform/tenants/${tenant}/subscriptions`,
  tenantSubscriptionVoid: (tenant: string, id: string) => `/api/v1/platform/tenants/${tenant}/subscriptions/${id}/void`,
  tenantImpersonate: (tenant: string) => `/api/v1/platform/tenants/${tenant}/impersonate`,
  tenantImpersonations: (tenant: string) => `/api/v1/platform/tenants/${tenant}/impersonations`,
  tenantImpersonationRevoke: (tenant: string, id: string) => `/api/v1/platform/tenants/${tenant}/impersonations/${id}/revoke`,
} as const

export const SUPPORT_RESTRICTED_ACTIONS = [
  'password.change',
  'password.reset',
  '2fa.manage',
  '2fa.reset',
  'accounts.manage',
  'roles.manage',
  'messaging.access',
  'messaging.send',
] as const

export type SupportAction = (typeof SUPPORT_RESTRICTED_ACTIONS)[number] | 'support.note' | 'academic.view' | 'finance.view'

export function isSupportActionAllowed(session: SupportSession | null, action: SupportAction): boolean {
  if (!session || session.status !== 'active') return true
  return !(SUPPORT_RESTRICTED_ACTIONS as readonly string[]).includes(action)
}

export function assertSupportActionAllowed(session: SupportSession | null, action: SupportAction) {
  if (!isSupportActionAllowed(session, action)) {
    throw new ApiError(403, {
      title: 'Support access restriction',
      detail: `Support sessions cannot perform ${action}.`,
    })
  }
}

const TOKEN_KEY = 'edusmart_platform_token'
const ADMIN_KEY = 'edusmart_platform_admin'
const SUPPORT_KEY = 'edusmart_platform_support'
const DEMO_DB_KEY = 'edusmart_platform_demo_v1'

export function getAccessToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY)
}

export function getCachedAdmin(): PlatformAdmin | null {
  const raw = sessionStorage.getItem(ADMIN_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as PlatformAdmin
  } catch {
    return null
  }
}

export function saveAuthSession(session: PlatformAuthSession) {
  sessionStorage.setItem(TOKEN_KEY, session.accessToken)
  sessionStorage.setItem(ADMIN_KEY, JSON.stringify(session.admin))
}

export function clearAuthSession() {
  sessionStorage.removeItem(TOKEN_KEY)
  sessionStorage.removeItem(ADMIN_KEY)
}

export function getActiveSupportSession(): SupportSession | null {
  const raw = sessionStorage.getItem(SUPPORT_KEY)
  if (!raw) return null
  try {
    const session = JSON.parse(raw) as SupportSession
    return session.status === 'active' ? session : null
  } catch {
    return null
  }
}

export function saveActiveSupportSession(session: SupportSession | null) {
  if (session && session.status === 'active') sessionStorage.setItem(SUPPORT_KEY, JSON.stringify(session))
  else sessionStorage.removeItem(SUPPORT_KEY)
}

function demoId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`
}

function demoNow() {
  return new Date().toISOString()
}

function isoDate(daysFromNow: number) {
  const date = new Date()
  date.setDate(date.getDate() + daysFromNow)
  return date.toISOString().slice(0, 10)
}

interface DemoDb {
  plans: Plan[]
  tenants: Tenant[]
  periods: SubscriptionPeriod[]
  payments: SubscriptionPayment[]
  supportSessions: SupportSession[]
}

function seedDb(): DemoDb {
  const plans: Plan[] = [
    { id: 'pl-1', code: 'STARTER', name: { ar: 'الانطلاقة', fr: 'Démarrage', en: 'Starter' }, monthlyPrice: 490000, studentLimit: 150, features: ['Students', 'Attendance', 'Report cards'], active: true },
    { id: 'pl-2', code: 'PRO', name: { ar: 'الاحترافي', fr: 'Professionnel', en: 'Professional' }, monthlyPrice: 990000, studentLimit: 600, features: ['Starter', 'Finance', 'Messaging', 'Accounting'], active: true },
    { id: 'pl-3', code: 'CAMPUS', name: { ar: 'الحرم', fr: 'Campus', en: 'Campus' }, monthlyPrice: 1990000, studentLimit: 3000, features: ['Professional', 'Multi-campus', 'API', 'Priority support'], active: true },
    { id: 'pl-4', code: 'LEGACY', name: { ar: 'قديم', fr: 'Ancien', en: 'Legacy' }, monthlyPrice: 290000, studentLimit: 80, features: ['Students'], active: false },
  ]
  const tenants: Tenant[] = [
    { id: 'tn-1', name: 'ثانوية ابن خلدون', slug: 'ibnkhaldoun', planId: 'pl-2', status: 'active', owner: { name: 'أمينة بوعلام', email: 'amina@ibnkhaldoun.dz' }, students: 624, createdAt: '2025-09-12T08:20:00.000Z', currentPeriod: '2026-11', lastPaymentAt: '2026-11-03T10:12:00.000Z' },
    { id: 'tn-2', name: 'مدرسة النخبة', slug: 'nokhba', planId: 'pl-1', status: 'active', owner: { name: 'كريم شريف', email: 'karim@nokhba.dz' }, students: 212, createdAt: '2026-01-18T09:00:00.000Z', currentPeriod: '2026-11', lastPaymentAt: '2026-11-01T14:40:00.000Z' },
    { id: 'tn-3', name: 'مجمع الأفق', slug: 'horizon', planId: 'pl-3', status: 'suspended', owner: { name: 'سمير منصور', email: 'samira@horizon.dz' }, students: 1180, createdAt: '2024-06-05T11:30:00.000Z', currentPeriod: '2026-10', lastPaymentAt: '2026-10-02T08:15:00.000Z' },
    { id: 'tn-4', name: 'ثانوية المستقبل', slug: 'mustaqbal', planId: 'pl-2', status: 'active', owner: { name: 'يوسف شامي', email: 'youssef@mustaqbal.dz' }, students: 438, createdAt: '2025-02-22T13:45:00.000Z', currentPeriod: '2026-11', lastPaymentAt: '2026-11-05T16:20:00.000Z' },
  ]
  const periods: SubscriptionPeriod[] = [
    { id: 'pd-1', tenantId: 'tn-1', label: '2026-11', amount: 990000, dueDate: isoDate(9), status: 'paid', paidAt: '2026-11-03T10:12:00.000Z' },
    { id: 'pd-2', tenantId: 'tn-1', label: '2026-10', amount: 990000, dueDate: isoDate(-21), status: 'paid', paidAt: '2026-10-02T09:00:00.000Z' },
    { id: 'pd-3', tenantId: 'tn-2', label: '2026-11', amount: 490000, dueDate: isoDate(9), status: 'paid', paidAt: '2026-11-01T14:40:00.000Z' },
    { id: 'pd-4', tenantId: 'tn-3', label: '2026-10', amount: 1990000, dueDate: isoDate(-21), status: 'due' },
    { id: 'pd-5', tenantId: 'tn-4', label: '2026-11', amount: 990000, dueDate: isoDate(9), status: 'paid', paidAt: '2026-11-05T16:20:00.000Z' },
  ]
  const payments: SubscriptionPayment[] = [
    { id: 'pay-1', tenantId: 'tn-1', periodId: 'pd-1', amount: 990000, method: 'transfer', reference: 'TRF-26110301', paidAt: '2026-11-03T10:12:00.000Z', status: 'recorded' },
    { id: 'pay-2', tenantId: 'tn-1', periodId: 'pd-2', amount: 990000, method: 'card', reference: 'CARD-26100218', paidAt: '2026-10-02T09:00:00.000Z', status: 'recorded' },
    { id: 'pay-3', tenantId: 'tn-2', periodId: 'pd-3', amount: 490000, method: 'cash', reference: 'CASH-26110107', paidAt: '2026-11-01T14:40:00.000Z', status: 'recorded' },
    { id: 'pay-4', tenantId: 'tn-4', periodId: 'pd-5', amount: 990000, method: 'transfer', reference: 'TRF-26110542', paidAt: '2026-11-05T16:20:00.000Z', status: 'recorded' },
  ]
  const supportSessions: SupportSession[] = [
    { id: 'sup-1', tenantId: 'tn-1', tenantName: 'ثانوية ابن خلدون', supportAdmin: 'Sara Haddad', reason: 'Investigate billing allocation mismatch', writeAccess: false, startedAt: '2026-11-29T15:10:00.000Z', expiresAt: Date.now() - 86_400_000, endedAt: '2026-11-29T15:35:00.000Z', status: 'ended' },
  ]
  return { plans, tenants, periods, payments, supportSessions }
}

function readDb(): DemoDb {
  const raw = localStorage.getItem(DEMO_DB_KEY)
  if (!raw) {
    const db = seedDb()
    writeDb(db)
    return db
  }
  try {
    return JSON.parse(raw) as DemoDb
  } catch {
    const db = seedDb()
    writeDb(db)
    return db
  }
}

function writeDb(db: DemoDb) {
  localStorage.setItem(DEMO_DB_KEY, JSON.stringify(db))
}

function problem(status: number, title: string, detail?: string): never {
  throw new ApiError(status, { title, status, detail })
}

function requireBody<T>(body: unknown): T {
  if (!body || typeof body !== 'object') problem(400, 'Invalid request', 'A JSON body is required.')
  return body as T
}

const DEMO = !import.meta.env.VITE_API_URL?.startsWith('https://')

async function demoRequest<T>(path: string, method: string, body: unknown): Promise<T> {
  const db = readDb()

  if (path === PLATFORM_ENDPOINTS.login && method === 'POST') {
    const input = requireBody<{ email?: string; password?: string }>(body)
    if (!input.email?.includes('@') || !input.password) problem(400, 'Invalid credentials', 'Email and password are required.')
    return { challengeToken: demoId('chal'), expiresAt: Date.now() + 300_000, email: input.email, method: 'totp' } as T
  }

  // YAML: POST /platform/auth/two-factor/challenge (challenge, code)
  if (path === PLATFORM_ENDPOINTS.twoFactorChallenge && method === 'POST') {
    const input = requireBody<{ challenge?: string; challengeToken?: string; code?: string }>(body)
    const token = input.challenge || input.challengeToken
    if (!token) problem(400, 'Expired challenge', 'Sign in again to receive a new challenge.')
    if (!/^\d{6}$/.test(input.code ?? '')) problem(400, 'Invalid code', 'Enter the six-digit authenticator code.')
    const admin: PlatformAdmin = {
      id: 'pa-1',
      name: 'Sara Haddad',
      email: 'sara.haddad@edusmart.dz',
      role: 'platform-admin',
      permissions: ['tenants.write', 'plans.write', 'billing.write', 'support.write'],
    }
    return { accessToken: demoId('pat'), admin, expiresAt: Date.now() + 3_600_000 } as T
  }

  if ((path === PLATFORM_ENDPOINTS.logout || path === PLATFORM_ENDPOINTS.logoutAll) && method === 'POST') {
    clearAuthSession()
    saveActiveSupportSession(null)
    return undefined as T
  }

  if (path === PLATFORM_ENDPOINTS.me && method === 'GET') {
    const admin = getCachedAdmin()
    if (!getAccessToken() || !admin) problem(401, 'Unauthorized', 'Sign in again.')
    return admin as T
  }

  if (path === PLATFORM_ENDPOINTS.plans && method === 'GET') return db.plans.slice() as T

  if (path === PLATFORM_ENDPOINTS.plans && method === 'POST') {
    const input = requireBody<CreatePlanInput>(body)
    if (!input.code?.trim() || !input.name?.ar?.trim() || !input.name?.fr?.trim() || !input.name?.en?.trim()) {
      problem(400, 'Missing fields', 'Code and all three plan names are required.')
    }
    if (db.plans.some((plan) => plan.code.toLowerCase() === input.code.trim().toLowerCase())) {
      problem(409, 'Duplicate code', 'A plan with this code already exists.')
    }
    const plan: Plan = { ...input, id: demoId('pl'), monthlyPrice: Math.max(0, input.monthlyPrice), studentLimit: Math.max(1, input.studentLimit) }
    db.plans.push(plan)
    writeDb(db)
    return plan as T
  }

  const planMatch = path.match(/^\/api\/v1\/platform\/plans\/([^/]+)$/)
  // YAML: PATCH /platform/plans/:id
  if (planMatch && (method === 'PATCH' || method === 'PUT')) {
    const id = planMatch[1]
    const index = db.plans.findIndex((plan) => plan.id === id)
    if (index < 0) problem(404, 'Plan not found')
    const input = requireBody<Partial<CreatePlanInput>>(body)
    const plan: Plan = { ...db.plans[index], ...input, id }
    db.plans[index] = plan
    writeDb(db)
    return plan as T
  }

  if (path === PLATFORM_ENDPOINTS.tenants && method === 'GET') return db.tenants.slice() as T

  // YAML: POST /platform/tenants
  if (path === PLATFORM_ENDPOINTS.tenants && method === 'POST') {
    const input = requireBody<CreateTenantInput & { owner_name?: string; owner_email?: string; owner_password?: string }>(body)
    const ownerName = (input.ownerName || input.owner_name || '').trim()
    const ownerEmail = (input.ownerEmail || input.owner_email || '').trim()
    if (!input.name?.trim() || !input.slug?.trim() || !ownerName || !ownerEmail.includes('@')) {
      problem(400, 'Missing fields', 'Tenant, slug, owner name and owner email are required.')
    }
    if (db.tenants.some((tenant) => tenant.slug === input.slug.trim().toLowerCase())) {
      problem(409, 'Duplicate slug', 'This tenant slug is already in use.')
    }
    const plan = db.plans.find((item) => item.id === input.planId) || db.plans[0]
    if (!plan) problem(400, 'Invalid plan', 'Choose an existing plan.')
    const temporaryPassword = input.owner_password || `tmp-${Math.random().toString(36).slice(2, 10)}`
    const tenant: Tenant = {
      id: demoId('tn'),
      name: input.name.trim(),
      slug: input.slug.trim().toLowerCase(),
      planId: plan.id,
      status: 'active',
      owner: { name: ownerName, email: ownerEmail, temporaryPassword },
      students: 0,
      createdAt: demoNow(),
      currentPeriod: (input.periodLabel || '').trim() || '2026-12',
    }
    db.tenants.push(tenant)
    db.periods.push({ id: demoId('pd'), tenantId: tenant.id, label: tenant.currentPeriod, amount: plan.monthlyPrice, dueDate: isoDate(10), status: 'due' })
    writeDb(db)
    return { tenant, owner: tenant.owner } as T
  }

  const tenantMatch = path.match(/^\/api\/v1\/platform\/tenants\/([^/]+)$/)
  if (tenantMatch && method === 'GET') {
    const tenant = db.tenants.find((item) => item.id === tenantMatch[1])
    if (!tenant) problem(404, 'Tenant not found')
    return tenant as T
  }
  // YAML: PATCH/PUT /platform/tenants/:tenant (used for status/updates)
  if (tenantMatch && (method === 'PATCH' || method === 'PUT')) {
    const tenant = db.tenants.find((item) => item.id === tenantMatch[1])
    if (!tenant) problem(404, 'Tenant not found')
    const input = requireBody<Partial<Tenant> & { status?: TenantStatus }>(body)
    if (input.status === 'active' || input.status === 'suspended') tenant.status = input.status
    if (typeof input.name === 'string' && input.name.trim()) tenant.name = input.name.trim()
    writeDb(db)
    return tenant as T
  }

  // YAML: GET /platform/tenants/:tenant/subscription
  const subscriptionMatch = path.match(/^\/api\/v1\/platform\/tenants\/([^/]+)\/subscription$/)
  if (subscriptionMatch && method === 'GET') {
    const tenantId = subscriptionMatch[1]
    return { tenant_id: tenantId, periods: db.periods.filter((p) => p.tenantId === tenantId), payments: db.payments.filter((p) => p.tenantId === tenantId) } as T
  }

  // YAML: GET/POST /platform/tenants/:tenant/subscriptions
  const subscriptionsMatch = path.match(/^\/api\/v1\/platform\/tenants\/([^/]+)\/subscriptions$/)
  if (subscriptionsMatch && method === 'GET') {
    const tenantId = subscriptionsMatch[1]
    // return subscription/period records in a shape the UI can map
    return db.periods.filter((period) => period.tenantId === tenantId) as T
  }
  if (subscriptionsMatch && method === 'POST') {
    const tenantId = subscriptionsMatch[1]
    const input = requireBody<RecordPaymentInput & { plan?: string; months?: number; method?: string; reference?: string; paid_on?: string; period_id?: string }>(body)
    const period = db.periods.find((item) => (item.id === input.periodId || item.id === input.period_id) && item.tenantId === tenantId)
      || db.periods.find((item) => item.tenantId === tenantId && item.status === 'due')
    if (!period) problem(404, 'Period not found')
    if (period.status === 'void') problem(409, 'Period voided', 'Reopen or create a period before recording a payment.')
    if (period.status === 'paid') problem(409, 'Already paid', 'This period has already been paid.')
    const amount = typeof input.amount === 'number' ? input.amount : period.amount
    if (amount <= 0) problem(400, 'Invalid amount', 'Payment amount must be positive.')
    const payment: SubscriptionPayment = {
      id: demoId('pay'), tenantId, periodId: period.id, amount, method: (input.method as PaymentMethod) || 'transfer',
      reference: (input.reference || '').trim() || `SUB-${period.label}`, paidAt: input.paidAt || input.paid_on || demoNow(), status: 'recorded',
    }
    db.payments.push(payment)
    period.status = 'paid'
    period.paidAt = payment.paidAt
    const tenant = db.tenants.find((item) => item.id === tenantId)
    if (tenant) tenant.lastPaymentAt = payment.paidAt
    writeDb(db)
    return payment as T
  }

  // YAML: POST /platform/tenants/:tenant/subscriptions/:id/void
  const voidMatch = path.match(/^\/api\/v1\/platform\/tenants\/([^/]+)\/subscriptions\/([^/]+)\/void$/)
  if (voidMatch && method === 'POST') {
    const tenantId = voidMatch[1]
    const period = db.periods.find((item) => item.id === voidMatch[2] && item.tenantId === tenantId)
    if (!period) problem(404, 'Period not found')
    if (period.status === 'void') problem(409, 'Already voided')
    const input = requireBody<{ reason?: string }>(body)
    period.status = 'void'
    period.voidedAt = demoNow()
    period.voidReason = input.reason || 'Voided by platform admin'
    db.payments.filter((payment) => payment.periodId === period.id).forEach((payment) => { payment.status = 'void' })
    const tenant = db.tenants.find((item) => item.id === tenantId)
    if (tenant && tenant.currentPeriod === period.label) tenant.currentPeriod = ''
    writeDb(db)
    return period as T
  }

  // YAML: POST /platform/tenants/:tenant/impersonate
  const impersonateMatch = path.match(/^\/api\/v1\/platform\/tenants\/([^/]+)\/impersonate$/)
  if (impersonateMatch && method === 'POST') {
    const tenant = db.tenants.find((item) => item.id === impersonateMatch[1])
    if (!tenant) problem(404, 'Tenant not found')
    const input = requireBody<StartSupportInput & { write?: boolean }>(body)
    const reason = (input.reason || '').trim()
    if (reason.length < 10) problem(400, 'Reason too short', 'Support reason must contain at least 10 characters.')
    const durationMinutes = [15, 30, 60].includes(input.durationMinutes) ? input.durationMinutes : 30
    const admin = getCachedAdmin()
    const session: SupportSession = {
      id: demoId('sup'), tenantId: tenant.id, tenantName: tenant.name,
      supportAdmin: admin?.name ?? 'Platform support', reason,
      writeAccess: Boolean(input.writeAccess ?? input.write), startedAt: demoNow(),
      expiresAt: Date.now() + durationMinutes * 60_000, status: 'active',
    }
    db.supportSessions.unshift(session)
    writeDb(db)
    saveActiveSupportSession(session)
    return session as T
  }

  // YAML: GET /platform/tenants/:tenant/impersonations
  const impersonationsMatch = path.match(/^\/api\/v1\/platform\/tenants\/([^/]+)\/impersonations$/)
  if (impersonationsMatch && method === 'GET') {
    const tenantId = impersonationsMatch[1]
    return db.supportSessions.filter((s) => s.tenantId === tenantId) as T
  }

  // YAML: POST /platform/tenants/:tenant/impersonations/:id/revoke
  const revokeMatch = path.match(/^\/api\/v1\/platform\/tenants\/([^/]+)\/impersonations\/([^/]+)\/revoke$/)
  if (revokeMatch && method === 'POST') {
    const session = db.supportSessions.find((item) => item.id === revokeMatch[2] && item.tenantId === revokeMatch[1])
    if (!session) problem(404, 'Session not found')
    if (session.status === 'active') {
      session.status = 'ended'
      session.endedAt = demoNow()
      writeDb(db)
    }
    saveActiveSupportSession(null)
    return session as T
  }

  // Demo convenience: list all support sessions (UI aggregate). Not a YAML path.
  if (path === '/api/v1/platform/support/sessions' && method === 'GET') {
    return db.supportSessions.slice() as T
  }

  return problem(404, 'Endpoint not found', `${method} ${path}`)
}

async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  if (DEMO) return demoRequest<T>(path, method, body)
  return apiRequest<T>(path, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
    token: getAccessToken() ?? undefined,
  })
}

export const platformApi = {
  isDemo: DEMO,
  login: (email: string, password: string) => request<LoginChallenge>(PLATFORM_ENDPOINTS.login, 'POST', { email, password, device_name: 'web' }),
  verify2fa: (challengeToken: string, code: string) => request<PlatformAuthSession>(PLATFORM_ENDPOINTS.twoFactorChallenge, 'POST', { challenge: challengeToken, code }),
  logout: () => request<void>(PLATFORM_ENDPOINTS.logout, 'POST'),
  me: () => request<PlatformAdmin>(PLATFORM_ENDPOINTS.me),
  listTenants: () => request<Tenant[]>(PLATFORM_ENDPOINTS.tenants),
  createTenant: (input: CreateTenantInput) => request<{ tenant: Tenant; owner: TenantOwner }>(PLATFORM_ENDPOINTS.tenants, 'POST', {
    name: input.name,
    slug: input.slug,
    owner_name: input.ownerName,
    owner_email: input.ownerEmail,
    // keep demo/UI fields; real backend may ignore extras
    plan_id: input.planId,
    period_label: input.periodLabel,
  }),
  setTenantStatus: (id: string, status: TenantStatus) => request<Tenant>(PLATFORM_ENDPOINTS.tenant(id), 'PATCH', { status }),
  getTenant: (id: string) => request<Tenant>(PLATFORM_ENDPOINTS.tenant(id)),
  listPlans: () => request<Plan[]>(PLATFORM_ENDPOINTS.plans),
  createPlan: (input: CreatePlanInput) => request<Plan>(PLATFORM_ENDPOINTS.plans, 'POST', input),
  updatePlan: (id: string, input: CreatePlanInput) => request<Plan>(PLATFORM_ENDPOINTS.plan(id), 'PATCH', input),
  deletePlan: async (id: string) => {
    // No DELETE /platform/plans/:id in YAML; align by deactivating via PATCH.
    await request<Plan>(PLATFORM_ENDPOINTS.plan(id), 'PATCH', { is_active: false, active: false })
  },
  listPeriods: (tenantId: string) => request<SubscriptionPeriod[]>(PLATFORM_ENDPOINTS.tenantSubscriptions(tenantId)),
  listPayments: async (tenantId: string) => {
    // YAML exposes subscription(s) endpoints; demo returns payments via subscription detail.
    if (DEMO) {
      const detail = await request<{ payments: SubscriptionPayment[] }>(PLATFORM_ENDPOINTS.tenantSubscription(tenantId))
      return detail.payments || []
    }
    return request<SubscriptionPayment[]>(PLATFORM_ENDPOINTS.tenantSubscription(tenantId))
  },
  recordPayment: (input: RecordPaymentInput) => request<SubscriptionPayment>(PLATFORM_ENDPOINTS.tenantSubscriptions(input.tenantId), 'POST', {
    periodId: input.periodId,
    amount: input.amount,
    method: input.method,
    reference: input.reference,
    paid_on: input.paidAt,
    idempotency_key: `ui-${input.periodId}-${input.reference || Date.now()}`,
  }),
  voidPeriod: (tenantId: string, periodId: string) => request<SubscriptionPeriod>(PLATFORM_ENDPOINTS.tenantSubscriptionVoid(tenantId, periodId), 'POST', { reason: 'Voided by platform admin' }),
  listSupportSessions: async () => {
    if (DEMO) return request<SupportSession[]>('/api/v1/platform/support/sessions')
    // YAML has per-tenant impersonations; aggregate best-effort.
    const tenants = await request<Tenant[]>(PLATFORM_ENDPOINTS.tenants)
    const lists = await Promise.all(tenants.map((tenant) => request<SupportSession[]>(PLATFORM_ENDPOINTS.tenantImpersonations(tenant.id)).catch(() => [] as SupportSession[])))
    return lists.flat()
  },
  getSupportSession: async (id: string) => {
    const sessions = await platformApi.listSupportSessions()
    const found = sessions.find((s) => s.id === id)
    if (!found) throw new ApiError(404, { title: 'Session not found' })
    return found
  },
  startSupportSession: (input: StartSupportInput) => request<SupportSession>(PLATFORM_ENDPOINTS.tenantImpersonate(input.tenantId), 'POST', {
    reason: input.reason,
    write: input.writeAccess,
    durationMinutes: input.durationMinutes,
  }),
  endSupportSession: async (id: string) => {
    const session = await platformApi.getSupportSession(id)
    return request<SupportSession>(PLATFORM_ENDPOINTS.tenantImpersonationRevoke(session.tenantId, id), 'POST', {})
  },
}

export function platformMoney(centimes: number, locale: PlatformLocale = 'ar') {
  const tag = locale === 'ar' ? 'ar-DZ' : locale === 'fr' ? 'fr-DZ' : 'en-DZ'
  const suffix = locale === 'en' ? 'DZD' : 'د.ج'
  return `${new Intl.NumberFormat(tag, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(centimes / 100)} ${suffix}`
}

export function platformDate(value: string | number, locale: PlatformLocale = 'ar') {
  const tag = locale === 'ar' ? 'ar-DZ' : locale === 'fr' ? 'fr-FR' : 'en-GB'
  return new Intl.DateTimeFormat(tag, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

export function platformDateOnly(value: string, locale: PlatformLocale = 'ar') {
  const tag = locale === 'ar' ? 'ar-DZ' : locale === 'fr' ? 'fr-FR' : 'en-GB'
  return new Intl.DateTimeFormat(tag, { dateStyle: 'medium' }).format(new Date(`${value}T00:00:00`))
}

export function formatRemaining(ms: number, locale: PlatformLocale = 'ar') {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  const digits = (value: number) => (locale === 'ar' ? String(value).padStart(2, '0') : String(value).padStart(2, '0'))
  const unitMinutes = locale === 'ar' ? 'د' : locale === 'fr' ? 'min' : 'm'
  const unitSeconds = locale === 'ar' ? 'ث' : locale === 'fr' ? 's' : 's'
  return `${digits(minutes)}${unitMinutes} ${digits(seconds)}${unitSeconds}`
}
