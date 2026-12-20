import { groupTrack, type Track } from './examData'
import { groups, initialStudents, rooms, teachers, type Student } from './schoolData'

export type ClassStatus = 'active' | 'archived'

export type ClassRecord = {
  id: string
  code: string
  level: string
  track: Track
  capacity: number
  roomId: string
  homeroomTeacherId: string
  academicYear: string
  status: ClassStatus
}

export const ACADEMIC_YEAR = '2024 / 2025'
export const LEVELS = ['4AP', '5AP', '2AM', '1AS', '3AS'] as const

/** Seeded from the same group data used by the rest of the app/backend model. */
export const initialClasses: ClassRecord[] = groups.map((group, index) => ({
  id: group.id,
  code: group.id,
  level: group.level,
  track: groupTrack(group.id),
  capacity: group.capacity,
  roomId: rooms[index % rooms.length]?.id ?? rooms[0].id,
  homeroomTeacherId: teachers[index % teachers.length]?.id ?? teachers[0].id,
  academicYear: ACADEMIC_YEAR,
  status: 'active',
}))

export function classStudents(classId: string, students: Student[] = initialStudents): Student[] {
  return students.filter((student) => student.group === classId)
}

export function occupiedSeats(classId: string, students: Student[] = initialStudents): number {
  return classStudents(classId, students).length
}

export function availableSeats(classRecord: ClassRecord, students: Student[] = initialStudents): number {
  return Math.max(0, classRecord.capacity - occupiedSeats(classRecord.id, students))
}
