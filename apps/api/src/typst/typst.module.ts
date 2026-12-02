import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module';
import { FilesModule } from '../files/files.module';
import { ProfileModule } from '../profile/profile.module';
import { PrintLogoService } from './print-logo.service';
import { TypstController } from './typst.controller';
import { TypstRenderer } from './typst-renderer';
import { TypstService } from './typst.service';

/** One Typst compiler worker for the whole API; import this module where reports are rendered. */
@Module({
  imports: [AccessModule, FilesModule, ProfileModule],
  controllers: [TypstController],
  providers: [PrintLogoService, TypstRenderer, TypstService],
  exports: [PrintLogoService, TypstRenderer, TypstService],
})
export class TypstModule {}
