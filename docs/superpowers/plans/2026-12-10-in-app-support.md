# In-app Support (Helpdesk) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Advisers report problems from inside the app (automatic screenshot + automatic JSON state snapshot, one thread per problem) and chat with the support team from the help panel; admins answer both from the admin area.

**Architecture:** One new API module `helpdesk` (adviser + admin controllers, services, repositories, two jobs) over five new tables; one shared contract file plus pure shared domain functions (redaction, capture level, fact extraction, status transitions) used by both the browser and the server; in the web app, always-on recorders hooked into `apiFetch`, a DOM-to-image screenshot, a `helpdeskService`, and adviser/admin pages. New messages arrive by polling.

**Tech Stack:** NestJS 10 + Drizzle + pg-boss + Zod (api), Next.js 15 / React 19 (web), `@oriachad/shared`, Vitest + supertest, new web dependency `modern-screenshot`.

**Spec:** `docs/superpowers/specs/2026-12-10-in-app-support-design.md`

## Global Constraints

- Read and obey `AGENTS.md`, `.claude/skills/clean-code-backend/SKILL.md` (api), `.claude/skills/clean-code-frontend/SKILL.md` (web); both for `packages/shared`.
- **Naming:** the feature is called **helpdesk** in code (`helpdesk` module, `/helpdesk` routes, `Helpdesk*` types). The spec's `/support/...` paths become `/helpdesk/...`, because `supports` / `SUPPORT_ACCEPTED` already mean pedagogical supports in casework.
- Changed `packages/shared`? Run `pnpm --filter @oriachad/shared build` before checking `web` or `api`.
- Every task ends green on its package's `typecheck && lint && test` (commands in AGENTS.md §3). No new suppressions, no `as any`, no `.skip`.
- **Commit only if the user asked for commits** (AGENTS.md §5). Where a step says "Checkpoint", run the checks; commit only with permission.
- Capture level: env `HELPDESK_CAPTURE_LEVEL=FULL|TECHNICAL`, default `FULL`. It governs **only the JSON snapshot**; the screenshot is identical at both levels.
- Secrets never stored at any level: keys matching `/password|token|secret|otp|cookie|authorization/i` → `"[redacted]"`; no bodies for paths starting `/auth/`; no headers, no cookies.
- Limits: subject 1–120 chars; report description 1–5000; report message 1–5000; chat message 1–2000; ≤ 3 images per report message (PNG/JPEG); request log keeps last **30**; error log last **20**; each body truncated to **100 000** bytes; snapshot ≤ **5 000 000** bytes (drop oldest requests first, set `truncated: true`); screenshot JPEG, longest side ≤ **1920** px, quality 0.8; screenshot timeout **5 s**.
- Status: new report `OPEN`; support message → `ANSWERED`; adviser message → `OPEN`; solve (admin or owning adviser) → `SOLVED`, sets `solvedAt`; adviser message on `SOLVED` or archived → `OPEN` and `archivedAt = null`.
- Archive: daily job archives `SOLVED` reports whose `solvedAt` ≤ now − **90 days**. Nothing is ever deleted. No cleanup when the level switches.
- Polling: open thread/chat every **5 s** (`?after=<lastId>`), inbox lists every **30 s**, only while `document.visibilityState === 'visible'`. The default throttle (120 req/min) covers this; no exemption.
- Email: adviser only, when a support message is still unread **1 h** after it was sent; job every **15 min**; one email per message (`emailedAt`), at most one per thread per hour.
- Advisers see support messages signed **«فريق الدعم»**; admins see the writing admin's name.
- Admin read state is shared (one `adminLastReadAt` per report/chat).
- Admin opening a report's screenshot/snapshot/reply image writes an audit record `HELPDESK_FILE_ACCESSED`.
- "Make dev-todo" links back to the report and copies **no files**.
- All UI copy Arabic, RTL, logical properties; every data surface has loading / empty / error states.
- The working tree already has uncommitted changes (incl. `apps/api/src/db/migrations/meta/_journal.json`, `apps/api/src/db/schema/index.ts`). Before Task 3, run `git status`; if those files changed in the last few minutes and not by you, stop and ask (AGENTS.md §2.4). Generate the migration on top of the existing journal; never hand-edit or reset it.

## Review Focus

1. **Another adviser's ids** — adviser B requesting A's report, messages, solve, or file id must get `404`, including a file id that belongs to A's report but is passed to B's report route. → Task 5 test `isolation: adviser B cannot reach adviser A's report or its files`.
2. **TECHNICAL level with a client that still sends bodies** (old cached web bundle) — the server must strip them anyway. → Task 5 test `TECHNICAL strips bodies the client sent`.
3. **Screenshot capture fails or hangs** (huge page, broken image, slow device) — the report must still open with the fallback image picker within ~5 s. → Task 10 test `falls back to manual picker when capture rejects or times out`.
4. **A secret inside a response body** (e.g. a `/profile` response with `resetToken`, a nested `password`) must never reach storage, at FULL. → Task 2 test `redacts nested secret keys in arrays and objects`.
5. **Adviser replies to an archived report** — it must come back to OPEN and leave the archive in both inboxes. → Task 5 test `adviser reply on archived report reopens and unarchives`.

---

## File Structure

**packages/shared**
- `src/schemas/helpdesk.ts` (new) — enums, Zod schemas, view types. Exported from `src/index.ts`.
- `src/domain/helpdesk/snapshot.ts` (new) — `redactSecrets`, `applyCaptureLevel`, `capSnapshotSize`, `extractReportFacts`.
- `src/domain/helpdesk/status.ts` (new) — `nextReportStatus`.
- `src/domain/enums.ts` — `MIME.JSON`, `FileKind.HELPDESK_SCREENSHOT`, `FileKind.HELPDESK_SNAPSHOT`.
- `src/notifications.ts` — five new kinds, Arabic text, hrefs.
- `src/menu.ts`, `src/help-keys.ts` — new routes.

**apps/api**
- `src/db/schema/helpdesk.ts` (new), `src/db/schema/enums.ts`, `src/db/schema/index.ts`, generated migration.
- `src/files/sniff.ts` — JSON detection.
- `src/common/app-version.ts` (new) — `loadAppVersion()` moved out of `help/help.service.ts`.
- `src/helpdesk/` (new): `helpdesk.module.ts`, `helpdesk-config.ts`, `reports.repository.ts`, `reports.service.ts`, `reports.controller.ts`, `admin-reports.controller.ts`, `chat.repository.ts`, `chat.service.ts`, `chat.controller.ts`, `admin-chat.controller.ts`, `helpdesk-files.service.ts`, `helpdesk.jobs.ts`, plus unit tests beside them.
- `test/helpdesk-reports.e2e.test.ts`, `test/helpdesk-admin.e2e.test.ts`, `test/helpdesk-chat.e2e.test.ts`, `test/helpdesk-jobs.e2e.test.ts` (new).
- `src/db/seeds/help.ts` — articles for the new screens.

