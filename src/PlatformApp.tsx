import { FormEvent, ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity, AlertTriangle, ArrowLeft, Ban, Building2, CalendarDays, Check, ClipboardCheck, Clock3,
  Copy, CreditCard, Eye, EyeOff, FileText, GraduationCap, KeyRound, LayoutDashboard, LifeBuoy,
  LockKeyhole, LogOut, Menu, Moon, Plus, ReceiptText, RefreshCw, ShieldAlert, ShieldCheck, Sun,
  Trash2, Users, WalletCards, X,
} from 'lucide-react'
import { Button, FormField, StatusBadge, TextInput } from './components'
import type { Locale } from './i18n'
import { initialStudents, subjectName, teacherName } from './schoolData'
import { initialLessons } from './scheduleData'
import { initialInvoices, initialPayments, invoiceStatus, localized } from './financeData'
import { planLabel, platformTranslations, type PlatformTranslation } from './platformI18n'
import {
  assertSupportActionAllowed, clearAuthSession, formatRemaining, getAccessToken, getActiveSupportSession,
  getCachedAdmin, platformApi, platformDate, platformDateOnly, platformMoney, saveActiveSupportSession,
  saveAuthSession, type CreatePlanInput, type CreateTenantInput, type LoginChallenge, type LocalizedName,
  type PaymentMethod, type Plan, type PlatformAdmin, type SupportAction, type SupportSession,
  type SubscriptionPayment, type SubscriptionPeriod, type Tenant, type TenantStatus,
} from './platformApi'

type Stage = 'checking' | 'login' | 'challenge' | 'ready'
type Section = 'overview' | 'tenants' | 'plans' | 'support'
type SafeView = 'overview' | 'students' | 'schedule' | 'attendance' | 'exams' | 'finance' | 'accounting'

function errorText(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}

export default function PlatformApp() {
  const [stage, setStage] = useState<Stage>(() => (getAccessToken() ? 'checking' : 'login'))
  const [locale, setLocale] = useState<Locale>('ar')
  const [admin, setAdmin] = useState<PlatformAdmin | null>(getCachedAdmin)
  const [challenge, setChallenge] = useState<LoginChallenge | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    document.documentElement.lang = locale
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr'
  }, [locale])

  useEffect(() => {
    if (stage !== 'checking') return
    platformApi.me()
      .then((current) => { setAdmin(current); setStage('ready') })
      .catch(() => { clearAuthSession(); saveActiveSupportSession(null); setAdmin(null); setStage('login') })
  }, [stage])

  const t = platformTranslations[locale]

  if (stage === 'checking') return <div className="pf-boot"><RefreshCw className="spin" size={26} /><span>{t.common.loading}</span></div>

  if (stage === 'login') return <PlatformLogin t={t} locale={locale} setLocale={setLocale} error={error} setError={setError} onChallenge={(next) => { setChallenge(next); setError(''); setStage('challenge') }} />

  if (stage === 'challenge' && challenge) return <PlatformChallenge t={t} locale={locale} setLocale={setLocale} challenge={challenge} onBack={() => { setChallenge(null); setError(''); setStage('login') }} onVerified={(session) => { saveAuthSession(session); setAdmin(session.admin); setChallenge(null); setStage('ready') }} />

  if (!admin) return null

  return <PlatformConsole admin={admin} locale={locale} setLocale={setLocale} onLogout={() => {
    const active = getActiveSupportSession()
    if (active) void platformApi.endSupportSession(active.id).catch(() => undefined)
    clearAuthSession()
    saveActiveSupportSession(null)
    setAdmin(null)
    setChallenge(null)
    setStage('login')
  }} />
}

function PlatformHeader({ t, locale, setLocale, admin, onLogout, compact }: {
  t: PlatformTranslation; locale: Locale; setLocale: (locale: Locale) => void
  admin?: PlatformAdmin | null; onLogout?: () => void; compact?: boolean
}) {
  return <header className={`pf-global-header ${compact ? 'compact' : ''}`}>
    <div className="pf-brand"><span><ShieldCheck size={19} /></span><div><strong>{t.brand}</strong><small>{t.platform}</small></div></div>
    <div className="pf-header-actions">
      <select aria-label={t.language} value={locale} onChange={(event) => setLocale(event.target.value as Locale)}>
        <option value="ar">العربية</option><option value="fr">Français</option><option value="en">English</option>
      </select>
      {platformApi.isDemo && <span className="pf-demo-pill">{t.demo}</span>}
      {admin && <div className="pf-admin-chip"><span>{admin.name.slice(0, 2)}</span><div><strong>{admin.name}</strong><small>{t.admin}</small></div></div>}
      {onLogout && <button className="pf-header-icon" aria-label={t.logout} title={t.logout} onClick={onLogout}><LogOut size={17} /></button>}
    </div>
  </header>
}

function PlatformLogin({ t, locale, setLocale, error, setError, onChallenge }: {
  t: PlatformTranslation; locale: Locale; setLocale: (locale: Locale) => void
  error: string; setError: (value: string) => void; onChallenge: (challenge: LoginChallenge) => void
}) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [shown, setShown] = useState(false)
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  async function submit(event: FormEvent) {
    event.preventDefault()
    const next: Record<string, string> = {}
    if (!email) next.email = t.auth.required
    else if (!/^\S+@\S+\.\S+$/.test(email)) next.email = t.auth.invalidEmail
    if (!password) next.password = t.auth.required
    setErrors(next)
    if (Object.keys(next).length) return
    setBusy(true); setError('')
    try {
      onChallenge(await platformApi.login(email, password))
    } catch (caught) {
      setError(errorText(caught) || t.auth.invalidCredentials)
    } finally {
      setBusy(false)
    }
  }

  return <div className="pf-auth-page">
    <PlatformHeader t={t} locale={locale} setLocale={setLocale} />
    <main className="pf-auth-layout">
      <section className="pf-auth-visual">
        <div className="pf-auth-grid" />
        <div className="pf-auth-visual-content">
          <span><ShieldCheck size={34} /></span>
          <h1>{t.tagline}</h1>
          <p>{t.auth.twoFactorTitle}</p>
          <div className="pf-auth-note"><LockKeyhole size={16} />{t.support.writeHint}</div>
        </div>
      </section>
      <section className="pf-auth-form-side">
        <form className="pf-auth-card" onSubmit={submit}>
          <div className="pf-auth-heading"><span><KeyRound size={24} /></span><h2>{t.auth.loginTitle}</h2><p>{t.auth.loginSubtitle}</p></div>
          {error && <div className="pf-alert danger" role="alert"><AlertTriangle size={17} />{error}</div>}
          <TextInput label={t.auth.email} type="email" value={email} autoComplete="username" error={errors.email} onChange={(event) => setEmail(event.target.value)} />
          <FormField label={t.auth.password} error={errors.password}>
            <div className="pf-password-input">
              <input type={shown ? 'text' : 'password'} value={password} autoComplete="current-password" onChange={(event) => setPassword(event.target.value)} />
              <button type="button" aria-label={shown ? t.common.close : t.common.copy} onClick={() => setShown(!shown)}>{shown ? <EyeOff size={17} /> : <Eye size={17} />}</button>
            </div>
          </FormField>
          <Button type="submit" className="pf-auth-submit" disabled={busy}>{busy ? t.common.loading : t.auth.signIn}</Button>
        </form>
      </section>
    </main>
  </div>
}

