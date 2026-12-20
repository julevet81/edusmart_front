import type { Locale } from './i18n'

export type StudentStatus = 'active' | 'pending' | 'closed'

export type Student = {
  id: string
  registration: string
  arabicName: string
  latinName: string
  group: string
  level: string
  guardian: string
  status: StudentStatus
  gender: 'male' | 'female'
  birthDate: string
  wilaya: string
  phone: string
}

export const initialStudents: Student[] = [
  { id: '1', registration: 'ELV-2024-0128', arabicName: 'محمد بن علي', latinName: 'Mohamed Benali', group: '4AP-A', level: '4AP', guardian: 'عبد القادر بن علي', status: 'active', gender: 'male', birthDate: '2015-03-12', wilaya: 'Alger', phone: '0550123456' },
  { id: '2', registration: 'ELV-2024-0129', arabicName: 'سارة بلقاسم', latinName: 'Sarah Belkacem', group: '2AM-B', level: '2AM', guardian: 'سميرة بلقاسم', status: 'active', gender: 'female', birthDate: '2012-09-24', wilaya: 'Blida', phone: '0661234567' },
  { id: '3', registration: 'ELV-2024-0130', arabicName: 'أنيس بوزيد', latinName: 'Anis Bouzid', group: '1AS-SCI-A', level: '1AS', guardian: 'كمال بوزيد', status: 'pending', gender: 'male', birthDate: '2009-07-06', wilaya: 'Boumerdès', phone: '0772345678' },
  { id: '4', registration: 'ELV-2024-0131', arabicName: 'لينا مرابط', latinName: 'Lina Merabet', group: '5AP-C', level: '5AP', guardian: 'نادية مرابط', status: 'active', gender: 'female', birthDate: '2014-11-18', wilaya: 'Alger', phone: '0559876543' },
  { id: '5', registration: 'ELV-2024-0132', arabicName: 'يوسف قاسمي', latinName: 'Youcef Gacemi', group: '3AS-SCI-A', level: '3AS', guardian: 'رضا قاسمي', status: 'closed', gender: 'male', birthDate: '2007-01-29', wilaya: 'Tipaza', phone: '0673456789' },
  { id: '6', registration: 'ELV-2024-0133', arabicName: 'فاطمة زروقي', latinName: 'Fatima Zerrouki', group: '4AP-A', level: '4AP', guardian: 'محمد زروقي', status: 'active', gender: 'female', birthDate: '2015-06-02', wilaya: 'Alger', phone: '0550112233' },
  { id: '7', registration: 'ELV-2024-0134', arabicName: 'عمر بوعلام', latinName: 'Omar Boualam', group: '4AP-A', level: '4AP', guardian: 'مراد بوعلام', status: 'active', gender: 'male', birthDate: '2015-01-19', wilaya: 'Alger', phone: '0660223344' },
  { id: '8', registration: 'ELV-2024-0135', arabicName: 'جنى حلوي', latinName: 'Jenna Halloui', group: '4AP-A', level: '4AP', guardian: 'سليم حلوي', status: 'active', gender: 'female', birthDate: '2015-08-27', wilaya: 'Blida', phone: '0770334455' },
  { id: '9', registration: 'ELV-2024-0136', arabicName: 'آدم شريفي', latinName: 'Adam Cherifi', group: '4AP-A', level: '4AP', guardian: 'نبيلة شريفي', status: 'active', gender: 'male', birthDate: '2015-04-14', wilaya: 'Alger', phone: '0550445566' },
  { id: '10', registration: 'ELV-2024-0137', arabicName: 'ياسين مرابط', latinName: 'Yassine Merabet', group: '2AM-B', level: '2AM', guardian: 'لينا مرابط', status: 'active', gender: 'male', birthDate: '2012-02-11', wilaya: 'Alger', phone: '0660556677' },
  { id: '11', registration: 'ELV-2024-0138', arabicName: 'هالة قاسمي', latinName: 'Hala Gacemi', group: '2AM-B', level: '2AM', guardian: 'يوسف قاسمي', status: 'active', gender: 'female', birthDate: '2012-12-05', wilaya: 'Tipaza', phone: '0770667788' },
  { id: '12', registration: 'ELV-2024-0139', arabicName: 'ريم بوزيد', latinName: 'Rim Bouzid', group: '2AM-B', level: '2AM', guardian: 'كمال بوزيد', status: 'active', gender: 'female', birthDate: '2013-03-30', wilaya: 'Blida', phone: '0550778899' },
  { id: '13', registration: 'ELV-2024-0140', arabicName: 'سيف الدين طاهر', latinName: 'Seif Taher', group: '2AM-B', level: '2AM', guardian: 'عبد الله طاهر', status: 'active', gender: 'male', birthDate: '2012-07-21', wilaya: 'Alger', phone: '0660889900' },
  { id: '14', registration: 'ELV-2024-0141', arabicName: 'نورهان بلقاسم', latinName: 'Nourhan Belkacem', group: '1AS-SCI-A', level: '1AS', guardian: 'سميرة بلقاسم', status: 'active', gender: 'female', birthDate: '2009-11-09', wilaya: 'Alger', phone: '0770990011' },
  { id: '15', registration: 'ELV-2024-0142', arabicName: 'بلال حمدي', latinName: 'Bilal Hamdi', group: '1AS-SCI-A', level: '1AS', guardian: 'خديجة حمدي', status: 'active', gender: 'male', birthDate: '2009-05-16', wilaya: 'Boumerdès', phone: '0550011122' },
  { id: '16', registration: 'ELV-2024-0143', arabicName: 'مريم سالمي', latinName: 'Mariam Salmi', group: '1AS-SCI-A', level: '1AS', guardian: 'سالم سالمي', status: 'active', gender: 'female', birthDate: '2010-01-08', wilaya: 'Alger', phone: '0660122334' },
  { id: '17', registration: 'ELV-2024-0144', arabicName: 'طارق عيسى', latinName: 'Tarek Issa', group: '1AS-SCI-A', level: '1AS', guardian: 'جمال عيسى', status: 'active', gender: 'male', birthDate: '2009-09-13', wilaya: 'Tipaza', phone: '0770233445' },
  { id: '18', registration: 'ELV-2024-0145', arabicName: 'إبراهيم بوعلام', latinName: 'Ibrahim Boualam', group: '5AP-C', level: '5AP', guardian: 'مراد بوعلام', status: 'active', gender: 'male', birthDate: '2014-02-25', wilaya: 'Alger', phone: '0550344556' },
  { id: '19', registration: 'ELV-2024-0146', arabicName: 'شهد قاسمي', latinName: 'Chahd Gacemi', group: '5AP-C', level: '5AP', guardian: 'يوسف قاسمي', status: 'active', gender: 'female', birthDate: '2014-10-03', wilaya: 'Blida', phone: '0660455667' },
  { id: '20', registration: 'ELV-2024-0147', arabicName: 'لوئي زرقين', latinName: 'Louai Zerguine', group: '5AP-C', level: '5AP', guardian: 'كريم زرقين', status: 'active', gender: 'male', birthDate: '2014-07-17', wilaya: 'Alger', phone: '0770566778' },
  { id: '21', registration: 'ELV-2024-0148', arabicName: 'أنس ميهوب', latinName: 'Anes Mehoub', group: '5AP-C', level: '5AP', guardian: 'فاطمة ميهوب', status: 'active', gender: 'male', birthDate: '2015-01-29', wilaya: 'Boumerdès', phone: '0550677889' },
  { id: '22', registration: 'ELV-2024-0149', arabicName: 'سارة خلادي', latinName: 'Sara Kheladi', group: '3AS-SCI-A', level: '3AS', guardian: 'عمر خلادي', status: 'active', gender: 'female', birthDate: '2008-04-22', wilaya: 'Alger', phone: '0660788990' },
  { id: '23', registration: 'ELV-2024-0150', arabicName: 'عبد الرحمن دحمان', latinName: 'Abderrahmane Dahmani', group: '3AS-SCI-A', level: '3AS', guardian: 'محمد دحمان', status: 'active', gender: 'male', birthDate: '2008-08-11', wilaya: 'Blida', phone: '0770899001' },
  { id: '24', registration: 'ELV-2024-0151', arabicName: 'جوليا كريم', latinName: 'Julia Karim', group: '3AS-SCI-A', level: '3AS', guardian: 'ليلى كريم', status: 'active', gender: 'female', birthDate: '2008-12-28', wilaya: 'Alger', phone: '0550900112' },
  { id: '25', registration: 'ELV-2024-0152', arabicName: 'مهدي رحماني', latinName: 'Mehdi Rahmani', group: '3AS-SCI-A', level: '3AS', guardian: 'سعيد رحماني', status: 'active', gender: 'male', birthDate: '2008-06-07', wilaya: 'Tipaza', phone: '0660011223' },
]

