import { SchoolType, UserRole } from './domain/enums';

export type MenuGroup =
  | 'main'
  | 'school'
  | 'planning'
  | 'casework'
  | 'admin'
  | 'dev-monitoring'
  | 'admin-settings'
  | 'support';

export const MENU_GROUP_LABELS: Record<MenuGroup, string> = {
  main: 'الرئيسية',
  school: 'تسجيل بيانات',
  planning: 'التخطيط والمتابعة',
  casework: 'المتابعة والإرشاد',
  admin: 'إدارة التطبيق',
  'dev-monitoring': 'التطوير والمراقبة',
  'admin-settings': 'الإعدادات',
  support: 'الدعم والمساعدة',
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
  classes: 'school',
  professors: 'school',
  grades: 'school',
  documents: 'school',
  'term-analysis': 'school',
  'guidance-pathway': 'school',
  program: 'planning',
  journal: 'planning',
  interviews: 'casework',
  catalogue: 'casework',
  'follow-ups': 'casework',
  groups: 'casework',
  orientation: 'casework',
  desires: 'casework',
  'pre-orientation': 'casework',
  councils: 'casework',
  university: 'casework',
  cards: 'casework',
  members: 'admin',
  'reference-cards': 'admin',
  'card-lookups': 'admin',
  diagnoses: 'admin',
  'diagnosis-resources': 'admin',
  'school-years': 'admin',
  specialties: 'admin',
  'orientation-profiles': 'admin',
  announcements: 'admin',
  statistics: 'admin',
  'dev-todos': 'dev-monitoring',
  'audit-log': 'dev-monitoring',
  settings: 'admin-settings',
  help: 'support',
};

type Entry = [key: string, labelAr: string];

const HOME: Entry = ['home', 'الرئيسية'];

const ADVISER_MENUS: Record<SchoolType, Entry[]> = {
  [SchoolType.PRIMARY]: [
    HOME,
    ['students', 'التلاميذ'],
    ['classes', 'الأقسام'],
    ['professors', 'الأساتذة'],
    ['grades', 'النقاط'],
    ['term-analysis', 'تحليل النتائج'],
    ['guidance-pathway', 'مسار المتابعة'],
    ['documents', 'الوثائق'],
    ['help', 'المساعدة'],
  ],
  [SchoolType.MIDDLE]: [
    HOME,
    ['students', 'التلاميذ'],
    ['classes', 'الأقسام'],
    ['professors', 'الأساتذة'],
    ['grades', 'النقاط'],
    ['program', 'البرنامج'],
    ['journal', 'سجل النشاطات'],
    ['interviews', 'المقابلات'],
    ['catalogue', 'دليل التشخيص'],
    ['follow-ups', 'المتابعات'],
    ['groups', 'الأفواج'],
    ['cards', 'البطاقات التقنية'],
    ['orientation', 'مركز التوجيه'],
    ['desires', 'الرغبات'],
    ['pre-orientation', 'التوجيه المسبق'],
    ['councils', 'المجالس'],
    ['documents', 'الوثائق'],
    ['help', 'المساعدة'],
  ],
  [SchoolType.SECONDARY]: [
    HOME,
    ['students', 'التلاميذ'],
    ['classes', 'الأقسام'],
    ['professors', 'الأساتذة'],
    ['grades', 'النقاط'],
    ['program', 'البرنامج'],
    ['journal', 'سجل النشاطات'],
    ['interviews', 'المقابلات'],
    ['catalogue', 'دليل التشخيص'],
    ['follow-ups', 'المتابعات'],
    ['groups', 'الأفواج'],
    ['cards', 'البطاقات التقنية'],
    ['orientation', 'مركز التوجيه'],
    ['desires', 'الرغبات'],
    ['pre-orientation', 'التوجيه المسبق'],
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
  ['card-lookups', 'معطيات البطاقات'],
  ['diagnoses', 'دليل التشخيص'],
  ['diagnosis-resources', 'موارد التشخيص'],
  ['school-years', 'السنوات الدراسية'],
  ['specialties', 'التخصصات'],
  ['orientation-profiles', 'ملمح شعب التوجيه'],
  ['announcements', 'الإعلانات والتحديثات'],
  ['statistics', 'الإحصائيات'],
  ['dev-todos', 'تتبع التطوير'],
  ['audit-log', 'سجل التدقيق'],
  ['settings', 'الإعدادات'],
  ['help', 'المساعدة'],
];

/** Pages of modules that exist today, per role. Each release adds its own. */
const ROUTES: Record<UserRole, Record<string, string>> = {
  [UserRole.ADVISER]: {
    home: '/',
    students: '/data/students',
    classes: '/data/classes',
    professors: '/data/professors',
    grades: '/data/grades',
    program: '/program/year',
    journal: '/planning/journal',
    interviews: '/casework/interviews',
    catalogue: '/casework/catalogue',
    'follow-ups': '/casework/follow-ups',
    groups: '/casework/groups',
    cards: '/casework/cards',
    orientation: '/analyses',
    desires: '/orientation/desires',
    'pre-orientation': '/orientation/pre',
    'term-analysis': '/analyses/term-analysis',
    documents: '/documents',
    help: '/help',
  },
  [UserRole.ADMIN]: {
    home: '/admin',
    members: '/admin/members',
    'reference-cards': '/admin/cards',
    'card-lookups': '/admin/card-lookups',
    diagnoses: '/admin/diagnoses',
    'diagnosis-resources': '/admin/diagnosis-resources',
    'school-years': '/admin/school-years',
    specialties: '/admin/specialties',
    'orientation-profiles': '/admin/orientation-profiles',
    'audit-log': '/admin/audit-log',
    announcements: '/admin/announcements',
    'dev-todos': '/admin/dev-todos',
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