function PlatformChallenge({ t, locale, setLocale, challenge, onBack, onVerified }: {
  t: PlatformTranslation; locale: Locale; setLocale: (locale: Locale) => void
  challenge: LoginChallenge; onBack: () => void; onVerified: (session: import('./platformApi').PlatformAuthSession) => void
}) {
  const [digits, setDigits] = useState(['', '', '', '', '', ''])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const inputs = useRef<Array<HTMLInputElement | null>>([])

  function changeDigit(index: number, value: string) {
    const digit = value.replace(/\D/g, '').slice(-1)
    const next = [...digits]
    next[index] = digit
    setDigits(next)
    setError('')
    if (digit && index < 5) inputs.current[index + 1]?.focus()
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    const code = digits.join('')
    if (code.length !== 6) { setError(t.auth.wrongCode); return }
    setBusy(true); setError('')
    try {
      onVerified(await platformApi.verify2fa(challenge.challengeToken, code))
    } catch (caught) {
      setError(errorText(caught) || t.auth.wrongCode)
      setDigits(['', '', '', '', '', ''])
      inputs.current[0]?.focus()
    } finally {
      setBusy(false)
    }
  }

  return <div className="pf-auth-page">
    <PlatformHeader t={t} locale={locale} setLocale={setLocale} />
    <main className="pf-auth-layout">
      <section className="pf-auth-visual">
        <div className="pf-auth-grid" />
        <div className="pf-auth-visual-content">
          <span><ShieldAlert size={34} /></span>
          <h1>{t.auth.twoFactorTitle}</h1>
          <p>{challenge.email}</p>
        </div>
      </section>
      <section className="pf-auth-form-side">
        <form className="pf-auth-card pf-challenge-card" onSubmit={submit}>
          <div className="pf-auth-heading"><span><ShieldCheck size={24} /></span><h2>{t.auth.twoFactorTitle}</h2><p>{t.auth.twoFactorSubtitle}</p></div>
          {error && <div className="pf-alert danger" role="alert"><AlertTriangle size={17} />{error}</div>}
          <FormField label={t.auth.code} error={error}>
            <div className="pf-otp-row" dir="ltr">
              {digits.map((digit, index) => <input key={index} ref={(element) => { inputs.current[index] = element }} value={digit} inputMode="numeric" maxLength={1} aria-label={`${t.auth.code} ${index + 1}`} onChange={(event) => changeDigit(index, event.target.value)} onKeyDown={(event) => { if (event.key === 'Backspace' && !digits[index] && index > 0) inputs.current[index - 1]?.focus() }} />)}
            </div>
          </FormField>
          <p className="pf-demo-hint">{t.auth.demoHint}</p>
          <Button type="submit" className="pf-auth-submit" disabled={busy}>{busy ? t.auth.authenticating : t.auth.verify}</Button>
          <button type="button" className="pf-text-action" onClick={onBack}><ArrowLeft size={15} />{t.auth.back}</button>
        </form>
      </section>
    </main>
  </div>
}