**apps/web**
- `src/lib/helpdesk/request-log.ts`, `error-log.ts`, `snapshot.ts`, `capture-screenshot.ts` (new) + tests.
- `src/lib/api.ts` — one hook call into the request log.
- `src/services/helpdesk.service.ts`, `src/services/admin-helpdesk.service.ts` (new).
- `src/hooks/use-polling.ts` (new) — visibility-aware interval.
- `src/components/helpdesk/` (new): `ReportProblemButton.tsx`, `ReportDialog.tsx`, `ThreadView.tsx`, `MessageComposer.tsx`, `ChatPanel.tsx`, `JsonViewer.tsx`, `StatusBadge.tsx`.
- `src/app/(app)/helpdesk/page.tsx`, `src/app/(app)/helpdesk/[id]/page.tsx` (new).
- `src/app/(admin)/admin/helpdesk/reports/page.tsx`, `.../reports/[id]/page.tsx`, `.../chats/page.tsx`, `.../chats/[adviserId]/page.tsx` (new).
- `src/components/shell/AppShell.tsx`, `AdminShell.tsx`, `src/components/help/HelpButton.tsx`, `src/app/(authenticated)/help/page.tsx` — entry points.

---

### Task 1: Shared contract — enums, schemas, views, file kinds, notifications, menu

**Files:**
- Create: `packages/shared/src/schemas/helpdesk.ts`, `packages/shared/src/schemas/helpdesk.test.ts`
- Modify: `packages/shared/src/domain/enums.ts:131-153`, `packages/shared/src/notifications.ts`, `packages/shared/src/notifications.test.ts`, `packages/shared/src/menu.ts`, `packages/shared/src/help-keys.ts`, `packages/shared/src/index.ts`

**Interfaces — Produces** (all exported from `@oriachad/shared`):
```ts
export const HelpdeskReportStatus = { OPEN: 'OPEN', ANSWERED: 'ANSWERED', SOLVED: 'SOLVED' } as const;
export type HelpdeskReportStatus = (typeof HelpdeskReportStatus)[keyof typeof HelpdeskReportStatus];
export const CaptureLevel = { FULL: 'FULL', TECHNICAL: 'TECHNICAL' } as const;
export type CaptureLevel = (typeof CaptureLevel)[keyof typeof CaptureLevel];
export const HELPDESK_SUPPORT_SIGNATURE_AR = 'فريق الدعم';

export const helpdeskSnapshotSchema: z.ZodType<HelpdeskSnapshot>; // shape = spec §6 JSON, schemaVersion: z.literal(1)
export interface HelpdeskRequestEntry { at: string; method: string; path: string; status: number | null;
  durationMs: number; errorCode: string | null; requestId: string | null; requestBody?: unknown; responseBody?: unknown }
export interface HelpdeskErrorEntry { at: string; kind: 'uncaught' | 'rejection' | 'console'; message: string; stack: string | null }
export interface HelpdeskSnapshot { schemaVersion: 1; captureLevel: CaptureLevel; capturedAt: string;
  app: { version: string | null }; user: { id: number; role: string; establishmentId: number | null; schoolType: string | null };
  context: { url: string; route: string | null; helpScreenKey: string | null; selectedSchoolYearId: number | null; online: boolean };
  environment: { userAgent: string; language: string; timeZone: string; viewport: { w: number; h: number; dpr: number } };
  requests: HelpdeskRequestEntry[]; errors: HelpdeskErrorEntry[]; offline: { pendingCasework: number }; truncated: boolean }

export const helpdeskReportCreateSchema;      // { subject: trim 1..120, description: trim 1..5000 } → HelpdeskReportCreateInput
export const helpdeskMessageCreateSchema;     // { body: trim 1..5000 } → HelpdeskMessageCreateInput
export const helpdeskChatMessageCreateSchema; // { body: trim 1..2000, helpScreenKey: string max 100 nullable optional } → HelpdeskChatMessageCreateInput
export const helpdeskAfterQuerySchema;        // { after: coerce int >= 0, default 0 } → HelpdeskAfterQueryInput
export const helpdeskReportListQuerySchema;   // { archived: z.enum(['0','1']).default('0').transform(v => v === '1') } → HelpdeskReportListQueryInput
export const helpdeskAdminReportListQuerySchema; // list query + { status?: HelpdeskReportStatus, adviserId?: coerce int, route?: string max 200,
                                                 //   errorCode?: string max 40, appVersion?: string max 40, q?: string max 120,
                                                 //   page: coerce int >=1 default 1, pageSize: coerce int 1..100 default 25 }

export type HelpdeskAuthor = 'ADVISER' | 'SUPPORT';
export interface HelpdeskConfigView { captureLevel: CaptureLevel }
export interface HelpdeskMessageView { id: number; body: string; createdAt: string; author: HelpdeskAuthor; authorName: string; fileIds: number[] }
export interface HelpdeskReportListItemView { id: number; subject: string; status: HelpdeskReportStatus; lastMessageAt: string;
  unread: boolean; archived: boolean; adviser: { id: number; fullName: string; establishmentName: string | null } | null }
export interface HelpdeskReportListResponse { items: HelpdeskReportListItemView[]; total: number }
export interface HelpdeskReportDetailView extends HelpdeskReportListItemView { description: string; createdAt: string;
  captureLevel: CaptureLevel; route: string | null; helpScreenKey: string | null; appVersion: string; errorCodes: string[];
  screenshotFileId: number | null; snapshotFileId: number; devTodoId: number | null; solvedAt: string | null;
  messages: HelpdeskMessageView[] }
export interface HelpdeskChatMessageView { id: number; body: string; createdAt: string; author: HelpdeskAuthor; authorName: string; helpScreenKey: string | null }
export interface HelpdeskChatView { messages: HelpdeskChatMessageView[] }
export interface HelpdeskAdminChatListItemView { adviserId: number; adviserName: string; establishmentName: string | null;
  lastMessageAt: string; lastMessagePreview: string; unread: boolean }

// enums.ts
MIME.JSON = 'application/json'; FileKind.HELPDESK_SCREENSHOT; FileKind.HELPDESK_SNAPSHOT
ALLOWED_MIME_BY_KIND[HELPDESK_SCREENSHOT] = [PNG, JPEG]; [HELPDESK_SNAPSHOT] = [JSON]
// notifications.ts
NotificationKind.HELPDESK_REPORT_REPLY | HELPDESK_CHAT_REPLY | HELPDESK_REPORT_NEW | HELPDESK_REPORT_ADVISER_REPLY | HELPDESK_CHAT_NEW_MESSAGE
```
`authorName` is `HELPDESK_SUPPORT_SIGNATURE_AR` for support messages on the adviser side, the admin's `fullName` on the admin side, the adviser's `fullName` for adviser messages.

