/**
 * Contextual help (2.28): every app page maps to a screen key, and each key has
 * one help article (seeded). The route patterns mirror the folders of apps/web.
 */
export const HELP_SCREENS: Record<string, string> = {
  '/': 'home',
  '/login': 'auth.login',
  '/signup': 'auth.signup',
  '/pending': 'auth.pending',
  '/profile': 'profile',
  '/establishment': 'establishment',
  '/help': 'help',
  '/data/students': 'students.list',
  '/data/students/[id]': 'students.detail',
  '/data/classes': 'classes.list',
  '/data/classes/[id]': 'classes.detail',
  '/data/professors': 'professors',
  '/data/grades': 'grades.board',
  '/data/grades/grid': 'grades.grid',
  '/data/grades/import': 'grades.import',
  '/casework/cards': 'cards.list',
  '/casework/cards/[id]': 'cards.detail',
  '/program/year': 'program.year',
  '/program/week': 'program.week',
  '/program/tasks/[id]': 'program.task',
  '/casework/interviews': 'interviews.list',
  '/casework/interviews/[id]': 'interviews.detail',
  '/casework/follow-ups': 'follow-ups.list',
  '/casework/follow-ups/[id]': 'follow-ups.detail',
  '/casework/groups': 'groups.list',
  '/casework/groups/[id]': 'groups.detail',
  '/casework/catalogue': 'catalogue',
  '/planning/journal': 'journal',
  '/analyses': 'analyses.centre',
  '/analyses/past-schooling': 'analyses.past-schooling',
  '/analyses/term-analysis': 'analyses.term-analysis',
  '/analyses/educational-organization': 'analyses.educational-organization',
  '/orientation/desires': 'orientation.desires',
  '/orientation/desires/entry': 'orientation.desires.entry',
  '/orientation/pre': 'orientation.pre',
  '/orientation/progressive': 'orientation.progressive',
  '/orientation/review-cards': 'orientation.review-cards',
  '/admin': 'admin.home',
  '/admin/members': 'admin.members',
  '/admin/school-years': 'admin.school-years',
  '/admin/specialties': 'admin.specialties',
  '/admin/orientation-profiles': 'admin.orientation-profiles',
  '/admin/cards': 'admin.cards.list',
  '/admin/cards/[id]': 'admin.cards.edit',
  '/admin/card-lookups': 'admin.card-lookups',
  '/admin/diagnoses': 'admin.diagnoses',
  '/admin/diagnosis-resources': 'admin.diagnosis-resources',
  '/admin/diagnoses/[id]/rules': 'admin.diagnoses.rules',
  '/admin/help': 'admin.help',
  '/admin/announcements': 'admin.announcements',
  '/admin/audit-log': 'admin.audit-log',
  '/admin/dev-todos': 'admin.dev-todos',
  '/admin/dev-todos/[id]': 'admin.dev-todos.detail',
  '/helpdesk': 'helpdesk.list',
  '/helpdesk/[id]': 'helpdesk.detail',
  '/admin/helpdesk/reports': 'admin.helpdesk.reports',
  '/admin/helpdesk/reports/[id]': 'admin.helpdesk.report',
  '/admin/helpdesk/chats': 'admin.helpdesk.chats',
  '/admin/helpdesk/chats/[adviserId]': 'admin.helpdesk.chat',
};

/** Pages without help: the placeholder and the print-layout demo. Print sub-pages are skipped by path. */
export const HELP_EXEMPT_ROUTES = [
  '/soon',
  '/print-demo',
  '/documents',
  '/documents/statistics/[slug]',
  '/analyses/cards/student',
  '/analyses/cards/class',
  '/analyses/cards/level',
  '/analyses/cards/stream',
  '/analyses/cards/subject',
  '/analyses/cards/establishment',
  '/planning/journal/typst/[report]',
  '/documents/studio/[template]',
  '/features',
  '/guide',
  '/landing',
  '/outputs',
  '/privacy',
  '/subscription',
];

const PATTERNS = Object.entries(HELP_SCREENS).map(([route, key]) => ({
  key,
  segments: route.split('/').filter(Boolean),
}));

/** The help key of a browser path, or null (unknown path, print page). */
export function screenKeyFor(pathname: string): string | null {
  const parts = pathname.split('?')[0]!.split('/').filter(Boolean);
  if (parts.includes('print')) return null;
  let best: { key: string; statics: number } | null = null;
  for (const p of PATTERNS) {
    if (p.segments.length !== parts.length) continue;
    let statics = 0;
    const ok = p.segments.every((seg, i) => {
      if (seg.startsWith('[')) return true;
      statics++;
      return seg === parts[i];
    });
    // A static route beats a dynamic one (e.g. /grades/grid over a future /grades/[x]).
    if (ok && (!best || statics > best.statics)) best = { key: p.key, statics };
  }
  return best?.key ?? null;
}
