import { createSharedStore } from './sharedStore'
import { initialClasses } from './classesData'
import { teacherScope } from './examData'
import { rooms as seedRooms, subjects as seedSubjects, teachers as seedTeachers } from './schoolData'

/**
 * Demo store for the P2 academic-structure and staff endpoints.
 * It mirrors the payloads documented for /levels, /tracks, /subjects, /rooms,
 * /teachers and /staff. Classes keep their own store (classesStore.ts).
 */

export type Stage = 'primary' | 'middle' | 'secondary'
export type RoomType = 'standard' | 'laboratory' | 'computer'

export type LevelRecord = { id: string; code: string; name: string; stage: Stage }
export type TrackRecord = { id: string; levelId: string; code: string; name: string }
export type SubjectRecord = { id: string; code: string; name: string }
export type RoomRecord = { id: string; name: string; type: RoomType; capacity: number }
export type StaffRecord = {
  id: string
  firstName: string
  lastName: string
  position: string
  phone: string
  isActive: boolean
}
export type TeacherRecord = {
  id: string
  arabicName: string
  latinName: string
  phone: string
  subjectIds: string[]
  groupIds: string[]
  isActive: boolean
}

export type LevelInput = Omit<LevelRecord, 'id'>
export type TrackInput = Omit<TrackRecord, 'id'>
export type SubjectInput = Omit<SubjectRecord, 'id'>
export type RoomInput = Omit<RoomRecord, 'id'>
export type StaffInput = Omit<StaffRecord, 'id'>
export type TeacherInput = Omit<TeacherRecord, 'id'>

export type StructureError = 'required' | 'duplicate' | 'invalid-capacity' | 'invalid-phone' | 'in-use'
export type StructureResult<T> = { ok: true; value: T } | { ok: false; error: StructureError }

type StructureState = {
  levels: LevelRecord[]
  tracks: TrackRecord[]
  subjects: SubjectRecord[]
  rooms: RoomRecord[]
  staff: StaffRecord[]
  teachers: TeacherRecord[]
}

const levelLabels: { code: string; name: string; stage: Stage }[] = [
  { code: '4AP', name: 'السنة الرابعة ابتدائي', stage: 'primary' },
  { code: '5AP', name: 'السنة الخامسة ابتدائي', stage: 'primary' },
  { code: '2AM', name: 'السنة الثانية متوسط', stage: 'middle' },
  { code: '1AS', name: 'السنة الأولى ثانوي', stage: 'secondary' },
  { code: '3AS', name: 'السنة الثالثة ثانوي', stage: 'secondary' },
]

const teacherPhones: Record<string, string> = {
  t1: '0550221406',
  t2: '0661084219',
  t3: '0772183620',
  t4: '0552710944',
}

const initialState: StructureState = {
  levels: levelLabels.map((level, index) => ({
    id: `lvl-${level.code.toLowerCase()}`,
    code: level.code,
    name: level.name,
    stage: level.stage,
  })),
  tracks: [
    { id: 'trk-g-4ap', levelId: 'lvl-4ap', code: 'G', name: 'عام' },
    { id: 'trk-g-2am', levelId: 'lvl-2am', code: 'G', name: 'عام' },
    { id: 'trk-sci-1as', levelId: 'lvl-1as', code: 'SCI', name: 'علوم تجريبية' },
    { id: 'trk-sci-3as', levelId: 'lvl-3as', code: 'SCI', name: 'علوم تجريبية' },
    { id: 'trk-lit-3as', levelId: 'lvl-3as', code: 'LIT', name: 'آداب وفلسفة' },
    { id: 'trk-lng-3as', levelId: 'lvl-3as', code: 'LNG', name: 'لغات أجنبية' },
  ],
  subjects: seedSubjects.map((subject) => ({
    id: subject.id,
    code: subject.id.toUpperCase(),
    name: subject.labels.ar,
  })),
  rooms: seedRooms.map((room) => ({
    id: `room-${room.id.toLowerCase()}`,
    name: room.id,
    type: room.type,
    capacity: room.capacity,
  })),
  staff: [
    { id: 'stf-1', firstName: 'رشيد', lastName: 'بومدين', position: 'أمين عام', phone: '0550110203', isActive: true },
    { id: 'stf-2', firstName: 'ليلى', lastName: 'حداد', position: 'محاسبة', phone: '0661122334', isActive: true },
    { id: 'stf-3', firstName: 'سفيان', lastName: 'زيتوني', position: 'مستشار التربية', phone: '0772233445', isActive: true },
    { id: 'stf-4', firstName: 'أمينة', lastName: 'شريف', position: 'أمينة مكتبة', phone: '0553344556', isActive: false },
  ],
  teachers: seedTeachers.map((teacher) => ({
    id: teacher.id,
    arabicName: teacher.arabicName,
    latinName: teacher.latinName,
    phone: teacherPhones[teacher.id] ?? '',
    subjectIds: [...teacher.subjectIds],
    groupIds: [...(teacherScope[teacher.id]?.groups ?? [])],
    isActive: true,
  })),
}