- [ ] **Step 1: Write failing tests** in `schemas/helpdesk.test.ts`:
  - `report create trims and bounds subject` — `''` fails, 121 chars fails, `'  x '` parses to `'x'`.
  - `chat message rejects 2001 chars`.
  - `list query maps archived '1' to true and defaults to false`.
  - `snapshot schema accepts the spec example and rejects schemaVersion 2`.
  In `notifications.test.ts`: `helpdesk kinds have Arabic text and hrefs` — `notificationTargetHref(HELPDESK_REPORT_REPLY, {reportId: 5})` → `'/helpdesk/5'`; `HELPDESK_CHAT_REPLY` → `'/help#support-chat'`; `HELPDESK_REPORT_NEW` / `HELPDESK_REPORT_ADVISER_REPLY` with `{reportId: 5}` → `'/admin/helpdesk/reports/5'`; `HELPDESK_CHAT_NEW_MESSAGE` with `{adviserId: 9}` → `'/admin/helpdesk/chats/9'`.
- [ ] **Step 2: Run** `pnpm --filter @oriachad/shared test` — expected FAIL (module not found).
- [ ] **Step 3: Implement** the interfaces above. Arabic texts: report reply «ردّ فريق الدعم على بلاغك»; chat reply «رسالة جديدة من فريق الدعم»; report new «بلاغ جديد عن مشكلة»; adviser reply «ردّ جديد على بلاغ»; chat new «رسالة جديدة في محادثة الدعم». Menu: adviser key `helpdesk` → `/helpdesk` label «بلاغاتي» in the `support` group; admin keys `helpdesk-reports` → `/admin/helpdesk/reports` «البلاغات», `helpdesk-chats` → `/admin/helpdesk/chats` «محادثات الدعم». `HELP_SCREENS`: `/helpdesk` → `helpdesk.list`, `/helpdesk/[id]` → `helpdesk.detail`, `/admin/helpdesk/reports` → `admin.helpdesk.reports`, `/admin/helpdesk/reports/[id]` → `admin.helpdesk.report`, `/admin/helpdesk/chats` → `admin.helpdesk.chats`, `/admin/helpdesk/chats/[adviserId]` → `admin.helpdesk.chat`.
- [ ] **Step 4: Run** `pnpm --filter @oriachad/shared typecheck && pnpm --filter @oriachad/shared lint && pnpm --filter @oriachad/shared test` — PASS (fix `menu.test.ts` / `help-keys.test.ts` expectations only where they enumerate routes).
- [ ] **Step 5: Checkpoint** — `pnpm --filter @oriachad/shared build`.

---

### Task 2: Shared domain — redaction, capture level, size cap, facts, status

**Files:**
- Create: `packages/shared/src/domain/helpdesk/snapshot.ts`, `snapshot.test.ts`, `status.ts`, `status.test.ts`; export from `src/index.ts`.

**Interfaces — Consumes:** Task 1 types. **Produces:**
```ts
export const HELPDESK_LIMITS = { requests: 30, errors: 20, bodyBytes: 100_000, snapshotBytes: 5_000_000 } as const;
export function redactSecrets<T>(value: T): T;                       // deep copy, secret keys → '[redacted]'
export function applyCaptureLevel(s: HelpdeskSnapshot, level: CaptureLevel): HelpdeskSnapshot;
export function capSnapshotSize(s: HelpdeskSnapshot, limits?: typeof HELPDESK_LIMITS): HelpdeskSnapshot;
export function extractReportFacts(s: HelpdeskSnapshot): { route: string | null; helpScreenKey: string | null; errorCodes: string[] };
export type HelpdeskStatusEvent = 'ADVISER_MESSAGE' | 'SUPPORT_MESSAGE' | 'SOLVE';
export function nextReportStatus(current: HelpdeskReportStatus, event: HelpdeskStatusEvent): HelpdeskReportStatus;
```
`applyCaptureLevel` always: sets `captureLevel = level`, removes both bodies of entries whose path starts with `/auth/`, runs `redactSecrets` on remaining bodies. TECHNICAL additionally: removes `requestBody`/`responseBody` from every entry and replaces the values of `q` and `search` query parameters with `[redacted]` in `context.url` and every `requests[].path`.
`capSnapshotSize`: truncate any body whose `JSON.stringify` exceeds `bodyBytes` to the string `'[truncated]'`; then drop oldest `requests` until `JSON.stringify(s)` byte length ≤ `snapshotBytes`; set `truncated: true` if anything was cut.
`extractReportFacts.errorCodes`: distinct non-null `errorCode`s of `requests`, newest first, at most 10.

- [ ] **Step 1: Write failing tests:**
  - `redacts nested secret keys in arrays and objects` — `{a:[{password:'x'}], b:{resetToken:'t', Authorization:'y'}, name:'n'}` → secrets `'[redacted]'`, `name` kept, input object unchanged.
  - `FULL keeps bodies but drops /auth bodies` — entry `/students` keeps `responseBody`; entry `/auth/refresh` has neither body.
  - `TECHNICAL drops all bodies and redacts q/search values` — `context.url '/data/students?q=Ali&class=3'` → `'/data/students?q=%5Bredacted%5D&class=3'` (URLSearchParams encoding; assert via `new URL(x, 'http://x').searchParams.get('q') === '[redacted]'` and `class === '3'`).
  - `capSnapshotSize drops oldest requests first and flags truncated` — 30 entries with 300 kB bodies → result ≤ 5 000 000 bytes, last entry kept, `truncated === true`; small snapshot returned with `truncated === false`.
  - `extractReportFacts returns distinct newest-first codes`.
  - `nextReportStatus` table: OPEN+SUPPORT→ANSWERED, ANSWERED+ADVISER→OPEN, SOLVED+ADVISER→OPEN, SOLVED+SUPPORT→SOLVED, any+SOLVE→SOLVED.
- [ ] **Step 2: Run** `pnpm --filter @oriachad/shared test` — FAIL.
- [ ] **Step 3: Implement** the functions above (pure, no DOM APIs other than `URL`/`URLSearchParams`, `TextEncoder` for byte length).
- [ ] **Step 4: Run** shared typecheck/lint/test — PASS.
- [ ] **Step 5: Checkpoint** — `pnpm --filter @oriachad/shared build`.

