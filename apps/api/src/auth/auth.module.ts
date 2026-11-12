import { Module } from '@nestjs/common';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { EstablishmentsController } from './establishments.controller';
import { ResetService } from './reset.service';
import { SignupService } from './signup.service';

@Module({
  imports: [SubscriptionsModule],
  controllers: [AuthController, EstablishmentsController],
  providers: [AuthService, ResetService, SignupService],
  exports: [AuthService, SignupService],
})
export class AuthModule {}