function PlatformConsole({ admin, locale, setLocale, onLogout }: {
  admin: PlatformAdmin; locale: Locale; setLocale: (locale: Locale) => void; onLogout: () => void
}) {
  const t = platformTranslations[locale]
  const [section, setSection] = useState<Section>('overview')
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [plans, setPlans] = useState<Plan[]>([])
  const [sessions, setSessions] = useState<SupportSession[]>([])
  const [payments, setPayments] = useState<SubscriptionPayment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [dark, setDark] = useState(false)
  const [now, setNow] = useState(Date.now())
  const [activeSupport, setActiveSupport] = useState<SupportSession | null>(() => getActiveSupportSession())
  const [impersonating, setImpersonating] = useState(() => Boolean(getActiveSupportSession()))
  const [billingTenant, setBillingTenant] = useState<Tenant | null>(null)
  const [tenantModal, setTenantModal] = useState(false)
  const [planModal, setPlanModal] = useState<Plan | 'new' | null>(null)
  const [supportTenant, setSupportTenant] = useState<Tenant | null>(null)
  const [statusConfirm, setStatusConfirm] = useState<{ tenant: Tenant; status: TenantStatus } | null>(null)
  const [deletePlan, setDeletePlan] = useState<Plan | null>(null)
  const endingRef = useRef(false)

  const refresh = useCallback(async () => {
    const [tenantList, planList, sessionList] = await Promise.all([
      platformApi.listTenants(), platformApi.listPlans(), platformApi.listSupportSessions(),
    ])
    setTenants(tenantList)
    setPlans(planList)
    setSessions(sessionList)
    const lists = await Promise.all(tenantList.map((tenant) => platformApi.listPayments(tenant.id).catch(() => [] as SubscriptionPayment[])))
    setPayments(lists.flat())
    setLoading(false)
  }, [])

  useEffect(() => {
    refresh().catch((caught) => { setError(errorText(caught)); setLoading(false) })
  }, [refresh])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
  }, [dark])

  useEffect(() => {
    if (!activeSupport || activeSupport.status !== 'active' || now < activeSupport.expiresAt || endingRef.current) return
    endingRef.current = true
    void platformApi.endSupportSession(activeSupport.id)
      .catch(() => undefined)
      .finally(() => {
        setActiveSupport(null)
        saveActiveSupportSession(null)
        setImpersonating(false)
        setToast(t.support.expired)
        endingRef.current = false
        void refresh().catch(() => undefined)
      })
  }, [activeSupport, now, refresh, t.support.expired])

  async function changeStatus() {
    if (!statusConfirm) return
    try {
      const updated = await platformApi.setTenantStatus(statusConfirm.tenant.id, statusConfirm.status)
      setTenants((current) => current.map((tenant) => (tenant.id === updated.id ? updated : tenant)))
      setToast(t.common.saved)
      setStatusConfirm(null)
    } catch (caught) { setError(errorText(caught)) }
  }

  async function removePlan() {
    if (!deletePlan) return
    try {
      await platformApi.deletePlan(deletePlan.id)
      setToast(t.common.saved)
      setDeletePlan(null)
      await refresh()
    } catch (caught) {
      setError(errorText(caught) === 'Plan in use' ? t.plans.inUse : errorText(caught))
      setDeletePlan(null)
    }
  }

  async function endSupport(showToast = true) {
    if (!activeSupport) return
    try {
      const ended = await platformApi.endSupportSession(activeSupport.id)
      setSessions((current) => current.map((item) => (item.id === ended.id ? ended : item)))
      if (showToast) setToast(t.support.ended)
    } catch (caught) {
      setError(errorText(caught))
    } finally {
      setActiveSupport(null)
      saveActiveSupportSession(null)
      setImpersonating(false)
    }
  }

  function startSupport(session: SupportSession) {
    setActiveSupport(session)
    saveActiveSupportSession(session)
    setSessions((current) => [session, ...current])
    setSupportTenant(null)
    setImpersonating(true)
    setToast(t.support.started)
  }

  const activeSessions = sessions.filter((session) => session.status === 'active')
  const monthPayments = payments.filter((payment) => payment.status === 'recorded' && payment.paidAt.slice(0, 7) === new Date().toISOString().slice(0, 7))
  const monthTotal = monthPayments.reduce((sum, payment) => sum + payment.amount, 0)
  const impersonatedTenant = tenants.find((tenant) => tenant.id === activeSupport?.tenantId)

  return <div className={`pf-shell ${dark ? 'dark' : ''}`}>
    <PlatformHeader t={t} locale={locale} setLocale={setLocale} admin={admin} onLogout={() => { if (activeSupport) void endSupport(false); onLogout() }} />

    {activeSupport && <div className="pf-support-banner" role="alert">
      <span className="pf-support-banner-icon"><ShieldAlert size={20} /></span>
      <div className="pf-support-banner-copy">
        <strong>{t.support.impersonating}</strong>
        <span>{activeSupport.tenantName} · {activeSupport.writeAccess ? t.support.writeSession : t.support.readOnlySession} · {t.support.remaining}: <b dir="ltr">{formatRemaining(activeSupport.expiresAt - now, locale)}</b></span>
      </div>
      <button onClick={() => void endSupport()}><X size={15} />{t.support.endSession}</button>
    </div>}

    {impersonating && activeSupport ? <ImpersonationView
      t={t} locale={locale} session={activeSupport} tenantName={impersonatedTenant?.name ?? activeSupport.tenantName}
      now={now} onEnd={() => void endSupport()} onToast={setToast}
    /> : <div className="pf-layout">
      {mobileOpen && <button className="pf-overlay" aria-label={t.common.close} onClick={() => setMobileOpen(false)} />}
      <aside className={`pf-sidebar ${mobileOpen ? 'open' : ''}`}>
        <nav>
          <p>{t.platform}</p>
          <NavButton icon={<LayoutDashboard size={18} />} label={t.nav.overview} active={section === 'overview'} onClick={() => { setSection('overview'); setMobileOpen(false) }} />
          <NavButton icon={<Building2 size={18} />} label={t.nav.tenants} active={section === 'tenants'} onClick={() => { setSection('tenants'); setMobileOpen(false) }} />
          <NavButton icon={<CreditCard size={18} />} label={t.nav.plans} active={section === 'plans'} onClick={() => { setSection('plans'); setMobileOpen(false) }} />
          <NavButton icon={<LifeBuoy size={18} />} label={t.nav.support} active={section === 'support'} badge={activeSessions.length || undefined} onClick={() => { setSection('support'); setMobileOpen(false) }} />
        </nav>
        <div className="pf-sidebar-foot"><ShieldCheck size={15} /><span>{t.support.writeHint}</span></div>
      </aside>

      <main className="pf-main">
        <div className="pf-topbar">
          <button className="pf-menu" aria-label={t.nav.overview} onClick={() => setMobileOpen(true)}><Menu size={19} /></button>
          <div><span>{t.platform}</span><b>{t[section === 'overview' ? 'overview' : section].title}</b></div>
          <div className="pf-top-actions">
            <button className="pf-icon-button" title={t.theme} onClick={() => setDark(!dark)}>{dark ? <Sun size={17} /> : <Moon size={17} />}</button>
            <button className="pf-icon-button" title={t.common.loading} onClick={() => void refresh().catch((caught) => setError(errorText(caught)))}><RefreshCw size={17} /></button>
          </div>
        </div>

        {error && <div className="pf-alert inline danger" role="alert"><AlertTriangle size={17} />{error}<button onClick={() => setError('')} aria-label={t.common.close}><X size={15} /></button></div>}

        {loading ? <div className="pf-loading"><RefreshCw className="spin" size={24} /><span>{t.common.loading}</span></div> : <>
          {section === 'overview' && <OverviewView t={t} locale={locale} tenants={tenants} plans={plans} sessions={activeSessions} payments={monthPayments} total={monthTotal} onNavigate={setSection} />}
          {section === 'tenants' && <TenantsView t={t} locale={locale} tenants={tenants} plans={plans} onNew={() => setTenantModal(true)} onBilling={setBillingTenant} onSupport={setSupportTenant} onStatus={(tenant, status) => setStatusConfirm({ tenant, status })} />}
          {section === 'plans' && <PlansView t={t} locale={locale} plans={plans} tenants={tenants} onNew={() => setPlanModal('new')} onEdit={setPlanModal} onDelete={setDeletePlan} />}
          {section === 'support' && <SupportView t={t} locale={locale} sessions={sessions} tenants={tenants} onStart={() => setSupportTenant(tenants[0] ?? null)} onEnd={(session) => { setActiveSupport(session); void endSupport() }} activeId={activeSupport?.id} />}
        </>}
      </main>
    </div>}

    {tenantModal && <TenantModal t={t} plans={plans} onClose={() => setTenantModal(false)} onCreated={async (result) => {
      setTenantModal(false)
      setToast(t.tenants.provisioned)
      await refresh()
      void result
    }} />}
    {planModal && <PlanModal t={t} plan={planModal === 'new' ? null : planModal} onClose={() => setPlanModal(null)} onSaved={async () => { setPlanModal(null); setToast(t.common.saved); await refresh() }} />}
    {supportTenant && <SupportModal t={t} tenants={tenants} initialTenant={supportTenant} onClose={() => setSupportTenant(null)} onStarted={startSupport} />}
    {billingTenant && <BillingDrawer t={t} locale={locale} tenant={billingTenant} onClose={() => setBillingTenant(null)} onChanged={refresh} onToast={setToast} />}

    <ConsentDialog open={Boolean(statusConfirm)} title={statusConfirm?.status === 'suspended' ? t.tenants.suspendTitle : t.tenants.activateTitle} body={statusConfirm?.status === 'suspended' ? t.tenants.suspendBody : t.tenants.activateBody} confirmLabel={statusConfirm?.status === 'suspended' ? t.tenants.suspend : t.tenants.activate} cancelLabel={t.common.cancel} onConfirm={() => void changeStatus()} onCancel={() => setStatusConfirm(null)} />
    <ConsentDialog open={Boolean(deletePlan)} title={t.plans.deleteTitle} body={t.plans.deleteBody} confirmLabel={t.common.delete} cancelLabel={t.common.cancel} danger onConfirm={() => void removePlan()} onCancel={() => setDeletePlan(null)} />

    {toast && <div className="pf-toast" role="status"><Check size={16} />{toast}<button onClick={() => setToast('')} aria-label={t.common.close}><X size={14} /></button></div>}
  </div>
}

function NavButton({ icon, label, active, badge, onClick }: { icon: ReactNode; label: string; active?: boolean; badge?: number; onClick: () => void }) {
  return <button className={`pf-nav-item ${active ? 'active' : ''}`} onClick={onClick}>{icon}<span>{label}</span>{badge ? <b>{badge}</b> : null}</button>
}

function PageHeading({ title, subtitle, action }: { title: string; subtitle: string; action?: ReactNode }) {
  return <div className="pf-page-heading"><div><h1>{title}</h1><p>{subtitle}</p></div>{action}</div>
}

