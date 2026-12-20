import type { Locale } from './i18n'
import { initialStudents } from './schoolData'

export type LocalizedText = Record<Locale, string>

export type FeePlan = {
  id: string
  name: LocalizedText
  amount: number
  discount: number
  active: boolean
}

export type FeeAssignment = {
  id: string
  planId: string
  scope: 'student' | 'group'
  targetId: string
  createdAt: string
  active: boolean
  startsOn?: string
  discountType?: 'percent' | 'fixed'
  discountValue?: number
}

export type BillingPeriod = 'month' | 'term' | 'lesson'

export type Invoice = {
  id: string
  number: string
  studentId: string
  planId?: string
  assignmentId?: string
  periodType?: BillingPeriod | 'manual'
  periodKey?: string
  label: LocalizedText
  description?: string
  issuedAt: string
  dueAt: string
  amount: number
  discount: number
  total: number
  voided: boolean
  voidReason?: string
  voidedAt?: string
  manual?: boolean
}

export type PaymentMethod = 'cash' | 'card' | 'transfer' | 'check'

export type Allocation = { invoiceId: string; amount: number }

export type Payment = {
  id: string
  clientKey: string
  studentId: string
  method: PaymentMethod
  amount: number
  receivedAt: string
  reference: string
  allocations: Allocation[]
  surplus: number
  reversed: boolean
  reversalReason?: string
  reversedAt?: string
}

export type SkipReason = 'inactive-plan' | 'inactive-student' | 'already-billed'

export type BillingSkip = { studentId: string; planId: string; reason: SkipReason }

export type BillingRun = {
  id: string
  periodType: BillingPeriod
  periodKey: string
  label: LocalizedText
  createdAt: string
  createdInvoiceIds: string[]
  skipped: BillingSkip[]
}

export const initialPlans: FeePlan[] = [
  {
    id: 'plan-tuition',
    name: { ar: 'الرسوم الدراسية', fr: 'Frais de scolarité', en: 'Tuition fees' },
    amount: 1_200_000,
    discount: 50_000,
    active: true,
  },
  {
    id: 'plan-transport',
    name: { ar: 'النقل المدرسي', fr: 'Transport scolaire', en: 'School transport' },
    amount: 240_000,
    discount: 0,
    active: true,
  },
  {
    id: 'plan-activities',
    name: { ar: 'الأنشطة والمرافق', fr: 'Activités et infrastructures', en: 'Activities and facilities' },
    amount: 120_000,
    discount: 10_000,
    active: true,
  },
]

export const initialAssignments: FeeAssignment[] = [
  { id: 'as-1', planId: 'plan-tuition', scope: 'group', targetId: '4AP-A', createdAt: '2026-09-01T08:00:00', active: true },
  { id: 'as-2', planId: 'plan-tuition', scope: 'group', targetId: '2AM-B', createdAt: '2026-09-01T08:05:00', active: true },
  { id: 'as-3', planId: 'plan-tuition', scope: 'group', targetId: '1AS-SCI-A', createdAt: '2026-09-01T08:06:00', active: true },
  { id: 'as-4', planId: 'plan-transport', scope: 'group', targetId: '4AP-A', createdAt: '2026-09-02T10:30:00', active: true },
  { id: 'as-5', planId: 'plan-activities', scope: 'student', targetId: '1', createdAt: '2026-09-03T11:15:00', active: true },
]

const termOneLabel: LocalizedText = { ar: 'الفصل الأول', fr: '1er trimestre', en: 'Term 1' }
const octoberLabel: LocalizedText = { ar: 'أكتوبر 2026', fr: 'Octobre 2026', en: 'October 2026' }
const lessonLabel: LocalizedText = { ar: 'حصة 02 جوان 2026', fr: 'Cours du 02 juin 2026', en: 'Lesson on 02 June 2026' }

