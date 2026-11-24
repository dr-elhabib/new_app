---
name: clean-code-backend
description: Engineering standards for the Oriachad API (apps/api — NestJS, Drizzle, Zod) — controller→service→repository→data layering, Unit of Work and transactions, multi-tenant authorization, validation and error semantics, idempotency, concurrency, migrations, and the shared contract with the web app. Use when writing, reviewing, or refactoring anything in apps/api, before creating a module/controller/service, and during code review.
---

# Oriachad Backend Engineering Standards

Written for engineers who own features end to end. The browser half is
`clean-code-frontend`; the two meet at `@oriachad/shared` (§2).

Stack: **NestJS 10 + Drizzle ORM + Zod**, multi-tenant by adviser, Arabic-first, with an
offline-capable client that **will** retry your endpoints.

## Agent contract — exact rules, no interpretation

If you are an automated agent, the rules in this box are **literal**. Do not reinterpret,
scope down, or "apply the spirit of" them. Process rules (never leave the tree broken,
Definition of Done) are in [`AGENTS.md`](../../../AGENTS.md) and bind you as well.

1. **Controllers don't touch data.** A `*.controller.ts` never imports `drizzle-orm` or the
   `db` layer (`../db/…`) and never uses `this.db`. It validates, resolves scope, calls
   **one** service method, and returns. *ESLint enforces the import rule.*
2. **Validate at the edge.** Every `@Body()` and every structured `@Query()` is parsed with
   `new ZodValidationPipe(<schema from @oriachad/shared>)`. Path ids use `ParseIntPipe`.
3. **Tenant scope on every query.** Every query over tenant data filters by the caller's
   `OwnerScope` (`ownedBy(...)` / adviser id). Every id that comes from the client is
   ownership-asserted (`assertStudentsOwned`, `assertGroupOwned`, …) before it's used.
   "Exists but not yours" → `AppError(ErrorCode.NOT_FOUND)`.
4. **Errors.** Throw only `new AppError(ErrorCode.<CODE>, details?)`. Never
   `HttpException`, `new Error(...)`, or a bare string. Missing code → add it to
   `@oriachad/shared`.
5. **Responses are views.** Return `@oriachad/shared` `*View` types built by a mapper — never
   a raw Drizzle row.
6. **Unit of Work & Repositories.** Data access is encapsulated in repositories. A use case
   that writes more than one row/table commits all-or-nothing in one Unit of Work (transaction).
   Services coordinate the use case and demarcate the Unit of Work (`this.db.transaction(async (tx) => …)`);
   repositories accept the executor (`tx`) as their first parameter, execute within that boundary,
   and never open their own transaction.
7. **No mass assignment.** Build insert/update payloads field by field from validated input;
   never spread a request object into the DB.
8. **No PII in logs.** Log ids, never names or `confidentialNotes`.
9. **No `any`, no new suppressions.** `@typescript-eslint/no-explicit-any` is an error. Type
   Drizzle results with the schema's inferred types (`typeof table.$inferSelect`) or the
   query's return type. Don't add `eslint-disable`, `@ts-ignore`, or `@ts-expect-error` to
   get green.
10. **Behavior-preserving.** A refactor changes structure, not behavior — and never weakens
    scoping (§5) or transactions (§7). List any intended behavior change explicitly.

## How to read this

Rules are tagged by severity. Seniority is knowing which tier you're in.

- 🔴 **Blocking** — security, data integrity, or the cross-stack contract. Never merge.
- 🟡 **Should fix** — maintainability debt. Merge only with an agreed follow-up, said out
  loud in the PR.
- 🟢 **Judgment** — defaults a reasoned argument can override. Put the reason in the PR.

Thresholds here are **review triggers, not laws**. The real question is always *how many
reasons does this class have to change* — line counts are the cheapest proxy for it.

On this codebase, one asymmetry governs everything: a maintainability mistake costs a
refactor, an authorization mistake costs another adviser's students' confidential records.
Those are not the same tier and are never traded off against each other.

---

## 1. What we optimize for

In priority order, when they conflict:

1. **Data integrity and tenant isolation** — no cross-tenant read, no half-applied write,
   no lost update. Not negotiable (§5, §6).
2. **Correctness under retry and concurrency** — the client is offline-capable and *will*
   send the same request twice (§8, §9).
3. **Cost of the next change** — can someone else safely add a field next week?
4. **Performance** — measured, at realistic data volumes.

---

## 2. The contract: `@oriachad/shared` 🔴

