import { FormEvent, useMemo, useState, type ReactNode } from 'react'
import {
  Archive, Building2, Check, Edit3, Plus, RotateCcw,
  Search, Trash2, Users, X,
} from 'lucide-react'
import { Button, ConfirmDialog, StatusBadge } from './components'
import type { AcademicTranslation } from './academicI18n'
import type { Locale } from './i18n'
import { groups } from './schoolData'
import {
  createLevel, createRoom, createStaff, createSubject, createTeacher, createTrack,
  deleteLevel, deleteRoom, deleteSubject, deleteTeacher, deleteTrack,
  setStaffActive, updateLevel, updateRoom, updateStaff, updateSubject, updateTeacher, updateTrack,
  useStructureStore,
  type LevelInput, type LevelRecord, type RoomInput, type RoomRecord, type StaffInput,
  type StaffRecord, type StructureError, type SubjectInput, type SubjectRecord, type TeacherInput,
  type TeacherRecord, type TrackInput, type TrackRecord,
} from './structureStore'

type StructureTab = 'levels' | 'tracks' | 'subjects' | 'rooms'

function errorText(t: AcademicTranslation, error: StructureError): string {
  if (error === 'duplicate') return t.duplicateCode
  if (error === 'invalid-capacity') return t.capacityInvalid
  if (error === 'invalid-phone') return t.invalidPhone
  if (error === 'in-use') return t.inUseError
  return t.required
}

function EntityModal({ title, saveLabel, cancelLabel, onClose, onSubmit, children }: {
  title: string
  saveLabel: string
  cancelLabel: string
  onClose: () => void
  onSubmit: (event: FormEvent) => void
  children: ReactNode
}) {
  return <div className="academic-modal-backdrop"><form className="academic-modal entity-modal" onSubmit={onSubmit}>
    <header><div><h2>{title}</h2></div><button type="button" onClick={onClose} aria-label={cancelLabel}><X size={19} /></button></header>
    <div className="student-form-body">{children}</div>
    <footer><Button type="button" variant="secondary" onClick={onClose}>{cancelLabel}</Button><Button type="submit">{saveLabel}</Button></footer>
  </form></div>
}

