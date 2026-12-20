import type { Locale } from './i18n'
import { teachers } from './schoolData'
import { initialLessons } from './scheduleData'
import { activePayments, type Payment, type PaymentMethod } from './financeData'

export type LocalizedText = Record<Locale, string>

export type ExpenseCategory = {
  id: string
  name: LocalizedText
  active: boolean
}

export type Expense = {
  id: string
  number: string
  categoryId: string
  amount: number
  spentAt: string
  description: string
  reference: string
  clientKey: string
  method: PaymentMethod
  reversed: boolean
  reversalReason?: string
  reversedAt?: string
}

export type PersonKind = 'staff' | 'teacher'

export type Person = {
  id: string
  arabicName: string
  latinName: string
  role: LocalizedText
  kind: PersonKind
  subjectIds?: string[]
}

export type ContractType = 'monthly' | 'hourly' | 'lesson'

export type SalaryContract = {
  id: string
  personId: string
  type: ContractType
  rate: number
  effectiveFrom: string
  active: boolean
}

export type PayslipStatus = 'open' | 'paid' | 'reversed' | 'void'

export type Payslip = {
  id: string
  number: string
  contractId: string
  personId: string
  period: string
  units: number
  base: number
  bonuses: number
  advances: number
  deductions: number
  net: number
  status: PayslipStatus
  generatedAt: string
  paidAt?: string
  method?: PaymentMethod
  reference?: string
  reversalReason?: string
  reversedAt?: string
  voidReason?: string
  voidedAt?: string
}

export type CashClosing = {
  id: string
  date: string
  opening: number
  cashIn: number
  cashOut: number
  expected: number
  counted: number
  variance: number
  note: string
  createdAt: string
}

export type CashMovement = { cashIn: number; cashOut: number }

export type PeriodResult = {
  collectionsTotal: number
  expensesTotal: number
  payrollTotal: number
  totalIn: number
  totalOut: number
  net: number
  collectionCount: number
  expenseCount: number
  payslipCount: number
  collectionsByMethod: { method: PaymentMethod; amount: number; count: number }[]
  expensesByCategory: { categoryId: string; name: LocalizedText; amount: number; count: number }[]
  payrollByPerson: { personId: string; amount: number; count: number }[]
}

export const initialExpenseCategories: ExpenseCategory[] = [
  { id: 'cat-utilities', name: { ar: 'المرافق', fr: 'Services', en: 'Utilities' }, active: true },
  { id: 'cat-supplies', name: { ar: 'المستلزمات', fr: 'Fournitures', en: 'Supplies' }, active: true },
  { id: 'cat-maintenance', name: { ar: 'الصيانة', fr: 'Maintenance', en: 'Maintenance' }, active: true },
  { id: 'cat-transport', name: { ar: 'النقل', fr: 'Transport', en: 'Transport' }, active: true },
  { id: 'cat-office', name: { ar: 'المكتب والمقر', fr: 'Bureau et administration', en: 'Office & administration' }, active: true },
  { id: 'cat-other', name: { ar: 'أخرى', fr: 'Autres', en: 'Other' }, active: true },
]

export const initialExpenses: Expense[] = [
  { id: 'exp-1', number: 'EXP-2026-0001', categoryId: 'cat-utilities', amount: 150_000, spentAt: '2026-10-05', description: 'فاتورة الكهرباء', reference: 'ELEC-1005', clientKey: 'seed-exp-1', method: 'cash', reversed: false },
  { id: 'exp-2', number: 'EXP-2026-0002', categoryId: 'cat-supplies', amount: 320_000, spentAt: '2026-10-12', description: 'قرطاسية وأدوات مدرسية', reference: 'FOUR-1012', clientKey: 'seed-exp-2', method: 'transfer', reversed: false },
  { id: 'exp-3', number: 'EXP-2026-0003', categoryId: 'cat-maintenance', amount: 85_000, spentAt: '2026-11-03', description: 'إصلاح مكيف القاعة A-12', reference: 'MAINT-1103', clientKey: 'seed-exp-3', method: 'cash', reversed: false },
  { id: 'exp-4', number: 'EXP-2026-0004', categoryId: 'cat-office', amount: 120_000, spentAt: '2026-11-08', description: 'اشتراكات مكتبية', reference: 'OFF-1108', clientKey: 'seed-exp-4', method: 'transfer', reversed: false },
  { id: 'exp-5', number: 'EXP-2026-0005', categoryId: 'cat-transport', amount: 200_000, spentAt: '2026-11-10', description: 'نقل رحلة ميدانية', reference: 'TRN-1110', clientKey: 'seed-exp-5', method: 'check', reversed: true, reversalReason: 'تم سدادها من حساب المدرسة', reversedAt: '2026-11-12' },
]

