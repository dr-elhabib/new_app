import type { StudentStatus } from './students';

export const STATISTICS_SLUGS = [
  'general',
  'students-mains',
  'students-breaks',
  'students-diseases',
  'students-needs',
  'students-orphans',
  'professors-mains',
  'professors-breaks',
  'professors-coordinators',
] as const;

export type StatisticsSlug = (typeof STATISTICS_SLUGS)[number];

export interface GeneralStatisticsView {
  classesCount: number;
  activeStudentsCount: number;
  maleStudentsCount: number;
  femaleStudentsCount: number;
  transferredStudentsCount: number;
  removedStudentsCount: number;
  professorsCount: number;
  coordinatorsCount: number;
  interviewsCount: number;
  openFollowUpsCount: number;
  closedFollowUpsCount: number;
}

export interface StudentsMainClassRow {
  classId: number;
  classCode: string;
  levelNameAr: string;
  specialtyNameAr: string | null;
  total: number;
  male: number;
  female: number;
  repeaters: number;
}

export interface StudentsMainStatsView {
  rows: StudentsMainClassRow[];
  totals: {
    total: number;
    male: number;
    female: number;
    repeaters: number;
  };
}

export interface StudentStatItem {
  id: number;
  fullName: string;
  sex: 'M' | 'F';
  birthDate: string;
  classCode: string | null;
  status: StudentStatus;
  detailAr: string;
}

export interface StudentStatListView {
  total: number;
  items: StudentStatItem[];
}

export interface ProfessorsMainStatsItem {
  id: number;
  fullName: string;
  subjectCode: string;
  subjectNameAr: string;
  isCoordinator: boolean;
  isActive: boolean;
  classesCount: number;
  phone: string | null;
  email: string | null;
}

export interface ProfessorsMainStatsView {
  total: number;
  items: ProfessorsMainStatsItem[];
}

export interface ProfessorStatItem {
  id: number;
  fullName: string;
  subjectCode: string;
  subjectNameAr: string;
  isCoordinator: boolean;
  isActive: boolean;
  detailAr: string;
}

export interface ProfessorStatListView {
  total: number;
  items: ProfessorStatItem[];
}