export type Group = { id: string; level: string; capacity: number }
export const groups: Group[] = [
  { id: '4AP-A', level: '4AP', capacity: 30 },
  { id: '2AM-B', level: '2AM', capacity: 30 },
  { id: '1AS-SCI-A', level: '1AS', capacity: 28 },
  { id: '5AP-C', level: '5AP', capacity: 30 },
  { id: '3AS-SCI-A', level: '3AS', capacity: 30 },
]

export type Teacher = { id: string; arabicName: string; latinName: string; initials: string; subjectIds: string[] }
export const teachers: Teacher[] = [
  { id: 't1', arabicName: 'نادية سلطاني', latinName: 'Nadia Soltani', initials: 'نس', subjectIds: ['math', 'physics'] },
  { id: 't2', arabicName: 'مراد بوعلام', latinName: 'Mourad Boualam', initials: 'مب', subjectIds: ['arabic'] },
  { id: 't3', arabicName: 'خديجة حمدي', latinName: 'Khadidja Hamdi', initials: 'خح', subjectIds: ['science'] },
  { id: 't4', arabicName: 'سميرة لعروسي', latinName: 'Samira Laroussi', initials: 'سل', subjectIds: ['french'] },
]

/** The signed-in teacher used when the dashboard role is "teacher". */
export const DEMO_TEACHER_ID = 't1'

