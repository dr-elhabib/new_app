# In-app support: problem reports and help chat — design

> Status: draft for approval · 2026-12-10
> **(user)** = decided by the product owner in the design conversation. **(call)** = the author's call, open to
> correction.

---

## 1. Intent

Advisers need a way to get help from the admins **without leaving the app**. There are two kinds of need:
needs to see exactly what the adviser saw and the state of the app at that
   moment, so the problem can be an
1. **"Something is broken."** The admin alysed without a back-and-forth of "what did you click? which page?".
2. **"How do I…?" / discussion.** A question or conversation about using the app, close to the help guides.

These become **two separate features (user)**:

| | Technical support (reports) | Help chat |
|---|---|---|
| For | problems, errors, bugs | questions and discussion |
| Shape | one **thread per problem**, with replies **(user)** | one ongoing chat per adviser **(user)** |
| Opened from | "Report a problem" button in the app header | the help panel of any page, and the Help page **(user: chat lives with help)** |
| Carries | automatic screenshot + automatic JSON state snapshot **(user)** | text only **(call)** |
| Status | open → answered → solved | none |
| Admin side | **Reports** inbox | **Chats** inbox |

Success: an admin can open a report and understand the problem from the screenshot and the JSON alone, in most cases
without asking the adviser anything.

---

## 2. Goals, non-goals, anti-goals

**Goals**
- One click from anywhere in the adviser app produces a report carrying a screenshot of the page and a JSON snapshot
  of the app's state, both captured and attached **automatically** — the adviser never builds, picks or attaches the
  JSON **(user)**.
- Reports are two-way threads: adviser and admins reply as many times as needed **(user)**.
- A help chat per adviser, reachable from every page's help panel, tagged with the page it was sent from.
- Admins handle both from the admin area; any admin can answer.
- The capture level is **one switch**: FULL in the beta, TECHNICAL in the next version **(user)**. The level
  governs **only the JSON snapshot**; the screenshot is taken the same way at both levels **(user, 2026-12-10)**.

**Non-goals (v1)**
- Real-time push (WebSocket/SSE). Polling is enough (§7).
- Chat between advisers, or admin-initiated reports.
- Attachments in the help chat **(call)**.
- A tool for the adviser to hide part of the screenshot: the screenshot stays a full picture of the page at both
  levels **(user)**.
- Quoting/replying to one specific earlier message (offered; not requested).

**Anti-goals** — it would be a failure even if it worked:
- The adviser has to understand or handle the technical details.
- Passwords, tokens, cookies or session secrets ever reach a snapshot, at any level.
- An adviser can see another adviser's reports or chat.

---

## 3. Constraints

- Monorepo rules in `AGENTS.md`: frontend/backend skills, layering (controller → service → repository), web pages
  call services only (`apps/web/src/services/**`), shared types/schemas in `packages/shared`, no `any`.
- Roles today: `ADVISER`, `ADMIN` (`userRoleEnum`). Advisers own their data; admins see all.
- UI is Arabic, RTL, using the existing shell (`AppShell`, `AdminShell`, `HeaderQuickActions`, `HelpButton`).
- Files: `FilesService.save()` sniffs MIME against `ALLOWED_MIME_BY_KIND`, limit `MAX_UPLOAD_BYTES` (10 MB).
  `FilesService.open()` only lets owners read their files (admins only for `ATTESTATION`); feature modules with their
  own authorization use `openInternal()` (as dev-todos does).
- Background jobs: pg-boss via `JobsService.register/schedule` (pattern: `casework/follow-ups.job.ts`).
- Notifications: `NotificationsService.notify(userId, kind, payload)`, bell polls on an interval
  (`components/shell/use-notifications.ts`). Mail: `mail/mail.service.ts` + `templates.ar.ts`.
- Client errors are already reported to `POST /client-errors` → `error_events`.
- No production data yet (single-step migration, re-seed is fine).

---

## 4. Approaches considered

**Screenshot capture**

