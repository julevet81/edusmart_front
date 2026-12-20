import { FormEvent, useMemo, useState, type ReactNode } from 'react'
import {
  AlertCircle, ArrowLeftRight, BookMarked, Building2, CalendarRange, Check, ChevronLeft, ChevronRight,
  ClipboardList, DoorOpen, Edit3, Eye, GraduationCap, HeartPulse, History, KeyRound, Link2, MoreHorizontal, Plus,
  Search, ShieldAlert, Trash2, Unlink, UserCog, UserPlus, Users, Wallet, X,
} from 'lucide-react'
import { Button, ConfirmDialog, PermissionGate, StatusBadge } from './components'
import { formatMoney } from './api'
import type { Locale } from './i18n'
import type { DashboardRole } from './dashboardI18n'
import { academicTranslations, type AcademicTranslation } from './academicI18n'

type AcademicTab = 'students' | 'guardians' | 'structure' | 'teachers' | 'staff' | 'enrollment' | 'portals'
type ProfileTab = 'info' | 'guardians' | 'history' | 'attendance' | 'invoices' | 'account' | 'remarks' | 'report'
import { type Student, type StudentStatus as StudentState } from './schoolData'
import { deleteStudentRecord, saveStudentRecord, useStudentStore } from './studentStore'
import {
  activePayments, invoiceBalance, invoiceStatus, localized, paidForInvoice, studentCredit,
} from './financeData'
import type { FinanceStore } from './financeStore'
import {
  createGuardian, deleteGuardian, linkGuardian, unlinkGuardian, updateGuardian, useGuardianStore,
  type Guardian, type GuardianInput, type GuardianLink, type GuardianRelation,
} from './guardianStore'
import {
  createPortalAccount, linkPortalChild, unlinkPortalChild, updatePortalAccount, usePortalAccountStore,
  type PortalAccountError, type PortalAccountInput,
} from './portalAccountsStore'
import { setTermRemark, useTermRemarks } from './studentRemarksStore'
import { TERMS, type Term } from './examData'
import type { PortalAccount, PortalRole } from './portalData'
import { AcademicStructureView, StaffView, TeachersView } from './StructureModule'

export default function AcademicModule({ locale, role, finance, initialTab = 'students', onlyTab }: { locale: Locale; role: DashboardRole; finance: FinanceStore; initialTab?: AcademicTab; onlyTab?: AcademicTab }) {
  const t = academicTranslations[locale]
  const [tab, setTab] = useState<AcademicTab>(onlyTab ?? initialTab)
  const students = useStudentStore()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const activeTab = onlyTab ? (onlyTab === 'guardians' && selectedId ? 'students' : onlyTab) : tab
  const selected = students.find((item) => item.id === selectedId) ?? null
  const [editing, setEditing] = useState<Student | 'new' | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null)
  const [toast, setToast] = useState('')
  const canSensitive = role === 'manager'
  const canManagePeople = role === 'manager' || role === 'secretary'
  const canManageFinance = role === 'manager' || role === 'accountant'

  function saveStudent(student: Student) {
    saveStudentRecord(student)
    setSelectedId(student.id)
    setEditing(null)
    setToast(t.successSaved)
  }
  function removeStudent() {
    if (!deleteTarget) return
    deleteStudentRecord(deleteTarget.id)
    if (selectedId === deleteTarget.id) setSelectedId(null)
    setToast(t.studentDeleted)
    setDeleteTarget(null)
  }

  return <div className="academic-page">
    <header className="academic-heading">
      <div><span className="page-kicker">EduSmart · {onlyTab === 'guardians' ? t.guardians : t.students}</span><h1>{onlyTab === 'guardians' ? t.guardians : t.title}</h1><p>{onlyTab === 'guardians' ? t.guardianDirectory : t.subtitle}</p></div>
      <div className={`sensitive-access ${canSensitive ? 'granted' : ''}`}><ShieldAlert size={16} /><span>{t.permissionPreview}</span><b>{canSensitive ? t.allowed : t.hidden}</b></div>
    </header>
    {toast && <div className="academic-toast"><Check size={17} /><span>{toast}</span><button onClick={() => setToast('')}><X size={15} /></button></div>}
    {!onlyTab && <nav className="academic-tabs">
      <TabButton active={activeTab === 'students'} icon={<GraduationCap />} label={t.students} onClick={() => { setTab('students'); setSelectedId(null) }} />
      <TabButton active={activeTab === 'structure'} icon={<Building2 />} label={t.structure} onClick={() => setTab('structure')} />
      <TabButton active={activeTab === 'teachers'} icon={<BookMarked />} label={t.teachers} onClick={() => setTab('teachers')} />
      <TabButton active={activeTab === 'staff'} icon={<UserCog />} label={t.staff} onClick={() => setTab('staff')} />
      <TabButton active={activeTab === 'enrollment'} icon={<ArrowLeftRight />} label={t.enrollment} onClick={() => setTab('enrollment')} />
      {canManagePeople && <TabButton active={activeTab === 'portals'} icon={<KeyRound />} label={t.portalAccounts} onClick={() => { setTab('portals'); setSelectedId(null) }} />}
    </nav>}

    {activeTab === 'students' && (selected
      ? <StudentProfile student={selected} locale={locale} t={t} canSensitive={canSensitive} canManagePeople={canManagePeople} canManageFinance={canManageFinance} finance={finance} onBack={() => setSelectedId(null)} onEdit={() => setEditing(selected)} onDelete={canManagePeople ? () => setDeleteTarget(selected) : undefined} onToast={setToast} />
      : <StudentsList students={students} t={t} onAdd={() => setEditing('new')} onEdit={setEditing} onOpen={(student) => setSelectedId(student.id)} onDelete={canManagePeople ? setDeleteTarget : undefined} />)}
    {activeTab === 'guardians' && <GuardiansDirectory t={t} locale={locale} students={students} canManage={canManagePeople} onToast={setToast} onOpenStudent={(student) => { setSelectedId(student.id); setTab('students') }} />}
    {activeTab === 'structure' && <AcademicStructureView t={t} />}
    {activeTab === 'teachers' && <TeachersView t={t} locale={locale} />}
    {activeTab === 'staff' && <StaffView t={t} />}
    {activeTab === 'enrollment' && <EnrollmentCenter students={students} t={t} onOpen={(student) => { setSelectedId(student.id); setTab('students') }} />}
    {activeTab === 'portals' && canManagePeople && <PortalAccountsView t={t} locale={locale} students={students} onToast={setToast} />}
    {editing && <StudentForm student={editing === 'new' ? undefined : editing} t={t} canSensitive={canSensitive} onClose={() => setEditing(null)} onSave={saveStudent} />}
    {deleteTarget && <div className="academic-modal-backdrop"><div className="academic-modal transfer-modal" role="alertdialog" aria-modal="true"><header><div><h2>{t.deleteStudent}</h2><p>{deleteTarget.arabicName} — <b dir="ltr">{deleteTarget.registration}</b></p></div><button type="button" onClick={() => setDeleteTarget(null)}><X size={19} /></button></header><div className="transfer-body"><p className="academic-confirm-copy">{t.confirmDeleteStudent}</p></div><footer><Button variant="secondary" onClick={() => setDeleteTarget(null)}>{t.cancel}</Button><Button variant="danger" icon={<Trash2 size={15} />} onClick={removeStudent}>{t.deleteEntity}</Button></footer></div></div>}
  </div>
}

