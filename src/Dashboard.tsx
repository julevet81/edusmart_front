import { useEffect, useState, type ReactNode } from 'react'
import {
  AlertTriangle, Banknote, Bell, BookOpen, Calculator, CalendarDays, ChevronDown, ChevronLeft, CircleDollarSign,
  ClipboardCheck, Clock3, GraduationCap, LayoutDashboard, Menu, MessageSquare, Moon, ReceiptText,
  Search, Settings, ShieldCheck, Sun, UserRound, Users, WalletCards, X,
} from 'lucide-react'
import { PermissionGate, StatusBadge } from './components'
import { formatMoney } from './api'
import { type Locale } from './i18n'
import { dashboardTranslations, type DashboardRole, type DashboardTranslation } from './dashboardI18n'
import AcademicModule from './AcademicModule'
import ClassesModule from './ClassesModule'
import ScheduleModule from './ScheduleModule'
import AttendanceModule from './AttendanceModule'
import ExamsModule from './ExamsModule'
import FinanceModule, { type FinanceTab } from './FinanceModule'
import AccountingModule, { type AccountingTab } from './AccountingModule'
import MessagingModule, { type MessagingTab } from './MessagingModule'
import SettingsModule, { type SettingsTab } from './SettingsModule'
import { DEMO_TEACHER_ID } from './schoolData'
import { useClassesStore } from './classesStore'
import { useScheduleStore } from './scheduleStore'
import { useExamStore } from './examStore'
import { useFinanceStore } from './financeStore'
import { useAccountingStore } from './accountingStore'
import { useMessagingStore } from './messagingStore'
import { useSettingsStore } from './settingsStore'
import { invoiceStatus } from './financeData'

type Permission = 'lessons' | 'attendance' | 'finance' | 'drawer' | 'messaging' | 'alerts' | 'quotas' | 'settings'

const rolePermissions: Record<DashboardRole, Permission[]> = {
  manager: ['lessons', 'attendance', 'finance', 'drawer', 'messaging', 'alerts', 'quotas', 'settings'],
  secretary: ['lessons', 'attendance', 'messaging', 'alerts', 'quotas', 'settings'],
  accountant: ['finance', 'drawer', 'messaging', 'alerts', 'quotas', 'settings'],
  teacher: ['lessons', 'attendance', 'alerts'],
}

