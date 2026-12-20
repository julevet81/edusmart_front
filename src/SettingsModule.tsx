import { useMemo, useState, type FormEvent } from 'react'
import { Check, Edit3, LockOpen, Plus, Search, ShieldAlert, ShieldCheck, ShieldOff, UserCheck, UserX, X } from 'lucide-react'
import { Button, EmptyState, StatusBadge } from './components'
import { formatMoney } from './api'
import type { Locale } from './i18n'
import type { DashboardRole } from './dashboardI18n'
import { settingsTranslations } from './settingsI18n'
import type { SettingsStore } from './settingsStore'
import {
  ASSIGNABLE_ROLES,
  ROLE_ORDER,
  canManageUser,
  formatSettingsDate,
  type AuditAction,
  type SettingsUser,
  type SettingsUserRole,
} from './settingsData'

export type SettingsTab = 'users' | 'roles' | 'audit' | 'support' | 'subscription'

type UserForm = { name: string; email: string; roles: SettingsUserRole[]; active: boolean }

const moneyLocale: Record<Locale, string> = { ar: 'ar-DZ', fr: 'fr-DZ', en: 'en-GB' }

function emptyForm(): UserForm { return { name: '', email: '', roles: [], active: true } }

const PERMISSIONS = ['permUsers', 'permRoles', 'permAudit', 'permSupport', 'permSubscription', 'permFinance', 'permMessaging', 'permAttendance', 'permExams'] as const

type Perm = typeof PERMISSIONS[number]

const MATRIX: Record<SettingsUserRole, Record<Perm, 'rw' | 'ro' | 'no'>> = {
  manager: { permUsers: 'rw', permRoles: 'ro', permAudit: 'ro', permSupport: 'ro', permSubscription: 'ro', permFinance: 'rw', permMessaging: 'rw', permAttendance: 'rw', permExams: 'rw' },
  secretary: { permUsers: 'rw', permRoles: 'ro', permAudit: 'ro', permSupport: 'ro', permSubscription: 'ro', permFinance: 'no', permMessaging: 'rw', permAttendance: 'rw', permExams: 'rw' },
  accountant: { permUsers: 'no', permRoles: 'ro', permAudit: 'ro', permSupport: 'ro', permSubscription: 'ro', permFinance: 'rw', permMessaging: 'rw', permAttendance: 'no', permExams: 'no' },
  teacher: { permUsers: 'no', permRoles: 'no', permAudit: 'no', permSupport: 'no', permSubscription: 'no', permFinance: 'no', permMessaging: 'ro', permAttendance: 'rw', permExams: 'rw' },
}