function TabButton({ active, icon, label, onClick }: { active: boolean; icon: ReactNode; label: string; onClick: () => void }) {
  return <button className={active ? 'active' : ''} onClick={onClick}>{icon}<span>{label}</span></button>
}

function StudentsList({ students, t, onAdd, onEdit, onOpen, onDelete }: { students: Student[]; t: AcademicTranslation; onAdd: () => void; onEdit: (student: Student) => void; onOpen: (student: Student) => void; onDelete?: (student: Student) => void }) {
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState('')
  const [level, setLevel] = useState('')
  const [status, setStatus] = useState('')
  const filtered = useMemo(() => students.filter((student) => {
    const searchMatch = `${student.arabicName} ${student.latinName} ${student.registration}`.toLowerCase().includes(query.toLowerCase())
    return searchMatch && (!group || student.group === group) && (!level || student.level === level) && (!status || student.status === status)
  }), [students, query, group, level, status])

  return <section className="academic-panel students-panel">
    <header className="panel-title"><div><h2>{t.students}</h2><p>{students.length} {t.studentsCount}</p></div><Button icon={<Plus size={16} />} onClick={onAdd}>{t.addStudent}</Button></header>
    <div className="student-filters">
      <label className="academic-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t.search} /></label>
      <select value={group} onChange={(event) => setGroup(event.target.value)}><option value="">{t.allGroups}</option>{['4AP-A', '2AM-B', '1AS-SCI-A', '5AP-C', '3AS-SCI-A'].map((item) => <option key={item}>{item}</option>)}</select>
      <select value={level} onChange={(event) => setLevel(event.target.value)}><option value="">{t.allLevels}</option>{['4AP', '5AP', '2AM', '1AS', '3AS'].map((item) => <option key={item}>{item}</option>)}</select>
      <select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">{t.allStatuses}</option><option value="active">{t.active}</option><option value="pending">{t.pending}</option><option value="closed">{t.closed}</option></select>
    </div>
    <div className="academic-table-scroll"><table className="academic-table"><thead><tr><th>{t.student}</th><th>{t.registration}</th><th>{t.group}</th><th>{t.level}</th><th>{t.guardian}</th><th>{t.status}</th><th>{t.actions}</th></tr></thead><tbody>
      {filtered.map((student) => <tr key={student.id}>
        <td><button className="student-cell" onClick={() => onOpen(student)}><span>{student.arabicName.slice(0, 2)}</span><div><strong>{student.arabicName}</strong><small>{student.latinName}</small></div></button></td>
        <td dir="ltr">{student.registration}</td><td><b className="group-pill">{student.group}</b></td><td>{student.level}</td><td>{student.guardian}</td>
        <td><StudentStatus status={student.status} t={t} /></td><td><div className="row-actions"><button title={t.openProfile} onClick={() => onOpen(student)}><Eye size={16} /></button><button title={t.edit} onClick={() => onEdit(student)}><Edit3 size={15} /></button>{onDelete && <button title={t.deleteStudent} onClick={() => onDelete(student)}><Trash2 size={15} /></button>}</div></td>
      </tr>)}
    </tbody></table></div>
    <footer className="academic-pagination"><span>{t.showing}</span><div><button><ChevronRight size={15} /></button><button className="current">1</button><button>2</button><button>3</button><button><ChevronLeft size={15} /></button></div></footer>
  </section>
}

function StudentStatus({ status, t }: { status: StudentState; t: AcademicTranslation }) {
  return <StatusBadge tone={status === 'active' ? 'success' : status === 'pending' ? 'warning' : 'danger'}>{t[status]}</StatusBadge>
}

function StudentForm({ student, t, canSensitive, onClose, onSave }: { student?: Student; t: AcademicTranslation; canSensitive: boolean; onClose: () => void; onSave: (student: Student) => void }) {
  const [form, setForm] = useState<Student>(student ?? { id: crypto.randomUUID(), registration: `ELV-2026-${String(Date.now()).slice(-4)}`, arabicName: '', latinName: '', group: '4AP-A', level: '4AP', guardian: '', status: 'active', gender: 'male', birthDate: '', wilaya: 'Alger', phone: '' })
  const [phoneError, setPhoneError] = useState('')
  const [requiredError, setRequiredError] = useState(false)
  const update = (key: keyof Student, value: string) => setForm((current) => ({ ...current, [key]: value }))
  function submit(event: FormEvent) {
    event.preventDefault()
    if (!form.arabicName || !form.latinName || !form.birthDate) { setRequiredError(true); return }
    if (form.phone && !/^0[567]\d{8}$/.test(form.phone)) { setPhoneError(t.invalidPhone); return }
    onSave(form)
  }
  return <div className="academic-modal-backdrop"><form className="academic-modal student-form-modal" onSubmit={submit}>
    <header><div><h2>{student ? t.editStudent : t.newStudent}</h2><p dir="ltr">{form.registration}</p></div><button type="button" onClick={onClose}><X size={19} /></button></header>
    <div className="student-form-body">
      {requiredError && <div className="form-error"><AlertCircle size={16} />{t.required}</div>}
      <FormSection title={t.identityArabic}><Field label={t.firstName}><input dir="rtl" value={form.arabicName.split(' ')[0] ?? ''} onChange={(e) => update('arabicName', `${e.target.value} ${form.arabicName.split(' ').slice(1).join(' ')}`.trim())} /></Field><Field label={t.lastName}><input dir="rtl" value={form.arabicName.split(' ').slice(1).join(' ')} onChange={(e) => update('arabicName', `${form.arabicName.split(' ')[0] ?? ''} ${e.target.value}`.trim())} /></Field></FormSection>
      <FormSection title={t.identityLatin}><Field label={t.firstName}><input dir="ltr" value={form.latinName.split(' ')[0] ?? ''} onChange={(e) => update('latinName', `${e.target.value} ${form.latinName.split(' ').slice(1).join(' ')}`.trim())} /></Field><Field label={t.lastName}><input dir="ltr" value={form.latinName.split(' ').slice(1).join(' ')} onChange={(e) => update('latinName', `${form.latinName.split(' ')[0] ?? ''} ${e.target.value}`.trim())} /></Field></FormSection>
      <div className="form-grid three"><Field label={t.gender}><select value={form.gender} onChange={(e) => update('gender', e.target.value)}><option value="male">{t.male}</option><option value="female">{t.female}</option></select></Field><Field label={t.birthDate}><input type="date" value={form.birthDate} onChange={(e) => update('birthDate', e.target.value)} /></Field><Field label={t.wilaya}><select value={form.wilaya} onChange={(e) => update('wilaya', e.target.value)}>{['Alger', 'Blida', 'Boumerdès', 'Tipaza', 'Oran', 'Constantine', 'Sétif'].map((item) => <option key={item}>{item}</option>)}</select></Field></div>
      <div className="form-grid three"><Field label={t.contactPhone} error={phoneError}><input dir="ltr" inputMode="tel" maxLength={10} placeholder={t.phoneHint} value={form.phone} onChange={(e) => { update('phone', e.target.value.replace(/\D/g, '')); setPhoneError('') }} /></Field><Field label={t.group}><select value={form.group} onChange={(e) => update('group', e.target.value)}>{['4AP-A', '5AP-C', '2AM-B', '1AS-SCI-A'].map((item) => <option key={item}>{item}</option>)}</select></Field><Field label={t.status}><select value={form.status} onChange={(e) => update('status', e.target.value)}><option value="active">{t.active}</option><option value="pending">{t.pending}</option><option value="closed">{t.closed}</option></select></Field></div>
      <PermissionGate allowed={canSensitive}><section className="sensitive-form-section"><div><HeartPulse size={18} /><span><strong>{t.sensitiveInfo}</strong><small>{t.sensitiveNotice}</small></span></div><div className="form-grid two"><Field label={t.bloodType}><select defaultValue=""><option value="">—</option>{['A+', 'A-', 'B+', 'B-', 'AB+', 'O+', 'O-'].map((item) => <option key={item}>{item}</option>)}</select></Field><Field label={t.allergies}><input defaultValue="Asthme léger" /></Field></div></section></PermissionGate>
    </div>
    <footer><Button type="button" variant="secondary" onClick={onClose}>{t.cancel}</Button><Button type="submit">{t.save}</Button></footer>
  </form></div>
}

