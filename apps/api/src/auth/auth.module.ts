import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { ResetService } from './reset.service';

@Module({
  controllers: [AuthController],
  providers: [AuthService, ResetService],
  exports: [AuthService],
})
export class AuthModule {}