The API's public surface is a typed contract compiled into the web app. Treat it as such.

- Zod schemas, `*View` types, `ErrorCode`, and pure domain helpers
  (`formatInterviewNumber`, `todayInAlgiers`) live in `@oriachad/shared`, imported by both apps.
- 🔴 One schema serves both sides: `interviewCreateSchema` validates the request here and
  types the form there. Never define a parallel shape.
- 🔴 Responses are typed `*View` models produced by a mapper — never a raw Drizzle row spread
  into JSON. A DB row is an implementation detail; leaking it couples the client to your
  column names and leaks columns you didn't mean to send.
- 🟡 Shared-type changes are cross-stack: **additive, server first.** Add the optional field,
  deploy, then consume it in the web app. Removing or renaming a field is a two-step
  deprecation, never one PR.
- 🔴 `InterviewExport = Omit<InterviewView, 'confidentialNotes'>` is a privacy boundary
  expressed in the type system. When you add a sensitive field, extend that `Omit` — and
  check every export, print, log, and notification path (§11).

---

## 3. Layering: controller → service → repository → data 🔴

```
HTTP ─► Controller        ─► Service               ─► Repository          ─► Drizzle
        validate + scope       rules + invariants       queries + mapping      (tx / this.db)
        + delegate             + Unit of Work           + owner scope
```

### Controller — the HTTP boundary, nothing more
Validate, resolve scope, call **one** service method, return.

- 🔴 No business logic, no `this.db`, no Drizzle imports in a controller.
- Use the framework, don't re-implement it: `@Body(new ZodValidationPipe(schema))`,
  `ParseIntPipe`, `@Scope() scope: OwnerScope`, `@AdviserScoped()`, `@AllowPreviousYear()`.
- HTTP concerns (status codes, headers, `@Res`) live here and only here. The service returns
  domain results and knows nothing about HTTP.

```ts
@Post()
async create(
  @Scope() scope: OwnerScope,
  @Body(new ZodValidationPipe(interviewCreateSchema)) body: InterviewCreateInput,
): Promise<InterviewView> {
  return this.interviewsService.create(scope, body);   // delegate — that's the whole method
}
```

### Service — the use case & Unit of Work
Owns invariants, ownership checks, business rules, events, and Unit of Work demarcation. Takes
`scope` plus typed input; delegates persistence to repositories; returns a shared view type.

- 🔴 Services coordinate domain logic and define transaction boundaries (Unit of Work). They do
  not build low-level Drizzle queries or write raw SQL.
- 🟡 When a service outgrows its budget (§13), split by **concern** — reads vs. writes, or
  extract a coordinator — not by alphabet.
- A service calling three other services with intertwined rules usually wants to be two
  services plus one coordinator.

### Repository — the data boundary
Owns query construction, Drizzle operators, join optimizations, and row-to-view mapping.

- 🔴 Encapsulates all database interactions for its aggregate/entity.
- Accepts the Unit of Work executor (`tx`) so it can participate in atomic transactions.
- Always owner-scoped (§5).

---

## 4. SOLID, practically

- **S** — one service, one bounded concern. Interviews rules are not follow-ups rules; that's
  why they're separate services in one module. Don't let a service absorb a neighbour's rules
  because the import was convenient.
- **O** — 🟡 per-type `if/else` chains become a config map keyed by the discriminant. Adding a
  resource kind or outcome should be one entry, not edits across ten methods.
- **L** — 🔴 shared helpers (`ownedBy`, `assertStudentsOwned`) behave identically for every
  caller. Never special-case one caller inside a shared helper; that's how a security helper
  silently stops helping.
- **I** — create input is not update input. Keep DTOs narrow and separate rather than one fat
  schema with half the fields optional serving three endpoints.
- **D** — 🔴 dependencies arrive by constructor injection: `@Inject(DB) db: Database`,
  `DiagnosesService`, `AppEvents`. Never `new` a service or open a connection inside a method.
  This is precisely what lets us test rules against a mocked `db`.
- 🟡 Over ~6 constructor dependencies, the class has too many jobs. Split it.

---

## 5. Multi-tenancy and authorization 🔴

Every adviser sees only their own data. This is the rule we never break, and the one a
reviewer checks first.

- 🔴 Every tenant-serving controller carries `@AdviserScoped()` and takes `@Scope() scope: OwnerScope`.
- 🔴 **Every query is owner-scoped.** Filter with `ownedBy(...)` / the scope's adviser id. A
  bare `where eq(interviews.id, id)` is a cross-tenant read, whether or not today's UI can
  reach it. Authorization is a property of the query, not of the caller's good intentions.
