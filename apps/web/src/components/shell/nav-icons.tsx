import {
  BookOpen,
  CalendarClock,
  CalendarRange,
  ChartNoAxesColumn,
  Circle,
  CircleHelp,
  Compass,
  Files,
  GraduationCap,
  Home,
  IdCard,
  Landmark,
  MessagesSquare,
  NotebookText,
  Settings,
  Stethoscope,
  UserCog,
  Users,
  type LucideIcon,
} from 'lucide-react';

const NAV_ICONS: Record<string, LucideIcon> = {
  home: Home,
  students: Users,
  program: CalendarRange,
  interviews: MessagesSquare,
  catalogue: BookOpen,
  journal: NotebookText,
  orientation: Compass,
  councils: Landmark,
  university: GraduationCap,
  documents: Files,
  help: CircleHelp,
  members: UserCog,
  'reference-cards': IdCard,
  diagnoses: Stethoscope,
  'school-years': CalendarClock,
  settings: Settings,
  statistics: ChartNoAxesColumn,
};

export function navIcon(key: string): LucideIcon {
  return NAV_ICONS[key] ?? Circle;
}
