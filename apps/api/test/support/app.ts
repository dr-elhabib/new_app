import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import supertest from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import type { Database } from '../../src/db/client';
import { DB } from '../../src/db/db.module';
import { loadEnv } from '../../src/config/env';
import { resetDb } from './db';

export interface TestApp {
  app: INestApplication;
  /** A fresh supertest agent (keeps cookies across its own requests). */
  http: () => supertest.Agent;
  db: Database;
  close(): Promise<void>;
}

/** Boot the real AppModule wired exactly like main.ts, on an emptied test database. */
export async function createTestApp(): Promise<TestApp> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication({ logger: ['error'] });
  configureApp(app, loadEnv());
  await app.init();
  const db = app.get<Database>(DB);
  await resetDb(db);
  return {
    app,
    db,
    http: () => supertest.agent(app.getHttpServer()),
    close: () => app.close(),
  };
}
