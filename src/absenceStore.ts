import { createSharedStore } from './sharedStore'

/**
 * Justifications for the PATCH /absences/:id/justify endpoint.
 * Absence rows themselves are derived from submitted attendance sheets;
 * only the justification text needs to survive a reload.
 */
export type AbsenceJustification = {
  lessonId: string
  studentId: string
  text: string
  justifiedAt: string
}

type JustificationState = Record<string, AbsenceJustification>

const store = createSharedStore<JustificationState>({}, 'edusmart:v1:absence-justifications')

export function absenceKey(lessonId: string, studentId: string): string {
  return `${lessonId}:${studentId}`
}

export function useAbsenceJustifications() {
  return store.useStore()
}

export function justifyAbsence(lessonId: string, studentId: string, text: string): boolean {
  const value = text.trim()
  if (!value) return false
  const key = absenceKey(lessonId, studentId)
  store.set((current) => ({
    ...current,
    [key]: { lessonId, studentId, text: value, justifiedAt: new Date().toISOString() },
  }))
  return true
}

export function clearJustification(lessonId: string, studentId: string) {
  const key = absenceKey(lessonId, studentId)
  if (!store.getSnapshot()[key]) return
  store.set((current) => {
    const next = { ...current }
    delete next[key]
    return next
  })
}
