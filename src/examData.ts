import type { Locale } from './i18n'
import { groups, initialStudents, subjects } from './schoolData'

export type Term = 1 | 2 | 3
export const TERMS: Term[] = [1, 2, 3]

export type Track = 'G' | 'SCI' | 'LIT' | 'LNG'
export const TRACKS: Track[] = ['G', 'SCI', 'LIT', 'LNG']

export const trackLabels: Record<Track, Record<Locale, string>> = {
  G: { ar: 'عام', fr: 'Général', en: 'General' },
  SCI: { ar: 'علوم تجريبية', fr: 'Sciences expérimentales', en: 'Experimental sciences' },
  LIT: { ar: 'آداب وفلسفة', fr: 'Lettres et philosophie', en: 'Literature & philosophy' },
  LNG: { ar: 'لغات أجنبية', fr: 'Langues étrangères', en: 'Foreign languages' },
}

export type Exam = {
  id: string
  term: Term
  groupId: string
  subjectId: string
  teacherId: string
  date: string
  maxScore: number
  coefficient: number
  locked: boolean
}

export type GradeCell = { value: number | null; absent: boolean }
export type GradeSheet = Record<string, GradeCell>

export type CoefficientRow = { level: string; track: Track; subjectId: string; coefficient: number }

/** Teacher → groups and subjects they are allowed to manage. */
export type TeacherScope = { groups: string[]; subjects: string[] }
export const teacherScope: Record<string, TeacherScope> = {
  t1: { groups: ['4AP-A', '2AM-B', '1AS-SCI-A'], subjects: ['math', 'physics'] },
  t2: { groups: ['2AM-B', '1AS-SCI-A', '3AS-SCI-A'], subjects: ['arabic'] },
  t3: { groups: ['1AS-SCI-A', '3AS-SCI-A'], subjects: ['science'] },
  t4: { groups: ['4AP-A', '5AP-C'], subjects: ['french'] },
}

export function scopeFor(teacherId?: string): TeacherScope | undefined {
  return teacherId ? teacherScope[teacherId] : undefined
}

export function canManage(exam: Exam, teacherId?: string): boolean {
  const scope = scopeFor(teacherId)
  return !scope || (exam.teacherId === teacherId
    && scope.groups.includes(exam.groupId)
    && scope.subjects.includes(exam.subjectId))
}

export function groupLevel(groupId: string): string {
  return groups.find((group) => group.id === groupId)?.level ?? groupId.split('-')[0]
}

export function groupTrack(groupId: string): Track {
  const parts = groupId.split('-')
  const value = parts.length > 2 ? parts[1] : 'G'
  return (TRACKS as string[]).includes(value) ? value as Track : 'G'
}

export function tracksForLevel(level: string): Track[] {
  return level === '1AS' || level === '3AS' ? ['SCI', 'LIT', 'LNG'] : ['G']
}

function coeffRows(level: string, track: Track, entries: [string, number][]): CoefficientRow[] {
  return entries.map(([subjectId, coefficient]) => ({ level, track, subjectId, coefficient }))
}

export const initialCoefficients: CoefficientRow[] = [
  ...coeffRows('4AP', 'G', [['arabic', 4], ['math', 3], ['french', 3], ['science', 2]]),
  ...coeffRows('5AP', 'G', [['arabic', 4], ['math', 3], ['french', 3], ['science', 2]]),
  ...coeffRows('2AM', 'G', [['arabic', 4], ['math', 4], ['french', 3], ['science', 3], ['physics', 2]]),
  ...coeffRows('1AS', 'SCI', [['math', 5], ['physics', 4], ['science', 4], ['arabic', 3], ['french', 3]]),
  ...coeffRows('1AS', 'LIT', [['arabic', 5], ['french', 4], ['math', 3], ['science', 2], ['physics', 2]]),
  ...coeffRows('1AS', 'LNG', [['arabic', 3], ['french', 5], ['math', 3], ['science', 2], ['physics', 2]]),
  ...coeffRows('3AS', 'SCI', [['math', 6], ['physics', 5], ['science', 5], ['arabic', 3], ['french', 3]]),
  ...coeffRows('3AS', 'LIT', [['arabic', 6], ['french', 5], ['math', 3], ['science', 2], ['physics', 2]]),
  ...coeffRows('3AS', 'LNG', [['arabic', 4], ['french', 6], ['math', 3], ['science', 2], ['physics', 2]]),
]

