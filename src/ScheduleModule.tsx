import { FormEvent, useMemo, useState, type ReactNode } from 'react'
import {
  AlertTriangle, ArrowLeftRight, CalendarDays, Check, ChevronLeft, ChevronRight, ClipboardList, Clock3,
  DoorOpen, GraduationCap, Plus, Trash2, Users, X,
} from 'lucide-react'
import { Button, ConfirmDialog, StatusBadge } from './components'
import type { Locale } from './i18n'
import { groups, rooms, subjects, subjectName, teacherName, teachers } from './schoolData'
import {
  DEMO_DATE, PERIODS, WEEK_DAYS, WORKING_DAYS, eachDate, findClashes, formatDate,
  lessonAsSchedule, periodFor, periodLabel, weekdayOf,
  type Clash, type ClashKind, type GenerationReport, type HolidayKind, type Lesson, type ScheduleLike, type Slot,
} from './scheduleData'
import type { ScheduleStore } from './scheduleStore'
import { scheduleTranslations, type ScheduleTranslation } from './scheduleI18n'

type ScheduleTab = 'timetable' | 'lessons' | 'holidays'
type ViewMode = 'group' | 'teacher' | 'room'

const TONES = ['blue', 'green', 'purple', 'orange', 'cyan']

function toneFor(id: string) {
  let sum = 0
  for (const character of id) sum += character.charCodeAt(0)
  return TONES[sum % TONES.length]
}

function clashName(kind: ClashKind, t: ScheduleTranslation) {
  return kind === 'teacher' ? t.clashTeacher : kind === 'room' ? t.clashRoom : t.clashGroup
}

