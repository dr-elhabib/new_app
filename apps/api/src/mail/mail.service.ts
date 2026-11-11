import { Injectable, Logger } from '@nestjs/common';
import { loadEnv } from '../config/env';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

/**
 * Outgoing mail. `console` logs (development), `memory` keeps messages in
 * `outbox` (tests). `smtp` arrives with sign-up emails in P2a.
 */
@Injectable()
export class MailService {
  private readonly env = loadEnv();
  private readonly logger = new Logger('Mail');
  readonly outbox: MailMessage[] = [];

  async send(msg: MailMessage): Promise<void> {
    switch (this.env.MAIL_TRANSPORT) {
      case 'memory':
        this.outbox.push(msg);
        return;
      case 'console':
        this.logger.log(`to=${msg.to} subject=${msg.subject}\n${msg.text}`);
        return;
      case 'smtp':
        throw new Error('SMTP mail transport is not configured yet (planned for P2a)');
    }
  }
}