export function AcademicStructureView({ t }: { t: AcademicTranslation }) {
  const state = useStructureStore()
  const [tab, setTab] = useState<StructureTab>('levels')
  const [toast, setToast] = useState('')
  const [deleting, setDeleting] = useState<{ kind: StructureTab; id: string; label: string } | null>(null)
  const [levelForm, setLevelForm] = useState<LevelRecord | 'new' | null>(null)
  const [trackForm, setTrackForm] = useState<TrackRecord | 'new' | null>(null)
  const [subjectForm, setSubjectForm] = useState<SubjectRecord | 'new' | null>(null)
  const [roomForm, setRoomForm] = useState<RoomRecord | 'new' | null>(null)

  const tabs: { id: StructureTab; label: string; count: number }[] = [
    { id: 'levels', label: t.levels, count: state.levels.length },
    { id: 'tracks', label: t.tracks, count: state.tracks.length },
    { id: 'subjects', label: t.subjects, count: state.subjects.length },
    { id: 'rooms', label: t.rooms, count: state.rooms.length },
  ]

  function confirmDelete() {
    if (!deleting) return
    const result = deleting.kind === 'levels' ? deleteLevel(deleting.id)
      : deleting.kind === 'tracks' ? deleteTrack(deleting.id)
        : deleting.kind === 'subjects' ? deleteSubject(deleting.id)
          : deleteRoom(deleting.id)
    setDeleting(null)
    setToast(result.ok ? t.structureDeleted : errorText(t, result.error))
  }

  return <div className="structure-layout">
    <section className="academic-panel year-panel">
      <header className="panel-title"><div><h2>{t.academicYears}</h2><p>2024 / 2025</p></div></header>
      <div className="year-card">
        <div className="year-main"><span><Building2 size={21} /></span><div><strong dir="ltr">2024 / 2025</strong><small>08/09/2024 — 30/06/2025</small></div><StatusBadge tone="success">{t.current}</StatusBadge></div>
        <div className="term-grid">
          <div><strong>{t.firstTerm}</strong><small dir="ltr">08/09 — 19/12</small></div>
          <div><strong>{t.secondTerm}</strong><small dir="ltr">05/01 — 20/03</small></div>
          <div><strong>{t.thirdTerm}</strong><small dir="ltr">06/04 — 30/06</small></div>
        </div>
      </div>
    </section>

    <section className="academic-panel structure-panel">
      <header className="panel-title">
        <div><h2>{t.levelsTracksSubjects}</h2><p>{t.curriculumHint}</p></div>
        <Button icon={<Plus size={15} />} onClick={() => {
          if (tab === 'levels') setLevelForm('new')
          else if (tab === 'tracks') setTrackForm('new')
          else if (tab === 'subjects') setSubjectForm('new')
          else setRoomForm('new')
        }}>{t.add}</Button>
      </header>
      <div className="structure-subtabs" role="tablist">
        {tabs.map((item) => <button key={item.id} role="tab" aria-selected={tab === item.id} className={tab === item.id ? 'active' : ''} onClick={() => setTab(item.id)}>{item.label}<b>{item.count}</b></button>)}
      </div>
      {toast && <div className="academic-toast structure-toast"><Check size={17} /><span>{toast}</span><button onClick={() => setToast('')} aria-label={t.cancel}><X size={15} /></button></div>}

      {tab === 'levels' && <div className="academic-table-scroll"><table className="academic-table entity-table">
        <thead><tr><th>{t.levelCode}</th><th>{t.levelName}</th><th>{t.levelStage}</th><th>{t.tracks}</th><th>{t.actions}</th></tr></thead>
        <tbody>{state.levels.map((level) => <tr key={level.id}>
          <td><b dir="ltr">{level.code}</b></td>
          <td>{level.name}</td>
          <td><StatusBadge tone="success">{t[level.stage]}</StatusBadge></td>
          <td>{state.tracks.filter((track) => track.levelId === level.id).length}</td>
          <td><div className="row-actions">
            <button title={t.edit} aria-label={t.edit} onClick={() => setLevelForm(level)}><Edit3 size={15} /></button>
            <button title={t.deleteEntity} aria-label={t.deleteEntity} onClick={() => setDeleting({ kind: 'levels', id: level.id, label: level.code })}><Trash2 size={15} /></button>
          </div></td>
        </tr>)}</tbody>
      </table>{!state.levels.length && <p className="entity-empty">{t.noStructureItems}</p>}</div>}

      {tab === 'tracks' && <div className="academic-table-scroll"><table className="academic-table entity-table">
        <thead><tr><th>{t.trackCode}</th><th>{t.trackName}</th><th>{t.level}</th><th>{t.actions}</th></tr></thead>
        <tbody>{state.tracks.map((track) => <tr key={track.id}>
          <td><b dir="ltr">{track.code}</b></td>
          <td>{track.name}</td>
          <td>{state.levels.find((level) => level.id === track.levelId)?.code ?? '—'}</td>
          <td><div className="row-actions">
            <button title={t.edit} aria-label={t.edit} onClick={() => setTrackForm(track)}><Edit3 size={15} /></button>
            <button title={t.deleteEntity} aria-label={t.deleteEntity} onClick={() => setDeleting({ kind: 'tracks', id: track.id, label: track.code })}><Trash2 size={15} /></button>
          </div></td>
        </tr>)}</tbody>
      </table>{!state.tracks.length && <p className="entity-empty">{t.noStructureItems}</p>}</div>}

      {tab === 'subjects' && <div className="academic-table-scroll"><table className="academic-table entity-table">
        <thead><tr><th>{t.subjectCode}</th><th>{t.subjectName}</th><th>{t.teachers}</th><th>{t.actions}</th></tr></thead>
        <tbody>{state.subjects.map((subject) => <tr key={subject.id}>
          <td><b dir="ltr">{subject.code}</b></td>
          <td>{subject.name}</td>
          <td>{state.teachers.filter((teacher) => teacher.subjectIds.includes(subject.id)).length}</td>
          <td><div className="row-actions">
            <button title={t.edit} aria-label={t.edit} onClick={() => setSubjectForm(subject)}><Edit3 size={15} /></button>
            <button title={t.deleteEntity} aria-label={t.deleteEntity} onClick={() => setDeleting({ kind: 'subjects', id: subject.id, label: subject.code })}><Trash2 size={15} /></button>
          </div></td>
        </tr>)}</tbody>
      </table>{!state.subjects.length && <p className="entity-empty">{t.noStructureItems}</p>}</div>}

      {tab === 'rooms' && <div className="academic-table-scroll"><table className="academic-table entity-table">
        <thead><tr><th>{t.room}</th><th>{t.roomType}</th><th>{t.capacity}</th><th>{t.actions}</th></tr></thead>
        <tbody>{state.rooms.map((room) => <tr key={room.id}>
          <td><b dir="ltr">{room.name}</b></td>
          <td>{room.type === 'standard' ? t.standard : room.type === 'laboratory' ? t.laboratory : t.computerRoom}</td>
          <td>{room.capacity}</td>
          <td><div className="row-actions">
            <button title={t.edit} aria-label={t.edit} onClick={() => setRoomForm(room)}><Edit3 size={15} /></button>
            <button title={t.deleteEntity} aria-label={t.deleteEntity} onClick={() => setDeleting({ kind: 'rooms', id: room.id, label: room.name })}><Trash2 size={15} /></button>
          </div></td>
        </tr>)}</tbody>
      </table>{!state.rooms.length && <p className="entity-empty">{t.noStructureItems}</p>}</div>}
    </section>

    <section className="academic-panel class-summary-panel">
      <header className="panel-title"><div><h2>{t.groups}</h2><p>{state.levels.length} {t.levels} · {t.manageClassesHint}</p></div></header>
      <div className="group-cards">{state.tracks.slice(0, 3).map((track) => {
        const level = state.levels.find((item) => item.id === track.levelId)
        const related = groups.filter((group) => group.level === level?.code)
        return <article className="group-card" key={track.id}><header><span><Users size={17} /></span><div><strong>{track.name}</strong><small>{level?.name ?? '—'}</small></div><b>{related.length}</b></header></article>
      })}{!state.tracks.length && <p className="entity-empty">{t.noStructureItems}</p>}</div>
    </section>

    {levelForm && <LevelForm record={levelForm === 'new' ? undefined : levelForm} t={t} onClose={() => setLevelForm(null)} onDone={() => { setLevelForm(null); setToast(t.structureSaved) }} onError={setToast} />}
    {trackForm && <TrackForm levels={state.levels} record={trackForm === 'new' ? undefined : trackForm} t={t} onClose={() => setTrackForm(null)} onDone={() => { setTrackForm(null); setToast(t.structureSaved) }} onError={setToast} />}
    {subjectForm && <SubjectForm record={subjectForm === 'new' ? undefined : subjectForm} t={t} onClose={() => setSubjectForm(null)} onDone={() => { setSubjectForm(null); setToast(t.structureSaved) }} onError={setToast} />}
    {roomForm && <RoomForm record={roomForm === 'new' ? undefined : roomForm} t={t} onClose={() => setRoomForm(null)} onDone={() => { setRoomForm(null); setToast(t.structureSaved) }} onError={setToast} />}

    <ConfirmDialog open={Boolean(deleting)} title={`${t.deleteEntityTitle} ${deleting?.label ?? ''}`} confirmLabel={t.deleteEntity} cancelLabel={t.cancel} onConfirm={confirmDelete} onCancel={() => setDeleting(null)} />
  </div>
}