| | How | Trade-off |
|---|---|---|
| **A. Draw the page into an image in the browser — chosen (user)** | a DOM-to-image library renders the current document to a canvas → JPEG | One click, no browser prompt, works on tablets, captures only the app. It's a redrawing, so in rare cases a detail differs from the real screen. Adds one small dependency. |
| B. Browser screen-capture API (`getDisplayMedia`) | grab one frame of the shared tab | Pixel-exact, but a permission prompt every time, adviser must pick the tab, unsupported on most tablets/phones. The user first picked B, then switched to A. |
| C. Server re-renders the page headlessly | Playwright opens the URL | Dropped: the server can't reproduce the adviser's screen state, which is the thing being reported. |

**Conversation model**

| | Trade-off |
|---|---|
| Threads per problem only | Trackable, but no place for open-ended questions. |
| One chat per adviser only | Simple, but problems mix together and nothing can be marked solved. |
| **Both, as separate features — chosen (user)** | Reports for problems, chat (inside Help) for questions. Two inboxes for admins. |

**Delivery of new messages** — polling every few seconds while a thread is open **(call)**, matching the
notification bell. A live connection would be new infrastructure for a small gain.

---

## 5. Problem report flow

1. Adviser clicks **"الإبلاغ عن مشكلة" (Report a problem)** in the app header (`HeaderQuickActions`). Adviser app only;
   not shown in `AdminShell`.
2. **Before any dialog opens**, the app captures, in this order:
   - the JSON **state snapshot** (§6), synchronously from in-memory recorders;
   - the **screenshot** of the current page (approach A), JPEG, longest side ≤ 1920 px, target ≤ 2 MB.
   If the screenshot fails (library error, timeout ~5 s), continue without it.
3. The report dialog opens with: the screenshot preview (or a "no screenshot — you can attach an image" fallback with
   an image picker), a **subject** (required, ≤ 120 chars), a **description** (required, ≤ 5000 chars), and one
   notice line: «تُرسل التفاصيل التقنية للصفحة تلقائيًا مع البلاغ» (technical details of the page are sent
   automatically). No checkbox, no JSON preview **(user)**.
4. Send → the screenshot and snapshot are uploaded with the report in **one** request (multipart), the report is
   created with status `OPEN`, all active admins are notified, and the adviser lands on the new thread.

**Thread rules**
- Adviser and admins reply; each reply may carry up to 3 images (PNG/JPEG) **(call)**.
- **Only admins change the status (user, 2026-12-10).** New → `OPEN`; an admin reply → `ANSWERED`; an admin marks
  `SOLVED` or reopens to `OPEN`. An adviser's reply never changes the status (or the archive flag); the admin sees it
  through the unread marker and the `HELPDESK_REPORT_ADVISER_REPLY` notification, and reopens if needed. The adviser
  has no "solve" action.
- Admin action **"Make dev-todo"**: creates a dev-todo (existing admin board) whose description carries the
  subject/description and a **link back to the report**; the report stores `devTodoId`. Once linked, the button
  becomes a link to the dev-todo. **No files are copied or attached to the dev-todo (call)**: the screenshot and
  snapshot are only ever opened through the report, so every access is audited (§8), the retention rule (§11)
  reaches every copy, and `dev_todo_attachments`' cascade never silently removes evidence from a dev-todo.
- Replies don't generate a new snapshot; only the report's creation does **(user)**.

---

## 6. The state snapshot (JSON)

The web app has no central store — every page loads its data through `apiFetch`. So the snapshot is assembled from
small **recorders** that run all the time in the browser, plus facts read at capture time.

```jsonc
{
  "schemaVersion": 1,
  "captureLevel": "FULL",              // or "TECHNICAL"
  "capturedAt": "2026-12-10T09:41:12.512Z",
  "app": { "version": "0.8.0", "build": "<git sha if available>" },
  "user": { "id": 42, "role": "ADVISER", "establishmentId": 7, "schoolType": "SECONDARY" },
  "context": {
    "url": "/data/grades/grid?class=12&term=T2",
    "route": "/data/grades/grid",       // the HELP_SCREENS pattern
    "helpScreenKey": "grades.grid",
    "selectedSchoolYearId": 3,
    "online": true
  },
  "environment": {
    "userAgent": "...", "language": "ar", "timeZone": "Africa/Algiers",
    "viewport": { "w": 1366, "h": 768, "dpr": 1 }
  },
  "requests": [                          // last 30, newest last
    {
      "at": "...", "method": "GET", "path": "/grades/grid?class=12&term=T2",
      "status": 500, "durationMs": 812, "errorCode": "UNKNOWN", "requestId": "…",
      "requestBody": { },                // FULL only
      "responseBody": { }                // FULL only, truncated
    }
  ],
  "errors": [                            // last 20 uncaught errors / rejections / console.error
    { "at": "...", "kind": "uncaught", "message": "...", "stack": "..." }
  ],
  "offline": { "pendingCasework": 2 },   // from lib/offline-casework
  "truncated": false
}
```