export function coefficientFor(level: string, track: Track, subjectId: string, rows: CoefficientRow[]): number {
  const exact = rows.find((row) => row.level === level && row.track === track && row.subjectId === subjectId)
  if (exact) return exact.coefficient
  return rows.find((row) => row.level === level && row.track === 'G' && row.subjectId === subjectId)?.coefficient ?? 0
}

export function subjectsFor(level: string, track: Track, rows: CoefficientRow[]): string[] {
  return subjects
    .filter((subject) => coefficientFor(level, track, subject.id, rows) > 0)
    .map((subject) => subject.id)
}

function seedExam(id: string, term: Term, groupId: string, subjectId: string, teacherId: string, date: string, maxScore: number, coefficient: number, locked: boolean): Exam {
  return { id, term, groupId, subjectId, teacherId, date, maxScore, coefficient, locked }
}

export const initialExams: Exam[] = [
  seedExam('ex-4ap-math-t1', 1, '4AP-A', 'math', 't1', '2025-10-20', 20, 3, true),
  seedExam('ex-4ap-arabic-t1', 1, '4AP-A', 'arabic', 't2', '2025-10-22', 20, 4, true),
  seedExam('ex-4ap-french-t1', 1, '4AP-A', 'french', 't4', '2025-10-24', 20, 3, true),
  seedExam('ex-4ap-science-t1', 1, '4AP-A', 'science', 't3', '2025-10-27', 10, 2, true),
  seedExam('ex-4ap-math-t2', 2, '4AP-A', 'math', 't1', '2026-01-15', 20, 3, false),
  seedExam('ex-4ap-arabic-t2', 2, '4AP-A', 'arabic', 't2', '2026-01-18', 20, 4, false),
  seedExam('ex-1as-math-t1', 1, '1AS-SCI-A', 'math', 't1', '2025-10-21', 20, 5, true),
  seedExam('ex-1as-physics-t1', 1, '1AS-SCI-A', 'physics', 't1', '2025-10-25', 20, 4, true),
  seedExam('ex-2am-math-t1', 1, '2AM-B', 'math', 't1', '2025-10-19', 20, 4, true),
  seedExam('ex-5ap-french-t1', 1, '5AP-C', 'french', 't4', '2025-10-23', 20, 3, true),
  seedExam('ex-3as-science-t1', 1, '3AS-SCI-A', 'science', 't3', '2025-10-26', 20, 5, true),
]

function seedSheet(entries: Record<string, number | null | 'absent'>): GradeSheet {
  return Object.fromEntries(Object.entries(entries).map(([studentId, value]) => [studentId,
    value === 'absent' ? { value: null, absent: true } : { value, absent: false },
  ]))
}

export const initialGradeSheets: Record<string, GradeSheet> = {
  'ex-4ap-math-t1': seedSheet({ '1': 16, '6': 14, '7': 12, '8': 15, '9': 14 }),
  'ex-4ap-arabic-t1': seedSheet({ '1': 15, '6': 16, '7': 13, '8': 14, '9': 16 }),
  'ex-4ap-french-t1': seedSheet({ '1': 17, '6': 13, '7': 'absent', '8': 15, '9': 14 }),
  'ex-4ap-science-t1': seedSheet({ '1': 9, '6': 7.5, '7': 7, '8': 8, '9': 7.5 }),
  'ex-4ap-math-t2': seedSheet({ '1': 17, '6': 15, '7': 11, '8': 16, '9': 15 }),
  'ex-4ap-arabic-t2': seedSheet({ '1': 16, '6': 15, '7': 14, '8': 15 }),
  'ex-1as-math-t1': seedSheet({ '3': 12.5, '14': 17, '15': 15, '16': 13, '17': 11 }),
  'ex-1as-physics-t1': seedSheet({ '3': 14, '14': 16, '15': 12, '16': 15, '17': 10 }),
  'ex-2am-math-t1': seedSheet({ '2': 15, '10': 12, '11': 17, '12': 14, '13': 13 }),
  'ex-5ap-french-t1': seedSheet({ '4': 16, '18': 14, '19': 15, '20': 12, '21': 17 }),
  'ex-3as-science-t1': seedSheet({ '22': 16, '23': 14, '24': 17, '25': 12 }),
}

