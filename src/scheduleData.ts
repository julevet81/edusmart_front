import type { Locale } from './i18n'
import { groups, rooms, subjects, teacherName } from './schoolData'

export const WORKING_DAYS = [0, 1, 2, 3, 4] // Sunday → Thursday
export const WEEK_DAYS = [0, 1, 2, 3, 4]

export const PERIODS = [
  { id: 'p1', start: '08:00', end: '09:00' },
  { id: 'p2', start: '09:15', end: '10:15' },
  { id: 'p3', start: '10:30', end: '11:30' },
  { id: 'p4', start: '11:45', end: '12:45' },
  { id: 'p5', start: '13:00', end: '14:00' },
  { id: 'p6', start: '14:15', end: '15:15' },
] as const

export type PeriodId = (typeof PERIODS)[number]['id']

export function periodFor(id: string) {
  return PERIODS.find((period) => period.id === id) ?? PERIODS[0]
}

export function periodLabel(start: string, end: string) {
  return `${start} – ${end}`
}

export type Slot = {
  id: string
  day: number
  start: string
  end: string
  groupId: string
  teacherId: string
  subjectId: string
  roomId: string
}

export type LessonStatus = 'scheduled' | 'cancelled'
export type Lesson = {
  id: string
  date: string
  start: string
  end: string
  groupId: string
  teacherId: string
  subjectId: string
  roomId: string
  status: LessonStatus
  isMadeUp?: boolean
  replacesLessonId?: string
  note?: string
}

export type HolidayKind = 'holiday' | 'exam' | 'event'
export type Holiday = { id: string; date: string; label: string; kind: HolidayKind }

export type AttendanceState = 'present' | 'absent' | 'late'
export type AttendanceEntry = { studentId: string; state: AttendanceState; note: string }
export type AttendanceSheet = { lessonId: string; entries: AttendanceEntry[]; submittedAt: string }

/** Common shape used when checking for teacher / room / group collisions. */
export type ScheduleLike = {
  id: string
  day: number
  start: string
  end: string
  groupId: string
  teacherId: string
  roomId: string
}

export type ClashKind = 'teacher' | 'room' | 'group'
export type Clash = { kind: ClashKind; otherId: string; otherLabel: string }

export type SkippedClash = {
  date: string
  start: string
  groupId: string
  teacherId: string
  subjectId: string
  roomId: string
  clashes: Clash[]
}

export type GenerationReport = {
  generatedAt: string
  from: string
  to: string
  created: number
  alreadyPresent: number
  skippedHolidays: number
  skippedNonSchoolDays: number
  skippedClashes: SkippedClash[]
}

export const initialSlots: Slot[] = [
  { id: 's7', day: 0, start: '08:00', end: '09:00', groupId: '4AP-A', teacherId: 't4', subjectId: 'french', roomId: 'A-12' },
  { id: 's8', day: 0, start: '10:30', end: '11:30', groupId: '2AM-B', teacherId: 't1', subjectId: 'physics', roomId: 'A-12' },
  { id: 's9', day: 0, start: '10:30', end: '11:30', groupId: '5AP-C', teacherId: 't1', subjectId: 'math', roomId: 'A-12' },
  { id: 's11', day: 1, start: '13:00', end: '14:00', groupId: '3AS-SCI-A', teacherId: 't2', subjectId: 'arabic', roomId: 'C-08' },
  { id: 's1', day: 2, start: '08:00', end: '09:00', groupId: '4AP-A', teacherId: 't1', subjectId: 'math', roomId: 'A-12' },
  { id: 's2', day: 2, start: '09:15', end: '10:15', groupId: '2AM-B', teacherId: 't2', subjectId: 'arabic', roomId: 'B-04' },
  { id: 's3', day: 2, start: '10:30', end: '11:30', groupId: '1AS-SCI-A', teacherId: 't1', subjectId: 'physics', roomId: 'LAB-02' },
  { id: 's4', day: 2, start: '13:00', end: '14:00', groupId: '5AP-C', teacherId: 't4', subjectId: 'french', roomId: 'C-08' },
  { id: 's5', day: 3, start: '08:00', end: '09:00', groupId: '3AS-SCI-A', teacherId: 't3', subjectId: 'science', roomId: 'LAB-02' },
  { id: 's6', day: 3, start: '09:15', end: '10:15', groupId: '4AP-A', teacherId: 't1', subjectId: 'math', roomId: 'A-12' },
  { id: 's10', day: 4, start: '11:45', end: '12:45', groupId: '1AS-SCI-A', teacherId: 't3', subjectId: 'science', roomId: 'LAB-02' },
]