export const initialInvoices: Invoice[] = [
  { id: 'inv-1', number: 'FAC-2026-0001', studentId: '1', planId: 'plan-tuition', assignmentId: 'as-1', periodType: 'term', periodKey: '1', label: termOneLabel, issuedAt: '2026-09-01', dueAt: '2026-09-30', amount: 1_200_000, discount: 50_000, total: 1_150_000, voided: false },
  { id: 'inv-2', number: 'FAC-2026-0002', studentId: '6', planId: 'plan-tuition', assignmentId: 'as-1', periodType: 'term', periodKey: '1', label: termOneLabel, issuedAt: '2026-09-01', dueAt: '2026-09-30', amount: 1_200_000, discount: 50_000, total: 1_150_000, voided: false },
  { id: 'inv-3', number: 'FAC-2026-0003', studentId: '1', planId: 'plan-transport', assignmentId: 'as-4', periodType: 'month', periodKey: '2026-10', label: octoberLabel, issuedAt: '2026-10-01', dueAt: '2026-10-10', amount: 240_000, discount: 0, total: 240_000, voided: false },
  { id: 'inv-4', number: 'FAC-2026-0004', studentId: '7', planId: 'plan-tuition', assignmentId: 'as-1', periodType: 'term', periodKey: '1', label: termOneLabel, issuedAt: '2026-09-01', dueAt: '2026-08-30', amount: 1_200_000, discount: 50_000, total: 1_150_000, voided: false },
  { id: 'inv-5', number: 'FAC-2026-0005', studentId: '8', planId: 'plan-activities', assignmentId: 'as-5', periodType: 'lesson', periodKey: 'lesson-2026-06-02-s1', label: lessonLabel, issuedAt: '2026-06-02', dueAt: '2026-06-10', amount: 120_000, discount: 10_000, total: 110_000, voided: false },
  { id: 'inv-6', number: 'FAC-2026-0006', studentId: '9', planId: 'plan-transport', assignmentId: 'as-4', periodType: 'month', periodKey: '2026-09', label: { ar: 'سبتمبر 2026', fr: 'Septembre 2026', en: 'September 2026' }, issuedAt: '2026-09-01', dueAt: '2026-09-10', amount: 240_000, discount: 0, total: 240_000, voided: true, voidReason: 'رخصة غياب طويلة', voidedAt: '2026-09-12' },
]

export const initialPayments: Payment[] = [
  { id: 'pay-1', clientKey: 'seed-key-1', studentId: '1', method: 'cash', amount: 1_150_000, receivedAt: '2026-09-18', reference: 'CASH-0918', allocations: [{ invoiceId: 'inv-1', amount: 1_150_000 }], surplus: 0, reversed: false },
  { id: 'pay-2', clientKey: 'seed-key-2', studentId: '6', method: 'transfer', amount: 1_000_000, receivedAt: '2026-10-03', reference: 'VIR-2241', allocations: [{ invoiceId: 'inv-2', amount: 1_000_000 }], surplus: 0, reversed: false },
  { id: 'pay-3', clientKey: 'seed-key-3', studentId: '7', method: 'card', amount: 1_200_000, receivedAt: '2026-10-21', reference: 'CB-7781', allocations: [{ invoiceId: 'inv-4', amount: 1_150_000 }], surplus: 50_000, reversed: false },
  { id: 'pay-4', clientKey: 'seed-key-4', studentId: '8', method: 'check', amount: 110_000, receivedAt: '2026-10-28', reference: 'CHQ-3340', allocations: [{ invoiceId: 'inv-5', amount: 110_000 }], surplus: 0, reversed: true, reversalReason: 'شيك غير قابل للصرف', reversedAt: '2026-11-02' },
]

export const initialBillingRuns: BillingRun[] = [
  {
    id: 'run-1', periodType: 'term', periodKey: '1', label: termOneLabel, createdAt: '2026-09-01T08:20:00',
    createdInvoiceIds: ['inv-1', 'inv-2', 'inv-4'],
    skipped: [
      { studentId: '5', planId: 'plan-tuition', reason: 'inactive-student' },
      { studentId: '1', planId: 'plan-tuition', reason: 'already-billed' },
    ],
  },
]

export function localized(text: LocalizedText, locale: Locale): string {
  return text[locale] || text.ar || text.en || text.fr
}

export function planName(plan: FeePlan | undefined, locale: Locale): string {
  return plan ? localized(plan.name, locale) : ''
}

export function activePayments(payments: Payment[]): Payment[] {
  return payments.filter((payment) => !payment.reversed)
}

export function paidForInvoice(invoiceId: string, payments: Payment[]): number {
  return activePayments(payments).reduce((sum, payment) => sum + payment.allocations
    .filter((allocation) => allocation.invoiceId === invoiceId)
    .reduce((inner, allocation) => inner + allocation.amount, 0), 0)
}

export function invoiceBalance(invoice: Invoice, payments: Payment[]): number {
  if (invoice.voided) return 0
  return Math.max(0, invoice.total - paidForInvoice(invoice.id, payments))
}

export function invoiceStatus(invoice: Invoice, payments: Payment[]): 'open' | 'partial' | 'paid' | 'void' {
  if (invoice.voided) return 'void'
  const paid = paidForInvoice(invoice.id, payments)
  if (paid >= invoice.total) return 'paid'
  if (paid > 0) return 'partial'
  return 'open'
}

export function studentCredit(studentId: string, payments: Payment[]): number {
  return activePayments(payments)
    .filter((payment) => payment.studentId === studentId)
    .reduce((sum, payment) => sum + payment.surplus, 0)
}

export function studentLabel(student: { arabicName: string; latinName: string; registration: string } | undefined, locale: Locale): string {
  if (!student) return ''
  return locale === 'ar' ? `${student.arabicName} · ${student.registration}` : `${student.latinName} · ${student.registration}`
}

export function studentsForAssignment(assignment: FeeAssignment): string[] {
  if (assignment.scope === 'student') return [assignment.targetId]
  return initialStudents.filter((student) => student.group === assignment.targetId).map((student) => student.id)
}