const staffPeople: Person[] = [
  { id: 'st-1', arabicName: 'أمينة بوعلام', latinName: 'Amina Boualam', role: { ar: 'المديرة', fr: 'Directrice', en: 'Director' }, kind: 'staff' },
  { id: 'st-2', arabicName: 'سلمى مرابط', latinName: 'Salma Merabet', role: { ar: 'سكرتارية', fr: 'Secrétariat', en: 'Secretary' }, kind: 'staff' },
  { id: 'st-3', arabicName: 'كريم بلقاسم', latinName: 'Karim Belkacem', role: { ar: 'محاسب', fr: 'Comptable', en: 'Accountant' }, kind: 'staff' },
  { id: 'st-4', arabicName: 'يوسف قاسمي', latinName: 'Youcef Gacemi', role: { ar: 'عامل نظافة', fr: 'Agent d’entretien', en: 'Caretaker' }, kind: 'staff' },
]

export const people: Person[] = [
  ...staffPeople,
  ...teachers.map((teacher) => ({
    id: teacher.id,
    arabicName: teacher.arabicName,
    latinName: teacher.latinName,
    role: { ar: 'أستاذ', fr: 'Enseignant', en: 'Teacher' },
    kind: 'teacher' as const,
    subjectIds: teacher.subjectIds,
  })),
]

export const initialContracts: SalaryContract[] = [
  { id: 'con-st-1', personId: 'st-1', type: 'monthly', rate: 4_500_000, effectiveFrom: '2026-09-01', active: true },
  { id: 'con-st-2', personId: 'st-2', type: 'monthly', rate: 2_800_000, effectiveFrom: '2026-09-01', active: true },
  { id: 'con-st-3', personId: 'st-3', type: 'monthly', rate: 3_200_000, effectiveFrom: '2026-09-01', active: true },
  { id: 'con-st-4', personId: 'st-4', type: 'monthly', rate: 1_500_000, effectiveFrom: '2026-09-01', active: true },
  { id: 'con-t1', personId: 't1', type: 'lesson', rate: 120_000, effectiveFrom: '2026-09-01', active: true },
  { id: 'con-t2', personId: 't2', type: 'hourly', rate: 250_000, effectiveFrom: '2026-09-01', active: true },
  { id: 'con-t3', personId: 't3', type: 'lesson', rate: 110_000, effectiveFrom: '2026-09-01', active: true },
  { id: 'con-t4', personId: 't4', type: 'hourly', rate: 240_000, effectiveFrom: '2026-09-01', active: true },
]

export const initialPayslips: Payslip[] = [
  { id: 'ps-1', number: 'PAYR-2026-0001', contractId: 'con-st-1', personId: 'st-1', period: '2026-10', units: 0, base: 4_500_000, bonuses: 200_000, advances: 300_000, deductions: 0, net: 4_400_000, status: 'paid', generatedAt: '2026-10-28T09:00:00', paidAt: '2026-10-31', method: 'transfer', reference: 'SAL-OCT-01' },
  { id: 'ps-2', number: 'PAYR-2026-0002', contractId: 'con-st-2', personId: 'st-2', period: '2026-10', units: 0, base: 2_800_000, bonuses: 0, advances: 100_000, deductions: 50_000, net: 2_650_000, status: 'paid', generatedAt: '2026-10-28T09:05:00', paidAt: '2026-10-31', method: 'transfer', reference: 'SAL-OCT-02' },
  { id: 'ps-3', number: 'PAYR-2026-0003', contractId: 'con-t1', personId: 't1', period: '2026-10', units: 8, base: 960_000, bonuses: 0, advances: 0, deductions: 0, net: 960_000, status: 'open', generatedAt: '2026-10-28T09:10:00' },
  { id: 'ps-4', number: 'PAYR-2026-0004', contractId: 'con-t2', personId: 't2', period: '2026-10', units: 12, base: 3_000_000, bonuses: 100_000, advances: 200_000, deductions: 0, net: 2_900_000, status: 'paid', generatedAt: '2026-10-28T09:15:00', paidAt: '2026-10-31', method: 'cash', reference: 'SAL-OCT-04' },
  { id: 'ps-5', number: 'PAYR-2026-0005', contractId: 'con-t3', personId: 't3', period: '2026-10', units: 6, base: 660_000, bonuses: 0, advances: 0, deductions: 0, net: 660_000, status: 'void', generatedAt: '2026-10-28T09:20:00', voidReason: 'عقد موقوف', voidedAt: '2026-10-29' },
  { id: 'ps-6', number: 'PAYR-2026-0006', contractId: 'con-t4', personId: 't4', period: '2026-10', units: 10, base: 2_400_000, bonuses: 0, advances: 0, deductions: 0, net: 2_400_000, status: 'reversed', generatedAt: '2026-10-28T09:25:00', paidAt: '2026-10-31', method: 'cash', reference: 'SAL-OCT-06', reversalReason: 'تحويلة بنكية بديلة', reversedAt: '2026-11-02' },
]

export const initialCashClosings: CashClosing[] = [
  { id: 'close-2', date: '2026-10-31', opening: 10_000_000, cashIn: 0, cashOut: 3_050_000, expected: 6_950_000, counted: 6_900_000, variance: -50_000, note: 'إغلاق شهر أكتوبر', createdAt: '2026-10-31T17:45:00' },
  { id: 'close-1', date: '2026-09-30', opening: 0, cashIn: 0, cashOut: 0, expected: 10_000_000, counted: 10_000_000, variance: 0, note: 'رصيد افتتاحي', createdAt: '2026-09-30T17:30:00' },
]

