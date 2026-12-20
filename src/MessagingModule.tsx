import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  AlertTriangle, AtSign, Bell, Check, CheckCheck, Clock3, FileText, Inbox, Mail, MessageCircle,
  MessageSquare, Plus, RefreshCw, Send, Smartphone, Users, X,
} from 'lucide-react'
import { Button, EmptyState, StatusBadge } from './components'
import { formatMoney } from './api'
import type { Locale } from './i18n'
import { messagingTranslations, type MessagingTranslation } from './messagingI18n'
import { dashboardTranslations, type DashboardRole } from './dashboardI18n'
import { groups, initialStudents, type Student } from './schoolData'
import { invoiceBalance, invoiceStatus, localized, type Invoice, type LocalizedText, type Payment } from './financeData'
import type { ScheduleStore } from './scheduleStore'
import type { MessagingStore } from './messagingStore'
import {
  availableCount,
  channelAddress,
  CHANNELS,
  contactFor,
  formatDateTime,
  formatDay,
  guardianLabel,
  missingChannels,
  personalize,
  PLACEHOLDER_KEYS,
  PLACEHOLDER_LABELS,
  studentLabel,
  templateText,
  todayKey,
  unknownPlaceholders,
  type AlertRule,
  type Channel,
  type MessageTemplate,
  type QueueItem,
  type QueueStatus,
  type TemplateCategory,
} from './messagingData'

export type MessagingTab = 'inbox' | 'templates' | 'compose' | 'queue' | 'alerts'

type TemplateForm = {
  name: LocalizedText
  category: TemplateCategory
  body: LocalizedText
  allowed: string[]
  active: boolean
}

type RuleEdit = { channel: Channel; templateId: string; body: LocalizedText; enabled: boolean }

const moneyLocale: Record<Locale, string> = { ar: 'ar-DZ', fr: 'fr-DZ', en: 'en-GB' }

function emptyTemplateForm(): TemplateForm {
  return {
    name: { ar: '', fr: '', en: '' },
    category: 'general',
    body: { ar: '', fr: '', en: '' },
    allowed: ['guardianName', 'studentName', 'group', 'date', 'schoolName'],
    active: true,
  }
}

function channelIcon(channel: Channel) {
  if (channel === 'in-app') return <MessageSquare size={14} />
  if (channel === 'sms') return <Smartphone size={14} />
  if (channel === 'email') return <Mail size={14} />
  return <MessageCircle size={14} />
}