function OverviewView({ t, locale, tenants, plans, sessions, payments, total, onNavigate }: {
  t: PlatformTranslation; locale: Locale; tenants: Tenant[]; plans: Plan[]; sessions: SupportSession[]
  payments: SubscriptionPayment[]; total: number; onNavigate: (section: Section) => void
}) {
  const activePlans = plans.filter((plan) => plan.active).length
  const suspended = tenants.filter((tenant) => tenant.status === 'suspended').length
  const metrics = [
    { icon: <Building2 size={19} />, label: t.overview.tenants, value: String(tenants.length), meta: `${tenants.length - suspended} ${t.overview.activeTenants}` },
    { icon: <Ban size={19} />, label: t.overview.suspendedTenants, value: String(suspended), meta: t.common.status },
    { icon: <CreditCard size={19} />, label: t.overview.plans, value: String(activePlans), meta: t.plans.title },
    { icon: <LifeBuoy size={19} />, label: t.overview.activeSessions, value: String(sessions.length), meta: t.nav.support },
    { icon: <WalletCards size={19} />, label: t.overview.collected, value: platformMoney(total, locale), meta: `${payments.length} ${t.billing.payments}` },
  ]
  return <div className="pf-page">
    <PageHeading title={t.overview.title} subtitle={t.overview.subtitle} />
    <div className="pf-metric-grid">{metrics.map((metric) => <article className="pf-metric" key={metric.label}><span>{metric.icon}</span><small>{metric.label}</small><strong>{metric.value}</strong><p>{metric.meta}</p></article>)}</div>
    <section className="pf-card">
      <header className="pf-card-head"><div><h2>{t.overview.recent}</h2><p>{t.overview.subtitle}</p></div><Button variant="ghost" onClick={() => onNavigate('tenants')}>{t.overview.viewAll}</Button></header>
      {tenants.length === 0 ? <div className="pf-empty">{t.overview.noRecent}</div> : <div className="pf-table-scroll"><table className="pf-table"><thead><tr><th>{t.common.name}</th><th>{t.common.owner}</th><th>{t.common.plan}</th><th>{t.common.status}</th><th>{t.common.createdAt}</th></tr></thead><tbody>
        {tenants.slice(0, 5).map((tenant) => <tr key={tenant.id}><td><strong>{tenant.name}</strong><small dir="ltr">{tenant.slug}</small></td><td>{tenant.owner.name}<small dir="ltr">{tenant.owner.email}</small></td><td>{planLabel(plans.find((plan) => plan.id === tenant.planId)?.name ?? { ar: '—', fr: '—', en: '—' } as LocalizedName, locale)}</td><td><StatusBadge tone={tenant.status === 'active' ? 'success' : 'danger'}>{tenant.status === 'active' ? t.common.active : t.common.suspended}</StatusBadge></td><td>{platformDate(tenant.createdAt, locale)}</td></tr>)}
      </tbody></table></div>}
    </section>
  </div>
}

function TenantsView({ t, locale, tenants, plans, onNew, onBilling, onSupport, onStatus }: {
  t: PlatformTranslation; locale: Locale; tenants: Tenant[]; plans: Plan[]
  onNew: () => void; onBilling: (tenant: Tenant) => void; onSupport: (tenant: Tenant) => void
  onStatus: (tenant: Tenant, status: TenantStatus) => void
}) {
  const [query, setQuery] = useState('')
  const filtered = useMemo(() => tenants.filter((tenant) => {
    const needle = query.trim().toLowerCase()
    return !needle || [tenant.name, tenant.slug, tenant.owner.name, tenant.owner.email].some((value) => value.toLowerCase().includes(needle))
  }), [query, tenants])

  return <div className="pf-page">
    <PageHeading title={t.tenants.title} subtitle={t.tenants.subtitle} action={<Button icon={<Plus size={16} />} onClick={onNew}>{t.tenants.newTenant}</Button>} />
    <section className="pf-card">
      <header className="pf-card-head"><div><h2>{t.tenants.title}</h2><p>{filtered.length} / {tenants.length}</p></div><input className="pf-search" value={query} placeholder={t.tenants.searchPlaceholder} onChange={(event) => setQuery(event.target.value)} /></header>
      {filtered.length === 0 ? <div className="pf-empty">{t.tenants.noTenants}</div> : <div className="pf-table-scroll"><table className="pf-table"><thead><tr>
        <th>{t.common.name}</th><th>{t.common.owner}</th><th>{t.common.plan}</th><th>{t.common.students}</th><th>{t.common.status}</th><th>{t.tenants.mrr}</th><th>{t.common.actions}</th>
      </tr></thead><tbody>
        {filtered.map((tenant) => {
          const plan = plans.find((item) => item.id === tenant.planId)
          return <tr key={tenant.id}>
            <td><strong>{tenant.name}</strong><small dir="ltr">{tenant.slug}</small></td>
            <td>{tenant.owner.name}<small dir="ltr">{tenant.owner.email}</small></td>
            <td>{plan ? planLabel(plan.name, locale) : '—'}</td>
            <td>{tenant.students}</td>
            <td><StatusBadge tone={tenant.status === 'active' ? 'success' : 'danger'}>{tenant.status === 'active' ? t.common.active : t.common.suspended}</StatusBadge></td>
            <td>{plan ? platformMoney(plan.monthlyPrice, locale) : '—'}</td>
            <td><div className="pf-row-actions">
              <button title={t.tenants.billing} onClick={() => onBilling(tenant)}><ReceiptText size={16} /></button>
              <button title={t.tenants.support} onClick={() => onSupport(tenant)}><LifeBuoy size={16} /></button>
              {tenant.status === 'active' ? <button title={t.tenants.suspend} onClick={() => onStatus(tenant, 'suspended')}><Ban size={16} /></button> : <button title={t.tenants.activate} onClick={() => onStatus(tenant, 'active')}><Check size={16} /></button>}
            </div></td>
          </tr>
        })}
      </tbody></table></div>}
    </section>
  </div>
}

function PlansView({ t, locale, plans, tenants, onNew, onEdit, onDelete }: {
  t: PlatformTranslation; locale: Locale; plans: Plan[]; tenants: Tenant[]
  onNew: () => void; onEdit: (plan: Plan) => void; onDelete: (plan: Plan) => void
}) {
  return <div className="pf-page">
    <PageHeading title={t.plans.title} subtitle={t.plans.subtitle} action={<Button icon={<Plus size={16} />} onClick={onNew}>{t.plans.newPlan}</Button>} />
    <section className="pf-card">
      <header className="pf-card-head"><div><h2>{t.plans.title}</h2><p>{plans.length}</p></div></header>
      {plans.length === 0 ? <div className="pf-empty">{t.plans.noPlans}</div> : <div className="pf-table-scroll"><table className="pf-table"><thead><tr>
        <th>{t.plans.code}</th><th>{t.common.name}</th><th>{t.plans.price}</th><th>{t.plans.studentLimit}</th><th>{t.plans.features}</th><th>{t.common.status}</th><th>{t.common.actions}</th>
      </tr></thead><tbody>
        {plans.map((plan) => <tr key={plan.id}>
          <td><code dir="ltr">{plan.code}</code></td>
          <td><strong>{planLabel(plan.name, locale)}</strong><small>{plan.name.ar}</small></td>
          <td>{platformMoney(plan.monthlyPrice, locale)}</td>
          <td>{plan.studentLimit} {t.plans.studentsShort}</td>
          <td><div className="pf-chip-row">{plan.features.map((feature) => <span className="pf-chip" key={feature}>{feature}</span>)}</div></td>
          <td><StatusBadge tone={plan.active ? 'success' : 'warning'}>{plan.active ? t.common.active : t.common.suspended}</StatusBadge></td>
          <td><div className="pf-row-actions">
            <button title={t.common.edit} onClick={() => onEdit(plan)}><FileText size={16} /></button>
            <button title={t.common.delete} onClick={() => onDelete(plan)} disabled={tenants.some((tenant) => tenant.planId === plan.id)}><Trash2 size={16} /></button>
          </div></td>
        </tr>)}
      </tbody></table></div>}
    </section>
  </div>
}

