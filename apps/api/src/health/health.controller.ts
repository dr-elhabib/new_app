import { Controller, Get } from '@nestjs/common';
import { Public } from '../access/decorators';
import { type HealthCheckResult, HealthService } from './health.service';

@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  /** Liveness + database reachability, for load balancers and CI smoke tests. */
  @Public()
  @Get()
  check(): Promise<HealthCheckResult> {
    return this.healthService.check();
  }
}
