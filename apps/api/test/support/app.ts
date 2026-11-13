import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import supertest from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import type { Database } from '../../src/db/client';
import { DB } from '../../src/db/db.module';
import { loadEnv } from '../../src/config/env';
import { SchoolYearService } from '../../src/access/school-year.service';
import { resetDb } from './db';
import { TestSupportModule } from './test-support.module';

export interface TestApp {
  app: INestApplication;
  /** A fresh supertest agent (keeps cookies across its own requests). */
  http: () => supertest.Agent;
  db: Database;
  /** Empty the database and forget cached state (current school year). */
  reset(): Promise<void>;
  close(): Promise<void>;
}

/** Boot the real AppModule wired exactly like main.ts, on an emptied test database. */
export async function createTestApp(): Promise<TestApp> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule, TestSupportModule],
  }).compile();
  const app = moduleRef.createNestApplication({ logger: ['error'] });
  configureApp(app, loadEnv());
  await app.init();
  await app.listen(0);
  const db = app.get<Database>(DB);
  const reset = async () => {
    await resetDb(db);
    app.get(SchoolYearService).invalidate();
  };
  await reset();
  return {
    app,
    db,
    reset,
    // Each agent is its own client for rate limiting (x-test-client is honoured only in tests).
    http: () => supertest.agent(app.getHttpServer()).set('x-test-client', randomUUID()),
    close: () => app.close(),
  };
}