const store = createSharedStore<StructureState>(initialState, 'edusmart:v1:academic-structure')

const phonePattern = /^0[567]\d{8}$/

function isDuplicate(values: string[], candidate: string, ignoreId?: string): boolean {
  const normalized = candidate.trim().toLowerCase()
  return values.some((value) => value.toLowerCase() === normalized)
}

function fail(error: StructureError): StructureResult<never> {
  return { ok: false, error }
}

export function useStructureStore() {
  return store.useStore()
}

export function createLevel(input: LevelInput): StructureResult<LevelRecord> {
  const code = input.code.trim()
  const name = input.name.trim()
  if (!code || !name) return fail('required')
  if (isDuplicate(store.getSnapshot().levels.map((item) => item.code), code)) return fail('duplicate')
  const value: LevelRecord = { id: `lvl-${crypto.randomUUID()}`, code, name, stage: input.stage }
  store.set((current) => ({ ...current, levels: [...current.levels, value] }))
  return { ok: true, value }
}

export function updateLevel(levelId: string, input: LevelInput): StructureResult<LevelRecord> {
  const code = input.code.trim()
  const name = input.name.trim()
  if (!code || !name) return fail('required')
  const levels = store.getSnapshot().levels
  if (!levels.some((item) => item.id === levelId)) return fail('required')
  if (isDuplicate(levels.filter((item) => item.id !== levelId).map((item) => item.code), code)) return fail('duplicate')
  const value: LevelRecord = { id: levelId, code, name, stage: input.stage }
  store.set((current) => ({
    ...current,
    levels: current.levels.map((item) => item.id === levelId ? value : item),
  }))
  return { ok: true, value }
}

export function deleteLevel(levelId: string): StructureResult<null> {
  const state = store.getSnapshot()
  const level = state.levels.find((item) => item.id === levelId)
  if (!level) return fail('required')
  if (state.tracks.some((track) => track.levelId === levelId)) return fail('in-use')
  if (initialClasses.some((item) => item.level === level.code)) return fail('in-use')
  store.set((current) => ({ ...current, levels: current.levels.filter((item) => item.id !== levelId) }))
  return { ok: true, value: null }
}

export function createTrack(input: TrackInput): StructureResult<TrackRecord> {
  const code = input.code.trim()
  const name = input.name.trim()
  if (!input.levelId || !code || !name) return fail('required')
  if (!store.getSnapshot().levels.some((item) => item.id === input.levelId)) return fail('required')
  if (isDuplicate(store.getSnapshot().tracks.filter((item) => item.levelId === input.levelId).map((item) => item.code), code)) return fail('duplicate')
  const value: TrackRecord = { id: `trk-${crypto.randomUUID()}`, levelId: input.levelId, code, name }
  store.set((current) => ({ ...current, tracks: [...current.tracks, value] }))
  return { ok: true, value }
}