export default function Dashboard({ onSecurity, onLogout }: { onSecurity: () => void; onLogout: () => void }) {
  const [locale, setLocale] = useState<Locale>('ar')
  const [role, setRole] = useState<DashboardRole>('manager')
  const [dark, setDark] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [userOpen, setUserOpen] = useState(false)
  const [view, setView] = useState<'dashboard' | 'academic' | 'guardians' | 'classes' | 'schedule' | 'attendance' | 'exams' | 'finance' | 'accounting' | 'messaging' | 'settings'>('academic')
  const [financeTab, setFinanceTab] = useState<FinanceTab>('invoices')
  const [accountingTab, setAccountingTab] = useState<AccountingTab>('expenses')
  const [messagingTab, setMessagingTab] = useState<MessagingTab>('inbox')
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('users')
  const [focusLessonId, setFocusLessonId] = useState<string | null>(null)
  const classes = useClassesStore()
  const schedule = useScheduleStore()
  const exams = useExamStore()
  const finance = useFinanceStore()
  const accounting = useAccountingStore()
  const messaging = useMessagingStore()
  const settings = useSettingsStore()
  const t = dashboardTranslations[locale]
  const allowed = (permission: Permission) => rolePermissions[role].includes(permission)
  const teacherId = role === 'teacher' ? DEMO_TEACHER_ID : undefined
  const openInvoiceCount = finance.invoices.filter((invoice) => ['open', 'partial'].includes(invoiceStatus(invoice, finance.payments))).length
  const openPayslipCount = accounting.payslips.filter((payslip) => payslip.status === 'open').length
  const unreadMessageCount = messaging.inbox.filter((message) => (message.role === role || message.role === 'all') && !message.read).length

  useEffect(() => {
    document.documentElement.lang = locale
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr'
    document.documentElement.classList.toggle('dark', dark)
  }, [locale, dark])

  return <div className={`ds-shell dashboard-shell ${collapsed ? 'is-collapsed' : ''}`}>
    {mobileOpen && <button className="shell-overlay" aria-label={t.collapse} onClick={() => setMobileOpen(false)} />}
    <aside className={`ds-sidebar ${mobileOpen ? 'is-open' : ''}`}>
      <div className="ds-brand">
        <img src="/edusmart-logo.png" alt="EduSmart" />
        <div className="brand-copy"><strong>EduSmart</strong><span>Smart School Management</span></div>
        <button className="mobile-close" onClick={() => setMobileOpen(false)}><X size={19} /></button>
      </div>
      <nav className="grouped-nav">
        <NavGroup title={t.overview}><NavItem icon={<LayoutDashboard />} label={t.dashboard} active={view === 'dashboard'} onClick={() => { setView('dashboard'); setMobileOpen(false) }} /></NavGroup>
        <NavGroup title={t.academic}>
          <NavItem icon={<GraduationCap />} label={t.students} active={view === 'academic'} onClick={() => { setView('academic'); setMobileOpen(false) }} />
          <NavItem icon={<Users />} label={t.classes} active={view === 'classes'} onClick={() => { setView('classes'); setMobileOpen(false) }} />
          <NavItem icon={<ClipboardCheck />} label={t.attendance} active={view === 'attendance'} onClick={() => { setView('attendance'); setMobileOpen(false) }} />
        </NavGroup>
        <NavGroup title={t.guardians}>
          <NavItem icon={<UserRound />} label={t.guardians} active={view === 'guardians'} onClick={() => { setView('guardians'); setMobileOpen(false) }} />
        </NavGroup>
        <NavGroup title={t.schedule}><NavItem icon={<CalendarDays />} label={t.schedule} active={view === 'schedule'} onClick={() => { setView('schedule'); setMobileOpen(false) }} /><NavItem icon={<BookOpen />} label={t.exams} active={view === 'exams'} onClick={() => { setView('exams'); setMobileOpen(false) }} /></NavGroup>
        <PermissionGate allowed={allowed('finance')}><NavGroup title={t.finance}>
          <NavItem icon={<ReceiptText />} label={t.invoices} badge={String(openInvoiceCount)} active={view === 'finance' && financeTab === 'invoices'} onClick={() => { setFinanceTab('invoices'); setView('finance'); setMobileOpen(false) }} />
          <NavItem icon={<CircleDollarSign />} label={t.collections} active={view === 'finance' && financeTab === 'payments'} onClick={() => { setFinanceTab('payments'); setMobileOpen(false); setView('finance') }} />
          <NavItem icon={<Calculator />} label={t.accounting} badge={String(openPayslipCount)} active={view === 'accounting' && accountingTab !== 'drawer'} onClick={() => { setAccountingTab('expenses'); setView('accounting'); setMobileOpen(false) }} />
          <PermissionGate allowed={allowed('drawer')}><NavItem icon={<WalletCards />} label={t.cashDrawer} active={view === 'accounting' && accountingTab === 'drawer'} onClick={() => { setAccountingTab('drawer'); setView('accounting'); setMobileOpen(false) }} /></PermissionGate>
        </NavGroup></PermissionGate>
        <NavGroup title={t.messaging}>
          <NavItem icon={<MessageSquare />} label={t.messages} badge={String(unreadMessageCount)} active={view === 'messaging' && messagingTab === 'inbox'} onClick={() => { setMessagingTab('inbox'); setView('messaging'); setMobileOpen(false) }} />
          <PermissionGate allowed={allowed('messaging')}><NavItem icon={<Bell />} label={t.announcements} active={view === 'messaging' && messagingTab !== 'inbox'} onClick={() => { setMessagingTab('compose'); setView('messaging'); setMobileOpen(false) }} /></PermissionGate>
        </NavGroup>
        <PermissionGate allowed={allowed('settings')}><NavGroup title={t.settings}>
          <NavItem icon={<Settings />} label={t.institution} active={view === 'settings' && settingsTab === 'subscription'} onClick={() => { setSettingsTab('subscription'); setView('settings'); setMobileOpen(false) }} />
          <NavItem icon={<ShieldCheck />} label={t.users} active={view === 'settings' && settingsTab !== 'subscription'} onClick={() => { setSettingsTab('users'); setView('settings'); setMobileOpen(false) }} />
        </NavGroup></PermissionGate>
      </nav>
      <button className="collapse-control" onClick={() => setCollapsed(!collapsed)}><ChevronLeft size={18} /><span>{t.collapse}</span></button>
    </aside>

    <main className="shell-main">
      <header className="ds-topbar">
        <button className="mobile-menu" aria-label={t.overview} onClick={() => setMobileOpen(true)}><Menu size={19} /></button>
        <label className="topbar-search"><Search size={17} /><input placeholder={t.search} /></label>
        <div className="topbar-tools">
          <button className="year-switcher"><CalendarDays size={17} /><span><small>{t.academicYear}</small><strong>{t.year}</strong></span><ChevronDown size={14} /></button>
          <select className="locale-select" aria-label={t.language} value={locale} onChange={(event) => setLocale(event.target.value as Locale)}>
            <option value="ar">AR</option><option value="fr">FR</option><option value="en">EN</option>
          </select>
          <button className="topbar-icon" aria-label={t.theme} onClick={() => setDark(!dark)}>{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
          <div className="menu-anchor">
            <button className="topbar-icon has-indicator" aria-label={t.notifications} onClick={() => setNotificationsOpen(!notificationsOpen)}><Bell size={18} /><i /></button>
            {notificationsOpen && <div className="popover notification-popover"><div className="popover-title"><Bell size={17} /><strong>{t.notifications}</strong></div><AlertRow icon={<AlertTriangle />} title={t.absenceAlert} detail={t.absenceAlertDetail} time={t.minutesAgo} /></div>}
          </div>
          <div className="menu-anchor">
            <button className="user-trigger" onClick={() => setUserOpen(!userOpen)}><span className="user-avatar">أب</span><div><strong>{t.userName}</strong><small>{t[role]}</small></div><ChevronDown size={14} /></button>
            {userOpen && <div className="popover user-popover"><button><UserRound size={16} />{t.profile}</button><button onClick={onSecurity}><ShieldCheck size={16} />{t.security}</button><hr /><button className="danger-item" onClick={onLogout}>{t.logout}</button></div>}
          </div>
        </div>
      </header>

      {view === 'academic' ? <AcademicModule locale={locale} role={role} finance={finance} initialTab="students" />
        : view === 'guardians' ? <AcademicModule locale={locale} role={role} finance={finance} onlyTab="guardians" />
        : view === 'classes' ? <ClassesModule locale={locale} role={role} store={classes} />
          : view === 'schedule' ? <ScheduleModule locale={locale} teacherId={teacherId} store={schedule} onOpenAttendance={(id) => { setFocusLessonId(id); setView('attendance') }} />
          : view === 'attendance' ? <AttendanceModule locale={locale} teacherId={teacherId} store={schedule} focusLessonId={focusLessonId} onConsumeFocus={() => setFocusLessonId(null)} />
            : view === 'exams' ? <ExamsModule locale={locale} teacherId={teacherId} store={exams} />
              : view === 'accounting' ? <AccountingModule locale={locale} tab={accountingTab} onTabChange={setAccountingTab} store={accounting} payments={finance.payments} />
                : view === 'messaging' ? <MessagingModule locale={locale} role={role} canCompose={allowed('messaging')} tab={messagingTab} onTabChange={setMessagingTab} store={messaging} schedule={schedule} invoices={finance.invoices} payments={finance.payments} />
                  : view === 'settings' ? <SettingsModule locale={locale} role={role} tab={settingsTab} onTabChange={setSettingsTab} store={settings} />
                    : view === 'finance' ? <FinanceModule locale={locale} tab={financeTab} onTabChange={setFinanceTab} store={finance} accounting={accounting} />
                    : <div className="dashboard-page">
        <section className="dashboard-heading">
          <div><span className="page-kicker">{t.today}</span><h1>{t.greeting}</h1><p>{t.description}</p></div>
          <label className="role-preview"><span>{t.rolePreview}</span><select value={role} onChange={(event) => setRole(event.target.value as DashboardRole)}><option value="manager">{t.manager}</option><option value="secretary">{t.secretary}</option><option value="accountant">{t.accountant}</option><option value="teacher">{t.teacher}</option></select></label>
        </section>

        <div className="metric-grid">
          <PermissionGate allowed={allowed('lessons')}><MetricCard icon={<BookOpen />} tone="blue" label={t.todayLessons} value="28" meta={t.lessonsUnit} trend="+3" /></PermissionGate>
          <PermissionGate allowed={allowed('attendance')}><MetricCard icon={<ClipboardCheck />} tone="orange" label={t.absences} value="12" meta={t.absenceUnit} trend="+4" /></PermissionGate>
          <PermissionGate allowed={allowed('finance')}><MetricCard icon={<ReceiptText />} tone="red" label={t.overdue} value={formatMoney(12485000)} meta={t.overdueCount} /></PermissionGate>
          <PermissionGate allowed={allowed('finance')}><MetricCard icon={<Banknote />} tone="green" label={t.todayCollections} value={formatMoney(4680000)} meta={t.collectionCount} trend="+12%" /></PermissionGate>
          <PermissionGate allowed={allowed('drawer')}><MetricCard icon={<WalletCards />} tone="purple" label={t.drawerStatus} value={t.drawerOpen} meta={t.openedAt} status /></PermissionGate>
          <PermissionGate allowed={allowed('quotas')}><MetricCard icon={<GraduationCap />} tone="cyan" label={t.totalStudents} value="624" meta={t.studentCount} trend="83%" /></PermissionGate>
        </div>

        <div className="dashboard-main-grid">
          <PermissionGate allowed={allowed('lessons')}><ScheduleCard t={t} /></PermissionGate>
          <PermissionGate allowed={allowed('finance')}><CollectionsChart t={t} /></PermissionGate>
        </div>
        <div className="dashboard-bottom-grid">
          <PermissionGate allowed={allowed('quotas')}><QuotaCard t={t} /></PermissionGate>
          <PermissionGate allowed={allowed('alerts')}><AlertsCard t={t} finance={allowed('finance')} /></PermissionGate>
        </div>
      </div>}
    </main>
  </div>
}

function NavGroup({ title, children }: { title: string; children: ReactNode }) { return <div className="nav-group"><p>{title}</p>{children}</div> }
function NavItem({ icon, label, active, badge, onClick }: { icon: ReactNode; label: string; active?: boolean; badge?: string; onClick?: () => void }) { return <button className={`nav-item ${active ? 'is-active' : ''}`} onClick={onClick}>{icon}<span>{label}</span>{badge && <b>{badge}</b>}</button> }

function MetricCard({ icon, tone, label, value, meta, trend, status }: { icon: ReactNode; tone: string; label: string; value: string; meta: string; trend?: string; status?: boolean }) {
  return <article className="metric-card"><span className={`metric-icon ${tone}`}>{icon}</span><div className="metric-label">{label}</div><div className="metric-value-row">{status ? <StatusBadge tone="success">{value}</StatusBadge> : <><strong>{value}</strong>{trend && <span>{trend}</span>}</>}</div><p>{meta}</p></article>
}

function CardHeader({ title, subtitle, action }: { title: string; subtitle: string; action?: string }) {
  return <header className="dashboard-card-header"><div><h2>{title}</h2><p>{subtitle}</p></div>{action && <button>{action}<ChevronLeft size={15} /></button>}</header>
}

function ScheduleCard({ t }: { t: DashboardTranslation }) {
  const lessons = [
    { time: '08:00', end: '09:00', title: t.lessonNames[0], room: '12', color: 'blue' },
    { time: '09:15', end: '10:15', title: t.lessonNames[1], room: '08', color: 'green' },
    { time: '10:30', end: '11:30', title: t.lessonNames[2], room: '02', color: 'purple' },
    { time: '13:00', end: '14:00', title: t.lessonNames[3], room: '16', color: 'orange' },
  ]
  return <section className="dashboard-card schedule-card"><CardHeader title={t.todaySchedule} subtitle={t.scheduleSubtitle} action={t.viewSchedule} /><div className="lesson-list">{lessons.map((lesson, index) => <div className="lesson-row" key={index}><div className="lesson-time" dir="ltr"><strong>{lesson.time}</strong><small>{lesson.end}</small></div><i className={lesson.color} /><div className="lesson-name"><strong>{lesson.title}</strong><small>{t.room} {lesson.room}</small></div><span className="lesson-avatar">{['NS', 'MB', 'KH', 'SL'][index]}</span></div>)}</div></section>
}

function CollectionsChart({ t }: { t: DashboardTranslation }) {
  const values = [62, 78, 48, 92, 70]
  return <section className="dashboard-card chart-card"><CardHeader title={t.collectionsChart} subtitle={t.collectionsSubtitle} /><div className="chart-total"><span>{t.weeklyTotal}</span><strong>{formatMoney(18425000)}</strong><small>+14,2%</small></div><div className="bar-chart" aria-label={t.collectionsChart}>{values.map((value, index) => <div className="bar-column" key={t.days[index]}><div className="bar-track"><i style={{ height: `${value}%` }}><b>{Math.round(value * 0.62)}k</b></i></div><span>{t.days[index]}</span></div>)}</div></section>
}

function QuotaCard({ t }: { t: DashboardTranslation }) {
  return <section className="dashboard-card"><CardHeader title={t.planUsage} subtitle={t.planSubtitle} /><div className="quota-body"><QuotaRow label={t.studentsQuota} current={624} total={750} remaining={t.remaining} tone="blue" /><QuotaRow label={t.staffQuota} current={54} total={75} remaining={t.remaining} tone="green" /></div></section>
}

function QuotaRow({ label, current, total, remaining, tone }: { label: string; current: number; total: number; remaining: string; tone: string }) {
  const percent = Math.round(current / total * 100)
  return <div className="quota-row"><div><strong>{label}</strong><span>{total - current} {remaining}</span></div><div className="quota-numbers" dir="ltr"><b>{current}</b><span>/ {total}</span><em>{percent}%</em></div><div className="quota-track"><i className={tone} style={{ width: `${percent}%` }} /></div></div>
}

function AlertsCard({ t, finance }: { t: DashboardTranslation; finance: boolean }) {
  return <section className="dashboard-card"><CardHeader title={t.latestAlerts} subtitle={t.alertsSubtitle} action={t.viewAll} /><div className="alerts-list"><AlertRow icon={<ClipboardCheck />} title={t.absenceAlert} detail={t.absenceAlertDetail} time={t.minutesAgo} tone="orange" />{finance && <AlertRow icon={<ReceiptText />} title={t.invoiceAlert} detail={t.invoiceAlertDetail} time={t.hourAgo} tone="red" />}<AlertRow icon={<Users />} title={t.quotaAlert} detail={t.quotaAlertDetail} time={t.yesterday} tone="blue" /></div></section>
}

function AlertRow({ icon, title, detail, time, tone = 'orange' }: { icon: ReactNode; title: string; detail: string; time: string; tone?: string }) {
  return <div className="alert-row"><span className={`alert-icon ${tone}`}>{icon}</span><div><strong>{title}</strong><p>{detail}</p></div><time>{time}</time></div>
}
