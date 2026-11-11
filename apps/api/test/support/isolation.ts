import type supertest from 'supertest';
import { expect } from 'vitest';
import type { TestApp } from './app';
import { schoolYears } from '../../src/db/schema/index';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './users';

export interface IsolationSpec {
  /** Adviser A creates the resource and returns its id. */
  create(agent: supertest.Agent): Promise<number | string>;
  /** The request that reads (or acts on) the resource. */
  read(agent: supertest.Agent, id: number | string): supertest.Test;
}

/**
 * Two advisers at the SAME school: B must not reach A's resource (404, never
 * 403, so ids reveal nothing), while A still can.
 */
export async function expectOwnerIsolation(t: TestApp, spec: IsolationSpec): Promise<void> {
  if ((await t.db.select({ id: schoolYears.id }).from(schoolYears).limit(1)).length === 0) {
    await createCurrentYear(t);
  }
  const establishmentId = await createEstablishment(t.db);
  const a = await createUser(t.db, { establishmentId });
  const b = await createUser(t.db, { establishmentId });
  const agentA = await loginAgent(t, a.user.email, a.password);
  const agentB = await loginAgent(t, b.user.email, b.password);

  const id = await spec.create(agentA);
  const asB = await spec.read(agentB, id);
  expect(asB.status, `adviser B reached A's resource: ${JSON.stringify(asB.body)}`).toBe(404);
  expect(asB.body.code).toBe('NOT_FOUND');
  const asA = await spec.read(agentA, id);
  expect(asA.status).toBeLessThan(300);
}