export function updateTrack(trackId: string, input: TrackInput): StructureResult<TrackRecord> {
  const code = input.code.trim()
  const name = input.name.trim()
  if (!input.levelId || !code || !name) return fail('required')
  const tracks = store.getSnapshot().tracks
  if (!tracks.some((item) => item.id === trackId)) return fail('required')
  if (!store.getSnapshot().levels.some((item) => item.id === input.levelId)) return fail('required')
  if (isDuplicate(tracks.filter((item) => item.id !== trackId && item.levelId === input.levelId).map((item) => item.code), code)) return fail('duplicate')
  const value: TrackRecord = { id: trackId, levelId: input.levelId, code, name }
  store.set((current) => ({
    ...current,
    tracks: current.tracks.map((item) => item.id === trackId ? value : item),
  }))
  return { ok: true, value }
}

export function deleteTrack(trackId: string): StructureResult<null> {
  if (!store.getSnapshot().tracks.some((item) => item.id === trackId)) return fail('required')
  store.set((current) => ({ ...current, tracks: current.tracks.filter((item) => item.id !== trackId) }))
  return { ok: true, value: null }
}

export function createSubject(input: SubjectInput): StructureResult<SubjectRecord> {
  const code = input.code.trim()
  const name = input.name.trim()
  if (!code || !name) return fail('required')
  if (isDuplicate(store.getSnapshot().subjects.map((item) => item.code), code)) return fail('duplicate')
  const value: SubjectRecord = { id: `sub-${crypto.randomUUID()}`, code, name }
  store.set((current) => ({ ...current, subjects: [...current.subjects, value] }))
  return { ok: true, value }
}

export function updateSubject(subjectId: string, input: SubjectInput): StructureResult<SubjectRecord> {
  const code = input.code.trim()
  const name = input.name.trim()
  if (!code || !name) return fail('required')
  const subjects = store.getSnapshot().subjects
  if (!subjects.some((item) => item.id === subjectId)) return fail('required')
  if (isDuplicate(subjects.filter((item) => item.id !== subjectId).map((item) => item.code), code)) return fail('duplicate')
  const value: SubjectRecord = { id: subjectId, code, name }
  store.set((current) => ({
    ...current,
    subjects: current.subjects.map((item) => item.id === subjectId ? value : item),
  }))
  return { ok: true, value }
}

export function deleteSubject(subjectId: string): StructureResult<null> {
  if (!store.getSnapshot().subjects.some((item) => item.id === subjectId)) return fail('required')
  store.set((current) => ({
    ...current,
    subjects: current.subjects.filter((item) => item.id !== subjectId),
    teachers: current.teachers.map((teacher) => ({
      ...teacher,
      subjectIds: teacher.subjectIds.filter((id) => id !== subjectId),
    })),
  }))
  return { ok: true, value: null }
}

export function createRoom(input: RoomInput): StructureResult<RoomRecord> {
  const name = input.name.trim()
  if (!name) return fail('required')
  if (!Number.isFinite(input.capacity) || input.capacity <= 0) return fail('invalid-capacity')
  if (isDuplicate(store.getSnapshot().rooms.map((item) => item.name), name)) return fail('duplicate')
  const value: RoomRecord = { id: `room-${crypto.randomUUID()}`, name, type: input.type, capacity: Math.round(input.capacity) }
  store.set((current) => ({ ...current, rooms: [...current.rooms, value] }))
  return { ok: true, value }
}

export function updateRoom(roomId: string, input: RoomInput): StructureResult<RoomRecord> {
  const name = input.name.trim()
  if (!name) return fail('required')
  if (!Number.isFinite(input.capacity) || input.capacity <= 0) return fail('invalid-capacity')
  const rooms = store.getSnapshot().rooms
  if (!rooms.some((item) => item.id === roomId)) return fail('required')
  if (isDuplicate(rooms.filter((item) => item.id !== roomId).map((item) => item.name), name)) return fail('duplicate')
  const value: RoomRecord = { id: roomId, name, type: input.type, capacity: Math.round(input.capacity) }
  store.set((current) => ({
    ...current,
    rooms: current.rooms.map((item) => item.id === roomId ? value : item),
  }))
  return { ok: true, value }
}