function LevelForm({ record, t, onClose, onDone, onError }: {
  record?: LevelRecord; t: AcademicTranslation; onClose: () => void; onDone: () => void; onError: (message: string) => void
}) {
  const [form, setForm] = useState<LevelInput>({ code: record?.code ?? '', name: record?.name ?? '', stage: record?.stage ?? 'primary' })
  function submit(event: FormEvent) {
    event.preventDefault()
    const result = record ? updateLevel(record.id, form) : createLevel(form)
    if (result.ok) onDone()
    else onError(errorText(t, result.error))
  }
  return <EntityModal title={record ? t.editLevel : t.newLevel} saveLabel={t.save} cancelLabel={t.cancel} onClose={onClose} onSubmit={submit}>
    <div className="form-grid two">
      <label className="academic-field"><span>{t.levelCode}</span><input value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} dir="ltr" /></label>
      <label className="academic-field"><span>{t.levelName}</span><input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
      <label className="academic-field"><span>{t.levelStage}</span><select value={form.stage} onChange={(event) => setForm({ ...form, stage: event.target.value as LevelInput['stage'] })}><option value="primary">{t.primary}</option><option value="middle">{t.middle}</option><option value="secondary">{t.secondary}</option></select></label>
    </div>
  </EntityModal>
}

function TrackForm({ levels, record, t, onClose, onDone, onError }: {
  levels: LevelRecord[]; record?: TrackRecord; t: AcademicTranslation; onClose: () => void; onDone: () => void; onError: (message: string) => void
}) {
  const [form, setForm] = useState<TrackInput>({ levelId: record?.levelId ?? levels[0]?.id ?? '', code: record?.code ?? '', name: record?.name ?? '' })
  function submit(event: FormEvent) {
    event.preventDefault()
    const result = record ? updateTrack(record.id, form) : createTrack(form)
    if (result.ok) onDone()
    else onError(errorText(t, result.error))
  }
  return <EntityModal title={record ? t.editTrack : t.newTrack} saveLabel={t.save} cancelLabel={t.cancel} onClose={onClose} onSubmit={submit}>
    <div className="form-grid two">
      <label className="academic-field"><span>{t.level}</span><select value={form.levelId} onChange={(event) => setForm({ ...form, levelId: event.target.value })}>{levels.map((level) => <option key={level.id} value={level.id}>{level.code} · {level.name}</option>)}</select></label>
      <label className="academic-field"><span>{t.trackCode}</span><input value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} dir="ltr" /></label>
      <label className="academic-field"><span>{t.trackName}</span><input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
    </div>
  </EntityModal>
}

