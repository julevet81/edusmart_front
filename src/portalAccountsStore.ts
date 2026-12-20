import type { Locale } from './i18n'
import { portalAccounts, type PortalAccount, type PortalRole } from './portalData'
import { createSharedStore } from './sharedStore'

export type PortalAccountInput = {
  role: PortalRole
  name: Record<Locale, string>
  email: string
  studentId?: string
}

export type PortalAccountError =
  | 'name-required'
  | 'email-required'
  | 'email-invalid'
  | 'email-duplicate'
  | 'student-required'

export type PortalAccountResult =
  | { ok: true; account: PortalAccount }
  | { ok: false; error: PortalAccountError }

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function clone(account: PortalAccount): PortalAccount {
  return {
    ...account,
    name: { ...account.name },
    children: account.children?.map((child) => ({ ...child })),
  }
}

const store = createSharedStore<PortalAccount[]>(portalAccounts.map(clone), 'edusmart:v1:portal-accounts')

function validate(
  input: PortalAccountInput,
  accounts: PortalAccount[],
  ignoreId?: string,
): PortalAccountError | null {
  if (!input.name.ar.trim() && !input.name.fr.trim() && !input.name.en.trim()) return 'name-required'
  if (!input.email.trim()) return 'email-required'
  if (!emailPattern.test(input.email.trim())) return 'email-invalid'
  if (accounts.some((account) => account.id !== ignoreId && account.email.toLowerCase() === input.email.trim().toLowerCase())) {
    return 'email-duplicate'
  }
  if (input.role === 'student' && !input.studentId) return 'student-required'
  return null
}

function fallbackName(value: Record<Locale, string>): Record<Locale, string> {
  const primary = value.ar.trim() || value.fr.trim() || value.en.trim()
  return { ar: value.ar.trim() || primary, fr: value.fr.trim() || primary, en: value.en.trim() || primary }
}

export function createPortalAccount(input: PortalAccountInput): PortalAccountResult {
  const error = validate(input, store.getSnapshot())
  if (error) return { ok: false, error }
  const account: PortalAccount = {
    id: `portal-${crypto.randomUUID()}`,
    role: input.role,
    name: fallbackName(input.name),
    email: input.email.trim(),
    children: input.role === 'guardian' ? [] : undefined,
    studentId: input.role === 'student' ? input.studentId : undefined,
    staffRole: input.role === 'staff' ? 'secretary' : undefined,
  }
  store.set((current) => [...current, account])
  return { ok: true, account }
}

export function updatePortalAccount(accountId: string, input: PortalAccountInput): PortalAccountResult {
  const accounts = store.getSnapshot()
  const existing = accounts.find((account) => account.id === accountId)
  if (!existing) return { ok: false, error: 'email-required' }
  const error = validate(input, accounts, accountId)
  if (error) return { ok: false, error }
  const account: PortalAccount = {
    ...existing,
    role: input.role,
    name: fallbackName(input.name),
    email: input.email.trim(),
    children: input.role === 'guardian' ? (existing.children ?? []) : undefined,
    studentId: input.role === 'student' ? input.studentId : undefined,
    staffRole: input.role === 'staff' ? (existing.staffRole ?? 'secretary') : undefined,
  }
  store.set((current) => current.map((item) => item.id === accountId ? account : item))
  return { ok: true, account }
}

export function linkPortalChild(accountId: string, studentId: string, financiallyResponsible: boolean): boolean {
  let linked = false
  store.set((current) => current.map((account) => {
    if (account.id !== accountId || account.role !== 'guardian') return account
    linked = true
    const children = account.children ?? []
    const existing = children.find((child) => child.studentId === studentId)
    return {
      ...account,
      children: existing
        ? children.map((child) => child.studentId === studentId ? { ...child, financiallyResponsible } : child)
        : [...children, { studentId, financiallyResponsible }],
    }
  }))
  return linked
}

export function unlinkPortalChild(accountId: string, studentId: string): boolean {
  let unlinked = false
  store.set((current) => current.map((account) => {
    if (account.id !== accountId || account.role !== 'guardian') return account
    const children = account.children ?? []
    if (!children.some((child) => child.studentId === studentId)) return account
    unlinked = true
    return { ...account, children: children.filter((child) => child.studentId !== studentId) }
  }))
  return unlinked
}

export function removePortalAccountsForStudent(studentId: string) {
  store.set((current) => current
    .filter((account) => !(account.role === 'student' && account.studentId === studentId))
    .map((account) => account.role === 'guardian'
      ? { ...account, children: (account.children ?? []).filter((child) => child.studentId !== studentId) }
      : account))
}

export function getPortalAccounts() {
  return store.getSnapshot()
}

export function usePortalAccountStore() {
  return store.useStore()
}
