import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import {
  AlertCircle, Banknote, CircleDollarSign, FileText, Plus, Printer, RotateCcw, UserRound, Users, X,
} from 'lucide-react'
import { Button, ConfirmDialog, StatusBadge } from './components'
import { formatMoney } from './api'
import type { Locale } from './i18n'
import { financeTranslations, type FinanceTranslation } from './financeI18n'
import { groups, initialStudents, type Student } from './schoolData'
import { initialLessons } from './scheduleData'
import {
  activePayments,
  invoiceBalance,
  invoiceStatus,
  localized,
  paidForInvoice,
  planName,
  studentCredit,
  studentLabel,
  studentsForAssignment,
  type Allocation,
  type BillingPeriod,
  type BillingSkip,
  type FeePlan,
  type Invoice,
  type LocalizedText,
  type Payment,
  type PaymentMethod,
} from './financeData'
import type { FinanceStore } from './financeStore'
import type { AccountingStore } from './accountingStore'
import { resultForPeriod } from './accountingData'

export type FinanceTab = 'plans' | 'billing' | 'invoices' | 'payments' | 'studentFees' | 'reports'

type PaymentMode = 'automatic' | 'explicit'
type PaymentForm = {
  studentId: string
  method: PaymentMethod
  amount: string
  receivedAt: string
  reference: string
  clientKey: string
  mode: PaymentMode
}
type ReportTab = 'collections' | 'billing' | 'receivables' | 'summary' | 'profitLoss'
type AgingKey = 'current' | 'days1to30' | 'days31to60' | 'days61to90' | 'days90plus'

const moneyLocale: Record<Locale, string> = { ar: 'ar-DZ', fr: 'fr-DZ', en: 'en-GB' }

function createClientKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return `PAY-${crypto.randomUUID()}`
  return `PAY-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

function emptyPaymentForm(): PaymentForm {
  return {
    studentId: initialStudents[0].id,
    method: 'cash',
    amount: '',
    receivedAt: new Date().toISOString().slice(0, 10),
    reference: '',
    clientKey: createClientKey(),
    mode: 'automatic',
  }
}

function parseMoney(text: string) {
  const value = Number(text)
  return Number.isFinite(value) && value > 0 ? Math.round(value * 100) : 0
}

function paymentNumber(payment: Payment) {
  return `RCP-${payment.id.replace(/^pay-/, '').slice(0, 8).toUpperCase()}`
}

function formatDate(value: string, locale: Locale) {
  if (!value) return ''
  const date = new Date(value.length === 7 ? `${value}-01T00:00:00` : `${value}T00:00:00`)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat(moneyLocale[locale], { day: '2-digit', month: 'short', year: 'numeric' }).format(date)
}

function billingLabels(form: {
  periodType: BillingPeriod
  month: string
  term: string
  lessonId: string
}, translations: Record<Locale, FinanceTranslation>): LocalizedText {
  const build = (locale: Locale) => {
    const t = translations[locale]
    if (form.periodType === 'month') {
      return new Intl.DateTimeFormat(moneyLocale[locale], { month: 'long', year: 'numeric' })
        .format(new Date(`${form.month}-01T00:00:00`))
    }
    if (form.periodType === 'term') {
      return form.term === '1' ? t.firstTerm : form.term === '2' ? t.secondTerm : t.thirdTerm
    }
    const lesson = initialLessons.find((item) => item.id === form.lessonId)
    return `${formatDate(lesson?.date ?? '', locale)} · ${t.lesson}`
  }
  return { ar: build('ar'), fr: build('fr'), en: build('en') }
}

function agingBucket(dueAt: string): AgingKey {
  const due = new Date(`${dueAt}T00:00:00`).getTime()
  const days = Math.ceil((Date.now() - due) / 86_400_000)
  if (days <= 0) return 'current'
  if (days <= 30) return 'days1to30'
  if (days <= 60) return 'days31to60'
  if (days <= 90) return 'days61to90'
  return 'days90plus'
}

export default function FinanceModule({ locale, tab, onTabChange, store, accounting }: {
  locale: Locale
  tab: FinanceTab
  onTabChange: (tab: FinanceTab) => void
  store: FinanceStore
  accounting: AccountingStore
}) {
  const t = financeTranslations[locale]
  const money = (value: number) => formatMoney(value, moneyLocale[locale])
  const [toast, setToast] = useState('')
  const [planModal, setPlanModal] = useState(false)
  const [planForm, setPlanForm] = useState({ ar: '', fr: '', en: '', amount: '', discount: '' })
  const [planError, setPlanError] = useState('')
  const [assignModal, setAssignModal] = useState(false)
  const [assignForm, setAssignForm] = useState<{ planId: string; scope: 'group' | 'student'; targetId: string }>({ planId: 'plan-tuition', scope: 'group', targetId: groups[0].id })
  const [assignError, setAssignError] = useState('')
  const [revokeId, setRevokeId] = useState<string | null>(null)
  const [invoiceModal, setInvoiceModal] = useState(false)
  const [invoiceForm, setInvoiceForm] = useState({ studentId: initialStudents[0].id, description: '', amount: '', issuedAt: new Date().toISOString().slice(0, 10), dueAt: new Date().toISOString().slice(0, 10) })
  const [invoiceError, setInvoiceError] = useState('')
  const [feeModal, setFeeModal] = useState<{ mode: 'create' | 'edit'; id?: string } | null>(null)
  const [feeForm, setFeeForm] = useState({ studentId: initialStudents[0].id, planId: 'plan-tuition', startsOn: new Date().toISOString().slice(0, 10), discountType: '' as '' | 'percent' | 'fixed', discountValue: '' })
  const [feeError, setFeeError] = useState('')
  const [billingForm, setBillingForm] = useState({
    periodType: 'term' as BillingPeriod,
    month: new Date().toISOString().slice(0, 7),
    term: '1',
    lessonId: initialLessons[0]?.id ?? '',
    dueAt: '2026-12-31',
  })
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<'all' | 'open' | 'partial' | 'paid' | 'void'>('all')
  const [invoiceStudentFilter, setInvoiceStudentFilter] = useState('all')
  const [voidTarget, setVoidTarget] = useState<{ id: string; reason: string } | null>(null)
  const [printInvoiceId, setPrintInvoiceId] = useState<string | null>(null)
  const [paymentModal, setPaymentModal] = useState(false)
  const [paymentForm, setPaymentForm] = useState<PaymentForm>(emptyPaymentForm)
  const [allocationText, setAllocationText] = useState<Record<string, string>>({})
  const [paymentError, setPaymentError] = useState('')
  const [paymentStudentFilter, setPaymentStudentFilter] = useState('all')
  const [reverseTarget, setReverseTarget] = useState<{ id: string; reason: string } | null>(null)
  const [printPaymentId, setPrintPaymentId] = useState<string | null>(null)
  const [reportTab, setReportTab] = useState<ReportTab>('collections')
  const [reportFrom, setReportFrom] = useState('2026-09-01')
  const [reportTo, setReportTo] = useState(new Date().toISOString().slice(0, 10))

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 3800)
    return () => window.clearTimeout(timer)
  }, [toast])

  const studentById = useMemo(() => new Map(initialStudents.map((student) => [student.id, student])), [])
  const planById = useMemo(() => new Map(store.plans.map((plan) => [plan.id, plan])), [store.plans])
  const activePaymentsList = useMemo(() => activePayments(store.payments), [store.payments])

  const filteredInvoices = useMemo(() => store.invoices.filter((invoice) => {
    if (invoiceStatusFilter !== 'all' && invoiceStatus(invoice, store.payments) !== invoiceStatusFilter) return false
    if (invoiceStudentFilter !== 'all' && invoice.studentId !== invoiceStudentFilter) return false
    return true
  }).sort((a, b) => b.issuedAt.localeCompare(a.issuedAt) || b.number.localeCompare(a.number)), [store.invoices, store.payments, invoiceStatusFilter, invoiceStudentFilter])

  const filteredPayments = useMemo(() => store.payments.filter((payment) =>
    paymentStudentFilter === 'all' || payment.studentId === paymentStudentFilter)
    .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt)), [store.payments, paymentStudentFilter])

  const paymentInvoices = useMemo(() => store.invoices
    .filter((invoice) => invoice.studentId === paymentForm.studentId
      && ['open', 'partial'].includes(invoiceStatus(invoice, store.payments)))
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt)), [store.invoices, store.payments, paymentForm.studentId])

  const allocationTotal = paymentInvoices.reduce((sum, invoice) => sum + parseMoney(allocationText[invoice.id] ?? ''), 0)
  const paymentCredit = studentCredit(paymentForm.studentId, store.payments)

  const collectedTotal = activePaymentsList.reduce((sum, payment) => sum + payment.amount, 0)
  const collectedByMethod = (['cash', 'card', 'transfer', 'check'] as PaymentMethod[]).map((method) => ({
    method,
    amount: activePaymentsList.filter((payment) => payment.method === method).reduce((sum, payment) => sum + payment.amount, 0),
    count: activePaymentsList.filter((payment) => payment.method === method).length,
  }))
  const collectedByMonth = Object.entries(activePaymentsList.reduce<Record<string, number>>((acc, payment) => {
    const key = payment.receivedAt.slice(0, 7)
    acc[key] = (acc[key] ?? 0) + payment.amount
    return acc
  }, {})).sort((a, b) => b[0].localeCompare(a[0]))

  const nonVoidInvoices = store.invoices.filter((invoice) => !invoice.voided)
  const billedTotal = nonVoidInvoices.reduce((sum, invoice) => sum + invoice.total, 0)
  const appliedTotal = nonVoidInvoices.reduce((sum, invoice) => sum + paidForInvoice(invoice.id, store.payments), 0)
  const receivables = nonVoidInvoices
    .map((invoice) => ({ invoice, balance: invoiceBalance(invoice, store.payments) }))
    .filter((row) => row.balance > 0)
    .sort((a, b) => a.invoice.dueAt.localeCompare(b.invoice.dueAt))
  const outstandingTotal = receivables.reduce((sum, row) => sum + row.balance, 0)
  const creditTotal = activePaymentsList.reduce((sum, payment) => sum + payment.surplus, 0)
  const aging = (['current', 'days1to30', 'days31to60', 'days61to90', 'days90plus'] as AgingKey[]).map((key) => ({
    key,
    amount: receivables.filter((row) => agingBucket(row.invoice.dueAt) === key).reduce((sum, row) => sum + row.balance, 0),
    count: receivables.filter((row) => agingBucket(row.invoice.dueAt) === key).length,
  }))
  const planReport = store.plans.map((plan) => {
    const planInvoices = nonVoidInvoices.filter((invoice) => invoice.planId === plan.id)
    const billed = planInvoices.reduce((sum, invoice) => sum + invoice.total, 0)
    const collected = planInvoices.reduce((sum, invoice) => sum + paidForInvoice(invoice.id, store.payments), 0)
    return { plan, count: planInvoices.length, billed, collected, outstanding: billed - collected }
  })

  const profitLoss = useMemo(() => resultForPeriod(reportFrom, reportTo, store.payments, accounting.expenses, accounting.payslips, accounting.categories), [reportFrom, reportTo, store.payments, accounting.expenses, accounting.payslips, accounting.categories])
  const summaryInPeriod = useMemo(() => {
    const inRange = (date: string) => (!reportFrom || date >= reportFrom) && (!reportTo || date <= reportTo)
    const billed = store.invoices.filter((invoice) => !invoice.voided && inRange(invoice.issuedAt))
    const collected = activePaymentsList.filter((payment) => inRange(payment.receivedAt))
    const outstanding = billed.reduce((sum, invoice) => sum + invoiceBalance(invoice, store.payments), 0)
    const receivables = store.invoices.filter((invoice) => !invoice.voided && invoiceBalance(invoice, store.payments) > 0 && inRange(invoice.dueAt))
    return {
      billedTotal: billed.reduce((sum, invoice) => sum + invoice.total, 0),
      collectedTotal: collected.reduce((sum, payment) => sum + payment.amount, 0),
      outstanding,
      billedCount: billed.length,
      collectedCount: collected.length,
      overdueCount: receivables.filter((invoice) => invoice.dueAt < new Date().toISOString().slice(0, 10)).length,
      credit: activePaymentsList.reduce((sum, payment) => sum + payment.surplus, 0),
    }
  }, [store.invoices, store.payments, activePaymentsList, reportFrom, reportTo])

  const lastRun = store.runs[0]
  const tabs: { id: FinanceTab; label: string }[] = [
    { id: 'plans', label: t.plans }, { id: 'billing', label: t.billing }, { id: 'invoices', label: t.invoices },
    { id: 'payments', label: t.payments }, { id: 'studentFees', label: t.studentFees }, { id: 'reports', label: t.reports },
  ]

  function statusLabel(status: ReturnType<typeof invoiceStatus>) {
    return status === 'paid' ? t.paidStatus : status === 'open' ? t.open : status === 'partial' ? t.partial : t.void
  }

  function statusTone(status: ReturnType<typeof invoiceStatus>): 'success' | 'warning' | 'danger' {
    return status === 'paid' ? 'success' : status === 'void' ? 'danger' : 'warning'
  }

  function methodLabel(method: PaymentMethod) {
    return method === 'cash' ? t.cash : method === 'card' ? t.card : method === 'transfer' ? t.transfer : t.check
  }

  function skipLabel(skip: BillingSkip) {
    const reason = skip.reason === 'already-billed' ? t.alreadyBilled
      : skip.reason === 'inactive-plan' ? t.inactivePlan : t.inactiveStudent
    const student = studentLabel(studentById.get(skip.studentId), locale) || skip.studentId
    const plan = planName(planById.get(skip.planId), locale) || skip.planId
    return `${student} · ${plan} · ${reason}`
  }

  function openPayment(studentId?: string) {
    setPaymentForm({ ...emptyPaymentForm(), studentId: studentId ?? initialStudents[0].id })
    setAllocationText({})
    setPaymentError('')
    setPaymentModal(true)
    onTabChange('payments')
  }

  function openManualInvoice(studentId?: string) {
    setInvoiceForm({ studentId: studentId ?? initialStudents[0].id, description: '', amount: '', issuedAt: new Date().toISOString().slice(0, 10), dueAt: new Date().toISOString().slice(0, 10) })
    setInvoiceError('')
    setInvoiceModal(true)
  }

  function openStudentFee(edit?: { id: string; studentId: string; planId: string; startsOn?: string; discountType?: 'percent' | 'fixed'; discountValue?: number }) {
    if (edit) {
      setFeeForm({ studentId: edit.studentId, planId: edit.planId, startsOn: edit.startsOn || new Date().toISOString().slice(0, 10), discountType: edit.discountType ?? '', discountValue: edit.discountValue ? String(edit.discountValue / (edit.discountType === 'percent' ? 1 : 100)) : '' })
      setFeeModal({ mode: 'edit', id: edit.id })
    } else {
      setFeeForm({ studentId: initialStudents[0].id, planId: store.plans[0]?.id ?? 'plan-tuition', startsOn: new Date().toISOString().slice(0, 10), discountType: '', discountValue: '' })
      setFeeModal({ mode: 'create' })
    }
    setFeeError('')
  }

  function submitPlan(event: FormEvent) {
    event.preventDefault()
    if (!planForm.ar.trim()) { setPlanError(t.planRequired); return }
    const amount = parseMoney(planForm.amount)
    const discount = Math.round(Number(planForm.discount || 0) * 100)
    if (!amount) { setPlanError(t.invalidPlanAmount); return }
    if (!Number.isFinite(discount) || discount < 0 || discount >= amount) { setPlanError(t.invalidDiscount); return }
    store.createPlan({
      name: { ar: planForm.ar.trim(), fr: planForm.fr.trim() || planForm.ar.trim(), en: planForm.en.trim() || planForm.ar.trim() },
      amount, discount,
    })
    setPlanForm({ ar: '', fr: '', en: '', amount: '', discount: '' })
    setPlanError('')
    setPlanModal(false)
    setToast(t.planCreated)
  }

  function submitManualInvoice(event: FormEvent) {
    event.preventDefault()
    if (!invoiceForm.description.trim()) { setInvoiceError(t.descriptionRequired); return }
    const amount = parseMoney(invoiceForm.amount)
    if (!amount) { setInvoiceError(t.invalidPaymentAmount); return }
    if (!invoiceForm.dueAt) { setInvoiceError(t.dueDateRequired); return }
    store.createManualInvoice({
      studentId: invoiceForm.studentId,
      description: invoiceForm.description.trim(),
      amount,
      issuedAt: invoiceForm.issuedAt || new Date().toISOString().slice(0, 10),
      dueAt: invoiceForm.dueAt,
    })
    setInvoiceModal(false)
    setInvoiceError('')
    setToast(t.invoiceCreated)
  }

  function submitStudentFee(event: FormEvent) {
    event.preventDefault()
    if (!feeForm.studentId || !feeForm.planId || !feeForm.startsOn) { setFeeError(t.required); return }
    const discountType = feeForm.discountType || undefined
    const raw = feeForm.discountValue === '' ? 0 : Number(feeForm.discountValue)
    if (feeForm.discountType && (!Number.isFinite(raw) || raw < 0)) { setFeeError(t.invalidDiscount); return }
    if (feeForm.discountType === 'percent' && raw > 100) { setFeeError(t.invalidDiscount); return }
    const discountValue = discountType === 'percent' ? Math.round(raw) : Math.round(raw * 100)
    const payload = { studentId: feeForm.studentId, planId: feeForm.planId, startsOn: feeForm.startsOn, discountType, discountValue: discountType ? discountValue : undefined }
    if (feeModal?.mode === 'edit' && feeModal.id) {
      store.updateStudentFee(feeModal.id, payload)
      setToast(t.studentFeeUpdated)
    } else {
      const result = store.createStudentFee(payload)
      setToast(result.created ? t.studentFeeSaved : t.studentFeeDuplicate)
    }
    setFeeModal(null)
    setFeeError('')
  }

  function submitAssignment(event: FormEvent) {
    event.preventDefault()
    if (!assignForm.targetId) { setAssignError(t.required); return }
    const saved = store.assignPlan({ planId: assignForm.planId, scope: assignForm.scope, targetId: assignForm.targetId })
    setAssignError('')
    setAssignModal(false)
    setToast(saved ? t.assignmentSaved : t.assignmentDuplicate)
  }

  function submitBilling(event: FormEvent) {
    event.preventDefault()
    const periodKey = billingForm.periodType === 'month' ? billingForm.month
      : billingForm.periodType === 'term' ? billingForm.term : billingForm.lessonId
    if (!periodKey) { setToast(t.required); return }
    const run = store.runBilling({
      periodType: billingForm.periodType,
      periodKey,
      label: billingLabels(billingForm, financeTranslations),
      dueAt: billingForm.dueAt,
    })
    setToast(t.runCreated.replace('{created}', String(run.createdInvoiceIds.length)).replace('{skipped}', String(run.skipped.length)))
  }

  function submitPayment(event: FormEvent) {
    event.preventDefault()
    const amount = parseMoney(paymentForm.amount)
    if (!amount) { setPaymentError(t.invalidPaymentAmount); return }
    let allocations: Allocation[] | undefined
    if (paymentForm.mode === 'explicit') {
      allocations = paymentInvoices.map((invoice) => ({
        invoiceId: invoice.id,
        amount: parseMoney(allocationText[invoice.id] ?? ''),
      })).filter((allocation) => allocation.amount > 0)
      const tooHigh = allocations.some((allocation) => {
        const invoice = store.invoices.find((item) => item.id === allocation.invoiceId)
        return invoice ? allocation.amount > invoiceBalance(invoice, store.payments) : true
      })
      if (allocationTotal > amount || tooHigh) { setPaymentError(t.allocationTooHigh); return }
    }
    const result = store.recordPayment({
      clientKey: paymentForm.clientKey.trim() || createClientKey(),
      studentId: paymentForm.studentId,
      method: paymentForm.method,
      amount,
      receivedAt: paymentForm.receivedAt || new Date().toISOString().slice(0, 10),
      reference: paymentForm.reference.trim(),
      allocations,
    })
    setPaymentError('')
    if (result.duplicate) { setToast(t.duplicatePayment); return }
    setPaymentModal(false)
    setPaymentForm(emptyPaymentForm())
    setAllocationText({})
    setToast(paymentInvoices.length ? t.paymentRecorded : t.noOpenInvoices)
  }

  function submitVoid(event: FormEvent) {
    event.preventDefault()
    if (!voidTarget) return
    if (!voidTarget.reason.trim()) { setToast(t.required); return }
    const saved = store.voidInvoice(voidTarget.id, voidTarget.reason)
    setToast(saved ? t.voidSuccess : t.voidBlocked)
    setVoidTarget(null)
  }

  function submitReverse(event: FormEvent) {
    event.preventDefault()
    if (!reverseTarget) return
    if (!reverseTarget.reason.trim()) { setToast(t.required); return }
    const saved = store.reversePayment(reverseTarget.id, reverseTarget.reason)
    setToast(saved ? t.reverseSuccess : t.alreadyReversed)
    setReverseTarget(null)
  }

  const printInvoice = printInvoiceId ? store.invoices.find((invoice) => invoice.id === printInvoiceId) : undefined
  const printPayment = printPaymentId ? store.payments.find((payment) => payment.id === printPaymentId) : undefined

  return <div className="finance-page">
    <section className="academic-heading finance-heading">
      <div><span className="page-kicker">{t.finance}</span><h1>{t.title}</h1><p>{t.subtitle}</p></div>
      <span className="scope-note"><CircleDollarSign size={14} />{money(outstandingTotal)} · {t.outstanding}</span>
    </section>

    {toast && <div className="academic-toast finance-toast" role="status"><span>{toast}</span><button onClick={() => setToast('')} aria-label={t.close}><X size={15} /></button></div>}

    <nav className="academic-tabs finance-tabs" aria-label={t.title}>
      {tabs.map((item) => <button key={item.id} className={tab === item.id ? 'active' : ''} onClick={() => onTabChange(item.id)}>{item.label}</button>)}
    </nav>

    <div className="exam-stack finance-stack">
      {tab === 'plans' && renderPlans()}
      {tab === 'billing' && renderBilling()}
      {tab === 'invoices' && renderInvoices()}
      {tab === 'payments' && renderPayments()}
      {tab === 'studentFees' && renderStudentFees()}
      {tab === 'reports' && renderReports()}
    </div>

    {planModal && <form className="academic-modal-backdrop" onSubmit={submitPlan}>
      <div className="academic-modal finance-modal">
        <header><h2>{t.newPlan}</h2><button type="button" onClick={() => { setPlanModal(false); setPlanError('') }} aria-label={t.close}><X size={17} /></button></header>
        <div className="finance-modal-body">
          <div className="form-grid three">
            <label className="academic-field"><span>{t.nameAr}</span><input className="ds-input" value={planForm.ar} onChange={(event) => setPlanForm({ ...planForm, ar: event.target.value })} required /></label>
            <label className="academic-field"><span>{t.nameFr}</span><input className="ds-input" value={planForm.fr} onChange={(event) => setPlanForm({ ...planForm, fr: event.target.value })} /></label>
            <label className="academic-field"><span>{t.nameEn}</span><input className="ds-input" value={planForm.en} onChange={(event) => setPlanForm({ ...planForm, en: event.target.value })} /></label>
          </div>
          <div className="form-grid two">
            <label className="academic-field"><span>{t.amount}</span><div className="finance-money-input"><input className="ds-input" inputMode="decimal" value={planForm.amount} onChange={(event) => setPlanForm({ ...planForm, amount: event.target.value })} placeholder="0.00" /><b>د.ج</b></div></label>
            <label className="academic-field"><span>{t.discount}</span><div className="finance-money-input"><input className="ds-input" inputMode="decimal" value={planForm.discount} onChange={(event) => setPlanForm({ ...planForm, discount: event.target.value })} placeholder="0.00" /><b>د.ج</b></div></label>
          </div>
          {planError && <p className="finance-form-error"><AlertCircle size={14} />{planError}</p>}
        </div>
        <footer><div className="footer-spacer" /><Button variant="secondary" type="button" onClick={() => { setPlanModal(false); setPlanError('') }}>{t.cancel}</Button><Button type="submit">{t.save}</Button></footer>
      </div>
    </form>}

    {assignModal && <form className="academic-modal-backdrop" onSubmit={submitAssignment}>
      <div className="academic-modal finance-modal">
        <header><h2>{t.assignPlan}</h2><button type="button" onClick={() => { setAssignModal(false); setAssignError('') }} aria-label={t.close}><X size={17} /></button></header>
        <div className="finance-modal-body">
          <div className="form-grid three">
            <label className="academic-field"><span>{t.planName}</span><select className="ds-input" value={assignForm.planId} onChange={(event) => setAssignForm({ ...assignForm, planId: event.target.value })}>{store.plans.map((plan) => <option key={plan.id} value={plan.id}>{planName(plan, locale)}</option>)}</select></label>
            <label className="academic-field"><span>{t.scope}</span><select className="ds-input" value={assignForm.scope} onChange={(event) => {
              const scope = event.target.value as 'group' | 'student'
              setAssignForm({ ...assignForm, scope, targetId: scope === 'group' ? groups[0].id : initialStudents[0].id })
            }}><option value="group">{t.group}</option><option value="student">{t.student}</option></select></label>
            <label className="academic-field"><span>{t.target}</span><select className="ds-input" value={assignForm.targetId} onChange={(event) => setAssignForm({ ...assignForm, targetId: event.target.value })}>
              {(assignForm.scope === 'group' ? groups.map((group) => ({ id: group.id, label: group.id })) : initialStudents.map((student) => ({ id: student.id, label: studentLabel(student, locale) })))
                .map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select></label>
          </div>
          {assignError && <p className="finance-form-error"><AlertCircle size={14} />{assignError}</p>}
        </div>
        <footer><div className="footer-spacer" /><Button variant="secondary" type="button" onClick={() => { setAssignModal(false); setAssignError('') }}>{t.cancel}</Button><Button type="submit">{t.save}</Button></footer>
      </div>
    </form>}

    {invoiceModal && <form className="academic-modal-backdrop" onSubmit={submitManualInvoice}>
      <div className="academic-modal finance-modal">
        <header><h2>{t.newInvoice}</h2><button type="button" onClick={() => { setInvoiceModal(false); setInvoiceError('') }} aria-label={t.close}><X size={17} /></button></header>
        <div className="finance-modal-body">
          <div className="form-grid two">
            <label className="academic-field"><span>{t.student}</span><select className="ds-input" value={invoiceForm.studentId} onChange={(event) => setInvoiceForm({ ...invoiceForm, studentId: event.target.value })}>{initialStudents.map((student) => <option key={student.id} value={student.id}>{studentLabel(student, locale)}</option>)}</select></label>
            <label className="academic-field"><span>{t.amount}</span><div className="finance-money-input"><input className="ds-input" inputMode="decimal" value={invoiceForm.amount} onChange={(event) => setInvoiceForm({ ...invoiceForm, amount: event.target.value })} placeholder="0.00" /><b>د.ج</b></div></label>
          </div>
          <label className="academic-field"><span>{t.description}</span><input className="ds-input" value={invoiceForm.description} onChange={(event) => setInvoiceForm({ ...invoiceForm, description: event.target.value })} placeholder={t.descriptionHint} required /></label>
          <div className="form-grid two">
            <label className="academic-field"><span>{t.issueDate}</span><input className="ds-input" type="date" value={invoiceForm.issuedAt} onChange={(event) => setInvoiceForm({ ...invoiceForm, issuedAt: event.target.value })} /></label>
            <label className="academic-field"><span>{t.dueDate}</span><input className="ds-input" type="date" value={invoiceForm.dueAt} onChange={(event) => setInvoiceForm({ ...invoiceForm, dueAt: event.target.value })} required /></label>
          </div>
          {invoiceError && <p className="finance-form-error"><AlertCircle size={14} />{invoiceError}</p>}
        </div>
        <footer><div className="footer-spacer" /><Button variant="secondary" type="button" onClick={() => { setInvoiceModal(false); setInvoiceError('') }}>{t.cancel}</Button><Button type="submit">{t.createInvoice}</Button></footer>
      </div>
    </form>}

    {feeModal && <form className="academic-modal-backdrop" onSubmit={submitStudentFee}>
      <div className="academic-modal finance-modal">
        <header><h2>{feeModal.mode === 'edit' ? t.editStudentFee : t.newStudentFee}</h2><button type="button" onClick={() => { setFeeModal(null); setFeeError('') }} aria-label={t.close}><X size={17} /></button></header>
        <div className="finance-modal-body">
          <div className="form-grid two">
            <label className="academic-field"><span>{t.student}</span><select className="ds-input" value={feeForm.studentId} onChange={(event) => setFeeForm({ ...feeForm, studentId: event.target.value })}>{initialStudents.map((student) => <option key={student.id} value={student.id}>{studentLabel(student, locale)}</option>)}</select></label>
            <label className="academic-field"><span>{t.planName}</span><select className="ds-input" value={feeForm.planId} onChange={(event) => setFeeForm({ ...feeForm, planId: event.target.value })}>{store.plans.map((plan) => <option key={plan.id} value={plan.id}>{planName(plan, locale)}</option>)}</select></label>
          </div>
          <div className="form-grid three">
            <label className="academic-field"><span>{t.startsOn}</span><input className="ds-input" type="date" value={feeForm.startsOn} onChange={(event) => setFeeForm({ ...feeForm, startsOn: event.target.value })} required /></label>
            <label className="academic-field"><span>{t.discountType}</span><select className="ds-input" value={feeForm.discountType} onChange={(event) => setFeeForm({ ...feeForm, discountType: event.target.value as '' | 'percent' | 'fixed' })}><option value="">{t.noDiscount}</option><option value="percent">{t.percent}</option><option value="fixed">{t.fixed}</option></select></label>
            <label className="academic-field"><span>{t.discountValue}</span><div className="finance-money-input"><input className="ds-input" inputMode="decimal" value={feeForm.discountValue} onChange={(event) => setFeeForm({ ...feeForm, discountValue: event.target.value })} placeholder={feeForm.discountType === 'percent' ? '0' : '0.00'} disabled={!feeForm.discountType} /><b>{feeForm.discountType === 'percent' ? '%' : 'د.ج'}</b></div></label>
          </div>
          {feeError && <p className="finance-form-error"><AlertCircle size={14} />{feeError}</p>}
        </div>
        <footer><div className="footer-spacer" /><Button variant="secondary" type="button" onClick={() => { setFeeModal(null); setFeeError('') }}>{t.cancel}</Button><Button type="submit">{t.save}</Button></footer>
      </div>
    </form>}

    <ConfirmDialog open={Boolean(revokeId)} title={t.revokeQuestion} confirmLabel={t.revoke} cancelLabel={t.cancel}
      onCancel={() => setRevokeId(null)} onConfirm={() => { if (revokeId) store.revokeAssignment(revokeId); setRevokeId(null); setToast(t.assignmentRevoked) }} />

    {paymentModal && <form className="academic-modal-backdrop" onSubmit={submitPayment}>
      <div className="academic-modal finance-modal payment-modal">
        <header><h2>{t.newPayment}</h2><button type="button" onClick={() => { setPaymentModal(false); setPaymentError('') }} aria-label={t.close}><X size={17} /></button></header>
        <div className="finance-modal-body">
          <div className="form-grid three">
            <label className="academic-field"><span>{t.student}</span><select className="ds-input" value={paymentForm.studentId} onChange={(event) => { setPaymentForm({ ...paymentForm, studentId: event.target.value }); setAllocationText({}) }}>{initialStudents.map((student) => <option key={student.id} value={student.id}>{studentLabel(student, locale)}</option>)}</select></label>
            <label className="academic-field"><span>{t.method}</span><select className="ds-input" value={paymentForm.method} onChange={(event) => setPaymentForm({ ...paymentForm, method: event.target.value as PaymentMethod })}>{(['cash', 'card', 'transfer', 'check'] as PaymentMethod[]).map((method) => <option key={method} value={method}>{methodLabel(method)}</option>)}</select></label>
            <label className="academic-field"><span>{t.amount}</span><div className="finance-money-input"><input className="ds-input" inputMode="decimal" value={paymentForm.amount} onChange={(event) => setPaymentForm({ ...paymentForm, amount: event.target.value })} placeholder="0.00" /><b>د.ج</b></div></label>
          </div>
          <div className="form-grid three">
            <label className="academic-field"><span>{t.receivedAt}</span><input className="ds-input" type="date" value={paymentForm.receivedAt} onChange={(event) => setPaymentForm({ ...paymentForm, receivedAt: event.target.value })} /></label>
            <label className="academic-field"><span>{t.reference}</span><input className="ds-input" value={paymentForm.reference} onChange={(event) => setPaymentForm({ ...paymentForm, reference: event.target.value })} /></label>
            <label className="academic-field"><span>{t.idempotencyKey}</span><div className="finance-key-input"><input className="ds-input" dir="ltr" value={paymentForm.clientKey} onChange={(event) => setPaymentForm({ ...paymentForm, clientKey: event.target.value })} /><button type="button" onClick={() => setPaymentForm({ ...paymentForm, clientKey: createClientKey() })} title={t.regenerate}><RotateCcw size={15} /></button></div></label>
          </div>
          <div className="finance-allocation-head">
            <label className="academic-field"><span>{t.allocationMode}</span><select className="ds-input" value={paymentForm.mode} onChange={(event) => setPaymentForm({ ...paymentForm, mode: event.target.value as PaymentMode })}><option value="automatic">{t.automatic}</option><option value="explicit">{t.explicit}</option></select></label>
            <div className="finance-credit-chip"><span>{t.availableCredit}</span><strong>{money(paymentCredit)}</strong></div>
          </div>
          {paymentForm.mode === 'explicit' && <div className="finance-allocation-list">
            {paymentInvoices.length === 0 && <p className="finance-hint">{t.noOpenInvoices}</p>}
            {paymentInvoices.map((invoice) => <div className="finance-allocation-row" key={invoice.id}>
              <div><strong>{invoice.number}</strong><small>{studentLabel(studentById.get(invoice.studentId), locale)} · {localized(invoice.label, locale)}</small></div>
              <span>{t.balance}: {money(invoiceBalance(invoice, store.payments))}</span>
              <div className="finance-money-input"><input className="ds-input" inputMode="decimal" value={allocationText[invoice.id] ?? ''} onChange={(event) => setAllocationText({ ...allocationText, [invoice.id]: event.target.value })} placeholder="0.00" /><b>د.ج</b></div>
            </div>)}
            <div className="finance-allocation-total"><span>{t.applied}: {money(allocationTotal)}</span><strong>{t.surplus}: {money(Math.max(0, parseMoney(paymentForm.amount) - allocationTotal))}</strong></div>
          </div>}
          {paymentError && <p className="finance-form-error"><AlertCircle size={14} />{paymentError}</p>}
        </div>
        <footer><div className="footer-spacer" /><Button variant="secondary" type="button" onClick={() => { setPaymentModal(false); setPaymentError('') }}>{t.cancel}</Button><Button type="submit">{t.recordPayment}</Button></footer>
      </div>
    </form>}

    {voidTarget && <form className="academic-modal-backdrop" onSubmit={submitVoid}>
      <div className="academic-modal finance-modal notice-modal">
        <header><h2>{t.voidQuestion}</h2><button type="button" onClick={() => setVoidTarget(null)} aria-label={t.close}><X size={17} /></button></header>
        <div className="finance-modal-body"><label className="academic-field"><span>{t.voidReason}</span><textarea className="ds-input" rows={3} value={voidTarget.reason} onChange={(event) => setVoidTarget({ ...voidTarget, reason: event.target.value })} required /></label></div>
        <footer><div className="footer-spacer" /><Button variant="secondary" type="button" onClick={() => setVoidTarget(null)}>{t.cancel}</Button><Button variant="danger" type="submit">{t.voidInvoice}</Button></footer>
      </div>
    </form>}

    {reverseTarget && <form className="academic-modal-backdrop" onSubmit={submitReverse}>
      <div className="academic-modal finance-modal notice-modal">
        <header><h2>{t.reverseQuestion}</h2><button type="button" onClick={() => setReverseTarget(null)} aria-label={t.close}><X size={17} /></button></header>
        <div className="finance-modal-body"><label className="academic-field"><span>{t.reverseReason}</span><textarea className="ds-input" rows={3} value={reverseTarget.reason} onChange={(event) => setReverseTarget({ ...reverseTarget, reason: event.target.value })} required /></label></div>
        <footer><div className="footer-spacer" /><Button variant="secondary" type="button" onClick={() => setReverseTarget(null)}>{t.cancel}</Button><Button variant="danger" type="submit">{t.reverse}</Button></footer>
      </div>
    </form>}

    {printInvoice && <PrintModal title={t.invoice} closeLabel={t.close} onClose={() => setPrintInvoiceId(null)} onPrint={t.print}>
      <InvoiceDocument invoice={printInvoice} student={studentById.get(printInvoice.studentId)} plan={printInvoice.planId ? planById.get(printInvoice.planId) : undefined} locale={locale} t={t} money={money} formatDate={formatDate} payments={store.payments} />
    </PrintModal>}

    {printPayment && <PrintModal title={t.receipt} closeLabel={t.close} onClose={() => setPrintPaymentId(null)} onPrint={t.print}>
      <ReceiptDocument payment={printPayment} student={studentById.get(printPayment.studentId)} invoices={store.invoices} locale={locale} t={t} money={money} formatDate={formatDate} />
    </PrintModal>}
  </div>

  function renderPlans() {
    return <>
      <section className="academic-panel">
        <header className="finance-panel-header"><div><h2>{t.plans}</h2><p>{t.plansSubtitle}</p></div><Button icon={<Plus size={16} />} onClick={() => { setPlanForm({ ar: '', fr: '', en: '', amount: '', discount: '' }); setPlanError(''); setPlanModal(true) }}>{t.newPlan}</Button></header>
        <div className="finance-metrics three">
          <div><span>{t.planCount}</span><strong>{store.plans.length}</strong></div>
          <div><span>{t.assignmentCount}</span><strong>{store.assignments.filter((item) => item.active).length}</strong></div>
          <div><span>{t.outstanding}</span><strong>{money(outstandingTotal)}</strong></div>
        </div>
        {store.plans.length === 0 ? <p className="finance-empty">{t.noPlans}</p> : <div className="table-wrap"><div className="table-scroll"><table className="finance-table">
          <thead><tr><th>{t.planName}</th><th>{t.amount}</th><th>{t.discount}</th><th>{t.netAmount}</th><th>{t.status}</th><th>{t.assignments}</th><th>{t.actions}</th></tr></thead>
          <tbody>{store.plans.map((plan) => {
            const count = store.assignments.filter((item) => item.active && item.planId === plan.id).length
            return <tr key={plan.id}>
              <td><strong>{planName(plan, locale)}</strong></td>
              <td dir="ltr">{money(plan.amount)}</td>
              <td dir="ltr">{money(plan.discount)}</td>
              <td dir="ltr"><strong>{money(Math.max(0, plan.amount - plan.discount))}</strong></td>
              <td><StatusBadge tone={plan.active ? 'success' : 'warning'}>{plan.active ? t.active : t.inactive}</StatusBadge></td>
              <td>{count}</td>
              <td><div className="finance-row-actions">
                <Button variant="secondary" onClick={() => { setAssignForm({ planId: plan.id, scope: 'group', targetId: groups[0].id }); setAssignError(''); setAssignModal(true) }}>{t.assign}</Button>
                <Button variant="ghost" onClick={() => store.setPlanActive(plan.id, !plan.active)}>{plan.active ? t.inactive : t.active}</Button>
              </div></td>
            </tr>
          })}</tbody>
        </table></div></div>}
      </section>

      <section className="academic-panel">
        <header className="finance-panel-header"><div><h2>{t.assignments}</h2><p>{t.plansSubtitle}</p></div></header>
        {store.assignments.filter((item) => item.active).length === 0 ? <p className="finance-empty">{t.noAssignments}</p> : <div className="table-wrap"><div className="table-scroll"><table className="finance-table">
          <thead><tr><th>{t.planName}</th><th>{t.scope}</th><th>{t.target}</th><th>{t.status}</th><th>{t.actions}</th></tr></thead>
          <tbody>{store.assignments.filter((item) => item.active).map((assignment) => {
            const target = assignment.scope === 'group'
              ? assignment.targetId
              : studentLabel(studentById.get(assignment.targetId), locale)
            const count = studentsForAssignment(assignment).length
            return <tr key={assignment.id}>
              <td><strong>{planName(planById.get(assignment.planId), locale)}</strong></td>
              <td>{assignment.scope === 'group' ? <span className="finance-scope"><Users size={13} />{t.group}</span> : <span className="finance-scope"><UserRound size={13} />{t.student}</span>}</td>
              <td>{target}<small>{t.studentCount}: {count}</small></td>
              <td><StatusBadge tone="success">{t.active}</StatusBadge></td>
              <td><Button variant="ghost" onClick={() => setRevokeId(assignment.id)}>{t.revoke}</Button></td>
            </tr>
          })}</tbody>
        </table></div></div>}
      </section>
    </>
  }

  function renderBilling() {
    return <>
      <section className="academic-panel">
        <header className="finance-panel-header"><div><h2>{t.billingRun}</h2><p>{t.billingSubtitle}</p></div></header>
        <form className="finance-run-form" onSubmit={submitBilling}>
          <label className="academic-field"><span>{t.periodType}</span><select className="ds-input" value={billingForm.periodType} onChange={(event) => setBillingForm({ ...billingForm, periodType: event.target.value as BillingPeriod })}><option value="month">{t.month}</option><option value="term">{t.term}</option><option value="lesson">{t.lesson}</option></select></label>
          {billingForm.periodType === 'month' && <label className="academic-field"><span>{t.period}</span><input className="ds-input" type="month" value={billingForm.month} onChange={(event) => setBillingForm({ ...billingForm, month: event.target.value })} /></label>}
          {billingForm.periodType === 'term' && <label className="academic-field"><span>{t.period}</span><select className="ds-input" value={billingForm.term} onChange={(event) => setBillingForm({ ...billingForm, term: event.target.value })}><option value="1">{t.firstTerm}</option><option value="2">{t.secondTerm}</option><option value="3">{t.thirdTerm}</option></select></label>}
          {billingForm.periodType === 'lesson' && <label className="academic-field"><span>{t.period}</span><select className="ds-input" value={billingForm.lessonId} onChange={(event) => setBillingForm({ ...billingForm, lessonId: event.target.value })}>{initialLessons.map((lesson) => <option key={lesson.id} value={lesson.id}>{formatDate(lesson.date, locale)} · {lesson.groupId}</option>)}</select></label>}
          <label className="academic-field"><span>{t.dueDate}</span><input className="ds-input" type="date" value={billingForm.dueAt} onChange={(event) => setBillingForm({ ...billingForm, dueAt: event.target.value })} /></label>
          <Button type="submit" icon={<FileText size={16} />}>{t.runBilling}</Button>
        </form>
        <p className="finance-hint"><AlertCircle size={13} />{t.billingHint} {t.invoiceNumberPreview}</p>
      </section>

      <section className="academic-panel">
        <header className="finance-panel-header"><div><h2>{t.runDetails}</h2><p>{t.billingSubtitle}</p></div></header>
        {lastRun ? <div className="finance-metrics three">
          <div><span>{t.period}</span><strong>{localized(lastRun.label, locale)}</strong></div>
          <div><span>{t.createdInvoices}</span><strong>{lastRun.createdInvoiceIds.length}</strong></div>
          <div><span>{t.skippedInvoices}</span><strong>{lastRun.skipped.length}</strong></div>
        </div> : <p className="finance-empty">{t.noRuns}</p>}
        {store.runs.length > 0 && <div className="table-wrap"><div className="table-scroll"><table className="finance-table">
          <thead><tr><th>{t.period}</th><th>{t.receivedAt}</th><th>{t.created}</th><th>{t.skipped}</th><th>{t.actions}</th></tr></thead>
          <tbody>{store.runs.map((run) => <tr key={run.id}>
            <td><strong>{localized(run.label, locale)}</strong><small>{run.periodType === 'month' ? t.month : run.periodType === 'term' ? t.term : t.lesson}</small></td>
            <td>{formatDate(run.createdAt.slice(0, 10), locale)}</td>
            <td><span className="finance-count success">{run.createdInvoiceIds.length}</span></td>
            <td><span className="finance-count warning">{run.skipped.length}</span></td>
            <td><details className="finance-details"><summary>{t.runDetails}</summary><ul>{run.skipped.map((skip, index) => <li key={`${skip.studentId}-${skip.planId}-${index}`}>{skipLabel(skip)}</li>)}{run.skipped.length === 0 && <li>{t.noTargets}</li>}</ul></details></td>
          </tr>)}</tbody>
        </table></div></div>}
      </section>
    </>
  }

  function renderInvoices() {
    return <section className="academic-panel">
      <header className="finance-panel-header"><div><h2>{t.invoiceList}</h2><p>{t.invoicesSubtitle}</p></div><div className="finance-row-actions"><Button variant="secondary" icon={<Plus size={16} />} onClick={() => openManualInvoice()}>{t.createInvoice}</Button><Button icon={<Plus size={16} />} onClick={() => openPayment()}>{t.newPayment}</Button></div></header>
      <div className="finance-filters">
        <label className="academic-field"><span>{t.statusFilter}</span><select className="ds-input" value={invoiceStatusFilter} onChange={(event) => setInvoiceStatusFilter(event.target.value as typeof invoiceStatusFilter)}><option value="all">{t.allStatuses}</option><option value="open">{t.open}</option><option value="partial">{t.partial}</option><option value="paid">{t.paidStatus}</option><option value="void">{t.void}</option></select></label>
        <label className="academic-field"><span>{t.student}</span><select className="ds-input" value={invoiceStudentFilter} onChange={(event) => setInvoiceStudentFilter(event.target.value)}><option value="all">{t.allStudents}</option>{initialStudents.map((student) => <option key={student.id} value={student.id}>{studentLabel(student, locale)}</option>)}</select></label>
      </div>
      <div className="finance-metrics four">
        <div><span>{t.billed}</span><strong>{money(filteredInvoices.filter((invoice) => !invoice.voided).reduce((sum, invoice) => sum + invoice.total, 0))}</strong></div>
        <div><span>{t.collected}</span><strong>{money(filteredInvoices.reduce((sum, invoice) => sum + paidForInvoice(invoice.id, store.payments), 0))}</strong></div>
        <div><span>{t.outstanding}</span><strong>{money(filteredInvoices.reduce((sum, invoice) => sum + invoiceBalance(invoice, store.payments), 0))}</strong></div>
        <div><span>{t.invoiceCount}</span><strong>{filteredInvoices.length}</strong></div>
      </div>
      {filteredInvoices.length === 0 ? <p className="finance-empty">{t.noInvoices}</p> : <div className="table-wrap"><div className="table-scroll"><table className="finance-table invoice-table">
        <thead><tr><th>{t.number}</th><th>{t.student}</th><th>{t.planName}</th><th>{t.period}</th><th>{t.dueAt}</th><th>{t.total}</th><th>{t.paid}</th><th>{t.balance}</th><th>{t.status}</th><th>{t.actions}</th></tr></thead>
        <tbody>{filteredInvoices.map((invoice) => {
          const status = invoiceStatus(invoice, store.payments)
          const balance = invoiceBalance(invoice, store.payments)
          return <tr key={invoice.id} className={status === 'void' ? 'is-void' : ''}>
            <td><strong dir="ltr">{invoice.number}</strong><small>{formatDate(invoice.issuedAt, locale)}</small></td>
            <td>{studentLabel(studentById.get(invoice.studentId), locale)}</td>
            <td>{invoice.manual ? <span className="finance-manual-tag">{t.manual}</span> : invoice.planId ? (invoice.planId ? planName(planById.get(invoice.planId), locale) : '—') : '—'}</td>
            <td>{localized(invoice.label, locale)}</td>
            <td>{formatDate(invoice.dueAt, locale)}</td>
            <td dir="ltr">{money(invoice.total)}</td>
            <td dir="ltr">{money(paidForInvoice(invoice.id, store.payments))}</td>
            <td dir="ltr"><strong>{money(balance)}</strong></td>
            <td><StatusBadge tone={statusTone(status)}>{statusLabel(status)}</StatusBadge>{invoice.voided && invoice.voidReason && <small>{t.voidNote}: {invoice.voidReason}</small>}</td>
            <td><div className="finance-row-actions">
              <Button variant="secondary" icon={<Printer size={14} />} onClick={() => setPrintInvoiceId(invoice.id)}>{t.print}</Button>
              {status !== 'paid' && status !== 'void' && <Button variant="ghost" icon={<Banknote size={14} />} onClick={() => openPayment(invoice.studentId)}>{t.recordPayment}</Button>}
              {status === 'open' && <Button variant="ghost" onClick={() => setVoidTarget({ id: invoice.id, reason: '' })}>{t.voidInvoice}</Button>}
            </div></td>
          </tr>
        })}</tbody>
      </table></div></div>}
    </section>
  }

  function renderPayments() {
    return <section className="academic-panel">
      <header className="finance-panel-header"><div><h2>{t.paymentList}</h2><p>{t.paymentsSubtitle}</p></div><Button icon={<Plus size={16} />} onClick={() => openPayment()}>{t.newPayment}</Button></header>
      <div className="finance-filters"><label className="academic-field"><span>{t.student}</span><select className="ds-input" value={paymentStudentFilter} onChange={(event) => setPaymentStudentFilter(event.target.value)}><option value="all">{t.allStudents}</option>{initialStudents.map((student) => <option key={student.id} value={student.id}>{studentLabel(student, locale)}</option>)}</select></label></div>
      <div className="finance-metrics four">
        <div><span>{t.collected}</span><strong>{money(filteredPayments.filter((payment) => !payment.reversed).reduce((sum, payment) => sum + payment.amount, 0))}</strong></div>
        <div><span>{t.creditNote}</span><strong>{money(activePaymentsList.reduce((sum, payment) => sum + payment.surplus, 0))}</strong></div>
        <div><span>{t.reversed}</span><strong>{filteredPayments.filter((payment) => payment.reversed).length}</strong></div>
        <div><span>{t.paymentCount}</span><strong>{filteredPayments.length}</strong></div>
      </div>
      {filteredPayments.length === 0 ? <p className="finance-empty">{t.noPayments}</p> : <div className="table-wrap"><div className="table-scroll"><table className="finance-table">
        <thead><tr><th>{t.paymentNumber}</th><th>{t.student}</th><th>{t.method}</th><th>{t.amount}</th><th>{t.receivedAt}</th><th>{t.applied}</th><th>{t.surplus}</th><th>{t.status}</th><th>{t.actions}</th></tr></thead>
        <tbody>{filteredPayments.map((payment) => {
          const applied = payment.allocations.reduce((sum, allocation) => sum + allocation.amount, 0)
          return <tr key={payment.id} className={payment.reversed ? 'is-void' : ''}>
            <td><strong dir="ltr">{paymentNumber(payment)}</strong><small dir="ltr">{payment.clientKey}</small></td>
            <td>{studentLabel(studentById.get(payment.studentId), locale)}</td>
            <td>{methodLabel(payment.method)}{payment.reference && <small dir="ltr">{payment.reference}</small>}</td>
            <td dir="ltr"><strong>{money(payment.amount)}</strong></td>
            <td>{formatDate(payment.receivedAt, locale)}</td>
            <td dir="ltr">{money(applied)}</td>
            <td dir="ltr">{money(payment.surplus)}</td>
            <td><StatusBadge tone={payment.reversed ? 'danger' : 'success'}>{payment.reversed ? t.reversed : t.paidStatus}</StatusBadge>{payment.reversed && payment.reversalReason && <small>{t.reverseReason}: {payment.reversalReason}</small>}</td>
            <td><div className="finance-row-actions">
              <Button variant="secondary" icon={<Printer size={14} />} onClick={() => setPrintPaymentId(payment.id)}>{t.receipt}</Button>
              {!payment.reversed && <Button variant="ghost" icon={<RotateCcw size={14} />} onClick={() => setReverseTarget({ id: payment.id, reason: '' })}>{t.reverse}</Button>}
            </div></td>
          </tr>
        })}</tbody>
      </table></div></div>}
    </section>
  }

  function renderStudentFees() {
    const rows = store.assignments.filter((a) => a.scope === 'student').slice().sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
    return <section className="academic-panel">
      <header className="finance-panel-header"><div><h2>{t.studentFees}</h2><p>{t.plansSubtitle}</p></div><Button icon={<Plus size={16} />} onClick={() => openStudentFee()}>{t.newStudentFee}</Button></header>
      {rows.length === 0 ? <p className="finance-empty">{t.noStudentFees}</p> : <div className="table-wrap"><div className="table-scroll"><table className="finance-table">
        <thead><tr><th>{t.student}</th><th>{t.planName}</th><th>{t.startsOn}</th><th>{t.discount}</th><th>{t.status}</th><th>{t.actions}</th></tr></thead>
        <tbody>{rows.map((item) => {
          const student = studentById.get(item.targetId)
          const plan = planById.get(item.planId)
          const discountLabel = item.discountType === 'percent' ? `${item.discountValue ?? 0}%` : item.discountType === 'fixed' ? money(item.discountValue ?? 0) : '—'
          return <tr key={item.id} className={!item.active ? 'is-void' : ''}>
            <td><strong>{studentLabel(student, locale)}</strong><small>{student?.group ?? ''}</small></td>
            <td>{planName(plan, locale)}</td>
            <td>{item.startsOn ? formatDate(item.startsOn, locale) : '—'}</td>
            <td>{discountLabel}</td>
            <td><StatusBadge tone={item.active ? 'success' : 'danger'}>{item.active ? t.active : t.inactive}</StatusBadge></td>
            <td><div className="finance-row-actions">
              <Button variant="secondary" onClick={() => openStudentFee({ id: item.id, studentId: item.targetId, planId: item.planId, startsOn: item.startsOn, discountType: item.discountType, discountValue: item.discountValue })}>{t.editFee}</Button>
              {item.active && <Button variant="ghost" onClick={() => { store.revokeAssignment(item.id); setToast(t.assignmentRevoked) }}>{t.revoke}</Button>}
            </div></td>
          </tr>
        })}</tbody>
      </table></div></div>}
    </section>
  }

  function renderReports() {
    return <>
      <section className="academic-panel">
        <header className="finance-panel-header"><div><h2>{t.reports}</h2><p>{t.reportsSubtitle}</p></div><span className="finance-as-of">{t.asOf} {formatDate(new Date().toISOString().slice(0, 10), locale)}</span></header>
        <div className="finance-filters">
          <label className="academic-field"><span>{t.fromDate}</span><input className="ds-input" type="date" value={reportFrom} onChange={(e) => setReportFrom(e.target.value)} /></label>
          <label className="academic-field"><span>{t.toDate}</span><input className="ds-input" type="date" value={reportTo} onChange={(e) => setReportTo(e.target.value)} /></label>
        </div>
        <div className="view-switch finance-report-switch">
          <button className={reportTab === 'collections' ? 'active' : ''} onClick={() => setReportTab('collections')}>{t.collections}</button>
          <button className={reportTab === 'billing' ? 'active' : ''} onClick={() => setReportTab('billing')}>{t.billingReport}</button>
          <button className={reportTab === 'receivables' ? 'active' : ''} onClick={() => setReportTab('receivables')}>{t.receivables}</button>
          <button className={reportTab === 'summary' ? 'active' : ''} onClick={() => setReportTab('summary')}>{t.summary}</button>
          <button className={reportTab === 'profitLoss' ? 'active' : ''} onClick={() => setReportTab('profitLoss')}>{t.profitLoss}</button>
        </div>
      </section>

      {reportTab === 'collections' && <>
        <section className="academic-panel">
          <div className="finance-metrics three">
            <div><span>{t.totalCollected}</span><strong>{money(collectedTotal)}</strong></div>
            <div><span>{t.paymentCount}</span><strong>{activePaymentsList.length}</strong></div>
            <div><span>{t.creditBalance}</span><strong>{money(creditTotal)}</strong></div>
          </div>
          <p className="finance-hint"><AlertCircle size={13} />{t.collectionsHint}</p>
        </section>
        <section className="academic-panel">
          <header className="finance-panel-header"><div><h2>{t.byMethod}</h2><p>{t.collections}</p></div></header>
          <div className="table-wrap"><div className="table-scroll"><table className="finance-table"><thead><tr><th>{t.method}</th><th>{t.paymentCount}</th><th>{t.collected}</th></tr></thead><tbody>{collectedByMethod.map((row) => <tr key={row.method}><td>{methodLabel(row.method)}</td><td>{row.count}</td><td dir="ltr">{money(row.amount)}</td></tr>)}</tbody></table></div></div>
        </section>
        <section className="academic-panel">
          <header className="finance-panel-header"><div><h2>{t.byMonth}</h2><p>{t.collections}</p></div></header>
          <div className="table-wrap"><div className="table-scroll"><table className="finance-table"><thead><tr><th>{t.period}</th><th>{t.collected}</th></tr></thead><tbody>{collectedByMonth.length === 0 ? <tr><td colSpan={2}>{t.noReportData}</td></tr> : collectedByMonth.map(([month, amount]) => <tr key={month}><td>{formatDate(month, locale)}</td><td dir="ltr">{money(amount)}</td></tr>)}</tbody></table></div></div>
        </section>
      </>}

      {reportTab === 'billing' && <>
        <section className="academic-panel">
          <div className="finance-metrics three">
            <div><span>{t.totalBilled}</span><strong>{money(billedTotal)}</strong></div>
            <div><span>{t.collected}</span><strong>{money(appliedTotal)}</strong></div>
            <div><span>{t.outstanding}</span><strong>{money(outstandingTotal)}</strong></div>
          </div>
        </section>
        <section className="academic-panel">
          <header className="finance-panel-header"><div><h2>{t.plans}</h2><p>{t.billingReport}</p></div></header>
          <div className="table-wrap"><div className="table-scroll"><table className="finance-table"><thead><tr><th>{t.planName}</th><th>{t.invoiceCount}</th><th>{t.billed}</th><th>{t.collected}</th><th>{t.outstanding}</th></tr></thead><tbody>{planReport.map((row) => <tr key={row.plan.id}><td><strong>{planName(row.plan, locale)}</strong></td><td>{row.count}</td><td dir="ltr">{money(row.billed)}</td><td dir="ltr">{money(row.collected)}</td><td dir="ltr">{money(Math.max(0, row.outstanding))}</td></tr>)}</tbody></table></div></div>
        </section>
      </>}

      {reportTab === 'receivables' && <>
        <section className="academic-panel">
          <div className="finance-metrics three">
            <div><span>{t.outstanding}</span><strong>{money(outstandingTotal)}</strong></div>
            <div><span>{t.creditBalance}</span><strong>{money(creditTotal)}</strong></div>
            <div><span>{t.invoiceCount}</span><strong>{receivables.length}</strong></div>
          </div>
          <div className="finance-aging-grid">{aging.map((bucket) => {
            const label = bucket.key === 'current' ? t.current : bucket.key === 'days1to30' ? t.days1to30 : bucket.key === 'days31to60' ? t.days31to60 : bucket.key === 'days61to90' ? t.days61to90 : t.days90plus
            return <div key={bucket.key}><span>{label}</span><strong>{money(bucket.amount)}</strong><small>{t.invoiceCount}: {bucket.count}</small></div>
          })}</div>
          <p className="finance-hint"><AlertCircle size={13} />{t.agingHint}</p>
        </section>
        <section className="academic-panel">
          <header className="finance-panel-header"><div><h2>{t.invoiceList}</h2><p>{t.receivables}</p></div></header>
          {receivables.length === 0 ? <p className="finance-empty">{t.noReportData}</p> : <div className="table-wrap"><div className="table-scroll"><table className="finance-table"><thead><tr><th>{t.number}</th><th>{t.student}</th><th>{t.dueAt}</th><th>{t.balance}</th><th>{t.aging}</th></tr></thead><tbody>{receivables.map(({ invoice, balance }) => {
            const bucket = agingBucket(invoice.dueAt)
            const label = bucket === 'current' ? t.current : bucket === 'days1to30' ? t.days1to30 : bucket === 'days31to60' ? t.days31to60 : bucket === 'days61to90' ? t.days61to90 : t.days90plus
            return <tr key={invoice.id}><td><strong dir="ltr">{invoice.number}</strong></td><td>{studentLabel(studentById.get(invoice.studentId), locale)}</td><td>{formatDate(invoice.dueAt, locale)}</td><td dir="ltr"><strong>{money(balance)}</strong></td><td><span className={`finance-aging-pill ${bucket}`}>{label}</span></td></tr>
          })}</tbody></table></div></div>}
        </section>
      </>}

      {reportTab === 'summary' && <>
        <section className="academic-panel">
          <div className="finance-metrics four">
            <div><span>{t.totalBilled}</span><strong>{money(summaryInPeriod.billedTotal)}</strong></div>
            <div><span>{t.totalCollected}</span><strong>{money(summaryInPeriod.collectedTotal)}</strong></div>
            <div><span>{t.outstanding}</span><strong>{money(summaryInPeriod.outstanding)}</strong></div>
            <div><span>{t.creditBalance}</span><strong>{money(summaryInPeriod.credit)}</strong></div>
          </div>
          <p className="finance-hint"><AlertCircle size={13} />{t.financeSummaryHint}</p>
        </section>
        <section className="academic-panel">
          <header className="finance-panel-header"><div><h2>{t.summaryReport}</h2><p>{reportFrom} — {reportTo}</p></div></header>
          <div className="table-wrap"><div className="table-scroll"><table className="finance-table"><tbody>
            <tr><td>{t.invoiceCount}</td><td dir="ltr"><strong>{summaryInPeriod.billedCount}</strong></td></tr>
            <tr><td>{t.paymentCount}</td><td dir="ltr"><strong>{summaryInPeriod.collectedCount}</strong></td></tr>
            <tr><td>{t.overdueCount}</td><td dir="ltr"><strong>{summaryInPeriod.overdueCount}</strong></td></tr>
            <tr><td>{t.totalBilled}</td><td dir="ltr"><strong>{money(summaryInPeriod.billedTotal)}</strong></td></tr>
            <tr><td>{t.totalCollected}</td><td dir="ltr"><strong>{money(summaryInPeriod.collectedTotal)}</strong></td></tr>
            <tr><td>{t.outstanding}</td><td dir="ltr"><strong>{money(summaryInPeriod.outstanding)}</strong></td></tr>
            <tr><td>{t.creditBalance}</td><td dir="ltr"><strong>{money(summaryInPeriod.credit)}</strong></td></tr>
          </tbody></table></div></div>
        </section>
      </>}

      {reportTab === 'profitLoss' && <>
        <section className="academic-panel">
          <div className="finance-metrics four">
            <div><span>{t.income}</span><strong>{money(profitLoss.collectionsTotal)}</strong></div>
            <div><span>{t.totalExpenses}</span><strong>{money(profitLoss.expensesTotal)}</strong></div>
            <div><span>{t.totalPayroll}</span><strong>{money(profitLoss.payrollTotal)}</strong></div>
            <div><span>{t.netProfit}</span><strong className={profitLoss.net >= 0 ? 'finance-positive' : 'finance-negative'} dir="ltr">{money(profitLoss.net)}</strong></div>
          </div>
          <p className="finance-hint"><AlertCircle size={13} />{t.profitLossHint}</p>
        </section>
        <section className="academic-panel">
          <header className="finance-panel-header"><div><h2>{t.profitLoss}</h2><p>{reportFrom} — {reportTo}</p></div></header>
          <div className="table-wrap"><div className="table-scroll"><table className="finance-table"><tbody>
            <tr><td>{t.income} ({t.collections})</td><td dir="ltr"><strong>{money(profitLoss.collectionsTotal)}</strong></td></tr>
            <tr><td>{t.totalExpenses}</td><td dir="ltr"><strong>- {money(profitLoss.expensesTotal)}</strong></td></tr>
            <tr><td>{t.expenseCount}</td><td dir="ltr">{profitLoss.expenseCount}</td></tr>
            <tr><td>{t.totalPayroll}</td><td dir="ltr"><strong>- {money(profitLoss.payrollTotal)}</strong></td></tr>
            <tr><td>{t.payslipCount}</td><td dir="ltr">{profitLoss.payslipCount}</td></tr>
            <tr><td><strong>{t.totalNet}</strong></td><td dir="ltr"><strong className={profitLoss.net >= 0 ? 'finance-positive' : 'finance-negative'}>{money(profitLoss.net)}</strong></td></tr>
          </tbody></table></div></div>
        </section>
      </>}
    </>
  }
}

function PrintModal({ title, closeLabel, onClose, onPrint, children }: { title: string; closeLabel: string; onClose: () => void; onPrint: string; children: ReactNode }) {
  return <div className="academic-modal-backdrop finance-print-backdrop" role="presentation">
    <div className="academic-modal finance-modal finance-print-modal">
      <header><h2>{title}</h2><button onClick={onClose} aria-label={closeLabel}><X size={17} /></button></header>
      <div className="finance-doc-wrap">{children}</div>
      <footer><div className="footer-spacer" /><Button variant="secondary" onClick={onClose}>{closeLabel}</Button><Button icon={<Printer size={15} />} onClick={() => window.print()}>{onPrint}</Button></footer>
    </div>
  </div>
}

function DocSchool({ t, locale }: { t: FinanceTranslation; locale: Locale }) {
  return <div className="finance-doc-school">
    <img src="/edusmart-logo.png" alt="EduSmart" />
    <div><strong>{t.schoolName}</strong><span>{t.schoolAddress}</span></div>
    <span className="finance-doc-lang" dir="ltr">{locale.toUpperCase()}</span>
  </div>
}

function InvoiceDocument({ invoice, student, plan, locale, t, money, formatDate, payments }: {
  invoice: Invoice
  student: Student | undefined
  plan: FeePlan | undefined
  locale: Locale
  t: FinanceTranslation
  money: (value: number) => string
  formatDate: (value: string, locale: Locale) => string
  payments: Payment[]
}) {
  const status = invoiceStatus(invoice, payments)
  const paid = paidForInvoice(invoice.id, payments)
  return <div className="finance-print-sheet" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
    <DocSchool t={t} locale={locale} />
    <div className="finance-doc-heading"><h2>{t.invoiceTitle}</h2><span dir="ltr">{invoice.number}</span></div>
    <div className="finance-doc-grid">
      <div><span>{t.billTo}</span><strong>{studentLabel(student, locale)}</strong><small>{student?.registration ?? ''}</small></div>
      <div><span>{t.group}</span><strong>{student?.group ?? ''}</strong></div>
      <div><span>{t.issuedAt}</span><strong>{formatDate(invoice.issuedAt, locale)}</strong></div>
      <div><span>{t.dueAt}</span><strong>{formatDate(invoice.dueAt, locale)}</strong></div>
      <div><span>{t.periodLabel}</span><strong>{localized(invoice.label, locale)}</strong></div>
      <div><span>{t.status}</span><strong>{status === 'paid' ? t.paidStatus : status === 'partial' ? t.partial : status === 'void' ? t.void : t.open}</strong></div>
    </div>
    <table className="finance-doc-table">
      <thead><tr><th>#</th><th>{t.description}</th><th>{t.amount}</th><th>{t.discount}</th><th>{t.totalDue}</th></tr></thead>
      <tbody><tr><td>1</td><td>{planName(plan, locale)} · {localized(invoice.label, locale)}</td><td dir="ltr">{money(invoice.amount)}</td><td dir="ltr">{money(invoice.discount)}</td><td dir="ltr">{money(invoice.total)}</td></tr></tbody>
    </table>
    <div className="finance-doc-totals">
      <div><span>{t.subtotal}</span><strong dir="ltr">{money(invoice.amount)}</strong></div>
      <div><span>{t.discountLine}</span><strong dir="ltr">− {money(invoice.discount)}</strong></div>
      <div className="grand"><span>{t.totalDue}</span><strong dir="ltr">{money(invoice.total)}</strong></div>
      <div><span>{t.amountPaid}</span><strong dir="ltr">{money(paid)}</strong></div>
      <div><span>{t.balanceDue}</span><strong dir="ltr">{money(invoiceBalance(invoice, payments))}</strong></div>
    </div>
    {invoice.voided && invoice.voidReason && <p className="finance-doc-note">{t.voidNote}: {invoice.voidReason} · {t.voidedOn} {formatDate(invoice.voidedAt ?? '', locale)}</p>}
    <p className="finance-doc-thanks">{t.thankYou}</p>
    <div className="finance-doc-signatures"><div>{t.signature}</div><div>{t.cashier}</div></div>
  </div>
}

function ReceiptDocument({ payment, student, invoices, locale, t, money, formatDate }: {
  payment: Payment
  student: Student | undefined
  invoices: Invoice[]
  locale: Locale
  t: FinanceTranslation
  money: (value: number) => string
  formatDate: (value: string, locale: Locale) => string
}) {
  const applied = payment.allocations.reduce((sum, allocation) => sum + allocation.amount, 0)
  return <div className="finance-print-sheet" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
    <DocSchool t={t} locale={locale} />
    <div className="finance-doc-heading"><h2>{t.receiptTitle}</h2><span dir="ltr">{paymentNumber(payment)}</span></div>
    <div className="finance-doc-grid">
      <div><span>{t.billTo}</span><strong>{studentLabel(student, locale)}</strong><small>{student?.registration ?? ''}</small></div>
      <div><span>{t.method}</span><strong>{payment.method === 'cash' ? t.cash : payment.method === 'card' ? t.card : payment.method === 'transfer' ? t.transfer : t.check}</strong></div>
      <div><span>{t.receivedAt}</span><strong>{formatDate(payment.receivedAt, locale)}</strong></div>
      <div><span>{t.reference}</span><strong dir="ltr">{payment.reference || '—'}</strong></div>
      <div><span>{t.idempotencyKey}</span><strong dir="ltr" className="finance-doc-key">{payment.clientKey}</strong></div>
      <div><span>{t.status}</span><strong>{payment.reversed ? t.reversed : t.paidStatus}</strong></div>
    </div>
    <table className="finance-doc-table">
      <thead><tr><th>#</th><th>{t.description}</th><th>{t.applied}</th></tr></thead>
      <tbody>{payment.allocations.length === 0 ? <tr><td>—</td><td>{t.unallocated}</td><td dir="ltr">{money(0)}</td></tr> : payment.allocations.map((allocation, index) => {
        const invoice = invoices.find((item) => item.id === allocation.invoiceId)
        return <tr key={allocation.invoiceId}><td>{index + 1}</td><td>{invoice?.number ?? allocation.invoiceId} · {invoice ? localized(invoice.label, locale) : ''}</td><td dir="ltr">{money(allocation.amount)}</td></tr>
      })}</tbody>
    </table>
    <div className="finance-doc-totals">
      <div><span>{t.amountPaid}</span><strong dir="ltr">{money(payment.amount)}</strong></div>
      <div><span>{t.applied}</span><strong dir="ltr">{money(applied)}</strong></div>
      <div className="grand"><span>{t.unallocated}</span><strong dir="ltr">{money(payment.surplus)}</strong></div>
    </div>
    {payment.reversed && <p className="finance-doc-warning">{t.reversedWarning} {payment.reversalReason ? `(${payment.reversalReason})` : ''}</p>}
    <p className="finance-doc-thanks">{t.thankYou}</p>
    <div className="finance-doc-signatures"><div>{t.signature}</div><div>{t.cashier}</div></div>
  </div>
}
