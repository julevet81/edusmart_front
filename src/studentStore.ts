import { initialStudents, type Student } from './schoolData'
import { createSharedStore } from './sharedStore'
import { removeGuardianLinksForStudent } from './guardianStore'
import { removePortalAccountsForStudent } from './portalAccountsStore'

const store = createSharedStore<Student[]>(initialStudents.map((s) => ({ ...s })), 'edusmart:v1:students')

export function useStudentStore() {
  return store.useStore()
}

export function getStudentsSnapshot() {
  return store.getSnapshot()
}

export function saveStudentRecord(student: Student) {
  store.set((current) => current.some((item) => item.id === student.id)
    ? current.map((item) => item.id === student.id ? student : item)
    : [student, ...current])
  return student
}

export function deleteStudentRecord(studentId: string): boolean {
  const exists = store.getSnapshot().some((student) => student.id === studentId)
  if (!exists) return false
  store.set((current) => current.filter((student) => student.id !== studentId))
  removeGuardianLinksForStudent(studentId)
  removePortalAccountsForStudent(studentId)
  return true
}
