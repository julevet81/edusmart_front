import { useState } from 'react'
import type { Locale } from './i18n'
import type { DashboardRole } from './dashboardI18n'
import { initialStudents } from './schoolData'
import { localized, type LocalizedText } from './financeData'
import {
  channelAddress,
  contactFor,
  DAILY_LIMIT,
  guardianLabel,
  initialBatches,
  initialContacts,
  initialInbox,
  initialQueue,
  initialRules,
  initialTemplates,
  personalize,
  SEED_SENT_TODAY,
  studentLabel,
  type AlertKind,
  type AlertRule,
  type AlertRun,
  type AlertTarget,
  type Channel,
  type Contact,
  type InboxMessage,
  type MessageTemplate,
  type MessagingBatch,
  type QueueItem,
} from './messagingData'

export type TemplateInput = Omit<MessageTemplate, 'id'>
export type RulePatch = Partial<Pick<AlertRule, 'enabled' | 'templateId' | 'channel'>>

export type BatchInput = {
  templateId: string
  subject: string
  audience: { mode: 'group' | 'selected'; groupId: string; studentIds: string[] }
  channels: Channel[]
  contextByStudent: Record<string, Record<string, string>>
  locale: Locale
}

export type BatchResult = {
  batchId: string
  total: number
  queued: number
  noContact: number
  limited: number
}