function FormSection({ title, children }: { title: string; children: ReactNode }) { return <section className="form-section"><h3>{title}</h3><div className="form-grid two">{children}</div></section> }
function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) { return <label className="academic-field"><span>{label}</span>{children}{error && <small>{error}</small>}</label> }

function StudentProfile({ student, locale, t, canSensitive, canManagePeople, canManageFinance, finance, onBack, onEdit, onDelete, onToast }: {
  student: Student; locale: Locale; t: AcademicTranslation; canSensitive: boolean; canManagePeople: boolean
  canManageFinance: boolean; finance: FinanceStore; onBack: () => void; onEdit: () => void; onDelete?: () => void; onToast: (message: string) => void
}) {
  const [tab, setTab] = useState<ProfileTab>('info')
  const [transferOpen, setTransferOpen] = useState(false)
  const [closed, setClosed] = useState(false)
  const tabs: { id: ProfileTab; label: string }[] = [
    { id: 'info', label: t.info }, { id: 'guardians', label: t.guardians }, { id: 'history', label: t.enrollmentHistory },
    { id: 'attendance', label: t.attendance }, { id: 'invoices', label: t.invoices }, { id: 'account', label: t.studentAccount },
    { id: 'remarks', label: t.termRemarks }, { id: 'report', label: t.reportCard },
  ]
  return <div className="student-profile">
    <button className="profile-back" onClick={onBack}><ChevronRight size={16} />{t.back}</button>
    <section className="profile-hero"><span className="profile-avatar">{student.arabicName.slice(0, 2)}</span><div><div className="profile-name-row"><h2>{student.arabicName}</h2><StudentStatus status={closed ? 'closed' : student.status} t={t} /></div><p>{student.latinName} · <b dir="ltr">{student.registration}</b></p><div className="profile-tags"><span><GraduationCap size={14} />{student.group}</span><span><Building2 size={14} />{student.level}</span><span><CalendarRange size={14} />2024 / 2025</span></div></div><div className="profile-actions"><Button variant="secondary" icon={<Edit3 size={15} />} onClick={onEdit}>{t.edit}</Button><Button variant="secondary" icon={<ArrowLeftRight size={15} />} onClick={() => setTransferOpen(true)}>{t.transfer}</Button>{onDelete && <Button variant="danger" icon={<Trash2 size={15} />} onClick={onDelete}>{t.deleteStudent}</Button>}</div></section>
    <nav className="profile-tabs">{tabs.map((item) => <button key={item.id} className={tab === item.id ? 'active' : ''} onClick={() => setTab(item.id)}>{item.label}</button>)}</nav>
    {tab === 'info' && <InfoTab student={student} t={t} canSensitive={canSensitive} />}
    {tab === 'guardians' && <GuardiansTab t={t} locale={locale} student={student} canManage={canManagePeople} onToast={onToast} />}
    {tab === 'history' && <HistoryTab t={t} group={student.group} />}
    {tab === 'attendance' && <StatPlaceholder icon={<ClipboardList />} value="96,4%" label={t.attendanceRate} />}
    {tab === 'invoices' && <StatPlaceholder icon={<ClipboardList />} value="8 / 9" label={t.paidInvoices} />}
    {tab === 'account' && <StudentAccountTab t={t} locale={locale} student={student} finance={finance} canAllocate={canManageFinance} onToast={onToast} />}
    {tab === 'remarks' && <TermRemarksTab key={student.id} t={t} student={student} canEdit={canManagePeople} onToast={onToast} />}
    {tab === 'report' && <StatPlaceholder icon={<BookMarked />} value="15,72 / 20" label={t.average} />}
    <section className="enrollment-action-bar"><div><strong>{t.enrollmentActions}</strong><span>{t.currentEnrollment}: {student.group}</span></div><Button variant="secondary" icon={<UserPlus size={15} />} onClick={() => { setClosed(false); onToast(t.enrollmentSuccess) }}>{t.enroll}</Button><Button variant="secondary" icon={<ArrowLeftRight size={15} />} onClick={() => setTransferOpen(true)}>{t.transfer}</Button><Button variant="danger" onClick={() => { setClosed(true); onToast(t.closedSuccess) }}>{t.closeEnrollment}</Button></section>
    {transferOpen && <TransferModal t={t} onClose={() => setTransferOpen(false)} onSuccess={() => { setTransferOpen(false); onToast(t.transferSuccess) }} />}
  </div>
}

function InfoTab({ student, t, canSensitive }: { student: Student; t: AcademicTranslation; canSensitive: boolean }) {
  return <div className="profile-content-grid"><section className="profile-card"><h3>{t.personalInfo}</h3><dl><Info label={t.firstName} value={student.arabicName} /><Info label={t.identityLatin} value={student.latinName} /><Info label={t.gender} value={t[student.gender]} /><Info label={t.birthDate} value={student.birthDate} /><Info label={t.wilaya} value={student.wilaya} /><Info label={t.phone} value={student.phone} /></dl></section><section className="profile-card medical-card"><h3><HeartPulse size={17} />{t.medicalInfo}</h3>{canSensitive ? <dl><Info label={t.bloodType} value="O+" /><Info label={t.allergies} value="Asthme léger" /></dl> : <div className="permission-empty"><ShieldAlert size={26} /><p>{t.noSensitive}</p></div>}</section></div>
}
function Info({ label, value }: { label: string; value: string }) { return <div><dt>{label}</dt><dd>{value}</dd></div> }

