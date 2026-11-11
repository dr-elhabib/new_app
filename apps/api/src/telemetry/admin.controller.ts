import { Controller, Get, Query } from '@nestjs/common';
import { UserRole } from '@oriachad/shared';
import { Roles } from '../access/decorators';
import { ErrorsService } from './errors.service';
import { UsageService } from './usage.service';

@Roles(UserRole.ADMIN)
@Controller('admin')
export class TelemetryAdminController {
  constructor(
    private readonly usage: UsageService,
    private readonly errors: ErrorsService,
  ) {}

  @Get('usage')
  async getUsage(
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const today = new Date().toISOString().slice(0, 10);
    const fromDate = from || today;
    const toDate = to || today;
    return this.usage.getDailyUsage(fromDate, toDate);
  }

  @Get('errors')
  async getErrors(@Query('limit') limit?: string) {
    const parsedLimit = limit ? Number.parseInt(limit, 10) : 50;
    return this.errors.list(Number.isNaN(parsedLimit) ? 50 : parsedLimit);
  }
}
