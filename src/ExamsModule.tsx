import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  AlertTriangle, BookOpen, Check, ClipboardList, FileText, GraduationCap, Lock, Plus,
  Printer, Settings2, Table2, Trash2, Unlock, X,
} from 'lucide-react'
import { Button, ConfirmDialog, StatusBadge } from './components'
import type { Locale } from './i18n'
import { groups, subjectName, teacherName, teachers, subjects } from './schoolData'
import {
  TERMS, canManage, classStatistics, coefficientFor, calculateResults, calculateYearResults,
  formatNumber, gradeCount, groupLevel, groupTrack, remarkKey, rosterFor, round2, scopeFor,
  subjectsFor, tracksForLevel, trackLabels,
  type CoefficientRow, type Exam, type GradeSheet, type TeacherScope, type Term, type Track,
} from './examData'
import type { ExamStore } from './examStore'
import { examTranslations, type ExamTranslation } from './examI18n'

type Tab = 'exams' | 'results' | 'report' | 'coefficients'
type GradeDraft = Record<string, { text: string; absent: boolean }>

function termName(term: Term, t: ExamTranslation) {
  return term === 1 ? t.firstTerm : term === 2 ? t.secondTerm : t.thirdTerm
}

function NoticeDialog({ title, message, closeLabel, onClose }: { title: string; message: string; closeLabel: string; onClose: () => void }) {
  return <div className="academic-modal-backdrop"><div className="academic-modal notice-modal">
    <header><div><h2>{title}</h2></div><button onClick={onClose}><X size={19} /></button></header>
    <div className="notice-body"><AlertTriangle size={20} /><p>{message}</p></div>
    <footer><span className="footer-spacer" /><Button onClick={onClose}>{closeLabel}</Button></footer>
  </div></div>
}