export function deleteRoom(roomId: string): StructureResult<null> {
  if (!store.getSnapshot().rooms.some((item) => item.id === roomId)) return fail('required')
  store.set((current) => ({ ...current, rooms: current.rooms.filter((item) => item.id !== roomId) }))
  return { ok: true, value: null }
}

function validateStaff(input: StaffInput): StructureError | null {
  if (!input.firstName.trim() || !input.lastName.trim()) return 'required'
  if (input.phone.trim() && !phonePattern.test(input.phone.trim())) return 'invalid-phone'
  return null
}

export function createStaff(input: StaffInput): StructureResult<StaffRecord> {
  const error = validateStaff(input)
  if (error) return fail(error)
  const value: StaffRecord = {
    id: `stf-${crypto.randomUUID()}`,
    firstName: input.firstName.trim(),
    lastName: input.lastName.trim(),
    position: input.position.trim(),
    phone: input.phone.trim(),
    isActive: input.isActive,
  }
  store.set((current) => ({ ...current, staff: [...current.staff, value] }))
  return { ok: true, value }
}

export function updateStaff(staffId: string, input: StaffInput): StructureResult<StaffRecord> {
  const error = validateStaff(input)
  if (error) return fail(error)
  if (!store.getSnapshot().staff.some((item) => item.id === staffId)) return fail('required')
  const value: StaffRecord = {
    id: staffId,
    firstName: input.firstName.trim(),
    lastName: input.lastName.trim(),
    position: input.position.trim(),
    phone: input.phone.trim(),
    isActive: input.isActive,
  }
  store.set((current) => ({
    ...current,
    staff: current.staff.map((item) => item.id === staffId ? value : item),
  }))
  return { ok: true, value }
}

/** The staff API has no DELETE endpoint; deleting means deactivating (PATCH is_active). */
export function setStaffActive(staffId: string, isActive: boolean): StructureResult<StaffRecord> {
  const staff = store.getSnapshot().staff.find((item) => item.id === staffId)
  if (!staff) return fail('required')
  const value: StaffRecord = { ...staff, isActive }
  store.set((current) => ({
    ...current,
    staff: current.staff.map((item) => item.id === staffId ? value : item),
  }))
  return { ok: true, value }
}

function validateTeacher(input: TeacherInput): StructureError | null {
  if (!input.arabicName.trim() || !input.latinName.trim()) return 'required'
  if (input.phone.trim() && !phonePattern.test(input.phone.trim())) return 'invalid-phone'
  return null
}

export function createTeacher(input: TeacherInput): StructureResult<TeacherRecord> {
  const error = validateTeacher(input)
  if (error) return fail(error)
  const value: TeacherRecord = {
    id: `t-${crypto.randomUUID()}`,
    arabicName: input.arabicName.trim(),
    latinName: input.latinName.trim(),
    phone: input.phone.trim(),
    subjectIds: [...input.subjectIds],
    groupIds: [...input.groupIds],
    isActive: input.isActive,
  }
  store.set((current) => ({ ...current, teachers: [...current.teachers, value] }))
  return { ok: true, value }
}

export function updateTeacher(teacherId: string, input: TeacherInput): StructureResult<TeacherRecord> {
  const error = validateTeacher(input)
  if (error) return fail(error)
  if (!store.getSnapshot().teachers.some((item) => item.id === teacherId)) return fail('required')
  const value: TeacherRecord = {
    id: teacherId,
    arabicName: input.arabicName.trim(),
    latinName: input.latinName.trim(),
    phone: input.phone.trim(),
    subjectIds: [...input.subjectIds],
    groupIds: [...input.groupIds],
    isActive: input.isActive,
  }
  store.set((current) => ({
    ...current,
    teachers: current.teachers.map((item) => item.id === teacherId ? value : item),
  }))
  return { ok: true, value }
}

export function deleteTeacher(teacherId: string): StructureResult<null> {
  if (!store.getSnapshot().teachers.some((item) => item.id === teacherId)) return fail('required')
  store.set((current) => ({ ...current, teachers: current.teachers.filter((item) => item.id !== teacherId) }))
  return { ok: true, value: null }
}
