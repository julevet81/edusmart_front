import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { AlertCircle, Calculator, FileText, Plus, Printer, RotateCcw, Trash2, UserRound, WalletCards, X } from 'lucide-react'
import { Button, StatusBadge } from './components'
import { formatMoney } from './api'
import type { Locale } from './i18n'
import { accountingTranslations, type AccountingTranslation } from './accountingI18n'
import {
  activeExpenses,
  cashMovements,
  contractPerson,
  lessonUnits,
  localizedName,
  people,
  periodLabel,
  personName,
  personRole,
  resultForPeriod,
  type ContractType,
  type Payslip,
  type PayslipStatus,
  type Person,
  type SalaryContract,
} from './accountingData'
import type { Payment, PaymentMethod } from './financeData'
import type { AccountingStore } from './accountingStore'

export type AccountingTab = 'expenses' | 'contracts' | 'payslips' | 'drawer' | 'results'

type CategoryForm = { ar: string; fr: string; en: string }
type ExpenseForm = {
  categoryId: string
  amount: string
  spentAt: string
  description: string
  reference: string
  clientKey: string
  method: PaymentMethod
}
type ContractForm = { personId: string; type: ContractType; rate: string; effectiveFrom: string }
type AdjustTarget = { id: string; units: string; bonuses: string; advances: string; deductions: string }
type PayTarget = { id: string; method: PaymentMethod; paidAt: string; reference: string }
type ReasonTarget = { id: string; reason: string; kind: 'reverse-expense' | 'reverse-payslip' | 'void-payslip' }

const moneyLocale: Record<Locale, string> = { ar: 'ar-DZ', fr: 'fr-DZ', en: 'en-GB' }
const methods: PaymentMethod[] = ['cash', 'card', 'transfer', 'check']

function createClientKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return `EXP-${crypto.randomUUID()}`
  return `EXP-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

function parseMoney(text: string) {
  const value = Number(text)
  return Number.isFinite(value) && value > 0 ? Math.round(value * 100) : 0
}

function parseMaybeMoney(text: string) {
  const value = Number(text)
  return Number.isFinite(value) && value >= 0 ? Math.round(value * 100) : 0
}

function parseUnits(text: string) {
  const value = Number(text)
  return Number.isFinite(value) && value > 0 ? value : 0
}

function formatDate(value: string, locale: Locale) {
  if (!value) return ''
  const date = new Date(`${value.length === 7 ? `${value}-01` : value}T00:00:00`)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat(moneyLocale[locale], { day: '2-digit', month: 'short', year: 'numeric' }).format(date)
}

function emptyExpenseForm(categories: { id: string }[], clientKey = createClientKey()): ExpenseForm {
  return {
    categoryId: categories[0]?.id ?? '',
    amount: '',
    spentAt: new Date().toISOString().slice(0, 10),
    description: '',
    reference: '',
    clientKey,
    method: 'cash',
  }
}

export default function AccountingModule({ locale, tab, onTabChange, store, payments }: {
  locale: Locale
  tab: AccountingTab
  onTabChange: (tab: AccountingTab) => void
  store: AccountingStore
  payments: Payment[]
}) {
  const t = accountingTranslations[locale]
  const money = (value: number) => formatMoney(value, moneyLocale[locale])
  const [toast, setToast] = useState('')
  const [categoryModal, setCategoryModal] = useState(false)
  const [categoryEditId, setCategoryEditId] = useState<string | null>(null)
  const [categoryForm, setCategoryForm] = useState<CategoryForm>({ ar: '', fr: '', en: '' })
  const [deleteCategoryId, setDeleteCategoryId] = useState<string | null>(null)
  const [cancelAdjustId, setCancelAdjustId] = useState<string | null>(null)
  const [expenseModal, setExpenseModal] = useState(false)
  const [expenseForm, setExpenseForm] = useState<ExpenseForm>(() => emptyExpenseForm(store.categories))
  const [contractModal, setContractModal] = useState(false)
  const [contractEditId, setContractEditId] = useState<string | null>(null)
  const [contractForm, setContractForm] = useState<ContractForm>({ personId: people[0].id, type: 'monthly', rate: '', effectiveFrom: new Date().toISOString().slice(0, 10) })
  const [generationModal, setGenerationModal] = useState(false)
  const [generationMonth, setGenerationMonth] = useState(new Date().toISOString().slice(0, 7))
  const [generationUnits, setGenerationUnits] = useState<Record<string, string>>({})
  const [adjustTarget, setAdjustTarget] = useState<AdjustTarget | null>(null)
  const [payTarget, setPayTarget] = useState<PayTarget | null>(null)
  const [reasonTarget, setReasonTarget] = useState<ReasonTarget | null>(null)
  const [printPayslipId, setPrintPayslipId] = useState<string | null>(null)
  const [closingForm, setClosingForm] = useState({ date: new Date().toISOString().slice(0, 10), counted: '', note: '' })
  const [reportForm, setReportForm] = useState({ from: '2026-10-01', to: '2026-11-30' })

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 3800)
    return () => window.clearTimeout(timer)
  }, [toast])

  const categoryById = useMemo(() => new Map(store.categories.map((category) => [category.id, category])), [store.categories])
  const personById = useMemo(() => new Map(people.map((person) => [person.id, person])), [])
  const contractById = useMemo(() => new Map(store.contracts.map((contract) => [contract.id, contract])), [store.contracts])
  const contractPersonKind = people.find((person) => person.id === contractForm.personId)?.kind ?? 'staff'
  const spentList = useMemo(() => activeExpenses(store.expenses), [store.expenses])
  const lastClosing = useMemo(() => [...store.closings].sort((a, b) => b.date.localeCompare(a.date))[0], [store.closings])
  const openingBalance = lastClosing?.counted ?? 0
  const movement = useMemo(() => cashMovements(lastClosing?.date ?? '', closingForm.date, payments, store.expenses, store.payslips),
    [lastClosing?.date, closingForm.date, payments, store.expenses, store.payslips])
  const expectedCash = openingBalance + movement.cashIn - movement.cashOut
  const report = useMemo(() => resultForPeriod(reportForm.from, reportForm.to, payments, store.expenses, store.payslips, store.categories),
    [reportForm.from, reportForm.to, payments, store.expenses, store.payslips, store.categories])

  const tabs: { id: AccountingTab; label: string }[] = [
    { id: 'expenses', label: t.expenses }, { id: 'contracts', label: t.contracts }, { id: 'payslips', label: t.payslips },
    { id: 'drawer', label: t.drawer }, { id: 'results', label: t.results },
  ]

  function methodLabel(method: PaymentMethod) {
    return method === 'cash' ? t.cash : method === 'card' ? t.card : method === 'transfer' ? t.transfer : t.check
  }

  function categoryLabel(categoryId: string) {
    const category = categoryById.get(categoryId)
    return category ? localizedName(category.name, locale) : categoryId
  }

  function statusLabel(status: PayslipStatus) {
    return status === 'paid' ? t.paid : status === 'reversed' ? t.reversed : status === 'void' ? t.void : t.open
  }

  function statusTone(status: PayslipStatus): 'success' | 'warning' | 'danger' {
    return status === 'paid' ? 'success' : status === 'reversed' || status === 'void' ? 'danger' : 'warning'
  }

  function contractTypeLabel(type: ContractType) {
    return type === 'monthly' ? t.monthly : type === 'hourly' ? t.hourly : t.perLesson
  }

  function openExpenseModal() {
    setExpenseForm(emptyExpenseForm(store.categories.filter((category) => category.active)))
    setExpenseModal(true)
  }

  function openCategoryModal(category?: { id: string; name: { ar: string; fr: string; en: string } }) {
    if (category) {
      setCategoryEditId(category.id)
      setCategoryForm({ ar: category.name.ar, fr: category.name.fr, en: category.name.en })
    } else {
      setCategoryEditId(null)
      setCategoryForm({ ar: '', fr: '', en: '' })
    }
    setCategoryModal(true)
  }

  function submitCategory(event: FormEvent) {
    event.preventDefault()
    if (!categoryForm.ar.trim()) { setToast(t.categoryRequired); return }
    const name = {
      ar: categoryForm.ar.trim(),
      fr: categoryForm.fr.trim() || categoryForm.ar.trim(),
      en: categoryForm.en.trim() || categoryForm.ar.trim(),
    }
    if (categoryEditId) {
      const ok = store.updateCategory(categoryEditId, { name })
      setToast(ok ? t.categoryUpdated : t.categoryRequired)
    } else {
      store.createCategory({ name })
      setToast(t.categoryCreated)
    }
    setCategoryForm({ ar: '', fr: '', en: '' })
    setCategoryEditId(null)
    setCategoryModal(false)
  }

  function confirmDeleteCategory() {
    if (!deleteCategoryId) return
    const result = store.deleteCategory(deleteCategoryId)
    if (!result.ok) {
      setToast(result.reason === 'in-use' ? t.categoryInUse : t.categoryRequired)
      setDeleteCategoryId(null)
      return
    }
    if (expenseForm.categoryId === deleteCategoryId) {
      setExpenseForm((current) => ({ ...current, categoryId: store.categories.find((c) => c.id !== deleteCategoryId)?.id ?? '' }))
    }
    setDeleteCategoryId(null)
    setToast(t.categoryDeleted)
  }

  function confirmCancelAdjustment() {
    if (!cancelAdjustId) return
    const ok = store.cancelPayslipAdjustment(cancelAdjustId)
    setCancelAdjustId(null)
    setToast(ok ? t.adjustmentCancelled : t.payBlocked)
  }

  function submitExpense(event: FormEvent) {
    event.preventDefault()
    const amount = parseMoney(expenseForm.amount)
    if (!expenseForm.categoryId || !amount) { setToast(expenseForm.categoryId ? t.invalidExpenseAmount : t.required); return }
    const result = store.createExpense({
      categoryId: expenseForm.categoryId,
      amount,
      spentAt: expenseForm.spentAt || new Date().toISOString().slice(0, 10),
      description: expenseForm.description.trim(),
      reference: expenseForm.reference.trim(),
      clientKey: expenseForm.clientKey.trim() || createClientKey(),
      method: expenseForm.method,
    })
    setExpenseModal(false)
    if (result.duplicate) { setToast(t.duplicateExpense); return }
    setToast(t.expenseRecorded)
  }

  function submitReverseExpense(event: FormEvent) {
    event.preventDefault()
    if (!reasonTarget || !reasonTarget.reason.trim()) { setToast(t.required); return }
    const saved = store.reverseExpense(reasonTarget.id, reasonTarget.reason)
    setToast(saved ? t.reverseSuccess : t.alreadyReversed)
    setReasonTarget(null)
  }

  function openContractModal(contract?: SalaryContract) {
    setContractEditId(contract?.id ?? null)
    setContractForm(contract ? {
      personId: contract.personId, type: contract.type, rate: String(contract.rate / 100), effectiveFrom: contract.effectiveFrom,
    } : { personId: people[0].id, type: 'monthly', rate: '', effectiveFrom: new Date().toISOString().slice(0, 10) })
    setContractModal(true)
  }

  function submitContract(event: FormEvent) {
    event.preventDefault()
    const rate = parseMoney(contractForm.rate)
    if (!rate) { setToast(t.invalidRate); return }
    const input = { personId: contractForm.personId, type: contractForm.type, rate, effectiveFrom: contractForm.effectiveFrom }
    if (contractEditId) store.updateContract(contractEditId, input)
    else store.createContract(input)
    setContractModal(false)
    setToast(t.contractCreated)
  }

  function openGeneration() {
    const units: Record<string, string> = {}
    for (const contract of store.contracts.filter((item) => item.active)) {
      if (contract.type === 'monthly') continue
      const defaults = lessonUnits(contract.personId, generationMonth)
      units[contract.id] = String(contract.type === 'hourly' ? defaults.hours : defaults.lessons)
    }
    setGenerationUnits(units)
    setGenerationModal(true)
  }

  function submitGeneration(event: FormEvent) {
    event.preventDefault()
    if (!/^\d{4}-\d{2}$/.test(generationMonth)) { setToast(t.invalidMonth); return }
    const units = Object.fromEntries(Object.entries(generationUnits).map(([id, value]) => [id, parseUnits(value)]))
    const result = store.generatePayslips(generationMonth, units)
    setGenerationModal(false)
    setToast(t.payslipGenerated.replace('{created}', String(result.created)).replace('{skipped}', String(result.skipped)))
  }

  function openAdjust(payslip: Payslip) {
    setAdjustTarget({
      id: payslip.id,
      units: String(payslip.units),
      bonuses: String(payslip.bonuses / 100),
      advances: String(payslip.advances / 100),
      deductions: String(payslip.deductions / 100),
    })
  }

  function submitAdjust(event: FormEvent) {
    event.preventDefault()
    if (!adjustTarget) return
    const saved = store.adjustPayslip(adjustTarget.id, {
      units: parseUnits(adjustTarget.units),
      bonuses: parseMaybeMoney(adjustTarget.bonuses),
      advances: parseMaybeMoney(adjustTarget.advances),
      deductions: parseMaybeMoney(adjustTarget.deductions),
    })
    setAdjustTarget(null)
    setToast(saved ? t.adjustSuccess : t.payBlocked)
  }

  function openPay(payslip: Payslip) {
    setPayTarget({ id: payslip.id, method: 'cash', paidAt: new Date().toISOString().slice(0, 10), reference: '' })
  }

  function submitPay(event: FormEvent) {
    event.preventDefault()
    if (!payTarget) return
    const saved = store.payPayslip(payTarget.id, payTarget)
    setPayTarget(null)
    setToast(saved ? t.paySuccess : t.payBlocked)
  }

  function submitPayslipReason(event: FormEvent) {
    event.preventDefault()
    if (!reasonTarget || !reasonTarget.reason.trim()) { setToast(t.required); return }
    const saved = reasonTarget.kind === 'reverse-payslip'
      ? store.reversePayslip(reasonTarget.id, reasonTarget.reason)
      : store.voidPayslip(reasonTarget.id, reasonTarget.reason)
    setToast(saved ? (reasonTarget.kind === 'reverse-payslip' ? t.payslipReverseSuccess : t.voidSuccess) : t.payBlocked)
    setReasonTarget(null)
  }

  function submitClosing(event: FormEvent) {
    event.preventDefault()
    if (!closingForm.date) { setToast(t.required); return }
    if (lastClosing && closingForm.date <= lastClosing.date) { setToast(t.invalidClosingDate); return }
    if (!closingForm.counted.trim()) { setToast(t.countedRequired); return }
    const result = store.closeDrawer({
      date: closingForm.date,
      counted: parseMaybeMoney(closingForm.counted),
      note: closingForm.note.trim(),
      opening: openingBalance,
      cashIn: movement.cashIn,
      cashOut: movement.cashOut,
      expected: expectedCash,
    })
    setClosingForm({ ...closingForm, counted: '', note: '' })
    setToast(result.duplicate ? t.closingDuplicate : t.closingCreated)
  }

  function submitReport(event: FormEvent) {
    event.preventDefault()
    if (!reportForm.from || !reportForm.to || reportForm.from > reportForm.to) setToast(t.periodRequired)
  }

  const printPayslip = printPayslipId ? store.payslips.find((payslip) => payslip.id === printPayslipId) : undefined

  return <div className="finance-page accounting-page">
    <section className="academic-heading finance-heading">
      <div><span className="page-kicker">{t.results}</span><h1>{t.title}</h1><p>{t.subtitle}</p></div>
      <span className="scope-note"><WalletCards size={14} />{money(openingBalance)} · {t.cashBalance}</span>
    </section>

    {toast && <div className="academic-toast finance-toast" role="status"><span>{toast}</span><button onClick={() => setToast('')} aria-label={t.close}><X size={15} /></button></div>}

    <nav className="academic-tabs finance-tabs" aria-label={t.title}>
      {tabs.map((item) => <button key={item.id} className={tab === item.id ? 'active' : ''} onClick={() => onTabChange(item.id)}>{item.label}</button>)}
    </nav>

    <div className="exam-stack finance-stack">
      {tab === 'expenses' && renderExpenses()}
      {tab === 'contracts' && renderContracts()}
      {tab === 'payslips' && renderPayslips()}
      {tab === 'drawer' && renderDrawer()}
      {tab === 'results' && renderResults()}
    </div>

    {categoryModal && <form className="academic-modal-backdrop" onSubmit={submitCategory}>
      <div className="academic-modal finance-modal">
        <header><h2>{categoryEditId ? t.editCategory : t.newCategory}</h2><button type="button" onClick={() => { setCategoryModal(false); setCategoryEditId(null) }} aria-label={t.close}><X size={17} /></button></header>
        <div className="finance-modal-body">
          <div className="form-grid three">
            <label className="academic-field"><span>{t.categoryNameAr}</span><input className="ds-input" value={categoryForm.ar} onChange={(event) => setCategoryForm({ ...categoryForm, ar: event.target.value })} required /></label>
            <label className="academic-field"><span>{t.categoryNameFr}</span><input className="ds-input" value={categoryForm.fr} onChange={(event) => setCategoryForm({ ...categoryForm, fr: event.target.value })} /></label>
            <label className="academic-field"><span>{t.categoryNameEn}</span><input className="ds-input" value={categoryForm.en} onChange={(event) => setCategoryForm({ ...categoryForm, en: event.target.value })} /></label>
          </div>
        </div>
        <footer><div className="footer-spacer" /><Button variant="secondary" type="button" onClick={() => { setCategoryModal(false); setCategoryEditId(null) }}>{t.cancel}</Button><Button type="submit">{t.save}</Button></footer>
      </div>
    </form>}

    {expenseModal && <form className="academic-modal-backdrop" onSubmit={submitExpense}>
      <div className="academic-modal finance-modal">
        <header><h2>{t.newExpense}</h2><button type="button" onClick={() => setExpenseModal(false)} aria-label={t.close}><X size={17} /></button></header>
        <div className="finance-modal-body">
          <div className="form-grid three">
            <label className="academic-field"><span>{t.category}</span><select className="ds-input" value={expenseForm.categoryId} onChange={(event) => setExpenseForm({ ...expenseForm, categoryId: event.target.value })}>{store.categories.map((category) => <option key={category.id} value={category.id}>{localizedName(category.name, locale)}</option>)}</select></label>
            <label className="academic-field"><span>{t.method}</span><select className="ds-input" value={expenseForm.method} onChange={(event) => setExpenseForm({ ...expenseForm, method: event.target.value as PaymentMethod })}>{methods.map((method) => <option key={method} value={method}>{methodLabel(method)}</option>)}</select></label>
            <label className="academic-field"><span>{t.amount}</span><div className="finance-money-input"><input className="ds-input" inputMode="decimal" value={expenseForm.amount} onChange={(event) => setExpenseForm({ ...expenseForm, amount: event.target.value })} placeholder="0.00" /><b>د.ج</b></div></label>
          </div>
          <div className="form-grid three">
            <label className="academic-field"><span>{t.date}</span><input className="ds-input" type="date" value={expenseForm.spentAt} onChange={(event) => setExpenseForm({ ...expenseForm, spentAt: event.target.value })} /></label>
            <label className="academic-field"><span>{t.reference}</span><input className="ds-input" value={expenseForm.reference} onChange={(event) => setExpenseForm({ ...expenseForm, reference: event.target.value })} /></label>
            <label className="academic-field"><span>{t.idempotencyKey}</span><div className="finance-key-input"><input className="ds-input" dir="ltr" value={expenseForm.clientKey} onChange={(event) => setExpenseForm({ ...expenseForm, clientKey: event.target.value })} /><button type="button" onClick={() => setExpenseForm({ ...expenseForm, clientKey: createClientKey() })} title={t.regenerate}><RotateCcw size={15} /></button></div></label>
          </div>
          <label className="academic-field"><span>{t.description}</span><input className="ds-input" value={expenseForm.description} onChange={(event) => setExpenseForm({ ...expenseForm, description: event.target.value })} /></label>
        </div>
        <footer><div className="footer-spacer" /><Button variant="secondary" type="button" onClick={() => setExpenseModal(false)}>{t.cancel}</Button><Button type="submit">{t.save}</Button></footer>
      </div>
    </form>}

    {reasonTarget?.kind === 'reverse-expense' && <ReasonModal title={t.reverseExpense} question={t.reverseQuestion} reasonLabel={t.reverseReason} confirmLabel={t.reverse} cancelLabel={t.cancel} target={reasonTarget} onChange={setReasonTarget} onCancel={() => setReasonTarget(null)} onSubmit={submitReverseExpense} />}

    {deleteCategoryId && <div className="academic-modal-backdrop"><div className="academic-modal finance-modal notice-modal" role="alertdialog" aria-modal="true"><header><h2>{t.deleteCategory}</h2><button type="button" onClick={() => setDeleteCategoryId(null)} aria-label={t.close}><X size={17} /></button></header><div className="finance-modal-body"><p className="finance-hint"><AlertCircle size={13} />{t.confirmDeleteCategory}</p><p><strong>{categoryLabel(deleteCategoryId)}</strong></p></div><footer><div className="footer-spacer" /><Button variant="secondary" type="button" onClick={() => setDeleteCategoryId(null)}>{t.cancel}</Button><Button variant="danger" type="button" onClick={confirmDeleteCategory}>{t.deleteCategory}</Button></footer></div></div>}

    {cancelAdjustId && <div className="academic-modal-backdrop"><div className="academic-modal finance-modal notice-modal" role="alertdialog" aria-modal="true"><header><h2>{t.cancelAdjustment}</h2><button type="button" onClick={() => setCancelAdjustId(null)} aria-label={t.close}><X size={17} /></button></header><div className="finance-modal-body"><p className="finance-hint"><AlertCircle size={13} />{t.confirmCancelAdjustment}</p></div><footer><div className="footer-spacer" /><Button variant="secondary" type="button" onClick={() => setCancelAdjustId(null)}>{t.cancel}</Button><Button variant="danger" type="button" onClick={confirmCancelAdjustment}>{t.cancelAdjustment}</Button></footer></div></div>}
    {reasonTarget && reasonTarget.kind !== 'reverse-expense' && <ReasonModal title={reasonTarget.kind === 'reverse-payslip' ? t.reversePayslip : t.voidPayslip} question={reasonTarget.kind === 'reverse-payslip' ? t.reverseQuestion : t.voidQuestion} reasonLabel={reasonTarget.kind === 'reverse-payslip' ? t.reverseReason : t.voidReason} confirmLabel={reasonTarget.kind === 'reverse-payslip' ? t.reverse : t.voidPayslip} cancelLabel={t.cancel} target={reasonTarget} onChange={setReasonTarget} onCancel={() => setReasonTarget(null)} onSubmit={submitPayslipReason} />}

    {contractModal && <form className="academic-modal-backdrop" onSubmit={submitContract}>
      <div className="academic-modal finance-modal">
        <header><h2>{contractEditId ? t.editContract : t.newContract}</h2><button type="button" onClick={() => setContractModal(false)} aria-label={t.close}><X size={17} /></button></header>
        <div className="finance-modal-body">
          <div className="form-grid three">
            <label className="academic-field"><span>{t.person}</span><select className="ds-input" value={contractForm.personId} onChange={(event) => {
              const selected = people.find((person) => person.id === event.target.value)
              setContractForm({ ...contractForm, personId: event.target.value, type: selected?.kind === 'teacher' ? (contractForm.type === 'monthly' ? 'lesson' : contractForm.type) : 'monthly' })
            }}>{people.map((person) => <option key={person.id} value={person.id}>{personName(person, locale)} · {localizedName(person.role, locale)}</option>)}</select></label>
            <label className="academic-field"><span>{t.contractType}</span><select className="ds-input" value={contractForm.type} onChange={(event) => setContractForm({ ...contractForm, type: event.target.value as ContractType })}>{contractPersonKind === 'staff'
              ? <option value="monthly">{t.monthly}</option>
              : <><option value="hourly">{t.hourly}</option><option value="lesson">{t.perLesson}</option></>}</select></label>
            <label className="academic-field"><span>{t.rate}</span><div className="finance-money-input"><input className="ds-input" inputMode="decimal" value={contractForm.rate} onChange={(event) => setContractForm({ ...contractForm, rate: event.target.value })} placeholder="0.00" /><b>د.ج</b></div></label>
          </div>
          <label className="academic-field"><span>{t.effectiveFrom}</span><input className="ds-input" type="date" value={contractForm.effectiveFrom} onChange={(event) => setContractForm({ ...contractForm, effectiveFrom: event.target.value })} /></label>
        </div>
        <footer><div className="footer-spacer" /><Button variant="secondary" type="button" onClick={() => setContractModal(false)}>{t.cancel}</Button><Button type="submit">{t.save}</Button></footer>
      </div>
    </form>}

    {generationModal && <form className="academic-modal-backdrop" onSubmit={submitGeneration}>
      <div className="academic-modal finance-modal payment-modal">
        <header><h2>{t.generatePayslips}</h2><button type="button" onClick={() => setGenerationModal(false)} aria-label={t.close}><X size={17} /></button></header>
        <div className="finance-modal-body">
          <div className="finance-allocation-head">
            <label className="academic-field"><span>{t.period}</span><input className="ds-input" type="month" value={generationMonth} onChange={(event) => {
              const month = event.target.value
              setGenerationMonth(month)
              const units: Record<string, string> = {}
              for (const contract of store.contracts.filter((item) => item.active && item.type !== 'monthly')) {
                const defaults = lessonUnits(contract.personId, month)
                units[contract.id] = String(contract.type === 'hourly' ? defaults.hours : defaults.lessons)
              }
              setGenerationUnits(units)
            }} /></label>
            <p className="finance-hint"><AlertCircle size={13} />{t.generationHint}</p>
          </div>
          <div className="table-wrap"><div className="table-scroll"><table className="finance-table accounting-generation-table">
            <thead><tr><th>{t.person}</th><th>{t.contractType}</th><th>{t.units}</th><th>{t.rate}</th><th>{t.base}</th></tr></thead>
            <tbody>{store.contracts.filter((contract) => contract.active).map((contract) => {
              const units = contract.type === 'monthly' ? 0 : parseUnits(generationUnits[contract.id] ?? '')
              const base = contract.type === 'monthly' ? contract.rate : Math.round(contract.rate * units)
              return <tr key={contract.id}>
                <td><strong>{personName(contractPerson(contract), locale)}</strong><small>{personRole(contractPerson(contract), locale)}</small></td>
                <td>{contractTypeLabel(contract.type)}</td>
                <td>{contract.type === 'monthly' ? '—' : <input className="ds-input accounting-unit-input" inputMode="decimal" value={generationUnits[contract.id] ?? ''} onChange={(event) => setGenerationUnits({ ...generationUnits, [contract.id]: event.target.value })} />}</td>
                <td dir="ltr">{money(contract.rate)}</td>
                <td dir="ltr"><strong>{money(base)}</strong></td>
              </tr>
            })}</tbody>
          </table></div></div>
          <p className="finance-hint"><AlertCircle size={13} />{t.unitHint}</p>
        </div>
        <footer><div className="footer-spacer" /><Button variant="secondary" type="button" onClick={() => setGenerationModal(false)}>{t.cancel}</Button><Button type="submit" icon={<FileText size={15} />}>{t.runPayslips}</Button></footer>
      </div>
    </form>}

    {adjustTarget && <form className="academic-modal-backdrop" onSubmit={submitAdjust}>
      <div className="academic-modal finance-modal">
        <header><h2>{t.adjustPayslip}</h2><button type="button" onClick={() => setAdjustTarget(null)} aria-label={t.close}><X size={17} /></button></header>
        <div className="finance-modal-body">
          <div className="form-grid three">
            <label className="academic-field"><span>{t.units}</span><div className="finance-money-input"><input className="ds-input" inputMode="decimal" value={adjustTarget.units} onChange={(event) => setAdjustTarget({ ...adjustTarget, units: event.target.value })} /><b>#</b></div></label>
            <label className="academic-field"><span>{t.bonuses}</span><div className="finance-money-input"><input className="ds-input" inputMode="decimal" value={adjustTarget.bonuses} onChange={(event) => setAdjustTarget({ ...adjustTarget, bonuses: event.target.value })} /><b>د.ج</b></div></label>
            <label className="academic-field"><span>{t.advances}</span><div className="finance-money-input"><input className="ds-input" inputMode="decimal" value={adjustTarget.advances} onChange={(event) => setAdjustTarget({ ...adjustTarget, advances: event.target.value })} /><b>د.ج</b></div></label>
          </div>
          <div className="form-grid two">
            <label className="academic-field"><span>{t.deductions}</span><div className="finance-money-input"><input className="ds-input" inputMode="decimal" value={adjustTarget.deductions} onChange={(event) => setAdjustTarget({ ...adjustTarget, deductions: event.target.value })} /><b>د.ج</b></div></label>
            <div className="finance-credit-chip"><span>{t.net}</span><strong>{money(Math.max(0, (contractById.get(store.payslips.find((item) => item.id === adjustTarget.id)?.contractId ?? '')?.type === 'monthly'
              ? store.payslips.find((item) => item.id === adjustTarget.id)?.base ?? 0
              : Math.round((contractById.get(store.payslips.find((item) => item.id === adjustTarget.id)?.contractId ?? '')?.rate ?? 0) * parseUnits(adjustTarget.units))) + parseMaybeMoney(adjustTarget.bonuses) - parseMaybeMoney(adjustTarget.advances) - parseMaybeMoney(adjustTarget.deductions)))}</strong></div>
          </div>
          <p className="finance-hint"><AlertCircle size={13} />{t.unitHint}</p>
        </div>
        <footer><div className="footer-spacer" /><Button variant="secondary" type="button" onClick={() => setAdjustTarget(null)}>{t.cancel}</Button><Button type="submit">{t.save}</Button></footer>
      </div>
    </form>}

    {payTarget && <form className="academic-modal-backdrop" onSubmit={submitPay}>
      <div className="academic-modal finance-modal">
        <header><h2>{t.payPayslip}</h2><button type="button" onClick={() => setPayTarget(null)} aria-label={t.close}><X size={17} /></button></header>
        <div className="finance-modal-body">
          <div className="form-grid three">
            <label className="academic-field"><span>{t.method}</span><select className="ds-input" value={payTarget.method} onChange={(event) => setPayTarget({ ...payTarget, method: event.target.value as PaymentMethod })}>{methods.map((method) => <option key={method} value={method}>{methodLabel(method)}</option>)}</select></label>
            <label className="academic-field"><span>{t.paidAt}</span><input className="ds-input" type="date" value={payTarget.paidAt} onChange={(event) => setPayTarget({ ...payTarget, paidAt: event.target.value })} /></label>
            <label className="academic-field"><span>{t.reference}</span><input className="ds-input" value={payTarget.reference} onChange={(event) => setPayTarget({ ...payTarget, reference: event.target.value })} /></label>
          </div>
        </div>
        <footer><div className="footer-spacer" /><Button variant="secondary" type="button" onClick={() => setPayTarget(null)}>{t.cancel}</Button><Button type="submit">{t.save}</Button></footer>
      </div>
    </form>}

    {printPayslip && <PrintModal title={t.payslipTitle} closeLabel={t.close} onClose={() => setPrintPayslipId(null)} onPrint={t.print}>
      <PayslipDocument payslip={printPayslip} person={personById.get(printPayslip.personId)} contract={contractById.get(printPayslip.contractId)} locale={locale} t={t} money={money} formatDate={formatDate} />
    </PrintModal>}
  </div>

  function renderExpenses() {
    const total = spentList.reduce((sum, expense) => sum + expense.amount, 0)
    return <>
      <section className="academic-panel">
        <header className="finance-panel-header"><div><h2>{t.categories}</h2><p>{t.expensesSubtitle}</p></div><Button icon={<Plus size={16} />} onClick={() => openCategoryModal()}>{t.newCategory}</Button></header>
        <div className="finance-metrics three">
          <div><span>{t.categoryCount}</span><strong>{store.categories.filter((category) => category.active).length}</strong></div>
          <div><span>{t.totalExpenses}</span><strong>{money(total)}</strong></div>
          <div><span>{t.reversedCount}</span><strong>{store.expenses.filter((expense) => expense.reversed).length}</strong></div>
        </div>
        {store.categories.length === 0 ? <p className="finance-empty">{t.noCategories}</p> : <div className="table-wrap"><div className="table-scroll"><table className="finance-table">
          <thead><tr><th>{t.category}</th><th>{t.status}</th><th>{t.expenseCount}</th><th>{t.actions}</th></tr></thead>
          <tbody>{store.categories.map((category) => <tr key={category.id}>
            <td><strong>{localizedName(category.name, locale)}</strong></td>
            <td><StatusBadge tone={category.active ? 'success' : 'warning'}>{category.active ? t.active : t.inactive}</StatusBadge></td>
            <td>{store.expenses.filter((expense) => expense.categoryId === category.id && !expense.reversed).length}</td>
            <td><div className="finance-row-actions"><Button variant="secondary" onClick={() => openCategoryModal(category)}>{t.edit}</Button><Button variant="ghost" onClick={() => store.setCategoryActive(category.id, !category.active)}>{category.active ? t.deactivate : t.activate}</Button><Button variant="ghost" icon={<Trash2 size={14} />} onClick={() => setDeleteCategoryId(category.id)}>{t.deleteCategory}</Button></div></td>
          </tr>)}</tbody>
        </table></div></div>}
      </section>

      <section className="academic-panel">
        <header className="finance-panel-header"><div><h2>{t.expenseList}</h2><p>{t.expensesSubtitle}</p></div><Button icon={<Calculator size={16} />} onClick={openExpenseModal}>{t.newExpense}</Button></header>
        {store.expenses.length === 0 ? <p className="finance-empty">{t.noExpenses}</p> : <div className="table-wrap"><div className="table-scroll"><table className="finance-table">
          <thead><tr><th>{t.expenseNumber}</th><th>{t.date}</th><th>{t.category}</th><th>{t.description}</th><th>{t.method}</th><th>{t.amount}</th><th>{t.status}</th><th>{t.actions}</th></tr></thead>
          <tbody>{[...store.expenses].sort((a, b) => b.spentAt.localeCompare(a.spentAt)).map((expense) => <tr key={expense.id} className={expense.reversed ? 'is-void' : ''}>
            <td><strong dir="ltr">{expense.number}</strong><small dir="ltr">{expense.clientKey}</small></td>
            <td>{formatDate(expense.spentAt, locale)}</td>
            <td>{categoryLabel(expense.categoryId)}</td>
            <td>{expense.description || '—'}{expense.reference && <small dir="ltr">{expense.reference}</small>}</td>
            <td>{methodLabel(expense.method)}</td>
            <td dir="ltr"><strong>{money(expense.amount)}</strong></td>
            <td><StatusBadge tone={expense.reversed ? 'danger' : 'success'}>{expense.reversed ? t.reversed : t.recorded}</StatusBadge>{expense.reversed && expense.reversalReason && <small>{t.reverseReason}: {expense.reversalReason}</small>}</td>
            <td>{!expense.reversed && <Button variant="ghost" icon={<RotateCcw size={14} />} onClick={() => setReasonTarget({ id: expense.id, reason: '', kind: 'reverse-expense' })}>{t.reverse}</Button>}</td>
          </tr>)}</tbody>
        </table></div></div>}
      </section>
    </>
  }

  function renderContracts() {
    return <section className="academic-panel">
      <header className="finance-panel-header"><div><h2>{t.contractList}</h2><p>{t.contractsSubtitle}</p></div><Button icon={<Plus size={16} />} onClick={() => openContractModal()}>{t.newContract}</Button></header>
      <div className="finance-metrics three">
        <div><span>{t.contracts}</span><strong>{store.contracts.filter((contract) => contract.active).length}</strong></div>
        <div><span>{t.monthly}</span><strong>{store.contracts.filter((contract) => contract.active && contract.type === 'monthly').length}</strong></div>
        <div><span>{t.teacher}</span><strong>{store.contracts.filter((contract) => contract.active && contract.type !== 'monthly').length}</strong></div>
      </div>
      {store.contracts.length === 0 ? <p className="finance-empty">{t.noContracts}</p> : <div className="table-wrap"><div className="table-scroll"><table className="finance-table">
        <thead><tr><th>{t.person}</th><th>{t.personKind}</th><th>{t.contractType}</th><th>{t.rate}</th><th>{t.effectiveFrom}</th><th>{t.status}</th><th>{t.actions}</th></tr></thead>
        <tbody>{store.contracts.map((contract) => {
          const person = contractPerson(contract)
          return <tr key={contract.id}>
            <td><strong>{personName(person, locale)}</strong><small>{personRole(person, locale)}</small></td>
            <td>{person?.kind === 'teacher' ? <span className="finance-scope"><UserRound size={13} />{t.teacher}</span> : <span className="finance-scope"><WalletCards size={13} />{t.staff}</span>}</td>
            <td>{contractTypeLabel(contract.type)}</td>
            <td dir="ltr"><strong>{money(contract.rate)}</strong></td>
            <td>{formatDate(contract.effectiveFrom, locale)}</td>
            <td><StatusBadge tone={contract.active ? 'success' : 'warning'}>{contract.active ? t.active : t.inactive}</StatusBadge></td>
            <td><div className="finance-row-actions">
              <Button variant="secondary" onClick={() => openContractModal(contract)}>{t.edit}</Button>
              <Button variant="ghost" onClick={() => store.setContractActive(contract.id, !contract.active)}>{contract.active ? t.deactivate : t.activate}</Button>
            </div></td>
          </tr>
        })}</tbody>
      </table></div></div>}
    </section>
  }

  function renderPayslips() {
    const openCount = store.payslips.filter((payslip) => payslip.status === 'open').length
    const paidTotal = store.payslips.filter((payslip) => payslip.status === 'paid').reduce((sum, payslip) => sum + payslip.net, 0)
    const dueTotal = store.payslips.filter((payslip) => payslip.status === 'open').reduce((sum, payslip) => sum + payslip.net, 0)
    return <section className="academic-panel">
      <header className="finance-panel-header"><div><h2>{t.payslipList}</h2><p>{t.payslipsSubtitle}</p></div><Button icon={<FileText size={16} />} onClick={openGeneration}>{t.generatePayslips}</Button></header>
      <div className="finance-metrics three">
        <div><span>{t.open}</span><strong>{openCount}</strong></div>
        <div><span>{t.paid}</span><strong>{money(paidTotal)}</strong></div>
        <div><span>{t.net}</span><strong>{money(dueTotal)}</strong></div>
      </div>
      {store.payslips.length === 0 ? <p className="finance-empty">{t.noPayslips}</p> : <div className="table-wrap"><div className="table-scroll"><table className="finance-table invoice-table">
        <thead><tr><th>{t.payslipNumber}</th><th>{t.person}</th><th>{t.period}</th><th>{t.contractType}</th><th>{t.units}</th><th>{t.gross}</th><th>{t.advances}</th><th>{t.deductions}</th><th>{t.net}</th><th>{t.status}</th><th>{t.actions}</th></tr></thead>
        <tbody>{[...store.payslips].sort((a, b) => b.period.localeCompare(a.period) || b.number.localeCompare(a.number)).map((payslip) => {
          const contract = contractById.get(payslip.contractId)
          return <tr key={payslip.id} className={payslip.status === 'void' || payslip.status === 'reversed' ? 'is-void' : ''}>
            <td><strong dir="ltr">{payslip.number}</strong><small>{formatDate(payslip.generatedAt.slice(0, 10), locale)}</small></td>
            <td>{personName(personById.get(payslip.personId), locale)}</td>
            <td>{periodLabel(payslip.period, locale)}</td>
            <td>{contract ? contractTypeLabel(contract.type) : '—'}</td>
            <td>{payslip.units || '—'}</td>
            <td dir="ltr">{money(payslip.base + payslip.bonuses)}</td>
            <td dir="ltr">{money(payslip.advances)}</td>
            <td dir="ltr">{money(payslip.deductions)}</td>
            <td dir="ltr"><strong>{money(payslip.net)}</strong></td>
            <td><StatusBadge tone={statusTone(payslip.status)}>{statusLabel(payslip.status)}</StatusBadge>{payslip.status === 'paid' && payslip.paidAt && <small>{formatDate(payslip.paidAt, locale)}</small>}</td>
            <td><div className="finance-row-actions">
              <Button variant="secondary" icon={<Printer size={14} />} onClick={() => setPrintPayslipId(payslip.id)}>{t.print}</Button>
              {payslip.status === 'open' && <>
                <Button variant="ghost" onClick={() => openAdjust(payslip)}>{t.adjust}</Button>
                {(payslip.bonuses > 0 || payslip.advances > 0 || payslip.deductions > 0) && <Button variant="ghost" icon={<RotateCcw size={14} />} onClick={() => setCancelAdjustId(payslip.id)}>{t.cancelAdjustment}</Button>}
                <Button variant="ghost" onClick={() => openPay(payslip)}>{t.payPayslip}</Button>
                <Button variant="ghost" onClick={() => setReasonTarget({ id: payslip.id, reason: '', kind: 'void-payslip' })}>{t.voidPayslip}</Button>
              </>}
              {payslip.status === 'paid' && <Button variant="ghost" icon={<RotateCcw size={14} />} onClick={() => setReasonTarget({ id: payslip.id, reason: '', kind: 'reverse-payslip' })}>{t.reversePayslip}</Button>}
            </div></td>
          </tr>
        })}</tbody>
      </table></div></div>}
    </section>
  }

  function renderDrawer() {
    return <>
      <section className="academic-panel">
        <header className="finance-panel-header"><div><h2>{t.closeDrawer}</h2><p>{t.drawerSubtitle}</p></div>
          <span className="scope-note">{t.previousClosing}: {lastClosing ? formatDate(lastClosing.date, locale) : '—'}</span>
        </header>
        <div className="finance-metrics three">
          <div><span>{t.openingBalance}</span><strong>{money(openingBalance)}</strong></div>
          <div><span>{t.expectedCash}</span><strong>{money(expectedCash)}</strong></div>
          <div><span>{t.variance}</span><strong>{money(parseMaybeMoney(closingForm.counted) - expectedCash)}</strong></div>
        </div>
        <form className="finance-run-form" onSubmit={submitClosing}>
          <label className="academic-field"><span>{t.closingDate}</span><input className="ds-input" type="date" value={closingForm.date} onChange={(event) => setClosingForm({ ...closingForm, date: event.target.value })} /></label>
          <label className="academic-field"><span>{t.countedCash}</span><div className="finance-money-input"><input className="ds-input" inputMode="decimal" value={closingForm.counted} onChange={(event) => setClosingForm({ ...closingForm, counted: event.target.value })} placeholder="0.00" /><b>د.ج</b></div></label>
          <label className="academic-field"><span>{t.closingNote}</span><input className="ds-input" value={closingForm.note} onChange={(event) => setClosingForm({ ...closingForm, note: event.target.value })} /></label>
          <Button type="submit" icon={<WalletCards size={16} />}>{t.closeDrawer}</Button>
        </form>
        <div className="accounting-cash-lines">
          <span>{t.cashIn}: <strong>{money(movement.cashIn)}</strong></span>
          <span>{t.cashOut}: <strong>{money(movement.cashOut)}</strong></span>
        </div>
        <p className="finance-hint"><AlertCircle size={13} />{t.chainHint}</p>
      </section>

      <section className="academic-panel">
        <header className="finance-panel-header"><div><h2>{t.closings}</h2><p>{t.drawerSubtitle}</p></div></header>
        {store.closings.length === 0 ? <p className="finance-empty">{t.noClosings}</p> : <div className="table-wrap"><div className="table-scroll"><table className="finance-table">
          <thead><tr><th>{t.closingDate}</th><th>{t.openingBalance}</th><th>{t.cashIn}</th><th>{t.cashOut}</th><th>{t.expectedCash}</th><th>{t.countedCash}</th><th>{t.variance}</th><th>{t.closingNote}</th></tr></thead>
          <tbody>{store.closings.map((closing) => {
            const tone = closing.variance === 0 ? 'success' : closing.variance < 0 ? 'danger' : 'warning'
            return <tr key={closing.id}>
              <td><strong>{formatDate(closing.date, locale)}</strong></td>
              <td dir="ltr">{money(closing.opening)}</td>
              <td dir="ltr">{money(closing.cashIn)}</td>
              <td dir="ltr">{money(closing.cashOut)}</td>
              <td dir="ltr"><strong>{money(closing.expected)}</strong></td>
              <td dir="ltr">{money(closing.counted)}</td>
              <td><StatusBadge tone={tone}>{money(closing.variance)}</StatusBadge></td>
              <td>{closing.note || '—'}</td>
            </tr>
          })}</tbody>
        </table></div></div>}
      </section>
    </>
  }

  function renderResults() {
    return <>
      <section className="academic-panel">
        <header className="finance-panel-header"><div><h2>{t.results}</h2><p>{t.resultSubtitle}</p></div><span className="scope-note">{t.cashBasis}</span></header>
        <form className="finance-run-form" onSubmit={submitReport}>
          <label className="academic-field"><span>{t.from}</span><input className="ds-input" type="date" value={reportForm.from} onChange={(event) => setReportForm({ ...reportForm, from: event.target.value })} /></label>
          <label className="academic-field"><span>{t.to}</span><input className="ds-input" type="date" value={reportForm.to} onChange={(event) => setReportForm({ ...reportForm, to: event.target.value })} /></label>
          <Button type="submit">{t.results}</Button>
        </form>
        <div className="finance-metrics four">
          <div><span>{t.totalCollections}</span><strong>{money(report.collectionsTotal)}</strong></div>
          <div><span>{t.reportExpenses}</span><strong>{money(report.expensesTotal)}</strong></div>
          <div><span>{t.totalPayroll}</span><strong>{money(report.payrollTotal)}</strong></div>
          <div className={report.net >= 0 ? 'accounting-result-net' : 'accounting-result-net negative'}><span>{t.netResult}</span><strong>{money(report.net)}</strong></div>
        </div>
        <p className="finance-hint"><AlertCircle size={13} />{t.resultHint}</p>
      </section>

      <section className="academic-panel">
        <header className="finance-panel-header"><div><h2>{t.income}</h2><p>{t.collections}</p></div></header>
        <div className="table-wrap"><div className="table-scroll"><table className="finance-table"><thead><tr><th>{t.method}</th><th>{t.count}</th><th>{t.collections}</th></tr></thead><tbody>{report.collectionsByMethod.map((row) => <tr key={row.method}><td>{methodLabel(row.method)}</td><td>{row.count}</td><td dir="ltr">{money(row.amount)}</td></tr>)}</tbody></table></div></div>
      </section>

      <section className="academic-panel">
        <header className="finance-panel-header"><div><h2>{t.outcome}</h2><p>{t.byCategory}</p></div></header>
        <div className="table-wrap"><div className="table-scroll"><table className="finance-table"><thead><tr><th>{t.category}</th><th>{t.count}</th><th>{t.expenses}</th></tr></thead><tbody>{report.expensesByCategory.map((row) => <tr key={row.categoryId}><td>{localizedName(row.name, locale)}</td><td>{row.count}</td><td dir="ltr">{money(row.amount)}</td></tr>)}</tbody></table></div></div>
      </section>

      <section className="academic-panel">
        <header className="finance-panel-header"><div><h2>{t.payroll}</h2><p>{t.payrollByPerson}</p></div></header>
        {report.payrollByPerson.length === 0 ? <p className="finance-empty">{t.noResultData}</p> : <div className="table-wrap"><div className="table-scroll"><table className="finance-table"><thead><tr><th>{t.person}</th><th>{t.count}</th><th>{t.payroll}</th></tr></thead><tbody>{report.payrollByPerson.map((row) => <tr key={row.personId}><td>{personName(personById.get(row.personId), locale)}</td><td>{row.count}</td><td dir="ltr">{money(row.amount)}</td></tr>)}</tbody></table></div></div>}
      </section>
    </>
  }
}

function ReasonModal({ title, question, reasonLabel, confirmLabel, cancelLabel, target, onChange, onCancel, onSubmit }: {
  title: string
  question: string
  reasonLabel: string
  confirmLabel: string
  cancelLabel: string
  target: ReasonTarget
  onChange: (target: ReasonTarget) => void
  onCancel: () => void
  onSubmit: (event: FormEvent) => void
}) {
  return <form className="academic-modal-backdrop" onSubmit={onSubmit}>
    <div className="academic-modal finance-modal notice-modal">
      <header><h2>{title}</h2><button type="button" onClick={onCancel} aria-label={cancelLabel}><X size={17} /></button></header>
      <div className="finance-modal-body">
        <p className="finance-hint"><AlertCircle size={13} />{question}</p>
        <label className="academic-field"><span>{reasonLabel}</span><textarea className="ds-input" rows={3} value={target.reason} onChange={(event) => onChange({ ...target, reason: event.target.value })} required /></label>
      </div>
      <footer><div className="footer-spacer" /><Button variant="secondary" type="button" onClick={onCancel}>{cancelLabel}</Button><Button variant="danger" type="submit">{confirmLabel}</Button></footer>
    </div>
  </form>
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

function PayslipDocument({ payslip, person, contract, locale, t, money, formatDate }: {
  payslip: Payslip
  person: Person | undefined
  contract: SalaryContract | undefined
  locale: Locale
  t: AccountingTranslation
  money: (value: number) => string
  formatDate: (value: string, locale: Locale) => string
}) {
  return <div className="finance-print-sheet" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
    <div className="finance-doc-school">
      <img src="/edusmart-logo.png" alt="EduSmart" />
      <div><strong>{t.schoolName}</strong><span>{t.schoolAddress}</span></div>
      <span className="finance-doc-lang" dir="ltr">{locale.toUpperCase()}</span>
    </div>
    <div className="finance-doc-heading"><h2>{t.payslipTitle}</h2><span dir="ltr">{payslip.number}</span></div>
    <div className="finance-doc-grid">
      <div><span>{t.employee}</span><strong>{personName(person, locale)}</strong><small>{personRole(person, locale)}</small></div>
      <div><span>{t.period}</span><strong>{periodLabel(payslip.period, locale)}</strong></div>
      <div><span>{t.contractType}</span><strong>{contract ? (contract.type === 'monthly' ? t.monthly : contract.type === 'hourly' ? t.hourly : t.perLesson) : '—'}</strong></div>
      <div><span>{t.units}</span><strong>{payslip.units || '—'}</strong></div>
      <div><span>{t.issuedAt}</span><strong>{formatDate(payslip.generatedAt.slice(0, 10), locale)}</strong></div>
      <div><span>{t.status}</span><strong>{payslip.status === 'paid' ? t.paid : payslip.status === 'reversed' ? t.reversed : payslip.status === 'void' ? t.void : t.open}</strong></div>
    </div>
    <table className="finance-doc-table">
      <thead><tr><th>#</th><th>{t.description}</th><th>{t.amount}</th></tr></thead>
      <tbody>
        <tr><td>1</td><td>{t.base}</td><td dir="ltr">{money(payslip.base)}</td></tr>
        <tr><td>2</td><td>{t.bonuses}</td><td dir="ltr">+ {money(payslip.bonuses)}</td></tr>
        <tr><td>3</td><td>{t.advances}</td><td dir="ltr">− {money(payslip.advances)}</td></tr>
        <tr><td>4</td><td>{t.deductions}</td><td dir="ltr">− {money(payslip.deductions)}</td></tr>
      </tbody>
    </table>
    <div className="finance-doc-totals">
      <div><span>{t.gross}</span><strong dir="ltr">{money(payslip.base + payslip.bonuses)}</strong></div>
      <div className="grand"><span>{t.net}</span><strong dir="ltr">{money(payslip.net)}</strong></div>
    </div>
    {payslip.status === 'reversed' && payslip.reversalReason && <p className="finance-doc-warning">{t.reverseReason}: {payslip.reversalReason}</p>}
    {payslip.status === 'void' && payslip.voidReason && <p className="finance-doc-warning">{t.voidReason}: {payslip.voidReason}</p>}
    <p className="finance-doc-thanks">{t.thankYou}</p>
    <div className="finance-doc-signatures"><div>{t.signature}</div><div>{t.cashier}</div></div>
  </div>
}