- 🔴 Assert ownership of **every referenced id** before acting — `assertStudentsOwned`,
  `assertGroupOwned`. A missing assert on a nested id (the `studentIds` of a group interview,
  a `followUpId`, a `diagnosisId`) is the classic IDOR here.
- 🔴 "Exists but not yours" returns `NOT_FOUND`, never `FORBIDDEN`. Don't confirm existence.
- 🔴 Authorization happens server-side, always. The client hiding a button is UX, not security.
- 🟡 New endpoint touching tenant data ships with a test proving adviser B can't read adviser
  A's row. That test is the deliverable, not a nice-to-have.

---

## 6. Validation and the trust boundary 🔴

- 🔴 Every body and query is parsed by a shared Zod schema via `ZodValidationPipe` at the
  controller. No hand-rolled `if (!body.x)`.
- **Parse once, at the edge.** Past the pipe, the service trusts the *shape* and checks only
  *business invariants*: does this student belong to this adviser, is this interview already
  `DONE`, is this transition legal. Re-validating shape downstream means two places to update
  and one to forget.
- 🔴 Schemas are allow-lists. Never pass a client object straight into an insert/update —
  mass-assignment is how `adviserId`, `status`, or `schoolYearId` get overwritten by a crafted
  payload. Build the DB payload field by field from validated input.
- 🟡 Validate at the boundary of *trust*, not just of HTTP: data from imports, jobs, and
  third parties gets the same treatment.

---

## 7. Data access, repositories, and Unit of Work 🔴

### Repositories as the data boundary 🔴
Data access is encapsulated in `<entity>.repository.ts`. Services call repositories rather
than building SQL/Drizzle queries in the use case.

- 🔴 **Every repository method is owner-scoped.** Scope (`OwnerScope` or `adviserId`) is a required
  parameter, never assumed, never bypassed. A repository is where §5 tenant isolation is physically
  enforced on every query.
- 🔴 **Repositories accept the Unit of Work executor (`tx`) as their first parameter.**
  Defaulting to `this.db` when no transaction is active allows the repository to run single queries
  or participate in an external transaction seamlessly:
  ```ts
  async findById(executor: Database, scope: OwnerScope, id: number): Promise<InterviewView | null> {
    const [row] = await executor.select().from(...).where(and(ownedBy(interviews, scope), eq(interviews.id, id)));
    return row ? toInterviewView(row) : null;
  }
  ```
- 🔴 Repositories return typed models / shared `*View` types built by a row mapper — never raw Drizzle
  rows, driver results, or `any`.
- Intent-named domain methods (`findOwnedById`, `insertWithNextNumber`, `listByStudent`) — no
  generic `query(sql)` escape hatches.
- The service decides *when* and *under what rules*; the repository owns *how to persist and fetch*.
  Business rules do not leak downward into repositories.

### Unit of Work — atomic use cases 🔴
A use case that modifies multiple rows, across one or more repositories, commits **all-or-nothing**.
In Drizzle, the transaction handle *is* the Unit of Work.

```ts
await this.db.transaction(async (tx) => {
  const interview = await this.interviewsRepo.create(tx, scope, input);   // same Unit of Work…
  await this.attendanceRepo.replace(tx, interview.id, input.studentIds);  // …same atomic context
  await this.events.record(tx, 'interview.created', interview.id);
}); // commits once; any throw rolls back everything
```

- 🔴 **Repositories never open their own transaction.** The service orchestrates the Unit of Work
  and passes `tx` down to every participating repository. A repository opening its own transaction
  commits independently, shattering atomicity and leaving half-written data on failure.
- 🔴 **Never span a Unit of Work across external calls** — HTTP, email, push notifications, queue
  dispatch. Holding locks across network calls invites connection pool exhaustion and deadlocks.
  Perform external side effects **after** commit; persist database events inside the `tx`.
- 🟡 Choose the boundary deliberately: wrapping a whole batch import in one Unit of Work means
  one bad row discards 500 valid ones. Per-item Units of Work with collected error reports is
  often the correct pattern. Specify your choice and rationale.

### Performance 🟡
- 🔴 No N+1. `for (const id of ids) await this.db…` is a red flag — fetch with `inArray(...)`
  and group in memory, or join.