**Recorders** (new, in `apps/web/src/lib/support/` so they may sit next to `apiFetch`):
- **Request log**: a ring buffer hooked into `requestRaw` in `lib/api.ts`; records every API call. Response bodies are
  read from a `clone()` only when the level is FULL.
- **Error log**: `window` `error` + `unhandledrejection` listeners and a wrapper on `console.error`; the existing
  client-error reporting keeps working unchanged.
- Installed once at app start in the adviser shell.

**Capture level (one switch) (user)**
- Server env var `SUPPORT_CAPTURE_LEVEL=FULL|TECHNICAL`, default `FULL` during the beta **(call: env var rather than
  a settings table — there is no settings table today, and the switch happens once, at a release)**.
- The web app learns it from `GET /support/config` (fetched once per session); in TECHNICAL the request log never
  stores bodies.
- **The server enforces it too**: in TECHNICAL, `requestBody`/`responseBody` are stripped from the snapshot before it
  is stored, whatever the client sent. The report row records the level it was stored at.
- TECHNICAL means "no page data in the JSON" **(user)**: paths, result codes, timings, error codes, ids, environment
  and error messages/stacks are technical state and are kept. Query-string **values** that come from free-text
  search inputs are the one exception **(call)**: at TECHNICAL, the values of `q` / `search` parameters are replaced
  by `"[redacted]"` in `context.url` and `requests[].path` (client and server), since they are typed student names.
- The screenshot is not affected by the level **(user)**.

**Always, at both levels**
- Redact any key matching `/password|token|secret|otp|cookie|authorization/i` anywhere in bodies → `"[redacted]"`.
- Skip bodies of `/auth/**` requests entirely.
- No headers or cookies are recorded.
- Size cap: each body truncated to 100 KB, whole snapshot ≤ 5 MB (oldest requests dropped first, `truncated: true`).

---

## 7. Help chat

- Each adviser has **one** chat with "the support team", created lazily on the first message.
- Entry points: a **"اسأل الدعم" (Ask support)** section at the bottom of the help panel opened by `HelpButton`
  on every page, and a chat section on `/help`. Both open the same chat (drawer in the panel, full view on `/help`).
