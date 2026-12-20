import type { Locale } from './i18n'
import type { DashboardRole } from './dashboardI18n'
import { groups, initialStudents, type Student } from './schoolData'
import { localized, type LocalizedText } from './financeData'

export type Channel = 'in-app' | 'sms' | 'email' | 'whatsapp'
export const CHANNELS: Channel[] = ['in-app', 'sms', 'email', 'whatsapp']

export type TemplateCategory = 'general' | 'absence' | 'overdue'

export type MessageTemplate = {
  id: string
  name: LocalizedText
  category: TemplateCategory
  body: LocalizedText
  allowed: string[]
  active: boolean
}

export type Contact = {
  studentId: string
  phone: string
  email: string
  whatsapp: string
}

export type QueueStatus = 'queued' | 'sent' | 'failed' | 'cancelled'

export type QueueItem = {
  id: string
  batchId: string
  studentId: string
  recipient: string
  channel: Channel
  body: string
  status: QueueStatus
  createdAt: string
  sentAt?: string
  errorCode?: number
  error?: string
  reserved?: boolean
}

export type InboxMessage = {
  id: string
  role: DashboardRole | 'all'
  sender: string
  subject: LocalizedText
  body: LocalizedText
  receivedAt: string
  read: boolean
  kind: 'alert' | 'announcement'
}

export type AlertKind = 'absence' | 'overdue'

export type AlertRun = {
  at: string
  matched: number
  queued: number
  skipped: number
  noContact: number
  limited: number
  status: 'ok' | 'limited'
}

export type AlertRule = {
  id: string
  kind: AlertKind
  name: LocalizedText
  enabled: boolean
  templateId: string
  channel: Channel
  lastRun?: AlertRun
}

export type MessagingBatch = {
  id: string
  subject: string
  createdAt: string
  recipientCount: number
  queued: number
  skipped: number
  limited: number
}

export type AlertTarget = { studentId: string; context: Record<string, string> }

export const PLACEHOLDER_KEYS = [
  'studentName', 'guardianName', 'group', 'schoolName', 'date', 'absenceCount', 'invoiceNumber', 'amount', 'dueDate',
] as const

export type PlaceholderKey = (typeof PLACEHOLDER_KEYS)[number]

export const PLACEHOLDER_LABELS: Record<Locale, Record<PlaceholderKey, string>> = {
  ar: {
    studentName: 'اسم التلميذ', guardianName: 'اسم الولي', group: 'القسم', schoolName: 'المؤسسة',
    date: 'التاريخ', absenceCount: 'عدد الغيابات', invoiceNumber: 'رقم الفاتورة', amount: 'المبلغ', dueDate: 'تاريخ الاستحقاق',
  },
  fr: {
    studentName: "Nom de l'élève", guardianName: 'Nom du parent', group: 'Classe', schoolName: 'Établissement',
    date: 'Date', absenceCount: 'Nombre d’absences', invoiceNumber: 'N° facture', amount: 'Montant', dueDate: 'Échéance',
  },
  en: {
    studentName: 'Student name', guardianName: 'Guardian name', group: 'Class', schoolName: 'School',
    date: 'Date', absenceCount: 'Absence count', invoiceNumber: 'Invoice number', amount: 'Amount', dueDate: 'Due date',
  },
}

export const DAILY_LIMIT = 20
export const SEED_SENT_TODAY = 12

export const initialTemplates: MessageTemplate[] = [
  {
    id: 'tmpl-general',
    name: { ar: 'إعلان عام', fr: 'Annonce générale', en: 'General announcement' },
    category: 'general',
    body: {
      ar: 'السلام عليكم {{guardianName}}، نرجو حضور اجتماع {{group}} يوم {{date}} في {{schoolName}}. شكراً لتعاونكم.',
      fr: 'Bonjour {{guardianName}}, nous vous invitons à la réunion de {{group}} le {{date}} à {{schoolName}}. Merci.',
      en: 'Hello {{guardianName}}, please attend the {{group}} meeting on {{date}} at {{schoolName}}. Thank you.',
    },
    allowed: ['guardianName', 'group', 'date', 'schoolName'],
    active: true,
  },
  {
    id: 'tmpl-absence',
    name: { ar: 'تنبيه غياب', fr: 'Alerte absence', en: 'Absence alert' },
    category: 'absence',
    body: {
      ar: 'السيد {{guardianName}}، سُجّل لطفلكم {{studentName}} في {{group}} {{absenceCount}} غياب(ات). نرجو التواصل مع القسم.',
      fr: 'Bonjour {{guardianName}}, {{studentName}} ({{group}}) a {{absenceCount}} absence(s) enregistrée(s). Merci de contacter la classe.',
      en: 'Hello {{guardianName}}, {{studentName}} in {{group}} has {{absenceCount}} absence(s) recorded. Please contact the class.',
    },
    allowed: ['guardianName', 'studentName', 'group', 'absenceCount'],
    active: true,
  },
  {
    id: 'tmpl-overdue',
    name: { ar: 'تذكير فاتورة متأخرة', fr: 'Rappel facture en retard', en: 'Overdue invoice reminder' },
    category: 'overdue',
    body: {
      ar: 'السيد {{guardianName}}، الفاتورة {{invoiceNumber}} بمبلغ {{amount}} مستحقة منذ {{dueDate}}. نرجو التسوية في أقرب وقت.',
      fr: 'Bonjour {{guardianName}}, la facture {{invoiceNumber}} d’un montant de {{amount}} est échue depuis le {{dueDate}}. Merci de régulariser.',
      en: 'Hello {{guardianName}}, invoice {{invoiceNumber}} for {{amount}} was due on {{dueDate}}. Please settle it soon.',
    },
    allowed: ['guardianName', 'invoiceNumber', 'amount', 'dueDate'],
    active: true,
  },
]

