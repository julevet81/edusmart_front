import { useState } from 'react'
import {
  ASSIGNABLE_ROLES,
  canManageUser,
  initialAuditLog,
  initialSettingsUsers,
  initialSubscription,
  initialSupportSessions,
  type AuditAction,
  type AuditEntry,
  type SettingsUser,
  type SettingsUserRole,
  type SupportSession,
  type SubscriptionState,
} from './settingsData'

function newId(prefix: string) {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return `${prefix}-${crypto.randomUUID()}`
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function nowIso() {
  return new Date().toISOString()
}

function actorName(role: SettingsUserRole, users: SettingsUser[]) {
  return users.find((user) => user.roles.includes(role))?.name ?? role
}

export type UserInput = {
  name: string
  email: string
  roles: SettingsUserRole[]
  active: boolean
}

export function useSettingsStore() {
  const [users, setUsers] = useState<SettingsUser[]>(initialSettingsUsers)
  const [audit, setAudit] = useState<AuditEntry[]>(initialAuditLog)
  const [supportSessions] = useState<SupportSession[]>(initialSupportSessions)
  const [subscription] = useState<SubscriptionState>(initialSubscription)

  function log(actorRole: SettingsUserRole, action: AuditAction, target: string, details: string, impersonation = false) {
    const entry: AuditEntry = {
      id: newId('aud'), at: nowIso(), actor: actorName(actorRole, users), actorRole, action, target, details, impersonation,
    }
    setAudit((current) => [entry, ...current])
  }

  function createUser(actorRole: SettingsUserRole, input: UserInput): SettingsUser | null {
    const allowed = ASSIGNABLE_ROLES[actorRole]
    if (!input.name.trim() || !input.email.trim() || !input.roles.length) return null
    if (input.roles.some((role) => !allowed.includes(role))) return null
    const user: SettingsUser = {
      id: newId('usr'),
      name: input.name.trim(),
      email: input.email.trim(),
      roles: input.roles,
      active: input.active,
      locked: false,
      twoFactorEnabled: false,
      lastLoginAt: '',
      createdAt: nowIso(),
    }
    setUsers((current) => [user, ...current])
    log(actorRole, 'user.created', user.name, `Roles: ${user.roles.join(', ')}`)
    return user
  }

  function updateUser(actorRole: SettingsUserRole, userId: string, input: UserInput): boolean {
    const target = users.find((user) => user.id === userId)
    if (!target || !canManageUser(actorRole, target)) return false
    const allowed = ASSIGNABLE_ROLES[actorRole]
    if (!input.name.trim() || !input.email.trim() || !input.roles.length) return false
    if (input.roles.some((role) => !allowed.includes(role))) return false
    setUsers((current) => current.map((user) => user.id === userId ? { ...user, name: input.name.trim(), email: input.email.trim(), roles: input.roles, active: input.active } : user))
    log(actorRole, 'user.updated', input.name.trim(), `Roles: ${input.roles.join(', ')}`)
    return true
  }

  function setUserActive(actorRole: SettingsUserRole, userId: string, active: boolean): boolean {
    const target = users.find((user) => user.id === userId)
    if (!target || !canManageUser(actorRole, target)) return false
    setUsers((current) => current.map((user) => user.id === userId ? { ...user, active } : user))
    log(actorRole, active ? 'user.activated' : 'user.deactivated', target.name, active ? 'User activated' : 'User deactivated')
    return true
  }

  function unlockUser(actorRole: SettingsUserRole, userId: string): boolean {
    const target = users.find((user) => user.id === userId)
    if (!target || !canManageUser(actorRole, target) || !target.locked) return false
    setUsers((current) => current.map((user) => user.id === userId ? { ...user, locked: false } : user))
    log(actorRole, 'user.unlocked', target.name, 'Account unlocked')
    return true
  }

  function resetUser2FA(actorRole: SettingsUserRole, userId: string): boolean {
    const target = users.find((user) => user.id === userId)
    if (!target || !canManageUser(actorRole, target) || !target.twoFactorEnabled) return false
    setUsers((current) => current.map((user) => user.id === userId ? { ...user, twoFactorEnabled: false } : user))
    log(actorRole, 'user.2fa_reset', target.name, '2FA reset for colleague')
    return true
  }

  return {
    users, audit, supportSessions, subscription,
    createUser, updateUser, setUserActive, unlockUser, resetUser2FA,
  }
}

export type SettingsStore = ReturnType<typeof useSettingsStore>