export default function ExamsModule({ locale, teacherId, store }: { locale: Locale; teacherId?: string; store: ExamStore }) {
  const t = examTranslations[locale]
  const scope = scopeFor(teacherId)
  const groupOptions = scope ? groups.filter((group) => scope.groups.includes(group.id)) : groups
  const [tab, setTab] = useState<Tab>('exams')
  const [toast, setToast] = useState('')
  const [termFilter, setTermFilter] = useState<Term | ''>('')
  const [groupFilter, setGroupFilter] = useState(groupOptions[0]?.id ?? '')
  const [subjectFilter, setSubjectFilter] = useState('')
  const [creating, setCreating] = useState(false)
  const [gradeExam, setGradeExam] = useState<Exam | null>(null)
  const [draft, setDraft] = useState<GradeDraft>({})
  const [draftError, setDraftError] = useState('')
  const [lockTarget, setLockTarget] = useState<{ exam: Exam; locked: boolean } | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Exam | null>(null)
  const [deleteBlocked, setDeleteBlocked] = useState('')
  const [clearTarget, setClearTarget] = useState<Exam | null>(null)
  const [resultMode, setResultMode] = useState<'term' | 'year'>('term')
  const [resultTerm, setResultTerm] = useState<Term>(1)
  const [reportGroup, setReportGroup] = useState(groupOptions[0]?.id ?? '')
  const [reportStudent, setReportStudent] = useState('')
  const [reportTerm, setReportTerm] = useState<Term>(1)
  const [coeffLevel, setCoeffLevel] = useState(groupLevel(groupOptions[0]?.id ?? '4AP-A'))
  const [coeffTrack, setCoeffTrack] = useState<Track>(groupTrack(groupOptions[0]?.id ?? '4AP-A'))

  const scopedExams = useMemo(() => store.exams.filter((exam) => canManage(exam, teacherId)), [store.exams, teacherId])
  const examsForGroup = useMemo(() => scopedExams.filter((exam) => exam.groupId === groupFilter), [scopedExams, groupFilter])
  const filteredExams = useMemo(() => scopedExams.filter((exam) =>
    (!termFilter || exam.term === termFilter)
    && (!groupFilter || exam.groupId === groupFilter)
    && (!subjectFilter || exam.subjectId === subjectFilter)), [scopedExams, termFilter, groupFilter, subjectFilter])
  const roster = useMemo(() => rosterFor(groupFilter), [groupFilter])
  const subjectIds = useMemo(() => subjects.filter((subject) => examsForGroup.some((exam) => exam.subjectId === subject.id)).map((subject) => subject.id), [examsForGroup])

  const results = useMemo(() => calculateResults({
    students: roster, exams: examsForGroup, sheets: store.sheets, coefficients: store.coefficients,
    term: resultMode === 'term' ? resultTerm : null,
  }), [roster, examsForGroup, store.sheets, store.coefficients, resultMode, resultTerm])
  const yearResults = useMemo(() => calculateYearResults({
    students: roster, exams: examsForGroup, sheets: store.sheets, coefficients: store.coefficients,
  }), [roster, examsForGroup, store.sheets, store.coefficients])
  const stats = useMemo(() => classStatistics(results), [results])
  const rankedResults = useMemo(() => [...results].sort((a, b) =>
    (a.rank || Number.MAX_SAFE_INTEGER) - (b.rank || Number.MAX_SAFE_INTEGER)
    || b.average - a.average), [results])
  const rankedYearResults = useMemo(() => [...yearResults].sort((a, b) =>
    (a.rank || Number.MAX_SAFE_INTEGER) - (b.rank || Number.MAX_SAFE_INTEGER)
    || (b.yearAverage ?? 0) - (a.yearAverage ?? 0)), [yearResults])

  const reportRoster = useMemo(() => rosterFor(reportGroup), [reportGroup])
  const reportResults = useMemo(() => calculateResults({
    students: reportRoster, exams: scopedExams.filter((exam) => exam.groupId === reportGroup),
    sheets: store.sheets, coefficients: store.coefficients, term: reportTerm,
  }), [reportRoster, scopedExams, reportGroup, store.sheets, store.coefficients, reportTerm])
  const reportRow = reportResults.find((row) => row.student.id === reportStudent && row.rank > 0)
  const reportStats = useMemo(() => classStatistics(reportResults), [reportResults])

  useEffect(() => {
    const available = subjectsFor(groupLevel(groupFilter), groupTrack(groupFilter), store.coefficients)
      .filter((id) => !scope || scope.subjects.includes(id))
    if (subjectFilter && !available.includes(subjectFilter)) setSubjectFilter('')
  }, [groupFilter, subjectFilter, store.coefficients, scope])

  useEffect(() => {
    if (!reportRoster.some((student) => student.id === reportStudent)) setReportStudent(reportRoster[0]?.id ?? '')
  }, [reportRoster, reportStudent])

  useEffect(() => {
    if (!gradeExam) return
    const sheet = store.sheets[gradeExam.id] ?? {}
    setDraft(Object.fromEntries(rosterFor(gradeExam.groupId).map((student) => {
      const cell = sheet[student.id]
      return [student.id, { text: cell?.value !== null && cell?.value !== undefined ? String(cell.value) : '', absent: cell?.absent ?? false }]
    })))
    setDraftError('')
  }, [gradeExam, store.sheets])

  function openGradeGrid(exam: Exam) {
    if (exam.locked) {
      setToast(t.protectionToast)
      return
    }
    setGradeExam(exam)
  }

  function saveGrades() {
    if (!gradeExam) return
    const sheet: GradeSheet = {}
    for (const [studentId, cell] of Object.entries(draft)) {
      if (cell.absent) { sheet[studentId] = { value: null, absent: true }; continue }
      if (!cell.text.trim()) continue
      const value = Number(cell.text.replace(',', '.'))
      if (!Number.isFinite(value) || value < 0 || value > gradeExam.maxScore) {
        setDraftError(t.invalidGrade)
        return
      }
      sheet[studentId] = { value: round2(value), absent: false }
    }
    for (const studentId of Object.keys(store.sheets[gradeExam.id] ?? {})) {
      if (!(studentId in sheet)) store.clearGrade(gradeExam.id, studentId)
    }
    for (const [studentId, cell] of Object.entries(sheet)) store.setGrade(gradeExam.id, studentId, cell)
    setToast(t.gradesSaved)
    setGradeExam(null)
  }

  function requestDelete(exam: Exam) {
    if (gradeCount(store.sheets[exam.id]) > 0) { setDeleteBlocked(t.deleteBlocked); return }
    setDeleteTarget(exam)
  }

  const levels = [...new Set(groupOptions.map((group) => group.level))]
  const coeffSubjects = scope
    ? subjects.filter((subject) => scope.subjects.includes(subject.id))
    : subjects

  return <div className="academic-page exams-page">
    <header className="academic-heading">
      <div><span className="page-kicker">EduSmart · {t.exams}</span><h1>{t.title}</h1><p>{t.subtitle}</p></div>
      <div className="scope-note">{teacherId ? <Lock size={16} /> : <GraduationCap size={16} />}<span>{teacherId ? t.scopeTeacher : t.scopeAll}</span></div>
    </header>
    {toast && <div className="academic-toast"><Check size={17} /><span>{toast}</span><button onClick={() => setToast('')}><X size={15} /></button></div>}

    <nav className="academic-tabs">
      <button className={tab === 'exams' ? 'active' : ''} onClick={() => setTab('exams')}><BookOpen />{t.exams}</button>
      <button className={tab === 'results' ? 'active' : ''} onClick={() => setTab('results')}><Table2 />{t.results}</button>
      <button className={tab === 'report' ? 'active' : ''} onClick={() => setTab('report')}><FileText />{t.report}</button>
      <button className={tab === 'coefficients' ? 'active' : ''} onClick={() => setTab('coefficients')}><Settings2 />{t.coefficients}</button>
    </nav>

    {tab === 'exams' && <section className="academic-panel exam-panel">
      <header className="panel-title">
        <div><h2>{t.exams}</h2><p>{filteredExams.length} {t.exams.toLowerCase()} · {t.graded}: {filteredExams.reduce((sum, exam) => sum + gradeCount(store.sheets[exam.id]), 0)}</p></div>
        <Button icon={<Plus size={16} />} onClick={() => setCreating(true)}>{t.newExam}</Button>
      </header>
      <div className="exam-filters">
        <label className="academic-field"><span>{t.term}</span><select value={termFilter} onChange={(event) => setTermFilter(event.target.value ? Number(event.target.value) as Term : '')}><option value="">{t.allTerms}</option>{TERMS.map((term) => <option key={term} value={term}>{termName(term, t)}</option>)}</select></label>
        <label className="academic-field"><span>{t.group}</span><select value={groupFilter} onChange={(event) => { setGroupFilter(event.target.value); setSubjectFilter('') }}>{groupOptions.map((group) => <option key={group.id}>{group.id}</option>)}</select></label>
        <label className="academic-field"><span>{t.subject}</span><select value={subjectFilter} onChange={(event) => setSubjectFilter(event.target.value)}><option value="">{t.allSubjects}</option>{subjects.filter((subject) => examsForGroup.some((exam) => exam.subjectId === subject.id)).map((subject) => <option key={subject.id} value={subject.id}>{subject.labels[locale]}</option>)}</select></label>
      </div>
      {filteredExams.length === 0
        ? <div className="schedule-empty"><BookOpen size={30} /><strong>{t.noExams}</strong></div>
        : <div className="academic-table-scroll"><table className="academic-table exam-table"><thead><tr><th>{t.term}</th><th>{t.group}</th><th>{t.subject}</th><th>{t.date}</th><th>{t.maxScore}</th><th>{t.coefficient}</th><th>{t.graded}</th><th>{t.status}</th><th>{t.actions}</th></tr></thead><tbody>
          {filteredExams.map((exam) => {
            const count = gradeCount(store.sheets[exam.id])
            return <tr key={exam.id}>
              <td><b className="term-pill">{termName(exam.term, t)}</b></td>
              <td><b className="group-pill">{exam.groupId}</b></td>
              <td><strong>{subjectName(exam.subjectId, locale)}</strong><small>{teacherName(exam.teacherId, locale)}</small></td>
              <td dir="ltr">{exam.date}</td>
              <td>{exam.maxScore}</td>
              <td>×{exam.coefficient}</td>
              <td><span className="grade-count">{count}/{rosterFor(exam.groupId).length}</span></td>
              <td><StatusBadge tone={exam.locked ? 'danger' : 'success'}>{exam.locked ? t.locked : t.unlocked}</StatusBadge></td>
              <td><div className="row-actions">
                <button title={t.grades} onClick={() => openGradeGrid(exam)}><ClipboardList size={15} /></button>
                <button title={exam.locked ? t.unlock : t.lock} onClick={() => setLockTarget({ exam, locked: !exam.locked })}>{exam.locked ? <Unlock size={15} /> : <Lock size={15} />}</button>
                <button title={t.delete} onClick={() => requestDelete(exam)}><Trash2 size={15} /></button>
              </div></td>
            </tr>
          })}
        </tbody></table></div>}
      <p className="exam-hint"><AlertTriangle size={13} />{t.tiesNote}</p>
    </section>}

    {tab === 'results' && <div className="exam-stack">
      <section className="academic-panel">
        <header className="panel-title"><div><h2>{t.resultsTitle}</h2><p>{groupFilter} · {subjectFilter ? subjectName(subjectFilter, locale) : t.allSubjects}</p></div>
          <div className="view-switch"><button className={resultMode === 'term' ? 'active' : ''} onClick={() => setResultMode('term')}>{t.modeTerm}</button><button className={resultMode === 'year' ? 'active' : ''} onClick={() => setResultMode('year')}>{t.modeYear}</button></div>
        </header>
        <div className="exam-filters">
          <label className="academic-field"><span>{t.group}</span><select value={groupFilter} onChange={(event) => setGroupFilter(event.target.value)}>{groupOptions.map((group) => <option key={group.id}>{group.id}</option>)}</select></label>
          {resultMode === 'term' && <label className="academic-field"><span>{t.term}</span><select value={resultTerm} onChange={(event) => setResultTerm(Number(event.target.value) as Term)}>{TERMS.map((term) => <option key={term} value={term}>{termName(term, t)}</option>)}</select></label>}
          <label className="academic-field"><span>{t.subject}</span><select value={subjectFilter} onChange={(event) => setSubjectFilter(event.target.value)}><option value="">{t.allSubjects}</option>{subjectIds.map((id) => <option key={id} value={id}>{subjectName(id, locale)}</option>)}</select></label>
        </div>
        <div className="exam-stats">
          <div><strong>{formatNumber(stats.average)}</strong><span>{t.classAverage}</span></div>
          <div className="accent"><strong>{formatNumber(stats.highest)}</strong><span>{t.highest}</span></div>
          <div><strong>{formatNumber(stats.lowest)}</strong><span>{t.lowest}</span></div>
          <div><strong>{formatNumber(stats.passRate, 0)}%</strong><span>{t.passRate}</span></div>
        </div>
        {resultMode === 'term'
          ? <div className="academic-table-scroll"><table className="academic-table result-table"><thead><tr><th>{t.rank}</th><th>{t.student}</th>{subjectIds.map((id) => <th key={id}>{subjectName(id, locale)}</th>)}<th>{t.generalAverage}</th><th>{t.absences}</th></tr></thead><tbody>
            {rankedResults.map((row) => <tr key={row.student.id} className={row.rank === 1 ? 'is-first' : ''}>
              <td><b className={row.rank === 1 ? 'rank-first' : 'rank-cell'}>{row.rank || '—'}</b></td>
              <td><div className="student-cell"><span>{row.student.arabicName.slice(0, 2)}</span><div><strong>{row.student.arabicName}</strong><small>{row.student.latinName} · <b dir="ltr">{row.student.registration}</b></small></div></div></td>
              {subjectIds.map((id) => { const subject = row.subjects.find((item) => item.subjectId === id); return <td key={id}>{subject ? formatNumber(subject.average) : '—'}</td> })}
              <td><b>{row.rank ? formatNumber(row.average) : '—'}</b></td>
              <td className="count-absent">{row.absences || '—'}</td>
            </tr>)}
            {results.every((row) => !row.rank) && <tr><td colSpan={subjectIds.length + 4}><div className="schedule-empty inline"><Table2 size={24} /><strong>{t.noResults}</strong></div></td></tr>}
          </tbody></table></div>
          : <div className="academic-table-scroll"><table className="academic-table result-table"><thead><tr><th>{t.rank}</th><th>{t.student}</th>{TERMS.map((term) => <th key={term}>{termName(term, t)}</th>)}<th>{t.yearAverage}</th></tr></thead><tbody>
            {rankedYearResults.map((row) => <tr key={row.student.id} className={row.rank === 1 ? 'is-first' : ''}>
              <td><b className={row.rank === 1 ? 'rank-first' : 'rank-cell'}>{row.rank || '—'}</b></td>
              <td><div className="student-cell"><span>{row.student.arabicName.slice(0, 2)}</span><div><strong>{row.student.arabicName}</strong><small>{row.student.latinName}</small></div></div></td>
              {row.terms.map((term) => <td key={term.term}>{formatNumber(term.average)}</td>)}
              <td><b>{formatNumber(row.yearAverage)}</b></td>
            </tr>)}
            {yearResults.every((row) => row.yearAverage === null) && <tr><td colSpan={6}><div className="schedule-empty inline"><Table2 size={24} /><strong>{t.noResults}</strong></div></td></tr>}
          </tbody></table></div>}
      </section>
      {resultMode === 'term' && <section className="academic-panel"><header className="panel-title"><div><h2>{t.subjectStats}</h2><p>{stats.count} {t.classSize}</p></div></header>
        <div className="academic-table-scroll"><table className="academic-table subject-stats-table"><thead><tr><th>{t.subject}</th><th>{t.coefficient}</th><th>{t.average}</th><th>{t.highest}</th><th>{t.lowest}</th><th>{t.passRate}</th></tr></thead><tbody>
          {stats.subjects.map((subject) => <tr key={subject.subjectId}><td><strong>{subjectName(subject.subjectId, locale)}</strong></td><td>×{subject.coefficient}</td><td><b>{formatNumber(subject.average)}</b></td><td>{formatNumber(subject.highest)}</td><td>{formatNumber(subject.lowest)}</td><td>{formatNumber(subject.passRate, 0)}%</td></tr>)}
          {stats.subjects.length === 0 && <tr><td colSpan={6}><div className="schedule-empty inline"><Table2 size={24} /><strong>{t.noResults}</strong></div></td></tr>}
        </tbody></table></div>
      </section>}
    </div>}

    {tab === 'report' && <div className="exam-stack">
      <section className="academic-panel"><header className="panel-title"><div><h2>{t.reportTitle}</h2><p>{t.reportSubtitle}</p></div><Button icon={<Printer size={16} />} onClick={() => window.print()}>{t.print}</Button></header>
        <div className="exam-filters">
          <label className="academic-field"><span>{t.group}</span><select value={reportGroup} onChange={(event) => setReportGroup(event.target.value)}>{groupOptions.map((group) => <option key={group.id}>{group.id}</option>)}</select></label>
          <label className="academic-field"><span>{t.student}</span><select value={reportStudent} onChange={(event) => setReportStudent(event.target.value)}>{reportRoster.map((student) => <option key={student.id} value={student.id}>{student.arabicName} · {student.latinName}</option>)}</select></label>
          <label className="academic-field"><span>{t.term}</span><select value={reportTerm} onChange={(event) => setReportTerm(Number(event.target.value) as Term)}>{TERMS.map((term) => <option key={term} value={term}>{termName(term, t)}</option>)}</select></label>
        </div>
      </section>
      {!reportRow
        ? <section className="academic-panel"><div className="schedule-empty"><FileText size={30} /><strong>{t.noReport}</strong></div></section>
        : <ReportCard t={t} locale={locale} term={reportTerm} row={reportRow} stats={reportStats} remark={store.remarks[remarkKey(reportGroup, reportStudent, reportTerm)] ?? ''} onRemark={(value) => store.setRemark(remarkKey(reportGroup, reportStudent, reportTerm), value)} />}
    </div>}

    {tab === 'coefficients' && <section className="academic-panel">
      <header className="panel-title"><div><h2>{t.coeffTitle}</h2><p>{t.coeffHint}</p></div></header>
      <div className="exam-filters">
        <label className="academic-field"><span>{t.level}</span><select value={coeffLevel} onChange={(event) => { const level = event.target.value; setCoeffLevel(level); const tracks = tracksForLevel(level); if (!tracks.includes(coeffTrack)) setCoeffTrack(tracks[0]) }}>{levels.map((level) => <option key={level}>{level}</option>)}</select></label>
        <label className="academic-field"><span>{t.track}</span><select value={coeffTrack} onChange={(event) => setCoeffTrack(event.target.value as Track)}>{tracksForLevel(coeffLevel).map((track) => <option key={track} value={track}>{trackLabels[track][locale]}</option>)}</select></label>
      </div>
      {scope && <p className="exam-hint"><Lock size={13} />{t.coeffReadonly}</p>}
      <div className="academic-table-scroll"><table className="academic-table coeff-table"><thead><tr><th>{t.subject}</th><th>{t.level}</th><th>{t.track}</th><th>{t.coefficient}</th></tr></thead><tbody>
        {coeffSubjects.map((subject) => {
          const value = coefficientFor(coeffLevel, coeffTrack, subject.id, store.coefficients)
          return <tr key={subject.id}><td><strong>{subject.labels[locale]}</strong></td><td>{coeffLevel}</td><td>{trackLabels[coeffTrack][locale]}</td>
            <td><CoefficientInput value={value} disabled={Boolean(scope)} onCommit={(next) => {
              store.setCoefficient(coeffLevel, coeffTrack, subject.id, next)
              setToast(t.coeffSaved)
            }} /></td></tr>
        })}
        {coeffSubjects.length === 0 && <tr><td colSpan={4}><div className="schedule-empty inline"><Settings2 size={24} /><strong>{t.noCoeff}</strong></div></td></tr>}
      </tbody></table></div>
    </section>}

    {creating && <ExamCreator t={t} locale={locale} teacherId={teacherId} scope={scope} exams={scopedExams} coefficients={store.coefficients}
      onClose={() => setCreating(false)}
      onSave={(exam) => { store.createExam(exam); setCreating(false); setToast(t.createSuccess); setGroupFilter(exam.groupId) }} />}

    {gradeExam && <div className="academic-modal-backdrop"><div className="academic-modal grade-modal">
      <header><div><h2>{t.gradeGrid}</h2><p>{gradeExam.groupId} · {subjectName(gradeExam.subjectId, locale)} · {termName(gradeExam.term, t)} · {t.outOf} {gradeExam.maxScore}</p></div><button onClick={() => setGradeExam(null)}><X size={19} /></button></header>
      {gradeExam.locked && <div className="protection-banner"><Lock size={16} /><div><strong>{t.protectionTitle}</strong><p>{t.protectionHint}</p></div><Button variant="secondary" icon={<Unlock size={15} />} onClick={() => { setLockTarget({ exam: gradeExam, locked: false }); setGradeExam(null) }}>{t.unlockToEdit}</Button></div>}
      <div className="grade-toolbar"><span><b>{Object.values(draft).filter((cell) => !cell.absent && cell.text.trim()).length}</b> {t.gradedCount}</span><span><b>{Object.values(draft).filter((cell) => cell.absent).length}</b> {t.absences}</span><span className="footer-spacer" /><Button variant="ghost" onClick={() => setClearTarget(gradeExam)} disabled={gradeExam.locked}>{t.clearAll}</Button></div>
      <div className="grade-grid-wrap"><table className="grade-grid"><thead><tr><th>{t.student}</th><th>{t.registration}</th><th>{t.grades}</th><th>{t.absences}</th><th>{t.actions}</th></tr></thead><tbody>
        {rosterFor(gradeExam.groupId).map((student) => {
          const cell = draft[student.id] ?? { text: '', absent: false }
          return <tr key={student.id}><td><div className="student-cell"><span>{student.arabicName.slice(0, 2)}</span><div><strong>{student.arabicName}</strong><small>{student.latinName}</small></div></div></td>
            <td dir="ltr"><small>{student.registration}</small></td>
            <td><input className="grade-input" type="number" step="0.01" min={0} max={gradeExam.maxScore} dir="ltr" disabled={gradeExam.locked || cell.absent} value={cell.text} onChange={(event) => { setDraft((current) => ({ ...current, [student.id]: { ...cell, text: event.target.value } })); setDraftError('') }} /></td>
            <td><button className={`absence-toggle ${cell.absent ? 'active' : ''}`} disabled={gradeExam.locked} aria-pressed={cell.absent} onClick={() => setDraft((current) => ({ ...current, [student.id]: { ...cell, absent: !cell.absent } }))}>{t.absent}</button></td>
            <td><button className="clear-cell" title={t.clear} disabled={gradeExam.locked} onClick={() => setDraft((current) => ({ ...current, [student.id]: { text: '', absent: false } }))}><X size={14} /></button></td>
          </tr>
        })}
      </tbody></table></div>
      {draftError && <div className="form-clash-list"><AlertTriangle size={14} /><span>{draftError}</span></div>}
      <footer><span className="footer-spacer" /><Button variant="secondary" onClick={() => setGradeExam(null)}>{t.cancel}</Button><Button icon={<Check size={16} />} disabled={gradeExam.locked} onClick={saveGrades}>{t.save}</Button></footer>
    </div></div>}

    {lockTarget && <ConfirmDialog open title={lockTarget.locked ? t.lockQuestion.replace('{n}', String(gradeCount(store.sheets[lockTarget.exam.id]))) : t.unlockQuestion}
      confirmLabel={lockTarget.locked ? t.lock : t.unlock} cancelLabel={t.cancel}
      onCancel={() => setLockTarget(null)}
      onConfirm={() => { store.setLock(lockTarget.exam.id, lockTarget.locked); setToast(lockTarget.locked ? t.lockedSuccess : t.unlockedSuccess); setLockTarget(null) }} />}
    {deleteTarget && <ConfirmDialog open title={t.deleteQuestion} confirmLabel={t.delete} cancelLabel={t.cancel}
      onCancel={() => setDeleteTarget(null)}
      onConfirm={() => { store.deleteExam(deleteTarget.id); setDeleteTarget(null); setToast(t.deletedSuccess) }} />}
    {deleteBlocked && <NoticeDialog title={t.delete} message={deleteBlocked} closeLabel={t.close} onClose={() => setDeleteBlocked('')} />}
    {clearTarget && <ConfirmDialog open title={t.clearAllQuestion} confirmLabel={t.clear} cancelLabel={t.cancel}
      onCancel={() => setClearTarget(null)}
      onConfirm={() => { store.clearExamGrades(clearTarget.id); setDraft({}); setClearTarget(null); setToast(t.gradesCleared) }} />}
  </div>
}

