import { Injectable } from '@nestjs/common';
import { EventEmitter } from 'node:events';
import type { DomainEventName, DomainEventPayloadMap } from './events.types';

@Injectable()
export class AppEvents extends EventEmitter {
  async emitAsync(event: string, ...args: unknown[]): Promise<void> {
    const listeners = this.rawListeners(event);
    for (const listener of listeners) {
      await (listener as (...a: unknown[]) => Promise<void> | void)(...args);
    }
  }

  /** Emits a typed domain event declared in `DomainEvent` to async/sync listeners. */
  emitDomain<K extends DomainEventName>(event: K, payload: DomainEventPayloadMap[K]): Promise<void> {
    return this.emitAsync(event, payload);
  }

  /** Subscribes to a typed domain event emitted via `DomainEvent`. */
  onDomain<K extends DomainEventName>(
    event: K,
    listener: (payload: DomainEventPayloadMap[K]) => Promise<void> | void,
  ): this {
    return this.on(event, listener);
  }
}
