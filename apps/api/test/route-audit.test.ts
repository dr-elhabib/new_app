import { Controller, Get, Module } from '@nestjs/common';
import { DiscoveryModule, DiscoveryService, MetadataScanner, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { describe, expect, it } from 'vitest';
import { ACCESS_KEYS, Public, SCOPED_KEY, ROLES_KEY } from '../src/access/decorators';
import { AppModule } from '../src/app.module';
import { TestSupportModule } from './support/test-support.module';

/** Every handler must declare exactly one access rule: @Public, @Roles or @AdviserScoped. */
async function auditRoutes(imports: unknown[]): Promise<string[]> {
  const ref = await Test.createTestingModule({
    imports: [...(imports as never[]), DiscoveryModule],
  }).compile();
  const discovery = ref.get(DiscoveryService);
  const scanner = ref.get(MetadataScanner);
  const reflector = ref.get(Reflector);
  const offenders: string[] = [];

  for (const wrapper of discovery.getControllers()) {
    const instance = wrapper.instance as Record<string, unknown> | undefined;
    if (!instance) continue;
    const proto = Object.getPrototypeOf(instance) as object;
    for (const name of scanner.getAllMethodNames(proto)) {
      const handler = (proto as Record<string, unknown>)[name] as () => unknown;
      const targets = [handler, wrapper.metatype as () => unknown];
      const present = ACCESS_KEYS.filter(
        (k) => reflector.getAllAndOverride<unknown>(k, targets) !== undefined,
      );
      // @AdviserScoped sets ROLES too; count it as one rule.
      const rules = present.includes(SCOPED_KEY)
        ? present.filter((k) => k !== ROLES_KEY)
        : present;
      if (rules.length !== 1) offenders.push(`${wrapper.name}.${name} [${rules.join(',')}]`);
    }
  }
  await ref.close();
  return offenders;
}

describe('route audit', () => {
  it('every route of the app declares exactly one access rule', async () => {
    expect(await auditRoutes([AppModule, TestSupportModule])).toEqual([]);
  });

  it('catches an undecorated handler', async () => {
    @Controller('leaky')
    class LeakyController {
      @Get()
      open(): string {
        return 'oops';
      }
      @Public()
      @Get('fine')
      fine(): string {
        return 'ok';
      }
    }
    @Module({ controllers: [LeakyController] })
    class LeakyModule {}
    expect(await auditRoutes([LeakyModule])).toEqual(['LeakyController.open []']);
  });
});