export const initialHolidays: Holiday[] = [
  { id: 'h1', date: '2026-06-03', label: 'يوم الإدارة', kind: 'event' },
  { id: 'h2', date: '2026-07-05', label: 'عطلة الصيف', kind: 'holiday' },
  { id: 'h3', date: '2026-05-01', label: 'عيد العمل', kind: 'holiday' },
]

export const DEMO_DATE = '2026-06-02'

function seedLesson(id: string, date: string, slotId: string): Lesson {
  const slot = initialSlots.find((item) => item.id === slotId)!
  return {
    id,
    date,
    start: slot.start,
    end: slot.end,
    groupId: slot.groupId,
    teacherId: slot.teacherId,
    subjectId: slot.subjectId,
    roomId: slot.roomId,
    status: 'scheduled',
  }
}

export const initialLessons: Lesson[] = [
  seedLesson('lesson-2026-06-01-s11', '2026-06-01', 's11'),
  seedLesson('lesson-2026-06-02-s1', DEMO_DATE, 's1'),
  seedLesson('lesson-2026-06-02-s2', DEMO_DATE, 's2'),
  seedLesson('lesson-2026-06-02-s3', DEMO_DATE, 's3'),
  seedLesson('lesson-2026-06-02-s4', DEMO_DATE, 's4'),
]

export const initialSheets: Record<string, AttendanceSheet> = {
  'lesson-2026-06-02-s1': {
    lessonId: 'lesson-2026-06-02-s1',
    submittedAt: '2026-06-02T09:02:00',
    entries: [
      { studentId: '1', state: 'present', note: '' },
      { studentId: '6', state: 'present', note: '' },
      { studentId: '7', state: 'absent', note: 'مرض · شهادة طبية' },
      { studentId: '8', state: 'late', note: 'تأخر 10 دقائق' },
      { studentId: '9', state: 'present', note: '' },
    ],
  },
}

export function toDateKey(value: Date): string {
  const year = value.getFullYear()
  const month = String(value.getMonth() + 1).padStart(2, '0')
  const day = String(value.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function parseDateKey(key: string): Date {
  return new Date(`${key}T12:00:00`)
}

export function addDays(key: string, days: number): string {
  const date = parseDateKey(key)
  date.setDate(date.getDate() + days)
  return toDateKey(date)
}

export function weekdayOf(key: string): number {
  return parseDateKey(key).getDay()
}

export function eachDate(from: string, to: string): string[] {
  const dates: string[] = []
  if (!from || !to || from > to) return dates
  let cursor = from
  while (cursor <= to && dates.length < 92) {
    dates.push(cursor)
    cursor = addDays(cursor, 1)
  }
  return dates
}

export function formatDate(key: string, locale: Locale): string {
  if (!key) return '—'
  const date = parseDateKey(key)
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-DZ' : locale === 'fr' ? 'fr-DZ' : 'en-GB', {
    day: '2-digit', month: 'short', year: 'numeric',
  }).format(date)
}

function toMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

export function overlaps(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return toMinutes(aStart) < toMinutes(bEnd) && toMinutes(bStart) < toMinutes(aEnd)
}