function GuardiansDirectory({ t, locale, students, canManage, onToast, onOpenStudent }: {
  t: AcademicTranslation; locale: Locale; students: Student[]; canManage: boolean; onToast: (message: string) => void; onOpenStudent: (student: Student) => void
}) {
  const { guardians, links } = useGuardianStore()
  const [query, setQuery] = useState('')
  const [formTarget, setFormTarget] = useState<Guardian | null | 'new'>(null)
  const [confirmTarget, setConfirmTarget] = useState<Guardian | null>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return guardians
    return guardians.filter((guardian) => {
      const name = [guardian.name.ar, guardian.name.fr, guardian.name.en].join(' ').toLowerCase()
      return name.includes(q) || guardian.phone.includes(q) || (guardian.email ?? '').toLowerCase().includes(q)
    })
  }, [guardians, query])

  function studentLinks(guardianId: string) {
    return links.filter((link) => link.guardianId === guardianId).flatMap((link) => {
      const student = students.find((item) => item.id === link.studentId)
      return student ? [{ student, link }] : []
    })
  }

  function saveGuardian(input: GuardianInput) {
    const result = formTarget && formTarget !== 'new'
      ? updateGuardian(formTarget.id, input)
      : createGuardian(input)
    if (!result.ok) return result.error
    setFormTarget(null)
    onToast(t.guardianSaved)
    return null
  }

  function confirmDelete() {
    if (!confirmTarget) return
    deleteGuardian(confirmTarget.id)
    setConfirmTarget(null)
    onToast(t.guardianDeleted)
  }

  return <div className="academic-card">
    <div className="academic-card-head">
      <div>
        <h2>{t.guardians}</h2>
        <p>{t.guardianDirectory}</p>
      </div>
      {canManage && <Button icon={<Plus size={16} />} onClick={() => setFormTarget('new')}>{t.addGuardian}</Button>}
    </div>

    <div className="academic-toolbar">
      <label className="search-wrap"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`${t.search}...`} /></label>
      <div className="academic-toolbar-count"><span>{t.allGuardians}</span><strong>{filtered.length}</strong></div>
    </div>

    {filtered.length === 0
      ? <div className="permission-empty"><Users size={28} /><p>{t.noGuardians}</p></div>
      : <div className="guardian-grid">{filtered.map((guardian) => {
        const linked = studentLinks(guardian.id)
        const name = localized(guardian.name, locale)
        return <article key={guardian.id} className="guardian-card">
          <span>{name.slice(0, 2)}</span>
          <div>
            <strong>{name}</strong>
            <small>{relationLabel(guardian.relation, t)} · <b dir="ltr">{guardian.phone}</b></small>
            {guardian.email && <small dir="ltr">{guardian.email}</small>}
            <p>
              {linked.length === 0
                ? <em className="muted-chip">{t.noChildren}</em>
                : linked.map(({ student, link }) => <button key={link.id} type="button" className="muted-chip" style={{ cursor: 'pointer', border: 'none' }} onClick={() => onOpenStudent(student)} title={t.openProfile}>{student.arabicName}{link.primary ? ` · ${t.primaryContact}` : ''}</button>)}
            </p>
          </div>
          {canManage && <div className="guardian-actions">
            <button type="button" title={t.editGuardian} onClick={() => setFormTarget(guardian)}><Edit3 size={15} /></button>
            <button type="button" title={t.deleteGuardian} onClick={() => setConfirmTarget(guardian)}><Trash2 size={15} /></button>
          </div>}
        </article>
      })}</div>}

    {formTarget !== null && <GuardianForm
      t={t}
      locale={locale}
      guardian={formTarget === 'new' ? undefined : formTarget}
      allowLink={false}
      onClose={() => setFormTarget(null)}
      onSave={(input) => saveGuardian(input)}
    />}

    <ConfirmDialog
      open={Boolean(confirmTarget)}
      title={confirmTarget ? `${t.deleteGuardian}: ${localized(confirmTarget.name, locale)}` : t.deleteGuardian}
      confirmLabel={t.deleteGuardian}
      cancelLabel={t.cancel}
      onConfirm={confirmDelete}
      onCancel={() => setConfirmTarget(null)}
    />
  </div>
}

function GuardiansTab({ t, locale, student, canManage, onToast }: {
  t: AcademicTranslation; locale: Locale; student: Student; canManage: boolean; onToast: (message: string) => void
}) {
  const { guardians, links } = useGuardianStore()
  const [formTarget, setFormTarget] = useState<{ guardian: Guardian | null; link: typeof links[number] | null } | null>(null)
  const [linkOpen, setLinkOpen] = useState(false)
  const [confirmTarget, setConfirmTarget] = useState<{ kind: 'unlink' | 'delete'; guardian: Guardian } | null>(null)

  const studentLinks = links.filter((link) => link.studentId === student.id)
  const linked = studentLinks.flatMap((link) => {
    const guardian = guardians.find((item) => item.id === link.guardianId)
    return guardian ? [{ guardian, link }] : []
  })
  const available = guardians.filter((guardian) => !studentLinks.some((link) => link.guardianId === guardian.id))

  function saveGuardian(input: GuardianInput, flags: { primary: boolean; financial: boolean } | null) {
    const result = formTarget?.guardian
      ? updateGuardian(formTarget.guardian.id, input)
      : createGuardian(input)
    if (!result.ok) return result.error
    if (flags) {
      linkGuardian({ guardianId: result.guardian.id, studentId: student.id, primary: flags.primary, financial: flags.financial })
    }
    setFormTarget(null)
    onToast(t.guardianSaved)
    return null
  }

  function confirm() {
    if (!confirmTarget) return
    if (confirmTarget.kind === 'unlink') {
      unlinkGuardian(confirmTarget.guardian.id, student.id)
      onToast(t.guardianUnlinked)
    } else {
      deleteGuardian(confirmTarget.guardian.id)
      onToast(t.guardianDeleted)
    }
    setConfirmTarget(null)
  }

  return <div className="guardian-workspace">
    <section className="profile-card full">
      <header>
        <h3>{t.linkedGuardians}</h3>
        <div className="guardian-header-actions">
          {canManage && <Button variant="secondary" icon={<Link2 size={15} />} onClick={() => setLinkOpen(true)} disabled={available.length === 0}>{t.linkGuardian}</Button>}
          {canManage && <Button icon={<Plus size={15} />} onClick={() => setFormTarget({ guardian: null, link: null })}>{t.addGuardian}</Button>}
        </div>
      </header>
      {linked.length === 0
        ? <div className="permission-empty"><Users size={28} /><p>{t.noGuardians}</p></div>
        : <div className="guardian-grid">{linked.map(({ guardian, link }) => <GuardianCard
          key={guardian.id}
          guardian={guardian}
          link={link}
          locale={locale}
          t={t}
          canManage={canManage}
          onEdit={() => setFormTarget({ guardian, link })}
          onUnlink={() => setConfirmTarget({ kind: 'unlink', guardian })}
          onDelete={() => setConfirmTarget({ kind: 'delete', guardian })}
        />)}</div>}
    </section>

    {canManage && available.length > 0 && <section className="profile-card full">
      <header><h3>{t.guardianDirectory}</h3><span className="guardian-directory-hint">{t.linkGuardianHint}</span></header>
      <div className="guardian-grid">{available.map((guardian) => <GuardianCard
        key={guardian.id}
        guardian={guardian}
        locale={locale}
        t={t}
        canManage
        onEdit={() => setFormTarget({ guardian, link: null })}
        onLink={() => setLinkOpen(true)}
        onDelete={() => setConfirmTarget({ kind: 'delete', guardian })}
      />)}</div>
    </section>}

    {formTarget && <GuardianForm
      t={t}
      locale={locale}
      guardian={formTarget.guardian ?? undefined}
      link={formTarget.link ?? undefined}
      allowLink={!formTarget.guardian || Boolean(formTarget.link)}
      onClose={() => setFormTarget(null)}
      onSave={saveGuardian}
    />}

    {linkOpen && <LinkGuardianModal
      t={t}
      locale={locale}
      guardians={available}
      onClose={() => setLinkOpen(false)}
      onLink={(guardianId, primary, financial) => {
        linkGuardian({ guardianId, studentId: student.id, primary, financial })
        setLinkOpen(false)
        onToast(t.guardianLinked)
      }}
    />}

    <ConfirmDialog
      open={Boolean(confirmTarget)}
      title={confirmTarget?.kind === 'delete' ? `${t.deleteGuardian}: ${confirmTarget ? localized(confirmTarget.guardian.name, locale) : ''}` : t.confirmUnlinkGuardian}
      confirmLabel={confirmTarget?.kind === 'delete' ? t.deleteGuardian : t.unlinkGuardian}
      cancelLabel={t.cancel}
      onConfirm={confirm}
      onCancel={() => setConfirmTarget(null)}
    />
  </div>
}