export default function SettingsModule({ locale, role, tab, onTabChange, store }: {
  locale: Locale
  role: DashboardRole
  tab: SettingsTab
  onTabChange: (tab: SettingsTab) => void
  store: SettingsStore
}) {
  const t = settingsTranslations[locale]
  const actor = role as SettingsUserRole
  const money = (value: number) => formatMoney(value, moneyLocale[locale])
  const [toast, setToast] = useState('')
  const [query, setQuery] = useState('')
  const [modal, setModal] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [form, setForm] = useState<UserForm>(emptyForm())
  const [auditActor, setAuditActor] = useState('all')
  const [auditAction, setAuditAction] = useState<'all' | AuditAction>('all')
  const [auditFrom, setAuditFrom] = useState('')
  const [auditTo, setAuditTo] = useState('')
  const [auditImpersonation, setAuditImpersonation] = useState(false)

  const canAssign = ASSIGNABLE_ROLES[actor]
  const tabs: { id: SettingsTab; label: string }[] = [
    { id: 'users', label: t.users }, { id: 'roles', label: t.roles }, { id: 'audit', label: t.audit },
    { id: 'support', label: t.support }, { id: 'subscription', label: t.subscription },
  ]

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase()
    return store.users.filter((user) => !q || `${user.name} ${user.email}`.toLowerCase().includes(q))
  }, [store.users, query])

  const auditEntries = useMemo(() => store.audit.filter((entry) => {
    if (auditActor !== 'all' && entry.actor !== auditActor) return false
    if (auditAction !== 'all' && entry.action !== auditAction) return false
    if (auditFrom && entry.at.slice(0, 10) < auditFrom) return false
    if (auditTo && entry.at.slice(0, 10) > auditTo) return false
    if (auditImpersonation && !entry.impersonation) return false
    return true
  }), [store.audit, auditActor, auditAction, auditFrom, auditTo, auditImpersonation])

  function notify(msg: string) { setToast(msg); window.setTimeout(() => setToast(''), 3500) }
  function roleLabel(r: SettingsUserRole) { return r === 'manager' ? t.roleManager : r === 'secretary' ? t.roleSecretary : r === 'accountant' ? t.roleAccountant : t.roleTeacher }
  function actionLabel(action: AuditAction) { return t[`action.${action}` as keyof typeof t] as string }

  function openCreate() { setEditId(null); setForm(emptyForm()); setModal(true) }
  function openEdit(user: SettingsUser) {
    if (!canManageUser(actor, user)) { notify(t.cannotManage); return }
    setEditId(user.id); setForm({ name: user.name, email: user.email, roles: [...user.roles], active: user.active }); setModal(true)
  }

  function submitUser(event: FormEvent) {
    event.preventDefault()
    if (!form.name.trim()) { notify(t.nameRequired); return }
    if (!form.email.trim() || !form.email.includes('@')) { notify(t.emailRequired); return }
    if (!form.roles.length) { notify(t.roleRequired); return }
    if (form.roles.some((r) => !canAssign.includes(r))) { notify(t.roleLimited); return }
    const ok = editId ? store.updateUser(actor, editId, form) : store.createUser(actor, form)
    if (ok !== null && ok !== false) { setModal(false); notify(t.userSaved) }
  }

  function toggleRole(r: SettingsUserRole) {
    if (!canAssign.includes(r)) return
    setForm((current) => ({ ...current, roles: current.roles.includes(r) ? current.roles.filter((x) => x !== r) : [...current.roles, r] }))
  }

  function renderUsers() {
    return <section className="academic-panel">
      <div className="finance-panel-header">
        <div><h2>{t.usersTitle}</h2><p>{t.usersSubtitle}</p></div>
        <div className="msg-header-actions">
          <label className="settings-search"><Search size={14} /><input className="ds-input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.search} /></label>
          {canAssign.length > 0 && <Button icon={<Plus size={15} />} onClick={openCreate}>{t.newUser}</Button>}
        </div>
      </div>
      <div className="academic-table-scroll"><table className="academic-table msg-table">
        <thead><tr><th>{t.name}</th><th>{t.email}</th><th>{t.role}</th><th>{t.status}</th><th>{t.twoFactor}</th><th>{t.lastLogin}</th><th>{t.actions}</th></tr></thead>
        <tbody>{filteredUsers.length ? filteredUsers.map((user) => {
          const manageable = canManageUser(actor, user)
          return <tr key={user.id}>
            <td><strong>{user.name}</strong><small>{formatSettingsDate(user.createdAt, locale)}</small></td>
            <td>{user.email}</td>
            <td><div className="msg-chip-row">{user.roles.map((r) => <span key={r} className="msg-chip">{roleLabel(r)}</span>)}</div></td>
            <td><div className="settings-status-stack"><StatusBadge tone={user.active ? 'success' : 'warning'}>{user.active ? t.active : t.inactive}</StatusBadge>{user.locked && <StatusBadge tone="danger">{t.locked}</StatusBadge>}</div></td>
            <td><StatusBadge tone={user.twoFactorEnabled ? 'success' : 'warning'}>{user.twoFactorEnabled ? t.enabled : t.disabled}</StatusBadge></td>
            <td>{user.lastLoginAt ? formatSettingsDate(user.lastLoginAt, locale) : '—'}</td>
            <td><div className="finance-row-actions">
              {manageable && <Button variant="secondary" icon={<Edit3 size={14} />} onClick={() => openEdit(user)}>{t.edit}</Button>}
              {manageable && <Button variant="ghost" icon={user.active ? <UserX size={14} /> : <UserCheck size={14} />} onClick={() => { store.setUserActive(actor, user.id, !user.active); notify(user.active ? t.deactivated : t.activated) }}>{user.active ? t.deactivate : t.activate}</Button>}
              {manageable && user.locked && <Button variant="ghost" icon={<LockOpen size={14} />} onClick={() => { if (store.unlockUser(actor, user.id)) notify(t.unlockedMsg) }}>{t.unlock}</Button>}
              {manageable && user.twoFactorEnabled && <Button variant="ghost" icon={<ShieldOff size={14} />} onClick={() => { if (store.resetUser2FA(actor, user.id)) notify(t.reset2faMsg) }}>{t.reset2fa}</Button>}
            </div></td>
          </tr>
        }) : <tr><td colSpan={7}><div className="finance-empty">{t.noUsers}</div></td></tr>}</tbody>
      </table></div>

      {modal && <div className="academic-modal-backdrop">
        <form className="academic-modal finance-modal" onSubmit={submitUser}>
          <header><h2>{editId ? t.editUser : t.newUser}</h2><button type="button" onClick={() => setModal(false)} aria-label={t.cancel}><X size={17} /></button></header>
          <div className="finance-modal-body">
            <div className="form-grid two">
              <label className="academic-field"><span>{t.name}</span><input className="ds-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
              <label className="academic-field"><span>{t.email}</span><input className="ds-input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
            </div>
            <div className="academic-field"><span>{t.role}</span><div className="settings-role-picker">
              {ROLE_ORDER.map((r) => {
                const allowed = canAssign.includes(r)
                const checked = form.roles.includes(r)
                return <label key={r} className={`msg-chip checkable ${!allowed ? 'disabled' : ''}`}><input type="checkbox" checked={checked} disabled={!allowed} onChange={() => toggleRole(r)} />{roleLabel(r)}</label>
              })}
            </div><p className="finance-hint"><ShieldCheck size={14} />{t.roleLimited}</p></div>
            <label className="msg-switch"><input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /><span>{form.active ? t.active : t.inactive}</span></label>
          </div>
          <footer><Button variant="secondary" onClick={() => setModal(false)}>{t.cancel}</Button><Button type="submit" icon={<Check size={15} />}>{t.save}</Button></footer>
        </form>
      </div>}
    </section>
  }

  function renderRoles() {
    return <section className="academic-panel">
      <div className="finance-panel-header"><div><h2>{t.rolesTitle}</h2><p>{t.rolesSubtitle}</p></div><span className="scope-note">{t.readOnly}</span></div>
      <div className="academic-table-scroll"><table className="academic-table msg-table settings-matrix">
        <thead><tr><th>{t.permission}</th>{ROLE_ORDER.map((r) => <th key={r}>{roleLabel(r)}</th>)}</tr></thead>
        <tbody>{PERMISSIONS.map((perm) => <tr key={perm}><td><strong>{t[perm]}</strong></td>{ROLE_ORDER.map((r) => {
          const v = MATRIX[r][perm]
          return <td key={r}><StatusBadge tone={v === 'rw' ? 'success' : v === 'ro' ? 'warning' : 'danger'}>{v === 'rw' ? t.readWrite : v === 'ro' ? t.readOnly : t.noAccess}</StatusBadge></td>
        })}</tr>)}</tbody>
      </table></div>
    </section>
  }

  function renderAudit() {
    const actors = [...new Set(store.audit.map((e) => e.actor))]
    const actions = [...new Set(store.audit.map((e) => e.action))]
    return <section className="academic-panel">
      <div className="finance-panel-header"><div><h2>{t.auditTitle}</h2><p>{t.auditSubtitle}</p></div>
        <Button variant="secondary" onClick={() => { setAuditActor('all'); setAuditAction('all'); setAuditFrom(''); setAuditTo(''); setAuditImpersonation(false) }}>{t.clearFilters}</Button></div>
      <div className="settings-filters">
        <label className="academic-field"><span>{t.actor}</span><select className="ds-input" value={auditActor} onChange={(e) => setAuditActor(e.target.value)}><option value="all">{t.all}</option>{actors.map((a) => <option key={a} value={a}>{a}</option>)}</select></label>
        <label className="academic-field"><span>{t.action}</span><select className="ds-input" value={auditAction} onChange={(e) => setAuditAction(e.target.value as 'all' | AuditAction)}><option value="all">{t.all}</option>{actions.map((a) => <option key={a} value={a}>{actionLabel(a)}</option>)}</select></label>
        <label className="academic-field"><span>{t.from}</span><input className="ds-input" type="date" value={auditFrom} onChange={(e) => setAuditFrom(e.target.value)} /></label>
        <label className="academic-field"><span>{t.to}</span><input className="ds-input" type="date" value={auditTo} onChange={(e) => setAuditTo(e.target.value)} /></label>
        <label className="msg-switch"><input type="checkbox" checked={auditImpersonation} onChange={(e) => setAuditImpersonation(e.target.checked)} /><span>{t.impersonationOnly}</span></label>
      </div>
      <div className="academic-table-scroll"><table className="academic-table msg-table">
        <thead><tr><th>{t.date}</th><th>{t.actor}</th><th>{t.action}</th><th>{t.target}</th><th>{t.details}</th><th>{t.impersonation}</th></tr></thead>
        <tbody>{auditEntries.length ? auditEntries.map((entry) => <tr key={entry.id}>
          <td>{formatSettingsDate(entry.at, locale)}</td><td><strong>{entry.actor}</strong><small>{roleLabel(entry.actorRole)}</small></td>
          <td>{actionLabel(entry.action)}</td><td>{entry.target}</td><td>{entry.details}</td>
          <td>{entry.impersonation ? <span className="settings-impersonation"><ShieldAlert size={13} />{t.impersonationTag}</span> : '—'}</td>
        </tr>) : <tr><td colSpan={6}><div className="finance-empty">{t.noAudit}</div></td></tr>}</tbody>
      </table></div>
    </section>
  }

  function renderSupport() {
    return <section className="academic-panel">
      <div className="finance-panel-header"><div><h2>{t.supportTitle}</h2><p>{t.supportSubtitle}</p></div></div>
      <div className="academic-table-scroll"><table className="academic-table msg-table">
        <thead><tr><th>{t.supportUser}</th><th>{t.reason}</th><th>{t.startedAt}</th><th>{t.endedAt}</th><th>{t.sessionStatus}</th><th>{t.impersonation}</th></tr></thead>
        <tbody>{store.supportSessions.length ? store.supportSessions.map((session) => <tr key={session.id}>
          <td><strong>{session.supportUser}</strong></td><td>{session.reason}</td>
          <td>{formatSettingsDate(session.startedAt, locale)}</td><td>{session.endedAt ? formatSettingsDate(session.endedAt, locale) : '—'}</td>
          <td><StatusBadge tone={session.active ? 'success' : 'warning'}>{session.active ? t.activeSession : t.endedSession}</StatusBadge></td>
          <td>{session.impersonation ? <span className="settings-impersonation"><ShieldAlert size={13} />{t.impersonationSession}</span> : '—'}</td>
        </tr>) : <tr><td colSpan={6}><div className="finance-empty">{t.noSupport}</div></td></tr>}</tbody>
      </table></div>
    </section>
  }

  function renderSubscription() {
    const sub = store.subscription
    const accessTone = sub.accessLevel === 'full' ? 'success' : sub.accessLevel === 'blocked' ? 'danger' : 'warning'
    const quotas = [
      { label: t.studentsQuota, used: sub.studentsUsed, limit: sub.studentsLimit, unit: '' },
      { label: t.staffQuota, used: sub.staffUsed, limit: sub.staffLimit, unit: '' },
      { label: t.storageQuota, used: sub.storageUsedGb, limit: sub.storageLimitGb, unit: 'GB' },
    ]
    return <div className="settings-sub-grid">
      <section className="academic-panel">
        <div className="finance-panel-header"><div><h2>{t.subscriptionTitle}</h2><p>{t.subscriptionSubtitle}</p></div><StatusBadge tone={accessTone}>{t[`access_${sub.accessLevel}` as keyof typeof t] as string}</StatusBadge></div>
        <div className="settings-sub-info">
          <div><span>{t.plan}</span><strong>{sub.plan[locale]}</strong></div>
          <div><span>{t.coverage}</span><strong>{formatSettingsDate(sub.coverageStart, locale)} — {formatSettingsDate(sub.coverageEnd, locale)}</strong></div>
          <div><span>{t.graceEnds}</span><strong>{formatSettingsDate(sub.graceEnds, locale)}</strong></div>
          <div><span>{t.accessLevel}</span><strong>{t[`access_${sub.accessLevel}` as keyof typeof t] as string}</strong></div>
        </div>
      </section>
      <section className="academic-panel">
        <div className="finance-panel-header"><div><h2>{t.quotas}</h2><p>{t.subscriptionSubtitle}</p></div></div>
        <div className="settings-quota-list">{quotas.map((q) => {
          const pct = q.limit ? Math.min(100, Math.round((q.used / q.limit) * 100)) : 0
          return <div key={q.label} className="settings-quota-row">
            <div className="settings-quota-head"><strong>{q.label}</strong><span>{q.used}{q.unit ? ` ${q.unit}` : ''} / {q.limit}{q.unit ? ` ${q.unit}` : ''}</span></div>
            <div className="quota-track"><i className={pct > 90 ? 'red' : pct > 75 ? 'orange' : 'blue'} style={{ width: `${pct}%` }} /></div>
            <small>{t.remaining}: {Math.max(0, q.limit - q.used)}{q.unit ? ` ${q.unit}` : ''} ({pct}%)</small>
          </div>
        })}</div>
      </section>
      <section className="academic-panel settings-payments-panel">
        <div className="finance-panel-header"><div><h2>{t.paymentsHistory}</h2><p>{sub.plan[locale]}</p></div></div>
        <div className="academic-table-scroll"><table className="academic-table msg-table">
          <thead><tr><th>{t.date}</th><th>{t.amount}</th><th>{t.method}</th><th>{t.reference}</th><th>{t.status}</th></tr></thead>
          <tbody>{sub.payments.length ? sub.payments.map((p) => <tr key={p.id}>
            <td>{formatSettingsDate(p.date, locale)}</td><td><strong>{money(p.amount)}</strong></td>
            <td>{t[p.method as 'transfer' | 'card' | 'cash']}</td><td>{p.reference}</td>
            <td><StatusBadge tone={p.status === 'paid' ? 'success' : p.status === 'pending' ? 'warning' : 'danger'}>{t[p.status as 'paid' | 'pending' | 'failed']}</StatusBadge></td>
          </tr>) : <tr><td colSpan={5}><div className="finance-empty">{t.noPayments}</div></td></tr>}</tbody>
        </table></div>
      </section>
    </div>
  }

  return <div className="finance-page settings-page">
    <section className="academic-heading finance-heading"><div><span className="page-kicker">{t.title}</span><h1>{t.title}</h1><p>{t.subtitle}</p></div></section>
    {toast && <div className="academic-toast finance-toast" role="status"><span>{toast}</span><button onClick={() => setToast('')} aria-label={t.cancel}><X size={15} /></button></div>}
    <nav className="academic-tabs finance-tabs" aria-label={t.title}>
      {tabs.map((item) => <button key={item.id} className={tab === item.id ? 'active' : ''} onClick={() => onTabChange(item.id)}>{item.label}</button>)}
    </nav>
    <div className="exam-stack finance-stack">
      {tab === 'users' && renderUsers()}
      {tab === 'roles' && renderRoles()}
      {tab === 'audit' && renderAudit()}
      {tab === 'support' && renderSupport()}
      {tab === 'subscription' && renderSubscription()}
    </div>
  </div>
}
