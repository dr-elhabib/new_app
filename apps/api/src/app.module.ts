import { Module } from '@nestjs/common';
import { AccessModule } from './access/access.module';
import { AuthModule } from './auth/auth.module';
import { DbModule } from './db/db.module';
import { HealthModule } from './health/health.module';

/**
 * Root module. Feature modules are added here one per proposal module
 * (accounts, school data, planning, casework, orientation, …).
 */
@Module({
  imports: [DbModule, AccessModule, AuthModule, HealthModule],
})
export class AppModule {}