function relationLabel(relation: GuardianRelation, t: AcademicTranslation) {
  if (relation === 'father') return t.father
  if (relation === 'mother') return t.mother
  return t.otherRelation
}

function GuardianCard({ guardian, link, locale, t, canManage, onEdit, onUnlink, onLink, onDelete }: {
  guardian: Guardian; link?: GuardianLink; locale: Locale; t: AcademicTranslation
  canManage: boolean; onEdit: () => void; onUnlink?: () => void; onLink?: () => void; onDelete: () => void
}) {
  const name = localized(guardian.name, locale)
  return <article className="guardian-card">
    <span>{name.slice(0, 2)}</span>
    <div>
      <strong>{name}</strong>
      <small>{relationLabel(guardian.relation, t)} · <b dir="ltr">{guardian.phone}</b></small>
      {guardian.email && <small dir="ltr">{guardian.email}</small>}
      <p>{link?.primary && <em>{t.primaryContact}</em>}{link?.financial && <em>{t.financiallyResponsible}</em>}{!link && <em className="muted-chip">{t.notLinked}</em>}</p>
    </div>
    {canManage && <div className="guardian-actions">
      {onLink && <button type="button" title={t.linkGuardian} onClick={onLink}><Link2 size={15} /></button>}
      <button type="button" title={t.editGuardian} onClick={onEdit}><Edit3 size={15} /></button>
      {onUnlink && <button type="button" title={t.unlinkGuardian} onClick={onUnlink}><Unlink size={15} /></button>}
      <button type="button" title={t.deleteGuardian} onClick={onDelete}><Trash2 size={15} /></button>
    </div>}
  </article>
}

function GuardianForm({ t, locale, guardian, link, allowLink, onClose, onSave }: {
  t: AcademicTranslation; locale: Locale; guardian?: Guardian; link?: GuardianLink
  allowLink: boolean; onClose: () => void
  onSave: (input: GuardianInput, flags: { primary: boolean; financial: boolean } | null) => 'name-required' | 'phone-invalid' | 'email-invalid' | null
}) {
  const [name, setName] = useState<Record<Locale, string>>(guardian ? { ...guardian.name } : { ar: '', fr: '', en: '' })
  const [relation, setRelation] = useState<GuardianRelation>(guardian?.relation ?? 'father')
  const [phone, setPhone] = useState(guardian?.phone ?? '')
  const [email, setEmail] = useState(guardian?.email ?? '')
  const [primary, setPrimary] = useState(link?.primary ?? true)
  const [financial, setFinancial] = useState(link?.financial ?? false)
  const [error, setError] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!name.ar.trim() && !name.fr.trim() && !name.en.trim()) { setError(t.required); return }
    if (!/^0[567]\d{8}$/.test(phone)) { setError(t.invalidPhone); return }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setError(t.portalAccountErrorEmail); return }
    const storeError = onSave({ name, relation, phone, email: email.trim() || undefined }, allowLink ? { primary, financial } : null)
    if (storeError === 'phone-invalid') setError(t.invalidPhone)
    else if (storeError === 'email-invalid') setError(t.portalAccountErrorEmail)
    else if (storeError) setError(t.required)
  }

  return <div className="academic-modal-backdrop"><form className="academic-modal transfer-modal" onSubmit={submit}>
    <header><div><h2>{guardian ? t.editGuardian : t.addGuardian}</h2></div><button type="button" onClick={onClose} aria-label={t.cancel}><X size={19} /></button></header>
    <div className="transfer-body">
      <div className="form-grid three">
        <Field label={`${t.guardianName} (AR)`}><input dir="rtl" value={name.ar} onChange={(event) => { setName({ ...name, ar: event.target.value }); setError('') }} /></Field>
        <Field label={`${t.guardianName} (FR)`}><input dir="ltr" value={name.fr} onChange={(event) => { setName({ ...name, fr: event.target.value }); setError('') }} /></Field>
        <Field label={`${t.guardianName} (EN)`}><input dir="ltr" value={name.en} onChange={(event) => { setName({ ...name, en: event.target.value }); setError('') }} /></Field>
      </div>
      <div className="form-grid two">
        <Field label={t.relationship}><select value={relation} onChange={(event) => setRelation(event.target.value as GuardianRelation)}><option value="father">{t.father}</option><option value="mother">{t.mother}</option><option value="other">{t.otherRelation}</option></select></Field>
        <Field label={t.phone} error={error}><input dir="ltr" inputMode="tel" maxLength={10} value={phone} onChange={(event) => { setPhone(event.target.value.replace(/\D/g, '')); setError('') }} /></Field>
      </div>
      <Field label={t.guardianEmail}><input dir="ltr" type="email" value={email} onChange={(event) => { setEmail(event.target.value); setError('') }} /></Field>
      {allowLink && <div className="guardian-form-bottom">
        <label><input type="checkbox" checked={primary} onChange={(event) => setPrimary(event.target.checked)} />{t.primaryContact}</label>
        <label><input type="checkbox" checked={financial} onChange={(event) => setFinancial(event.target.checked)} />{t.financiallyResponsible}</label>
      </div>}
    </div>
    <footer><Button type="button" variant="secondary" onClick={onClose}>{t.cancel}</Button><Button type="submit">{t.save}</Button></footer>
  </form></div>
}

function LinkGuardianModal({ t, locale, guardians, onClose, onLink }: {
  t: AcademicTranslation; locale: Locale; guardians: Guardian[]
  onClose: () => void; onLink: (guardianId: string, primary: boolean, financial: boolean) => void
}) {
  const [guardianId, setGuardianId] = useState(guardians[0]?.id ?? '')
  const [primary, setPrimary] = useState(false)
  const [financial, setFinancial] = useState(false)
  return <div className="academic-modal-backdrop"><form className="academic-modal transfer-modal" onSubmit={(event) => { event.preventDefault(); if (guardianId) onLink(guardianId, primary, financial) }}>
    <header><div><h2>{t.linkGuardian}</h2><p>{t.linkGuardianHint}</p></div><button type="button" onClick={onClose} aria-label={t.cancel}><X size={19} /></button></header>
    <div className="transfer-body">
      <Field label={t.guardianName}><select value={guardianId} onChange={(event) => setGuardianId(event.target.value)}>{guardians.map((guardian) => <option key={guardian.id} value={guardian.id}>{localized(guardian.name, locale)} · {guardian.phone}</option>)}</select></Field>
      <div className="guardian-form-bottom">
        <label><input type="checkbox" checked={primary} onChange={(event) => setPrimary(event.target.checked)} />{t.primaryContact}</label>
        <label><input type="checkbox" checked={financial} onChange={(event) => setFinancial(event.target.checked)} />{t.financiallyResponsible}</label>
      </div>
    </div>
    <footer><Button type="button" variant="secondary" onClick={onClose}>{t.cancel}</Button><Button type="submit" disabled={!guardianId}>{t.linkGuardian}</Button></footer>
  </form></div>
}
function HistoryTab({ t, group }: { t: AcademicTranslation; group: string }) {
  return <section className="profile-card full"><h3>{t.enrollmentHistory}</h3><div className="history-timeline"><HistoryItem year="2024 / 2025" group={group} date="08/09/2024" status={t.enrolled} current /><HistoryItem year="2023 / 2024" group="3AP-B" date="10/09/2023 — 30/06/2024" status={t.transferred} /></div></section>
}
function HistoryItem({ year, group, date, status, current }: { year: string; group: string; date: string; status: string; current?: boolean }) { return <div className="history-item"><i className={current ? 'current' : ''} /><div><strong>{group}</strong><span>{year}</span><small dir="ltr">{date}</small></div><StatusBadge tone={current ? 'success' : 'warning'}>{status}</StatusBadge></div> }
function StatPlaceholder({ icon, value, label }: { icon: ReactNode; value: string; label: string }) { return <section className="profile-card stat-placeholder"><span>{icon}</span><strong>{value}</strong><p>{label}</p></section> }

