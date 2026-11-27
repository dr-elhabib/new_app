import type {
  GeneralStatisticsView,
  ProfessorStatListView,
  ProfessorsMainStatsView,
  StudentStatListView,
  StudentsMainStatsView,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

/** Read-only statistics reports for the adviser's current school year. */
export const statisticsService = {
  general: () => apiFetch<GeneralStatisticsView>('/statistics/general'),
  studentsMains: () => apiFetch<StudentsMainStatsView>('/statistics/students/mains'),
  studentsBreaks: () => apiFetch<StudentStatListView>('/statistics/students/breaks'),
  studentsDiseases: () => apiFetch<StudentStatListView>('/statistics/students/diseases'),
  studentsNeeds: () => apiFetch<StudentStatListView>('/statistics/students/needs'),
  studentsOrphans: () => apiFetch<StudentStatListView>('/statistics/students/orphans'),
  professorsMains: () => apiFetch<ProfessorsMainStatsView>('/statistics/professors/mains'),
  professorsBreaks: () => apiFetch<ProfessorStatListView>('/statistics/professors/breaks'),
  professorsCoordinators: () =>
    apiFetch<ProfessorStatListView>('/statistics/professors/coordinators'),
};
