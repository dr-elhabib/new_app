import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  HELPDESK_SUPPORT_SIGNATURE_AR,
  type HelpdeskAdminChatListItemView,
  type HelpdeskChatView,
  UserRole,
} from '@oriachad/shared';
import { helpdeskChats } from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';
import { createUser, loginAgent } from './support/users';

describe('helpdesk chat (e2e)', () => {
  let ctx: TestApp;

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  afterAll(async () => {
    await ctx.close();
  });

  beforeEach(async () => {
    await ctx.reset();
  });

  it('first adviser message creates the chat and stores helpScreenKey', async () => {
    const adviser = await createUser(ctx.db);
    const agent = await loginAgent(ctx, adviser.user.email, adviser.password);

    const msg = await agent
      .post('/api/helpdesk/chat/messages')
      .set('x-oriachad', '1')
      .send({ body: 'كيف أستورد النقاط؟', helpScreenKey: 'grades.import' })
      .expect(201);
    expect(msg.body.helpScreenKey).toBe('grades.import');

    const chat = await agent.get('/api/helpdesk/chat').expect(200);
    expect((chat.body as HelpdeskChatView).messages).toHaveLength(1);
  });

  it('two concurrent first messages create one chat', async () => {
    const adviser = await createUser(ctx.db);
    const agent = await loginAgent(ctx, adviser.user.email, adviser.password);

    await Promise.all([
      agent.post('/api/helpdesk/chat/messages').set('x-oriachad', '1').send({ body: 'سؤال 1' }),
      agent.post('/api/helpdesk/chat/messages').set('x-oriachad', '1').send({ body: 'سؤال 2' }),
    ]);

    const rows = await ctx.db.select().from(helpdeskChats);
    expect(rows).toHaveLength(1);
    const chat = await agent.get('/api/helpdesk/chat').expect(200);
    expect((chat.body as HelpdeskChatView).messages).toHaveLength(2);
  });

  it('admin list shows unread until admin opens it; support reply signed «فريق الدعم» for adviser', async () => {
    const admin = await createUser(ctx.db, { role: UserRole.ADMIN, schoolType: null });
    const adviser = await createUser(ctx.db);
    const advAgent = await loginAgent(ctx, adviser.user.email, adviser.password);
    const admAgent = await loginAgent(ctx, admin.user.email, admin.password);

    await advAgent
      .post('/api/helpdesk/chat/messages')
      .set('x-oriachad', '1')
      .send({ body: 'مرحبا' })
      .expect(201);

    const list1 = await admAgent.get('/api/admin/helpdesk/chats').expect(200);
    expect((list1.body as HelpdeskAdminChatListItemView[])[0]!.unread).toBe(true);

    await admAgent.get(`/api/admin/helpdesk/chats/${adviser.user.id}`).expect(200);

    const list2 = await admAgent.get('/api/admin/helpdesk/chats').expect(200);
    expect((list2.body as HelpdeskAdminChatListItemView[])[0]!.unread).toBe(false);

    await admAgent
      .post(`/api/admin/helpdesk/chats/${adviser.user.id}/messages`)
      .set('x-oriachad', '1')
      .send({ body: 'أهلاً بك' })
      .expect(201);

    const advChat = await advAgent.get('/api/helpdesk/chat').expect(200);
    const supportMsg = (advChat.body as HelpdeskChatView).messages[1]!;
    expect(supportMsg.author).toBe('SUPPORT');
    expect(supportMsg.authorName).toBe(HELPDESK_SUPPORT_SIGNATURE_AR);
  });

  it("isolation: adviser B never sees A's messages", async () => {
    const a = await createUser(ctx.db);
    const b = await createUser(ctx.db);
    const agentA = await loginAgent(ctx, a.user.email, a.password);
    const agentB = await loginAgent(ctx, b.user.email, b.password);

    await agentA
      .post('/api/helpdesk/chat/messages')
      .set('x-oriachad', '1')
      .send({ body: 'سرّ' })
      .expect(201);

    const chatB = await agentB.get('/api/helpdesk/chat').expect(200);
    expect((chatB.body as HelpdeskChatView).messages).toEqual([]);
  });

  it('admin GET for an adviser with no chat returns 404', async () => {
    const admin = await createUser(ctx.db, { role: UserRole.ADMIN, schoolType: null });
    const adviser = await createUser(ctx.db);
    const admAgent = await loginAgent(ctx, admin.user.email, admin.password);

    await admAgent.get(`/api/admin/helpdesk/chats/${adviser.user.id}`).expect(404);
  });
});
