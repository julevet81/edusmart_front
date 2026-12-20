import { FormEvent, useMemo, useState, type ReactNode } from 'react'
import {
  AlertCircle, Archive, ArrowLeftRight, BookOpen, Building2, CalendarDays, Check, ChevronLeft,
  Edit3, Eye, GraduationCap, Lock, Plus, RotateCcw, Search, Users, X,
} from 'lucide-react'
import { Button, ConfirmDialog, EmptyState, StatusBadge } from './components'
import type { Locale } from './i18n'
import type { DashboardRole } from './dashboardI18n'
import { ACADEMIC_YEAR, LEVELS, availableSeats, classStudents, occupiedSeats, type ClassRecord, type ClassStatus } from './classesData'
import { makeClassInput, type ClassesStore, type ClassInput } from './classesStore'
import { classesTranslations, type ClassesTranslation } from './classesI18n'
import { initialCoefficients, teacherScope, TRACKS, type Track } from './examData'
import { initialSlots, periodLabel } from './scheduleData'
import { DEMO_TEACHER_ID, rooms, subjectName, teacherName, teachers, type Student } from './schoolData'

type DetailTab = 'overview' | 'students' | 'schedule' | 'subjects'
type StatusRequest = { id: string; status: ClassStatus }

export default function ClassesModule({ locale, role, store }: { locale: Locale; role: DashboardRole; store: ClassesStore }) {
  const t = classesTranslations[locale]
  const teacherId = role === 'teacher' ? DEMO_TEACHER_ID : undefined
  const canManage = role === 'manager' || role === 'secretary'
  const classes = useMemo(() => {
    const scope = teacherId ? teacherScope[teacherId] : undefined
    return scope ? store.classes.filter((item) => scope.groups.includes(item.id)) : store.classes
  }, [store.classes, teacherId])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [editing, setEditing] = useState<ClassRecord | 'new' | null>(null)
  const [statusRequest, setStatusRequest] = useState<StatusRequest | null>(null)
  const [toast, setToast] = useState('')
  const [error, setError] = useState('')
  const selected = classes.find((item) => item.id === selectedId) ?? null

  function notify(message: string) {
    setToast(message)
    setError('')
  }

  function saveClass(input: ClassInput) {
    if (!editing) return
    const result = editing === 'new' ? store.createClass(input) : store.updateClass(editing.id, input)
    if (!result.ok) {
      setError(result.reason === 'duplicate' ? t.duplicateCode : result.reason === 'capacity' ? t.capacityBelowOccupancy : t.required)
      return
    }
    setEditing(null)
    notify(editing === 'new' ? t.created : t.updated)
  }

  function transferStudent(studentId: string, targetId: string): boolean {
    const result = store.moveStudent(studentId, targetId)
    if (!result.ok) {
      setError(result.reason === 'same' ? t.sameClass
        : result.reason === 'closed' ? t.closedStudent
          : result.reason === 'missing' ? t.missingClass : t.classFull)
      return false
    }
    notify(t.transferred)
    return true
  }

  function confirmStatus() {
    if (!statusRequest) return
    store.setClassStatus(statusRequest.id, statusRequest.status)
    notify(statusRequest.status === 'active' ? t.restoredDone : t.archivedDone)
    setStatusRequest(null)
  }

  return <div className="academic-page classes-page">
    <header className="academic-heading">
      <div><span className="page-kicker">EduSmart · {t.directory}</span><h1>{t.title}</h1><p>{t.subtitle}</p></div>
      <span className="scope-note">{canManage ? <Users size={14} /> : <Lock size={14} />}<span>{teacherId ? t.scopeTeacher : t.scopeAll}</span></span>
    </header>

    {toast && <div className="academic-toast" role="status"><Check size={17} /><span>{toast}</span><button type="button" onClick={() => setToast('')} aria-label={t.close}><X size={15} /></button></div>}
    {error && <div className="form-error" role="alert"><AlertCircle size={16} />{error}</div>}

    {selected ? <ClassDetail
      key={selected.id}
      classRecord={selected}
      classes={classes}
      students={store.students}
      locale={locale}
      t={t}
      canManage={canManage}
      onBack={() => setSelectedId(null)}
      onEdit={() => setEditing(selected)}
      onStatus={() => setStatusRequest({ id: selected.id, status: selected.status === 'active' ? 'archived' : 'active' })}
      onTransfer={transferStudent}
    /> : <ClassDirectory
      classes={classes}
      students={store.students}
      locale={locale}
      t={t}
      canManage={canManage}
      onOpen={(item) => setSelectedId(item.id)}
      onAdd={() => setEditing('new')}
      onEdit={(item) => setEditing(item)}
      onStatus={(item) => setStatusRequest({ id: item.id, status: item.status === 'active' ? 'archived' : 'active' })}
    />}

    {editing && <ClassFormModal
      classRecord={editing === 'new' ? undefined : editing}
      occupied={editing === 'new' ? 0 : occupiedSeats(editing.id, store.students)}
      locale={locale}
      t={t}
      onClose={() => setEditing(null)}
      onSave={saveClass}
    />}

    <ConfirmDialog
      open={Boolean(statusRequest)}
      title={statusRequest?.status === 'active' ? t.restoreQuestion : t.archiveQuestion}
      confirmLabel={statusRequest?.status === 'active' ? t.restore : t.archive}
      cancelLabel={t.cancel}
      onConfirm={confirmStatus}
      onCancel={() => setStatusRequest(null)}
    />
  </div>
}