function StudentAccountTab({ t, locale, student, finance, canAllocate, onToast }: {
  t: AcademicTranslation; locale: Locale; student: Student; finance: FinanceStore; canAllocate: boolean
  onToast: (message: string) => void
}) {
  const invoices = finance.invoices.filter((invoice) => invoice.studentId === student.id)
  const payments = activePayments(finance.payments).filter((payment) => payment.studentId === student.id)
  const nonVoidInvoices = invoices.filter((invoice) => !invoice.voided)
  const billed = nonVoidInvoices.reduce((sum, invoice) => sum + invoice.total, 0)
  const paid = nonVoidInvoices.reduce((sum, invoice) => sum + paidForInvoice(invoice.id, finance.payments), 0)
  const outstanding = nonVoidInvoices.reduce((sum, invoice) => sum + invoiceBalance(invoice, finance.payments), 0)
  const credit = studentCredit(student.id, finance.payments)
  const creditPayments = payments.filter((payment) => payment.surplus > 0)
  const openInvoices = nonVoidInvoices.filter((invoice) => invoiceBalance(invoice, finance.payments) > 0)
  const [paymentId, setPaymentId] = useState('')
  const [invoiceId, setInvoiceId] = useState('')
  const [amount, setAmount] = useState('')

  const money = (cents: number) => formatMoney(cents, locale === 'ar' ? 'ar-DZ' : locale === 'fr' ? 'fr-DZ' : 'en-GB')
  const selectedPayment = creditPayments.find((payment) => payment.id === paymentId)
  const selectedInvoice = openInvoices.find((invoice) => invoice.id === invoiceId)

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!paymentId) { onToast(t.selectPayment); return }
    if (!invoiceId) { onToast(t.selectInvoice); return }
    const cents = Math.round(Number(amount) * 100)
    if (!Number.isFinite(cents) || cents <= 0) { onToast(t.invalidAmount); return }
    const result = finance.allocateCredit(student.id, paymentId, invoiceId, cents)
    if (result === 'ok') {
      onToast(t.creditAllocated)
      setAmount('')
      setInvoiceId('')
      if (selectedPayment && selectedPayment.surplus - cents <= 0) setPaymentId('')
    } else if (result === 'insufficient-credit') onToast(t.creditNotEnough)
    else if (result === 'insufficient-balance') onToast(t.balanceNotEnough)
    else onToast(t.invalidAmount)
  }

  return <div className="student-account">
    <div className="account-metrics">
      <article><span><ClipboardList size={17} /></span><div><small>{t.totalBilled}</small><strong dir="ltr">{money(billed)}</strong></div></article>
      <article><span><Check size={17} /></span><div><small>{t.totalPaid}</small><strong dir="ltr">{money(paid)}</strong></div></article>
      <article className={outstanding > 0 ? 'warning' : ''}><span><AlertCircle size={17} /></span><div><small>{t.outstanding}</small><strong dir="ltr">{money(outstanding)}</strong></div></article>
      <article className="credit"><span><Wallet size={17} /></span><div><small>{t.availableCredit}</small><strong dir="ltr">{money(credit)}</strong></div></article>
    </div>

    <section className="profile-card full">
      <header><div><h3>{t.invoices}</h3><p>{t.accountSubtitle}</p></div></header>
      {invoices.length === 0
        ? <p className="finance-empty">{t.noInvoices}</p>
        : <div className="academic-table-scroll"><table className="academic-table account-table">
          <thead><tr><th>{t.invoice}</th><th>{t.reference}</th><th>{t.allocationAmount}</th><th>{t.balance}</th><th>{t.status}</th></tr></thead>
          <tbody>{invoices.map((invoice) => {
            const state = invoiceStatus(invoice, finance.payments)
            const tone = state === 'paid' ? 'success' : state === 'void' ? 'danger' : 'warning'
            return <tr key={invoice.id}>
              <td><strong>{localized(invoice.label, locale)}</strong><small dir="ltr">{invoice.number}</small></td>
              <td dir="ltr">{invoice.issuedAt}</td>
              <td dir="ltr">{money(invoice.total)}</td>
              <td dir="ltr">{money(invoiceBalance(invoice, finance.payments))}</td>
              <td><StatusBadge tone={tone}>{state === 'open' ? t.openInvoice : state === 'partial' ? t.partialInvoice : state === 'paid' ? t.paidInvoice : t.voidInvoice}</StatusBadge></td>
            </tr>
          })}</tbody>
        </table></div>}
    </section>

    <section className="profile-card full">
      <header><div><h3>{t.allocateCredit}</h3><p>{t.allocateCreditHint}</p></div></header>
      {!canAllocate
        ? <p className="finance-empty">{t.noData}</p>
        : creditPayments.length === 0
          ? <p className="finance-empty">{t.noCreditPayments}</p>
          : openInvoices.length === 0
            ? <p className="finance-empty">{t.noOpenInvoices}</p>
            : <form className="allocation-form" onSubmit={submit}>
              <label className="academic-field"><span>{t.sourcePayment}</span><select className="ds-input" value={paymentId} onChange={(event) => setPaymentId(event.target.value)}><option value="">{t.selectPayment}</option>{creditPayments.map((payment) => <option key={payment.id} value={payment.id}>{payment.reference} · {t.surplus}: {money(payment.surplus)}</option>)}</select></label>
              <label className="academic-field"><span>{t.targetInvoice}</span><select className="ds-input" value={invoiceId} onChange={(event) => setInvoiceId(event.target.value)}><option value="">{t.selectInvoice}</option>{openInvoices.map((invoice) => <option key={invoice.id} value={invoice.id}>{invoice.number} · {t.balance}: {money(invoiceBalance(invoice, finance.payments))}</option>)}</select></label>
              <label className="academic-field"><span>{t.allocationAmount}</span><div className="finance-money-input"><input className="ds-input" inputMode="decimal" placeholder="0.00" value={amount} onChange={(event) => setAmount(event.target.value)} /><b>د.ج</b></div></label>
              <Button type="submit" icon={<Wallet size={16} />} disabled={!selectedPayment || !selectedInvoice}>{t.allocateCredit}</Button>
            </form>}
    </section>

    <section className="profile-card full">
      <header><div><h3>{t.payment}</h3><p>{t.studentAccount}</p></div></header>
      {payments.length === 0
        ? <p className="finance-empty">{t.noPayments}</p>
        : <div className="academic-table-scroll"><table className="academic-table account-table">
          <thead><tr><th>{t.reference}</th><th>{t.allocationAmount}</th><th>{t.surplus}</th><th>{t.balance}</th></tr></thead>
          <tbody>{payments.map((payment) => <tr key={payment.id}>
            <td><strong dir="ltr">{payment.reference}</strong><small dir="ltr">{payment.receivedAt}</small></td>
            <td dir="ltr">{money(payment.amount)}</td>
            <td dir="ltr">{money(payment.surplus)}</td>
            <td dir="ltr">{money(payment.amount - payment.surplus)}</td>
          </tr>)}</tbody>
        </table></div>}
    </section>
  </div>
}

