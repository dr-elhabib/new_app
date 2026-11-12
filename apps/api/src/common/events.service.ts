import { Injectable } from '@nestjs/common';
import { EventEmitter } from 'node:events';

@Injectable()
export class AppEvents extends EventEmitter {
  async emitAsync(event: string, ...args: unknown[]): Promise<void> {
    const listeners = this.rawListeners(event);
    for (const listener of listeners) {
      await (listener as (...a: unknown[]) => Promise<void> | void)(...args);
    }
  }
}

