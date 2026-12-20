import { useState } from 'react'
import {
  initialCashClosings,
  initialContracts,
  initialExpenseCategories,
  initialExpenses,
  initialPayslips,
  type CashClosing,
  type ContractType,
  type Expense,
  type ExpenseCategory,
  type LocalizedText,
  type Payslip,
} from './accountingData'
import type { PaymentMethod } from './financeData'

export type NewCategory = { name: LocalizedText }
export type NewExpense = {
  categoryId: string
  amount: number
  spentAt: string
  description: string
  reference: string
  clientKey: string
  method: PaymentMethod
}
export type ContractInput = {
  personId: string
  type: ContractType
  rate: number
  effectiveFrom: string
}
export type PayslipAdjustment = { units: number; bonuses: number; advances: number; deductions: number }
export type PayPayslipInput = { method: PaymentMethod; paidAt: string; reference: string }
export type ClosingInput = {
  date: string
  counted: number
  note: string
  opening: number
  cashIn: number
  cashOut: number
  expected: number
}

export function useAccountingStore() {
  const [categories, setCategories] = useState<ExpenseCategory[]>(initialExpenseCategories)
  const [expenses, setExpenses] = useState<Expense[]>(initialExpenses)
  const [contracts, setContracts] = useState(initialContracts)
  const [payslips, setPayslips] = useState<Payslip[]>(initialPayslips)
  const [closings, setClosings] = useState<CashClosing[]>(initialCashClosings)

  function createCategory(input: NewCategory): ExpenseCategory {
    const category: ExpenseCategory = { id: `cat-${crypto.randomUUID()}`, name: input.name, active: true }
    setCategories((current) => [...current, category])
    return category
  }

  function updateCategory(categoryId: string, input: NewCategory): boolean {
    const exists = categories.some((category) => category.id === categoryId)
    if (!exists) return false
    setCategories((current) => current.map((category) => category.id === categoryId ? { ...category, name: input.name } : category))
    return true
  }

  function deleteCategory(categoryId: string): { ok: boolean; reason?: 'in-use' | 'missing' } {
    const exists = categories.some((category) => category.id === categoryId)
    if (!exists) return { ok: false, reason: 'missing' }
    const inUse = expenses.some((expense) => expense.categoryId === categoryId)
    if (inUse) return { ok: false, reason: 'in-use' }
    setCategories((current) => current.filter((category) => category.id !== categoryId))
    return { ok: true }
  }

  function setCategoryActive(categoryId: string, active: boolean) {
    setCategories((current) => current.map((category) => category.id === categoryId ? { ...category, active } : category))
  }

  function createExpense(input: NewExpense): { expense: Expense; duplicate: boolean } {
    const existing = expenses.find((expense) => expense.clientKey === input.clientKey)
    if (existing) return { expense: existing, duplicate: true }
    const year = new Date(input.spentAt || new Date().toISOString()).getFullYear()
    const expense: Expense = {
      ...input,
      id: `exp-${crypto.randomUUID()}`,
      number: `EXP-${year}-${String(expenses.length + 1).padStart(4, '0')}`,
      reversed: false,
    }
    setExpenses((current) => [...current, expense])
    return { expense, duplicate: false }
  }

  function reverseExpense(expenseId: string, reason: string): boolean {
    const trimmed = reason.trim()
    if (!trimmed) return false
    const expense = expenses.find((item) => item.id === expenseId)
    if (!expense || expense.reversed) return false
    setExpenses((current) => current.map((item) => item.id === expenseId
      ? { ...item, reversed: true, reversalReason: trimmed, reversedAt: new Date().toISOString().slice(0, 10) }
      : item))
    return true
  }

  function createContract(input: ContractInput) {
    const contract = { ...input, id: `con-${crypto.randomUUID()}`, active: true }
    setContracts((current) => [...current, contract])
    return contract
  }

  function updateContract(contractId: string, input: ContractInput): boolean {
    if (!contracts.some((contract) => contract.id === contractId)) return false
    setContracts((current) => current.map((contract) => contract.id === contractId ? { ...contract, ...input } : contract))
    return true
  }

  function setContractActive(contractId: string, active: boolean) {
    setContracts((current) => current.map((contract) => contract.id === contractId ? { ...contract, active } : contract))
  }

  function generatePayslips(period: string, units: Record<string, number>): { created: number; skipped: number } {
    const targets = contracts.filter((contract) => contract.active)
    const created: Payslip[] = []
    let skipped = 0
    let counter = payslips.length + 1
    const generatedAt = new Date().toISOString()
    for (const contract of targets) {
      if (payslips.some((payslip) => payslip.contractId === contract.id && payslip.period === period)) {
        skipped += 1
        continue
      }
      const unitCount = contract.type === 'monthly' ? 0 : Math.max(0, Math.round(units[contract.id] ?? 0))
      const base = contract.type === 'monthly' ? contract.rate : Math.round(contract.rate * unitCount)
      created.push({
        id: `ps-${crypto.randomUUID()}`,
        number: `PAYR-${new Date().getFullYear()}-${String(counter++).padStart(4, '0')}`,
        contractId: contract.id,
        personId: contract.personId,
        period,
        units: unitCount,
        base,
        bonuses: 0,
        advances: 0,
        deductions: 0,
        net: base,
        status: 'open',
        generatedAt,
      })
    }
    if (created.length) setPayslips((current) => [...current, ...created])
    return { created: created.length, skipped }
  }

  function adjustPayslip(payslipId: string, input: PayslipAdjustment): boolean {
    const payslip = payslips.find((item) => item.id === payslipId)
    if (!payslip || payslip.status !== 'open') return false
    const contract = contracts.find((item) => item.id === payslip.contractId)
    const units = contract && contract.type !== 'monthly' ? Math.max(0, Math.round(input.units)) : 0
    const base = contract && contract.type !== 'monthly' ? Math.round(contract.rate * units) : payslip.base
    const bonuses = Math.max(0, input.bonuses)
    const advances = Math.max(0, input.advances)
    const deductions = Math.max(0, input.deductions)
    const net = Math.max(0, base + bonuses - advances - deductions)
    setPayslips((current) => current.map((item) => item.id === payslipId
      ? { ...item, units, base, bonuses, advances, deductions, net }
      : item))
    return true
  }

  function cancelPayslipAdjustment(payslipId: string): boolean {
    const payslip = payslips.find((item) => item.id === payslipId)
    if (!payslip || payslip.status !== 'open') return false
    const contract = contracts.find((item) => item.id === payslip.contractId)
    const units = payslip.units
    const base = contract && contract.type !== 'monthly' ? Math.round(contract.rate * units) : (contract?.rate ?? payslip.base)
    setPayslips((current) => current.map((item) => item.id === payslipId
      ? { ...item, base, bonuses: 0, advances: 0, deductions: 0, net: Math.max(0, base) }
      : item))
    return true
  }

  function payPayslip(payslipId: string, input: PayPayslipInput): boolean {
    const payslip = payslips.find((item) => item.id === payslipId)
    if (!payslip || payslip.status !== 'open') return false
    setPayslips((current) => current.map((item) => item.id === payslipId
      ? { ...item, status: 'paid', paidAt: input.paidAt, method: input.method, reference: input.reference.trim() }
      : item))
    return true
  }

  function reversePayslip(payslipId: string, reason: string): boolean {
    const trimmed = reason.trim()
    if (!trimmed) return false
    const payslip = payslips.find((item) => item.id === payslipId)
    if (!payslip || payslip.status !== 'paid') return false
    setPayslips((current) => current.map((item) => item.id === payslipId
      ? { ...item, status: 'reversed', reversalReason: trimmed, reversedAt: new Date().toISOString().slice(0, 10) }
      : item))
    return true
  }

  function voidPayslip(payslipId: string, reason: string): boolean {
    const trimmed = reason.trim()
    if (!trimmed) return false
    const payslip = payslips.find((item) => item.id === payslipId)
    if (!payslip || payslip.status !== 'open') return false
    setPayslips((current) => current.map((item) => item.id === payslipId
      ? { ...item, status: 'void', voidReason: trimmed, voidedAt: new Date().toISOString().slice(0, 10) }
      : item))
    return true
  }

  function closeDrawer(input: ClosingInput): { closing: CashClosing; duplicate: boolean } {
    const existing = closings.find((closing) => closing.date === input.date)
    if (existing) return { closing: existing, duplicate: true }
    const closing: CashClosing = {
      ...input,
      id: `close-${crypto.randomUUID()}`,
      variance: input.counted - input.expected,
      createdAt: new Date().toISOString(),
    }
    setClosings((current) => [closing, ...current].sort((a, b) => b.date.localeCompare(a.date)))
    return { closing, duplicate: false }
  }

  return {
    categories, expenses, contracts, payslips, closings,
    createCategory, updateCategory, deleteCategory, setCategoryActive,
    createExpense, reverseExpense,
    createContract, updateContract, setContractActive,
    generatePayslips, adjustPayslip, cancelPayslipAdjustment, payPayslip, reversePayslip, voidPayslip,
    closeDrawer,
  }
}

export type AccountingStore = ReturnType<typeof useAccountingStore>