function ClassDirectory({ classes, students, locale, t, canManage, onOpen, onAdd, onEdit, onStatus }: {
  classes: ClassRecord[]
  students: Student[]
  locale: Locale
  t: ClassesTranslation
  canManage: boolean
  onOpen: (item: ClassRecord) => void
  onAdd: () => void
  onEdit: (item: ClassRecord) => void
  onStatus: (item: ClassRecord) => void
}) {
  const [query, setQuery] = useState('')
  const [level, setLevel] = useState('')
  const [track, setTrack] = useState('')
  const [status, setStatus] = useState('')
  const filtered = useMemo(() => classes.filter((item) => {
    const teacher = teacherName(item.homeroomTeacherId, locale)
    const searchText = `${item.code} ${t.levelLabels[item.level] ?? item.level} ${teacher}`.toLowerCase()
    return searchText.includes(query.toLowerCase())
      && (!level || item.level === level)
      && (!track || item.track === track)
      && (!status || item.status === status)
  }), [classes, locale, query, level, track, status, t.levelLabels])

  const totalCapacity = classes.reduce((sum, item) => sum + item.capacity, 0)
  const totalOccupied = classes.reduce((sum, item) => sum + occupiedSeats(item.id, students), 0)

  return <section className="academic-panel classes-directory">
    <header className="panel-title"><div><h2>{t.classDirectory}</h2><p>{classes.length} {t.classesCount}</p></div>{canManage && <Button icon={<Plus size={16} />} onClick={onAdd}>{t.newClass}</Button>}</header>
    <div className="finance-metrics four">
      <div><span>{t.classCount}</span><strong>{classes.length}</strong></div>
      <div><span>{t.totalCapacity}</span><strong>{totalCapacity}</strong></div>
      <div><span>{t.filledSeats}</span><strong>{totalOccupied}</strong></div>
      <div><span>{t.availableSeats}</span><strong>{Math.max(0, totalCapacity - totalOccupied)}</strong></div>
    </div>
    <div className="student-filters">
      <label className="academic-search"><Search size={16} aria-hidden="true" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t.search} aria-label={t.search} /></label>
      <select value={level} onChange={(event) => setLevel(event.target.value)} aria-label={t.level}><option value="">{t.allLevels}</option>{LEVELS.map((item) => <option key={item} value={item}>{t.levelLabels[item]}</option>)}</select>
      <select value={track} onChange={(event) => setTrack(event.target.value)} aria-label={t.track}><option value="">{t.allTracks}</option>{TRACKS.map((item) => <option key={item} value={item}>{t.trackLabels[item]}</option>)}</select>
      <select value={status} onChange={(event) => setStatus(event.target.value)} aria-label={t.status}><option value="">{t.allStatuses}</option><option value="active">{t.active}</option><option value="archived">{t.archived}</option></select>
    </div>
    {classes.length === 0 ? <EmptyState title={t.noClasses} description={t.noClassesHint} />
      : filtered.length === 0 ? <EmptyState title={t.noResults} description={t.search} />
        : <div className="academic-table-scroll"><table className="academic-table classes-table" aria-label={t.classDirectory}>
          <thead><tr><th scope="col">{t.classCode}</th><th scope="col">{t.level}</th><th scope="col">{t.track}</th><th scope="col">{t.homeroom}</th><th scope="col">{t.room}</th><th scope="col">{t.occupancy}</th><th scope="col">{t.status}</th><th scope="col">{t.actions}</th></tr></thead>
          <tbody>{filtered.map((item) => {
            const occupied = occupiedSeats(item.id, students)
            const percent = item.capacity ? Math.round(occupied / item.capacity * 100) : 0
            const full = occupied >= item.capacity
            return <tr key={item.id}>
              <td><button type="button" className="student-cell" onClick={() => onOpen(item)}><span>{item.code.slice(0, 2).toUpperCase()}</span><div><strong dir="ltr">{item.code}</strong><small>{t.levelLabels[item.level] ?? item.level}</small></div></button></td>
              <td>{item.level}</td>
              <td><b className="group-pill">{t.trackLabels[item.track] ?? item.track}</b></td>
              <td>{teacherName(item.homeroomTeacherId, locale)}</td>
              <td dir="ltr">{item.roomId}</td>
              <td><div className="rate-cell"><div className="rate-track"><i style={{ width: `${Math.min(100, percent)}%` }} /></div><b>{occupied}/{item.capacity}</b></div></td>
              <td><StatusBadge tone={item.status === 'active' ? 'success' : 'danger'}>{item.status === 'active' ? t.active : t.archived}</StatusBadge></td>
              <td><div className="row-actions">
                <button type="button" title={t.open} aria-label={t.open} onClick={() => onOpen(item)}><Eye size={16} /></button>
                {canManage && <>
                  <button type="button" title={t.edit} aria-label={t.edit} onClick={() => onEdit(item)}><Edit3 size={15} /></button>
                  <button type="button" title={item.status === 'active' ? t.archive : t.restore} aria-label={item.status === 'active' ? t.archive : t.restore} onClick={() => onStatus(item)}>{item.status === 'active' ? <Archive size={15} /> : <RotateCcw size={15} />}</button>
                </>}
                {full && <StatusBadge tone="danger">{t.full}</StatusBadge>}
              </div></td>
            </tr>
          })}</tbody>
        </table></div>}
  </section>
}