function ReportCard({ t, locale, term, row, stats, remark, onRemark }: {
  t: ExamTranslation
  locale: Locale
  term: Term
  row: ReturnType<typeof calculateResults>[number]
  stats: ReturnType<typeof classStatistics>
  remark: string
  onRemark: (value: string) => void
}) {
  return <div className="report-card-sheet" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
    <div className="report-school">
      <img src="/edusmart-logo.png" alt="EduSmart" />
      <div className="report-school-copy"><strong>{t.schoolName}</strong><span>{t.reportSubtitle}</span></div>
      <div className="report-year">{t.academicYear}</div>
    </div>
    <div className="report-heading"><h2>{t.reportTitle}</h2><span>{termName(term, t)}</span></div>
    <div className="report-identity">
      <div><span>{t.student}</span><strong>{row.student.arabicName}</strong><small>{row.student.latinName}</small></div>
      <div><span>{t.registration}</span><strong dir="ltr">{row.student.registration}</strong></div>
      <div><span>{t.group}</span><strong>{row.student.group}</strong></div>
      <div><span>{t.level}</span><strong>{row.student.level}</strong></div>
    </div>
    <table className="report-table"><thead><tr><th>#</th><th>{t.subjects}</th><th>{t.coefficient}</th><th>{t.average}</th></tr></thead><tbody>
      {row.subjects.map((subject, index) => <tr key={subject.subjectId}><td>{index + 1}</td><td>{subjectName(subject.subjectId, locale)}</td><td>{subject.coefficient}</td><td><b>{formatNumber(subject.average)}</b></td></tr>)}
    </tbody></table>
    <div className="report-bottom">
      <div className="report-summary">
        <div className="report-big"><span>{t.generalAverage}</span><strong>{formatNumber(row.average)}<small>/20</small></strong></div>
        <div><span>{t.rank}</span><strong>{row.rank || '—'} / {row.classSize}</strong></div>
      </div>
      <div className="report-figures"><h3>{t.classFigures}</h3>
        <div><span>{t.classAverage}</span><b>{formatNumber(stats.average)}</b></div>
        <div><span>{t.highest}</span><b>{formatNumber(stats.highest)}</b></div>
        <div><span>{t.lowest}</span><b>{formatNumber(stats.lowest)}</b></div>
        <div><span>{t.passRate}</span><b>{formatNumber(stats.passRate, 0)}%</b></div>
      </div>
    </div>
    <label className="report-remark"><span>{t.councilRemark}</span><textarea value={remark} onChange={(event) => onRemark(event.target.value)} placeholder={t.remarkPlaceholder} rows={3} /></label>
    <div className="report-signatures"><div>{t.signatureTeacher}</div><div>{t.signatureDirector}</div></div>
  </div>
}

