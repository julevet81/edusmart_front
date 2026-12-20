import { useState } from 'react'
import { initialStudents } from './schoolData'
import {
  initialAssignments,
  initialBillingRuns,
  initialInvoices,
  initialPayments,
  initialPlans,
  invoiceBalance,
  invoiceStatus,
  studentsForAssignment,
  type Allocation,
  type BillingPeriod,
  type BillingRun,
  type FeeAssignment,
  type FeePlan,
  type Invoice,
  type LocalizedText,
  type Payment,
  type PaymentMethod,
} from './financeData'

export type NewPlan = { name: LocalizedText; amount: number; discount: number }
export type AssignmentInput = Omit<FeeAssignment, 'id' | 'createdAt' | 'active'>
export type BillingInput = { periodType: BillingPeriod; periodKey: string; label: LocalizedText; dueAt: string }
export type ManualInvoiceInput = {
  studentId: string
  description: string
  amount: number
  dueAt: string
  issuedAt?: string
}
export type StudentFeeInput = {
  studentId: string
  planId: string
  startsOn: string
  discountType?: 'percent' | 'fixed'
  discountValue?: number
}
export type PaymentInput = {
  clientKey: string
  studentId: string
  method: PaymentMethod
  amount: number
  receivedAt: string
  reference: string
  allocations?: Allocation[]
}