function ClassDetail({ classRecord, classes, students, locale, t, canManage, onBack, onEdit, onStatus, onTransfer }: {
  classRecord: ClassRecord
  classes: ClassRecord[]
  students: Student[]
  locale: Locale
  t: ClassesTranslation
  canManage: boolean
  onBack: () => void
  onEdit: () => void
  onStatus: () => void
  onTransfer: (studentId: string, targetId: string) => boolean
}) {
  const [tab, setTab] = useState<DetailTab>('overview')
  const [transferStudent, setTransferStudent] = useState<Student | null>(null)
  const members = classStudents(classRecord.id, students)
  const occupied = members.length
  const slots = initialSlots.filter((item) => item.groupId === classRecord.id)
  const subjectIds = Array.from(new Set(initialCoefficients
    .filter((item) => item.level === classRecord.level && item.track === classRecord.track)
    .map((item) => item.subjectId)))
  const tabs: { id: DetailTab; label: string }[] = [
    { id: 'overview', label: t.overview },
    { id: 'students', label: t.students },
    { id: 'schedule', label: t.schedule },
    { id: 'subjects', label: t.subjects },
  ]

  return <div className="student-profile classes-profile">
    <button type="button" className="profile-back" onClick={onBack}><ChevronLeft size={16} />{t.back}</button>
    <section className="profile-hero">
      <span className="profile-avatar" dir="ltr">{classRecord.code.slice(0, 2).toUpperCase()}</span>
      <div>
        <div className="profile-name-row"><h2 dir="ltr">{classRecord.code}</h2><StatusBadge tone={classRecord.status === 'active' ? 'success' : 'danger'}>{classRecord.status === 'active' ? t.active : t.archived}</StatusBadge></div>
        <p>{t.levelLabels[classRecord.level] ?? classRecord.level} · {t.trackLabels[classRecord.track] ?? classRecord.track}</p>
        <div className="profile-tags">
          <span><Users size={14} />{occupied}/{classRecord.capacity} {t.seats}</span>
          <span><Building2 size={14} /><b dir="ltr">{classRecord.roomId}</b></span>
          <span><GraduationCap size={14} />{teacherName(classRecord.homeroomTeacherId, locale)}</span>
          <span><CalendarDays size={14} /><b dir="ltr">{classRecord.academicYear}</b></span>
        </div>
      </div>
      {canManage && <div className="profile-actions"><Button variant="secondary" icon={<Edit3 size={15} />} onClick={onEdit}>{t.edit}</Button><Button variant={classRecord.status === 'active' ? 'danger' : 'secondary'} icon={classRecord.status === 'active' ? <Archive size={15} /> : <RotateCcw size={15} />} onClick={onStatus}>{classRecord.status === 'active' ? t.archive : t.restore}</Button></div>}
    </section>
    <nav className="profile-tabs" aria-label={t.classCode}>{tabs.map((item) => <button type="button" key={item.id} className={tab === item.id ? 'active' : ''} onClick={() => setTab(item.id)}>{item.label}</button>)}</nav>

    {tab === 'overview' && <div className="profile-content-grid">
      <section className="profile-card"><h3>{t.overview}</h3><dl>
        <InfoRow label={t.classCode} value={classRecord.code} ltr />
        <InfoRow label={t.level} value={t.levelLabels[classRecord.level] ?? classRecord.level} />
        <InfoRow label={t.track} value={t.trackLabels[classRecord.track] ?? classRecord.track} />
        <InfoRow label={t.room} value={classRecord.roomId} ltr />
        <InfoRow label={t.homeroom} value={teacherName(classRecord.homeroomTeacherId, locale)} />
        <InfoRow label={t.academicYear} value={classRecord.academicYear} ltr />
        <InfoRow label={t.capacity} value={String(classRecord.capacity)} />
        <InfoRow label={t.available} value={String(availableSeats(classRecord, students))} />
      </dl></section>
      <section className="profile-card stat-placeholder"><span><Users size={22} /></span><strong>{occupied}/{classRecord.capacity}</strong><p>{t.occupancy}</p><div className="rate-cell"><div className="rate-track"><i style={{ width: `${classRecord.capacity ? Math.min(100, Math.round(occupied / classRecord.capacity * 100)) : 0}%` }} /></div><b>{classRecord.capacity ? Math.round(occupied / classRecord.capacity * 100) : 0}%</b></div></section>
    </div>}

    {tab === 'students' && <section className="academic-panel">
      <header className="panel-title"><div><h2>{t.students}</h2><p>{occupied}/{classRecord.capacity} {t.seats}</p></div>{canManage && <Button icon={<ArrowLeftRight size={15} />} onClick={() => members[0] && setTransferStudent(members[0])} disabled={!members.length}>{t.transfer}</Button>}</header>
      {members.length === 0 ? <EmptyState title={t.noStudents} description={t.subtitle} /> : <div className="academic-table-scroll"><table className="academic-table" aria-label={t.students}>
        <thead><tr><th scope="col">{t.student}</th><th scope="col">{t.registration}</th><th scope="col">{t.status}</th><th scope="col">{t.actions}</th></tr></thead>
        <tbody>{members.map((student) => <tr key={student.id}>
          <td><div className="student-cell"><span>{student.arabicName.slice(0, 2)}</span><div><strong>{locale === 'ar' ? student.arabicName : student.latinName}</strong><small>{locale === 'ar' ? student.latinName : student.arabicName}</small></div></div></td>
          <td dir="ltr">{student.registration}</td>
          <td><StatusBadge tone={student.status === 'active' ? 'success' : student.status === 'pending' ? 'warning' : 'danger'}>{t[student.status]}</StatusBadge></td>
          <td>{canManage && <div className="row-actions"><button type="button" title={t.transfer} aria-label={t.transfer} onClick={() => setTransferStudent(student)}><ArrowLeftRight size={15} /></button></div>}</td>
        </tr>)}</tbody>
      </table></div>}
    </section>}

    {tab === 'schedule' && <section className="academic-panel">
      <header className="panel-title"><div><h2>{t.schedule}</h2><p>{slots.length} {t.weeklySlots}</p></div></header>
      {slots.length === 0 ? <EmptyState title={t.noSlots} description={t.subtitle} /> : <div className="academic-table-scroll"><table className="academic-table" aria-label={t.schedule}>
        <thead><tr><th scope="col">{t.day}</th><th scope="col">{t.period}</th><th scope="col">{t.subject}</th><th scope="col">{t.teacher}</th><th scope="col">{t.room}</th></tr></thead>
        <tbody>{slots.map((slot) => <tr key={slot.id}>
          <td>{t.days[slot.day]}</td>
          <td dir="ltr">{periodLabel(slot.start, slot.end)}</td>
          <td>{subjectName(slot.subjectId, locale)}</td>
          <td>{teacherName(slot.teacherId, locale)}</td>
          <td dir="ltr">{slot.roomId}</td>
        </tr>)}</tbody>
      </table></div>}
    </section>}

    {tab === 'subjects' && <section className="academic-panel">
      <header className="panel-title"><div><h2>{t.subjects}</h2><p>{subjectIds.length} {t.subjectCount}</p></div></header>
      {subjectIds.length === 0 ? <EmptyState title={t.noSubjects} description={t.subtitle} /> : <div className="subject-chips">{subjectIds.map((id) => <span key={id}><BookOpen size={12} />{subjectName(id, locale)}</span>)}</div>}
    </section>}

    {transferStudent && <TransferModal
      student={transferStudent}
      classes={classes}
      t={t}
      locale={locale}
      onClose={() => setTransferStudent(null)}
      onTransfer={onTransfer}
    />}
  </div>
}