function newId(prefix: string) {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return `${prefix}-${crypto.randomUUID()}`
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

function nowIso() {
  return new Date().toISOString()
}

export function useMessagingStore() {
  const [templates, setTemplates] = useState<MessageTemplate[]>(initialTemplates)
  const [contacts] = useState<Contact[]>(initialContacts)
  const [queue, setQueue] = useState<QueueItem[]>(initialQueue)
  const [inbox, setInbox] = useState<InboxMessage[]>(initialInbox)
  const [rules, setRules] = useState<AlertRule[]>(initialRules)
  const [batches, setBatches] = useState<MessagingBatch[]>(initialBatches)
  const [sentToday, setSentToday] = useState(SEED_SENT_TODAY)

  function scheduleSent(ids: string[]) {
    for (const id of ids) {
      window.setTimeout(() => {
        setQueue((current) => current.map((item) => item.id === id && item.status === 'queued'
          ? { ...item, status: 'sent', sentAt: nowIso() }
          : item))
      }, 700)
    }
  }

  function createTemplate(input: TemplateInput): MessageTemplate {
    const template: MessageTemplate = { ...input, id: newId('tmpl') }
    setTemplates((current) => [...current, template])
    return template
  }

  function updateTemplate(id: string, input: TemplateInput): boolean {
    const exists = templates.some((template) => template.id === id)
    if (!exists) return false
    setTemplates((current) => current.map((template) => template.id === id ? { ...input, id } : template))
    return true
  }

  function setTemplateActive(id: string, active: boolean) {
    setTemplates((current) => current.map((template) => template.id === id ? { ...template, active } : template))
  }

  function updateRule(id: string, patch: RulePatch) {
    setRules((current) => current.map((rule) => rule.id === id ? { ...rule, ...patch } : rule))
  }

  function createBatch(input: BatchInput): BatchResult {
    const template = templates.find((item) => item.id === input.templateId)
    const body = template ? localized(template.body, input.locale) : ''
    const studentIds = input.audience.mode === 'group'
      ? initialStudents.filter((student) => student.status === 'active' && student.group === input.audience.groupId).map((student) => student.id)
      : input.audience.studentIds
    const recipients = initialStudents.filter((student) => student.status === 'active' && studentIds.includes(student.id))
    const batchId = newId('batch')
    const createdAt = nowIso()
    const items: QueueItem[] = []
    let reserved = 0
    let noContact = 0
    let limited = 0

    for (const student of recipients) {
      const context = {
        schoolName: 'Ibn Khaldoun School',
        date: createdAt.slice(0, 10),
        studentName: studentLabel(student, input.locale),
        guardianName: guardianLabel(student),
        group: student.group,
        ...input.contextByStudent[student.id],
      }
      for (const channel of input.channels) {
        const contact = contactFor(student.id, contacts)
        const address = channelAddress(contact, channel)
        if (!address) { noContact += 1; continue }
        if (sentToday + reserved >= DAILY_LIMIT) {
          limited += 1
          items.push({
            id: newId('queue'), batchId, studentId: student.id, recipient: guardianLabel(student), channel,
            body: personalize(body, context), status: 'failed', createdAt, errorCode: 429,
            error: `Daily limit reached: ${DAILY_LIMIT} messages per day. Retry tomorrow.`,
          })
          continue
        }
        reserved += 1
        items.push({
          id: newId('queue'), batchId, studentId: student.id, recipient: guardianLabel(student), channel,
          body: personalize(body, context), status: 'queued', createdAt, reserved: true,
        })
      }
    }

    if (items.length) setQueue((current) => [...items, ...current])
    if (reserved) {
      setSentToday((current) => current + reserved)
      scheduleSent(items.filter((item) => item.status === 'queued').map((item) => item.id))
    }
    setBatches((current) => [{
      id: batchId, subject: input.subject || template?.name[input.locale] || '', createdAt,
      recipientCount: recipients.length, queued: reserved, skipped: noContact + limited, limited,
    }, ...current])

    return { batchId, total: recipients.length * input.channels.length, queued: reserved, noContact, limited }
  }

  function retryQueue(id: string): 'retried' | 'limited' | 'missing' {
    const item = queue.find((entry) => entry.id === id)
    if (!item || !['failed', 'cancelled'].includes(item.status)) return 'missing'
    if (sentToday >= DAILY_LIMIT) {
      setQueue((current) => current.map((entry) => entry.id === id ? {
        ...entry, status: 'failed', errorCode: 429,
        error: `Daily limit reached: ${DAILY_LIMIT} messages per day. Retry tomorrow.`,
      } : entry))
      return 'limited'
    }
    setQueue((current) => current.map((entry) => entry.id === id ? {
      ...entry, status: 'queued', errorCode: undefined, error: undefined, reserved: true, createdAt: nowIso(),
    } : entry))
    setSentToday((current) => current + 1)
    scheduleSent([id])
    return 'retried'
  }

  function cancelQueue(id: string) {
    const item = queue.find((entry) => entry.id === id)
    if (!item || !['queued', 'failed'].includes(item.status)) return
    setQueue((current) => current.map((entry) => entry.id === id ? { ...entry, status: 'cancelled' } : entry))
    if (item.status === 'queued' && item.reserved) setSentToday((current) => Math.max(0, current - 1))
  }

  function markInboxRead(id: string) {
    setInbox((current) => current.map((message) => message.id === id ? { ...message, read: true } : message))
  }

  function markAllInboxRead(role: DashboardRole) {
    setInbox((current) => current.map((message) => message.role === role || message.role === 'all'
      ? { ...message, read: true }
      : message))
  }

  function runAlert(ruleId: string, kind: AlertKind, targets: AlertTarget[], locale: Locale): AlertRun | null {
    const rule = rules.find((item) => item.id === ruleId)
    if (!rule || !rule.enabled) return null
    const template = templates.find((item) => item.id === rule.templateId)
    const body = template ? localized(template.body, locale) : ''
    const createdAt = nowIso()
    const items: QueueItem[] = []
    let reserved = 0
    let noContact = 0
    let limited = 0

    for (const target of targets) {
      const contact = contactFor(target.studentId, contacts)
      const address = channelAddress(contact, rule.channel)
      const student = initialStudents.find((item) => item.id === target.studentId)
      const context = {
        schoolName: 'Ibn Khaldoun School',
        date: createdAt.slice(0, 10),
        studentName: studentLabel(student, locale),
        guardianName: guardianLabel(student),
        group: student?.group ?? '',
        ...target.context,
      }
      if (!address) { noContact += 1; continue }
      if (sentToday + reserved >= DAILY_LIMIT) {
        limited += 1
        items.push({
          id: newId('queue'), batchId: `alert-${rule.id}`, studentId: target.studentId,
          recipient: guardianLabel(student), channel: rule.channel, body: personalize(body, context),
          status: 'failed', createdAt, errorCode: 429,
          error: `Daily limit reached: ${DAILY_LIMIT} messages per day. Retry tomorrow.`,
        })
        continue
      }
      reserved += 1
      items.push({
        id: newId('queue'), batchId: `alert-${rule.id}`, studentId: target.studentId,
        recipient: guardianLabel(student), channel: rule.channel, body: personalize(body, context),
        status: 'queued', createdAt, reserved: true,
      })
    }

    const run: AlertRun = {
      at: createdAt, matched: targets.length, queued: reserved, skipped: noContact + limited,
      noContact, limited, status: limited ? 'limited' : 'ok',
    }
    setRules((current) => current.map((item) => item.id === ruleId ? { ...item, lastRun: run } : item))
    if (items.length) setQueue((current) => [...items, ...current])
    if (reserved) {
      setSentToday((current) => current + reserved)
      scheduleSent(items.filter((item) => item.status === 'queued').map((item) => item.id))
    }
    const summary = { ar: `${kind === 'absence' ? 'غياب' : 'فاتورة متأخرة'}: ${run.queued} أُرسلت، ${run.skipped} تخطيت`, fr: `${kind === 'absence' ? 'Absence' : 'Facture'}: ${run.queued} envoyée(s), ${run.skipped} ignorée(s)`, en: `${kind === 'absence' ? 'Absence' : 'Overdue invoice'}: ${run.queued} queued, ${run.skipped} skipped` }
    const subject: LocalizedText = { ar: 'نتيجة تشغيل التنبيه', fr: 'Résultat de l’alerte', en: 'Alert run result' }
    const bodyText: LocalizedText = { ar: summary.ar, fr: summary.fr, en: summary.en }
    setInbox((current) => [{
      id: newId('inbox'), role: 'all', sender: 'Alert engine', subject, body: bodyText,
      receivedAt: createdAt, read: false, kind: 'alert',
    }, ...current])

    return run
  }

  return {
    templates, contacts, queue, inbox, rules, batches, sentToday, dailyLimit: DAILY_LIMIT,
    createTemplate, updateTemplate, setTemplateActive,
    updateRule, createBatch, retryQueue, cancelQueue,
    markInboxRead, markAllInboxRead, runAlert,
  }
}

export type MessagingStore = ReturnType<typeof useMessagingStore>
