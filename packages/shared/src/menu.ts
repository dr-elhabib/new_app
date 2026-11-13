import { SchoolType, UserRole } from './domain/enums';

export interface MenuItem {
  key: string;
  labelAr: string;
  href: string;
  /** False until the module ships; the item then links to the "قريبًا" page. */
  available: boolean;
}

type Entry = [key: string, labelAr: string];

const HOME: Entry = ['home', 'الرئيسية'];

const ADVISER_MENUS: Record<SchoolType, Entry[]> = {
  [SchoolType.PRIMARY]: [
    HOME,
    ['students', 'التلاميذ'],
    ['term-analysis', 'تحليل النتائج'],
    ['guidance-pathway', 'مسار المتابعة'],
    ['documents', 'الوثائق'],
    ['help', 'المساعدة'],
  ],
  [SchoolType.MIDDLE]: [
    HOME,
    ['students', 'التلاميذ'],
    ['program', 'البرنامج'],
    ['interviews', 'المقابلات'],
    ['catalogue', 'دليل التشخيص'],
    ['journal', 'سجل النشاطات'],
    ['orientation', 'مركز التوجيه'],
    ['councils', 'المجالس'],
    ['documents', 'الوثائق'],
    ['help', 'المساعدة'],
  ],
  [SchoolType.SECONDARY]: [
    HOME,
    ['students', 'التلاميذ'],
    ['program', 'البرنامج'],
    ['interviews', 'المقابلات'],
    ['catalogue', 'دليل التشخيص'],
    ['journal', 'سجل النشاطات'],
    ['orientation', 'مركز التوجيه'],
    ['councils', 'المجالس'],
    ['university', 'التسجيلات الجامعية'],
    ['documents', 'الوثائق'],
    ['help', 'المساعدة'],
  ],
};

const ADMIN_MENU: Entry[] = [
  HOME,
  ['members', 'الأعضاء'],
  ['reference-cards', 'البطاقات المرجعية'],
  ['diagnoses', 'دليل التشخيص'],
  ['school-years', 'السنوات الدراسية'],
  ['help', 'المساعدة'],
  ['settings', 'الإعدادات'],
  ['statistics', 'الإحصائيات'],
];

/** Pages of modules that exist today, per role. Each release adds its own. */
const ROUTES: Record<UserRole, Record<string, string>> = {
  [UserRole.ADVISER]: {
    home: '/',
    students: '/students',
    program: '/program/year',
    interviews: '/casework/interviews',
    catalogue: '/casework/catalogue',
    journal: '/journal',
    orientation: '/analyses',
    help: '/help',
  },
  [UserRole.ADMIN]: {
    home: '/',
    members: '/admin/members',
    'reference-cards': '/admin/cards',
    diagnoses: '/admin/diagnoses',
    'school-years': '/admin/school-years',
    help: '/admin/help',
  },
};

function toItemWithRole(role: UserRole) {
  return ([key, labelAr]: Entry): MenuItem => {
    const route = ROUTES[role][key];
    return { key, labelAr, href: route ?? '/soon', available: route !== undefined };
  };
}

/** The one menu of the app, driven by role and school type. */
export function menuFor(role: UserRole, schoolType: SchoolType | null): MenuItem[] {
  if (role === UserRole.ADMIN) return ADMIN_MENU.map(toItemWithRole(role));
  if (!schoolType) return [];
  return ADVISER_MENUS[schoolType].map(toItemWithRole(role));
}
