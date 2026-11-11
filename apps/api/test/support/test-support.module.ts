import { Controller, Get, Module, Post } from '@nestjs/common';
import { type AuthPrincipal, UserRole } from '@oriachad/shared';
import {
  AdviserScoped,
  AllowInactive,
  CurrentUser,
  Public,
  Roles,
  Scope,
} from '../../src/access/decorators';
import type { OwnerScope } from '../../src/access/scope';

/** One handler per access decorator. Mounted by the test harness only, never in production. */
@Controller('test')
export class TestAccessController {
  @Public()
  @Get('public')
  public(): { ok: true } {
    return { ok: true };
  }

  @Public()
  @Post('public')
  publicPost(): { ok: true } {
    return { ok: true };
  }

  @Roles(UserRole.ADMIN)
  @Get('admin')
  admin(@CurrentUser() p: AuthPrincipal): { userId: number } {
    return { userId: p.userId };
  }

  @Roles(UserRole.ADVISER, UserRole.ADMIN)
  @AllowInactive()
  @Get('inactive-ok')
  inactiveOk(@CurrentUser() p: AuthPrincipal): { status: string } {
    return { status: p.status };
  }

  @AdviserScoped()
  @Get('scoped')
  scoped(@Scope() scope: OwnerScope): OwnerScope {
    return scope;
  }

  @AdviserScoped()
  @Post('scoped')
  scopedPost(@Scope() scope: OwnerScope): OwnerScope {
    return scope;
  }

  @Public()
  @Post('boom')
  boom(): never {
    throw new Error('test explosion');
  }
}

@Module({ controllers: [TestAccessController] })
export class TestSupportModule {}