export function lessonAsSchedule(lesson: Lesson): ScheduleLike {
  return { ...lesson, day: weekdayOf(lesson.date) }
}

export function slotLabel(entry: ScheduleLike): string {
  return `${entry.start} · ${entry.groupId}`
}

export function findClashes(candidate: ScheduleLike, others: ScheduleLike[], labelOf: (entry: ScheduleLike) => string = slotLabel): Clash[] {
  const clashes: Clash[] = []
  for (const other of others) {
    if (other.id === candidate.id || other.day !== candidate.day) continue
    if (!overlaps(candidate.start, candidate.end, other.start, other.end)) continue
    if (other.teacherId === candidate.teacherId) clashes.push({ kind: 'teacher', otherId: other.id, otherLabel: labelOf(other) })
    if (other.roomId === candidate.roomId) clashes.push({ kind: 'room', otherId: other.id, otherLabel: labelOf(other) })
    if (other.groupId === candidate.groupId) clashes.push({ kind: 'group', otherId: other.id, otherLabel: labelOf(other) })
  }
  return clashes
}

/** Deterministic ids make generation idempotent: rerunning the same window adds nothing. */
export function generatedLessonId(date: string, slotId: string): string {
  return `lesson-${date}-${slotId}`
}

export function generateLessons(slots: Slot[], holidays: Holiday[], existing: Lesson[], from: string, to: string): { lessons: Lesson[]; report: GenerationReport } {
  const dates = eachDate(from, to)
  const holidayDates = new Set(holidays.map((holiday) => holiday.date))
  const knownIds = new Set(existing.map((lesson) => lesson.id))
  const lessons: Lesson[] = []
  const skippedClashes: SkippedClash[] = []
  let alreadyPresent = 0
  let skippedHolidays = 0
  let skippedNonSchoolDays = 0

  for (const date of dates) {
    if (holidayDates.has(date)) { skippedHolidays += 1; continue }
    const day = weekdayOf(date)
    if (!WORKING_DAYS.includes(day)) { skippedNonSchoolDays += 1; continue }

    const activeThatDay = existing
      .filter((lesson) => lesson.date === date && lesson.status === 'scheduled')
      .map(lessonAsSchedule)
    const createdThatDay = lessons
      .filter((lesson) => lesson.date === date)
      .map(lessonAsSchedule)

    for (const slot of slots.filter((item) => item.day === day)) {
      const id = generatedLessonId(date, slot.id)
      if (knownIds.has(id) || lessons.some((lesson) => lesson.id === id)) { alreadyPresent += 1; continue }

      const candidate: ScheduleLike = { ...slot, day }
      const clashes = findClashes(candidate, [...activeThatDay, ...createdThatDay], slotLabel)
      if (clashes.length) {
        skippedClashes.push({ date, start: slot.start, groupId: slot.groupId, teacherId: slot.teacherId, subjectId: slot.subjectId, roomId: slot.roomId, clashes })
        continue
      }

      lessons.push({
        id,
        date,
        start: slot.start,
        end: slot.end,
        groupId: slot.groupId,
        teacherId: slot.teacherId,
        subjectId: slot.subjectId,
        roomId: slot.roomId,
        status: 'scheduled',
      })
      activeThatDay.push(candidate)
    }
  }

  return {
    lessons,
    report: {
      generatedAt: new Date().toISOString(),
      from,
      to,
      created: lessons.length,
      alreadyPresent,
      skippedHolidays,
      skippedNonSchoolDays,
      skippedClashes,
    },
  }
}

/** Reference labels used in clash messages. */
export function entityLabel(kind: ClashKind, id: string, locale: Locale): string {
  if (kind === 'teacher') return teacherName(id, locale)
  if (kind === 'room') return rooms.find((item) => item.id === id)?.id ?? id
  if (kind === 'group') return groups.find((item) => item.id === id)?.id ?? id
  return subjects.find((item) => item.id === id)?.labels[locale] ?? id
}