function SupportView({ t, locale, sessions, tenants, onStart, onEnd, activeId }: {
  t: PlatformTranslation; locale: Locale; sessions: SupportSession[]; tenants: Tenant[]
  onStart: () => void; onEnd: (session: SupportSession) => void; activeId?: string
}) {
  const active = sessions.filter((session) => session.status === 'active')
  const past = sessions.filter((session) => session.status !== 'active')
  const renderRows = (rows: SupportSession[]) => rows.map((session) => <tr key={session.id}>
    <td><strong>{session.supportAdmin}</strong><small dir="ltr">{session.id}</small></td>
    <td>{tenants.find((tenant) => tenant.id === session.tenantId)?.name ?? session.tenantName}</td>
    <td>{session.reason}</td>
    <td><StatusBadge tone={session.writeAccess ? 'warning' : 'success'}>{session.writeAccess ? t.common.writeAccess : t.common.readOnly}</StatusBadge></td>
    <td>{platformDate(session.startedAt, locale)}</td>
    <td>{session.endedAt ? platformDate(session.endedAt, locale) : '—'}</td>
    <td>{session.status === 'active' ? <button className="pf-link danger" onClick={() => onEnd(session)}>{t.support.endSession}</button> : '—'}</td>
  </tr>)

  return <div className="pf-page">
    <PageHeading title={t.support.title} subtitle={t.support.subtitle} action={<Button icon={<Plus size={16} />} onClick={onStart} disabled={tenants.length === 0}>{t.support.startSession}</Button>} />
    <section className="pf-card">
      <header className="pf-card-head"><div><h2>{t.support.activeSessions}</h2><p>{active.length}</p></div></header>
      {active.length === 0 ? <div className="pf-empty">{t.support.noSessions}</div> : <div className="pf-table-scroll"><table className="pf-table"><thead><tr><th>{t.platform}</th><th>{t.support.tenant}</th><th>{t.common.reason}</th><th>{t.common.writeAccess}</th><th>{t.support.started}</th><th>{t.support.endSession}</th><th>{t.common.actions}</th></tr></thead><tbody>
        {renderRows(active.filter((session) => session.id === activeId || session.status === 'active'))}
      </tbody></table></div>}
    </section>
    <section className="pf-card">
      <header className="pf-card-head"><div><h2>{t.support.pastSessions}</h2><p>{past.length}</p></div></header>
      {past.length === 0 ? <div className="pf-empty">{t.support.noSessions}</div> : <div className="pf-table-scroll"><table className="pf-table"><thead><tr><th>{t.platform}</th><th>{t.support.tenant}</th><th>{t.common.reason}</th><th>{t.common.writeAccess}</th><th>{t.support.started}</th><th>{t.support.ended}</th><th>{t.common.actions}</th></tr></thead><tbody>
        {renderRows(past)}
      </tbody></table></div>}
    </section>
  </div>
}

function Modal({ title, subtitle, onClose, children, wide }: { title: string; subtitle?: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return <div className="pf-modal-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <div className={`pf-modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} onKeyDown={(event) => { if (event.key === 'Escape') onClose() }}>
      <header><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div><button type="button" onClick={onClose} aria-label={title}><X size={18} aria-hidden="true" /></button></header>
      {children}
    </div>
  </div>
}

function ConsentDialog({ open, title, body, confirmLabel, cancelLabel, onConfirm, onCancel, danger }: {
  open: boolean; title: string; body: string; confirmLabel: string; cancelLabel: string
  onConfirm: () => void; onCancel: () => void; danger?: boolean
}) {
  if (!open) return null
  return <div className="pf-modal-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) onCancel() }}>
    <div className="pf-modal small" role="alertdialog" aria-modal="true" aria-label={title} tabIndex={-1} onKeyDown={(event) => { if (event.key === 'Escape') onCancel() }}>
      <header><div><h2>{title}</h2><p>{body}</p></div></header>
      <footer className="pf-modal-footer"><Button variant="secondary" onClick={onCancel}>{cancelLabel}</Button><Button autoFocus variant={danger ? 'danger' : 'primary'} onClick={onConfirm}>{confirmLabel}</Button></footer>
    </div>
  </div>
}

function TenantModal({ t, plans, onClose, onCreated }: {
  t: PlatformTranslation; plans: Plan[]
  onClose: () => void; onCreated: (result: { owner: import('./platformApi').TenantOwner }) => void
}) {
  const [form, setForm] = useState<CreateTenantInput>({ name: '', slug: '', planId: plans[0]?.id ?? '', ownerName: '', ownerEmail: '', periodLabel: '2026-12' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [created, setCreated] = useState<import('./platformApi').TenantOwner | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!form.name.trim() || !form.slug.trim() || !form.ownerName.trim() || !form.ownerEmail.includes('@')) { setError(t.common.required); return }
    setBusy(true); setError('')
    try {
      const result = await platformApi.createTenant(form)
      setCreated(result.owner)
    } catch (caught) { setError(errorText(caught)) } finally { setBusy(false) }
  }

  return <Modal title={t.tenants.newTenant} subtitle={t.tenants.subtitle} onClose={onClose}>
    {created ? <div className="pf-modal-body">
      <div className="pf-alert success"><Check size={18} />{t.tenants.provisioned}</div>
      <div className="pf-created-owner"><div><span>{t.tenants.ownerName}</span><strong>{created.name}</strong></div><div><span>{t.common.email}</span><strong dir="ltr">{created.email}</strong></div><div><span>{t.tenants.temporaryPassword}</span><code dir="ltr">{created.temporaryPassword}</code></div></div>
      <footer className="pf-modal-footer"><Button onClick={() => { onCreated({ owner: created }); onClose() }}>{t.common.close}</Button></footer>
    </div> : <form className="pf-modal-body pf-form" onSubmit={submit}>
      {error && <div className="pf-alert danger" role="alert"><AlertTriangle size={17} />{error}</div>}
      <div className="pf-form-grid">
        <TextInput label={t.tenants.tenantName} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
        <TextInput label={t.tenants.slug} value={form.slug} onChange={(event) => setForm({ ...form, slug: event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') })} />
        <TextInput label={t.tenants.ownerName} value={form.ownerName} onChange={(event) => setForm({ ...form, ownerName: event.target.value })} />
        <TextInput label={t.tenants.ownerEmail} type="email" value={form.ownerEmail} onChange={(event) => setForm({ ...form, ownerEmail: event.target.value })} />
        <FormField label={t.tenants.initialPlan}><select value={form.planId} onChange={(event) => setForm({ ...form, planId: event.target.value })}>{plans.map((plan) => <option key={plan.id} value={plan.id}>{plan.code}</option>)}</select></FormField>
        <TextInput label={t.tenants.periodLabel} value={form.periodLabel} onChange={(event) => setForm({ ...form, periodLabel: event.target.value })} />
      </div>
      <footer className="pf-modal-footer"><Button variant="secondary" type="button" onClick={onClose}>{t.common.cancel}</Button><Button type="submit" disabled={busy}>{busy ? t.common.loading : t.tenants.create}</Button></footer>
    </form>}
  </Modal>
}

function PlanModal({ t, plan, onClose, onSaved }: {
  t: PlatformTranslation; plan: Plan | null; onClose: () => void; onSaved: () => void
}) {
  const [form, setForm] = useState<CreatePlanInput>(plan ? {
    code: plan.code, name: { ...plan.name }, monthlyPrice: plan.monthlyPrice,
    studentLimit: plan.studentLimit, features: [...plan.features], active: plan.active,
  } : { code: '', name: { ar: '', fr: '', en: '' }, monthlyPrice: 0, studentLimit: 100, features: [], active: true })
  const [features, setFeatures] = useState((plan?.features ?? []).join(', '))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!form.code.trim() || !form.name.ar.trim() || !form.name.fr.trim() || !form.name.en.trim()) { setError(t.plans.required); return }
    setBusy(true); setError('')
    const payload: CreatePlanInput = { ...form, features: features.split(',').map((item) => item.trim()).filter(Boolean) }
    try {
      if (plan) await platformApi.updatePlan(plan.id, payload)
      else await platformApi.createPlan(payload)
      onSaved()
    } catch (caught) {
      const text = errorText(caught)
      setError(text === 'Duplicate code' ? t.plans.duplicate : text)
    } finally { setBusy(false) }
  }

  return <Modal title={plan ? t.plans.editPlan : t.plans.newPlan} subtitle={t.plans.subtitle} onClose={onClose}>
    <form className="pf-modal-body pf-form" onSubmit={submit}>
      {error && <div className="pf-alert danger" role="alert"><AlertTriangle size={17} />{error}</div>}
      <div className="pf-form-grid">
        <TextInput label={t.plans.code} value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase().replace(/\s/g, '') })} />
        <TextInput label={t.plans.price} inputMode="numeric" value={(form.monthlyPrice / 100).toFixed(2)} onChange={(event) => setForm({ ...form, monthlyPrice: Math.round(Number(event.target.value || 0) * 100) })} />
        <TextInput label={t.plans.nameAr} value={form.name.ar} onChange={(event) => setForm({ ...form, name: { ...form.name, ar: event.target.value } })} />
        <TextInput label={t.plans.nameFr} value={form.name.fr} onChange={(event) => setForm({ ...form, name: { ...form.name, fr: event.target.value } })} />
        <TextInput label={t.plans.nameEn} value={form.name.en} onChange={(event) => setForm({ ...form, name: { ...form.name, en: event.target.value } })} />
        <TextInput label={t.plans.studentLimit} inputMode="numeric" value={form.studentLimit} onChange={(event) => setForm({ ...form, studentLimit: Number(event.target.value || 0) })} />
      </div>
      <FormField label={t.plans.features}><input value={features} onChange={(event) => setFeatures(event.target.value)} /></FormField>
      <label className="pf-switch"><input type="checkbox" checked={form.active} onChange={(event) => setForm({ ...form, active: event.target.checked })} /><span>{t.plans.active}</span></label>
      <footer className="pf-modal-footer"><Button variant="secondary" type="button" onClick={onClose}>{t.common.cancel}</Button><Button type="submit" disabled={busy}>{busy ? t.common.loading : t.common.save}</Button></footer>
    </form>
  </Modal>
}