- Every scoped/filtered/sorted column that matters needs an index. Check the query plan before
  claiming it's fine at 10k rows.
- 🟡 Every list endpoint is paginated with a server-enforced max. The client asking for
  `limit=100` and filtering in the browser is a bug on both sides (§11 of the frontend skill);
  the server shouldn't make it possible to ask for everything.
- Keep the row→view mapper in one place, not copy-pasted across list/get/update.
- 🔴 No raw SQL with interpolated input. Drizzle operators and parameters only.

---

## 8. Errors, failure semantics, and idempotency 🔴

- 🔴 Throw the domain error: `throw new AppError(ErrorCode.NOT_FOUND)`,
  `throw new AppError(ErrorCode.CONFLICT, { … })`. `app-error.filter.ts` maps it to the
  response and the Arabic message — it is the only place that shapes error output.
- 🔴 No scattered `HttpException`, no `throw new Error('...')`, no bare strings. If no code
  fits, add one to `@oriachad/shared` so the client can branch on it.
- 🔴 Never leak internals — stack traces, SQL, driver text, another tenant's data. The Arabic
  message a user sees and the detail an engineer needs are different audiences.
- Fail fast: assert existence, ownership, and state at the top, then do the work. A method that
  validates halfway through is a method that writes halfway through.

### Idempotency 🔴
Our client works offline and retries. Design for duplicate delivery.

- 🔴 Any state-changing endpoint the client may retry must be **idempotent or
  duplicate-detecting**. The existing pattern is the model: `POST /interviews/submit` keys on
  `clientSubmissionId` and answers **201 when new, 200 with the first result on a repeat** —
  a retry is a no-op, not a second interview. Follow it; don't invent a second scheme.
- 🟡 Deduplicate on a client-supplied key inside the transaction (a unique constraint), not with
  a prior `SELECT` — the check-then-insert race is exactly what a flaky network produces.
- State transitions are guarded, not blind: conducting an already-`DONE` interview is a
  `CONFLICT`, not a silent second write.

---

## 9. Concurrency 🔴

Two advisers, two tabs, one retry — assume all of it.

- 🔴 Read-modify-write over HTTP is a lost update unless you guard it. Prefer a single
  conditional statement (`UPDATE … WHERE status = 'SCHEDULED'`) and check the affected-row
  count over `SELECT`, decide in JS, `UPDATE`.
- 🔴 Sequence allocation (the yearly interview number) runs inside the transaction with the
  existing `withAdviserLock` pattern. Don't invent a parallel locking scheme, and don't compute
  `max(number) + 1` outside a lock — two concurrent creates will collide.
- 🟡 Hold locks for the shortest possible span, and always in the same order across code paths,
  or you've written a deadlock.
- 🟢 In-process locks (a `Map` of promises, as today) protect one instance only. They're
  adequate for a single node and become wrong the day we scale out — flag it if you're adding a
  new one rather than quietly extending the pattern.

---

## 10. Modules and dependency injection 🟡

- One module per bounded area, declaring its `controllers`, `providers`, and the `exports`
  others may use. Cross-module access goes through an **exported service**, never by reaching
  into internals.
- 🟡 `forwardRef` is a smell, not a solution. The `forwardRef(() => AdminModule)` in
  `CaseworkModule` says two modules are entangled: usually two services want to be one, or a
  third should own the shared piece. Don't add another without naming the cycle in the PR.

---

## 11. Observability and privacy 🔴

- 🔴 **Never log PII or confidential content** — no student names, no `confidentialNotes`, no
  full request bodies. Log identifiers (`interviewId`, `adviserId`) and let an authorized
  reader join. The `confidentialNotes` omission in `InterviewExport` is pointless if the value
  is sitting in a log line.
- Log at boundaries with enough context to trace one request; make failures findable without
  replaying them.
- 🟡 Domain events (`AppEvents`) are part of the use case: record them in the same transaction
  when they're rows, and fire external notifications after commit so a failed email can't roll
  back a saved interview.
- 🟡 A new slow path gets a measurement, not a hope.

---

## 12. Migrations and compatibility 🔴

Schema changes are the riskiest thing we ship, because they're the hardest to undo.

- 🔴 **Additive and backward-compatible by default.** Add nullable columns or columns with
  defaults; deploy the server that tolerates both shapes before the one that requires the new
  one. Old code and new code run simultaneously during a deploy — write for that.
- 🔴 Drops and renames are a multi-step deprecation: stop writing, backfill, stop reading, then
  drop. Never in the PR that introduces the replacement.
