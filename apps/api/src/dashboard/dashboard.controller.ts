import { Controller, Get } from '@nestjs/common';
import type { TodayView } from '@oriachad/shared';
import { AdviserScoped, Scope } from '../access/decorators';
import type { OwnerScope } from '../access/scope';
import { DashboardService } from './dashboard.service';

@AdviserScoped()
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get('today')
  today(@Scope() scope: OwnerScope): Promise<TodayView> {
    return this.dashboard.today(scope);
  }
}