export default function ScheduleModule({ locale, teacherId, store, onOpenAttendance }: {
  locale: Locale
  teacherId?: string
  store: ScheduleStore
  onOpenAttendance: (lessonId: string) => void
}) {
  const t = scheduleTranslations[locale]
  const [tab, setTab] = useState<ScheduleTab>('timetable')
  const [view, setView] = useState<ViewMode>(teacherId ? 'teacher' : 'group')
  const [filter, setFilter] = useState(teacherId ?? groups[0].id)
  const [editingSlot, setEditingSlot] = useState<Slot | 'new' | null>(null)
  const [toast, setToast] = useState('')
  const [fromDate, setFromDate] = useState('2026-06-01')
  const [toDate, setToDate] = useState('2026-06-05')
  const [windowError, setWindowError] = useState('')
  const [groupFilter, setGroupFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [teacherFilter, setTeacherFilter] = useState('')
  const [movingLesson, setMovingLesson] = useState<Lesson | null>(null)
  const [makeUpLesson, setMakeUpLesson] = useState<Lesson | null>(null)
  const [cancellingLesson, setCancellingLesson] = useState<Lesson | null>(null)
  const [deletingSlot, setDeletingSlot] = useState<Slot | null>(null)

  const scopedSlots = useMemo(() => teacherId ? store.slots.filter((slot) => slot.teacherId === teacherId) : store.slots, [store.slots, teacherId])
  const visibleSlots = scopedSlots.filter((slot) => filter === 'all'
    || (view === 'group' ? slot.groupId : view === 'teacher' ? slot.teacherId : slot.roomId) === filter)
  const clashMap = useMemo(() => {
    const map = new Map<string, Clash[]>()
    for (const slot of scopedSlots) {
      map.set(slot.id, findClashes(slot, store.slots.filter((other) => other.id !== slot.id)))
    }
    return map
  }, [scopedSlots, store.slots])
  const clashCount = [...clashMap.values()].filter((clashes) => clashes.length > 0).length

  const visibleLessons = useMemo(() => {
    const list = teacherId ? store.lessons.filter((lesson) => lesson.teacherId === teacherId) : store.lessons
    return list.filter((lesson) =>
      (!groupFilter || lesson.groupId === groupFilter)
      && (!statusFilter || lesson.status === statusFilter)
      && (!teacherFilter || lesson.teacherId === teacherFilter))
      .sort((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`))
  }, [store.lessons, teacherId, groupFilter, statusFilter, teacherFilter])

  const options = view === 'group' ? groups.map((group) => group.id)
    : view === 'teacher' ? (teacherId ? [teacherId] : teachers.map((teacher) => teacher.id))
      : rooms.map((room) => room.id)

  function changeView(next: ViewMode) {
    setView(next)
    setFilter((next === 'teacher' ? teacherId : undefined) ?? (next === 'group' ? groups[0].id : rooms[0].id))
  }

  function handleGenerate() {
    if (!fromDate || !toDate || fromDate > toDate) { setWindowError(t.invalidWindow); return }
    if (eachDate(fromDate, toDate).length > 90) { setWindowError(t.windowTooLong); return }
    setWindowError('')
    const report = store.generate(fromDate, toDate)
    setToast(`${t.successGenerated} · ${report.created} / ${t.created}`)
  }

  return <div className="academic-page schedule-page">
    <header className="academic-heading">
      <div><span className="page-kicker">EduSmart · {t.timetable}</span><h1>{t.title}</h1><p>{t.subtitle}</p></div>
      <div className="scope-note">{teacherId ? <Users size={16} /> : <GraduationCap size={16} />}<span>{teacherId ? t.scopeTeacher : t.scopeAll}</span></div>
    </header>
    {toast && <div className="academic-toast"><Check size={17} /><span>{toast}</span><button onClick={() => setToast('')}><X size={15} /></button></div>}

    <nav className="academic-tabs">
      <button className={tab === 'timetable' ? 'active' : ''} onClick={() => setTab('timetable')}><CalendarDays />{t.timetable}</button>
      <button className={tab === 'lessons' ? 'active' : ''} onClick={() => setTab('lessons')}><Clock3 />{t.lessons}</button>
      <button className={tab === 'holidays' ? 'active' : ''} onClick={() => setTab('holidays')}><GraduationCap />{t.holidays}</button>
    </nav>

    {tab === 'timetable' && <section className="academic-panel timetable-panel">
      <header className="panel-title schedule-panel-title">
        <div><h2>{t.timetable}</h2><p>{visibleSlots.length} {t.lessonCount.toLowerCase()} · {t.viewBy}: {view === 'group' ? t.group : view === 'teacher' ? t.teacher : t.room}</p></div>
        <Button icon={<Plus size={16} />} onClick={() => setEditingSlot('new')}>{t.addSlot}</Button>
      </header>
      {clashCount > 0 && <div className="clash-summary" role="alert"><AlertTriangle size={17} /><div><strong>{clashCount} {t.clashSummary}</strong><p>{t.clashHint}</p></div></div>}
      <div className="schedule-toolbar">
        <span className="toolbar-label">{t.viewBy}</span>
        <div className="view-switch">
          {(['group', 'teacher', 'room'] as ViewMode[]).map((mode) => <button key={mode} className={view === mode ? 'active' : ''} onClick={() => changeView(mode)}>{t[mode]}</button>)}
        </div>
        <select aria-label={t.viewBy} value={filter} onChange={(event) => setFilter(event.target.value)}>
          <option value="all">{t.all}</option>
          {options.map((option) => <option key={option} value={option}>{view === 'teacher' ? teacherName(option, locale) : option}</option>)}
        </select>
      </div>
      {visibleSlots.length === 0
        ? <div className="schedule-empty"><CalendarDays size={30} /><strong>{t.noSlotsInView}</strong><p>{t.addSlotHint}</p></div>
        : <div className="timetable-wrap"><div className="timetable-grid">
          <div className="timetable-head time-head">{t.time}</div>
          {WEEK_DAYS.map((day) => <div className="timetable-head" key={day}>{t.weekDays[day]}{!WORKING_DAYS.includes(day) && <i />}</div>)}
          {PERIODS.map((period) => <div className="timetable-row" key={period.id}>
            <div className="timetable-time"><strong dir="ltr">{period.start}</strong><small dir="ltr">{period.end}</small></div>
            {WEEK_DAYS.map((day) => <div className="timetable-cell" key={`${period.id}-${day}`}>
              {visibleSlots.filter((slot) => slot.day === day && slot.start === period.start).map((slot) => {
                const clashes = clashMap.get(slot.id) ?? []
                return <button key={slot.id} className={`slot-card tone-${toneFor(slot.subjectId)} ${clashes.length ? 'has-clash' : ''}`} onClick={() => setEditingSlot(slot)}>
                  <strong>{subjectName(slot.subjectId, locale)}</strong>
                  <span>{view === 'group' ? teacherName(slot.teacherId, locale) : `${slot.groupId} · ${teacherName(slot.teacherId, locale)}`}</span>
                  <small><DoorOpen size={11} />{slot.roomId}</small>
                  {clashes.length > 0 && <em className="slot-clash"><AlertTriangle size={11} />{clashes.map((clash) => clashName(clash.kind, t)).filter((name, index, all) => all.indexOf(name) === index).join(' · ')}</em>}
                </button>
              })}
            </div>)}
          </div>)}
        </div></div>}
      {clashCount > 0 && <div className="clash-listing"><h3>{t.clash}</h3><div>{[...clashMap.entries()].filter(([, clashes]) => clashes.length).slice(0, 5).map(([id, clashes]) => <button key={id} onClick={() => setEditingSlot(store.slots.find((slot) => slot.id === id) ?? 'new')}><AlertTriangle size={12} /><span>{clashes.map((clash) => `${clashName(clash.kind, t)} · ${clash.otherLabel}`).join(' | ')}</span></button>)}</div></div>}
    </section>}

    {tab === 'lessons' && <div className="schedule-stack">
      <section className="academic-panel generator-panel">
        <header className="panel-title"><div><h2>{t.generateTitle}</h2><p>{t.generateHint}</p></div></header>
        <div className="generator-body">
          <label className="academic-field"><span>{t.from}</span><input type="date" value={fromDate} onChange={(event) => { setFromDate(event.target.value); setWindowError('') }} /></label>
          <label className="academic-field"><span>{t.to}</span><input type="date" value={toDate} onChange={(event) => { setToDate(event.target.value); setWindowError('') }} /></label>
          <Button icon={<ArrowLeftRight size={16} />} onClick={handleGenerate}>{t.generate}</Button>
          {windowError && <div className="form-clash-list" role="alert"><AlertTriangle size={14} /><span>{windowError}</span></div>}
        </div>
        <GenerationReportView report={store.report} t={t} locale={locale} />
      </section>

      <section className="academic-panel lessons-panel">
        <header className="panel-title"><div><h2>{t.lessonList}</h2><p>{visibleLessons.length} {t.lessonCount.toLowerCase()}</p></div></header>
        <div className="schedule-toolbar lesson-filters">
          <select aria-label={t.group} value={groupFilter} onChange={(event) => setGroupFilter(event.target.value)}><option value="">{t.allGroups}</option>{groups.map((group) => <option key={group.id}>{group.id}</option>)}</select>
          {!teacherId && <select aria-label={t.teacher} value={teacherFilter} onChange={(event) => setTeacherFilter(event.target.value)}><option value="">{t.teacher}</option>{teachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacherName(teacher.id, locale)}</option>)}</select>}
          <select aria-label={t.status} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="">{t.allStatuses}</option><option value="scheduled">{t.scheduled}</option><option value="cancelled">{t.cancelled}</option></select>
        </div>
        <div className="academic-table-scroll"><table className="academic-table lesson-table"><thead><tr><th>{t.date}</th><th>{t.time}</th><th>{t.group}</th><th>{t.subject}</th><th>{t.teacher}</th><th>{t.room}</th><th>{t.status}</th><th>{t.actions}</th></tr></thead><tbody>
          {visibleLessons.map((lesson) => <tr key={lesson.id} className={lesson.status === 'cancelled' ? 'is-cancelled' : ''}>
            <td dir="ltr">{formatDate(lesson.date, locale)}</td>
            <td dir="ltr"><b>{lesson.start}</b><small>{lesson.end}</small></td>
            <td><b className="group-pill">{lesson.groupId}</b></td>
            <td><strong>{subjectName(lesson.subjectId, locale)}</strong>{lesson.isMadeUp && <em className="makeup-badge">{t.madeUp}</em>}</td>
            <td>{teacherName(lesson.teacherId, locale)}</td>
            <td>{lesson.roomId}</td>
            <td><StatusBadge tone={lesson.status === 'cancelled' ? 'danger' : lesson.isMadeUp ? 'warning' : 'success'}>{lesson.status === 'cancelled' ? t.cancelled : lesson.isMadeUp ? t.madeUp : t.scheduled}</StatusBadge></td>
            <td><div className="row-actions">
              {lesson.status === 'scheduled' && <>
                <button title={t.markAttendance} onClick={() => onOpenAttendance(lesson.id)}><ClipboardList size={15} /></button>
                <button title={t.move} onClick={() => setMovingLesson(lesson)}><ArrowLeftRight size={15} /></button>
                <button title={t.cancelLesson} onClick={() => setCancellingLesson(lesson)}><X size={15} /></button>
              </>}
              {lesson.status === 'cancelled' && <button className="make-up-action" title={t.makeUp} onClick={() => setMakeUpLesson(lesson)}><Plus size={14} />{t.makeUp}</button>}
            </div></td>
          </tr>)}
          {visibleLessons.length === 0 && <tr><td colSpan={8}><div className="schedule-empty inline"><Clock3 size={26} /><strong>{t.noLessons}</strong></div></td></tr>}
        </tbody></table></div>
      </section>
    </div>}

    {tab === 'holidays' && <HolidaysView t={t} locale={locale} store={store} />}

    {editingSlot && <SlotEditor slot={editingSlot} allSlots={store.slots} teacherId={teacherId} t={t} locale={locale}
      onClose={() => setEditingSlot(null)}
      onSave={(slot) => { store.saveSlot(slot); setEditingSlot(null); setToast(t.successSlotSaved) }}
      onDelete={(slot) => { setEditingSlot(null); setDeletingSlot(slot) }} />}
    {deletingSlot && <ConfirmDialog open title={t.deleteSlotConfirm} confirmLabel={t.delete} cancelLabel={t.cancel}
      onCancel={() => setDeletingSlot(null)}
      onConfirm={() => { store.deleteSlot(deletingSlot.id); setDeletingSlot(null); setToast(t.successSlotDeleted) }} />}
    {cancellingLesson && <ConfirmDialog open title={t.cancelQuestion} confirmLabel={t.confirmCancel} cancelLabel={t.cancel}
      onCancel={() => setCancellingLesson(null)}
      onConfirm={() => { store.cancelLesson(cancellingLesson.id); setCancellingLesson(null); setToast(t.successLessonCancelled) }} />}
    {movingLesson && <LessonReschedule lesson={movingLesson} mode="move" t={t} locale={locale} holidays={store.holidays} lessons={store.lessons}
      onClose={() => setMovingLesson(null)}
      onConfirm={(patch) => { store.moveLesson(movingLesson.id, patch); setMovingLesson(null); setToast(t.successLessonMoved) }} />}
    {makeUpLesson && <LessonReschedule lesson={makeUpLesson} mode="makeup" t={t} locale={locale} holidays={store.holidays} lessons={store.lessons}
      onClose={() => setMakeUpLesson(null)}
      onConfirm={(patch, note) => { store.addMakeUp(makeUpLesson, patch, note); setMakeUpLesson(null); setToast(t.successMakeUp) }} />}
  </div>
}

function GenerationReportView({ report, t, locale }: { report: GenerationReport | null; t: ScheduleTranslation; locale: Locale }) {
  if (!report) return null
  return <div className="report-panel">
    <header><div><h3>{t.reportTitle}</h3><p>{formatDate(report.from, locale)} — {formatDate(report.to, locale)}</p></div><span><Check size={14} />{t.generated}</span></header>
    <div className="report-metrics">
      <div className="positive"><strong>{report.created}</strong><span>{t.created}</span></div>
      <div><strong>{report.alreadyPresent}</strong><span>{t.alreadyPresent}</span></div>
      <div><strong>{report.skippedHolidays}</strong><span>{t.skippedHolidays}</span></div>
      <div><strong>{report.skippedNonSchoolDays}</strong><span>{t.skippedNonSchoolDays}</span></div>
      <div className={report.skippedClashes.length ? 'negative' : ''}><strong>{report.skippedClashes.length}</strong><span>{t.skippedClashes}</span></div>
    </div>
    {report.skippedClashes.length > 0
      ? <div className="report-clashes"><h4><AlertTriangle size={13} />{t.skippedClashes}</h4>{report.skippedClashes.map((item, index) => <div className="report-clash-row" key={`${item.date}-${item.start}-${index}`}>
        <span dir="ltr"><b>{item.date}</b> · {item.start}</span>
        <strong>{item.groupId} · {subjectName(item.subjectId, locale)}</strong>
        <div>{item.clashes.map((clash) => <em key={`${clash.kind}-${clash.otherId}`}>{clashName(clash.kind, t)} · {clash.otherLabel}</em>)}</div>
      </div>)}</div>
      : <p className="report-empty">{report.created === 0 ? t.reportHint : t.noSkippedClashes}</p>}
  </div>
}

function ClashList({ clashes, t }: { clashes: Clash[]; t: ScheduleTranslation }) {
  if (!clashes.length) return null
  return <div className="form-clash-list" role="alert"><div><AlertTriangle size={15} /><strong>{t.clash}</strong></div><ul>{clashes.map((clash, index) => <li key={`${clash.kind}-${clash.otherId}-${index}`}><b>{clashName(clash.kind, t)}</b> · {clash.otherLabel}</li>)}</ul></div>
}

function SlotEditor({ slot, allSlots, teacherId, t, locale, onClose, onSave, onDelete }: {
  slot: Slot | 'new'
  allSlots: Slot[]
  teacherId?: string
  t: ScheduleTranslation
  locale: Locale
  onClose: () => void
  onSave: (slot: Slot) => void
  onDelete: (slot: Slot) => void
}) {
  const [form, setForm] = useState<Slot>(() => slot === 'new'
    ? { id: `slot-${crypto.randomUUID()}`, day: WORKING_DAYS[0], start: PERIODS[0].start, end: PERIODS[0].end, groupId: groups[0].id, teacherId: teacherId ?? teachers[0].id, subjectId: subjects[0].id, roomId: rooms[0].id }
    : { ...slot })
  const clashes = useMemo(() => findClashes(form, allSlots.filter((other) => other.id !== form.id)), [form, allSlots])
  const update = (key: keyof Slot, value: string | number) => setForm((current) => ({ ...current, [key]: value }))
  function submit(event: FormEvent) {
    event.preventDefault()
    if (clashes.length) return
    onSave(form)
  }
  return <div className="academic-modal-backdrop"><form className="academic-modal schedule-modal" onSubmit={submit}>
    <header><div><h2>{slot === 'new' ? t.newSlot : t.editSlot}</h2><p>{periodLabel(form.start, form.end)}</p></div><button type="button" onClick={onClose}><X size={19} /></button></header>
    <div className="schedule-modal-body">
      <div className="form-grid three">
        <label className="academic-field"><span>{t.day}</span><select value={form.day} onChange={(event) => update('day', Number(event.target.value))}>{WORKING_DAYS.map((day) => <option key={day} value={day}>{t.weekDays[day]}</option>)}</select></label>
        <label className="academic-field"><span>{t.periodHint}</span><select value={PERIODS.find((period) => period.start === form.start)?.id ?? PERIODS[0].id} onChange={(event) => { const period = periodFor(event.target.value); setForm((current) => ({ ...current, start: period.start, end: period.end })) }}>{PERIODS.map((period) => <option key={period.id} value={period.id} dir="ltr">{periodLabel(period.start, period.end)}</option>)}</select></label>
        <label className="academic-field"><span>{t.subject}</span><select value={form.subjectId} onChange={(event) => update('subjectId', event.target.value)}>{subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.labels[locale]}</option>)}</select></label>
      </div>
      <div className="form-grid three">
        <label className="academic-field"><span>{t.group}</span><select value={form.groupId} onChange={(event) => update('groupId', event.target.value)}>{groups.map((group) => <option key={group.id}>{group.id}</option>)}</select></label>
        <label className="academic-field"><span>{t.teacher}</span><select value={form.teacherId} disabled={Boolean(teacherId)} onChange={(event) => update('teacherId', event.target.value)}>{teachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacherName(teacher.id, locale)}</option>)}</select></label>
        <label className="academic-field"><span>{t.room}</span><select value={form.roomId} onChange={(event) => update('roomId', event.target.value)}>{rooms.map((room) => <option key={room.id}>{room.id}</option>)}</select></label>
      </div>
      <ClashList clashes={clashes} t={t} />
    </div>
    <footer>
      {slot !== 'new' && <Button type="button" variant="danger" icon={<Trash2 size={15} />} onClick={() => onDelete(form)}>{t.delete}</Button>}
      <span className="footer-spacer" />
      <Button type="button" variant="secondary" onClick={onClose}>{t.cancel}</Button>
      <Button type="submit" disabled={clashes.length > 0}>{t.save}</Button>
    </footer>
  </form></div>
}

function LessonReschedule({ lesson, mode, t, locale, holidays, lessons, onClose, onConfirm }: {
  lesson: Lesson
  mode: 'move' | 'makeup'
  t: ScheduleTranslation
  locale: Locale
  holidays: { date: string }[]
  lessons: Lesson[]
  onClose: () => void
  onConfirm: (patch: Pick<Lesson, 'date' | 'start' | 'end' | 'roomId'>, note: string) => void
}) {
  const [date, setDate] = useState(mode === 'move' ? lesson.date : DEMO_DATE)
  const [periodId, setPeriodId] = useState<string>(PERIODS.find((period) => period.start === lesson.start)?.id ?? PERIODS[0].id)
  const [roomId, setRoomId] = useState(lesson.roomId)
  const [note, setNote] = useState('')
  const period = periodFor(periodId)
  const holiday = holidays.some((item) => item.date === date)
  const clashes = useMemo(() => {
    const candidate: ScheduleLike = { id: mode === 'move' ? lesson.id : 'new', day: weekdayOf(date), start: period.start, end: period.end, groupId: lesson.groupId, teacherId: lesson.teacherId, roomId }
    const others = lessons.filter((item) => item.id !== lesson.id && item.status === 'scheduled').map(lessonAsSchedule)
    return findClashes(candidate, others)
  }, [date, period.start, period.end, roomId, lesson, lessons, mode])
  const invalid = !date || holiday || clashes.length > 0
  return <div className="academic-modal-backdrop"><form className="academic-modal schedule-modal" onSubmit={(event) => { event.preventDefault(); if (!invalid) onConfirm({ date, start: period.start, end: period.end, roomId }, note) }}>
    <header><div><h2>{mode === 'move' ? t.moveTitle : t.makeUpTitle}</h2><p>{lesson.groupId} · {subjectName(lesson.subjectId, locale)} · {formatDate(lesson.date, locale)}</p></div><button type="button" onClick={onClose}><X size={19} /></button></header>
    <div className="schedule-modal-body">
      <p className="modal-hint">{mode === 'move' ? t.moveHint : t.makeUpHint}</p>
      <div className="form-grid three">
        <label className="academic-field"><span>{t.date}</span><input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
        <label className="academic-field"><span>{t.periodHint}</span><select value={periodId} onChange={(event) => setPeriodId(event.target.value)}>{PERIODS.map((item) => <option key={item.id} value={item.id} dir="ltr">{periodLabel(item.start, item.end)}</option>)}</select></label>
        <label className="academic-field"><span>{t.room}</span><select value={roomId} onChange={(event) => setRoomId(event.target.value)}>{rooms.map((room) => <option key={room.id}>{room.id}</option>)}</select></label>
      </div>
      {mode === 'makeup' && <label className="academic-field"><span>{t.note}</span><input value={note} onChange={(event) => setNote(event.target.value)} placeholder={t.notePlaceholder} /></label>}
      {holiday && <div className="form-clash-list" role="alert"><AlertTriangle size={15} /><span>{t.holidayBlocked}</span></div>}
      <ClashList clashes={clashes} t={t} />
    </div>
    <footer><span className="footer-spacer" /><Button type="button" variant="secondary" onClick={onClose}>{t.cancel}</Button><Button type="submit" disabled={invalid}>{mode === 'move' ? t.move : t.makeUp}</Button></footer>
  </form></div>
}

function HolidaysView({ t, locale, store }: { t: ScheduleTranslation; locale: Locale; store: ScheduleStore }) {
  const [cursor, setCursor] = useState(() => new Date(`${DEMO_DATE}T12:00:00`))
  const [date, setDate] = useState(DEMO_DATE)
  const [label, setLabel] = useState('')
  const [kind, setKind] = useState<HolidayKind>('holiday')
  const [error, setError] = useState('')
  const year = cursor.getFullYear()
  const month = cursor.getMonth()
  const leading = new Date(year, month, 1).getDay()
  const dayCount = new Date(year, month + 1, 0).getDate()
  const cells: (number | null)[] = [...Array(leading).fill(null), ...Array.from({ length: dayCount }, (_, index) => index + 1)]
  const sortedHolidays = [...store.holidays].sort((a, b) => a.date.localeCompare(b.date))

  function add(event: FormEvent) {
    event.preventDefault()
    if (!date || !label.trim()) { setError(t.required); return }
    if (store.holidays.some((holiday) => holiday.date === date)) { setError(t.holidayBlocked); return }
    store.addHoliday({ id: `holiday-${crypto.randomUUID()}`, date, label: label.trim(), kind })
    setLabel(''); setError('')
  }

  return <div className="holiday-layout">
    <section className="academic-panel calendar-panel">
      <header className="panel-title"><div><h2>{t.holidaysTitle}</h2><p>{t.holidaysHint}</p></div><div className="calendar-nav"><button onClick={() => setCursor(new Date(year, month - 1, 1))}><ChevronRight size={16} /></button><strong>{t.monthNames[month]} {year}</strong><button onClick={() => setCursor(new Date(year, month + 1, 1))}><ChevronLeft size={16} /></button></div></header>
      <div className="mini-calendar">
        <div className="calendar-head">{WEEK_DAYS.map((day) => <span key={day}>{t.weekDays[day].slice(0, locale === 'ar' ? 2 : 3)}</span>)}</div>
        <div className="calendar-grid">{cells.map((cell, index) => {
          if (!cell) return <div className="calendar-day blank" key={`blank-${index}`} />
          const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(cell).padStart(2, '0')}`
          const holiday = store.holidays.find((item) => item.date === key)
          const count = store.lessons.filter((lesson) => lesson.date === key && lesson.status === 'scheduled').length
          return <button key={key} className={`calendar-day ${holiday ? `has-holiday kind-${holiday.kind}` : ''} ${key === DEMO_DATE ? 'is-today' : ''} ${key === date ? 'selected' : ''}`} onClick={() => setDate(key)}>
            <span>{cell}</span>{holiday && <i />}{count > 0 && <small>{count}</small>}
          </button>
        })}</div>
      </div>
      <p className="calendar-tip"><CalendarDays size={13} />{t.holidayTip}</p>
    </section>
    <div className="holiday-side">
      <section className="academic-panel"><header className="panel-title"><div><h2>{t.addHoliday}</h2></div></header>
        <form className="holiday-form" onSubmit={add}>
          <label className="academic-field"><span>{t.date}</span><input type="date" value={date} onChange={(event) => { setDate(event.target.value); setError('') }} /></label>
          <label className="academic-field"><span>{t.holidayLabel}</span><input value={label} onChange={(event) => { setLabel(event.target.value); setError('') }} placeholder={t.holidayLabel} /></label>
          <label className="academic-field"><span>{t.holidayKind}</span><select value={kind} onChange={(event) => setKind(event.target.value as HolidayKind)}><option value="holiday">{t.holiday}</option><option value="exam">{t.exam}</option><option value="event">{t.event}</option></select></label>
          {error && <div className="form-clash-list" role="alert"><AlertTriangle size={14} /><span>{error}</span></div>}
          <Button type="submit" icon={<Plus size={15} />}>{t.addHoliday}</Button>
        </form>
      </section>
      <section className="academic-panel"><header className="panel-title"><div><h2>{t.holidays}</h2><p>{sortedHolidays.length}</p></div></header>
        <div className="holiday-list">{sortedHolidays.length === 0 && <div className="schedule-empty inline"><CalendarDays size={24} /><strong>{t.noHolidays}</strong></div>}
          {sortedHolidays.map((holiday) => <div className="holiday-row" key={holiday.id}>
            <span className={`holiday-dot kind-${holiday.kind}`} />
            <div><strong>{holiday.label}</strong><small dir="ltr">{formatDate(holiday.date, locale)}</small></div>
            <em>{holiday.kind === 'holiday' ? t.holiday : holiday.kind === 'exam' ? t.exam : t.event}</em>
            <button title={t.deleteHoliday} onClick={() => store.deleteHoliday(holiday.id)}><Trash2 size={15} /></button>
          </div>)}
        </div>
      </section>
    </div>
  </div>
}
