import type { Locale } from './i18n'
import { createSharedStore } from './sharedStore'

export type GuardianRelation = 'father' | 'mother' | 'other'

export type Guardian = {
  id: string
  name: Record<Locale, string>
  relation: GuardianRelation
  phone: string
  email?: string
}

export type GuardianLink = {
  id: string
  guardianId: string
  studentId: string
  primary: boolean
  financial: boolean
}

export type GuardianInput = {
  name: Record<Locale, string>
  relation: GuardianRelation
  phone: string
  email?: string
}

export type GuardianLinkInput = {
  guardianId: string
  studentId: string
  primary: boolean
  financial: boolean
}

export type GuardianError = 'name-required' | 'phone-invalid' | 'email-invalid'

export type GuardianResult =
  | { ok: true; guardian: Guardian }
  | { ok: false; error: GuardianError }

type GuardianState = { guardians: Guardian[]; links: GuardianLink[] }

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const initialState: GuardianState = {
  guardians: [
    {
      id: 'g-1',
      name: { ar: 'عبد القادر بن علي', fr: 'Abdelkader Benali', en: 'Abdelkader Benali' },
      relation: 'father',
      phone: '0550123456',
      email: 'abdelkader.benali@edusmart.dz',
    },
    {
      id: 'g-2',
      name: { ar: 'نادية بن علي', fr: 'Nadia Benali', en: 'Nadia Benali' },
      relation: 'mother',
      phone: '0661987654',
      email: 'nadia.benali@edusmart.dz',
    },
    {
      id: 'g-3',
      name: { ar: 'سميرة بلقاسم', fr: 'Samira Belkacem', en: 'Samira Belkacem' },
      relation: 'mother',
      phone: '0550778899',
      email: 'samira.belkacem@edusmart.dz',
    },
  ],
  links: [
    { id: 'gl-1', guardianId: 'g-1', studentId: '1', primary: true, financial: true },
    { id: 'gl-2', guardianId: 'g-2', studentId: '1', primary: false, financial: false },
    { id: 'gl-3', guardianId: 'g-3', studentId: '2', primary: true, financial: true },
    { id: 'gl-4', guardianId: 'g-3', studentId: '14', primary: true, financial: true },
  ],
}

const store = createSharedStore<GuardianState>(initialState, 'edusmart:v1:guardians')

function validate(input: GuardianInput): GuardianError | null {
  if (!input.name.ar.trim() && !input.name.fr.trim() && !input.name.en.trim()) return 'name-required'
  if (!/^0[567]\d{8}$/.test(input.phone)) return 'phone-invalid'
  if (input.email?.trim() && !emailPattern.test(input.email.trim())) return 'email-invalid'
  return null
}

function fallbackName(value: Record<Locale, string>): Record<Locale, string> {
  const primary = value.ar.trim() || value.fr.trim() || value.en.trim()
  return { ar: value.ar.trim() || primary, fr: value.fr.trim() || primary, en: value.en.trim() || primary }
}

export function createGuardian(input: GuardianInput): GuardianResult {
  const error = validate(input)
  if (error) return { ok: false, error }
  const guardian: Guardian = {
    id: `g-${crypto.randomUUID()}`,
    name: fallbackName(input.name),
    relation: input.relation,
    phone: input.phone,
    email: input.email?.trim() || undefined,
  }
  store.set((current) => ({ ...current, guardians: [...current.guardians, guardian] }))
  return { ok: true, guardian }
}

export function updateGuardian(guardianId: string, input: GuardianInput): GuardianResult {
  const error = validate(input)
  if (error) return { ok: false, error }
  const existing = store.getSnapshot().guardians.find((guardian) => guardian.id === guardianId)
  if (!existing) return { ok: false, error: 'name-required' }
  const guardian: Guardian = {
    ...existing,
    name: fallbackName(input.name),
    relation: input.relation,
    phone: input.phone,
    email: input.email?.trim() || undefined,
  }
  store.set((current) => ({
    ...current,
    guardians: current.guardians.map((item) => item.id === guardianId ? guardian : item),
  }))
  return { ok: true, guardian }
}

export function deleteGuardian(guardianId: string): boolean {
  const exists = store.getSnapshot().guardians.some((guardian) => guardian.id === guardianId)
  if (!exists) return false
  store.set((current) => ({
    guardians: current.guardians.filter((guardian) => guardian.id !== guardianId),
    links: current.links.filter((link) => link.guardianId !== guardianId),
  }))
  return true
}

export function linkGuardian(input: GuardianLinkInput): boolean {
  const state = store.getSnapshot()
  if (!state.guardians.some((guardian) => guardian.id === input.guardianId)) return false
  const existing = state.links.find((link) => link.guardianId === input.guardianId && link.studentId === input.studentId)
  store.set((current) => {
    const links = input.primary
      ? current.links.map((link) => link.studentId === input.studentId ? { ...link, primary: false } : link)
      : current.links.slice()
    if (existing) {
      return {
        ...current,
        links: links.map((link) => link.id === existing.id ? { ...link, primary: input.primary, financial: input.financial } : link),
      }
    }
    return {
      ...current,
      links: [...links, { id: `gl-${crypto.randomUUID()}`, ...input }],
    }
  })
  return true
}

export function unlinkGuardian(guardianId: string, studentId: string): boolean {
  const exists = store.getSnapshot().links.some((link) => link.guardianId === guardianId && link.studentId === studentId)
  if (!exists) return false
  store.set((current) => ({
    ...current,
    links: current.links.filter((link) => !(link.guardianId === guardianId && link.studentId === studentId)),
  }))
  return true
}

export function removeGuardianLinksForStudent(studentId: string) {
  store.set((current) => ({
    ...current,
    links: current.links.filter((link) => link.studentId !== studentId),
  }))
}

export function useGuardianStore() {
  return store.useStore()
}
