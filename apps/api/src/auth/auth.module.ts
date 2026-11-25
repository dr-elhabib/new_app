import { Module } from '@nestjs/common';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { AuthController } from './auth.controller';
import { AuthRepository } from './auth.repository';
import { AuthService } from './auth.service';
import { EstablishmentsController } from './establishments.controller';
import { EstablishmentsRepository } from './establishments.repository';
import { EstablishmentsService } from './establishments.service';
import { ResetService } from './reset.service';
import { SignupService } from './signup.service';

@Module({
  imports: [SubscriptionsModule],
  controllers: [AuthController, EstablishmentsController],
  providers: [
    AuthRepository,
    AuthService,
    EstablishmentsRepository,
    EstablishmentsService,
    ResetService,
    SignupService,
  ],
  exports: [AuthRepository, AuthService, EstablishmentsService, SignupService],
})
export class AuthModule {}