export function useFinanceStore() {
  const [plans, setPlans] = useState<FeePlan[]>(initialPlans)
  const [assignments, setAssignments] = useState<FeeAssignment[]>(initialAssignments)
  const [invoices, setInvoices] = useState<Invoice[]>(initialInvoices)
  const [payments, setPayments] = useState<Payment[]>(initialPayments)
  const [runs, setRuns] = useState<BillingRun[]>(initialBillingRuns)

  function createPlan(input: NewPlan): FeePlan {
    const plan: FeePlan = { ...input, id: `plan-${crypto.randomUUID()}`, active: true }
    setPlans((current) => [...current, plan])
    return plan
  }

  function setPlanActive(planId: string, active: boolean) {
    setPlans((current) => current.map((plan) => plan.id === planId ? { ...plan, active } : plan))
  }

  function assignPlan(input: AssignmentInput): boolean {
    const duplicate = assignments.find((item) => item.active
      && item.planId === input.planId && item.scope === input.scope && item.targetId === input.targetId)
    if (duplicate) return false
    const inactive = assignments.find((item) => !item.active
      && item.planId === input.planId && item.scope === input.scope && item.targetId === input.targetId)
    if (inactive) {
      setAssignments((current) => current.map((item) => item.id === inactive.id ? { ...item, ...input, active: true, createdAt: new Date().toISOString().slice(0, 10) } : item))
      return true
    }
    setAssignments((current) => [...current, {
      ...input, id: `as-${crypto.randomUUID()}`, createdAt: new Date().toISOString().slice(0, 10), active: true,
    }])
    return true
  }

  function createStudentFee(input: StudentFeeInput): { created: boolean } {
    const duplicate = assignments.find((item) => item.active && item.scope === 'student'
      && item.planId === input.planId && item.targetId === input.studentId)
    if (duplicate) return { created: false }
    const inactive = assignments.find((item) => !item.active && item.scope === 'student'
      && item.planId === input.planId && item.targetId === input.studentId)
    if (inactive) {
      setAssignments((current) => current.map((item) => item.id === inactive.id ? {
        ...item, active: true, createdAt: new Date().toISOString().slice(0, 10),
        startsOn: input.startsOn, discountType: input.discountType, discountValue: input.discountValue ?? 0,
      } : item))
      return { created: true }
    }
    setAssignments((current) => [...current, {
      id: `fee-${crypto.randomUUID()}`,
      planId: input.planId,
      scope: 'student',
      targetId: input.studentId,
      createdAt: new Date().toISOString().slice(0, 10),
      active: true,
      startsOn: input.startsOn,
      discountType: input.discountType,
      discountValue: input.discountValue ?? 0,
    }])
    return { created: true }
  }

  function updateStudentFee(id: string, input: StudentFeeInput): boolean {
    const existing = assignments.find((item) => item.id === id)
    if (!existing) return false
    setAssignments((current) => current.map((item) => item.id === id ? {
      ...item,
      planId: input.planId,
      targetId: input.studentId,
      startsOn: input.startsOn,
      discountType: input.discountType,
      discountValue: input.discountValue ?? 0,
    } : item))
    return true
  }

  function revokeAssignment(assignmentId: string) {
    setAssignments((current) => current.map((item) => item.id === assignmentId ? { ...item, active: false } : item))
  }

  function createManualInvoice(input: ManualInvoiceInput): Invoice {
    const year = new Date().getFullYear()
    const seq = invoices.reduce((max, inv) => {
      const match = inv.number.match(/FAC-\d{4}-(\d+)/)
      const n = match ? Number(match[1]) : 0
      return Math.max(max, n)
    }, 0) + 1
    const description = input.description.trim()
    const total = Math.max(0, Math.round(input.amount))
    const invoice: Invoice = {
      id: `inv-${crypto.randomUUID()}`,
      number: `FAC-${year}-${String(seq).padStart(4, '0')}`,
      studentId: input.studentId,
      periodType: 'manual',
      periodKey: input.issuedAt || new Date().toISOString().slice(0, 10),
      label: { ar: description, fr: description, en: description },
      description,
      issuedAt: input.issuedAt || new Date().toISOString().slice(0, 10),
      dueAt: input.dueAt,
      amount: total,
      discount: 0,
      total,
      voided: false,
      manual: true,
    }
    setInvoices((current) => [...current, invoice])
    return invoice
  }

  function runBilling(input: BillingInput): BillingRun {
    const targets = new Map<string, { studentId: string; planId: string; assignmentId: string; amount: number; discount: number }>()
    const skipped: BillingRun['skipped'] = []

    for (const assignment of assignments.filter((item) => item.active)) {
      const plan = plans.find((item) => item.id === assignment.planId)
      if (!plan || !plan.active) {
        skipped.push({ studentId: '', planId: assignment.planId, reason: 'inactive-plan' })
        continue
      }
      for (const studentId of studentsForAssignment(assignment)) {
        const key = `${studentId}:${plan.id}`
        if (targets.has(key)) continue
        const student = initialStudents.find((item) => item.id === studentId)
        if (!student || student.status === 'closed') {
          skipped.push({ studentId, planId: plan.id, reason: 'inactive-student' })
          continue
        }
        const duplicate = invoices.some((invoice) => invoice.studentId === studentId
          && invoice.planId === plan.id && invoice.periodType === input.periodType && invoice.periodKey === input.periodKey)
        if (duplicate) {
          skipped.push({ studentId, planId: plan.id, reason: 'already-billed' })
          continue
        }
        const startsOn = assignment.startsOn?.slice(0, 10)
        if (startsOn && input.dueAt && input.dueAt < startsOn) {
          skipped.push({ studentId, planId: plan.id, reason: 'inactive-student' })
          continue
        }
        let discount = plan.discount
        if (assignment.discountType === 'percent') discount = Math.round(plan.amount * Math.min(100, Math.max(0, assignment.discountValue ?? 0)) / 100)
        if (assignment.discountType === 'fixed') discount = Math.min(plan.amount, Math.max(0, assignment.discountValue ?? 0))
        targets.set(key, { studentId, planId: plan.id, assignmentId: assignment.id, amount: plan.amount, discount })
      }
    }

    const issuedAt = new Date().toISOString().slice(0, 10)
    const created: Invoice[] = []
    let counter = invoices.length + 1
    for (const target of targets.values()) {
      const year = new Date().getFullYear()
      created.push({
        id: `inv-${crypto.randomUUID()}`,
        number: `FAC-${year}-${String(counter++).padStart(4, '0')}`,
        studentId: target.studentId,
        planId: target.planId,
        assignmentId: target.assignmentId,
        periodType: input.periodType,
        periodKey: input.periodKey,
        label: input.label,
        issuedAt,
        dueAt: input.dueAt,
        amount: target.amount,
        discount: target.discount,
        total: Math.max(0, target.amount - target.discount),
        voided: false,
      })
    }

    const run: BillingRun = {
      id: `run-${crypto.randomUUID()}`,
      periodType: input.periodType,
      periodKey: input.periodKey,
      label: input.label,
      createdAt: new Date().toISOString(),
      createdInvoiceIds: created.map((invoice) => invoice.id),
      skipped,
    }
    setInvoices((current) => [...current, ...created])
    setRuns((current) => [run, ...current])
    return run
  }

  function recordPayment(input: PaymentInput): { payment: Payment; duplicate: boolean } {
    const existing = payments.find((payment) => payment.clientKey === input.clientKey)
    if (existing) return { payment: existing, duplicate: true }

    let allocations: Allocation[] = []
    if (input.allocations) {
      let budget = input.amount
      for (const allocation of input.allocations) {
        if (budget <= 0) break
        const invoice = invoices.find((item) => item.id === allocation.invoiceId
          && item.studentId === input.studentId && !item.voided)
        if (!invoice) continue
        const value = Math.min(Math.max(0, allocation.amount), budget, invoiceBalance(invoice, payments))
        if (value > 0) {
          allocations.push({ invoiceId: invoice.id, amount: value })
          budget -= value
        }
      }
    } else {
      let remaining = input.amount
      const owed = invoices
        .filter((invoice) => invoice.studentId === input.studentId && !invoice.voided && invoiceBalance(invoice, payments) > 0)
        .sort((a, b) => a.dueAt.localeCompare(b.dueAt) || a.number.localeCompare(b.number))
      for (const invoice of owed) {
        if (remaining <= 0) break
        const value = Math.min(remaining, invoiceBalance(invoice, payments))
        allocations.push({ invoiceId: invoice.id, amount: value })
        remaining -= value
      }
    }

    const allocated = allocations.reduce((sum, allocation) => sum + allocation.amount, 0)
    const payment: Payment = {
      ...input,
      id: `pay-${crypto.randomUUID()}`,
      allocations,
      surplus: Math.max(0, input.amount - allocated),
      reversed: false,
    }
    setPayments((current) => [...current, payment])
    return { payment, duplicate: false }
  }

  function allocateCredit(studentId: string, paymentId: string, invoiceId: string, amount: number):
    'ok' | 'invalid-amount' | 'invalid-payment' | 'invalid-invoice' | 'insufficient-credit' | 'insufficient-balance' {
    if (!Number.isFinite(amount) || amount <= 0) return 'invalid-amount'
    const payment = payments.find((item) => item.id === paymentId && item.studentId === studentId && !item.reversed)
    if (!payment) return 'invalid-payment'
    const invoice = invoices.find((item) => item.id === invoiceId && item.studentId === studentId && !item.voided)
    if (!invoice) return 'invalid-invoice'
    if (amount > payment.surplus) return 'insufficient-credit'
    if (amount > invoiceBalance(invoice, payments)) return 'insufficient-balance'
    setPayments((current) => current.map((item) => {
      if (item.id !== paymentId) return item
      const existing = item.allocations.find((allocation) => allocation.invoiceId === invoiceId)
      return {
        ...item,
        allocations: existing
          ? item.allocations.map((allocation) => allocation.invoiceId === invoiceId
            ? { ...allocation, amount: allocation.amount + amount }
            : allocation)
          : [...item.allocations, { invoiceId, amount }],
        surplus: Math.max(0, item.surplus - amount),
      }
    }))
    return 'ok'
  }

  function reversePayment(paymentId: string, reason: string): boolean {
    const trimmed = reason.trim()
    if (!trimmed) return false
    const payment = payments.find((item) => item.id === paymentId)
    if (!payment || payment.reversed) return false
    setPayments((current) => current.map((item) => item.id === paymentId
      ? { ...item, reversed: true, reversalReason: trimmed, reversedAt: new Date().toISOString().slice(0, 10) }
      : item))
    return true
  }

  function voidInvoice(invoiceId: string, reason: string): boolean {
    const trimmed = reason.trim()
    if (!trimmed) return false
    const invoice = invoices.find((item) => item.id === invoiceId)
    if (!invoice || invoice.voided || invoiceStatus(invoice, payments) !== 'open') return false
    setInvoices((current) => current.map((item) => item.id === invoiceId
      ? { ...item, voided: true, voidReason: trimmed, voidedAt: new Date().toISOString().slice(0, 10) }
      : item))
    return true
  }

  return {
    plans, assignments, invoices, payments, runs,
    createPlan, setPlanActive, assignPlan, createStudentFee, updateStudentFee, revokeAssignment, runBilling, createManualInvoice, recordPayment, allocateCredit, reversePayment, voidInvoice,
  }
}

export type FinanceStore = ReturnType<typeof useFinanceStore>
