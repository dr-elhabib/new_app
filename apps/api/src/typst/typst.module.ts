import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module';
import { ProfileModule } from '../profile/profile.module';
import { TypstController } from './typst.controller';
import { TypstRenderer } from './typst-renderer';
import { TypstService } from './typst.service';

/** One Typst compiler worker for the whole API; import this module where reports are rendered. */
@Module({
  imports: [AccessModule, ProfileModule],
  controllers: [TypstController],
  providers: [TypstRenderer, TypstService],
  exports: [TypstRenderer, TypstService],
})
export class TypstModule {}
