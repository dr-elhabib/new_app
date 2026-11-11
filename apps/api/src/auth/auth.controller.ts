import { Body, Controller, Get, HttpCode, Post, Req, Res } from '@nestjs/common';
import { type AuthPrincipal, loginSchema, type LoginInput, type SessionInfo, UserRole } from '@oriachad/shared';
import type { Request, Response } from 'express';
import { AllowInactive, CurrentUser, Public, Roles } from '../access/decorators';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { loadEnv } from '../config/env';
import { AuthService } from './auth.service';
import { clearSessionCookies, REFRESH_COOKIE, setSessionCookies } from './cookies';

@Controller('auth')
export class AuthController {
  private readonly env = loadEnv();

  constructor(private readonly auth: AuthService) {}

  @Public()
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

  @Roles(UserRole.ADVISER, UserRole.ADMIN)
  @AllowInactive()
  @Get('me')
  me(@CurrentUser() principal: AuthPrincipal): Promise<SessionInfo> {
    return this.auth.me(principal.userId);
  }
}

function readCookie(req: Request, name: string): string | undefined {
  const value: unknown = (req.cookies as Record<string, unknown> | undefined)?.[name];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}
