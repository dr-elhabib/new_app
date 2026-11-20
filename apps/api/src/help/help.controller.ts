import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  type AboutInfo,
  type HelpArticleInput,
  helpArticleInputSchema,
  type HelpArticleView,
  UserRole,
} from '@oriachad/shared';
import { AllowInactive, Public, Roles } from '../access/decorators';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { HelpService } from './help.service';

@Controller('help')
@Roles(UserRole.ADVISER, UserRole.ADMIN)
@AllowInactive()
export class HelpController {
  constructor(private readonly help: HelpService) {}

  @Get()
  byScreenKey(@Query('screenKey') screenKey = ''): Promise<HelpArticleView> {
    return this.help.byScreenKey(screenKey);
  }

  @Get('search')
  search(
    @Query('q') q = '',
    @Query('category') category?: string,
  ): Promise<HelpArticleView[]> {
    return this.help.search(q, category);
  }

  /** The whole help centre, for browsing by category. */
  @Get('all')
  all(@Query('category') category?: string): Promise<HelpArticleView[]> {
    return this.help.list(category);
  }
}

@Controller('admin/help')
@Roles(UserRole.ADMIN)
export class AdminHelpController {
  constructor(private readonly help: HelpService) {}

  @Get()
  list(
    @Query('q') q?: string,
    @Query('type') type?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: 'asc' | 'desc',
  ): Promise<HelpArticleView[]> {
    return this.help.adminList(q, type, sortBy, sortOrder);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body(new ZodValidationPipe(helpArticleInputSchema)) body: HelpArticleInput): Promise<HelpArticleView> {
    return this.help.create(body);
  }

  @Put(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(helpArticleInputSchema)) body: HelpArticleInput,
  ): Promise<HelpArticleView> {
    return this.help.update(id, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.help.remove(id);
  }
}

@Controller('about')
export class AboutController {
  constructor(private readonly help: HelpService) {}

  @Public()
  @Get()
  about(): AboutInfo {
    return this.help.about();
  }
}
