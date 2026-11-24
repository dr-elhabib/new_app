import { Injectable } from '@nestjs/common';
import { HealthRepository } from './health.repository';

export interface HealthCheckResult {
  status: 'ok';
  db: boolean;
  at: string;
}

@Injectable()
export class HealthService {
  constructor(private readonly healthRepository: HealthRepository) {}

  async check(): Promise<HealthCheckResult> {
    const dbOk = await this.healthRepository.ping();
    return { status: 'ok', db: dbOk, at: new Date().toISOString() };
  }
}
