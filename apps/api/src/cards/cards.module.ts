import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module';
import { CommonModule } from '../common/common.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { CARD_DISTRIBUTOR } from '../admin/reference-cards.service';
import { CardsController } from './cards.controller';
import { TechnicalCardsRepository } from './technical-cards.repository';
import { TechnicalCardsService } from './technical-cards.service';

@Module({
  imports: [AccessModule, CommonModule, NotificationsModule],
  controllers: [CardsController],
  providers: [
    TechnicalCardsRepository,
    TechnicalCardsService,
    {
      provide: CARD_DISTRIBUTOR,
      useExisting: TechnicalCardsService,
    },
  ],
  exports: [TechnicalCardsRepository, TechnicalCardsService, CARD_DISTRIBUTOR],
})
export class CardsModule {}
