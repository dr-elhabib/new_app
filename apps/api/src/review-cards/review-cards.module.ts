import { Module } from '@nestjs/common';
import { DbModule } from '../db/db.module';
import { ReviewCardsController } from './review-cards.controller';
import { ReviewCardsRepository } from './review-cards.repository';
import { ReviewCardsSettingsService } from './review-cards-settings.service';

@Module({
  imports: [DbModule],
  controllers: [ReviewCardsController],
  providers: [ReviewCardsRepository, ReviewCardsSettingsService],
  exports: [ReviewCardsRepository, ReviewCardsSettingsService],
})
export class ReviewCardsModule {}