---

### Task 3: Database tables, migration, JSON uploads, app version helper

**Files:**
- Create: `apps/api/src/db/schema/helpdesk.ts`, `apps/api/src/common/app-version.ts`
- Modify: `apps/api/src/db/schema/enums.ts`, `apps/api/src/db/schema/index.ts`, `apps/api/src/files/sniff.ts`, `apps/api/src/files/sniff.test.ts`, `apps/api/src/help/help.service.ts:31-38`, `apps/api/src/config/env.ts`
- Generated: `apps/api/src/db/migrations/00xx_*.sql` + `meta/`

**Interfaces — Produces:**
- Tables exactly as spec §10 with `archived_at` and **without** any purge column: `helpdeskReports`, `helpdeskReportMessages`, `helpdeskReportMessageFiles`, `helpdeskChats` (unique `adviser_user_id`), `helpdeskChatMessages`. pg enums `helpdesk_report_status`, `capture_level`. Indexes: reports `(adviser_user_id, last_message_at)`, reports `(status, archived_at)`, messages `(report_id, id)`, chat messages `(chat_id, id)`. FKs to `users`/`files` without cascade from files; messages cascade from their parent.
- `loadAppVersion(): string` in `common/app-version.ts`; `HelpService` uses it (behaviour unchanged).
- Env `HELPDESK_CAPTURE_LEVEL: z.enum(['FULL','TECHNICAL']).default('FULL')`.
- `resolveMime`: returns `MIME.JSON` when the name ends `.json` and the first non-whitespace byte (after optional BOM) is `{`.

- [ ] **Step 1: Write failing test** in `sniff.test.ts`: `accepts .json objects and rejects disguised json` — `resolveMime(Buffer.from(' {"a":1}'), 's.json') === 'application/json'`; `resolveMime(Buffer.from('{"a":1}'), 's.png') === null`; `resolveMime(Buffer.from('<html>'), 's.json') === null`.
- [ ] **Step 2: Run** `pnpm --filter @oriachad/api test -- sniff` — FAIL.
- [ ] **Step 3: Implement** sniff change, schema file, enums, env var, `loadAppVersion` move.
- [ ] **Step 4: Generate** `pnpm --filter @oriachad/api db:generate` — one new migration; read the SQL: only `CREATE TYPE`/`CREATE TABLE`/`CREATE INDEX`/FKs, no drops.
- [ ] **Step 5: Run** `pnpm --filter @oriachad/api typecheck && pnpm --filter @oriachad/api lint && pnpm --filter @oriachad/api test` — PASS (e2e setup applies the migration).
- [ ] **Step 6: Checkpoint.**

---

### Task 4: Helpdesk files service (store + authorized open + audit)

**Files:**
- Create: `apps/api/src/helpdesk/helpdesk-files.service.ts`, `helpdesk-files.service.test.ts`, `apps/api/src/helpdesk/helpdesk-config.ts`, `apps/api/src/helpdesk/helpdesk.module.ts` (registers providers; imported in `app.module.ts`)

**Interfaces — Consumes:** `FilesService.save`, `FilesService.openInternal`, `AuditService.record`, Task 1–3. **Produces:**
```ts
// helpdesk-config.ts
@Injectable() export class HelpdeskConfig { get captureLevel(): CaptureLevel }   // from loadEnv().HELPDESK_CAPTURE_LEVEL
// helpdesk-files.service.ts
export class HelpdeskFilesService {
  saveScreenshot(owner: AuthPrincipal, upload: FileUploadInput): Promise<StoredFile>;      // kind HELPDESK_SCREENSHOT
  saveSnapshot(owner: AuthPrincipal, snapshot: HelpdeskSnapshot): Promise<StoredFile>;      // serialises, name 'snapshot.json'
  saveReplyImage(owner: AuthPrincipal, upload: FileUploadInput): Promise<StoredFile>;      // kind IMAGE
  open(principal: AuthPrincipal, fileId: number, allowedFileIds: number[], reportOwnerUserId: number): Promise<{ meta: StoredFile; stream: Readable }>;
}
```
`open` throws `NOT_FOUND` unless `fileId ∈ allowedFileIds` (the caller passes the ids that belong to the report/thread it already authorised); for an ADMIN principal it records audit `{ action: 'HELPDESK_FILE_ACCESSED', targetType: 'file', targetId: String(fileId), meta: JSON.stringify({ reportOwnerUserId }) }`.

- [ ] **Step 1: Write failing unit tests** (mocked `FilesService`, `AuditService`): `open rejects a file id outside the allowed set with NOT_FOUND`; `admin open writes HELPDESK_FILE_ACCESSED audit`; `adviser open writes no audit`; `saveSnapshot stores application/json named snapshot.json`.
- [ ] **Step 2: Run** `pnpm --filter @oriachad/api test -- helpdesk-files` — FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** api typecheck/lint/test — PASS.
- [ ] **Step 5: Checkpoint.**

---

### Task 5: Adviser report API (create, list, detail, messages, solve, files)

**Files:**
- Create: `apps/api/src/helpdesk/reports.repository.ts`, `reports.service.ts`, `reports.service.test.ts`, `reports.controller.ts`, `apps/api/test/helpdesk-reports.e2e.test.ts`

**Interfaces — Consumes:** Tasks 1–4, `NotificationsService.notify`, `loadAppVersion`. **Produces** (`HelpdeskReportsService`, used by Task 6 and 8):
```ts
create(p: AuthPrincipal, input: HelpdeskReportCreateInput, snapshotJson: Buffer, screenshot: FileUploadInput | null): Promise<HelpdeskReportDetailView>;
listOwn(p: AuthPrincipal, q: HelpdeskReportListQueryInput): Promise<HelpdeskReportListResponse>;
getOwn(p: AuthPrincipal, id: number): Promise<HelpdeskReportDetailView>;            // also sets adviserLastReadAt
messagesAfter(p: AuthPrincipal, id: number, after: number): Promise<HelpdeskMessageView[]>;
postAdviserMessage(p: AuthPrincipal, id: number, input: HelpdeskMessageCreateInput, images: FileUploadInput[]): Promise<HelpdeskMessageView>;
solveOwn(p: AuthPrincipal, id: number): Promise<HelpdeskReportDetailView>;
openOwnFile(p: AuthPrincipal, id: number, fileId: number): Promise<{ meta: StoredFile; stream: Readable }>;
```
Repository methods take `executor` first and `adviserUserId` (adviser side) as a required scope parameter; admin-side methods are separate, named `…ForAdmin` (Task 6). Mapper `toReportListItem` / `toReportDetail` / `toMessageView(row, viewer: 'ADVISER' | 'ADMIN')`.