function InfoRow({ label, value, ltr }: { label: string; value: string; ltr?: boolean }) {
  return <div><dt>{label}</dt><dd dir={ltr ? 'ltr' : undefined}>{value}</dd></div>
}

function ClassFormModal({ classRecord, occupied, locale, t, onClose, onSave }: {
  classRecord?: ClassRecord
  occupied: number
  locale: Locale
  t: ClassesTranslation
  onClose: () => void
  onSave: (input: ClassInput) => void
}) {
  const [form, setForm] = useState({
    code: classRecord?.code ?? '',
    level: classRecord?.level ?? LEVELS[0],
    track: classRecord?.track ?? 'G' as Track,
    capacity: classRecord?.capacity ?? 30,
    roomId: classRecord?.roomId ?? rooms[0].id,
    homeroomTeacherId: classRecord?.homeroomTeacherId ?? teachers[0].id,
    academicYear: classRecord?.academicYear ?? ACADEMIC_YEAR,
    status: classRecord?.status ?? 'active' as ClassStatus,
  })
  const [error, setError] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!/^[A-Za-z0-9-]{2,24}$/.test(form.code.trim())) { setError(t.invalidCode); return }
    if (!Number.isInteger(form.capacity) || form.capacity <= 0) { setError(t.invalidCapacity); return }
    if (form.capacity < occupied) { setError(t.capacityBelowOccupancy); return }
    onSave(makeClassInput(form))
  }

  return <form className="academic-modal-backdrop" role="dialog" aria-modal="true" aria-label={classRecord ? t.editClass : t.newClass} onSubmit={submit} onKeyDown={(event) => { if (event.key === 'Escape') onClose() }}>
    <div className="academic-modal">
      <header><div><h2>{classRecord ? t.editClass : t.newClass}</h2><p>{t.codeHint}</p></div><button type="button" onClick={onClose} aria-label={t.close}><X size={19} /></button></header>
      <div className="student-form-body">
        {error && <div className="form-error" role="alert"><AlertCircle size={16} />{error}</div>}
        <div className="form-grid three">
          <label className="academic-field"><span>{t.classCode}</span><input dir="ltr" value={form.code} onChange={(event) => { setForm({ ...form, code: event.target.value }); setError('') }} required /></label>
          <label className="academic-field"><span>{t.level}</span><select value={form.level} onChange={(event) => setForm({ ...form, level: event.target.value })}>{LEVELS.map((item) => <option key={item} value={item}>{t.levelLabels[item]}</option>)}</select></label>
          <label className="academic-field"><span>{t.track}</span><select value={form.track} onChange={(event) => setForm({ ...form, track: event.target.value as Track })}>{TRACKS.map((item) => <option key={item} value={item}>{t.trackLabels[item]}</option>)}</select></label>
        </div>
        <div className="form-grid three">
          <label className="academic-field"><span>{t.capacity}</span><input type="number" min={Math.max(1, occupied)} value={form.capacity} onChange={(event) => { setForm({ ...form, capacity: Number(event.target.value) }); setError('') }} /></label>
          <label className="academic-field"><span>{t.room}</span><select value={form.roomId} onChange={(event) => setForm({ ...form, roomId: event.target.value })}>{rooms.map((room) => <option key={room.id} value={room.id}>{room.id}</option>)}</select></label>
          <label className="academic-field"><span>{t.homeroom}</span><select value={form.homeroomTeacherId} onChange={(event) => setForm({ ...form, homeroomTeacherId: event.target.value })}>{teachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacherName(teacher.id, locale)}</option>)}</select></label>
        </div>
        <div className="form-grid two">
          <label className="academic-field"><span>{t.academicYear}</span><input dir="ltr" value={form.academicYear} readOnly /></label>
          <label className="academic-field"><span>{t.status}</span><select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as ClassStatus })}><option value="active">{t.active}</option><option value="archived">{t.archived}</option></select></label>
        </div>
      </div>
      <footer><Button type="button" variant="secondary" onClick={onClose}>{t.cancel}</Button><Button type="submit">{t.save}</Button></footer>
    </div>
  </form>
}