export function localizedName(text: LocalizedText | undefined, locale: Locale): string {
  if (!text) return ''
  return text[locale] || text.ar || ''
}

export function personName(person: Person | undefined, locale: Locale): string {
  if (!person) return ''
  return locale === 'ar' ? person.arabicName : person.latinName
}

export function personRole(person: Person | undefined, locale: Locale): string {
  return person ? person.role[locale] || person.role.ar : ''
}

export function contractPerson(contract: SalaryContract | undefined): Person | undefined {
  return contract ? people.find((person) => person.id === contract.personId) : undefined
}

export function periodLabel(period: string, locale: Locale): string {
  if (!period) return ''
  const date = new Date(`${period}-01T00:00:00`)
  if (Number.isNaN(date.getTime())) return period
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-DZ' : locale === 'fr' ? 'fr-DZ' : 'en-GB', { month: 'long', year: 'numeric' }).format(date)
}

function minutesOf(time: string) {
  const [hours, minutes] = time.split(':').map(Number)
  return (hours || 0) * 60 + (minutes || 0)
}

export function lessonUnits(teacherId: string, period: string): { lessons: number; hours: number } {
  const lessons = initialLessons.filter((lesson) => lesson.teacherId === teacherId
    && lesson.date.startsWith(period) && lesson.status !== 'cancelled')
  return {
    lessons: lessons.length,
    hours: lessons.reduce((sum, lesson) => sum + (minutesOf(lesson.end) - minutesOf(lesson.start)) / 60, 0),
  }
}

export function activeExpenses(expenses: Expense[]): Expense[] {
  return expenses.filter((expense) => !expense.reversed)
}

export function cashMovements(from: string, to: string, payments: Payment[], expenses: Expense[], payslips: Payslip[]): CashMovement {
  const inRange = (date: string) => Boolean(date) && (!from || date > from) && date <= to
  const cashIn = activePayments(payments)
    .filter((payment) => payment.method === 'cash' && inRange(payment.receivedAt))
    .reduce((sum, payment) => sum + payment.amount, 0)
  const expenseOut = activeExpenses(expenses)
    .filter((expense) => expense.method === 'cash' && inRange(expense.spentAt))
    .reduce((sum, expense) => sum + expense.amount, 0)
  const payrollOut = payslips
    .filter((payslip) => payslip.status === 'paid' && payslip.method === 'cash' && payslip.paidAt && inRange(payslip.paidAt))
    .reduce((sum, payslip) => sum + payslip.net, 0)
  return { cashIn, cashOut: expenseOut + payrollOut }
}

export function resultForPeriod(
  from: string,
  to: string,
  payments: Payment[],
  expenses: Expense[],
  payslips: Payslip[],
  categories: ExpenseCategory[],
): PeriodResult {
  const inRange = (date: string) => Boolean(date) && (!from || date >= from) && date <= to
  const collected = activePayments(payments).filter((payment) => inRange(payment.receivedAt))
  const spent = activeExpenses(expenses).filter((expense) => inRange(expense.spentAt))
  const paidSlips = payslips.filter((payslip) => payslip.status === 'paid' && payslip.paidAt && inRange(payslip.paidAt))
  const collectionsByMethod = (['cash', 'card', 'transfer', 'check'] as PaymentMethod[]).map((method) => ({
    method,
    amount: collected.filter((payment) => payment.method === method).reduce((sum, payment) => sum + payment.amount, 0),
    count: collected.filter((payment) => payment.method === method).length,
  }))
  const expensesByCategory = categories.map((category) => ({
    categoryId: category.id,
    name: category.name,
    amount: spent.filter((expense) => expense.categoryId === category.id).reduce((sum, expense) => sum + expense.amount, 0),
    count: spent.filter((expense) => expense.categoryId === category.id).length,
  }))
  const payrollByPerson = people.map((person) => ({
    personId: person.id,
    amount: paidSlips.filter((payslip) => payslip.personId === person.id).reduce((sum, payslip) => sum + payslip.net, 0),
    count: paidSlips.filter((payslip) => payslip.personId === person.id).length,
  })).filter((row) => row.count > 0)
  const collectionsTotal = collected.reduce((sum, payment) => sum + payment.amount, 0)
  const expensesTotal = spent.reduce((sum, expense) => sum + expense.amount, 0)
  const payrollTotal = paidSlips.reduce((sum, payslip) => sum + payslip.net, 0)
  return {
    collectionsTotal,
    expensesTotal,
    payrollTotal,
    totalIn: collectionsTotal,
    totalOut: expensesTotal + payrollTotal,
    net: collectionsTotal - expensesTotal - payrollTotal,
    collectionCount: collected.length,
    expenseCount: spent.length,
    payslipCount: paidSlips.length,
    collectionsByMethod,
    expensesByCategory,
    payrollByPerson,
  }
}