function TermRemarksTab({ t, student, canEdit, onToast }: {
  t: AcademicTranslation; student: Student; canEdit: boolean; onToast: (message: string) => void
}) {
  const remarks = useTermRemarks()
  const current = remarks[student.id] ?? {}
  const [drafts, setDrafts] = useState<Record<number, string>>({ 1: current[1] ?? '', 2: current[2] ?? '', 3: current[3] ?? '' })

  function save(term: Term) {
    setTermRemark(student.id, term, drafts[term] ?? '')
    onToast(t.remarkSaved)
  }

  const termName = (term: Term) => term === 1 ? t.firstTerm : term === 2 ? t.secondTerm : t.thirdTerm

  return <section className="profile-card full">
    <header><div><h3>{t.termRemarks}</h3><p>{t.termRemarksHint}</p></div></header>
    <div className="remark-grid">{TERMS.map((term) => <article className="remark-card" key={term}>
      <header><strong>{termName(term)}</strong>{current[term] && <StatusBadge tone="success"><Check size={12} />{t.remarkStored}</StatusBadge>}</header>
      <textarea value={drafts[term] ?? ''} placeholder={t.noRemark} disabled={!canEdit} onChange={(event) => setDrafts({ ...drafts, [term]: event.target.value })} />
      {canEdit && <Button variant="secondary" icon={<Check size={15} />} onClick={() => save(term)}>{t.saveRemark}</Button>}
    </article>)}</div>
  </section>
}

function PortalAccountsView({ t, locale, students, onToast }: {
  t: AcademicTranslation; locale: Locale; students: Student[]; onToast: (message: string) => void
}) {
  const accounts = usePortalAccountStore()
  const [formTarget, setFormTarget] = useState<{ account: PortalAccount | null } | null>(null)
  const [childrenTarget, setChildrenTarget] = useState<PortalAccount | null>(null)
  const activeChildrenTarget = childrenTarget ? accounts.find((account) => account.id === childrenTarget.id) ?? null : null

  const roleLabel = (role: PortalRole) => role === 'guardian' ? t.roleGuardian : role === 'student' ? t.roleStudent : role === 'staff' ? t.roleStaff : t.roleUnlinked
  const roleTone = (role: PortalRole) => role === 'guardian' ? 'success' : role === 'student' ? 'warning' : 'danger'

  return <section className="academic-panel">
    <header className="panel-title"><div><h2>{t.portalAccounts}</h2><p>{t.portalAccountsHint}</p></div><Button icon={<Plus size={16} />} onClick={() => setFormTarget({ account: null })}>{t.newPortalAccount}</Button></header>
    <div className="academic-table-scroll"><table className="academic-table portal-account-table">
      <thead><tr><th>{t.accountName}</th><th>{t.accountRole}</th><th>{t.accountEmail}</th><th>{t.linkedChildren}</th><th>{t.actions}</th></tr></thead>
      <tbody>{accounts.map((account) => {
        const children = account.role === 'guardian' ? account.children ?? [] : account.role === 'student' && account.studentId ? [{ studentId: account.studentId, financiallyResponsible: false }] : []
        return <tr key={account.id}>
          <td><div className="student-cell"><span>{localized(account.name, locale).slice(0, 2)}</span><div><strong>{localized(account.name, locale)}</strong><small dir="ltr">{account.id}</small></div></div></td>
          <td><StatusBadge tone={roleTone(account.role)}>{roleLabel(account.role)}</StatusBadge></td>
          <td dir="ltr">{account.email}</td>
          <td>{children.length ? <div className="portal-child-chips">{children.map((child) => { const student = students.find((item) => item.id === child.studentId); return <span key={child.studentId}>{student ? (locale === 'ar' ? student.arabicName : student.latinName) : child.studentId}{child.financiallyResponsible && <b title={t.financiallyResponsible}>$</b>}</span> })}</div> : <span className="muted-chip">{t.noChildren}</span>}</td>
          <td><div className="finance-row-actions">
            <Button variant="ghost" icon={<Edit3 size={14} />} onClick={() => setFormTarget({ account })}>{t.edit}</Button>
            {account.role === 'guardian' && <Button variant="ghost" icon={<Users size={14} />} onClick={() => setChildrenTarget(account)}>{t.manageChildren}</Button>}
          </div></td>
        </tr>
      })}</tbody>
    </table></div>
    {formTarget && <PortalAccountForm
      key={formTarget.account?.id ?? 'new'}
      t={t}
      locale={locale}
      students={students}
      account={formTarget.account ?? undefined}
      onClose={() => setFormTarget(null)}
      onSave={(input) => {
        const result = formTarget.account ? updatePortalAccount(formTarget.account.id, input) : createPortalAccount(input)
        if (!result.ok) return result.error
        setFormTarget(null)
        onToast(t.portalAccountSaved)
        return null
      }}
    />}
    {activeChildrenTarget && <PortalChildrenModal
      key={activeChildrenTarget.id}
      t={t}
      locale={locale}
      students={students}
      account={activeChildrenTarget}
      onClose={() => setChildrenTarget(null)}
      onToast={onToast}
    />}
  </section>
}

function PortalAccountForm({ t, locale, students, account, onClose, onSave }: {
  t: AcademicTranslation; locale: Locale; students: Student[]; account?: PortalAccount; onClose: () => void
  onSave: (input: PortalAccountInput) => PortalAccountError | null
}) {
  const [role, setRole] = useState<PortalRole>(account?.role ?? 'guardian')
  const [name, setName] = useState<Record<Locale, string>>(account ? { ...account.name } : { ar: '', fr: '', en: '' })
  const [email, setEmail] = useState(account?.email ?? '')
  const [studentId, setStudentId] = useState(account?.studentId ?? students[0]?.id ?? '')
  const [error, setError] = useState('')

  function message(errorCode: PortalAccountError) {
    if (errorCode === 'name-required') return t.portalAccountErrorName
    if (errorCode === 'email-required' || errorCode === 'email-invalid') return t.portalAccountErrorEmail
    if (errorCode === 'email-duplicate') return t.portalAccountErrorDuplicate
    return t.portalAccountErrorStudent
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!name.ar.trim() && !name.fr.trim() && !name.en.trim()) { setError(t.portalAccountErrorName); return }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setError(t.portalAccountErrorEmail); return }
    if (role === 'student' && !studentId) { setError(t.portalAccountErrorStudent); return }
    const storeError = onSave({ role, name, email, studentId: role === 'student' ? studentId : undefined })
    if (storeError) setError(message(storeError))
  }

  return <div className="academic-modal-backdrop"><form className="academic-modal transfer-modal" onSubmit={submit}>
    <header><div><h2>{account ? t.editPortalAccount : t.newPortalAccount}</h2><p>{t.portalAccountsHint}</p></div><button type="button" onClick={onClose} aria-label={t.cancel}><X size={19} /></button></header>
    <div className="transfer-body">
      <div className="form-grid two">
        <Field label={t.accountRole}><select value={role} onChange={(event) => { setRole(event.target.value as PortalRole); setError('') }}><option value="guardian">{t.roleGuardian}</option><option value="student">{t.roleStudent}</option><option value="staff">{t.roleStaff}</option><option value="unlinked">{t.roleUnlinked}</option></select></Field>
        <Field label={t.accountEmail} error={error}><input dir="ltr" type="email" value={email} onChange={(event) => { setEmail(event.target.value); setError('') }} /></Field>
      </div>
      <div className="form-grid three">
        <Field label={`${t.accountName} (AR)`}><input dir="rtl" value={name.ar} onChange={(event) => { setName({ ...name, ar: event.target.value }); setError('') }} /></Field>
        <Field label={`${t.accountName} (FR)`}><input dir="ltr" value={name.fr} onChange={(event) => { setName({ ...name, fr: event.target.value }); setError('') }} /></Field>
        <Field label={`${t.accountName} (EN)`}><input dir="ltr" value={name.en} onChange={(event) => { setName({ ...name, en: event.target.value }); setError('') }} /></Field>
      </div>
      {role === 'student' && <Field label={t.chooseChild}><select value={studentId} onChange={(event) => { setStudentId(event.target.value); setError('') }}>{students.map((student) => <option key={student.id} value={student.id}>{locale === 'ar' ? student.arabicName : student.latinName} · {student.registration}</option>)}</select></Field>}
    </div>
    <footer><Button type="button" variant="secondary" onClick={onClose}>{t.cancel}</Button><Button type="submit">{t.save}</Button></footer>
  </form></div>
}