Controller `@Roles(UserRole.ADVISER)` `@Controller('helpdesk')` (not year-scoped; scope = `principal.userId`):
`GET config` → `HelpdeskConfigView`; `POST reports` multipart via `FileFieldsInterceptor([{name:'snapshot',maxCount:1},{name:'screenshot',maxCount:1}])` + body fields `subject`, `description` validated with `helpdeskReportCreateSchema`; `GET reports`; `GET reports/:id`; `GET reports/:id/messages`; `POST reports/:id/messages` multipart `FilesInterceptor('images', 3)`; `POST reports/:id/solve`; `GET reports/:id/files/:fileId` (streams, `inline=1` like `files.controller.ts`).

`create`: parse `snapshotJson` with `helpdeskSnapshotSchema` (invalid → `VALIDATION`), then `applyCaptureLevel(snapshot, config.captureLevel)` → `extractReportFacts`; store files first (outside the transaction), then in **one** transaction insert the report (`appVersion = loadAppVersion()`, `lastMessageAt = now`); after commit, notify every ACTIVE admin with `HELPDESK_REPORT_NEW {reportId}`. `postAdviserMessage`: one transaction inserts message + file links, applies `nextReportStatus(…,'ADVISER_MESSAGE')`, clears `archivedAt`, bumps `lastMessageAt`, sets `adviserLastReadAt`; after commit notify admins `HELPDESK_REPORT_ADVISER_REPLY`. `listOwn` default excludes archived; `archived=1` returns only archived. `unread` (adviser) = a SUPPORT message newer than `adviserLastReadAt`.

- [ ] **Step 1: Write failing e2e tests** (`createTestApp`, `createUser`, `loginAgent`, `x-oriachad: 1` on writes):
  - `creates a report with snapshot and screenshot, status OPEN, admins notified` — 201, `status === 'OPEN'`, `appVersion` non-empty, `errorCodes` from snapshot, admin's unread-count 1.
  - `creates a report without screenshot` — `screenshotFileId === null`.
  - `rejects an invalid snapshot with VALIDATION` and `rejects a PNG uploaded as snapshot`.
  - `TECHNICAL strips bodies the client sent` — set env `HELPDESK_CAPTURE_LEVEL=TECHNICAL` for this app instance; downloaded snapshot has no `responseBody` and `captureLevel === 'TECHNICAL'`.
  - `FULL never stores secrets` — snapshot with `responseBody: { token: 'abc' }` → stored `'[redacted]'`.
  - `adviser reply moves ANSWERED to OPEN; solve sets SOLVED` (set ANSWERED via repository in the test).
  - `adviser reply on archived report reopens and unarchives` — set `status SOLVED, archivedAt` directly; reply → `OPEN`, `archived === false`, appears in default list.
  - `rejects a 4th image` (413/VALIDATION per interceptor) and `messagesAfter returns only newer ids`.
  - `isolation: adviser B cannot reach adviser A's report or its files` — every route with A's id → 404; B's own report route with A's file id → 404.
  - `admin cannot call adviser routes` → 403.
- [ ] **Step 2: Run** `pnpm --filter @oriachad/api test -- helpdesk-reports` — FAIL.
- [ ] **Step 3: Implement** repository, service, controller; register in `HelpdeskModule` (imports `FilesModule`, `NotificationsModule`, `CommonModule` as needed).
- [ ] **Step 4: Run** api typecheck/lint/test (incl. `route-audit.test.ts`) — PASS.
- [ ] **Step 5: Checkpoint.**

---

### Task 6: Admin report API (inbox, detail, reply, solve, archive, dev-todo, files)

**Files:**
- Create: `apps/api/src/helpdesk/admin-reports.controller.ts`, `apps/api/test/helpdesk-admin.e2e.test.ts`
- Modify: `reports.repository.ts`, `reports.service.ts`, `reports.service.test.ts`, `helpdesk.module.ts` (import `AdminModule` for `DevTodosAdminService`)

**Interfaces — Produces** (on `HelpdeskReportsService`):
```ts
listForAdmin(q: HelpdeskAdminReportListQueryInput): Promise<HelpdeskReportListResponse>;
getForAdmin(admin: AuthPrincipal, id: number): Promise<HelpdeskReportDetailView>;      // sets adminLastReadAt
messagesAfterForAdmin(id: number, after: number): Promise<HelpdeskMessageView[]>;
postSupportMessage(admin: AuthPrincipal, id: number, input: HelpdeskMessageCreateInput, images: FileUploadInput[]): Promise<HelpdeskMessageView>;
solveForAdmin(id: number): Promise<HelpdeskReportDetailView>;
setArchived(id: number, archived: boolean): Promise<HelpdeskReportDetailView>;          // archive only when SOLVED, else CONFLICT
createDevTodo(admin: AuthPrincipal, id: number): Promise<HelpdeskReportDetailView>;      // CONFLICT if devTodoId set
openFileForAdmin(admin: AuthPrincipal, id: number, fileId: number): Promise<{ meta: StoredFile; stream: Readable }>;
```
Controller `@Roles(UserRole.ADMIN)` `@Controller('admin/helpdesk/reports')`: `GET /`, `GET :id`, `GET :id/messages`, `POST :id/messages`, `POST :id/solve`, `POST :id/archive`, `POST :id/unarchive`, `POST :id/dev-todo`, `GET :id/files/:fileId`.
Inbox default: `status ∈ {OPEN, ANSWERED}` and not archived; `archived=1` shows archived only; filters `status`, `adviserId`, `route` (exact), `errorCode` (`= ANY(error_codes)`), `appVersion` (exact), `q` (ILIKE on subject, parameterised); order `lastMessageAt desc`; `unread` (admin) = an ADVISER message newer than `adminLastReadAt`. `createDevTodo` calls `DevTodosAdminService.create(admin.userId, { title: subject.slice(0,200), description: \`${description}\n\n— بلاغ الدعم #${id}: /admin/helpdesk/reports/${id}\`, type: 'bug', priority: 'medium', initialStatus: 'reported' })`, then stores `devTodoId`. `postSupportMessage` → `nextReportStatus(…,'SUPPORT_MESSAGE')`, notify the owning adviser `HELPDESK_REPORT_REPLY {reportId}` after commit.