function SupportModal({ t, tenants, initialTenant, onClose, onStarted }: {
  t: PlatformTranslation; tenants: Tenant[]; initialTenant: Tenant
  onClose: () => void; onStarted: (session: SupportSession) => void
}) {
  const [tenantId, setTenantId] = useState(initialTenant.id)
  const [reason, setReason] = useState('')
  const [writeAccess, setWriteAccess] = useState(false)
  const [duration, setDuration] = useState(30)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const reasonValid = reason.trim().length >= 10

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!reasonValid) { setError(t.support.reasonShort); return }
    setBusy(true); setError('')
    try {
      onStarted(await platformApi.startSupportSession({ tenantId, reason, writeAccess, durationMinutes: duration }))
    } catch (caught) { setError(errorText(caught)) } finally { setBusy(false) }
  }

  return <Modal title={t.support.startSession} subtitle={t.support.subtitle} onClose={onClose}>
    <form className="pf-modal-body pf-form" onSubmit={submit}>
      <div className="pf-alert warning"><ShieldAlert size={18} />{t.support.writeHint}</div>
      {error && <div className="pf-alert danger" role="alert"><AlertTriangle size={17} />{error}</div>}
      <FormField label={t.support.tenant}><select value={tenantId} onChange={(event) => setTenantId(event.target.value)}>{tenants.filter((tenant) => tenant.status === 'active').map((tenant) => <option key={tenant.id} value={tenant.id}>{tenant.name}</option>)}</select></FormField>
      <FormField label={t.support.reason} error={!reasonValid && reason ? t.support.reasonShort : undefined}>
        <textarea rows={3} value={reason} placeholder={t.support.reasonHint} onChange={(event) => { setReason(event.target.value); setError('') }} />
      </FormField>
      <div className="pf-form-grid">
        <FormField label={t.support.duration}><select value={duration} onChange={(event) => setDuration(Number(event.target.value))}><option value={15}>15 {t.support.minutes}</option><option value={30}>30 {t.support.minutes}</option><option value={60}>60 {t.support.minutes}</option></select></FormField>
        <label className="pf-switch"><input type="checkbox" checked={writeAccess} onChange={(event) => setWriteAccess(event.target.checked)} /><span>{t.support.writeToggle}</span></label>
      </div>
      <p className="pf-fine-print">{t.support.reasonHint}</p>
      <footer className="pf-modal-footer"><Button variant="secondary" type="button" onClick={onClose}>{t.common.cancel}</Button><Button type="submit" disabled={busy || !reasonValid}>{busy ? t.common.loading : t.support.start}</Button></footer>
    </form>
  </Modal>
}

