import { useState } from 'react'
import {
  initialCoefficients, initialExams, initialGradeSheets, initialRemarks,
  type CoefficientRow, type Exam, type GradeCell, type GradeSheet,
} from './examData'

export type NewExam = Omit<Exam, 'id' | 'locked'>

export function useExamStore() {
  const [exams, setExams] = useState<Exam[]>(initialExams)
  const [sheets, setSheets] = useState<Record<string, GradeSheet>>(initialGradeSheets)
  const [coefficients, setCoefficients] = useState<CoefficientRow[]>(initialCoefficients)
  const [remarks, setRemarks] = useState<Record<string, string>>(initialRemarks)

  function createExam(input: NewExam): Exam {
    const exam: Exam = { ...input, id: `ex-${crypto.randomUUID()}`, locked: false }
    setExams((current) => [...current, exam])
    return exam
  }

  function setGrade(examId: string, studentId: string, cell: GradeCell): boolean {
    const exam = exams.find((item) => item.id === examId)
    if (!exam || exam.locked) return false
    setSheets((current) => ({
      ...current,
      [examId]: { ...(current[examId] ?? {}), [studentId]: cell },
    }))
    return true
  }

  function clearGrade(examId: string, studentId: string): boolean {
    const exam = exams.find((item) => item.id === examId)
    if (!exam || exam.locked) return false
    setSheets((current) => {
      const next = { ...(current[examId] ?? {}) }
      delete next[studentId]
      return { ...current, [examId]: next }
    })
    return true
  }

  function clearExamGrades(examId: string) {
    setSheets((current) => ({ ...current, [examId]: {} }))
  }

  function setLock(examId: string, locked: boolean) {
    setExams((current) => current.map((exam) => exam.id === examId ? { ...exam, locked } : exam))
  }

  function deleteExam(examId: string) {
    setExams((current) => current.filter((exam) => exam.id !== examId))
    setSheets((current) => {
      const next = { ...current }
      delete next[examId]
      return next
    })
  }

  function setCoefficient(level: string, track: CoefficientRow['track'], subjectId: string, value: number) {
    setCoefficients((current) => {
      const exists = current.some((row) => row.level === level && row.track === track && row.subjectId === subjectId)
      const updated = exists
        ? current.map((row) => row.level === level && row.track === track && row.subjectId === subjectId ? { ...row, coefficient: value } : row)
        : [...current, { level, track, subjectId, coefficient: value }]
      return updated.filter((row) => row.coefficient > 0)
    })
  }

  function setRemark(key: string, text: string) {
    setRemarks((current) => ({ ...current, [key]: text }))
  }

  return {
    exams, sheets, coefficients, remarks,
    createExam, setGrade, clearGrade, clearExamGrades, setLock, deleteExam, setCoefficient, setRemark,
  }
}

export type ExamStore = ReturnType<typeof useExamStore>