function TransferModal({ student, classes, t, locale, onClose, onTransfer }: {
  student: Student
  classes: ClassRecord[]
  t: ClassesTranslation
  locale: Locale
  onClose: () => void
  onTransfer: (studentId: string, targetId: string) => boolean
}) {
  const [targetId, setTargetId] = useState('')
  const [error, setError] = useState('')
  const options = classes.filter((item) => item.id !== student.group && item.status === 'active')
  const target = options.find((item) => item.id === targetId)
  const full = Boolean(target && availableSeats(target) <= 0)
  const current = classes.find((item) => item.id === student.group)

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!targetId || full) { setError(t.classFull); return }
    if (!onTransfer(student.id, targetId)) { setError(t.classFull); return }
    onClose()
  }

  return <form className="academic-modal-backdrop" role="dialog" aria-modal="true" aria-label={t.transferTitle} onSubmit={submit} onKeyDown={(event) => { if (event.key === 'Escape') onClose() }}>
    <div className="academic-modal transfer-modal">
      <header><div><h2>{t.transferTitle}</h2><p>{locale === 'ar' ? student.arabicName : student.latinName}</p></div><button type="button" onClick={onClose} aria-label={t.close}><X size={19} /></button></header>
      <div className="transfer-body">
        <div className="form-grid two">
          <label className="academic-field"><span>{t.currentClass}</span><input dir="ltr" value={current?.code ?? student.group} readOnly /></label>
          <label className="academic-field"><span>{t.targetClass}</span><select value={targetId} onChange={(event) => { setTargetId(event.target.value); setError('') }} required><option value="">{t.chooseClass}</option>{options.map((item) => <option key={item.id} value={item.id}>{item.code} · {availableSeats(item)} {t.seats}</option>)}</select></label>
        </div>
        {error && <div className="capacity-error" role="alert"><AlertCircle size={20} /><div><strong>{t.classFull}</strong><p>{error}</p></div></div>}
      </div>
      <footer><Button type="button" variant="secondary" onClick={onClose}>{t.cancel}</Button><Button type="submit" disabled={!targetId || full}>{t.confirmTransfer}</Button></footer>
    </div>
  </form>
}