function BillingDrawer({ t, locale, tenant, onClose, onChanged, onToast }: {
  t: PlatformTranslation; locale: Locale; tenant: Tenant; onClose: () => void
  onChanged: () => Promise<void>; onToast: (value: string) => void
}) {
  const [periods, setPeriods] = useState<SubscriptionPeriod[]>([])
  const [payments, setPayments] = useState<SubscriptionPayment[]>([])
  const [periodId, setPeriodId] = useState('')
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<PaymentMethod>('transfer')
  const [reference, setReference] = useState('')
  const [paidAt, setPaidAt] = useState(new Date().toISOString().slice(0, 10))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [voidPeriod, setVoidPeriod] = useState<SubscriptionPeriod | null>(null)

  const load = useCallback(async () => {
    const [periodList, paymentList] = await Promise.all([platformApi.listPeriods(tenant.id), platformApi.listPayments(tenant.id)])
    setPeriods(periodList)
    setPayments(paymentList)
    setPeriodId((current) => current || periodList.find((period) => period.status === 'due')?.id || periodList[0]?.id || '')
  }, [tenant.id])

  useEffect(() => { void load().catch((caught) => setError(errorText(caught))) }, [load])

  const total = payments.filter((payment) => payment.status === 'recorded').reduce((sum, payment) => sum + payment.amount, 0)

  async function record(event: FormEvent) {
    event.preventDefault()
    const numeric = Number(amount)
    if (!periodId || !(numeric > 0) || !reference.trim()) { setError(t.billing.referenceRequired); return }
    setBusy(true); setError('')
    try {
      await platformApi.recordPayment({ tenantId: tenant.id, periodId, amount: Math.round(numeric * 100), method, reference, paidAt })
      setAmount(''); setReference('')
      await load(); await onChanged()
      onToast(t.billing.recorded)
    } catch (caught) {
      const text = errorText(caught)
      setError(text === 'Already paid' ? t.billing.alreadyPaid : text)
    } finally { setBusy(false) }
  }

  async function confirmVoid() {
    if (!voidPeriod) return
    try {
      await platformApi.voidPeriod(tenant.id, voidPeriod.id)
      setVoidPeriod(null)
      await load(); await onChanged()
      onToast(t.billing.voided)
    } catch (caught) { setError(errorText(caught)); setVoidPeriod(null) }
  }

  return <div className="pf-drawer-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <aside className="pf-drawer" role="dialog" aria-modal="true" aria-label={t.billing.title} tabIndex={-1} onKeyDown={(event) => { if (event.key === 'Escape') onClose() }}>
      <header><div><h2>{t.billing.title}</h2><p>{tenant.name} · <span dir="ltr">{tenant.slug}</span></p></div><button onClick={onClose} aria-label={t.common.close}><X size={19} /></button></header>
      <div className="pf-drawer-body">
        {error && <div className="pf-alert danger" role="alert"><AlertTriangle size={17} />{error}</div>}
        <div className="pf-drawer-summary"><span>{t.billing.totalPaid}</span><strong>{platformMoney(total, locale)}</strong></div>
        <h3>{t.billing.periods}</h3>
        {periods.length === 0 ? <div className="pf-empty small">{t.billing.noPeriods}</div> : <div className="pf-table-scroll"><table className="pf-table"><thead><tr><th>{t.common.period}</th><th>{t.common.amount}</th><th>{t.common.status}</th><th>{t.common.actions}</th></tr></thead><tbody>
          {periods.map((period) => <tr key={period.id}><td><strong dir="ltr">{period.label}</strong><small>{platformDateOnly(period.dueDate, locale)}</small></td><td>{platformMoney(period.amount, locale)}</td><td><StatusBadge tone={period.status === 'paid' ? 'success' : period.status === 'void' ? 'danger' : 'warning'}>{t.billing[period.status]}</StatusBadge></td><td>{period.status !== 'void' ? <button className="pf-link danger" onClick={() => setVoidPeriod(period)}>{t.billing.voidPeriod}</button> : '—'}</td></tr>)}
        </tbody></table></div>}

        <h3>{t.billing.payments}</h3>
        {payments.length === 0 ? <div className="pf-empty small">{t.billing.noPayments}</div> : <div className="pf-table-scroll"><table className="pf-table"><thead><tr><th>{t.common.date}</th><th>{t.common.amount}</th><th>{t.common.method}</th><th>{t.common.reference}</th><th>{t.common.status}</th></tr></thead><tbody>
          {payments.map((payment) => <tr key={payment.id}><td>{platformDate(payment.paidAt, locale)}</td><td>{platformMoney(payment.amount, locale)}</td><td>{t.billing[payment.method]}</td><td dir="ltr">{payment.reference}</td><td><StatusBadge tone={payment.status === 'recorded' ? 'success' : 'danger'}>{payment.status === 'recorded' ? t.common.active : t.billing.void}</StatusBadge></td></tr>)}
        </tbody></table></div>}

        <form className="pf-drawer-form pf-form" onSubmit={record}>
          <h3>{t.billing.recordPayment}</h3>
          <FormField label={t.common.period}><select value={periodId} onChange={(event) => setPeriodId(event.target.value)}>{periods.map((period) => <option key={period.id} value={period.id} disabled={period.status !== 'due'}>{period.label} · {platformMoney(period.amount, locale)}</option>)}</select></FormField>
          <div className="pf-form-grid">
            <TextInput label={t.common.amount} inputMode="decimal" value={amount} placeholder={t.billing.amountHint} onChange={(event) => setAmount(event.target.value)} />
            <TextInput label={t.common.date} type="date" value={paidAt} onChange={(event) => setPaidAt(event.target.value)} />
            <FormField label={t.common.method}><select value={method} onChange={(event) => setMethod(event.target.value as PaymentMethod)}><option value="card">{t.billing.card}</option><option value="transfer">{t.billing.transfer}</option><option value="cash">{t.billing.cash}</option></select></FormField>
            <TextInput label={t.common.reference} value={reference} onChange={(event) => setReference(event.target.value)} />
          </div>
          <Button type="submit" disabled={busy || !periodId}>{busy ? t.common.loading : t.billing.recordPayment}</Button>
        </form>
      </div>
    </aside>
    <ConsentDialog open={Boolean(voidPeriod)} title={t.billing.voidTitle} body={t.billing.voidBody} confirmLabel={t.billing.voidPeriod} cancelLabel={t.common.cancel} danger onConfirm={() => void confirmVoid()} onCancel={() => setVoidPeriod(null)} />
  </div>
}

