import { useState } from 'react'
import { availableSeats, initialClasses, occupiedSeats, type ClassRecord, type ClassStatus } from './classesData'
import { initialStudents, type Student } from './schoolData'
import type { Track } from './examData'

export type ClassInput = Omit<ClassRecord, 'id'>
export type SaveResult = { ok: boolean; reason?: 'duplicate' | 'capacity' }
export type MoveResult = { ok: boolean; reason?: 'same' | 'missing' | 'full' | 'closed' }

export function useClassesStore() {
  const [classes, setClasses] = useState<ClassRecord[]>(initialClasses)
  const [students, setStudents] = useState<Student[]>(initialStudents)

  function duplicateCode(code: string, ignoreId?: string): boolean {
    const next = code.trim().toLowerCase()
    return classes.some((item) => item.id !== ignoreId && item.code.toLowerCase() === next)
  }

  function createClass(input: ClassInput): SaveResult {
    if (duplicateCode(input.code)) return { ok: false, reason: 'duplicate' }
    const record: ClassRecord = { ...input, id: `class-${crypto.randomUUID()}` }
    setClasses((current) => [...current, record])
    return { ok: true }
  }

  function updateClass(classId: string, input: ClassInput): SaveResult {
    const current = classes.find((item) => item.id === classId)
    if (!current) return { ok: false }
    if (duplicateCode(input.code, classId)) return { ok: false, reason: 'duplicate' }
    if (input.capacity < occupiedSeats(classId, students)) return { ok: false, reason: 'capacity' }
    setClasses((items) => items.map((item) => item.id === classId ? { ...input, id: classId } : item))
    return { ok: true }
  }

  function setClassStatus(classId: string, status: ClassStatus) {
    setClasses((items) => items.map((item) => item.id === classId ? { ...item, status } : item))
  }

  function moveStudent(studentId: string, targetClassId: string): MoveResult {
    const student = students.find((item) => item.id === studentId)
    const target = classes.find((item) => item.id === targetClassId)
    if (!student || !target) return { ok: false, reason: 'missing' }
    if (student.group === targetClassId) return { ok: false, reason: 'same' }
    if (student.status === 'closed') return { ok: false, reason: 'closed' }
    if (target.status === 'archived' || availableSeats(target, students) <= 0) return { ok: false, reason: 'full' }
    setStudents((current) => current.map((item) => item.id === studentId ? { ...item, group: targetClassId } : item))
    return { ok: true }
  }

  return { classes, students, createClass, updateClass, setClassStatus, moveStudent }
}

export type ClassesStore = ReturnType<typeof useClassesStore>

export function makeClassInput(values: {
  code: string
  level: string
  track: Track
  capacity: number
  roomId: string
  homeroomTeacherId: string
  academicYear: string
  status: ClassStatus
}): ClassInput {
  return {
    code: values.code.trim(),
    level: values.level,
    track: values.track,
    capacity: values.capacity,
    roomId: values.roomId,
    homeroomTeacherId: values.homeroomTeacherId,
    academicYear: values.academicYear,
    status: values.status,
  }
}