function SubjectForm({ record, t, onClose, onDone, onError }: {
  record?: SubjectRecord; t: AcademicTranslation; onClose: () => void; onDone: () => void; onError: (message: string) => void
}) {
  const [form, setForm] = useState<SubjectInput>({ code: record?.code ?? '', name: record?.name ?? '' })
  function submit(event: FormEvent) {
    event.preventDefault()
    const result = record ? updateSubject(record.id, form) : createSubject(form)
    if (result.ok) onDone()
    else onError(errorText(t, result.error))
  }
  return <EntityModal title={record ? t.editSubject : t.newSubject} saveLabel={t.save} cancelLabel={t.cancel} onClose={onClose} onSubmit={submit}>
    <div className="form-grid two">
      <label className="academic-field"><span>{t.subjectCode}</span><input value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} dir="ltr" /></label>
      <label className="academic-field"><span>{t.subjectName}</span><input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
    </div>
  </EntityModal>
}

function RoomForm({ record, t, onClose, onDone, onError }: {
  record?: RoomRecord; t: AcademicTranslation; onClose: () => void; onDone: () => void; onError: (message: string) => void
}) {
  const [form, setForm] = useState<RoomInput>({ name: record?.name ?? '', type: record?.type ?? 'standard', capacity: record?.capacity ?? 30 })
  function submit(event: FormEvent) {
    event.preventDefault()
    const result = record ? updateRoom(record.id, form) : createRoom(form)
    if (result.ok) onDone()
    else onError(errorText(t, result.error))
  }
  return <EntityModal title={record ? t.editRoom : t.newRoom} saveLabel={t.save} cancelLabel={t.cancel} onClose={onClose} onSubmit={submit}>
    <div className="form-grid two">
      <label className="academic-field"><span>{t.roomName}</span><input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} dir="ltr" /></label>
      <label className="academic-field"><span>{t.roomType}</span><select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value as RoomInput['type'] })}><option value="standard">{t.standard}</option><option value="laboratory">{t.laboratory}</option><option value="computer">{t.computerRoom}</option></select></label>
      <label className="academic-field"><span>{t.capacity}</span><input type="number" min={1} max={500} value={form.capacity} onChange={(event) => setForm({ ...form, capacity: Number(event.target.value) })} /></label>
    </div>
  </EntityModal>
}

