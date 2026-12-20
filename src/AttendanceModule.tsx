import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { AlertCircle, Check, ClipboardCheck, Clock3, DoorOpen, Edit3, FileText, Users, X } from 'lucide-react'
import { Button, StatusBadge } from './components'
import type { Locale } from './i18n'
import { absenceKey, justifyAbsence, useAbsenceJustifications, type AbsenceJustification } from './absenceStore'
import { groups, initialStudents, subjectName, teacherName, type Student } from './schoolData'
import {
  DEMO_DATE, addDays, formatDate, weekdayOf,
  type AttendanceEntry, type AttendanceState, type Lesson,
} from './scheduleData'
import type { ScheduleStore } from './scheduleStore'
import { attendanceTranslations, type AttendanceTranslation } from './attendanceI18n'

type SummaryRow = { student: Student; present: number; absent: number; late: number; total: number; rate: number }
type AbsenceRow = {
  key: string
  lesson: Lesson
  student: Student
  state: 'absent' | 'late'
  reason: string
  justification?: AbsenceJustification
}

export default function AttendanceModule({ locale, teacherId, store, focusLessonId, onConsumeFocus }: {
  locale: Locale
  teacherId?: string
  store: ScheduleStore
  focusLessonId?: string | null
  onConsumeFocus?: () => void
}) {
  const t = attendanceTranslations[locale]
  const justifications = useAbsenceJustifications()
  const [tab, setTab] = useState<'mark' | 'summary' | 'absences'>('mark')
  const [selectedId, setSelectedId] = useState('')
  const [entries, setEntries] = useState<AttendanceEntry[]>([])
  const [toast, setToast] = useState('')
  const [dateFrom, setDateFrom] = useState('2026-06-01')
  const [dateTo, setDateTo] = useState('2026-06-05')
  const [groupFilter, setGroupFilter] = useState('')
  const [absenceGroup, setAbsenceGroup] = useState('')
  const [absenceFilter, setAbsenceFilter] = useState('')
  const [justifyTarget, setJustifyTarget] = useState<AbsenceRow | null>(null)

  const visibleLessons = useMemo(() => {
    const list = teacherId ? store.lessons.filter((lesson) => lesson.teacherId === teacherId) : store.lessons
    return list.filter((lesson) => lesson.status === 'scheduled')
      .sort((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`))
  }, [store.lessons, teacherId])

  useEffect(() => {
    if (focusLessonId && visibleLessons.some((lesson) => lesson.id === focusLessonId)) {
      setSelectedId(focusLessonId)
      setTab('mark')
      onConsumeFocus?.()
      return
    }
    if (!visibleLessons.some((lesson) => lesson.id === selectedId)) setSelectedId(visibleLessons[0]?.id ?? '')
  }, [focusLessonId, visibleLessons, selectedId])

  const lesson = visibleLessons.find((item) => item.id === selectedId)
  const roster = useMemo(() => initialStudents.filter((student) => student.group === lesson?.groupId && student.status !== 'closed'), [lesson?.groupId])

  const absenceRows = useMemo<AbsenceRow[]>(() => {
    const lessons = teacherId ? store.lessons.filter((item) => item.teacherId === teacherId) : store.lessons
    const rows: AbsenceRow[] = []
    for (const item of lessons) {
      const submitted = store.sheets[item.id]
      if (!submitted) continue
      for (const entry of submitted.entries) {
        if (entry.state !== 'absent' && entry.state !== 'late') continue
        const student = initialStudents.find((record) => record.id === entry.studentId)
        if (!student) continue
        const key = absenceKey(item.id, student.id)
        rows.push({
          key,
          lesson: item,
          student,
          state: entry.state,
          reason: entry.note,
          justification: justifications[key],
        })
      }
    }
    return rows.sort((a, b) => `${b.lesson.date}${b.lesson.start}`.localeCompare(`${a.lesson.date}${a.lesson.start}`))
  }, [store.lessons, store.sheets, teacherId, justifications])

  const filteredAbsences = useMemo(() => absenceRows.filter((row) => {
    if (absenceGroup && row.lesson.groupId !== absenceGroup) return false
    if (absenceFilter === 'justified') return Boolean(row.justification)
    if (absenceFilter === 'pending') return !row.justification
    return true
  }), [absenceRows, absenceGroup, absenceFilter])

  const absenceSummary = absenceRows.reduce((acc, row) => ({
    total: acc.total + 1,
    justified: acc.justified + (row.justification ? 1 : 0),
    pending: acc.pending + (row.justification ? 0 : 1),
  }), { total: 0, justified: 0, pending: 0 })

  useEffect(() => {
    if (!lesson) { setEntries([]); return }
    const saved = store.sheets[lesson.id]
    setEntries(roster.map((student) => {
      const entry = saved?.entries.find((item) => item.studentId === student.id)
      return { studentId: student.id, state: entry?.state ?? 'present', note: entry?.note ?? '' }
    }))
  }, [lesson?.id, roster, store.sheets])

  const sheet = lesson ? store.sheets[lesson.id] : undefined
  const counts = {
    present: entries.filter((entry) => entry.state === 'present').length,
    absent: entries.filter((entry) => entry.state === 'absent').length,
    late: entries.filter((entry) => entry.state === 'late').length,
  }
  const missingNotes = entries.filter((entry) => entry.state === 'absent' && !entry.note.trim()).length

  function updateEntry(studentId: string, patch: Partial<AttendanceEntry>) {
    setEntries((current) => current.map((entry) => entry.studentId === studentId ? { ...entry, ...patch } : entry))
  }

  function submit() {
    if (!lesson || missingNotes > 0) return
    store.submitAttendance(lesson.id, entries)
    setToast(t.successSaved)
  }

  const windowLessons = visibleLessons.filter((item) => item.date >= dateFrom && item.date <= dateTo && (!groupFilter || item.groupId === groupFilter))
  const summaryRows = useMemo<SummaryRow[]>(() => {
    const students = initialStudents.filter((student) => student.status !== 'closed' && (!groupFilter || student.group === groupFilter))
    return students.map((student) => {
      let present = 0
      let absent = 0
      let late = 0
      for (const item of windowLessons) {
        const entry = store.sheets[item.id]?.entries.find((record) => record.studentId === student.id)
        if (entry?.state === 'present') present += 1
        else if (entry?.state === 'absent') absent += 1
        else if (entry?.state === 'late') late += 1
      }
      const total = present + absent + late
      return { student, present, absent, late, total, rate: total ? Math.round((present / total) * 100) : 0 }
    }).sort((a, b) => a.student.arabicName.localeCompare(b.student.arabicName, 'ar'))
  }, [windowLessons, store.sheets, groupFilter])

  const summaryTotals = summaryRows.reduce((acc, row) => ({
    present: acc.present + row.present, absent: acc.absent + row.absent, late: acc.late + row.late, total: acc.total + row.total,
  }), { present: 0, absent: 0, late: 0, total: 0 })

  function setQuickPeriod(period: 'week' | 'month' | 'all') {
    if (period === 'week') {
      const start = addDays(DEMO_DATE, -weekdayOf(DEMO_DATE))
      setDateFrom(start); setDateTo(addDays(start, 6))
    } else if (period === 'month') {
      const base = new Date(`${DEMO_DATE}T12:00:00`)
      setDateFrom(`${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}-01`)
      setDateTo(new Date(base.getFullYear(), base.getMonth() + 1, 0).toISOString().slice(0, 10))
    } else {
      setDateFrom('2026-01-01'); setDateTo('2026-12-31')
    }
  }

  return <div className="academic-page attendance-page">
    <header className="academic-heading">
      <div><span className="page-kicker">EduSmart · {t.title}</span><h1>{t.title}</h1><p>{t.subtitle}</p></div>
      <div className="scope-note">{teacherId ? <Users size={16} /> : <ClipboardCheck size={16} />}<span>{teacherId ? t.scopeTeacher : `${groups.length} ${t.group}`}</span></div>
    </header>
    {toast && <div className="academic-toast"><Check size={17} /><span>{toast}</span><button onClick={() => setToast('')} aria-label={t.cancel}><X size={15} /></button></div>}

    <nav className="academic-tabs attendance-tabs">
      <button className={tab === 'mark' ? 'active' : ''} onClick={() => setTab('mark')}><ClipboardCheck />{t.markTab}</button>
      <button className={tab === 'summary' ? 'active' : ''} onClick={() => setTab('summary')}><Users />{t.summaryTab}</button>
      <button className={tab === 'absences' ? 'active' : ''} onClick={() => setTab('absences')}><FileText />{t.absencesTab}</button>
    </nav>

    {tab === 'mark' && <section className="academic-panel attendance-panel">
      <header className="panel-title"><div><h2>{t.students}</h2><p>{roster.length} {t.students} · {lesson ? lesson.groupId : '—'}</p></div>
        {sheet && <StatusBadge tone="success">{t.submitted}</StatusBadge>}
      </header>
      <div className="att-lesson-bar">
        <label className="academic-field"><span>{t.session}</span>
          <select value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>
            {visibleLessons.map((item) => <option key={item.id} value={item.id}>{formatDate(item.date, locale)} · {item.start} · {item.groupId} · {subjectName(item.subjectId, locale)}</option>)}
          </select>
        </label>
        {lesson && <div className="att-context">
          <span><Clock3 size={13} />{formatDate(lesson.date, locale)} · {lesson.start}–{lesson.end}</span>
          <span><Users size={13} />{lesson.groupId}</span>
          <span><DoorOpen size={13} />{lesson.roomId}</span>
          <span>{teacherName(lesson.teacherId, locale)}</span>
        </div>}
      </div>
      {!lesson ? <div className="schedule-empty"><ClipboardCheck size={30} /><strong>{t.noLesson}</strong></div> : <>
        <div className="att-progress">
          <span className="present"><b>{counts.present}</b>{t.present}</span>
          <span className="absent"><b>{counts.absent}</b>{t.absent}</span>
          <span className="late"><b>{counts.late}</b>{t.late}</span>
          <small>{t.tapHint}</small>
        </div>
        <p className="att-hint">{t.allPresentHint}</p>
        <div className="att-list">{roster.map((student) => {
          const entry = entries.find((item) => item.studentId === student.id)
          const state = entry?.state ?? 'present'
          return <div className="att-student" key={student.id}>
            <div className="att-identity"><span className="att-avatar">{student.arabicName.slice(0, 2)}</span><div><strong>{student.arabicName}</strong><small>{student.latinName} · <b dir="ltr">{student.registration}</b></small></div></div>
            <div className="att-actions">
              {(['present', 'absent', 'late'] as AttendanceState[]).map((value) => <button key={value} className={`att-btn ${value} ${state === value ? 'active' : ''}`} aria-pressed={state === value} onClick={() => updateEntry(student.id, { state: value })}>{t[value]}</button>)}
            </div>
            {(state === 'absent' || state === 'late') && <label className="att-note"><input value={entry?.note ?? ''} placeholder={t.notePlaceholder} onChange={(event) => updateEntry(student.id, { note: event.target.value })} /></label>}
            {state === 'absent' && !entry?.note.trim() && <small className="att-note-error"><AlertCircle size={12} />{t.noteRequired}</small>}
          </div>
        })}</div>
        <div className="att-submit-bar">
          <div><strong>{roster.length} {t.students}</strong><span>{sheet ? `${t.submittedAt}: ${new Date(sheet.submittedAt).toLocaleString(locale)}` : t.replacedHint}</span></div>
          <Button onClick={submit} disabled={missingNotes > 0} icon={<Check size={16} />}>{sheet ? t.update : t.submit}</Button>
        </div>
      </>}
    </section>}

    {tab === 'summary' && <section className="academic-panel summary-panel">
      <header className="panel-title"><div><h2>{t.summary}</h2><p>{windowLessons.length} {t.sessions}</p></div></header>
      <div className="summary-toolbar">
        <select aria-label={t.filterGroup} value={groupFilter} onChange={(event) => setGroupFilter(event.target.value)}><option value="">{t.allGroups}</option>{groups.map((group) => <option key={group.id}>{group.id}</option>)}</select>
        <div className="quick-periods"><button onClick={() => setQuickPeriod('week')}>{t.thisWeek}</button><button onClick={() => setQuickPeriod('month')}>{t.thisMonth}</button><button onClick={() => setQuickPeriod('all')}>{t.allTime}</button></div>
        <label className="academic-field"><span>{t.from}</span><input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} /></label>
        <label className="academic-field"><span>{t.to}</span><input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} /></label>
      </div>
      <div className="summary-stats">
        <div><strong>{windowLessons.length}</strong><span>{t.sessions}</span></div>
        <div><strong>{summaryTotals.total}</strong><span>{t.records}</span></div>
        <div className="accent"><strong>{summaryTotals.total ? Math.round((summaryTotals.present / summaryTotals.total) * 100) : 0}%</strong><span>{t.averageRate}</span></div>
      </div>
      <div className="academic-table-scroll"><table className="academic-table summary-table"><thead><tr><th>{t.student}</th><th>{t.group}</th><th>{t.presentCount}</th><th>{t.absentCount}</th><th>{t.lateCount}</th><th>{t.rate}</th></tr></thead><tbody>
        {summaryRows.map((row) => <tr key={row.student.id}>
          <td><div className="student-cell"><span>{row.student.arabicName.slice(0, 2)}</span><div><strong>{row.student.arabicName}</strong><small>{row.student.latinName}</small></div></div></td>
          <td><b className="group-pill">{row.student.group}</b></td>
          <td className="count-present">{row.present}</td><td className="count-absent">{row.absent}</td><td className="count-late">{row.late}</td>
          <td><div className="rate-cell"><div className="rate-track"><i style={{ width: `${row.rate}%` }} /></div><b>{row.total ? `${row.rate}%` : '—'}</b></div></td>
        </tr>)}
        {summaryTotals.total === 0 && <tr><td colSpan={6}><div className="schedule-empty inline"><ClipboardCheck size={24} /><strong>{t.noData}</strong></div></td></tr>}
      </tbody></table></div>
    </section>}

    {tab === 'absences' && <section className="academic-panel absence-panel">
      <header className="panel-title">
        <div><h2>{t.absencesTitle}</h2><p>{absenceRows.length} {t.absenceCount} · {teacherId ? t.scopeTeacher : t.subtitle}</p></div>
        <StatusBadge tone={absenceSummary.pending ? 'warning' : 'success'}>{absenceSummary.pending ? `${absenceSummary.pending} ${t.pendingCount}` : t.justified}</StatusBadge>
      </header>
      <div className="absence-toolbar">
        <select aria-label={t.filterGroup} value={absenceGroup} onChange={(event) => setAbsenceGroup(event.target.value)}><option value="">{t.allGroups}</option>{groups.map((group) => <option key={group.id} value={group.id}>{group.id}</option>)}</select>
        <select aria-label={t.filterStatus} value={absenceFilter} onChange={(event) => setAbsenceFilter(event.target.value)}><option value="">{t.allJustifications}</option><option value="justified">{t.justifiedOnly}</option><option value="pending">{t.pendingOnly}</option></select>
      </div>
      <div className="absence-stats">
        <div><strong>{absenceSummary.total}</strong><span>{t.absenceCount}</span></div>
        <div className="accent"><strong>{absenceSummary.justified}</strong><span>{t.justifiedCount}</span></div>
        <div className="warning"><strong>{absenceSummary.pending}</strong><span>{t.pendingCount}</span></div>
      </div>
      <div className="academic-table-scroll"><table className="academic-table absence-table">
        <thead><tr><th>{t.student}</th><th>{t.absenceDate}</th><th>{t.group}</th><th>{t.absenceState}</th><th>{t.absenceReason}</th><th>{t.justification}</th><th>{t.actions ?? t.justify}</th></tr></thead>
        <tbody>{filteredAbsences.map((row) => <tr key={row.key}>
          <td><div className="student-cell"><span>{row.student.arabicName.slice(0, 2)}</span><div><strong>{row.student.arabicName}</strong><small>{row.student.latinName} · <b dir="ltr">{row.student.registration}</b></small></div></div></td>
          <td><strong>{formatDate(row.lesson.date, locale)}</strong><small className="absence-time" dir="ltr">{row.lesson.start}–{row.lesson.end}</small></td>
          <td><b className="group-pill">{row.lesson.groupId}</b></td>
          <td><StatusBadge tone={row.state === 'absent' ? 'danger' : 'warning'}>{t[row.state]}</StatusBadge></td>
          <td><span className="absence-reason" title={row.reason}>{row.reason || '—'}</span></td>
          <td><StatusBadge tone={row.justification ? 'success' : 'warning'}>{row.justification ? t.justified : t.pendingJustification}</StatusBadge>{row.justification && <small className="absence-justification-text" title={row.justification.text}>{row.justification.text}</small>}</td>
          <td><button className="absence-justify-btn" onClick={() => setJustifyTarget(row)}>{row.justification ? <Edit3 size={14} /> : <FileText size={14} />}{row.justification ? t.editJustification : t.justify}</button></td>
        </tr>)}</tbody>
      </table>{!filteredAbsences.length && <div className="schedule-empty"><FileText size={30} /><strong>{t.noAbsences}</strong></div>}</div>
      {justifyTarget && <JustificationModal row={justifyTarget} t={t} locale={locale} onClose={() => setJustifyTarget(null)} onSaved={() => { setJustifyTarget(null); setToast(t.justificationSaved) }} />}
    </section>}
  </div>
}

function JustificationModal({ row, t, locale, onClose, onSaved }: {
  row: AbsenceRow
  t: AttendanceTranslation
  locale: Locale
  onClose: () => void
  onSaved: () => void
}) {
  const [text, setText] = useState(row.justification?.text ?? '')
  const [error, setError] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!text.trim()) { setError(t.justificationRequired); return }
    if (!justifyAbsence(row.lesson.id, row.student.id, text)) { setError(t.justificationRequired); return }
    onSaved()
  }

  return <div className="academic-modal-backdrop" role="presentation">
    <form className="academic-modal absence-modal" role="dialog" aria-modal="true" aria-labelledby="absence-modal-title" onSubmit={submit}>
      <header><div><h2 id="absence-modal-title">{t.justificationTitle}</h2><p>{row.student.arabicName} · {formatDate(row.lesson.date, locale)} · {row.lesson.groupId}</p></div><button type="button" onClick={onClose} aria-label={t.cancel}><X size={19} /></button></header>
      <div className="student-form-body">
        {error && <div className="form-error"><AlertCircle size={16} />{error}</div>}
        <div className="absence-reason-box"><span>{t.absenceReason}</span><p>{row.reason || '—'}</p></div>
        <label className="academic-field"><span>{t.justification}</span><textarea rows={5} value={text} placeholder={t.justificationHint} onChange={(event) => { setText(event.target.value); setError('') }} autoFocus /></label>
        <p className="absence-hint">{t.justificationHint}</p>
      </div>
      <footer><Button type="button" variant="secondary" onClick={onClose}>{t.cancel ?? '—'}</Button><Button type="submit">{t.saveJustification}</Button></footer>
    </form>
  </div>
}
