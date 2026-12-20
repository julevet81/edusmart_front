import { useState } from 'react'
import {
  generateLessons,
  initialHolidays,
  initialLessons,
  initialSheets,
  initialSlots,
  type AttendanceEntry,
  type AttendanceSheet,
  type GenerationReport,
  type Holiday,
  type Lesson,
  type Slot,
} from './scheduleData'

export function useScheduleStore() {
  const [slots, setSlots] = useState<Slot[]>(initialSlots)
  const [lessons, setLessons] = useState<Lesson[]>(initialLessons)
  const [holidays, setHolidays] = useState<Holiday[]>(initialHolidays)
  const [sheets, setSheets] = useState<Record<string, AttendanceSheet>>(initialSheets)
  const [report, setReport] = useState<GenerationReport | null>(null)

  function saveSlot(slot: Slot) {
    setSlots((current) => current.some((item) => item.id === slot.id)
      ? current.map((item) => item.id === slot.id ? slot : item)
      : [...current, slot])
  }

  function deleteSlot(id: string) {
    setSlots((current) => current.filter((slot) => slot.id !== id))
  }

  function addHoliday(holiday: Holiday) {
    setHolidays((current) => [...current, holiday])
  }

  function deleteHoliday(id: string) {
    setHolidays((current) => current.filter((holiday) => holiday.id !== id))
  }

  function generate(from: string, to: string): GenerationReport {
    const result = generateLessons(slots, holidays, lessons, from, to)
    if (result.lessons.length) setLessons((current) => [...current, ...result.lessons])
    setReport(result.report)
    return result.report
  }

  function moveLesson(id: string, patch: Partial<Pick<Lesson, 'date' | 'start' | 'end' | 'roomId'>>) {
    setLessons((current) => current.map((lesson) => lesson.id === id ? { ...lesson, ...patch } : lesson))
  }

  function cancelLesson(id: string) {
    setLessons((current) => current.map((lesson) => lesson.id === id ? { ...lesson, status: 'cancelled' } : lesson))
  }

  function addMakeUp(source: Lesson, patch: Pick<Lesson, 'date' | 'start' | 'end' | 'roomId'>, note: string) {
    const lesson: Lesson = {
      id: `makeup-${crypto.randomUUID()}`,
      date: patch.date,
      start: patch.start,
      end: patch.end,
      groupId: source.groupId,
      teacherId: source.teacherId,
      subjectId: source.subjectId,
      roomId: patch.roomId,
      status: 'scheduled',
      isMadeUp: true,
      replacesLessonId: source.id,
      note,
    }
    setLessons((current) => [...current, lesson])
  }

  function submitAttendance(lessonId: string, entries: AttendanceEntry[]) {
    setSheets((current) => ({
      ...current,
      [lessonId]: { lessonId, entries: entries.map((entry) => ({ ...entry })), submittedAt: new Date().toISOString() },
    }))
  }

  return {
    slots, lessons, holidays, sheets, report,
    saveSlot, deleteSlot, addHoliday, deleteHoliday,
    generate, moveLesson, cancelLesson, addMakeUp, submitAttendance,
  }
}

export type ScheduleStore = ReturnType<typeof useScheduleStore>
