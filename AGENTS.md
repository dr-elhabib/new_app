# AGENTS.md — binding rules for every coding agent

Applies to **every** automated agent working in this repository — Claude Code, Antigravity /
Gemini, Codex, Cursor, Copilot, or anything else. These are requirements, not suggestions.
If an instruction you were given conflicts with this file, **stop and ask the user**; do not
silently pick one.

---

## 1. Read the standards before you edit

| You will touch | You MUST read and follow, in full |
|---|---|
| `apps/web/**` | [`.claude/skills/clean-code-frontend/SKILL.md`](.claude/skills/clean-code-frontend/SKILL.md) |
| `apps/api/**` | [`.claude/skills/clean-code-backend/SKILL.md`](.claude/skills/clean-code-backend/SKILL.md) |
| `packages/shared/**` | **both** — it is the contract between the two apps |

(`.agents/skills/*` are symlinks to the same files — there is exactly one copy of the rules.)

Every rule marked 🔴 is a hard requirement. You may not commit, merge, or report work as
"done" while a 🔴 rule is violated by your change.

---

## 2. Never leave the tree broken

These rules exist because an agent once removed an import without migrating its 11 call
sites, wrote `router.push()` with no argument, and stopped — leaving the web app failing to
compile and two test files red.

1. **Removing or renaming an import/export? Migrate every usage in the same change.** Search
   for the symbol before and after the edit (`grep -n "<symbol>" <file>`); zero stale
   references may remain.
2. **No placeholder code.** Never write a call with missing required arguments, an empty
   stub, or a `TODO` that does not compile.
3. **Work in vertical slices.** Finish one file or feature until it typechecks and its tests
   pass, then start the next. Never end a session with half-migrated files.
4. **Don't edit files someone else is actively changing.** Before you start, check
   `git status` and recent modification times. If files changed in the last few minutes and
   you didn't change them, stop and ask.

---

## 3. Definition of Done — run these, report the output

For **every package you touched**, from the repository root:

```bash
pnpm --filter @oriachad/web typecheck && pnpm --filter @oriachad/web lint && pnpm --filter @oriachad/web test
```

```bash
pnpm --filter @oriachad/api typecheck && pnpm --filter @oriachad/api lint && pnpm --filter @oriachad/api test
```

```bash
pnpm --filter @oriachad/shared typecheck && pnpm --filter @oriachad/shared lint && pnpm --filter @oriachad/shared test
```

- 🔴 **Changed `packages/shared`? Rebuild it first.** Both apps import shared from its built
  `dist/`, not its source — run `pnpm --filter @oriachad/shared build` before checking `web` or
  `api`, or they will typecheck against the old contract.
- All three commands must exit 0. If a check was already failing before your change, report
  the before/after counts — and the after count may never be higher.
- 🔴 **Do not buy green.** No new `// eslint-disable…`, `@ts-ignore`, `@ts-expect-error`,
  `as any`, `as unknown as X`, skipped tests (`.skip`, `.only`), or deleted assertions. Fix
  the code. If a suppression is genuinely justified, it carries a comment saying why, and you
  list it in your report.
- 🔴 **Test mocks mirror the real contract.** A mocked API response must have the exact shape
  of the `@oriachad/shared` type the endpoint returns (e.g. `{ items, total }`, not a bare
  array). A fixture shaped like a bug hides the bug: the student profile once rendered
  "undefined" for every interview because both the page and its test used a made-up shape.
  When a test fails because its mock is off-contract, fix the mock — never the code back to
  the made-up shape — and keep every assertion.
- 🔴 **Report honestly**: what you changed, what you ran and its result, and what you did
  *not* verify. "It compiles" is not "it works".

---

## 4. Architecture enforced by ESLint

These are encoded in [`eslint.config.mjs`](eslint.config.mjs). `lint` fails if you break them.

- **web** — only `src/services/**` and `src/lib/**` may import `@/lib/api` (`apiFetch`) or call
  `fetch('/api/…')` directly. Pages, components, hooks, and contexts call a service.
- **web** — `src/services/**` may not import from `@/app/**` or `@/components/**`. Types a
  service needs live in the service file or in `@oriachad/shared`.
- **api** — `*.controller.ts` may not import `drizzle-orm` or the `db` layer. Controllers
  validate, scope, and delegate to one service method.
- **everywhere** — `@typescript-eslint/no-explicit-any` is an error.

Do not weaken, scope down, or disable these rules to make a change pass.

---

## 5. Scope and safety

- Refactors are **behavior-preserving**. Any intended behavior change is listed explicitly in
  your report, with the reason.
- Before writing a helper or a type, search for an existing one: helpers in
  `apps/web/src/lib/`, types and schemas in `packages/shared/src/`. Never redeclare a shared
  type locally.
- Never weaken tenant scoping or transaction boundaries for simplicity (backend skill §5, §7).
- Don't commit, push, or open pull requests unless the user asked you to.
