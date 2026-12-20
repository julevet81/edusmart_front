import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  ArrowLeft, Bell, BookOpen, CalendarDays, ChevronRight, CreditCard, FileText, GraduationCap,
  Home, Inbox, LogOut, Mail, MailOpen, Menu, UserCircle, X,
} from 'lucide-react'
import { Button, EmptyState, StatusBadge } from './components'
import { formatMoney } from './api'
import type { Locale } from './i18n'
import { portalTranslations, type PortalTranslation } from './portalI18n'
import {
  accountChildren, canAccessChild, initialPortalInbox, portalInitials, portalStudentName, studentById,
  type PortalAccount, type PortalInboxMessage,
} from './portalData'
import { getPortalAccounts, usePortalAccountStore } from './portalAccountsStore'
import { initialStudents, subjectName, teacherName } from './schoolData'
import { initialLessons, initialSlots, initialSheets, WORKING_DAYS, type AttendanceSheet } from './scheduleData'
import { calculateResults, initialCoefficients, initialExams, initialGradeSheets, TERMS, formatNumber, type Term } from './examData'
import { initialInvoices, initialPayments, invoiceStatus, localized, paidForInvoice, invoiceBalance } from './financeData'

type PortalView = 'login' | 'children' | 'child' | 'inbox' | 'no-access' | 'not-found'
type ChildTab = 'attendance' | 'timetable' | 'report' | 'finance'

function getPath() { return window.location.pathname.replace(/\/+$/, '') || '/' }
function nav(path: string) { window.history.pushState({}, '', path); window.dispatchEvent(new PopStateEvent('popstate')) }

function parsePortalPath(path: string): { view: PortalView; childId?: string } {
  const clean = path.replace(/\/+$/, '')
  if (clean === '/portal' || clean === '/portal/') return { view: 'children' }
  const childMatch = clean.match(/^\/portal\/children\/([^/]+)$/)
  if (childMatch) return { view: 'child', childId: childMatch[1] }
  if (clean === '/portal/inbox') return { view: 'inbox' }
  if (clean.startsWith('/portal')) return { view: 'not-found' }
  return { view: 'not-found' }
}