export default function MessagingModule({ locale, role, canCompose, tab, onTabChange, store, schedule, invoices, payments }: {
  locale: Locale
  role: DashboardRole
  canCompose: boolean
  tab: MessagingTab
  onTabChange: (tab: MessagingTab) => void
  store: MessagingStore
  schedule: ScheduleStore
  invoices: Invoice[]
  payments: Payment[]
}) {
  const t: MessagingTranslation = messagingTranslations[locale]
  const [toast, setToast] = useState('')
  const [templateModal, setTemplateModal] = useState(false)
  const [templateEditId, setTemplateEditId] = useState<string | null>(null)
  const [templateForm, setTemplateForm] = useState<TemplateForm>(emptyTemplateForm)
  const [audienceMode, setAudienceMode] = useState<'group' | 'selected'>('group')
  const [groupId, setGroupId] = useState(groups[0].id)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [guardianSearch, setGuardianSearch] = useState('')
  const [channels, setChannels] = useState<Channel[]>(['in-app'])
  const [composeTemplateId, setComposeTemplateId] = useState(store.templates[0]?.id ?? '')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState(templateText(store.templates[0], locale))
  const [previewId, setPreviewId] = useState('')
  const [selectedInboxId, setSelectedInboxId] = useState<string | null>(null)
  const [ruleEdits, setRuleEdits] = useState<Record<string, RuleEdit>>({})

  const money = (value: number) => formatMoney(value, moneyLocale[locale])
  const activeStudents = useMemo(() => initialStudents.filter((student) => student.status === 'active'), [])
  const tabs: { id: MessagingTab; label: string }[] = [
    { id: 'inbox', label: t.inbox },
    ...(canCompose ? [
      { id: 'templates', label: t.templates },
      { id: 'compose', label: t.compose },
      { id: 'queue', label: t.queue },
      { id: 'alerts', label: t.alerts },
    ] as { id: MessagingTab; label: string }[] : []),
  ]

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 4200)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    if (!canCompose && tab !== 'inbox') onTabChange('inbox')
  }, [canCompose, tab, onTabChange])

  useEffect(() => {
    setBody(templateText(store.templates.find((item) => item.id === composeTemplateId), locale))
  }, [composeTemplateId, locale, store.templates])

  useEffect(() => {
    const next: Record<string, RuleEdit> = {}
    for (const rule of store.rules) {
      const template = store.templates.find((item) => item.id === rule.templateId)
      next[rule.id] = {
        channel: rule.channel, templateId: rule.templateId, enabled: rule.enabled,
        body: template ? { ...template.body } : { ar: '', fr: '', en: '' },
      }
    }
    setRuleEdits(next)
  }, [store.rules, store.templates])

  const audienceIds = useMemo(() => audienceMode === 'group'
    ? activeStudents.filter((student) => student.group === groupId).map((student) => student.id)
    : selectedIds, [audienceMode, activeStudents, groupId, selectedIds])

  const audienceStudents = useMemo(() => activeStudents.filter((student) => audienceIds.includes(student.id)), [activeStudents, audienceIds])
  const filteredStudents = useMemo(() => activeStudents.filter((student) => {
    const query = guardianSearch.trim().toLowerCase()
    if (!query) return true
    return `${student.guardian} ${student.arabicName} ${student.latinName} ${student.group}`.toLowerCase().includes(query)
  }), [activeStudents, guardianSearch])

  const absenceByStudent = useMemo(() => {
    const result = new Map<string, number>()
    for (const sheet of Object.values(schedule.sheets)) {
      for (const entry of sheet.entries) {
        if (entry.state === 'absent') result.set(entry.studentId, (result.get(entry.studentId) ?? 0) + 1)
      }
    }
    return result
  }, [schedule.sheets])

  const overdueByStudent = useMemo(() => {
    const result = new Map<string, { invoiceNumber: string; amount: string; dueDate: string }>()
    const today = todayKey()
    for (const invoice of invoices) {
      if (invoice.voided || invoice.dueAt >= today || invoiceStatus(invoice, payments) === 'paid') continue
      if (!result.has(invoice.studentId)) {
        result.set(invoice.studentId, {
          invoiceNumber: invoice.number,
          amount: money(invoiceBalance(invoice, payments)),
          dueDate: formatDay(invoice.dueAt, locale),
        })
      }
    }
    return result
  }, [invoices, payments, locale])

  function contextFor(studentId: string): Record<string, string> {
    const student = initialStudents.find((item) => item.id === studentId)
    return {
      studentName: studentLabel(student, locale),
      guardianName: guardianLabel(student),
      group: student?.group ?? '',
      schoolName: locale === 'ar' ? 'مدرسة ابن خلدون الخاصة' : locale === 'fr' ? 'École Ibn Khaldoun' : 'Ibn Khaldoun School',
      date: formatDay(todayKey(), locale),
      absenceCount: String(absenceByStudent.get(studentId) ?? 0),
      ...overdueByStudent.get(studentId),
    }
  }

  const contextByStudent = useMemo(() => Object.fromEntries(activeStudents.map((student) => [student.id, contextFor(student.id)])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeStudents, locale, absenceByStudent, overdueByStudent])

  const absenceTargets = useMemo(() => [...absenceByStudent.entries()].map(([studentId, count]) => ({
    studentId, context: { absenceCount: String(count) },
  })), [absenceByStudent])

  const overdueTargets = useMemo(() => [...overdueByStudent.entries()].map(([studentId, info]) => ({
    studentId, context: info,
  })), [overdueByStudent])

  const composeTemplate = store.templates.find((item) => item.id === composeTemplateId)
  const composeUnknown = unknownPlaceholders([body], composeTemplate?.allowed ?? [])
  const templateUnknown = unknownPlaceholders(Object.values(templateForm.body), templateForm.allowed)
  const limitedItems = store.queue.filter((item) => item.errorCode === 429)
  const hasRateLimit = limitedItems.length > 0

  const inboxMessages = store.inbox.filter((message) => message.role === role || message.role === 'all')
    .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))
  const selectedMessage = inboxMessages.find((message) => message.id === selectedInboxId) ?? inboxMessages[0]

  const previewStudent = audienceStudents.find((student) => student.id === previewId) ?? audienceStudents[0]
  const previewText = previewStudent ? personalize(body, contextFor(previewStudent.id)) : body

  function templateLabel(id: string) {
    const template = store.templates.find((item) => item.id === id)
    return template ? localized(template.name, locale) : id
  }

  function channelLabel(channel: Channel) {
    return channel === 'in-app' ? t.inApp : channel === 'sms' ? t.sms : channel === 'email' ? t.email : t.whatsapp
  }

  function queueStatusLabel(status: QueueStatus) {
    return status === 'queued' ? t.statusQueued : status === 'sent' ? t.statusSent
      : status === 'failed' ? t.statusFailed : t.statusCancelled
  }

  function queueStatusTone(status: QueueStatus): 'success' | 'warning' | 'danger' {
    return status === 'sent' ? 'success' : status === 'failed' ? 'danger' : 'warning'
  }

  function placeholderLabel(key: string) {
    const typed = key as keyof typeof PLACEHOLDER_LABELS[typeof locale]
    return PLACEHOLDER_LABELS[locale][typed] ?? key
  }

  function openTemplateModal(template?: MessageTemplate) {
    setTemplateEditId(template?.id ?? null)
    setTemplateForm(template ? {
      name: { ...template.name }, category: template.category, body: { ...template.body },
      allowed: [...template.allowed], active: template.active,
    } : emptyTemplateForm())
    setTemplateModal(true)
  }

  function submitTemplate(event: FormEvent) {
    event.preventDefault()
    if (!templateForm.name.ar.trim()) { setToast(t.nameRequired); return }
    if (!templateForm.body.ar.trim()) { setToast(t.bodyRequired); return }
    if (templateUnknown.length) return
    const input = {
      name: {
        ar: templateForm.name.ar.trim(),
        fr: templateForm.name.fr.trim() || templateForm.name.ar.trim(),
        en: templateForm.name.en.trim() || templateForm.name.ar.trim(),
      },
      category: templateForm.category,
      body: {
        ar: templateForm.body.ar.trim(),
        fr: templateForm.body.fr.trim() || templateForm.body.ar.trim(),
        en: templateForm.body.en.trim() || templateForm.body.ar.trim(),
      },
      allowed: templateForm.allowed,
      active: templateForm.active,
    }
    if (templateEditId) store.updateTemplate(templateEditId, input)
    else store.createTemplate(input)
    setTemplateModal(false)
    setToast(t.templateSaved)
  }

  function toggleStudent(id: string) {
    if (audienceMode === 'group') {
      setSelectedIds(audienceIds)
      setAudienceMode('selected')
    }
    setSelectedIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id])
  }

  function toggleChannel(channel: Channel) {
    setChannels((current) => current.includes(channel) ? current.filter((item) => item !== channel) : [...current, channel])
  }

  function submitCompose(event: FormEvent) {
    event.preventDefault()
    if (!audienceIds.length) { setToast(t.noRecipients); return }
    if (!channels.length) { setToast(t.selectChannel); return }
    if (composeUnknown.length) { setToast(t.unknownBlocked); return }
    const result = store.createBatch({
      templateId: composeTemplateId, subject: subject.trim(), audience: { mode: audienceMode, groupId, studentIds: selectedIds },
      channels, contextByStudent, locale,
    })
    const parts = [t.sentSummary.replace('{queued}', String(result.queued))]
    if (result.noContact) parts.push(t.skippedSummary.replace('{skipped}', String(result.noContact)))
    if (result.limited) parts.push(t.limitedSummary.replace('{limited}', String(result.limited)))
    setToast(parts.join(' '))
    setPreviewId(audienceStudents[0]?.id ?? '')
  }

  function submitRule(rule: AlertRule) {
    const edit = ruleEdits[rule.id]
    if (!edit) return
    const template = store.templates.find((item) => item.id === edit.templateId)
    if (!template || unknownPlaceholders(Object.values(edit.body), template.allowed).length) return
    store.updateTemplate(template.id, { ...template, body: edit.body })
    store.updateRule(rule.id, { channel: edit.channel, templateId: edit.templateId, enabled: edit.enabled })
    setToast(t.ruleSaved)
  }

  function runRule(rule: AlertRule) {
    if (!rule.enabled) { setToast(t.runBlocked); return }
    const targets = rule.kind === 'absence' ? absenceTargets : overdueTargets
    const result = store.runAlert(rule.id, rule.kind, targets, locale)
    if (result) setToast(t.runDone.replace('{queued}', String(result.queued)).replace('{skipped}', String(result.skipped)))
  }

  function runRuleAction(id: string, action: 'retry' | 'cancel') {
    const item = store.queue.find((entry) => entry.id === id)
    if (!item) return
    if (action === 'retry') {
      const result = store.retryQueue(id)
      setToast(result === 'retried' ? t.retryDone : result === 'limited' ? t.retryLimited : '')
    } else {
      store.cancelQueue(id)
      setToast(t.cancelDone)
    }
  }

  function renderInbox() {
    return <section className="academic-panel msg-inbox-panel">
      <div className="finance-panel-header">
        <div><h2>{t.inboxTitle}</h2><p>{t.inboxSubtitle}</p></div>
        <div className="msg-header-actions">
          <span className="scope-note"><Users size={14} />{t.currentRole}: {t.roles[role]}</span>
          <Button variant="secondary" icon={<CheckCheck size={15} />} onClick={() => { store.markAllInboxRead(role); setToast(t.markAllDone) }}>{t.markAllRead}</Button>
        </div>
      </div>
      <div className="msg-inbox-layout">
        <div className="msg-message-list">
          {inboxMessages.length ? inboxMessages.map((message) => {
            const unread = !message.read
            return <button key={message.id} type="button"
              className={`msg-message-item ${unread ? 'unread' : ''} ${selectedMessage?.id === message.id ? 'selected' : ''}`}
              onClick={() => { store.markInboxRead(message.id); setSelectedInboxId(message.id) }}>
              <span className="msg-message-icon">{message.kind === 'alert' ? <Bell size={15} /> : <MessageSquare size={15} />}</span>
              <span className="msg-message-copy"><strong>{localized(message.subject, locale)}</strong>
                <small>{message.sender} · {formatDateTime(message.receivedAt, locale)}</small>
                <em>{localized(message.body, locale)}</em></span>
              {unread && <i className="msg-unread-dot" />}
            </button>
          }) : <div className="finance-empty">{t.noMessages}</div>}
        </div>
        <div className="msg-message-detail">
          {selectedMessage ? <>
            <div className="msg-detail-top">
              <StatusBadge tone={selectedMessage.kind === 'alert' ? 'warning' : 'success'}>
                {selectedMessage.kind === 'alert' ? t.kindAlert : t.kindAnnouncement}
              </StatusBadge>
              <span>{selectedMessage.read ? t.read : t.unread}</span>
            </div>
            <h3>{localized(selectedMessage.subject, locale)}</h3>
            <dl className="msg-detail-meta">
              <div><dt>{t.sender}</dt><dd>{selectedMessage.sender}</dd></div>
              <div><dt>{t.received}</dt><dd>{formatDateTime(selectedMessage.receivedAt, locale)}</dd></div>
              <div><dt>{t.currentRole}</dt><dd>{selectedMessage.role === 'all' ? t.roles.all : t.roles[selectedMessage.role]}</dd></div>
            </dl>
            <p className="msg-detail-body">{localized(selectedMessage.body, locale)}</p>
            {!selectedMessage.read && <Button variant="secondary" icon={<Check size={15} />} onClick={() => store.markInboxRead(selectedMessage.id)}>{t.markRead}</Button>}
          </> : <EmptyState title={t.noMessages} description={t.selectMessage} />}
        </div>
      </div>
    </section>
  }

  function renderTemplates() {
    return <section className="academic-panel msg-panel">
      <div className="finance-panel-header">
        <div><h2>{t.templatesTitle}</h2><p>{t.templatesSubtitle}</p></div>
        <Button icon={<Plus size={15} />} onClick={() => openTemplateModal()}>{t.newTemplate}</Button>
      </div>
      <div className="academic-table-scroll">
        <table className="academic-table msg-table">
          <thead><tr><th>{t.templateName}</th><th>{t.category}</th><th>{t.allowedPlaceholders}</th><th>{t.status}</th><th>{t.actions}</th></tr></thead>
          <tbody>
            {store.templates.map((template) => <tr key={template.id}>
              <td><strong>{localized(template.name, locale)}</strong><small>{template.id}</small></td>
              <td>{template.category === 'general' ? t.categoryGeneral : template.category === 'absence' ? t.categoryAbsence : t.categoryOverdue}</td>
              <td><div className="msg-chip-row">{template.allowed.map((key) => <span key={key} className="msg-chip">{placeholderLabel(key)}</span>)}</div></td>
              <td><StatusBadge tone={template.active ? 'success' : 'warning'}>{template.active ? t.statusActive : t.statusInactive}</StatusBadge></td>
              <td><div className="finance-row-actions">
                <Button variant="secondary" icon={<FileText size={14} />} onClick={() => openTemplateModal(template)}>{t.edit}</Button>
                <Button variant="ghost" onClick={() => store.setTemplateActive(template.id, !template.active)}>{template.active ? t.deactivate : t.activate}</Button>
              </div></td>
            </tr>)}
          </tbody>
        </table>
      </div>
      <p className="finance-hint"><AlertTriangle size={14} />{t.placeholderHint}</p>
    </section>
  }

  function renderCompose() {
    const reportRows = audienceStudents.map((student) => {
      const contact = contactFor(student.id, store.contacts)
      const missing = missingChannels(contact, channels)
      return { student, contact, missing }
    })
    return <div className="msg-compose-grid">
      <section className="academic-panel msg-panel">
        <div className="finance-panel-header"><div><h2>{t.audience}</h2><p>{t.composeSubtitle}</p></div><span className="scope-note">{audienceStudents.length} {t.recipientCount}</span></div>
        <div className="msg-audience-controls">
          <label className={`msg-choice ${audienceMode === 'group' ? 'active' : ''}`}><input type="radio" checked={audienceMode === 'group'} onChange={() => setAudienceMode('group')} />{t.groupAudience}</label>
          <label className={`msg-choice ${audienceMode === 'selected' ? 'active' : ''}`}><input type="radio" checked={audienceMode === 'selected'} onChange={() => setAudienceMode('selected')} />{t.selectedAudience}</label>
          <select className="ds-input" aria-label={t.group} value={groupId} onChange={(event) => { setGroupId(event.target.value); setAudienceMode('group') }}>
            {groups.map((group) => <option key={group.id} value={group.id}>{group.id}</option>)}
          </select>
        </div>
        <div className="msg-search"><input className="ds-input" placeholder={t.guardianSearch} value={guardianSearch} onChange={(event) => setGuardianSearch(event.target.value)} /></div>
        <div className="msg-recipient-list">
          {filteredStudents.map((student) => {
            const checked = audienceIds.includes(student.id)
            return <label key={student.id} className={`msg-recipient-row ${checked ? 'checked' : ''}`}>
              <input type="checkbox" checked={checked} onChange={() => toggleStudent(student.id)} />
              <span className="msg-recipient-copy"><strong>{studentLabel(student, locale)}</strong><small>{guardianLabel(student)} · {student.group}</small></span>
              <span className="msg-contact-badges">
                {CHANNELS.filter((channel) => channelAddress(contactFor(student.id, store.contacts), channel)).map((channel) => <em key={channel} title={channelLabel(channel)}>{channelIcon(channel)}</em>)}
              </span>
            </label>
          })}
        </div>
      </section>

      <form className="academic-panel msg-panel" onSubmit={submitCompose}>
        <div className="finance-panel-header"><div><h2>{t.composeTitle}</h2><p>{t.composeHint}</p></div></div>
        <div className="msg-compose-body">
          <label className="academic-field"><span>{t.messageTemplate}</span><select className="ds-input" value={composeTemplateId} onChange={(event) => setComposeTemplateId(event.target.value)}>{store.templates.filter((item) => item.active).map((item) => <option key={item.id} value={item.id}>{localized(item.name, locale)}</option>)}</select></label>
          <label className="academic-field"><span>{t.subject}</span><input className="ds-input" value={subject} onChange={(event) => setSubject(event.target.value)} /></label>
          <div className="academic-field"><span>{t.channels}</span><div className="msg-channel-grid">
            {CHANNELS.map((channel) => {
              const count = availableCount(store.contacts, audienceIds, channel)
              return <button type="button" key={channel} className={`msg-channel ${channels.includes(channel) ? 'active' : ''}`} disabled={count === 0 && !channels.includes(channel)} onClick={() => toggleChannel(channel)}>
                {channelIcon(channel)}<strong>{channelLabel(channel)}</strong><small>{count} {t.available}</small>
              </button>
            })}
          </div></div>
          <label className="academic-field"><span>{t.messageBody}</span><textarea className="ds-input msg-textarea" rows={5} value={body} onChange={(event) => setBody(event.target.value)} /></label>
          {composeUnknown.length > 0 && <div className="finance-form-error" role="alert"><AlertTriangle size={14} /><span><b>{t.unknownTitle}:</b> {composeUnknown.map((key) => `{{${key}}}`).join(', ')}. {t.unknownHint}</span></div>}
          <div className="msg-preview">
            <div className="msg-preview-head"><strong>{t.preview}</strong>{previewStudent && <select className="ds-input" aria-label={t.previewFor} value={previewStudent.id} onChange={(event) => setPreviewId(event.target.value)}>{audienceStudents.map((student) => <option key={student.id} value={student.id}>{studentLabel(student, locale)} · {guardianLabel(student)}</option>)}</select>}</div>
            <p>{previewText}</p>
          </div>
          <div className="msg-send-row"><span className="msg-send-meta"><Clock3 size={14} />{t.dailyLimit}: {store.sentToday}/{store.dailyLimit} · {t.remaining}: {Math.max(0, store.dailyLimit - store.sentToday)}</span>
            <Button type="submit" icon={<Send size={15} />} disabled={!audienceStudents.length || !channels.length || composeUnknown.length > 0}>{t.send}</Button>
          </div>
        </div>
      </form>

      <section className="academic-panel msg-panel msg-report-panel">
        <div className="finance-panel-header"><div><h2>{t.recipientReport}</h2><p>{t.composeHint}</p></div><span className="scope-note">{audienceStudents.length} {t.recipientCount}</span></div>
        {reportRows.length ? <div className="academic-table-scroll"><table className="academic-table msg-table">
          <thead><tr><th>{t.recipient}</th><th>{t.contactChannels}</th><th>{t.missingContact}</th></tr></thead>
          <tbody>{reportRows.map(({ student, contact, missing }) => <tr key={student.id}>
            <td><strong>{guardianLabel(student)}</strong><small>{studentLabel(student, locale)} · {student.group}</small></td>
            <td><div className="msg-chip-row">{CHANNELS.filter((channel) => channelAddress(contact, channel)).map((channel) => <span key={channel} className="msg-chip">{channelLabel(channel)}</span>)}</div></td>
            <td>{missing.length ? <span className="msg-missing">{missing.map((channel) => channelLabel(channel)).join(', ')}</span> : <span className="msg-ok"><Check size={12} />{t.noMissing}</span>}</td>
          </tr>)}</tbody>
        </table></div> : <div className="finance-empty">{t.noSelected}</div>}
      </section>
    </div>
  }

  function renderQueue() {
    const counts = {
      queued: store.queue.filter((item) => item.status === 'queued').length,
      sent: store.queue.filter((item) => item.status === 'sent').length,
      failed: store.queue.filter((item) => item.status === 'failed').length,
      cancelled: store.queue.filter((item) => item.status === 'cancelled').length,
    }
    return <>
      {hasRateLimit && <div className="msg-rate-banner" role="alert"><AlertTriangle size={18} /><div><strong>{t.rateLimitTitle}</strong><p>{t.rateLimitBody.replace('{limit}', String(store.dailyLimit))}</p><small>{t.rateLimitHint}</small></div></div>}
      <section className="academic-panel msg-panel">
        <div className="finance-panel-header"><div><h2>{t.queueTitle}</h2><p>{t.queueSubtitle}</p></div><span className="scope-note">{store.queue.length} {t.queueCount}</span></div>
        <div className="finance-metrics four">
          <div><span>{t.statusQueued}</span><strong>{counts.queued}</strong></div>
          <div><span>{t.statusSent}</span><strong>{counts.sent}</strong></div>
          <div><span>{t.statusFailed}</span><strong>{counts.failed}</strong></div>
          <div><span>{t.statusCancelled}</span><strong>{counts.cancelled}</strong></div>
        </div>
        {store.queue.length ? <div className="academic-table-scroll"><table className="academic-table msg-table">
          <thead><tr><th>{t.batch}</th><th>{t.recipient}</th><th>{t.channels}</th><th>{t.status}</th><th>{t.created}</th><th>{t.actions}</th></tr></thead>
          <tbody>{store.queue.map((item: QueueItem) => <tr key={item.id} className={item.errorCode === 429 ? 'msg-rate-row' : ''}>
            <td><strong>{item.batchId.slice(0, 14)}</strong><small>{item.id.slice(0, 14)}</small></td>
            <td><strong>{item.recipient}</strong><small>{channelAddress(contactFor(item.studentId, store.contacts), item.channel)}</small></td>
            <td>{channelIcon(item.channel)} {channelLabel(item.channel)}</td>
            <td><StatusBadge tone={queueStatusTone(item.status)}>{queueStatusLabel(item.status)}</StatusBadge>{item.errorCode === 429 && <small className="msg-error-code">{t.errorCode} {item.errorCode}</small>}</td>
            <td>{formatDateTime(item.createdAt, locale)}{item.error && <small className="msg-error-code">{item.error}</small>}</td>
            <td><div className="finance-row-actions">
              {(item.status === 'failed' || item.status === 'cancelled') && <Button variant="secondary" icon={<RefreshCw size={14} />} onClick={() => runRuleAction(item.id, 'retry')}>{t.retry}</Button>}
              {(item.status === 'queued' || item.status === 'failed') && <Button variant="ghost" icon={<X size={14} />} onClick={() => runRuleAction(item.id, 'cancel')}>{t.cancel}</Button>}
            </div></td>
          </tr>)}</tbody>
        </table></div> : <div className="finance-empty">{t.noQueue}</div>}
      </section>
    </>
  }

  function renderAlerts() {
    return <>
      <section className="academic-panel msg-panel">
        <div className="finance-panel-header"><div><h2>{t.alertsTitle}</h2><p>{t.alertsSubtitle}</p></div>
          <Button variant="secondary" icon={<RefreshCw size={15} />} onClick={() => {
            let queued = 0
            let skipped = 0
            for (const rule of store.rules) {
              if (!rule.enabled) continue
              const result = store.runAlert(rule.id, rule.kind, rule.kind === 'absence' ? absenceTargets : overdueTargets, locale)
              if (result) { queued += result.queued; skipped += result.skipped }
            }
            setToast(t.runDone.replace('{queued}', String(queued)).replace('{skipped}', String(skipped)))
          }}>{t.runAll}</Button>
        </div>
        <div className="msg-alert-grid">
          {store.rules.map((rule) => {
            const edit = ruleEdits[rule.id]
            if (!edit) return null
            const template = store.templates.find((item) => item.id === edit.templateId)
            const unknown = unknownPlaceholders(Object.values(edit.body), template?.allowed ?? [])
            const targets = rule.kind === 'absence' ? absenceTargets.length : overdueTargets.length
            return <article key={rule.id} className={`msg-alert-card ${rule.enabled ? '' : 'disabled'}`}>
              <header>
                <div><span className="msg-alert-icon">{rule.kind === 'absence' ? <Users size={17} /> : <AtSign size={17} />}</span>
                  <div><h3>{localized(rule.name, locale)}</h3><p>{t.candidates}: {targets} {rule.kind === 'absence' ? t.absenceCandidates : t.overdueCandidates}</p></div></div>
                <StatusBadge tone={rule.enabled ? 'success' : 'warning'}>{rule.enabled ? t.enabled : t.disabled}</StatusBadge>
              </header>
              <div className="msg-alert-body">
                <label className="msg-switch"><input type="checkbox" checked={edit.enabled} onChange={(event) => {
                  const enabled = event.target.checked
                  setRuleEdits((current) => ({ ...current, [rule.id]: { ...edit, enabled } }))
                  store.updateRule(rule.id, { enabled })
                }} /><span>{edit.enabled ? t.enabled : t.disabled}</span></label>
                <div className="msg-alert-fields">
                  <label className="academic-field"><span>{t.ruleChannel}</span><select className="ds-input" value={edit.channel} onChange={(event) => setRuleEdits((current) => ({ ...current, [rule.id]: { ...edit, channel: event.target.value as Channel } }))}>{CHANNELS.map((channel) => <option key={channel} value={channel}>{channelLabel(channel)}</option>)}</select></label>
                  <label className="academic-field"><span>{t.ruleTemplate}</span><select className="ds-input" value={edit.templateId} onChange={(event) => {
                    const templateId = event.target.value
                    const nextTemplate = store.templates.find((item) => item.id === templateId)
                    setRuleEdits((current) => ({ ...current, [rule.id]: { ...edit, templateId, body: nextTemplate ? { ...nextTemplate.body } : edit.body } }))
                  }}>{store.templates.map((item) => <option key={item.id} value={item.id}>{localized(item.name, locale)}</option>)}</select></label>
                </div>
                <label className="academic-field"><span>{t.editTemplateForRule}</span><textarea className="ds-input msg-textarea" rows={4} value={edit.body[locale]} onChange={(event) => setRuleEdits((current) => ({ ...current, [rule.id]: { ...edit, body: { ...edit.body, [locale]: event.target.value } } }))} /></label>
                <div className="msg-chip-row">{(template?.allowed ?? []).map((key) => <button type="button" key={key} className="msg-chip" onClick={() => setRuleEdits((current) => ({ ...current, [rule.id]: { ...edit, body: { ...edit.body, [locale]: `${edit.body[locale]} {{${key}}}` } } }))}>{placeholderLabel(key)}</button>)}</div>
                {unknown.length > 0 && <div className="finance-form-error" role="alert"><AlertTriangle size={14} /><span><b>{t.unknownTitle}:</b> {unknown.map((key) => `{{${key}}}`).join(', ')}</span></div>}
                <p className="msg-alert-hint">{t.ruleHint}</p>
                {rule.lastRun && <div className="msg-run-result">
                  <div className="msg-run-head"><strong>{t.lastRun}</strong><StatusBadge tone={rule.lastRun.status === 'limited' ? 'danger' : 'success'}>{rule.lastRun.status === 'limited' ? t.statusLimited : t.statusOk}</StatusBadge></div>
                  <span>{formatDateTime(rule.lastRun.at, locale)}</span>
                  <div className="msg-run-metrics">
                    <div><span>{t.matched}</span><strong>{rule.lastRun.matched}</strong></div>
                    <div><span>{t.queued}</span><strong>{rule.lastRun.queued}</strong></div>
                    <div><span>{t.skipped}</span><strong>{rule.lastRun.skipped}</strong></div>
                    <div><span>{t.noContact}</span><strong>{rule.lastRun.noContact}</strong></div>
                    <div><span>{t.limited}</span><strong>{rule.lastRun.limited}</strong></div>
                  </div>
                </div>}
                {!rule.lastRun && <p className="finance-empty">{t.neverRun}</p>}
              </div>
              <footer>
                <Button variant="secondary" icon={<Check size={14} />} disabled={unknown.length > 0} onClick={() => submitRule(rule)}>{t.saveRule}</Button>
                <Button icon={<RefreshCw size={14} />} onClick={() => runRule(rule)}>{t.runNow}</Button>
              </footer>
            </article>
          })}
        </div>
      </section>
    </>
  }

  return <div className="finance-page messaging-page">
    <section className="academic-heading finance-heading">
      <div><span className="page-kicker">{dashboardTranslations[locale].messaging}</span><h1>{t.title}</h1><p>{t.subtitle}</p></div>
      <span className="scope-note"><Clock3 size={14} />{t.remaining}: {Math.max(0, store.dailyLimit - store.sentToday)} / {store.dailyLimit}</span>
    </section>

    {toast && <div className="academic-toast finance-toast" role="status"><span>{toast}</span><button onClick={() => setToast('')} aria-label={t.close}><X size={15} /></button></div>}

    <nav className="academic-tabs finance-tabs" aria-label={t.title}>
      {tabs.map((item) => <button key={item.id} className={tab === item.id ? 'active' : ''} onClick={() => onTabChange(item.id)}>{item.label}</button>)}
    </nav>

    <div className="exam-stack finance-stack">
      {tab === 'inbox' && renderInbox()}
      {canCompose && tab === 'templates' && renderTemplates()}
      {canCompose && tab === 'compose' && renderCompose()}
      {canCompose && tab === 'queue' && renderQueue()}
      {canCompose && tab === 'alerts' && renderAlerts()}
    </div>

    {templateModal && <div className="academic-modal-backdrop">
      <form className="academic-modal msg-template-modal" onSubmit={submitTemplate}>
        <header><h2>{templateEditId ? t.editTemplate : t.newTemplate}</h2><button type="button" onClick={() => setTemplateModal(false)} aria-label={t.close}><X size={17} /></button></header>
        <div className="finance-modal-body">
          <div className="form-grid three">
            <label className="academic-field"><span>{t.templateName} (AR)</span><input className="ds-input" value={templateForm.name.ar} onChange={(event) => setTemplateForm({ ...templateForm, name: { ...templateForm.name, ar: event.target.value } })} /></label>
            <label className="academic-field"><span>{t.templateName} (FR)</span><input className="ds-input" value={templateForm.name.fr} onChange={(event) => setTemplateForm({ ...templateForm, name: { ...templateForm.name, fr: event.target.value } })} /></label>
            <label className="academic-field"><span>{t.templateName} (EN)</span><input className="ds-input" value={templateForm.name.en} onChange={(event) => setTemplateForm({ ...templateForm, name: { ...templateForm.name, en: event.target.value } })} /></label>
          </div>
          <div className="form-grid three">
            <label className="academic-field"><span>{t.category}</span><select className="ds-input" value={templateForm.category} onChange={(event) => setTemplateForm({ ...templateForm, category: event.target.value as TemplateCategory })}><option value="general">{t.categoryGeneral}</option><option value="absence">{t.categoryAbsence}</option><option value="overdue">{t.categoryOverdue}</option></select></label>
            <label className="msg-switch"><input type="checkbox" checked={templateForm.active} onChange={(event) => setTemplateForm({ ...templateForm, active: event.target.checked })} /><span>{templateForm.active ? t.statusActive : t.statusInactive}</span></label>
          </div>
          <div className="academic-field"><span>{t.allowedPlaceholders}</span><div className="msg-placeholder-picker">
            {PLACEHOLDER_KEYS.map((key) => <label key={key} className="msg-chip checkable"><input type="checkbox" checked={templateForm.allowed.includes(key)} onChange={(event) => setTemplateForm({
              ...templateForm,
              allowed: event.target.checked ? [...templateForm.allowed, key] : templateForm.allowed.filter((item) => item !== key),
            })} />{placeholderLabel(key)}</label>)}
          </div></div>
          <div className="form-grid three">
            <label className="academic-field"><span>{t.bodyAr}</span><textarea className="ds-input msg-textarea" rows={5} value={templateForm.body.ar} onChange={(event) => setTemplateForm({ ...templateForm, body: { ...templateForm.body, ar: event.target.value } })} /></label>
            <label className="academic-field"><span>{t.bodyFr}</span><textarea className="ds-input msg-textarea" rows={5} value={templateForm.body.fr} onChange={(event) => setTemplateForm({ ...templateForm, body: { ...templateForm.body, fr: event.target.value } })} /></label>
            <label className="academic-field"><span>{t.bodyEn}</span><textarea className="ds-input msg-textarea" rows={5} value={templateForm.body.en} onChange={(event) => setTemplateForm({ ...templateForm, body: { ...templateForm.body, en: event.target.value } })} /></label>
          </div>
          {templateUnknown.length > 0 && <div className="finance-form-error" role="alert"><AlertTriangle size={14} /><span><b>{t.unknownTitle}:</b> {templateUnknown.map((key) => `{{${key}}}`).join(', ')}. {t.unknownHint}</span></div>}
          <p className="modal-hint">{t.placeholderHint}</p>
        </div>
        <footer><Button variant="secondary" onClick={() => setTemplateModal(false)}>{t.cancel}</Button><Button type="submit" disabled={templateUnknown.length > 0}>{t.saveTemplate}</Button></footer>
      </form>
    </div>}
  </div>
}
