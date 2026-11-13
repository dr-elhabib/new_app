import { SchoolType, UserRole } from './domain/enums';

export type MenuGroup = 'main' | 'school' | 'planning' | 'casework' | 'admin' | 'support';

export const MENU_GROUP_LABELS: Record<MenuGroup, string> = {
  main: 'الرئيسية',
  school: 'بيانات المدرسة',
  planning: 'التخطيط والمتابعة',
  casework: 'الحالات والإرشاد',
  admin: 'الإدارة',
  support: 'الدعم',
};

export interface MenuItem {
  key: string;
  labelAr: string;
  href: string;
  /** False until the module ships; the item then links to the "قريبًا" page. */
  available: boolean;
  group: MenuGroup;
}

const GROUP_OF: Record<string, MenuGroup> = {
  home: 'main',
  students: 'school',
  documents: 'school',
  'term-analysis': 'school',
  'guidance-pathway': 'school',
  program: 'planning',
  journal: 'planning',
  interviews: 'casework',
  catalogue: 'casework',
  orientation: 'casework',
  councils: 'casework',
  university: 'casework',
  members: 'admin',
  'reference-cards': 'admin',
  diagnoses: 'admin',
  'school-years': 'admin',
  settings: 'admin',
  statistics: 'admin',
  help: 'support',
};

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
    return {
      key,
      labelAr,
      href: route ?? '/soon',
      available: route !== undefined,
      group: GROUP_OF[key] ?? 'support',
    };
  };
}

/** The one menu of the app, driven by role and school type. */
export function menuFor(role: UserRole, schoolType: SchoolType | null): MenuItem[] {
  if (role === UserRole.ADMIN) return ADMIN_MENU.map(toItemWithRole(role));
  if (!schoolType) return [];
  return ADVISER_MENUS[schoolType].map(toItemWithRole(role));
}

export interface MenuSection {
  group: MenuGroup;
  labelAr: string;
  items: MenuItem[];
}

/** Splits a menu into labelled sections, preserving item order and omitting empty groups. */
export function groupMenu(items: MenuItem[]): MenuSection[] {
  const sections = new Map<MenuGroup, MenuSection>();
  for (const item of items) {
    const section = sections.get(item.group) ?? {
      group: item.group,
      labelAr: MENU_GROUP_LABELS[item.group],
      items: [],
    };
    section.items.push(item);
    sections.set(item.group, section);
  }
  return [...sections.values()];
}