export type Room = { id: string; type: 'standard' | 'laboratory' | 'computer'; capacity: number }
export const rooms: Room[] = [
  { id: 'A-12', type: 'standard', capacity: 30 },
  { id: 'B-04', type: 'standard', capacity: 30 },
  { id: 'C-08', type: 'standard', capacity: 28 },
  { id: 'LAB-02', type: 'laboratory', capacity: 24 },
  { id: 'INFO-01', type: 'computer', capacity: 20 },
]

export type Subject = { id: string; labels: Record<Locale, string> }
export const subjects: Subject[] = [
  { id: 'math', labels: { ar: 'رياضيات', fr: 'Mathématiques', en: 'Mathematics' } },
  { id: 'arabic', labels: { ar: 'اللغة العربية', fr: 'Langue arabe', en: 'Arabic' } },
  { id: 'french', labels: { ar: 'اللغة الفرنسية', fr: 'Français', en: 'French' } },
  { id: 'science', labels: { ar: 'العلوم الطبيعية', fr: 'Sciences naturelles', en: 'Natural sciences' } },
  { id: 'physics', labels: { ar: 'الفيزياء', fr: 'Physique', en: 'Physics' } },
]

export function subjectName(id: string, locale: Locale): string {
  return subjects.find((subject) => subject.id === id)?.labels[locale] ?? id
}

export function teacherName(id: string, locale: Locale): string {
  const teacher = teachers.find((item) => item.id === id)
  return teacher ? (locale === 'ar' ? teacher.arabicName : teacher.latinName) : id
}

export function teacherInitials(id: string): string {
  return teachers.find((item) => item.id === id)?.initials ?? '?'
}
