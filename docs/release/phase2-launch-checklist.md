# Phase 2 launch checklist (Release 2: live by September)

Backlog items 2.27 (pilot with real advisers) and 2.29 (September launch) are human work. Everything the code can prove is
already covered by tests; this list is what is left for people to do, decide and sign off.

Fill the **Owner** and **Date** columns as you go. A row is done only when the *Proof* column is true.

## 0. What the tests already prove

| Check | Where | How to run |
|---|---|---|
| The whole adviser journey, from sign-up to a working year (activation, profile, imports, previous-year grades, past schooling, term lock, year program, a finished task and its journal entry, offline-safe interview submit, follow-up, annual report, setup checklist) | `apps/api/test/pilot-flow.e2e.test.ts` | `pnpm --filter @oriachad/api test test/pilot-flow.e2e.test.ts` |
| The same journey in a browser: sign-up, student import, grade import with the unmatched-student panel, an interview written offline | `apps/web/e2e/pilot.spec.ts` | needs the built apps, a migrated and seeded database and `SEED_ADMIN_PASSWORD`; `pnpm --filter @oriachad/web test:e2e`. It creates one adviser (`pilot+<time>@pilot.local`), so run it on a staging database, not on production |
| Security and isolation (every route declares its access, other advisers' data answers 404) | `apps/api/test/route-audit.test.ts`, owner-isolation tests in every module | `pnpm test` |

> The browser spec was written against the page source and **has not been run yet**. Run it once on staging before the pilot and
> fix any selector that moved.

## 1. Pilot (2.27)

| # | Item | Proof | Owner | Date |
|---|---|---|---|---|
| 1.1 | 3–5 pilot advisers chosen, a mix of middle schools and lycées | Names and schools listed here | | |
| 1.2 | Each pilot adviser's **real** files collected and anonymised where needed: students, professors, grades of last year (annual) and of at least one term | Files stored outside the repository, one folder per school | | |
| 1.3 | Pilot accounts created on staging and activated; each adviser walks the setup checklist on their own files | Today page shows the setup checklist complete for each | | |
| 1.4 | Imports checked on the real files: unmatched students, unknown subject headers, title rows, comma decimals | Every real file imports, or a bug is filed for it | | |
| 1.5 | Past schooling tried on last year's real annual results: the default rules give believable lists | An adviser confirms the diagnoses look right, or the admin edits the rules | | |
| 1.6 | Pilot feedback triaged: each item labelled *blocks launch*, *fix after launch* or *won't fix* | Triage table below is filled | | |
| 1.7 | All *blocks launch* items closed, each with a regression test in the module that owns it | Tests green in CI | | |

### Pilot feedback triage

| Date | Adviser | What happened | Decision | Issue |
|---|---|---|---|---|
| | | | | |

## 2. Production readiness

| # | Item | Proof | Owner | Date |
|---|---|---|---|---|
| 2.1 | Production database created; migrations applied (`node dist/db/migrate.js`); no pending migration | Migration table matches `apps/api/src/db/migrations` | | |
| 2.2 | **Backup and restore rehearsed**: a dump (`db-backup.sh`) restored into an empty database and the app started on it | Date of the rehearsal and the time it took | | |
| 2.3 | Mail sent for real: `MAIL_TRANSPORT=smtp` (the default is `console`, which only prints), `MAIL_FROM` on a domain with SPF and DKIM; a real sign-up mail, an activation mail and a reset-code mail received outside the company | Screenshots or headers kept | | |
| 2.4 | Secrets set in production only: database URL, `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` (not the `change-me-…` defaults), SMTP credentials, `SEED_ADMIN_PASSWORD` changed after the first sign-in | Reviewed by a second person | | |
| 2.5 | Uploads directory (`STORAGE_DIR`) on a persistent, backed-up volume | A file survives a container restart | | |
| 2.6 | HTTPS in front of the web and the API; cookies are `Secure` | Checked in the browser | | |
| 2.7 | Error tracking and usage counters visible to the admin | An induced error shows up | | |
| 2.8 | Changelog available to the API: `docs/CHANGELOG.ar.json` is **not** in the API image, so set `CHANGELOG_PATH` to a copy (or copy the file into the image). Update it for the release | "عن التطبيق" shows the new entries | | |
| 2.9 | Scheduled jobs registered: follow-up inactivity (07:00) and sensitive-data purge (03:00) run; **the subscription expiry reminder job is not scheduled yet** (see 5.1) | A job log line per day | | |

## 3. Content the admin publishes

| # | Item | Proof | Owner | Date |
|---|---|---|---|---|
| 3.1 | School year 2027/2028 created and **published** (dates, three terms with exam dates, holidays). Until it is published the app keeps last year as "current" and the trial would end with it | The year selector shows it and it becomes current on its start date | | |
| 3.2 | Reference cards entered and published to the right school types, each with steps picked from the lists | Admin usage shows the cards copied on activation | | |
| 3.3 | Diagnosis catalogue reviewed by domain experts (supports, legal procedures, directions) | Sign-off recorded | | |
| 3.4 | **Analysis rules reviewed.** The seed adds default past-schooling rules only on a fresh database; on an existing one the admin adds them from each diagnosis's "شروط الاقتراح" page. Until then the analysis says "no rules" | An adviser sees results on a pilot file | | |
| 3.5 | Help articles read by an adviser (about 40, one per screen) and corrected | Edited in `/admin/help` | | |
| 3.6 | Old-school terms and expected subjects: professors' subject assignments entered, so the completeness board expects the right subjects | Board matches what advisers expect | | |

## 4. Announcement and switch-over (2.29)

| # | Item | Proof | Owner | Date |
|---|---|---|---|---|
| 4.1 | Announcement text approved (draft below) and sent to every adviser | Sent copy kept | | |
| 4.2 | Sign-up opens; the admin members queue is staffed for the first weeks | Rota | | |
| 4.3 | Old Oriachad switched to **read-only for past years** (no new data) and kept until the agreed date | Banner shown; a write attempt is refused | | |
| 4.4 | Help centre and the about dialog checked in production | Version shown | | |

### Announcement draft (Arabic)

> السادة مستشارو التوجيه والإرشاد المدرسي والمهني،
>
> ابتداءً من [التاريخ] يُعتمد تطبيق **أوريّاشاد 2** بدل التطبيق الحالي. يبدأ كل مستشار بحساب جديد وبيانات جديدة تُستورد من ملفات المنصة (التلاميذ، الأساتذة، النتائج) ويرافقه معالج الإعداد خطوة بخطوة.
>
> - التسجيل من الرابط: [الرابط]، مع إرفاق شهادة العمل، ويُفعَّل الحساب بعد مراجعة المشرف.
> - يبقى التطبيق الحالي متاحًا **للاطلاع فقط** على السنوات السابقة حتى [التاريخ].
> - في كل صفحة زر «؟» للمساعدة، ولمشاكل الاستعمال راسلونا على [البريد].
>
> بالتوفيق للجميع.

## 5. Known open items (decide before launch)

| # | Item | Why it matters | Owner | Date |
|---|---|---|---|---|
| 5.1 | `ExpiryJob` (15-day subscription reminder) is registered as a provider but **never scheduled** | Advisers get no reminder before their plan lapses | | |
| 5.2 | `apps/api/test/files.e2e.test.ts` "MAX_UPLOAD_BYTES+1 → UPLOAD_TOO_LARGE" fails: the test sets `process.env` after the app has loaded its configuration, so the 10 MB limit applies and the type check answers first | The upload limit itself is unproven by a test | | |
| 5.3 | The shared test helper `createCurrentYear` builds a school year relative to the calendar year, so on dates after 5 July the "current" test year has already ended; tests that need a live subscription build their own years (as the pilot test does) | Tests that depend on the date can fail between July and September | | |
| 5.4 | The web pages `/login`, `/signup`, `/pending` have help articles but no "؟" button (they sit outside the app shell) | New users cannot open help before signing in | | |
| 5.5 | "Save result" for analyses (`analysis_snapshots`) and weighted averages are not built (phase 3 and 4); analysis steps in a task are ticked by hand | Advisers can tick an analysis step without opening it | | |

### Deferred from the final code review

Fixed before merge: foreign ids in request bodies, Excel serial dates, Ministry grade sheets, past-year writes, twins, returning
students, offline sign-out, the new-interview pickers, print escaping, previous-year professors, the catalogue menu entry. Left for
after the pilot (none loses or leaks data):

| # | Item | Owner | Date |
|---|---|---|---|
| 5.6 | Two tabs that write the same interview offline: the second draft is refused for good and the sync pill never clears | | |
| 5.7 | `PUT /auth/attestation` sends an ACTIVE adviser back to PENDING; the plan allows it only while PENDING or REJECTED | | |
| 5.8 | The purge job leaves the confidential notes of group interviews of departed students; a CANCELLED interview can still be conducted; cancelling a DONE interview leaves its journal entry | | |
| 5.9 | Confidential notes are returned by the interview list and the Today payload (the plan keeps them to the single interview) | | |
| 5.10 | Interview list date filter excludes the "to" day (UTC midnight) | | |
| 5.11 | A concurrent term lock or sign-up with the same e-mail answers 500 instead of 409; school-year update and card distribution are not in one transaction; `technical_cards.school_year_id` has no foreign key | | |
| 5.12 | The grade import keeps an existing enrollment in another class but writes the grades with the import's class (completeness and class views can disagree) | | |
| 5.13 | Hand-rolled dialogs lack `role="dialog"`, Escape and a focus trap; a few physical left/right classes in RTL pages | | |
| 5.14 | The student import has no "skip row" screen: a duplicate row means editing the file | | |

## 6. Rollback plan

Decide **before** launch who can say "stop", and rehearse the steps once on staging.

1. **Stop new sign-ups**: switch the sign-up page to a maintenance notice (or close the route at the proxy).
2. **Switch the old app back to read-write** for the current year (undo 4.3) so advisers can keep working while the problem is fixed.
3. **Application bug**: redeploy the previous image tag. Migrations are forward-only, so a rollback must be compatible with the current schema; if a migration made it incompatible, restore the pre-launch dump (2.2) instead.
4. **Data problem**: restore the last good dump into a fresh database, point the app at it, and tell the advisers which hours of data were lost. The advisers' source files (Ministry exports) rebuild students, classes and grades in minutes.
5. **Tell the advisers**: send a short message with what happened, what is safe, and when to expect the next update.

| Role | Name | Phone |
|---|---|---|
| Decides to roll back | | |
| Runs the rollback | | |
| Talks to advisers | | |