export function TeachersView({ t, locale }: { t: AcademicTranslation; locale: Locale }) {
  const state = useStructureStore()
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [form, setForm] = useState<TeacherRecord | 'new' | null>(null)
  const [deleting, setDeleting] = useState<TeacherRecord | null>(null)
  const [toast, setToast] = useState('')

  const filtered = useMemo(() => state.teachers.filter((teacher) => {
    const text = `${teacher.arabicName} ${teacher.latinName} ${teacher.phone}`.toLowerCase()
    return text.includes(query.toLowerCase()) && (!status || (status === 'active' ? teacher.isActive : !teacher.isActive))
  }), [state.teachers, query, status])

  function confirmDelete() {
    if (!deleting) return
    const result = deleteTeacher(deleting.id)
    setDeleting(null)
    setToast(result.ok ? t.teacherDeleted : errorText(t, result.error))
  }

  return <section className="academic-panel staff-panel">
    <header className="panel-title"><div><h2>{t.teachers}</h2><p>{state.teachers.length} {t.teacher}</p></div><Button icon={<Plus size={15} />} onClick={() => setForm('new')}>{t.add}</Button></header>
    <div className="student-filters structure-filters">
      <label className="academic-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t.search} /></label>
      <select value={status} onChange={(event) => setStatus(event.target.value)} aria-label={t.status}><option value="">{t.allStatuses}</option><option value="active">{t.active}</option><option value="inactive">{t.inactiveStaff}</option></select>
    </div>
    {toast && <div className="academic-toast structure-toast"><Check size={17} /><span>{toast}</span><button onClick={() => setToast('')} aria-label={t.cancel}><X size={15} /></button></div>}
    <div className="academic-table-scroll"><table className="academic-table teacher-table">
      <thead><tr><th>{t.teacher}</th><th>{t.phone}</th><th>{t.assignedSubjects}</th><th>{t.assignedGroups}</th><th>{t.status}</th><th>{t.actions}</th></tr></thead>
      <tbody>{filtered.map((teacher) => <tr key={teacher.id}>
        <td><div className="student-cell"><span>{teacher.arabicName.slice(0, 2)}</span><div><strong>{locale === 'ar' ? teacher.arabicName : teacher.latinName}</strong><small>{locale === 'ar' ? teacher.latinName : teacher.arabicName}</small></div></div></td>
        <td dir="ltr">{teacher.phone || '—'}</td>
        <td>{teacher.subjectIds.map((id) => state.subjects.find((subject) => subject.id === id)?.name ?? id).join(' · ') || '—'}</td>
        <td><b className="group-pill">{teacher.groupIds.join(' · ') || '—'}</b></td>
        <td><StatusBadge tone={teacher.isActive ? 'success' : 'danger'}>{teacher.isActive ? t.active : t.inactiveStaff}</StatusBadge></td>
        <td><div className="row-actions">
          <button title={t.edit} aria-label={t.edit} onClick={() => setForm(teacher)}><Edit3 size={15} /></button>
          <button title={t.deleteEntity} aria-label={t.deleteEntity} onClick={() => setDeleting(teacher)}><Trash2 size={15} /></button>
        </div></td>
      </tr>)}</tbody>
    </table>{!filtered.length && <p className="entity-empty">{t.noTeachers}</p>}</div>
    {form && <TeacherForm record={form === 'new' ? undefined : form} t={t} onClose={() => setForm(null)} onDone={() => { setForm(null); setToast(t.teacherSaved) }} onError={setToast} />}
    <ConfirmDialog open={Boolean(deleting)} title={`${t.deleteTeacherTitle} ${deleting?.arabicName ?? ''}`} confirmLabel={t.deleteEntity} cancelLabel={t.cancel} onConfirm={confirmDelete} onCancel={() => setDeleting(null)} />
  </section>
}

