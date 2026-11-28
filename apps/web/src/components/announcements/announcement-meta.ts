import { AnnouncementKind, AnnouncementTargetPlan } from '@oriachad/shared';

export const ANNOUNCEMENT_KIND_META: Record<
  AnnouncementKind,
  {
    labelAr: string;
    badgeClass: string;
    accentBarClass: string;
    iconBgClass: string;
  }
> = {
  [AnnouncementKind.AD]: {
    labelAr: 'إعلان',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    accentBarClass: 'bg-gradient-to-l from-amber-500 via-orange-400 to-amber-300',
    iconBgClass: 'bg-amber-100 text-amber-700',
  },
  [AnnouncementKind.FEATURE]: {
    labelAr: 'ميزة جديدة',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    accentBarClass: 'bg-gradient-to-l from-emerald-500 via-teal-400 to-emerald-300',
    iconBgClass: 'bg-emerald-100 text-emerald-700',
  },
  [AnnouncementKind.VERSION]: {
    labelAr: 'تحديث',
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200',
    accentBarClass: 'bg-gradient-to-l from-blue-600 via-indigo-500 to-sky-400',
    iconBgClass: 'bg-blue-100 text-blue-700',
  },
  [AnnouncementKind.BUGFIX]: {
    labelAr: 'إصلاح أخطاء',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
    accentBarClass: 'bg-gradient-to-l from-rose-500 via-pink-400 to-rose-300',
    iconBgClass: 'bg-rose-100 text-rose-700',
  },
};

export const ANNOUNCEMENT_PLAN_LABELS: Record<AnnouncementTargetPlan, string> = {
  [AnnouncementTargetPlan.ALL]: 'جميع المستخدمين',
  [AnnouncementTargetPlan.TRIAL]: 'النسخة التجريبية',
  [AnnouncementTargetPlan.ANNUAL]: 'الاشتراك السنوي',
};
