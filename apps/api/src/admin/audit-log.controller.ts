import { Controller, Get, Query } from '@nestjs/common';
import {
  type AuditLogFilterInput,
  auditLogFilterSchema,
  type AuditLogListResponse,
  UserRole,
} from '@oriachad/shared';
import { Roles } from '../access/decorators';
import { AuditService } from '../common/audit.service';
import { ZodValidationPipe } from '../common/zod-validation.pipe';

@Controller('admin/audit-log')
@Roles(UserRole.ADMIN)
export class AdminAuditLogController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  list(
    @Query(new ZodValidationPipe(auditLogFilterSchema)) query: AuditLogFilterInput,
  ): Promise<AuditLogListResponse> {
    return this.audit.list(query);
  }
}