export const initialRemarks: Record<string, string> = {
  '4AP-A|1|1': 'نتائج جيدة، مواصلة العمل الجاد.',
  '4AP-A|8|1': 'تقدم ملحوظ، ينقصه الالتزام بالواجبات.',
}

export function remarkKey(groupId: string, studentId: string, term: Term): string {
  return `${groupId}|${studentId}|${term}`
}

export function gradeCount(sheet: GradeSheet | undefined): number {
  if (!sheet) return 0
  return Object.values(sheet).filter((cell) => cell.value !== null || cell.absent).length
}

export function absenceCount(sheet: GradeSheet | undefined): number {
  if (!sheet) return 0
  return Object.values(sheet).filter((cell) => cell.absent).length
}

export function normalizedGrade(cell: GradeCell | undefined, maxScore: number): number | null {
  if (!cell || cell.absent || cell.value === null || !Number.isFinite(cell.value)) return null
  return cell.value / maxScore * 20
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

export function formatNumber(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  return round2(value).toFixed(digits).replace(/\.0+$/, '').replace(/(\.\d)0$/, '$1')
}

export function rosterFor(groupId: string): typeof initialStudents {
  return initialStudents.filter((student) => student.group === groupId && student.status !== 'closed')
}

export type SubjectResult = {
  subjectId: string
  average: number
  coefficient: number
  examCount: number
  absences: number
}

export type StudentResult = {
  student: typeof initialStudents[number]
  subjects: SubjectResult[]
  average: number
  rank: number
  classSize: number
  absences: number
}

export function calculateResults(params: {
  students: typeof initialStudents
  exams: Exam[]
  sheets: Record<string, GradeSheet>
  coefficients: CoefficientRow[]
  term?: Term | null
  groupId?: string | null
  subjectId?: string | null
}): StudentResult[] {
  const scoped = params.exams.filter((exam) =>
    (!params.term || exam.term === params.term)
    && (!params.groupId || exam.groupId === params.groupId)
    && (!params.subjectId || exam.subjectId === params.subjectId))

  const subjectIds = subjects.filter((subject) => scoped.some((exam) => exam.subjectId === subject.id)).map((subject) => subject.id)

  const results: StudentResult[] = params.students.map((student) => {
    const subjectResults: SubjectResult[] = []
    let weightedSum = 0
    let weightSum = 0
    let absences = 0

    for (const subjectId of subjectIds) {
      const subjectExams = scoped.filter((exam) => exam.subjectId === subjectId)
      let sum = 0
      let examWeight = 0
      let examCount = 0
      let subjectAbsences = 0
      for (const exam of subjectExams) {
        const cell = params.sheets[exam.id]?.[student.id]
        if (!cell) continue
        if (cell.absent) {
          subjectAbsences += 1
          sum += 0
          examWeight += exam.coefficient
          examCount += 1
          continue
        }
        if (cell.value === null) continue
        sum += normalizedGrade(cell, exam.maxScore)! * exam.coefficient
        examWeight += exam.coefficient
        examCount += 1
      }
      if (!examWeight) continue
      const coefficient = coefficientFor(student.level, groupTrack(student.group), subjectId, params.coefficients)
      const average = sum / examWeight
      subjectResults.push({ subjectId, average, coefficient, examCount, absences: subjectAbsences })
      weightedSum += average * coefficient
      weightSum += coefficient
      absences += subjectAbsences
    }

    return {
      student,
      subjects: subjectResults,
      average: weightSum ? weightedSum / weightSum : 0,
      rank: 0,
      classSize: 0,
      absences,
    }
  })

  const ranked = results.filter((result) => result.subjects.length > 0)
  const sorted = [...ranked].sort((a, b) => b.average - a.average
    || a.student.arabicName.localeCompare(b.student.arabicName, 'ar'))
  let rank = 0
  let previous = Number.NaN
  sorted.forEach((result, index) => {
    const average = round2(result.average)
    if (average !== previous) { rank = index + 1; previous = average }
    result.rank = rank
    result.classSize = sorted.length
  })
  results.forEach((result) => { if (!result.rank) result.classSize = sorted.length })
  return results
}

export type SubjectStat = {
  subjectId: string
  coefficient: number
  average: number
  highest: number
  lowest: number
  passRate: number
  count: number
}

export type ClassStats = {
  average: number
  highest: number
  lowest: number
  passRate: number
  count: number
  subjects: SubjectStat[]
}

export function classStatistics(results: StudentResult[]): ClassStats {
  const ranked = results.filter((result) => result.rank > 0)
  const averages = ranked.map((result) => result.average)
  const subjectIds = [...new Set(ranked.flatMap((result) => result.subjects.map((subject) => subject.subjectId)))]
  const subjectsStats = subjectIds.map((subjectId) => {
    const values = ranked
      .map((result) => result.subjects.find((subject) => subject.subjectId === subjectId)?.average)
      .filter((value): value is number => value !== undefined)
    return {
      subjectId,
      coefficient: ranked.find((result) => result.subjects.some((subject) => subject.subjectId === subjectId))
        ?.subjects.find((subject) => subject.subjectId === subjectId)?.coefficient ?? 0,
      average: values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0,
      highest: values.length ? Math.max(...values) : 0,
      lowest: values.length ? Math.min(...values) : 0,
      passRate: values.length ? values.filter((value) => value >= 10).length / values.length * 100 : 0,
      count: values.length,
    }
  })
  return {
    average: averages.length ? averages.reduce((sum, value) => sum + value, 0) / averages.length : 0,
    highest: averages.length ? Math.max(...averages) : 0,
    lowest: averages.length ? Math.min(...averages) : 0,
    passRate: averages.length ? averages.filter((value) => value >= 10).length / averages.length * 100 : 0,
    count: averages.length,
    subjects: subjectsStats,
  }
}

export type TermResult = { term: Term; average: number | null; rank: number | null; classSize: number }
export type YearResult = {
  student: typeof initialStudents[number]
  terms: TermResult[]
  yearAverage: number | null
  rank: number
  classSize: number
}

export function calculateYearResults(params: {
  students: typeof initialStudents
  exams: Exam[]
  sheets: Record<string, GradeSheet>
  coefficients: CoefficientRow[]
  groupId?: string | null
  subjectId?: string | null
}): YearResult[] {
  const termResults = TERMS.map((term) => ({
    term,
    results: calculateResults({ ...params, term }),
  }))
  const rows: YearResult[] = params.students.map((student) => {
    const terms: TermResult[] = termResults.map(({ term, results }) => {
      const result = results.find((item) => item.student.id === student.id)
      return {
        term,
        average: result?.rank ? result.average : null,
        rank: result?.rank ?? null,
        classSize: result?.classSize ?? 0,
      }
    })
    const valid = terms.filter((item) => item.average !== null) as { term: Term; average: number }[]
    return {
      student,
      terms,
      yearAverage: valid.length ? valid.reduce((sum, item) => sum + item.average, 0) / valid.length : null,
      rank: 0,
      classSize: 0,
    }
  })
  const withAverage = rows.filter((row) => row.yearAverage !== null)
  const sorted = [...withAverage].sort((a, b) => b.yearAverage! - a.yearAverage!
    || a.student.arabicName.localeCompare(b.student.arabicName, 'ar'))
  let rank = 0
  let previous = Number.NaN
  sorted.forEach((row, index) => {
    const average = round2(row.yearAverage!)
    if (average !== previous) { rank = index + 1; previous = average }
    row.rank = rank
    row.classSize = sorted.length
  })
  rows.forEach((row) => { if (!row.rank) row.classSize = sorted.length })
  return rows
}
