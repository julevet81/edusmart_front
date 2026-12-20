import type { Term } from './examData'
import { createSharedStore } from './sharedStore'

export type TermRemarks = Partial<Record<Term, string>>
export type StudentRemarks = Record<string, TermRemarks>

const store = createSharedStore<StudentRemarks>({
  '1': {
    1: 'تلميذ منتظم ومجتهد، يشارك بفعالية في الأنشطة الصفية.',
  },
}, 'edusmart:v1:term-remarks')

export function setTermRemark(studentId: string, term: Term, remark: string) {
  const text = remark.trim()
  store.set((current) => {
    const existing = current[studentId] ?? {}
    const next: TermRemarks = { ...existing }
    if (text) next[term] = text
    else delete next[term]
    return { ...current, [studentId]: next }
  })
}

export function useTermRemarks() {
  return store.useStore()
}
