import { Module } from '@nestjs/common';
import { DbModule } from '../db/db.module';
import { TypstModule } from '../typst/typst.module';
import { ReviewCardsController } from './review-cards.controller';
import { ReviewCardsRepository } from './review-cards.repository';
import { ReviewCardsService } from './review-cards.service';
import { ReviewCardsSettingsService } from './review-cards-settings.service';

@Module({
  imports: [DbModule, TypstModule],
  controllers: [ReviewCardsController],
  providers: [ReviewCardsRepository, ReviewCardsSettingsService, ReviewCardsService],
  exports: [ReviewCardsRepository, ReviewCardsSettingsService, ReviewCardsService],
})
export class ReviewCardsModule {}