export default function PortalApp() {
  const [locale, setLocale] = useState<Locale>(() => (localStorage.getItem('portal_locale') as Locale) || 'ar')
  const accounts = usePortalAccountStore()
  const [account, setAccount] = useState<PortalAccount | null>(() => {
    const id = localStorage.getItem('portal_account')
    return getPortalAccounts().find((a) => a.id === id) ?? null
  })
  const [inbox, setInbox] = useState<PortalInboxMessage[]>(initialPortalInbox)
  const [path, setPath] = useState(getPath())
  const [childTab, setChildTab] = useState<ChildTab>('attendance')
  const [mobileNav, setMobileNav] = useState(false)

  useEffect(() => {
    setAccount((current) => current ? accounts.find((entry) => entry.id === current.id) ?? null : current)
  }, [accounts])

  const t = portalTranslations[locale]
  const money = (cents: number) => formatMoney(cents, locale === 'ar' ? 'ar-DZ' : locale === 'fr' ? 'fr-DZ' : 'en-GB')

  useEffect(() => {
    document.documentElement.lang = locale
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr'
    document.documentElement.classList.remove('dark')
    localStorage.setItem('portal_locale', locale)
  }, [locale])

  useEffect(() => {
    const onPop = () => setPath(getPath())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  useEffect(() => { setMobileNav(false) }, [path])

  const route = useMemo(() => parsePortalPath(path), [path])

  function signIn(acct: PortalAccount) {
    setAccount(acct)
    localStorage.setItem('portal_account', acct.id)
    if (acct.role === 'staff' || acct.role === 'unlinked') nav('/portal')
    else nav('/portal')
  }
  function signOut() {
    setAccount(null)
    localStorage.removeItem('portal_account')
    nav('/portal')
  }

  const unreadCount = account ? inbox.filter((m) => m.accountId === account.id && !m.read).length : 0

  function markRead(id: string) {
    setInbox((cur) => cur.map((m) => m.id === id ? { ...m, read: true } : m))
  }
  function markAllRead() {
    if (!account) return
    setInbox((cur) => cur.map((m) => m.accountId === account.id ? { ...m, read: true } : m))
  }

  // Login screen
  if (!account) {
    return <div className="portal-root" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
      <PortalHeader locale={locale} setLocale={setLocale} t={t} />
      <main className="portal-login">
        <div className="portal-login-card">
          <div className="portal-login-icon"><GraduationCap size={28} /></div>
          <h1>{t.signIn}</h1>
          <p>{t.signInSubtitle}</p>
          <div className="portal-account-list">
            {accounts.map((acct) => (
              <button key={acct.id} className="portal-account-btn" onClick={() => signIn(acct)}>
                <span className="portal-avatar">{portalInitials(acct.name[locale])}</span>
                <span className="portal-account-info">
                  <strong>{acct.name[locale]}</strong>
                  <small>{acct.email}</small>
                </span>
                <StatusBadge tone={acct.role === 'guardian' ? 'success' : acct.role === 'student' ? 'warning' : 'danger'}>
                  {acct.role === 'guardian' ? t.guardian : acct.role === 'student' ? t.student : acct.role === 'staff' ? t.staff : t.unlinked}
                </StatusBadge>
              </button>
            ))}
          </div>
        </div>
      </main>
    </div>
  }

  // Staff or unlinked -> no access
  if (account.role === 'staff' || account.role === 'unlinked') {
    return <div className="portal-root" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
      <PortalShell locale={locale} setLocale={setLocale} t={t} account={account} unreadCount={0} onSignOut={signOut} path={path} mobileNav={mobileNav} setMobileNav={setMobileNav} hideNav>
        <StatePage icon={<UserCircle size={48} />} title={t.noAccessTitle} body={t.noAccessBody} action={<Button onClick={signOut}>{t.logout}</Button>} />
      </PortalShell>
    </div>
  }

  // Route resolution
  let view: PortalView = route.view
  let childId = route.childId
  let childLink = childId ? canAccessChild(account, childId) : null
  const child = childId ? studentById(childId) : undefined

  // If child route but not accessible or not found -> neutral not found (never leak other family's child)
  if (route.view === 'child') {
    if (!childId || !child || !childLink) {
      view = 'not-found'
      childId = undefined
      childLink = null
    }
  }

  // Guardian/student allowed views
  const ownChild = account.role === 'student' ? accountChildren(account)[0] : null

  const children = accountChildren(account)

  return <div className="portal-root" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
    <PortalShell locale={locale} setLocale={setLocale} t={t} account={account} unreadCount={unreadCount} onSignOut={signOut} path={path} mobileNav={mobileNav} setMobileNav={setMobileNav}>
      {view === 'not-found' && <StatePage icon={<FileText size={48} />} title={t.notFoundTitle} body={t.notFoundBody} action={<Button onClick={() => nav('/portal')}>{t.goHome}</Button>} />}
      {view === 'inbox' && <InboxView t={t} locale={locale} account={account} inbox={inbox} onRead={markRead} onReadAll={markAllRead} />}
      {view === 'children' && account.role === 'guardian' && (
        <ChildrenView t={t} locale={locale} children={children} onSelect={(id) => { setChildTab('attendance'); nav(`/portal/children/${id}`) }} />
      )}
      {view === 'children' && account.role === 'student' && ownChild && (
        <ChildRedirect studentId={ownChild.studentId} />
      )}
      {view === 'child' && child && childLink && (
        <ChildView t={t} locale={locale} child={child} link={childLink} tab={childTab} setTab={setChildTab} money={money} onBack={() => nav('/portal')} isGuardian={account.role === 'guardian'} />
      )}
    </PortalShell>
  </div>
}

function PortalHeader({ locale, setLocale, t }: { locale: Locale; setLocale: (l: Locale) => void; t: PortalTranslation }) {
  return <header className="portal-topbar">
    <button type="button" className="portal-brand portal-brand-btn" onClick={() => nav('/portal')}>
      <GraduationCap size={24} />
      <span>{t.portalShort}</span>
    </button>
    <div className="portal-topbar-actions">
      <select className="portal-locale" value={locale} onChange={(e) => setLocale(e.target.value as Locale)} aria-label={t.language}>
        <option value="ar">العربية</option><option value="fr">Français</option><option value="en">English</option>
      </select>
    </div>
  </header>
}

function PortalShell({ locale, setLocale, t, account, unreadCount, onSignOut, path, mobileNav, setMobileNav, hideNav, children }: {
  locale: Locale; setLocale: (l: Locale) => void; t: PortalTranslation; account: PortalAccount; unreadCount: number;
  onSignOut: () => void; path: string; mobileNav: boolean; setMobileNav: (v: boolean) => void; hideNav?: boolean; children: ReactNode
}) {
  const navItems = !hideNav ? [
    ...(account.role === 'guardian' ? [{ icon: <Home size={18} />, label: t.myChildren, href: '/portal', active: path === '/portal' || path.startsWith('/portal/children') }] : []),
    ...(account.role === 'student' ? [{ icon: <UserCircle size={18} />, label: t.childProfile, href: `/portal/children/${account.studentId}`, active: path.startsWith('/portal/children') }] : []),
    { icon: <Inbox size={18} />, label: t.inbox, href: '/portal/inbox', active: path === '/portal/inbox', badge: unreadCount },
  ] : []

  return <>
    <header className="portal-topbar">
      <button type="button" className="portal-menu-btn" onClick={() => setMobileNav(!mobileNav)} aria-label={t.menu}><Menu size={20} /></button>
      <button type="button" className="portal-brand portal-brand-btn" onClick={() => nav('/portal')}>
        <GraduationCap size={24} />
        <span>{t.portalShort}</span>
      </button>
      <div className="portal-topbar-actions">
        <select className="portal-locale" value={locale} onChange={(e) => setLocale(e.target.value as Locale)} aria-label={t.language}>
          <option value="ar">العربية</option><option value="fr">Français</option><option value="en">English</option>
        </select>
        <div className="portal-user-chip">
          <span className="portal-avatar sm">{portalInitials(account.name[locale])}</span>
          <span className="portal-user-name">{account.name[locale]}</span>
        </div>
        <button type="button" className="portal-icon-btn" onClick={onSignOut} aria-label={t.logout}><LogOut size={18} /></button>
      </div>
    </header>
    <div className="portal-body">
      {!hideNav && <aside className={`portal-sidebar ${mobileNav ? 'open' : ''}`}>
        <nav className="portal-nav">
          {navItems.map((item) => (
            <button key={item.href} className={`portal-nav-item ${item.active ? 'active' : ''}`} onClick={() => nav(item.href)}>
              {item.icon}<span>{item.label}</span>
              {item.badge ? <b className="portal-nav-badge">{item.badge}</b> : null}
            </button>
          ))}
        </nav>
        <div className="portal-sidebar-footer">
          <button type="button" className="portal-nav-item" onClick={onSignOut}><LogOut size={18} /><span>{t.logout}</span></button>
        </div>
      </aside>}
      {mobileNav && <button type="button" className="portal-overlay" aria-label={t.close} onClick={() => setMobileNav(false)} />}
      <main className="portal-main">{children}</main>
    </div>
  </>
}

function ChildRedirect({ studentId }: { studentId: string }) {
  useEffect(() => { nav(`/portal/children/${studentId}`) }, [studentId])
  return null
}

function StatePage({ icon, title, body, action }: { icon: ReactNode; title: string; body: string; action?: ReactNode }) {
  return <div className="portal-state">
    <div className="portal-state-icon">{icon}</div>
    <h1>{title}</h1>
    <p>{body}</p>
    {action && <div className="portal-state-action">{action}</div>}
  </div>
}

function ChildrenView({ t, locale, children, onSelect }: { t: PortalTranslation; locale: Locale; children: { studentId: string; financiallyResponsible: boolean }[]; onSelect: (id: string) => void }) {
  return <div className="portal-page">
    <div className="portal-page-head">
      <div><h1>{t.myChildren}</h1><p>{t.selectChild}</p></div>
      <span className="portal-count">{children.length} {t.childCount}</span>
    </div>
    {children.length === 0 ? <EmptyState title={t.noChildren} description={t.selectChild} /> : (
      <div className="portal-children-grid">
        {children.map((link) => {
          const student = studentById(link.studentId)
          if (!student) return null
          const name = portalStudentName(student, locale)
          return <button key={student.id} className="portal-child-card" onClick={() => onSelect(student.id)}>
            <span className="portal-avatar lg">{portalInitials(name)}</span>
            <div className="portal-child-info">
              <strong>{name}</strong>
              <span>{student.level} · {student.group}</span>
              <span className="portal-child-reg">{student.registration}</span>
            </div>
            <div className="portal-child-meta">
              <StatusBadge tone={link.financiallyResponsible ? 'success' : 'warning'}>
                {link.financiallyResponsible ? t.financiallyResponsible : t.notFinanciallyResponsible}
              </StatusBadge>
              <ChevronRight size={18} className="portal-chevron" />
            </div>
          </button>
        })}
      </div>
    )}
  </div>
}

function ChildView({ t, locale, child, link, tab, setTab, money, onBack, isGuardian }: {
  t: PortalTranslation; locale: Locale; child: ReturnType<typeof studentById> & object; link: { studentId: string; financiallyResponsible: boolean };
  tab: ChildTab; setTab: (t: ChildTab) => void; money: (c: number) => string; onBack: () => void; isGuardian: boolean
}) {
  const name = portalStudentName(child, locale)
  const tabs: { id: ChildTab; icon: ReactNode; label: string }[] = [
    { id: 'attendance', icon: <CalendarDays size={16} />, label: t.attendance },
    { id: 'timetable', icon: <BookOpen size={16} />, label: t.timetable },
    { id: 'report', icon: <FileText size={16} />, label: t.reportCard },
    ...(link.financiallyResponsible ? [{ id: 'finance' as ChildTab, icon: <CreditCard size={16} />, label: t.invoices }] : []),
  ]

  return <div className="portal-page">
    {isGuardian && <button className="portal-back" onClick={onBack}><ArrowLeft size={16} /><span>{t.backToChildren}</span></button>}
    <div className="portal-child-header">
      <span className="portal-avatar lg">{portalInitials(name)}</span>
      <div>
        <h1>{name}</h1>
        <p>{child.level} · {child.group} · {child.registration}</p>
      </div>
      {isGuardian && <StatusBadge tone={link.financiallyResponsible ? 'success' : 'warning'}>
        {link.financiallyResponsible ? t.financiallyResponsible : t.notFinanciallyResponsible}
      </StatusBadge>}
    </div>
    <div className="portal-tabs">
      {tabs.map((tb) => (
        <button key={tb.id} className={`portal-tab ${tab === tb.id ? 'active' : ''}`} onClick={() => setTab(tb.id)}>
          {tb.icon}<span>{tb.label}</span>
        </button>
      ))}
    </div>
    <div className="portal-tab-body">
      {tab === 'attendance' && <AttendanceTab t={t} locale={locale} studentId={child.id} groupId={child.group} />}
      {tab === 'timetable' && <TimetableTab t={t} locale={locale} groupId={child.group} />}
      {tab === 'report' && <ReportTab t={t} locale={locale} studentId={child.id} groupId={child.group} />}
      {tab === 'finance' && link.financiallyResponsible && <FinanceTab t={t} locale={locale} studentId={child.id} money={money} />}
      {tab === 'finance' && !link.financiallyResponsible && <div className="portal-restricted"><CreditCard size={24} /><p>{t.financialRestricted}</p></div>}
    </div>
  </div>
}

function AttendanceTab({ t, locale, studentId, groupId }: { t: PortalTranslation; locale: Locale; studentId: string; groupId: string }) {
  // Gather attendance from schedule sheets for lessons in this student's group
  const lessons = useMemo(() => {
    return initialLessons.filter((l) => l.groupId === groupId).sort((a, b) => b.date.localeCompare(a.date) || b.start.localeCompare(a.start))
  }, [groupId])

  const rows = useMemo(() => {
    return lessons.map((lesson) => {
      const sheet: AttendanceSheet | undefined = initialSheets[lesson.id]
      const entry = sheet?.entries.find((e) => e.studentId === studentId)
      return { lesson, state: entry?.state ?? null, note: entry?.note ?? '' }
    }).filter((r) => r.state !== null)
  }, [lessons, studentId])

  const summary = useMemo(() => {
    let present = 0, absent = 0, late = 0
    for (const r of rows) {
      if (r.state === 'present') present++
      else if (r.state === 'absent') absent++
      else if (r.state === 'late') late++
    }
    const total = present + absent + late
    const rate = total ? Math.round(((present + late) / total) * 100) : 0
    return { present, absent, late, total, rate }
  }, [rows])

  const statusTone = (s: string) => s === 'present' ? 'success' : s === 'absent' ? 'danger' : 'warning'
  const statusLabel = (s: string) => s === 'present' ? t.present : s === 'absent' ? t.absent : t.late

  return <div>
    <div className="portal-stat-row">
      <div className="portal-stat"><span>{t.present}</span><strong className="green">{summary.present}</strong></div>
      <div className="portal-stat"><span>{t.absent}</span><strong className="red">{summary.absent}</strong></div>
      <div className="portal-stat"><span>{t.late}</span><strong className="orange">{summary.late}</strong></div>
      <div className="portal-stat"><span>{t.attendanceRate}</span><strong>{summary.rate}%</strong></div>
    </div>
    <h3 className="portal-section-title">{t.recentAttendance}</h3>
    {rows.length === 0 ? <p className="portal-muted">{t.noAttendance}</p> : (
      <div className="portal-table-wrap">
        <table className="portal-table">
          <thead><tr><th>{t.date}</th><th>{t.lesson}</th><th>{t.status}</th><th>{t.note}</th></tr></thead>
          <tbody>{rows.slice(0, 20).map((r) => (
            <tr key={r.lesson.id}>
              <td>{r.lesson.date}</td>
              <td>{subjectName(r.lesson.subjectId, locale)} · {r.lesson.start}</td>
              <td><StatusBadge tone={statusTone(r.state!)}>{statusLabel(r.state!)}</StatusBadge></td>
              <td>{r.note || '—'}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    )}
  </div>
}

function TimetableTab({ t, locale, groupId }: { t: PortalTranslation; locale: Locale; groupId: string }) {
  const slots = useMemo(() => initialSlots.filter((s) => s.groupId === groupId).sort((a, b) => a.day - b.day || a.start.localeCompare(b.start)), [groupId])
  const days = WORKING_DAYS

  return <div>
    <h3 className="portal-section-title">{t.timetableFor}</h3>
    {slots.length === 0 ? <p className="portal-muted">{t.noTimetable}</p> : (
      <div className="portal-timetable">
        {days.map((day) => {
          const daySlots = slots.filter((s) => s.day === day)
          if (daySlots.length === 0) return null
          return <div key={day} className="portal-day-block">
            <h4 className="portal-day-title">{t.weekDays[day]}</h4>
            <div className="portal-day-slots">
              {daySlots.map((slot) => (
                <div key={slot.id} className="portal-slot-card">
                  <div className="portal-slot-time">{slot.start} – {slot.end}</div>
                  <div className="portal-slot-subject">{subjectName(slot.subjectId, locale)}</div>
                  <div className="portal-slot-meta">{teacherName(slot.teacherId, locale)} · {t.room} {slot.roomId}</div>
                </div>
              ))}
            </div>
          </div>
        })}
      </div>
    )}
  </div>
}

function ReportTab({ t, locale, studentId, groupId }: { t: PortalTranslation; locale: Locale; studentId: string; groupId: string }) {
  const [term, setTerm] = useState<Term>(1)
  const student = studentById(studentId)
  const groupStudents = useMemo(() => initialStudents.filter((s) => s.group === groupId && s.status !== 'closed'), [groupId])

  const results = useMemo(() => {
    if (!student) return []
    return calculateResults({
      students: groupStudents, exams: initialExams, sheets: initialGradeSheets, coefficients: initialCoefficients,
      term, groupId,
    })
  }, [student, groupStudents, term, groupId])

  const myResult = results.find((r) => r.student.id === studentId)
  const classAvg = results.length ? results.reduce((s, r) => s + r.average, 0) / results.length : 0

  const termLabels: Record<Term, string> = { 1: locale === 'ar' ? 'الفصل 1' : locale === 'fr' ? 'Trimestre 1' : 'Term 1', 2: locale === 'ar' ? 'الفصل 2' : locale === 'fr' ? 'Trimestre 2' : 'Term 2', 3: locale === 'ar' ? 'الفصل 3' : locale === 'fr' ? 'Trimestre 3' : 'Term 3' }

  return <div>
    <div className="portal-term-picker">
      {TERMS.map((tm) => <button key={tm} className={`portal-tab ${term === tm ? 'active' : ''}`} onClick={() => setTerm(tm)}>{termLabels[tm]}</button>)}
    </div>
    {!myResult || myResult.subjects.length === 0 ? <p className="portal-muted">{t.noReport}</p> : <>
      <div className="portal-stat-row">
        <div className="portal-stat"><span>{t.generalAverage}</span><strong>{formatNumber(myResult.average)}</strong></div>
        <div className="portal-stat"><span>{t.rank}</span><strong>{myResult.rank}/{myResult.classSize}</strong></div>
        <div className="portal-stat"><span>{t.classAverage}</span><strong>{formatNumber(classAvg)}</strong></div>
      </div>
      <div className="portal-table-wrap">
        <table className="portal-table">
          <thead><tr><th>{t.subjectCol}</th><th>{t.coefficient}</th><th>{t.gradeCol}</th></tr></thead>
          <tbody>{myResult.subjects.map((sr) => (
            <tr key={sr.subjectId}>
              <td>{subjectName(sr.subjectId, locale)}</td>
              <td>{sr.coefficient}</td>
              <td><strong>{formatNumber(sr.average)}</strong></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </>}
  </div>
}

function FinanceTab({ t, locale, studentId, money }: { t: PortalTranslation; locale: Locale; studentId: string; money: (c: number) => string }) {
  const invoices = useMemo(() => initialInvoices.filter((inv) => inv.studentId === studentId), [studentId])
  const payments = useMemo(() => initialPayments.filter((p) => p.studentId === studentId && !p.reversed), [studentId])

  const statusTone = (s: string) => s === 'paid' ? 'success' : s === 'void' ? 'danger' : s === 'partial' ? 'warning' : 'warning'
  const statusLabel = (s: string) => s === 'paid' ? t.paidStatus : s === 'void' ? t.void : s === 'partial' ? t.partial : t.open
  const methodLabel = (m: string) => m === 'cash' ? t.cash : m === 'card' ? t.card : m === 'transfer' ? t.transfer : t.check

  return <div>
    <h3 className="portal-section-title">{t.invoices}</h3>
    {invoices.length === 0 ? <p className="portal-muted">{t.noInvoices}</p> : (
      <div className="portal-table-wrap">
        <table className="portal-table">
          <thead><tr><th>{t.invoiceNumber}</th><th>{t.period}</th><th>{t.total}</th><th>{t.paid}</th><th>{t.balance}</th><th>{t.status}</th></tr></thead>
          <tbody>{invoices.map((inv) => {
            const st = invoiceStatus(inv, initialPayments)
            return <tr key={inv.id}>
              <td>{inv.number}</td>
              <td>{localized(inv.label, locale)}</td>
              <td>{money(inv.total)}</td>
              <td>{money(paidForInvoice(inv.id, initialPayments))}</td>
              <td>{money(invoiceBalance(inv, initialPayments))}</td>
              <td><StatusBadge tone={statusTone(st)}>{statusLabel(st)}</StatusBadge></td>
            </tr>
          })}</tbody>
        </table>
      </div>
    )}
    <h3 className="portal-section-title" style={{ marginTop: 24 }}>{t.payments}</h3>
    {payments.length === 0 ? <p className="portal-muted">{t.noPayments}</p> : (
      <div className="portal-table-wrap">
        <table className="portal-table">
          <thead><tr><th>{t.date}</th><th>{t.amount}</th><th>{t.method}</th><th>{t.reference}</th></tr></thead>
          <tbody>{payments.map((p) => (
            <tr key={p.id}><td>{p.receivedAt}</td><td>{money(p.amount)}</td><td>{methodLabel(p.method)}</td><td>{p.reference || '—'}</td></tr>
          ))}</tbody>
        </table>
      </div>
    )}
  </div>
}

function InboxView({ t, locale, account, inbox, onRead, onReadAll }: {
  t: PortalTranslation; locale: Locale; account: PortalAccount; inbox: PortalInboxMessage[];
  onRead: (id: string) => void; onReadAll: () => void
}) {
  const messages = useMemo(() => inbox.filter((m) => m.accountId === account.id).sort((a, b) => b.receivedAt.localeCompare(a.receivedAt)), [inbox, account.id])
  const unread = messages.filter((m) => !m.read).length
  const [openId, setOpenId] = useState<string | null>(null)

  return <div className="portal-page">
    <div className="portal-page-head">
      <div><h1>{t.inbox}</h1><p>{unread > 0 ? `${unread} ${t.unread}` : ''}</p></div>
      {unread > 0 && <Button variant="secondary" onClick={onReadAll}>{t.markAllRead}</Button>}
    </div>
    {messages.length === 0 ? <EmptyState title={t.noMessages} description="" /> : (
      <div className="portal-inbox-list">
        {messages.map((msg) => {
          const open = openId === msg.id
          return <div key={msg.id} className={`portal-msg ${msg.read ? 'read' : 'unread'} ${open ? 'open' : ''}`}>
            <button className="portal-msg-head" onClick={() => { setOpenId(open ? null : msg.id); if (!msg.read) onRead(msg.id) }}>
              <span className="portal-msg-icon">{msg.read ? <MailOpen size={18} /> : <Mail size={18} />}</span>
              <span className="portal-msg-meta">
                <strong>{msg.subject[locale]}</strong>
                <small>{msg.sender[locale]} · {msg.receivedAt.slice(0, 10)}</small>
              </span>
              {!msg.read && <span className="portal-unread-dot" />}
            </button>
            {open && <div className="portal-msg-body"><p>{msg.body[locale]}</p></div>}
          </div>
        })}
      </div>
    )}
  </div>
}
