import { Body, Controller, Get, HttpCode, Patch, Post, Put, Req, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  type AccountProfileUpdateInput,
  accountProfileUpdateSchema,
  type AccountStatusView,
  type AuthPrincipal,
  type ChangePasswordInput,
  changePasswordSchema,
  loginSchema,
  type LoginInput,
  passwordResetRequestSchema,
  passwordResetSchema,
  type PasswordResetInput,
  type PublicUser,
  type SessionInfo,
  signupSchema,
  type SignupInput,
  UserRole,
} from '@oriachad/shared';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { AllowInactive, CurrentUser, Public, Roles } from '../access/decorators';
import { RATE_LIMITS } from '../access/throttler.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { loadEnv } from '../config/env';
import { AuthService } from './auth.service';
import { clearSessionCookies, REFRESH_COOKIE, setSessionCookies } from './cookies';
import { ResetService } from './reset.service';
import { SignupService } from './signup.service';

@Controller('auth')
export class AuthController {
  private readonly env = loadEnv();

  constructor(
    private readonly auth: AuthService,
    private readonly reset: ResetService,
    private readonly signupService: SignupService,
  ) {}

  @Public()
  @Throttle(RATE_LIMITS.login)
  @Post('login')
  @HttpCode(200)
  async login(
    @Body(new ZodValidationPipe(loginSchema)) body: LoginInput,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SessionInfo> {
    const { session, tokens } = await this.auth.login(body);
    setSessionCookies(res, tokens, this.env);
    return session;
  }

  @Public()
  @Throttle(RATE_LIMITS.login)
  @Post('sign-up')
  @HttpCode(201)
  async signUp(
    @Body(new ZodValidationPipe(signupSchema)) body: SignupInput,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SessionInfo> {
    const { session, tokens } = await this.signupService.signUp(body);
    setSessionCookies(res, tokens, this.env);
    return session;
  }

  @Roles(UserRole.ADVISER)
  @AllowInactive()
  @Put('attestation')
  @HttpCode(204)
  async attachAttestation(
    @CurrentUser() principal: AuthPrincipal,
    @Body(new ZodValidationPipe(z.object({ fileId: z.number().int().positive() })))
    body: { fileId: number },
  ): Promise<void> {
    await this.signupService.attachAttestation(principal, body.fileId);
  }

  @Roles(UserRole.ADVISER)
  @AllowInactive()
  @Get('status')
  async status(@CurrentUser() principal: AuthPrincipal): Promise<AccountStatusView> {
    return this.signupService.status(principal.userId);
  }

  @Public()
  @Post('refresh')
  @HttpCode(204)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    const tokens = await this.auth.refresh(readCookie(req, REFRESH_COOKIE));
    if (tokens) setSessionCookies(res, tokens, this.env);
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.auth.logout(readCookie(req, REFRESH_COOKIE));
    clearSessionCookies(res);
  }

  @Public()
  @Throttle(RATE_LIMITS.resetRequest)
  @Post('password-reset/request')
  @HttpCode(204)
  async requestReset(
    @Body(new ZodValidationPipe(passwordResetRequestSchema)) body: { email: string },
  ): Promise<void> {
    await this.reset.request(body.email);
  }

  @Public()
  @Throttle(RATE_LIMITS.resetConfirm)
  @Post('password-reset/confirm')
  @HttpCode(204)
  async confirmReset(
    @Body(new ZodValidationPipe(passwordResetSchema)) body: PasswordResetInput,
  ): Promise<void> {
    await this.reset.confirm(body);
  }

  @Roles(UserRole.ADVISER, UserRole.ADMIN)
  @AllowInactive()
  @Get('me')
  me(@CurrentUser() principal: AuthPrincipal): Promise<SessionInfo> {
    return this.auth.me(principal.userId);
  }

  @Roles(UserRole.ADVISER, UserRole.ADMIN)
  @Patch('me')
  updateAccount(
    @CurrentUser() principal: AuthPrincipal,
    @Body(new ZodValidationPipe(accountProfileUpdateSchema)) body: AccountProfileUpdateInput,
  ): Promise<PublicUser> {
    return this.auth.updateAccount(principal.userId, body);
  }

  @Roles(UserRole.ADVISER, UserRole.ADMIN)
  @Post('change-password')
  @HttpCode(204)
  async changePassword(
    @CurrentUser() principal: AuthPrincipal,
    @Body(new ZodValidationPipe(changePasswordSchema)) body: ChangePasswordInput,
  ): Promise<void> {
    await this.auth.changePassword(principal.userId, body);
  }
}

function readCookie(req: Request, name: string): string | undefined {
  const value: unknown = (req.cookies as Record<string, unknown> | undefined)?.[name];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}