- A message sent from a page's help panel is tagged with that page's `helpScreenKey`; the admin sees it as a label
  ("from: grades.grid" shown with the screen's Arabic title).
- Text only, ≤ 2000 chars per message. No status.
- If a chat is really about a bug, the admin asks the adviser to use "Report a problem" (the snapshot can only come
  from the adviser's browser) **(call — replaces an earlier idea of the admin opening a report from the chat)**.

---

## 8. Admin side

New **Support** group in the admin area (`/admin/support/...`):

- **Reports inbox**: list with adviser name, establishment, subject, status, last activity, unread marker; filters by
  status (default: open + answered; *Archived* shows archived reports), adviser, and the extracted fields `route` / error code / app version; search on
  subject.
- **Report view**: thread (oldest first) with reply box and image attach; header actions *Mark solved*,
  *Make dev-todo*; side panel with the screenshot (click to enlarge) and a **JSON viewer** (collapsible tree,
  `requests` with failing ones highlighted, a *Download JSON* button).
- **Chats inbox**: one row per adviser with last message and unread marker; chat view with reply box.
- Shared inbox: every admin sees everything; any admin may reply. Advisers see admin messages signed
  «فريق الدعم» (support team); admins see which admin wrote each message **(call)**.
- Read state for the admin side is shared: one admin opening a thread marks it read for all admins **(call)**.
- Admin access to a report's screenshot/snapshot is recorded in the audit log (`AuditService`), as attestation access
  already is — they contain an adviser's student data in the beta **(call)**.

---

## 9. Notifications and email

- New notification kinds: `SUPPORT_REPORT_REPLY`, `SUPPORT_CHAT_REPLY` (to the adviser), `SUPPORT_REPORT_NEW`,
  `SUPPORT_REPORT_ADVISER_REPLY`, `SUPPORT_CHAT_NEW_MESSAGE` (to every active admin). Clicking one opens the thread.
- **Email (call)**: an adviser gets an email when an admin message is still unread after 1 hour (one email per
  message, at most one per thread per hour). Job every 15 minutes. Admins get no email — the bell and inbox are enough.
- Polling: an open thread/chat polls for new messages every 5 s (`?after=<lastId>`), inbox lists every 30 s, only
  while the tab is visible.

---

## 10. Data model (sketch)

```
support_reports
  id, adviser_user_id → users, subject, description, status (OPEN|ANSWERED|SOLVED),
  capture_level (FULL|TECHNICAL), screenshot_file_id → files (nullable), snapshot_file_id → files,
  route, help_screen_key, app_version, error_codes text[],   -- copied out of the snapshot for filtering
  dev_todo_id → dev_todos (nullable), solved_at, last_message_at,
  adviser_last_read_at, admin_last_read_at, archived_at, timestamps
support_report_messages
  id, report_id → support_reports (cascade), author_user_id → users, body, created_at, emailed_at
support_report_message_files
  message_id → support_report_messages (cascade), file_id → files
support_chats
  id, adviser_user_id → users UNIQUE, last_message_at, adviser_last_read_at, admin_last_read_at
support_chat_messages
  id, chat_id → support_chats (cascade), author_user_id → users, body, help_screen_key, created_at, emailed_at
```

New `FileKind`s: `SUPPORT_SCREENSHOT` (PNG/JPEG) and `SUPPORT_SNAPSHOT` (`application/json` — `sniff.ts` needs to
accept it). The support module serves its files itself via `openInternal()` with its own authorization (owner
adviser, or admin).

**API (sketch)** — adviser: `GET /support/config`, `POST /support/reports` (multipart), `GET /support/reports`,
`GET /support/reports/:id`, `GET /support/reports/:id/messages?after=`, `POST /support/reports/:id/messages`,
`POST /support/reports/:id/solve`, `GET /support/chat`, `GET /support/chat/messages?after=`,
`POST /support/chat/messages`, `GET /support/files/:id`. Admin: the same under `/admin/support/...` plus
`POST /admin/support/reports/:id/dev-todo` and chat lists/replies per adviser.

---

## 11. Retention

- **No cleanup at the switch (user, 2026-12-10)**: reports captured at FULL during the beta keep their full JSON
  after the level changes to TECHNICAL. The current work is the beta; the switch only changes what *new* reports
  capture.
- **Nothing is deleted (user, 2026-12-10).** Solved reports are **archived** 90 days after `solved_at` **(call: the
  90 days)** by a daily job that sets `archived_at`. Archived reports keep their thread, screenshot and JSON; they
  leave the default lists and appear under an **Archived** filter (admin inbox) and an **Archived** tab (adviser's
  My reports). An admin can archive a solved report earlier or unarchive it. An adviser reply on an archived report
  leaves it archived; only an admin unarchives or reopens it **(user: admins alone change status)**.
- Chat messages: kept **(call)**.

---

## 12. Left to the builder

- Which DOM-to-image library (e.g. `modern-screenshot` or `html-to-image`); verify Arabic fonts (self-hosted woff2)
  and RTL render correctly, and that the capture excludes nothing important (open dialogs/popovers should appear).
- Exact component structure, the JSON viewer implementation, Arabic copy, empty states, and help articles + `HELP_SCREENS`
  entries for the new pages.
- How the app version reaches the browser (build-time env from `package.json` is fine).
- Whether reply images reuse the multipart upload of the report endpoint or a separate upload step.
- Migration shape, indexes, and repository split — following the backend skill.