- [ ] **Step 1: Write failing tests:** e2e `inbox lists open+answered, hides archived; archived=1 shows them`; `filters by errorCode and route`; `support reply sets ANSWERED, signs «فريق الدعم» for the adviser and the admin name for admins, notifies adviser`; `archive refuses a non-solved report with CONFLICT`; `dev-todo is created once, linked, carries no attachments`; `admin file access writes HELPDESK_FILE_ACCESSED to the audit log`; `adviser gets 403 on admin routes`. Unit: `createDevTodo builds title and link from the report`.
- [ ] **Step 2: Run** `pnpm --filter @oriachad/api test -- helpdesk-admin` — FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** api typecheck/lint/test — PASS.
- [ ] **Step 5: Checkpoint.**

---

### Task 7: Chat API (adviser + admin)

**Files:**
- Create: `apps/api/src/helpdesk/chat.repository.ts`, `chat.service.ts`, `chat.service.test.ts`, `chat.controller.ts`, `admin-chat.controller.ts`, `apps/api/test/helpdesk-chat.e2e.test.ts`

**Interfaces — Produces** (`HelpdeskChatService`):
```ts
getOwn(p: AuthPrincipal): Promise<HelpdeskChatView>;                                  // empty messages if no chat yet; sets adviserLastReadAt
ownMessagesAfter(p: AuthPrincipal, after: number): Promise<HelpdeskChatMessageView[]>;
postAdviserMessage(p: AuthPrincipal, input: HelpdeskChatMessageCreateInput): Promise<HelpdeskChatMessageView>; // creates chat lazily (insert … on conflict do nothing)
listForAdmin(): Promise<HelpdeskAdminChatListItemView[]>;                              // order lastMessageAt desc
getForAdmin(adviserId: number): Promise<HelpdeskChatView>;                             // NOT_FOUND if none; sets adminLastReadAt
messagesAfterForAdmin(adviserId: number, after: number): Promise<HelpdeskChatMessageView[]>;
postSupportMessage(admin: AuthPrincipal, adviserId: number, body: string): Promise<HelpdeskChatMessageView>;
```
Routes: adviser `@Roles(ADVISER)` `helpdesk/chat`: `GET /`, `GET messages`, `POST messages`. Admin `@Roles(ADMIN)` `admin/helpdesk/chats`: `GET /`, `GET :adviserId`, `GET :adviserId/messages`, `POST :adviserId/messages` (body `helpdeskMessageCreateSchema` bounded to 2000 via `helpdeskChatMessageCreateSchema.pick({ body: true })`). Notifications after commit: adviser message → every active admin `HELPDESK_CHAT_NEW_MESSAGE {adviserId}`; support message → adviser `HELPDESK_CHAT_REPLY`.

- [ ] **Step 1: Write failing e2e tests:** `first adviser message creates the chat and stores helpScreenKey`; `two concurrent first messages create one chat` (`Promise.all`, then one row); `admin list shows unread until admin opens it`; `support reply signed «فريق الدعم» for the adviser`; `isolation: adviser B never sees A's messages` (B's `GET /helpdesk/chat` empty); `admin GET for an adviser with no chat → 404`.
- [ ] **Step 2: Run** `pnpm --filter @oriachad/api test -- helpdesk-chat` — FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** api typecheck/lint/test — PASS.
- [ ] **Step 5: Checkpoint.**

---

### Task 8: Jobs — unread-reply email and 90-day archive; help articles

**Files:**
- Create: `apps/api/src/helpdesk/helpdesk.jobs.ts`, `apps/api/test/helpdesk-jobs.e2e.test.ts`
- Modify: `apps/api/src/mail/templates.ar.ts`, `apps/api/src/db/seeds/help.ts`, `helpdesk.module.ts`

**Interfaces — Produces** (`HelpdeskJobs implements OnModuleInit`, pattern of `casework/follow-ups.job.ts`):
```ts
runEmailOnce(now?: Date): Promise<number>;    // queue 'helpdesk.unread-email', cron '*/15 * * * *'
runArchiveOnce(now?: Date): Promise<number>;  // queue 'helpdesk.archive', cron '30 2 * * *'
```
`runEmailOnce`: support messages (reports and chat) with `emailedAt IS NULL`, `createdAt ≤ now − 1h`, newer than the adviser's `adviserLastReadAt`, and no other message in the same thread emailed within the last hour → `MailService.send({ to, subject, text })` with new template `helpdeskUnreadReplyAr(link)`; set `emailedAt` (set it also on skipped siblings in the same thread so they aren't sent later). Mail is sent outside any transaction; `emailedAt` is set per message after a successful send. `runArchiveOnce`: `UPDATE … SET archived_at = now WHERE status='SOLVED' AND archived_at IS NULL AND solved_at <= now − 90 days`.
Seed one help article per new `HELP_SCREENS` key from Task 1 (Arabic, short) so `help.e2e.test.ts` stays green.

- [ ] **Step 1: Write failing e2e tests:** `emails once for a support reply unread after 1h`; `no email when the adviser read it`; `two replies in one thread within an hour → one email`; `archives SOLVED after 90 days only` (89 days → untouched, 90 → archived, OPEN 200 days → untouched).
- [ ] **Step 2: Run** `pnpm --filter @oriachad/api test -- helpdesk-jobs` — FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** api typecheck/lint/test — PASS.
- [ ] **Step 5: Checkpoint.**

---

### Task 9: Web recorders and snapshot builder

**Files:**
- Create: `apps/web/src/lib/helpdesk/request-log.ts`, `request-log.test.ts`, `error-log.ts`, `error-log.test.ts`, `snapshot.ts`, `snapshot.test.ts`
- Modify: `apps/web/src/lib/api.ts` (`requestRaw`)

**Interfaces — Consumes:** Task 2 (`applyCaptureLevel`, `capSnapshotSize`, `HELPDESK_LIMITS`), `screenKeyFor`, `getSelectedYearId`, `OfflineCasework.countAllUnsent`. **Produces:**
```ts
// request-log.ts
export function setCaptureLevel(level: CaptureLevel): void;          // default FULL until config loads
export function recordRequest(path: string, init: RequestInit | undefined, res: Response | null, startedAt: number): Promise<void>;
export function getRequestLog(): HelpdeskRequestEntry[];              // copy, oldest first, max 30
// error-log.ts
export function installErrorLog(): () => void;                       // idempotent; returns uninstall
export function getErrorLog(): HelpdeskErrorEntry[];                 // max 20
// snapshot.ts
export interface SnapshotUser { id: number; role: string; establishmentId: number | null; schoolType: string | null }
export async function buildSnapshot(user: SnapshotUser, level: CaptureLevel, appVersion: string | null): Promise<HelpdeskSnapshot>;
```
`recordRequest` is called by `requestRaw` after the final response (and with `res = null` on network error), never awaited by the caller (`void`), never throws; in FULL it reads `res.clone()` JSON only when `content-type` is JSON; request bodies only when `init.body` is a string (JSON). It never records calls to `/helpdesk/` itself. `errorCode` comes from the JSON error body (`code`) of non-OK responses; `requestId` from the `x-request-id` response header when present, else `null`. `buildSnapshot` → `capSnapshotSize(applyCaptureLevel(raw, level))`.