function TeacherForm({ record, t, onClose, onDone, onError }: {
  record?: TeacherRecord; t: AcademicTranslation; onClose: () => void; onDone: () => void; onError: (message: string) => void
}) {
  const state = useStructureStore()
  const [form, setForm] = useState<TeacherInput>({
    arabicName: record?.arabicName ?? '',
    latinName: record?.latinName ?? '',
    phone: record?.phone ?? '',
    subjectIds: record?.subjectIds ?? [],
    groupIds: record?.groupIds ?? [],
    isActive: record?.isActive ?? true,
  })
  function toggle(list: string[], id: string): string[] {
    return list.includes(id) ? list.filter((item) => item !== id) : [...list, id]
  }
  function submit(event: FormEvent) {
    event.preventDefault()
    const result = record ? updateTeacher(record.id, form) : createTeacher(form)
    if (result.ok) onDone()
    else onError(errorText(t, result.error))
  }
  return <EntityModal title={record ? t.editTeacher : t.newTeacher} saveLabel={t.save} cancelLabel={t.cancel} onClose={onClose} onSubmit={submit}>
    <div className="form-grid two">
      <label className="academic-field"><span>{t.teacherArabicName}</span><input value={form.arabicName} onChange={(event) => setForm({ ...form, arabicName: event.target.value })} /></label>
      <label className="academic-field"><span>{t.teacherLatinName}</span><input value={form.latinName} onChange={(event) => setForm({ ...form, latinName: event.target.value })} dir="ltr" /></label>
      <label className="academic-field"><span>{t.phone}</span><input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} dir="ltr" placeholder="0550123456" /></label>
      <label className="academic-field"><span>{t.status}</span><select value={form.isActive ? 'active' : 'inactive'} onChange={(event) => setForm({ ...form, isActive: event.target.value === 'active' })}><option value="active">{t.active}</option><option value="inactive">{t.inactiveStaff}</option></select></label>
    </div>
    <div className="entity-check-section"><strong>{t.assignedSubjects}</strong><div className="entity-checks">{state.subjects.map((subject) => <label key={subject.id}><input type="checkbox" checked={form.subjectIds.includes(subject.id)} onChange={() => setForm({ ...form, subjectIds: toggle(form.subjectIds, subject.id) })} />{subject.name}</label>)}</div></div>
    <div className="entity-check-section"><strong>{t.assignedGroups}</strong><div className="entity-checks">{groups.map((group) => <label key={group.id}><input type="checkbox" checked={form.groupIds.includes(group.id)} onChange={() => setForm({ ...form, groupIds: toggle(form.groupIds, group.id) })} />{group.id}</label>)}</div></div>
  </EntityModal>
}