function CoefficientInput({ value, disabled, onCommit }: { value: number; disabled?: boolean; onCommit: (value: number) => void }) {
  const [text, setText] = useState(String(value))
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (document.activeElement !== inputRef.current) setText(String(value))
  }, [value])

  function commit() {
    const next = Number(text)
    if (text.trim() && Number.isFinite(next) && next >= 0 && next <= 10) {
      setText(String(next))
      onCommit(next)
    } else {
      setText(String(value))
    }
  }

  return <input ref={inputRef} className="coeff-input" type="number" min={0} max={10} disabled={disabled}
    value={text} onChange={(event) => setText(event.target.value)} onBlur={commit}
    onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur() }} />
}

function ExamCreator({ t, locale, teacherId, scope, exams, coefficients, onClose, onSave }: {
  t: ExamTranslation
  locale: Locale
  teacherId?: string
  scope: TeacherScope | undefined
  exams: Exam[]
  coefficients: CoefficientRow[]
  onClose: () => void
  onSave: (exam: Omit<Exam, 'id' | 'locked'>) => void
}) {
  const groupOptions = scope ? groups.filter((group) => scope.groups.includes(group.id)) : groups
  const [term, setTerm] = useState<Term>(1)
  const [groupId, setGroupId] = useState(groupOptions[0]?.id ?? '')
  const available = subjectsFor(groupLevel(groupId), groupTrack(groupId), coefficients).filter((id) => !scope || scope.subjects.includes(id))
  const [subjectId, setSubjectId] = useState(available[0] ?? '')
  const [date, setDate] = useState('2026-05-10')
  const [maxScore, setMaxScore] = useState(20)
  const [coefficient, setCoefficient] = useState(() => coefficientFor(groupLevel(groupId), groupTrack(groupId), available[0] ?? '', coefficients))
  const [error, setError] = useState('')

  function changeGroup(next: string) {
    const list = subjectsFor(groupLevel(next), groupTrack(next), coefficients).filter((id) => !scope || scope.subjects.includes(id))
    setGroupId(next)
    setSubjectId(list[0] ?? '')
    setCoefficient(coefficientFor(groupLevel(next), groupTrack(next), list[0] ?? '', coefficients))
    setError('')
  }

  function changeSubject(next: string) {
    setSubjectId(next)
    setCoefficient(coefficientFor(groupLevel(groupId), groupTrack(groupId), next, coefficients))
    setError('')
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!groupId || !subjectId || !date || !maxScore) { setError(t.required); return }
    if (maxScore <= 0) { setError(t.invalidMax); return }
    if (coefficient < 1 || coefficient > 10) { setError(t.invalidCoeff); return }
    if (exams.some((exam) => exam.term === term && exam.groupId === groupId && exam.subjectId === subjectId)) { setError(t.duplicateExam); return }
    const ownerId = teachers.find((teacher) => teacher.subjectIds.includes(subjectId))?.id ?? 't1'
    onSave({ term, groupId, subjectId, date, maxScore, coefficient, teacherId: teacherId ?? ownerId })
  }

  return <div className="academic-modal-backdrop"><form className="academic-modal exam-modal" onSubmit={submit}>
    <header><div><h2>{t.newExam}</h2><p>{termName(term, t)}</p></div><button type="button" onClick={onClose}><X size={19} /></button></header>
    <div className="exam-modal-body">
      <div className="form-grid three">
        <label className="academic-field"><span>{t.term}</span><select value={term} onChange={(event) => setTerm(Number(event.target.value) as Term)}>{TERMS.map((item) => <option key={item} value={item}>{termName(item, t)}</option>)}</select></label>
        <label className="academic-field"><span>{t.group}</span><select value={groupId} onChange={(event) => changeGroup(event.target.value)}>{groupOptions.map((group) => <option key={group.id}>{group.id}</option>)}</select></label>
        <label className="academic-field"><span>{t.subject}</span><select value={subjectId} onChange={(event) => changeSubject(event.target.value)}>{available.map((id) => <option key={id} value={id}>{subjectName(id, locale)}</option>)}</select></label>
      </div>
      <div className="form-grid three">
        <label className="academic-field"><span>{t.date}</span><input type="date" value={date} onChange={(event) => { setDate(event.target.value); setError('') }} /></label>
        <label className="academic-field"><span>{t.maxScore}</span><input type="number" min={1} step="0.5" value={maxScore} onChange={(event) => setMaxScore(Number(event.target.value))} /></label>
        <label className="academic-field"><span>{t.coefficient}</span><input type="number" min={1} max={10} value={coefficient} onChange={(event) => setCoefficient(Number(event.target.value))} /></label>
      </div>
      {error && <div className="form-clash-list" role="alert"><AlertTriangle size={14} /><span>{error}</span></div>}
    </div>
    <footer><span className="footer-spacer" /><Button type="button" variant="secondary" onClick={onClose}>{t.cancel}</Button><Button type="submit">{t.save}</Button></footer>
  </form></div>
}