function ImpersonationView({ t, locale, session, tenantName, now, onEnd, onToast }: {
  t: PlatformTranslation; locale: Locale; session: SupportSession; tenantName: string
  now: number; onEnd: () => void; onToast: (value: string) => void
}) {
  const [view, setView] = useState<SafeView>('overview')
  const [note, setNote] = useState('')
  const [blocked, setBlocked] = useState('')
  const canWrite = session.status === 'active' && session.writeAccess
  const remaining = formatRemaining(session.expiresAt - now, locale)

  const safeNav: Array<{ id: SafeView; label: string; icon: ReactNode }> = [
    { id: 'overview', label: t.impersonation.overview, icon: <LayoutDashboard size={17} /> },
    { id: 'students', label: t.impersonation.students, icon: <Users size={17} /> },
    { id: 'schedule', label: t.impersonation.schedule, icon: <CalendarDays size={17} /> },
    { id: 'attendance', label: t.impersonation.attendance, icon: <ClipboardCheck size={17} /> },
    { id: 'exams', label: t.impersonation.exams, icon: <GraduationCap size={17} /> },
    { id: 'finance', label: t.impersonation.finance, icon: <ReceiptText size={17} /> },
    { id: 'accounting', label: t.impersonation.accounting, icon: <WalletCards size={17} /> },
  ]
  const restrictedNav = [
    { label: t.impersonation.security, icon: <KeyRound size={17} />, action: '2fa.manage' as SupportAction },
    { label: t.impersonation.usersRoles, icon: <Users size={17} />, action: 'accounts.manage' as SupportAction },
    { label: t.impersonation.messaging, icon: <FileText size={17} />, action: 'messaging.access' as SupportAction },
  ]

  function guarded(action: SupportAction, callback: () => void) {
    try {
      assertSupportActionAllowed(session, action)
      setBlocked('')
      callback()
    } catch {
      setBlocked(t.impersonation.blocked)
    }
  }

  const openInvoices = initialInvoices.filter((invoice) => ['open', 'partial'].includes(invoiceStatus(invoice, initialPayments))).length
  const paidInvoices = initialInvoices.filter((invoice) => invoiceStatus(invoice, initialPayments) === 'paid').length

  return <div className="pf-impersonation">
    <aside className="pf-imp-sidebar">
      <div className="pf-imp-brand"><ShieldAlert size={19} /><div><strong>{t.impersonation.title}</strong><small>{tenantName}</small></div></div>
      <p>{t.platform}</p>
      <nav>{safeNav.map((item) => <button key={item.id} className={view === item.id ? 'active' : ''} onClick={() => setView(item.id)}>{item.icon}<span>{item.label}</span></button>)}</nav>
      <p className="pf-imp-restricted-title"><LockKeyhole size={14} />{t.impersonation.restrictedTitle}</p>
      <div className="pf-imp-restricted">{restrictedNav.map((item) => <button key={item.label} onClick={() => guarded(item.action, () => setBlocked(t.impersonation.blocked))}><Ban size={15} /><span>{item.label}</span></button>)}</div>
      <button className="pf-imp-end" onClick={onEnd}><LogOut size={16} />{t.support.endSession}</button>
    </aside>

    <main className="pf-imp-main">
      <header className="pf-imp-header">
        <div><span>{t.support.impersonating}</span><h1>{tenantName}</h1><p>{t.impersonation.subtitle}</p></div>
        <div className="pf-imp-header-actions">
          <div className="pf-imp-timer"><Clock3 size={16} /><span>{t.support.remaining}</span><strong dir="ltr">{remaining}</strong></div>
          <StatusBadge tone={canWrite ? 'warning' : 'success'}>{canWrite ? t.impersonation.writeEnabled : t.impersonation.readOnly}</StatusBadge>
          <button onClick={() => guarded('support.note', () => { onToast(t.impersonation.noteSaved); setNote('') })} disabled={!canWrite}><Check size={16} />{t.impersonation.addNote}</button>
        </div>
      </header>

      {blocked && <div className="pf-alert danger inline" role="alert"><ShieldAlert size={17} />{blocked}<button onClick={() => setBlocked('')} aria-label={t.common.close}><X size={15} /></button></div>}

      <div className="pf-imp-content">
        {view === 'overview' && <>
          <div className="pf-metric-grid">
            <ImpersonationMetric icon={<Users size={18} />} label={t.impersonation.totalStudents} value={String(initialStudents.length)} />
            <ImpersonationMetric icon={<Activity size={18} />} label={t.impersonation.activeStudents} value={String(initialStudents.filter((student) => student.status === 'active').length)} />
            <ImpersonationMetric icon={<CalendarDays size={18} />} label={t.impersonation.lessons} value={String(initialLessons.length)} />
            <ImpersonationMetric icon={<ReceiptText size={18} />} label={t.impersonation.openInvoices} value={String(openInvoices)} />
          </div>
          <section className="pf-card"><header className="pf-card-head"><div><h2>{t.impersonation.restrictedTitle}</h2><p>{t.impersonation.restrictedBody}</p></div></header><div className="pf-imp-lock-grid">{restrictedNav.map((item) => <div key={item.label}><Ban size={20} /><span>{item.label}</span><small>{t.impersonation.blocked}</small></div>)}</div></section>
          <section className="pf-card"><header className="pf-card-head"><div><h2>{t.impersonation.addNote}</h2><p>{t.impersonation.sampleData}</p></div></header><div className="pf-note-box"><textarea rows={3} value={note} placeholder={t.impersonation.notePlaceholder} disabled={!canWrite} onChange={(event) => setNote(event.target.value)} /><Button disabled={!canWrite} onClick={() => guarded('support.note', () => { onToast(t.impersonation.noteSaved); setNote('') })}>{t.common.save}</Button></div></section>
        </>}

        {view === 'students' && <section className="pf-card"><header className="pf-card-head"><div><h2>{t.impersonation.students}</h2><p>{t.impersonation.sampleData}</p></div></header><div className="pf-table-scroll"><table className="pf-table"><thead><tr><th>{t.common.name}</th><th>{t.common.status}</th><th>{t.impersonation.students}</th></tr></thead><tbody>{initialStudents.slice(0, 12).map((student) => <tr key={student.id}><td><strong>{locale === 'ar' ? student.arabicName : student.latinName}</strong><small dir="ltr">{student.registration}</small></td><td><StatusBadge tone={student.status === 'active' ? 'success' : 'warning'}>{student.status}</StatusBadge></td><td>{student.group}</td></tr>)}</tbody></table></div></section>}

        {view === 'schedule' && <section className="pf-card"><header className="pf-card-head"><div><h2>{t.impersonation.schedule}</h2><p>{t.impersonation.sampleData}</p></div></header><div className="pf-slot-grid">{initialLessons.slice(0, 8).map((lesson) => <article key={lesson.id}><strong>{subjectName(lesson.subjectId, locale)}</strong><span>{platformDateOnly(lesson.date, locale)} · {lesson.start}</span><small>{teacherName(lesson.teacherId, locale)}</small></article>)}</div></section>}

        {view === 'attendance' && <section className="pf-card"><header className="pf-card-head"><div><h2>{t.impersonation.attendance}</h2><p>{t.impersonation.sampleData}</p></div></header><div className="pf-metric-grid"><ImpersonationMetric icon={<Check size={18} />} label={t.common.active} value="92%" /><ImpersonationMetric icon={<AlertTriangle size={18} />} label={t.impersonation.attendance} value="8%" /></div></section>}

        {view === 'exams' && <section className="pf-card"><header className="pf-card-head"><div><h2>{t.impersonation.exams}</h2><p>{t.impersonation.sampleData}</p></div></header><div className="pf-metric-grid"><ImpersonationMetric icon={<GraduationCap size={18} />} label={t.impersonation.exams} value="14.8" /><ImpersonationMetric icon={<Users size={18} />} label={t.impersonation.students} value={String(initialStudents.length)} /></div></section>}

        {view === 'finance' && <section className="pf-card"><header className="pf-card-head"><div><h2>{t.impersonation.finance}</h2><p>{t.impersonation.sampleData}</p></div></header><div className="pf-table-scroll"><table className="pf-table"><thead><tr><th>{t.common.name}</th><th>{t.common.amount}</th><th>{t.common.status}</th></tr></thead><tbody>{initialInvoices.slice(0, 8).map((invoice) => <tr key={invoice.id}><td><strong dir="ltr">{invoice.number}</strong><small>{localized(invoice.label, locale)}</small></td><td>{platformMoney(invoice.total, locale)}</td><td><StatusBadge tone={invoiceStatus(invoice, initialPayments) === 'paid' ? 'success' : 'warning'}>{invoiceStatus(invoice, initialPayments)}</StatusBadge></td></tr>)}</tbody></table></div><div className="pf-drawer-summary"><span>{t.billing.totalPaid}</span><strong>{platformMoney(paidInvoices * 1_000_000, locale)}</strong></div></section>}

        {view === 'accounting' && <section className="pf-card"><header className="pf-card-head"><div><h2>{t.impersonation.accounting}</h2><p>{t.impersonation.sampleData}</p></div></header><div className="pf-metric-grid"><ImpersonationMetric icon={<WalletCards size={18} />} label={t.impersonation.accounting} value={String(openInvoices)} /><ImpersonationMetric icon={<ReceiptText size={18} />} label={t.impersonation.finance} value={String(paidInvoices)} /></div></section>}
      </div>
    </main>
  </div>
}

function ImpersonationMetric({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return <article className="pf-metric"><span>{icon}</span><small>{label}</small><strong>{value}</strong></article>
}
