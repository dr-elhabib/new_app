import { Injectable } from '@nestjs/common';
import {
  AppError,
  type CreateStudentInput,
  ErrorCode,
  normalizeName,
  type RemoveStudentInput,
  type StudentDetail,
  type StudentSearchResult,
  type UpdateStudentInput,
} from '@oriachad/shared';
import type { OwnerScope } from '../access/scope';
import { AuditService } from '../common/audit.service';
import { AppEvents } from '../common/events.service';
import { DomainEvent } from '../common/events.types';
import { UnitOfWork } from '../db/unit-of-work';
import { StudentsRepository } from './students.repository';

@Injectable()
export class StudentsService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly repo: StudentsRepository,
    private readonly audit: AuditService,
    private readonly events: AppEvents,
  ) {}

  hasEnrolledStudents(scope: OwnerScope): Promise<boolean> {
    return this.repo.hasEnrolledStudents(this.repo.executor, scope);
  }

  list(
    scope: OwnerScope,
    query: {
      classId?: number;
      q?: string;
      status?: string;
      page?: number;
      limit?: number;
      sortBy?: string;
      sortOrder?: 'asc' | 'desc';
    },
  ) {
    return this.repo.list(this.repo.executor, scope, query);
  }

  /** Quick search for autocomplete and dropdown selectors. */
  async search(scope: OwnerScope, q: string): Promise<StudentSearchResult[]> {
    const term = q.trim();
    if (term.length === 1) return [];
    return this.repo.search(this.repo.executor, scope, term);
  }

  async create(scope: OwnerScope, input: CreateStudentInput): Promise<StudentDetail> {
    const normalized = normalizeName(input.fullName);

    const detail = await this.uow.execute(async (tx) => {
      if (!(await this.repo.ownedClassExists(tx, scope, input.classId))) {
        throw new AppError(ErrorCode.NOT_FOUND);
      }

      const existingStudent = await this.repo.findByIdentity(
        tx,
        scope.adviserId,
        normalized,
        input.birthDate,
      );

      let studentId: number;
      if (existingStudent) {
        const currentEnrId = await this.repo.findEnrollmentId(tx, existingStudent.id, scope.yearId);
        if (currentEnrId) throw new AppError(ErrorCode.CONFLICT);

        studentId = existingStudent.id;
        const isFatherOrphan = input.isFatherOrphan ?? existingStudent.isFatherOrphan;
        const isMotherOrphan = input.isMotherOrphan ?? existingStudent.isMotherOrphan;
        await this.repo.updateOwnedStudent(tx, scope, studentId, {
          status: 'ACTIVE',
          leftOn: null,
          firstName: input.firstName ?? existingStudent.firstName,
          lastName: input.lastName ?? existingStudent.lastName,
          fullName: input.fullName,
          sex: input.sex,
          placeOfBirth: input.placeOfBirth ?? existingStudent.placeOfBirth,
          isFatherOrphan,
          isMotherOrphan,
          isOrphan: isFatherOrphan || isMotherOrphan,
          isNeedy: input.isNeedy ?? existingStudent.isNeedy,
          fatherProfession: input.fatherProfession ?? existingStudent.fatherProfession,
          motherProfession: input.motherProfession ?? existingStudent.motherProfession,
          tutorName: input.tutorName ?? existingStudent.tutorName,
          tutorPhone: input.tutorPhone ?? existingStudent.tutorPhone,
          tutorEmail: input.tutorEmail ?? existingStudent.tutorEmail,
          hasChronicDisease: input.hasChronicDisease ?? existingStudent.hasChronicDisease,
          healthNotes: input.healthNotes ?? existingStudent.healthNotes,
          specialNeeds: input.specialNeeds ?? existingStudent.specialNeeds,
        });
      } else {
        const isFatherOrphan = input.isFatherOrphan ?? false;
        const isMotherOrphan = input.isMotherOrphan ?? false;
        const inserted = await this.repo.insertStudent(tx, {
          adviserId: scope.adviserId,
          firstName: input.firstName ?? null,
          lastName: input.lastName ?? null,
          fullName: input.fullName,
          normalizedName: normalized,
          birthDate: input.birthDate,
          sex: input.sex,
          placeOfBirth: input.placeOfBirth ?? null,
          isFatherOrphan,
          isMotherOrphan,
          isOrphan: isFatherOrphan || isMotherOrphan,
          isNeedy: input.isNeedy ?? false,
          fatherProfession: input.fatherProfession ?? null,
          motherProfession: input.motherProfession ?? null,
          tutorName: input.tutorName ?? null,
          tutorPhone: input.tutorPhone ?? null,
          tutorEmail: input.tutorEmail || null,
          hasChronicDisease: input.hasChronicDisease ?? false,
          healthNotes: input.healthNotes ?? null,
          specialNeeds: input.specialNeeds ?? null,
          status: 'ACTIVE',
        });
        studentId = inserted.id;
      }

      await this.repo.insertEnrollment(tx, {
        studentId,
        schoolYearId: scope.yearId,
        classId: input.classId,
        repeating: input.repeating ?? false,
        schoolingSystem: input.schoolingSystem ?? 'EXTERNAL',
        isClassLeader: input.isClassLeader ?? false,
        enrolledOn: input.enrolledOn ?? null,
        repeatCount: input.repeatCount ?? 0,
      });

      return (await this.repo.findDetailById(tx, scope, studentId))!;
    });

    await this.events.emitDomain(DomainEvent.STUDENTS_IMPORTED, {
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
    });
    await this.events.emitDomain(DomainEvent.SCREEN_MUTATED, {
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
      route: '/data/students',
    });
    return detail;
  }

  async get(scope: OwnerScope, id: number): Promise<StudentDetail> {
    const detail = await this.repo.findDetailById(this.repo.executor, scope, id);
    if (!detail) throw new AppError(ErrorCode.NOT_FOUND);
    return detail;
  }

  async update(scope: OwnerScope, id: number, input: UpdateStudentInput): Promise<StudentDetail> {
    const existing = await this.get(scope, id);
    const updates: Parameters<StudentsRepository['updateOwnedStudent']>[3] = {};
    if (input.firstName !== undefined) updates.firstName = input.firstName;
    if (input.lastName !== undefined) updates.lastName = input.lastName;
    if (input.fullName !== undefined) {
      updates.fullName = input.fullName;
      updates.normalizedName = normalizeName(input.fullName);
    } else if (input.firstName !== undefined || input.lastName !== undefined) {
      const fn = input.firstName !== undefined ? input.firstName : existing.firstName;
      const ln = input.lastName !== undefined ? input.lastName : existing.lastName;
      const computed = [ln, fn].filter(Boolean).join(' ');
      if (computed) {
        updates.fullName = computed;
        updates.normalizedName = normalizeName(computed);
      }
    }
    if (input.birthDate !== undefined) updates.birthDate = input.birthDate;
    if (input.sex !== undefined) updates.sex = input.sex;
    if (input.placeOfBirth !== undefined) updates.placeOfBirth = input.placeOfBirth;
    if (input.isFatherOrphan !== undefined) updates.isFatherOrphan = input.isFatherOrphan;
    if (input.isMotherOrphan !== undefined) updates.isMotherOrphan = input.isMotherOrphan;
    if (input.isNeedy !== undefined) updates.isNeedy = input.isNeedy;
    if (input.fatherProfession !== undefined) updates.fatherProfession = input.fatherProfession;
    if (input.motherProfession !== undefined) updates.motherProfession = input.motherProfession;
    if (input.tutorName !== undefined) updates.tutorName = input.tutorName;
    if (input.tutorPhone !== undefined) updates.tutorPhone = input.tutorPhone;
    if (input.tutorEmail !== undefined) updates.tutorEmail = input.tutorEmail;
    if (input.hasChronicDisease !== undefined) updates.hasChronicDisease = input.hasChronicDisease;
    if (input.specialNeeds !== undefined) updates.specialNeeds = input.specialNeeds;
    if (input.healthNotes !== undefined) updates.healthNotes = input.healthNotes;

    const fatherOrphan =
      input.isFatherOrphan !== undefined ? input.isFatherOrphan : existing.isFatherOrphan;
    const motherOrphan =
      input.isMotherOrphan !== undefined ? input.isMotherOrphan : existing.isMotherOrphan;
    if (input.isFatherOrphan !== undefined || input.isMotherOrphan !== undefined) {
      updates.isOrphan = Boolean(fatherOrphan || motherOrphan);
    } else if (input.isOrphan !== undefined) {
      updates.isOrphan = input.isOrphan;
      if (!input.isOrphan) {
        updates.isFatherOrphan = false;
        updates.isMotherOrphan = false;
      }
    }

    const enrUpdates: Parameters<StudentsRepository['updateEnrollmentForYear']>[3] = {};
    if (input.schoolingSystem !== undefined) enrUpdates.schoolingSystem = input.schoolingSystem;
    if (input.isClassLeader !== undefined) enrUpdates.isClassLeader = input.isClassLeader;
    if (input.enrolledOn !== undefined) enrUpdates.enrolledOn = input.enrolledOn;
    if (input.repeatCount !== undefined) enrUpdates.repeatCount = input.repeatCount;
    if (input.repeating !== undefined) enrUpdates.repeating = input.repeating;

    const detail = await this.uow.execute(async (tx) => {
      if (Object.keys(updates).length > 0) {
        await this.repo.updateOwnedStudent(tx, scope, id, updates);
      }
      if (Object.keys(enrUpdates).length > 0) {
        await this.repo.updateEnrollmentForYear(tx, id, scope.yearId, enrUpdates);
      }
      return (await this.repo.findDetailById(tx, scope, id))!;
    });
    await this.events.emitDomain(DomainEvent.SCREEN_MUTATED, {
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
      route: '/data/students',
    });
    return detail;
  }

  async changeClass(scope: OwnerScope, studentId: number, classId: number) {
    await this.get(scope, studentId);

    await this.uow.execute(async (tx) => {
      if (!(await this.repo.ownedClassExists(tx, scope, classId))) {
        throw new AppError(ErrorCode.NOT_FOUND);
      }
      const existingEnrId = await this.repo.findEnrollmentId(tx, studentId, scope.yearId);
      if (existingEnrId) {
        await this.repo.updateEnrollmentById(tx, existingEnrId, { classId });
      } else {
        await this.repo.insertEnrollment(tx, {
          studentId,
          schoolYearId: scope.yearId,
          classId,
          repeating: false,
        });
      }
    });

    await this.events.emitDomain(DomainEvent.SCREEN_MUTATED, {
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
      route: '/data/students',
    });

    return { ok: true };
  }

  async remove(scope: OwnerScope, studentId: number, input: RemoveStudentInput) {
    await this.get(scope, studentId);
    await this.uow.execute(async (tx) => {
      await this.repo.updateOwnedStudent(tx, scope, studentId, {
        status: input.kind,
        leftOn: input.leftOn,
      });
      await this.audit.record(tx, {
        actorUserId: scope.adviserId,
        action: 'STUDENT_REMOVED',
        targetType: 'student',
        targetId: String(studentId),
        meta: JSON.stringify({ kind: input.kind, leftOn: input.leftOn }),
      });
    });
    await this.events.emitDomain(DomainEvent.SCREEN_MUTATED, {
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
      route: '/data/students',
    });
    return { ok: true };
  }

  async restore(scope: OwnerScope, studentId: number) {
    const student = await this.get(scope, studentId);
    if (student.status === 'ACTIVE') {
      throw new AppError(ErrorCode.STUDENT_ALREADY_ACTIVE);
    }
    await this.uow.execute(async (tx) => {
      await this.repo.updateOwnedStudent(tx, scope, studentId, {
        status: 'ACTIVE',
        leftOn: null,
      });
      await this.audit.record(tx, {
        actorUserId: scope.adviserId,
        action: 'STUDENT_RESTORED',
        targetType: 'student',
        targetId: String(studentId),
      });
    });
    await this.events.emitDomain(DomainEvent.STUDENTS_IMPORTED, {
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
    });
    await this.events.emitDomain(DomainEvent.SCREEN_MUTATED, {
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
      route: '/data/students',
    });
    return { ok: true };
  }
}
