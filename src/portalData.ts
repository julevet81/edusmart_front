import type { Locale } from './i18n'
import type { DashboardRole } from './dashboardI18n'
import { initialStudents, type Student } from './schoolData'

export type PortalRole = 'guardian' | 'student' | 'staff' | 'unlinked'

export type PortalChildLink = {
  studentId: string
  financiallyResponsible: boolean
}

export type PortalInboxMessage = {
  id: string
  accountId: string
  sender: Record<Locale, string>
  subject: Record<Locale, string>
  body: Record<Locale, string>
  receivedAt: string
  read: boolean
}

export type PortalAccount = {
  id: string
  role: PortalRole
  name: Record<Locale, string>
  email: string
  /** For guardian: linked children. For student: own studentId. */
  children?: PortalChildLink[]
  studentId?: string
  /** Staff role for display; staff/unlinked get no-access page. */
  staffRole?: DashboardRole
}

export const portalAccounts: PortalAccount[] = [
  {
    id: 'guardian-1',
    role: 'guardian',
    name: { ar: 'عبد القادر بن علي', fr: 'Abdelkader Benali', en: 'Abdelkader Benali' },
    email: 'abdelkader.benali@edusmart.dz',
    children: [
      { studentId: '1', financiallyResponsible: true }, // Mohamed Benali 4AP-A
    ],
  },
  {
    id: 'guardian-2',
    role: 'guardian',
    name: { ar: 'سميرة بلقاسم', fr: 'Samira Belkacem', en: 'Samira Belkacem' },
    email: 'samira.belkacem@edusmart.dz',
    children: [
      { studentId: '2', financiallyResponsible: true }, // Sarah Belkacem 2AM-B
      { studentId: '14', financiallyResponsible: false }, // Nourhan Belkacem 1AS-SCI-A (not financially responsible)
    ],
  },
  {
    id: 'guardian-3',
    role: 'guardian',
    name: { ar: 'مراد بوعلام', fr: 'Mourad Boualam', en: 'Mourad Boualam' },
    email: 'mourad.boualam@edusmart.dz',
    children: [
      { studentId: '7', financiallyResponsible: true }, // Omar Boualam 4AP-A
      { studentId: '18', financiallyResponsible: true }, // Ibrahim Boualam 5AP-C
    ],
  },
  {
    id: 'student-1',
    role: 'student',
    name: { ar: 'محمد بن علي', fr: 'Mohamed Benali', en: 'Mohamed Benali' },
    email: 'mohamed.benali@edusmart.dz',
    studentId: '1',
  },
  {
    id: 'staff-1',
    role: 'staff',
    name: { ar: 'نادية مرابط', fr: 'Nadia Merabet', en: 'Nadia Merabet' },
    email: 'nadia.merabet@ibnkhaldoun.dz',
    staffRole: 'secretary',
  },
  {
    id: 'unlinked-1',
    role: 'unlinked',
    name: { ar: 'حساب غير مرتبط', fr: 'Compte non lié', en: 'Unlinked account' },
    email: 'unlinked@edusmart.dz',
  },
]

export const initialPortalInbox: PortalInboxMessage[] = [
  {
    id: 'pinbox-1',
    accountId: 'guardian-1',
    sender: { ar: 'إدارة المدرسة', fr: "Administration de l'école", en: 'School administration' },
    subject: { ar: 'اجتماع أولياء الأمور', fr: 'Réunion parents', en: 'Parent meeting' },
    body: { ar: 'ندعوكم لحضور اجتماع أولياء القسم 4AP-A يوم الخميس الساعة 16:00.', fr: 'Vous êtes invités à la réunion des parents de 4AP-A jeudi à 16h00.', en: 'You are invited to the 4AP-A parent meeting on Thursday at 16:00.' },
    receivedAt: '2026-11-28T09:00:00',
    read: false,
  },
  {
    id: 'pinbox-2',
    accountId: 'guardian-1',
    sender: { ar: 'النظام المالي', fr: 'Système financier', en: 'Finance system' },
    subject: { ar: 'تذكير بدفعة مستحقة', fr: 'Rappel de paiement', en: 'Payment reminder' },
    body: { ar: 'لديكم رصيد مستحق على فاتورة النقل. يرجى التسوية في أقرب وقت.', fr: 'Un solde est dû sur la facture de transport. Merci de régulariser.', en: 'There is an outstanding balance on the transport invoice. Please settle soon.' },
    receivedAt: '2026-11-27T14:30:00',
    read: true,
  },
  {
    id: 'pinbox-3',
    accountId: 'guardian-2',
    sender: { ar: 'الشؤون الأكاديمية', fr: 'Affaires académiques', en: 'Academic affairs' },
    subject: { ar: 'تنبيه غياب', fr: "Alerte d'absence", en: 'Absence alert' },
    body: { ar: 'تم تسجيل غياب لطالبتكم نورهان. يرجى التواصل مع الإدارة.', fr: "Une absence a été enregistrée pour Nourhan. Merci de contacter l'administration.", en: 'An absence was recorded for Nourhan. Please contact the administration.' },
    receivedAt: '2026-11-29T08:15:00',
    read: false,
  },
  {
    id: 'pinbox-4',
    accountId: 'student-1',
    sender: { ar: 'أستاذ الرياضيات', fr: 'Professeur de mathématiques', en: 'Math teacher' },
    subject: { ar: 'واجب منزلي', fr: 'Devoir maison', en: 'Homework' },
    body: { ar: 'يرجى إنجاز تمارين الصفحة 42 قبل الحصة القادمة.', fr: 'Veuillez faire les exercices de la page 42 avant le prochain cours.', en: 'Please complete the exercises on page 42 before next lesson.' },
    receivedAt: '2026-11-29T17:00:00',
    read: false,
  },
]

export function accountChildren(account: PortalAccount): PortalChildLink[] {
  if (account.role === 'guardian') return account.children ?? []
  if (account.role === 'student' && account.studentId) return [{ studentId: account.studentId, financiallyResponsible: false }]
  return []
}

export function canAccessChild(account: PortalAccount, studentId: string): PortalChildLink | null {
  const link = accountChildren(account).find((child) => child.studentId === studentId)
  return link ?? null
}

export function studentById(studentId: string): Student | undefined {
  return initialStudents.find((student) => student.id === studentId)
}

export function portalStudentName(student: Student, locale: Locale): string {
  return locale === 'ar' ? student.arabicName : student.latinName
}

export function portalInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return parts.slice(0, 2).map((p) => p[0]).join('').toUpperCase()
}
