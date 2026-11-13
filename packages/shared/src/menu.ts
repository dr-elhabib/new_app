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
  ],
  [SchoolType.MIDDLE]: [
    HOME,
    ['students', 'التلاميذ'],
    ['program', 'البرنامج'],
    ['interviews', 'المقابلات'],
    ['orientation', 'مركز التوجيه'],
    ['councils', 'المجالس'],
    ['documents', 'الوثائق'],
  ],
  [SchoolType.SECONDARY]: [
    HOME,
    ['students', 'التلاميذ'],
    ['program', 'البرنامج'],
    ['interviews', 'المقابلات'],
    ['orientation', 'مركز التوجيه'],
    ['councils', 'المجالس'],
    ['university', 'التسجيلات الجامعية'],
    ['documents', 'الوثائق'],
  ],
};

const ADMIN_MENU: Entry[] = [
  HOME,
  ['members', 'الأعضاء'],
  ['reference-cards', 'البطاقات المرجعية'],
  ['school-years', 'السنوات الدراسية'],
  ['settings', 'الإعدادات'],
  ['statistics', 'الإحصائيات'],
];

/** Keys of modules that exist today. Each release adds its own. */
const AVAILABLE = new Set(['home', 'students']);

function toItemWithRole(role: UserRole) {
  return ([key, labelAr]: Entry): MenuItem => {
    const isMemberAdmin = role === UserRole.ADMIN && key === 'members';
    const isSchoolYearsAdmin = role === UserRole.ADMIN && key === 'school-years';
    const available = AVAILABLE.has(key) || isMemberAdmin || isSchoolYearsAdmin;
    const href =
      key === 'home'
        ? '/'
        : isMemberAdmin
        ? '/admin/members'
        : isSchoolYearsAdmin
        ? '/admin/school-years'
        : available
        ? `/${key}`
        : '/soon';
    return { key, labelAr, href, available };
  };
}


/** The one menu of the app, driven by role and school type. */
export function menuFor(role: UserRole, schoolType: SchoolType | null): MenuItem[] {
  if (role === UserRole.ADMIN) return ADMIN_MENU.map(toItemWithRole(role));
  if (!schoolType) return [];
  return ADVISER_MENUS[schoolType].map(toItemWithRole(role));
}