function PortalChildrenModal({ t, locale, students, account, onClose, onToast }: {
  t: AcademicTranslation; locale: Locale; students: Student[]; account: PortalAccount
  onClose: () => void; onToast: (message: string) => void
}) {
  const [studentId, setStudentId] = useState('')
  const [financial, setFinancial] = useState(false)
  const children = account.children ?? []
  const available = students.filter((student) => !children.some((child) => child.studentId === student.id))
  const studentName = (id: string) => {
    const student = students.find((item) => item.id === id)
    return student ? (locale === 'ar' ? student.arabicName : student.latinName) : id
  }

  return <div className="academic-modal-backdrop"><div className="academic-modal transfer-modal">
    <header><div><h2>{t.manageChildren}</h2><p>{localized(account.name, locale)} · {account.email}</p></div><button type="button" onClick={onClose} aria-label={t.cancel}><X size={19} /></button></header>
    <div className="transfer-body">
      {children.length === 0 ? <p className="finance-empty">{t.noChildren}</p> : <div className="portal-link-list">{children.map((child) => <div key={child.studentId}>
        <strong>{studentName(child.studentId)}</strong>
        <label><input type="checkbox" checked={child.financiallyResponsible} onChange={(event) => {
          linkPortalChild(account.id, child.studentId, event.target.checked)
          onToast(t.childUpdated)
        }} />{t.financiallyResponsible}</label>
        <button type="button" onClick={() => { unlinkPortalChild(account.id, child.studentId); onToast(t.childUnlinked) }}><Unlink size={15} />{t.unlinkChild}</button>
      </div>)}</div>}
      {available.length > 0 && <div className="portal-link-add">
        <Field label={t.chooseChild}><select value={studentId} onChange={(event) => setStudentId(event.target.value)}><option value="">{t.selectStudent}</option>{available.map((student) => <option key={student.id} value={student.id}>{studentName(student.id)} · {student.registration}</option>)}</select></Field>
        <label><input type="checkbox" checked={financial} onChange={(event) => setFinancial(event.target.checked)} />{t.financiallyResponsible}</label>
        <Button type="button" icon={<Plus size={15} />} disabled={!studentId} onClick={() => {
          if (!studentId) return
          linkPortalChild(account.id, studentId, financial)
          setStudentId('')
          setFinancial(false)
          onToast(t.childLinked)
        }}>{t.linkChild}</Button>
      </div>}
    </div>
    <footer><Button type="button" onClick={onClose}>{t.cancel}</Button></footer>
  </div></div>
}


function TransferModal({ t, onClose, onSuccess }: { t: AcademicTranslation; onClose: () => void; onSuccess: () => void }) {
  const [group, setGroup] = useState('')
  const full = group === '3AS-SCI-A'
  return <div className="academic-modal-backdrop"><div className="academic-modal transfer-modal"><header><div><h2>{t.transferTitle}</h2><p>{t.transferHint}</p></div><button onClick={onClose}><X size={19} /></button></header><div className="transfer-body"><Field label={t.chooseGroup}><select value={group} onChange={(e) => setGroup(e.target.value)}><option value="">—</option><option value="4AP-B">4AP-B · 23/30 · 7 {t.available}</option><option value="4AP-C">4AP-C · 27/30 · 3 {t.available}</option><option value="3AS-SCI-A">3AS-SCI-A · 30/30 · {t.full}</option></select></Field>{full && <div className="capacity-error" role="alert"><AlertCircle size={20} /><div><strong>{t.full}</strong><p>{t.capacityError}</p></div></div>}</div><footer><Button variant="secondary" onClick={onClose}>{t.cancel}</Button><Button disabled={!group || full} onClick={onSuccess}>{t.confirmTransfer}</Button></footer></div></div>
}

function EnrollmentCenter({ students, t, onOpen }: { students: Student[]; t: AcademicTranslation; onOpen: (student: Student) => void }) {
  const [enrolling, setEnrolling] = useState(false)
  const [notice, setNotice] = useState('')
  return <div className="enrollment-center">{notice && <div className="academic-toast"><Check size={17} />{notice}</div>}<section className="enrollment-intro"><span><ArrowLeftRight size={24} /></span><div><h2>{t.enrollmentActions}</h2><p>{t.transferHint}</p></div><Button icon={<UserPlus size={16} />} onClick={() => setEnrolling(true)}>{t.enroll}</Button></section><section className="academic-panel"><header className="panel-title"><div><h2>{t.currentEnrollment}</h2><p>2024 / 2025</p></div></header><div className="enrollment-list">{students.slice(0, 4).map((student) => <button key={student.id} onClick={() => onOpen(student)}><span>{student.arabicName.slice(0, 2)}</span><div><strong>{student.arabicName}</strong><small>{student.registration}</small></div><b>{student.group}</b><StudentStatus status={student.status} t={t} /><ChevronLeft size={16} /></button>)}</div></section>{enrolling && <EnrollmentForm students={students} t={t} onClose={() => setEnrolling(false)} onSuccess={() => { setEnrolling(false); setNotice(t.enrollmentSuccess) }} />}</div>
}
function EnrollmentForm({ students, t, onClose, onSuccess }: { students: Student[]; t: AcademicTranslation; onClose: () => void; onSuccess: () => void }) {
  const [student, setStudent] = useState('')
  const [group, setGroup] = useState('')
  const full = group === '3AS-SCI-A'
  return <div className="academic-modal-backdrop"><div className="academic-modal transfer-modal"><header><div><h2>{t.enroll}</h2></div><button onClick={onClose}><X size={19} /></button></header><div className="transfer-body"><div className="form-grid two"><Field label={t.selectStudent}><select value={student} onChange={(e) => setStudent(e.target.value)}><option value="">—</option>{students.map((item) => <option key={item.id} value={item.id}>{item.arabicName} · {item.registration}</option>)}</select></Field><Field label={t.chooseGroup}><select value={group} onChange={(e) => setGroup(e.target.value)}><option value="">—</option><option value="4AP-B">4AP-B · 23/30</option><option value="4AP-C">4AP-C · 27/30</option><option value="3AS-SCI-A">3AS-SCI-A · 30/30 · {t.full}</option></select></Field></div>{full && <div className="capacity-error" role="alert"><AlertCircle size={20} /><div><strong>{t.full}</strong><p>{t.capacityError}</p></div></div>}</div><footer><Button variant="secondary" onClick={onClose}>{t.cancel}</Button><Button disabled={!student || !group || full} onClick={onSuccess}>{t.enroll}</Button></footer></div></div>
}