export function StaffView({ t }: { t: AcademicTranslation }) {
  const state = useStructureStore()
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [form, setForm] = useState<StaffRecord | 'new' | null>(null)
  const [statusRequest, setStatusRequest] = useState<StaffRecord | null>(null)
  const [toast, setToast] = useState('')

  const filtered = useMemo(() => state.staff.filter((staff) => {
    const text = `${staff.firstName} ${staff.lastName} ${staff.position} ${staff.phone}`.toLowerCase()
    return text.includes(query.toLowerCase()) && (!status || (status === 'active' ? staff.isActive : !staff.isActive))
  }), [state.staff, query, status])

  function confirmStatus() {
    if (!statusRequest) return
    const result = setStaffActive(statusRequest.id, !statusRequest.isActive)
    setStatusRequest(null)
    setToast(result.ok ? t.staffStatusSaved : errorText(t, result.error))
  }

  return <section className="academic-panel staff-panel">
    <header className="panel-title"><div><h2>{t.staff}</h2><p>{state.staff.length} {t.staff} · {t.staffHint}</p></div><Button icon={<Plus size={15} />} onClick={() => setForm('new')}>{t.newStaff}</Button></header>
    <div className="student-filters structure-filters">
      <label className="academic-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t.search} /></label>
      <select value={status} onChange={(event) => setStatus(event.target.value)} aria-label={t.status}><option value="">{t.allStatuses}</option><option value="active">{t.active}</option><option value="inactive">{t.inactiveStaff}</option></select>
    </div>
    {toast && <div className="academic-toast structure-toast"><Check size={17} /><span>{toast}</span><button onClick={() => setToast('')} aria-label={t.cancel}><X size={15} /></button></div>}
    <div className="academic-table-scroll"><table className="academic-table teacher-table">
      <thead><tr><th>{t.staffName}</th><th>{t.position}</th><th>{t.phone}</th><th>{t.status}</th><th>{t.actions}</th></tr></thead>
      <tbody>{filtered.map((staff) => <tr key={staff.id}>
        <td><div className="student-cell"><span>{staff.firstName.slice(0, 2)}</span><div><strong>{staff.firstName} {staff.lastName}</strong><small dir="ltr">{staff.id}</small></div></div></td>
        <td>{staff.position || '—'}</td>
        <td dir="ltr">{staff.phone || '—'}</td>
        <td><StatusBadge tone={staff.isActive ? 'success' : 'danger'}>{staff.isActive ? t.active : t.inactiveStaff}</StatusBadge></td>
        <td><div className="row-actions">
          <button title={t.edit} aria-label={t.edit} onClick={() => setForm(staff)}><Edit3 size={15} /></button>
          <button title={staff.isActive ? t.deactivate : t.activate} aria-label={staff.isActive ? t.deactivate : t.activate} onClick={() => setStatusRequest(staff)}>{staff.isActive ? <Archive size={15} /> : <RotateCcw size={15} />}</button>
        </div></td>
      </tr>)}</tbody>
    </table>{!filtered.length && <p className="entity-empty">{t.noStaff}</p>}</div>
    {form && <StaffForm record={form === 'new' ? undefined : form} t={t} onClose={() => setForm(null)} onDone={() => { setForm(null); setToast(t.staffSaved) }} onError={setToast} />}
    <ConfirmDialog open={Boolean(statusRequest)} title={statusRequest?.isActive ? t.deactivateStaffTitle : t.activateStaffTitle} confirmLabel={statusRequest?.isActive ? t.deactivate : t.activate} cancelLabel={t.cancel} onConfirm={confirmStatus} onCancel={() => setStatusRequest(null)} />
  </section>
}

function StaffForm({ record, t, onClose, onDone, onError }: {
  record?: StaffRecord; t: AcademicTranslation; onClose: () => void; onDone: () => void; onError: (message: string) => void
}) {
  const [form, setForm] = useState<StaffInput>({
    firstName: record?.firstName ?? '',
    lastName: record?.lastName ?? '',
    position: record?.position ?? '',
    phone: record?.phone ?? '',
    isActive: record?.isActive ?? true,
  })
  function submit(event: FormEvent) {
    event.preventDefault()
    const result = record ? updateStaff(record.id, form) : createStaff(form)
    if (result.ok) onDone()
    else onError(errorText(t, result.error))
  }
  return <EntityModal title={record ? t.editStaff : t.newStaff} saveLabel={t.save} cancelLabel={t.cancel} onClose={onClose} onSubmit={submit}>
    <div className="form-grid two">
      <label className="academic-field"><span>{t.firstName}</span><input value={form.firstName} onChange={(event) => setForm({ ...form, firstName: event.target.value })} /></label>
      <label className="academic-field"><span>{t.lastName}</span><input value={form.lastName} onChange={(event) => setForm({ ...form, lastName: event.target.value })} /></label>
      <label className="academic-field"><span>{t.position}</span><input value={form.position} onChange={(event) => setForm({ ...form, position: event.target.value })} /></label>
      <label className="academic-field"><span>{t.phone}</span><input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} dir="ltr" placeholder="0550123456" /></label>
      <label className="academic-field"><span>{t.status}</span><select value={form.isActive ? 'active' : 'inactive'} onChange={(event) => setForm({ ...form, isActive: event.target.value === 'active' })}><option value="active">{t.active}</option><option value="inactive">{t.inactiveStaff}</option></select></label>
    </div>
  </EntityModal>
}