- [ ] **Step 1: Write failing tests** (jsdom/vitest): `keeps only the last 30 requests`; `FULL records the JSON response body, TECHNICAL does not`; `skips /helpdesk paths`; `a failing body read does not throw`; `error log captures uncaught error, rejection and console.error, max 20, and console.error still prints`; `buildSnapshot fills context from location, help key and selected year` (`history.pushState` to `/data/grades/grid?class=1`, expect `route === '/data/grades/grid'`, `helpScreenKey === 'grades.grid'`); `api.test.ts`: `apiFetch records each call in the request log`.
- [ ] **Step 2: Run** `pnpm --filter @oriachad/web test -- helpdesk` — FAIL.
- [ ] **Step 3: Implement**; one added line in `requestRaw` (`void recordRequest(path, init, res, startedAt)`), with `startedAt` taken before the first fetch.
- [ ] **Step 4: Run** web typecheck/lint/test — PASS.
- [ ] **Step 5: Checkpoint.**

---

### Task 10: Screenshot capture + adviser service

**Files:**
- Create: `apps/web/src/lib/helpdesk/capture-screenshot.ts`, `capture-screenshot.test.ts`, `apps/web/src/services/helpdesk.service.ts`, `helpdesk.service.test.ts`
- Modify: `apps/web/package.json` (add `modern-screenshot`, exact version pinned)

**Interfaces — Produces:**
```ts
// capture-screenshot.ts
export async function captureScreenshot(opts?: { timeoutMs?: number; maxSide?: number }): Promise<Blob | null>; // null on failure/timeout
// helpdesk.service.ts
export const helpdeskService = {
  config(): Promise<HelpdeskConfigView>,
  createReport(input: HelpdeskReportCreateInput, snapshot: HelpdeskSnapshot, screenshot: Blob | null): Promise<HelpdeskReportDetailView>,
  listReports(archived: boolean): Promise<HelpdeskReportListResponse>,
  getReport(id: number): Promise<HelpdeskReportDetailView>,
  messagesAfter(id: number, after: number): Promise<HelpdeskMessageView[]>,
  postMessage(id: number, body: string, images: File[]): Promise<HelpdeskMessageView>,
  solve(id: number): Promise<HelpdeskReportDetailView>,
  fileUrl(reportId: number, fileId: number): string,              // '/api/helpdesk/reports/:id/files/:fileId?inline=1'
  getChat(): Promise<HelpdeskChatView>,
  chatMessagesAfter(after: number): Promise<HelpdeskChatMessageView[]>,
  postChatMessage(input: HelpdeskChatMessageCreateInput): Promise<HelpdeskChatMessageView>,
};
```
`captureScreenshot` uses `modern-screenshot`'s `domToJpeg(document.documentElement, { quality: 0.8, scale })` with `scale = min(1, maxSide / max(innerWidth, innerHeight)) * devicePixelRatio` capped so the longest side ≤ 1920; `Promise.race` with the timeout; any rejection → `null`. `createReport` sends `FormData` with `subject`, `description`, `snapshot` (`new Blob([JSON.stringify(s)], { type: 'application/json' })`, name `snapshot.json`), `screenshot` (name `screenshot.jpg`) when present.

- [ ] **Step 1: Write failing tests:** `falls back to manual picker when capture rejects or times out` → `captureScreenshot` resolves `null` for a rejecting mock and for a never-resolving mock with `timeoutMs: 50`; `scales so the longest side is at most 1920`; service: `createReport sends subject, description, snapshot.json and screenshot.jpg` (inspect `FormData`); `createReport omits screenshot when null`; mocks return the exact `HelpdeskReportDetailView` shape.
- [ ] **Step 2: Run** `pnpm --filter @oriachad/web test -- helpdesk` — FAIL.
- [ ] **Step 3: Implement**; `pnpm install` for the new dependency.
- [ ] **Step 4: Run** web typecheck/lint/test — PASS.
- [ ] **Step 5: Checkpoint.**

---

### Task 11: Adviser UI — report button, dialog, My reports, thread

**Files:**
- Create: `apps/web/src/hooks/use-polling.ts`, `use-polling.test.ts`, `apps/web/src/components/helpdesk/ReportProblemButton.tsx`, `ReportDialog.tsx`, `ThreadView.tsx`, `MessageComposer.tsx`, `StatusBadge.tsx`, tests beside them; `apps/web/src/app/(app)/helpdesk/page.tsx`, `apps/web/src/app/(app)/helpdesk/[id]/page.tsx`
- Modify: `apps/web/src/components/shell/AppShell.tsx` (button next to `NotificationBell`; `installErrorLog()` + `helpdeskService.config()` → `setCaptureLevel` on mount)

**Interfaces — Produces:**
```ts
export function usePolling(fn: () => void | Promise<void>, intervalMs: number, enabled?: boolean): void;  // pauses when hidden
export function ReportProblemButton(): JSX.Element;
export function ReportDialog(props: { open: boolean; onClose: () => void; snapshot: HelpdeskSnapshot; screenshot: Blob | null; onSuccess: (r: HelpdeskReportDetailView) => void }): JSX.Element;
export function ThreadView(props: { messages: HelpdeskMessageView[]; fileUrl: (fileId: number) => string }): JSX.Element;
export function MessageComposer(props: { maxLength: number; allowImages: boolean; onSend: (body: string, images: File[]) => Promise<void> }): JSX.Element;
export function StatusBadge(props: { status: HelpdeskReportStatus; archived: boolean }): JSX.Element;
```
`ReportProblemButton` (label «الإبلاغ عن مشكلة», icon `Bug`): on click → `buildSnapshot(...)` then `captureScreenshot()` (button shows a busy state), **then** opens `ReportDialog`. Dialog: preview image or fallback picker «تعذّر التقاط الصورة — يمكنك إرفاق صورة»; subject + description; notice «تُرسل التفاصيل التقنية للصفحة تلقائيًا مع البلاغ»; submit → `router.push('/helpdesk/' + id)`. `/helpdesk`: tabs «الجارية» / «المؤرشفة», list with `StatusBadge`, unread dot, empty state, 30 s polling. `/helpdesk/[id]`: header (subject, status, «تم الحل» button when not SOLVED), description, screenshot thumbnail, `ThreadView`, `MessageComposer` (5000, images ≤ 3), 5 s polling via `messagesAfter`.