- 🟡 Backfills over large tables run in batches, not one statement that locks the table.
- 🟡 Every migration is reviewed for its lock behavior and is reversible in practice — "we'd
  restore a backup" is not a rollback plan.
- Generated migrations (`drizzle-kit generate`) get **read** before committing. The tool is a
  drafting aid, not an authority.

---

## 13. Complexity signals

Review triggers, not laws. Crossing one means *justify or split*.

| Signal | Look | Hard look |
|---|---|---|
| Controller file | 150 lines | 250 lines |
| Service file | 300 lines | 500 lines |
| Method | 40 lines | 60 lines |
| Controller method | 10 lines | 20 lines |
| Constructor dependencies | 4 | 6 |
| Nesting depth in a method | 3 | 4 |

For calibration: controllers here are healthy (~40–180 lines) — keep them that way. Services
are not: **1230** and **696** lines. That drift happened one reasonable commit at a time, which
is the actual lesson.

---

## 14. Testing 🟡

- Services are unit-tested with a mocked `db` and mocked collaborators — DI exists to make this
  easy, so use it.
- 🔴 Tenant isolation has explicit tests: "adviser B cannot read/modify adviser A's interview".
  Treat this as part of the feature, not as coverage.
- State machines get tests for the illegal transitions, not just the happy path. Retries and
  duplicate submissions get tests (§8).
- 🔴 Refactors run the suite before and after; behavior must not change. "It compiles" is not
  verification.
- A reported bug earns a failing test first. Don't claim done without the passing output.

---

## 15. Review protocol

Cite the rule, say the tier, propose the fix.

**🔴 Blocks the merge**
- [ ] A tenant query without an owner scope, or a referenced id without an ownership assert.
- [ ] Authorization decided anywhere but the server; existence revealed via `FORBIDDEN`.
- [ ] Client object passed into an insert/update (mass assignment).
- [ ] Input not validated by a shared Zod schema at the boundary.
- [ ] Multi-table write outside a Unit of Work (single transaction), or a repository opening its own.
- [ ] Direct Drizzle query construction in a service instead of delegating to a repository.
- [ ] Transaction spanning an external HTTP/mail/queue call.
- [ ] Retryable endpoint with no idempotency story.
- [ ] Read-modify-write with no guard against lost updates.
- [ ] Raw throw / leaked internals instead of `AppError(ErrorCode.…)`.
- [ ] Raw DB row returned instead of a `*View`; or a sensitive field added without extending
      the export `Omit`.
- [ ] PII or confidential content in a log.
- [ ] Destructive or non-backward-compatible migration in a single step.
- [ ] N+1 query.
- [ ] Business logic or `this.db` in a controller.

**🟡 Needs a follow-up on record**
- [ ] Over a complexity signal (§13) without justification; >6 constructor deps.
- [ ] Per-type branching where a config map belongs.
- [ ] Unpaginated or unbounded list endpoint; missing index on a filtered column.
- [ ] New `forwardRef` without the cycle explained.
- [ ] New service/scoping logic untested.

**🟢 Discuss**
- [ ] Granularity of repositories (e.g. aggregate root vs. child entity).
- [ ] Transaction boundary choice (batch-wide vs. per-item).
- [ ] In-process locking being extended.

---

## 16. Guardrails against over-engineering 🟢

- Repositories are intent-driven, concrete, and domain-focused. Never build a generic repository
  abstraction (`Repository<T>`) or generic `query(sql)` escape hatches — Drizzle is already the
  query builder. Write explicit domain methods (`findOwnedById`, `insertWithNextNumber`).
- Don't build the generic version for one caller. Generalize on the second real use case, with
  both in front of you.
- 🔴 The one thing never cut for simplicity's sake: tenant scoping, repository boundaries, and
  transaction correctness (§5, §7). Everything else is negotiable; those are the rules that protect
  against data corruption and tenant leakage.
- Deleting code is a legitimate and often best contribution.

---

## Applying this

1. **Before writing** — name the tier: controller (boundary), service (rules), repository
   (persistence). If it spans tiers, it's more than one change.
2. **While writing** — never write a query without its scope filter (§5), and decide the
   transaction boundary before the first `await` (§7).
3. **Before opening the PR** — run §15 against your own diff, starting with the 🔴 list.
4. **In review** — cite rule and tier. Distinguish "this is wrong" from "I'd have done it
   differently"; only one blocks a merge.
