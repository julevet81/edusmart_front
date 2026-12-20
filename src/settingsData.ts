import type { Locale } from './i18n'
import type { DashboardRole } from './dashboardI18n'

export type LocalizedText = Record<Locale, string>

export type SettingsUserRole = 'manager' | 'secretary' | 'accountant' | 'teacher'

export type SettingsUser = {
  id: string
  name: string
  email: string
  roles: SettingsUserRole[]
  active: boolean
  locked: boolean
  twoFactorEnabled: boolean
  lastLoginAt: string
  createdAt: string
}

export type AuditAction =
  | 'user.created'
  | 'user.updated'
  | 'user.activated'
  | 'user.deactivated'
  | 'user.unlocked'
  | 'user.2fa_reset'
  | 'support.impersonation_started'
  | 'support.impersonation_ended'

export type AuditEntry = {
  id: string
  at: string
  actor: string
  actorRole: SettingsUserRole
  action: AuditAction
  target: string
  details: string
  impersonation: boolean
}

export type SupportSession = {
  id: string
  supportUser: string
  reason: string
  startedAt: string
  endedAt?: string
  impersonation: boolean
  active: boolean
}

export type AccessLevel = 'full' | 'grace' | 'read_only' | 'blocked'

export type SubscriptionPayment = {
  id: string
  date: string
  amount: number
  method: 'transfer' | 'card' | 'cash'
  reference: string
  status: 'paid' | 'pending' | 'failed'
}

export type SubscriptionState = {
  plan: LocalizedText
  coverageStart: string
  coverageEnd: string
  graceEnds: string
  accessLevel: AccessLevel
  studentsUsed: number
  studentsLimit: number
  staffUsed: number
  staffLimit: number
  storageUsedGb: number
  storageLimitGb: number
  payments: SubscriptionPayment[]
}

export const ROLE_ORDER: SettingsUserRole[] = ['manager', 'secretary', 'accountant', 'teacher']

export const ASSIGNABLE_ROLES: Record<SettingsUserRole, SettingsUserRole[]> = {
  manager: ['manager', 'secretary', 'accountant', 'teacher'],
  secretary: ['secretary', 'teacher'],
  accountant: ['accountant'],
  teacher: [],
}

export function canAssignRole(actor: SettingsUserRole, role: SettingsUserRole): boolean {
  return ASSIGNABLE_ROLES[actor].includes(role)
}

export function canManageUser(actor: SettingsUserRole, target: SettingsUser): boolean {
  if (actor === 'manager') return true
  if (actor === 'secretary') return target.roles.every((role) => canAssignRole(actor, role))
  return actor === target.roles[0] && target.roles.length === 1
}

export const initialSettingsUsers: SettingsUser[] = [
  {
    id: 'usr-1', name: 'أمينة بوعلام', email: 'amina.boualam@ibnkhaldoun.dz',
    roles: ['manager'], active: true, locked: false, twoFactorEnabled: true,
    lastLoginAt: '2026-11-30T08:10:00', createdAt: '2025-09-01T09:00:00',
  },
  {
    id: 'usr-2', name: 'نادية مرابط', email: 'nadia.merabet@ibnkhaldoun.dz',
    roles: ['secretary'], active: true, locked: false, twoFactorEnabled: true,
    lastLoginAt: '2026-11-30T07:55:00', createdAt: '2025-09-03T09:00:00',
  },
  {
    id: 'usr-3', name: 'رضا قاسمي', email: 'reda.gacemi@ibnkhaldoun.dz',
    roles: ['accountant'], active: true, locked: false, twoFactorEnabled: false,
    lastLoginAt: '2026-11-29T16:22:00', createdAt: '2025-09-05T09:00:00',
  },
  {
    id: 'usr-4', name: 'سميرة بلقاسم', email: 'samira.belkacem@ibnkhaldoun.dz',
    roles: ['teacher'], active: true, locked: true, twoFactorEnabled: true,
    lastLoginAt: '2026-11-28T11:30:00', createdAt: '2025-09-10T09:00:00',
  },
  {
    id: 'usr-5', name: 'كمال بوزيد', email: 'kamel.bouzid@ibnkhaldoun.dz',
    roles: ['teacher', 'secretary'], active: false, locked: false, twoFactorEnabled: false,
    lastLoginAt: '2026-11-15T10:05:00', createdAt: '2025-10-01T09:00:00',
  },
]

export const initialAuditLog: AuditEntry[] = [
  {
    id: 'aud-1', at: '2026-11-30T08:20:00', actor: 'أمينة بوعلام', actorRole: 'manager',
    action: 'user.unlocked', target: 'سميرة بلقاسم', details: 'Account unlocked after failed attempts review.',
    impersonation: false,
  },
  {
    id: 'aud-2', at: '2026-11-29T15:10:00', actor: 'EduSmart Support', actorRole: 'manager',
    action: 'support.impersonation_started', target: 'أمينة بوعلام', details: 'Support session for billing investigation.',
    impersonation: true,
  },
  {
    id: 'aud-3', at: '2026-11-29T15:35:00', actor: 'EduSmart Support', actorRole: 'manager',
    action: 'support.impersonation_ended', target: 'أمينة بوعلام', details: 'Support session closed.',
    impersonation: true,
  },
  {
    id: 'aud-4', at: '2026-11-28T09:00:00', actor: 'أمينة بوعلام', actorRole: 'manager',
    action: 'user.2fa_reset', target: 'رضا قاسمي', details: '2FA reset requested by user.',
    impersonation: false,
  },
  {
    id: 'aud-5', at: '2026-11-27T13:45:00', actor: 'أمينة بوعلام', actorRole: 'manager',
    action: 'user.deactivated', target: 'كمال بوزيد', details: 'Temporarily deactivated pending contract review.',
    impersonation: false,
  },
]

export const initialSupportSessions: SupportSession[] = [
  {
    id: 'sup-1', supportUser: 'Sara Haddad', reason: 'Billing investigation',
    startedAt: '2026-11-29T15:10:00', endedAt: '2026-11-29T15:35:00', impersonation: true, active: false,
  },
  {
    id: 'sup-2', supportUser: 'Yacine Amrani', reason: 'Attendance sync check',
    startedAt: '2026-11-30T07:30:00', impersonation: false, active: true,
  },
]

export const initialSubscription: SubscriptionState = {
  plan: { ar: 'خطة النمو', fr: 'Plan Croissance', en: 'Growth plan' },
  coverageStart: '2026-09-01',
  coverageEnd: '2027-08-31',
  graceEnds: '2027-09-15',
  accessLevel: 'grace',
  studentsUsed: 624,
  studentsLimit: 750,
  staffUsed: 54,
  staffLimit: 75,
  storageUsedGb: 18.4,
  storageLimitGb: 50,
  payments: [
    { id: 'subp-1', date: '2026-09-01', amount: 180_000_00, method: 'transfer', reference: 'SUB-2026-001', status: 'paid' },
    { id: 'subp-2', date: '2026-03-01', amount: 90_000_00, method: 'card', reference: 'SUB-2026-000', status: 'paid' },
    { id: 'subp-3', date: '2027-09-01', amount: 180_000_00, method: 'transfer', reference: 'SUB-2027-001', status: 'pending' },
  ],
}

export function formatSettingsDate(value: string, locale: Locale): string {
  if (!value) return '—'
  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-DZ' : locale === 'fr' ? 'fr-DZ' : 'en-GB', {
    day: '2-digit', month: 'short', year: 'numeric', hour: value.length > 10 ? '2-digit' : undefined, minute: value.length > 10 ? '2-digit' : undefined,
  }).format(date)
}