const overrides: Record<string, Partial<Omit<Contact, 'studentId'>>> = {
  '2': { email: '', whatsapp: '' },
  '7': { whatsapp: '' },
  '10': { email: '', whatsapp: '' },
  '12': { phone: '', email: '', whatsapp: '' },
  '19': { whatsapp: '' },
}

export const initialContacts: Contact[] = initialStudents.map((student) => ({
  studentId: student.id,
  phone: overrides[student.id]?.phone ?? student.phone,
  email: overrides[student.id]?.email ?? `parent.${student.id}@edusmart.dz`,
  whatsapp: overrides[student.id]?.whatsapp ?? student.phone,
}))

export const initialQueue: QueueItem[] = [
  {
    id: 'queue-seed-1', batchId: 'batch-seed-1', studentId: '1', recipient: 'عبد القادر بن علي',
    channel: 'sms', body: 'السلام عليكم، تم إرسال إعلان القسم.', status: 'sent',
    createdAt: '2026-11-30T08:00:00', sentAt: '2026-11-30T08:00:02',
  },
  {
    id: 'queue-seed-2', batchId: 'batch-seed-1', studentId: '6', recipient: 'محمد زروقي',
    channel: 'email', body: 'Bonjour, annonce de la classe.', status: 'sent',
    createdAt: '2026-11-30T08:00:00', sentAt: '2026-11-30T08:00:03',
  },
  {
    id: 'queue-seed-3', batchId: 'batch-seed-2', studentId: '22', recipient: 'عمر خلادي',
    channel: 'sms', body: 'تنبيه غياب', status: 'failed',
    createdAt: '2026-11-30T08:12:00', errorCode: 429,
    error: 'Daily limit reached: 20 messages per day. Retry tomorrow.',
  },
]

export const initialInbox: InboxMessage[] = [
  {
    id: 'inbox-1', role: 'manager', sender: 'نظام التنبيهات',
    subject: { ar: 'تقرير تنبيهات الصباح', fr: 'Rapport des alertes du matin', en: 'Morning alert report' },
    body: {
      ar: 'تم تنفيذ تنبيهات الغياب والفواتير المتأخرة. راجع قائمة المستلمين الذين لا يملكون وسيلة اتصال.',
      fr: 'Les alertes d’absence et de factures en retard ont été exécutées. Vérifiez les destinataires sans coordonnées.',
      en: 'Absence and overdue-invoice alerts ran. Review recipients who have no contact details.',
    },
    receivedAt: '2026-11-30T08:15:00', read: false, kind: 'alert',
  },
  {
    id: 'inbox-2', role: 'secretary', sender: 'الإدارة',
    subject: { ar: 'تحديث جدول الاجتماعات', fr: 'Mise à jour des réunions', en: 'Meeting schedule update' },
    body: {
      ar: 'تم تحديث موعد اجتماع أولياء القسم 4AP-A إلى يوم الخميس.',
      fr: 'La réunion des parents de 4AP-A a été déplacée au jeudi.',
      en: 'The 4AP-A parent meeting has been moved to Thursday.',
    },
    receivedAt: '2026-11-29T14:20:00', read: false, kind: 'announcement',
  },
  {
    id: 'inbox-3', role: 'accountant', sender: 'المحاسبة',
    subject: { ar: 'تذكير فواتير متأخرة', fr: 'Rappel de factures en retard', en: 'Overdue invoice reminder' },
    body: {
      ar: 'هناك فواتير متأخرة تحتاج إلى متابعة قبل نهاية الشهر.',
      fr: 'Des factures en retard nécessitent un suivi avant la fin du mois.',
      en: 'Some overdue invoices need follow-up before the end of the month.',
    },
    receivedAt: '2026-11-28T10:05:00', read: false, kind: 'alert',
  },
  {
    id: 'inbox-4', role: 'teacher', sender: 'الشؤون الأكاديمية',
    subject: { ar: 'تنبيه غيابات القسم', fr: 'Alerte absences de la classe', en: 'Class absence alert' },
    body: {
      ar: 'يرجى مراجعة سجل الحضور وإرسال التبريرات قبل نهاية الأسبوع.',
      fr: 'Veuillez vérifier les présences et envoyer les justificatifs avant la fin de la semaine.',
      en: 'Please review attendance and send justifications before the end of the week.',
    },
    receivedAt: '2026-11-27T09:40:00', read: false, kind: 'alert',
  },
]

