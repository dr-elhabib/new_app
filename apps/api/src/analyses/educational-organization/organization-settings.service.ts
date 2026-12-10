import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  AppError,
  ErrorCode,
  organizationSettingsBodySchema,
  type OrganizationSettingsUpsertInput,
  type OrganizationSettingsView,
} from '@oriachad/shared';
import type { OwnerScope } from '../../access/scope';
import { AppEvents } from '../../common/events.service';
import { DomainEvent } from '../../common/events.types';
import { UnitOfWork } from '../../db/unit-of-work';
import { OrganizationRepository } from './organization.repository';

@Injectable()
export class OrganizationSettingsService {
  constructor(
    private readonly repo: OrganizationRepository,
    private readonly uow: UnitOfWork,
    private readonly events: AppEvents,
  ) {}

  async get(scope: OwnerScope): Promise<OrganizationSettingsView> {
    const exec = this.repo.executor;
    const current = await this.repo.findSettings(exec, scope);
    if (current) return current;

    const defaults = organizationSettingsBodySchema.parse({ general: {} });
    const prevYearId = await this.repo.findPreviousYearId(exec, scope.yearId);
    if (prevYearId !== null) {
      const prev = await this.repo.findSettings(exec, {
        ...scope,
        yearId: prevYearId,
      });
      if (prev && prev.body.feeders.length > 0) {
        defaults.feeders = prev.body.feeders.map((f) => ({
          id: randomUUID(),
          nameAr: f.nameAr,
          registered: 0,
          expectedPass: 0,
          enrolHerePct: f.enrolHerePct !== null ? 0 : null,
          toST: f.toST !== null ? 0 : null,
          toL: f.toL !== null ? 0 : null,
        }));
      }
    }

    return {
      body: defaults,
      version: 0,
      updatedAt: null,
    };
  }

  async save(
    scope: OwnerScope,
    input: OrganizationSettingsUpsertInput,
  ): Promise<OrganizationSettingsView> {
    if (scope.readOnly) {
      throw new AppError(ErrorCode.FORBIDDEN, { details: { reason: 'PAST_YEAR_READ_ONLY' } });
    }

    const saved = await this.uow.execute((tx) =>
      this.repo.upsertSettings(tx, scope, input.body, input.version),
    );

    await this.events.emitDomain(DomainEvent.SCREEN_MUTATED, {
      adviserId: scope.adviserId,
      schoolYearId: scope.yearId,
      route: '/analyses/educational-organization',
    });

    return saved;
  }
}
