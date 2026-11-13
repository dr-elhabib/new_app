import type { Term } from '../domain/enums';
import type { FollowUpRow, InterviewView } from './casework';
import type { ProgramItemView } from './programs';

/** Ordered as the setup wizard shows them: profile → staff → students → classes → professors → program. */
export interface SetupChecklist {
  /** A school profile row with a phone number. */
  profile: boolean;
  /** At least one DIRECTOR this school year. */
  staff: boolean;
  /** At least one enrollment this school year. */
  students: boolean;
  /** Every class has break slots or a head teacher; false when there are no classes. */
  classes: boolean;
  /** At least one professor_years row this school year. */
  professors: boolean;
  /** At least one program item this school year. */
  yearProgram: boolean;
}

/** The Today home (2.19): one page answering "what do I do now?". */
export interface TodayView {
  /** Today in Algeria, YYYY-MM-DD. */
  today: string;
  interviewsToday: InterviewView[];
  tasksThisWeek: ProgramItemView[];
  overdueTasks: ProgramItemView[];
  staleFollowUps: FollowUpRow[];
  gradeProgress: { term: Term; percent: number; locked: boolean } | null;
  setup: SetupChecklist;
}
