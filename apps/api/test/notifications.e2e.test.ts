import { NotificationKind } from '@oriachad/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { NotificationsService } from '../src/notifications/notifications.service';
import { createTestApp, type TestApp } from './support/app';
import { expectOwnerIsolation } from './support/isolation';
import { createUser, loginAgent } from './support/users';

describe('notifications', () => {
  let t: TestApp;
  let notificationsService: NotificationsService;

  beforeAll(async () => {
    t = await createTestApp();
    notificationsService = t.app.get(NotificationsService);
  });

  afterAll(async () => {
    await t.close();
  });

  beforeEach(async () => {
    await t.reset();
  });

  it('notify → unread-count 1 → read → 0', async () => {
    const { user, password } = await createUser(t.db);
    const agent = await loginAgent(t, user.email, password);

    // Initial count: 0
    const res0 = await agent.get('/api/notifications/unread-count');
    expect(res0.status).toBe(200);
    expect(res0.body.count).toBe(0);

    // Send a notification
    await notificationsService.notify(user.id, NotificationKind.RUN_SUCCEEDED, { runId: 42 });

    // Count is now 1
    const res1 = await agent.get('/api/notifications/unread-count');
    expect(res1.body.count).toBe(1);

    // List notifications
    const listRes = await agent.get('/api/notifications?unread=1');
    expect(listRes.status).toBe(200);
    expect(listRes.body).toHaveLength(1);
    expect(listRes.body[0].kind).toBe(NotificationKind.RUN_SUCCEEDED);

    const notifId = listRes.body[0].id;

    // Mark as read
    const readRes = await agent.post(`/api/notifications/${notifId}/read`).set('x-oriachad', '1');
    expect(readRes.status).toBe(204);

    // Count is now 0
    const res2 = await agent.get('/api/notifications/unread-count');
    expect(res2.body.count).toBe(0);
  });

  it('read-all works', async () => {
    const { user, password } = await createUser(t.db);
    const agent = await loginAgent(t, user.email, password);

    await notificationsService.notify(user.id, NotificationKind.RUN_SUCCEEDED);
    await notificationsService.notify(user.id, NotificationKind.RUN_FAILED);

    const countBefore = await agent.get('/api/notifications/unread-count');
    expect(countBefore.body.count).toBe(2);

    const markAllRes = await agent.post('/api/notifications/read-all').set('x-oriachad', '1');
    expect(markAllRes.status).toBe(204);

    const countAfter = await agent.get('/api/notifications/unread-count');
    expect(countAfter.body.count).toBe(0);
  });

  it('expectOwnerIsolation on POST /:id/read (adviser B → 404)', async () => {
    await expectOwnerIsolation(t, {
      async create(agent) {
        // Find the user id of agent
        const me = await agent.get('/api/auth/me');
        await notificationsService.notify(me.body.user.id, NotificationKind.RUN_SUCCEEDED);
        const list = await agent.get('/api/notifications');
        return list.body[0].id;
      },
      read(agent, id) {
        return agent.post(`/api/notifications/${id}/read`).set('x-oriachad', '1');
      },
    });
  });

  it('rejects invalid query params on GET /notifications and supports CARD_UPDATE_AVAILABLE', async () => {
    const { user, password } = await createUser(t.db);
    const agent = await loginAgent(t, user.email, password);

    expect((await agent.get('/api/notifications?limit=101')).status).toBe(400);
    expect((await agent.get('/api/notifications?limit=abc')).status).toBe(400);
    expect((await agent.get('/api/notifications?unread=yes')).status).toBe(400);

    await notificationsService.notify(user.id, NotificationKind.CARD_UPDATE_AVAILABLE, {
      referenceCardId: 7,
      version: 2,
    });
    const listRes = await agent.get('/api/notifications');
    expect(listRes.status).toBe(200);
    expect(listRes.body).toHaveLength(1);
    expect(listRes.body[0].kind).toBe(NotificationKind.CARD_UPDATE_AVAILABLE);
  });
});
