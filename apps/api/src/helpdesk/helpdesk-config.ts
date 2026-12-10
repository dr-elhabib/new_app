import { Injectable } from '@nestjs/common';
import type { CaptureLevel } from '@oriachad/shared';
import { loadEnv } from '../config/env';

@Injectable()
export class HelpdeskConfig {
  get captureLevel(): CaptureLevel {
    return loadEnv().HELPDESK_CAPTURE_LEVEL;
  }
}