export const initialRules: AlertRule[] = [
  {
    id: 'rule-absence', kind: 'absence',
    name: { ar: 'تذكير الغياب', fr: 'Rappel d’absence', en: 'Absence reminder' },
    enabled: true, templateId: 'tmpl-absence', channel: 'sms',
    lastRun: { at: '2026-11-30T08:15:00', matched: 3, queued: 2, skipped: 1, noContact: 1, limited: 0, status: 'ok' },
  },
  {
    id: 'rule-overdue', kind: 'overdue',
    name: { ar: 'تذكير الفاتورة المتأخرة', fr: 'Rappel facture en retard', en: 'Overdue invoice reminder' },
    enabled: true, templateId: 'tmpl-overdue', channel: 'email',
    lastRun: { at: '2026-11-29T08:05:00', matched: 4, queued: 3, skipped: 1, noContact: 1, limited: 0, status: 'ok' },
  },
]

export const initialBatches: MessagingBatch[] = [
  { id: 'batch-seed-1', subject: 'إعلان عام', createdAt: '2026-11-30T08:00:00', recipientCount: 2, queued: 2, skipped: 0, limited: 0 },
  { id: 'batch-seed-2', subject: 'تنبيه غياب', createdAt: '2026-11-30T08:12:00', recipientCount: 1, queued: 0, skipped: 0, limited: 1 },
]

export function studentLabel(student: Student | undefined, locale: Locale): string {
  if (!student) return ''
  return locale === 'ar' ? student.arabicName : student.latinName
}

export function guardianLabel(student: Student | undefined): string {
  return student?.guardian ?? ''
}

export function contactFor(studentId: string, contacts: Contact[]): Contact | undefined {
  return contacts.find((contact) => contact.studentId === studentId)
}

export function channelAddress(contact: Contact | undefined, channel: Channel): string {
  if (!contact) return ''
  if (channel === 'in-app') return contact.studentId
  if (channel === 'sms') return contact.phone
  if (channel === 'email') return contact.email
  return contact.whatsapp
}

export function availableCount(contacts: Contact[], studentIds: string[], channel: Channel): number {
  return studentIds.filter((id) => Boolean(channelAddress(contactFor(id, contacts), channel))).length
}

export function missingChannels(contact: Contact | undefined, channels: Channel[]): Channel[] {
  return channels.filter((channel) => !channelAddress(contact, channel))
}

export function placeholdersIn(text: string): string[] {
  const found = new Set<string>()
  for (const match of text.matchAll(/{{\s*([A-Za-z0-9_]+)\s*}}/g)) found.add(match[1])
  return [...found]
}

export function unknownPlaceholders(texts: string[], allowed: string[]): string[] {
  const allowedSet = new Set(allowed)
  const unknown = new Set<string>()
  for (const text of texts) {
    for (const key of placeholdersIn(text)) {
      if (!allowedSet.has(key)) unknown.add(key)
    }
  }
  return [...unknown]
}

export function personalize(text: string, context: Record<string, string>): string {
  return text.replace(/{{\s*([A-Za-z0-9_]+)\s*}}/g, (_, key: string) => context[key] || `{{${key}}}`)
}

export function templateText(template: MessageTemplate | undefined, locale: Locale): string {
  return template ? localized(template.body, locale) : ''
}

export function groupsForStudents(): string[] {
  return groups.map((group) => group.id)
}

export function todayKey(): string {
  return new Date().toISOString().slice(0, 10)
}

export function formatDateTime(value: string, locale: Locale): string {
  if (!value) return '—'
  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-DZ' : locale === 'fr' ? 'fr-DZ' : 'en-GB', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  }).format(date)
}

export function formatDay(value: string, locale: Locale): string {
  if (!value) return '—'
  const date = new Date(`${value.slice(0, 10)}T00:00:00`)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-DZ' : locale === 'fr' ? 'fr-DZ' : 'en-GB', {
    day: '2-digit', month: 'short', year: 'numeric',
  }).format(date)
}