- [ ] **Step 1: Write failing tests:** `usePolling stops while hidden and resumes when visible`; `ReportProblemButton captures before the dialog opens` (snapshot+capture mocks called, then dialog visible; dialog element absent during capture); `ReportDialog shows fallback picker when screenshot is null`; `ReportDialog blocks submit with empty subject`; `thread page appends polled messages without duplicates`; `MessageComposer refuses a 4th image`.
- [ ] **Step 2: Run** `pnpm --filter @oriachad/web test -- helpdesk polling` — FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** web typecheck/lint/test (incl. `app-shell.test.tsx`, `help-keys`) — PASS.
- [ ] **Step 5: Verify in the browser** (preview tools): sign in as a seeded adviser, open `/data/grades`, click «الإبلاغ عن مشكلة», send; thread page shows the report; screenshot renders Arabic text correctly. Screenshot as proof.
- [ ] **Step 6: Checkpoint.**

---

### Task 12: Help chat UI

**Files:**
- Create: `apps/web/src/components/helpdesk/ChatPanel.tsx`, `ChatPanel.test.tsx`
- Modify: `apps/web/src/components/help/HelpButton.tsx` (section «هل ما زال لديك سؤال؟» + «اسأل الدعم» expanding `ChatPanel` with the current `screenKey`), `apps/web/src/app/(authenticated)/help/page.tsx` (section `id="support-chat"` with `ChatPanel helpScreenKey={null}`) — advisers only (`session.user.role === ADVISER`)

**Interfaces — Produces:** `ChatPanel(props: { helpScreenKey: string | null; compact?: boolean }): JSX.Element` — loads `getChat()`, polls `chatMessagesAfter` every 5 s while mounted and visible, sends with `postChatMessage({ body, helpScreenKey })`, `MessageComposer` with `maxLength 2000`, `allowImages false`.

- [ ] **Step 1: Write failing tests:** `sends the page's help key with the message`; `shows support messages signed «فريق الدعم»`; `empty state invites the first question`; `HelpButton shows «اسأل الدعم» for advisers only`.
- [ ] **Step 2: Run** `pnpm --filter @oriachad/web test -- ChatPanel HelpButton` — FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** web typecheck/lint/test — PASS.
- [ ] **Step 5: Verify in the browser:** open help on `/data/students`, send a question; it appears with the page tag. Screenshot.
- [ ] **Step 6: Checkpoint.**

---

### Task 13: Admin UI — reports inbox, report view with JSON viewer, chats

**Files:**
- Create: `apps/web/src/services/admin-helpdesk.service.ts` (+ test), `apps/web/src/components/helpdesk/JsonViewer.tsx` (+ test), `apps/web/src/app/(admin)/admin/helpdesk/reports/page.tsx`, `reports/[id]/page.tsx`, `chats/page.tsx`, `chats/[adviserId]/page.tsx`
- Modify: `apps/web/src/components/shell/AdminShell.tsx` (add `NotificationBell`)

**Interfaces — Produces:**
```ts
export const adminHelpdeskService = {
  listReports(q: HelpdeskAdminReportListQueryInput): Promise<HelpdeskReportListResponse>,
  getReport(id: number): Promise<HelpdeskReportDetailView>,
  messagesAfter(id: number, after: number): Promise<HelpdeskMessageView[]>,
  postMessage(id: number, body: string, images: File[]): Promise<HelpdeskMessageView>,
  solve(id: number): Promise<HelpdeskReportDetailView>,
  setArchived(id: number, archived: boolean): Promise<HelpdeskReportDetailView>,
  createDevTodo(id: number): Promise<HelpdeskReportDetailView>,
  fileUrl(reportId: number, fileId: number): string,
  fetchSnapshot(reportId: number, fileId: number): Promise<HelpdeskSnapshot>,   // via apiFetch
  listChats(): Promise<HelpdeskAdminChatListItemView[]>,
  getChat(adviserId: number): Promise<HelpdeskChatView>,
  chatMessagesAfter(adviserId: number, after: number): Promise<HelpdeskChatMessageView[]>,
  postChatMessage(adviserId: number, body: string): Promise<HelpdeskChatMessageView>,
};
export function JsonViewer(props: { snapshot: HelpdeskSnapshot; downloadName: string }): JSX.Element;
```
Reports inbox: filters (status, «مؤرشفة», adviser, route, error code, app version, search), unread marker, pagination, 30 s polling. Report view: thread + composer (images ≤ 3), actions «تم الحل», «أرشفة»/«إلغاء الأرشفة» (archive only when SOLVED), «إنشاء مهمة تطوير» → link «عرض المهمة» to `/admin/dev-todos/{devTodoId}` once set; side panel: screenshot (click to enlarge in a dialog), `JsonViewer` — collapsible sections per top-level key, `requests` list with status ≥ 400 or non-null `errorCode` highlighted, «تنزيل JSON» button (Blob download). Chats inbox and chat view mirror `ChatPanel` with admin service; each adviser message shows its `helpScreenKey` label (screen's Arabic title from help data, fallback to the key).

- [ ] **Step 1: Write failing tests:** `JsonViewer highlights failing requests and downloads the snapshot`; `report page hides archive until SOLVED`; `dev-todo button turns into a link after creation`; `inbox passes filters to the service`; service: `listReports builds the query string from filters` (mock returns `{ items, total }`).
- [ ] **Step 2: Run** `pnpm --filter @oriachad/web test -- helpdesk JsonViewer` — FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** web typecheck/lint/test (incl. `admin-shell.test.tsx`) — PASS.
- [ ] **Step 5: Verify in the browser:** as admin, open the report from Task 11, reply, mark solved, create dev-todo; as adviser, see the reply signed «فريق الدعم». Screenshots.
- [ ] **Step 6: Checkpoint.**

---

### Task 14: Definition of Done

- [ ] **Step 1:** `pnpm --filter @oriachad/shared build && pnpm --filter @oriachad/shared typecheck && pnpm --filter @oriachad/shared lint && pnpm --filter @oriachad/shared test`
- [ ] **Step 2:** `pnpm --filter @oriachad/api typecheck && pnpm --filter @oriachad/api lint && pnpm --filter @oriachad/api test`
- [ ] **Step 3:** `pnpm --filter @oriachad/web typecheck && pnpm --filter @oriachad/web lint && pnpm --filter @oriachad/web test`
- [ ] **Step 4:** All exit 0; report counts, anything not verified (e.g. screenshot fidelity on tablets, real email delivery), and any intended behaviour change (`loadAppVersion` move is behaviour-preserving).
- [ ] **Step 5:** Add a `docs/` changelog line only if the project's release process asks for it; commit only with the user's permission.
