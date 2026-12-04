# Streams and Specialties Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:**
- Separate **stream** (شعبة) from **specialty** (تخصص) across the whole system.
- Rename `TM` to «الهندسة».
- Add a specialty catalogue, each adviser's offered specialties, and one specialty per class.
  - A class's specialty is detected from its name, or filled automatically when the school offers only one.

**Architecture:** the work lands in three steps, in this order:
1. A behaviour-preserving rename: every `specialty` identifier that means the stream becomes `stream`.
2. The «الهندسة» display name, with import recognition kept.
3. The specialty feature: pure detection in `@oriachad/shared`, the tables and services in `apps/api`, and the UI in
   `apps/web`.

**Tech Stack:** pnpm/turbo monorepo; NestJS + Drizzle (Postgres) + Zod; Next.js App Router + React; Vitest.

**Spec:** `docs/superpowers/specs/2026-12-04-streams-and-specialties-design.md`. Read it with this plan.

## Global Constraints

- **Read the skills first.** Before touching `apps/api/**` read `.claude/skills/clean-code-backend/SKILL.md`; before
  `apps/web/**` read `.claude/skills/clean-code-frontend/SKILL.md`; for `packages/shared/**` read both (AGENTS.md §1).
- **No production data.** Schema changes are single migrations on a re-seedable database. The single-step column rename
  in Task 1 is a **pre-release exception to backend skill §12 🔴**. List it in the final report.
- **Rebuild shared before checking the apps.** After any change in `packages/shared`, run
  `pnpm --filter @oriachad/shared build` before checking `web` or `api`.
- **Definition of Done, per touched package, from the repo root:**
  - `pnpm --filter @oriachad/<pkg> typecheck && pnpm --filter @oriachad/<pkg> lint && pnpm --filter @oriachad/<pkg> test`
  - All three commands exit 0.
  - No new `eslint-disable`, `@ts-ignore`, `@ts-expect-error`, `as any`, `as unknown as X`, `.skip` or `.only`.
- **Mocks mirror the real contract.** Mocked responses have the exact `@oriachad/shared` type of the endpoint.
- **Tenancy.** Every adviser query is scoped by `scope.adviserId` (and `scope.yearId` where the table has it).
- **Naming.** شعبة = `stream`, تخصص = `specialty`, in database, code and Arabic labels. `TM.nameAr = 'الهندسة'`.
- **Specialty levels.** `SPECIALTY_LEVELS = ['2AS', '3AS']`. Only streams `TM` and `LE` have specialties.
- **Seed catalogue** (spec §2): codes and names are copied verbatim into Task 3.
- **Unoffered-specialty notice text:**
  `التخصص «{nameAr}» (القسم {code}) غير موجود في التخصصات المتوفرة في المؤسسة، يجب إضافته`
- **Git.** Commit only if the user asked. The commit steps below assume they did. Otherwise leave changes staged and
  report.

## Review Focus

1. **Class names that carry specialty words or abbreviations** («2 ث ت ر ه ك 1», «ثانية ثانوي تقني رياضي هندسة كهربائية 1»,
   «2 ث لغات أجنبية ألمانية 1»). They must still parse to `2AS-TM1` / `2AS-LE1`. Test owned by Task 2.
2. **A label that matches two specialties, or a specialty of another stream.** No assignment, no notice, no crash.
   Test owned by Task 3.
3. **Un-ticking a specialty that classes already use.** Those classes keep their specialty. Test owned by Task 6.
4. **Re-importing the same file.** A class that already has a specialty is never overwritten, and the pending notice is
   not duplicated. Test owned by Task 5.
5. **A middle- or primary-school adviser calling the offer endpoint.** The request is rejected with 422 and nothing is
   stored. Test owned by Task 6.

---

### Task 1: Rename stream-meaning "specialty" to "stream" (no behaviour change)

**Files** (the full list comes from the grep in Step 1):
- Modify: `apps/api/src/db/schema/students.ts:46`. The column becomes `streamId: integer('stream_id').references(() => streams.id)`.
- Create: the next migration under `apps/api/src/db/migrations/` (generated).
- Modify (API): `apps/api/src/students/classes.repository.ts`, `apps/api/src/statistics/statistics.repository.ts`,
  `apps/api/src/analyses/cards/analysis-cards.{repository,service}.ts`,
  `apps/api/src/analyses/term-analysis/term-analysis.repository.ts`,
  `apps/api/src/analyses/past-schooling/past-schooling.repository.ts`, `apps/api/src/grades/grades.repository.ts`,
  `apps/api/src/journal/official-report.repository.ts`, and the API tests listed by the grep.
- Modify (shared): `packages/shared/src/schemas/{classes,statistics,analysis-cards}.ts`,
  `packages/shared/src/domain/analysis-cards/{calculate,casework-summary-part,term-results-part,grades-part,past-schooling-part}.ts`
  and their tests, and `packages/shared/src/help-keys.ts:62`.
- Move: `apps/web/src/app/(app)/analyses/cards/specialty/` → `apps/web/src/app/(app)/analyses/cards/stream/`.
- Modify (web): `components/shell/HeaderQuickActions.tsx`, `components/students/StudentFormDialog.tsx`,
  `components/ui/form/search-selection.types.ts`, `app/(app)/data/classes/[id]/page.tsx`,
  `app/(app)/casework/groups/components/GroupCreateModal.tsx`,
  `app/(app)/casework/interviews/components/InterviewFormModal.tsx`, `components/analyses/cards/part-renderers.tsx`,
  `components/classes/ClassFormDialog.tsx`, the public pages `app/(public)/{outputs,landing}/page.tsx`, and the web
  tests listed by the grep.
- Modify (docs): `docs/analyses/adding-an-analysis.md`. Replace `SPECIALTY` with `STREAM` in the scope list and the
  table.

**Interfaces:**
- **Produces** (later tasks rely on these):
  - `classes.streamId` (DB column `stream_id`).
  - `ClassRow.streamId: number | null` and `ClassRow.streamNameAr: string | null`. They replace
    `specialtyId` / `specialtyNameAr`.
  - `CardScope = 'STUDENT' | 'CLASS' | 'LEVEL' | 'SUBJECT' | 'STREAM' | 'ESTABLISHMENT'`.
  - `PartsByEntity.streams` and `AnalysisCardDataset.streams`. They replace the `specialties` keys.
  - Card class input fields `streamId` / `streamLabel`.
  - The route `/analyses/cards/stream`.

- [ ] **Step 1: Record the baseline.**
  - Run `grep -rnE "specialty|Specialty|SPECIALTY|specialties" apps/api/src apps/api/test apps/web/src packages/shared/src docs/analyses --include=*.ts --include=*.tsx --include=*.md | grep -v /dist/ > /tmp/specialty-before.txt; wc -l /tmp/specialty-before.txt`.
  - Run the three DoD commands for shared, api and web, and note the pass/fail counts.

- [ ] **Step 2: Rename in `packages/shared`.** Apply every identifier and key rename from Interfaces. Leave the
  logic untouched. Then rebuild: `pnpm --filter @oriachad/shared build`.

- [ ] **Step 3: Rename in `apps/api`.**
  - Change the schema column, then run `pnpm db:generate`.
  - drizzle-kit asks whether `stream_id` was renamed from `specialty_id`. Answer **rename**.
  - If the session cannot answer interactive prompts, ask the user to run `pnpm db:generate` in a terminal and choose
    rename.
  - Read the generated SQL. It must be `ALTER TABLE "classes" RENAME COLUMN "specialty_id" TO "stream_id"` plus the
    constraint rename, and nothing else.
  - Rename the API identifiers.

- [ ] **Step 4: Rename in `apps/web`.**
  - Move the route directory, and update `HeaderQuickActions` and `help-keys`.
  - Change the Arabic labels that mean the stream: «الشعبة / التخصص» → «الشعبة», «بطاقة متابعة التخصص» → «بطاقة متابعة الشعبة», «التخصص» in the six-card lists → «الشعبة».

- [ ] **Step 5: Verify the rename is complete.**
  - Run the grep from Step 1 again. It must find **no** remaining stream-meaning use. The only hits allowed are
    unrelated words (for example «متخصص»).
  - Run the DoD commands for shared (after the build), api and web. Expected: all exit 0, with the same test counts as
    the baseline.
  - Run `pnpm db:migrate` on a fresh database (`pnpm db:down && pnpm db:up && pnpm db:migrate && pnpm db:seed`).
    Expected: no errors.

- [ ] **Step 6: Commit** — `refactor: name the class stream "stream" instead of "specialty"`.

---

### Task 2: «تقني رياضي» → «الهندسة», with import recognition kept

**Files:**
- Modify: `packages/shared/src/domain/classes.ts`. Set `STREAM_ARABIC.TM = 'الهندسة'`, and extend the secondary
  branch of `parseClassCode` (lines ~84–150).
- Test: `packages/shared/src/domain/classes.test.ts`.
- Modify: `apps/api/src/db/seeds/curriculum.ts`. Set `STREAMS_SEED` TM to `nameAr: 'الهندسة'`. The insert at line
  143 becomes `.onConflictDoUpdate({ target: streams.code, set: { nameAr: sql\`excluded.name_ar\` } })`.
- Modify: `apps/api/src/journal/report-template-input.ts:131` (label `'الهندسة'`) and
  `apps/api/src/journal/official-report-template.test.ts:115`.
- Modify: `apps/api/src/db/seeds/data/card-lookups.data.ts` and `apps/api/src/db/seeds/data/diagnosis-resources.data.ts`.
  Replace «تقني رياضي» with «الهندسة» in the texts.
- Test: `apps/api/test/imports.e2e.test.ts`, with a new case.

**Interfaces:**
- **Produces:** `parseClassCode(raw)` returns `stream: 'TM'` for names that contain «تقني رياضي», «الهندسة» or
  «هندسة», or that start with the abbreviation «ت ر». It returns `stream: 'LE'` for «لغات أجنبية», «ل ا», or a
  third-language word (المانية، اسبانية، ايطالية). Trailing specialty words never prevent a match.

- [ ] **Step 1: Write the failing tests** in `classes.test.ts`:

```ts
it.each([
  ['ثانية ثانوي تقني رياضي 1', '2AS-TM1'],
  ['ثانية ثانوي تقني رياضي هندسة كهربائية 1', '2AS-TM1'],
  ['2 ث ت ر ه ك 1', '2AS-TM1'],
  ['3 ث الهندسة هندسة مدنية 2', '3AS-TM2'],
  ['2 ث لغات أجنبية ألمانية 1', '2AS-LE1'],
  ['2 ث ل ا اسبانية 3', '2AS-LE3'],
])('parses %s with specialty words to %s', (raw, code) => {
  expect(parseClassCode(raw)?.code).toBe(code);
});
it('labels TM as الهندسة', () => {
  expect(formatStreamAr('TM')).toBe('الهندسة');
  expect(formatClassCodeAr('2AS-TM1')).toBe('ثانية ثانوي الهندسة 1');
});
```

- [ ] **Step 2: Run the tests and check they fail.**
  - Run `pnpm --filter @oriachad/shared test -- classes`.
  - Expected: FAIL on the abbreviated, specialty and الهندسة cases.

- [ ] **Step 3: Implement the matching.**
  - For abbreviations, use word-prefix matching: `normMiddle === 'ت ر' || normMiddle.startsWith('ت ر ')`, and the same
    for «ل ا».
  - Add the الهندسة and third-language includes.
  - Check TM before M, so «رياضيات» is not affected.

- [ ] **Step 4: Run the tests and check they pass.** Then rebuild shared.

- [ ] **Step 5: Add an e2e import test** in `imports.e2e.test.ts`:
  - A secondary adviser imports a student sheet whose `الشعبة` column is «تقني رياضي», year «ثانية», section `1`.
  - Expect a class `2AS-TM1` whose `streamNameAr` is «الهندسة».

- [ ] **Step 6: Update the seeds, the report label and the texts.**
  - Run the api DoD.
  - Run `pnpm db:seed` twice. Expected: no error; `streams.name_ar` for TM is «الهندسة».

- [ ] **Step 7: Commit** — `feat: rename the TM stream to الهندسة`.

---

### Task 3: Specialty catalogue and pure detection

**Files:**
- Create: `packages/shared/src/domain/specialties.ts`, and its test `packages/shared/src/domain/specialties.test.ts`.
- Create: `packages/shared/src/schemas/specialties.ts`.
- Modify: `packages/shared/src/index.ts` (exports).
- Modify: `apps/api/src/db/schema/curriculum.ts`. Add a `specialties` table and an `adviserSpecialties` table
  (`adviser_id` FK users cascade, `specialty_id` FK specialties, unique on the pair).
- Modify: `apps/api/src/db/seeds/curriculum.ts`. Add `SPECIALTIES_SEED` and its insert.
- Modify: `apps/api/test/support/db.ts`. Seed specialties in `resetDb` and export `SPECIALTY_ID`.
- Create: the next migration (generated).

**Interfaces:**
- **Produces:**
  - `SPECIALTY_LEVELS: readonly ['2AS', '3AS']`.
  - `interface SpecialtyRef { id: number; code: string; streamCode: string; nameAr: string; nameVariants: string[] }`.
  - `detectSpecialty(rawLabel: string, catalogue: SpecialtyRef[], streamCode: string | null): SpecialtyRef | null`.
  - `specialtyViewSchema` (`{ id, code, streamCode, streamNameAr, nameAr, nameVariants, orderIndex, retired: boolean }`)
    and its type `SpecialtyView`.
  - `adminSpecialtyInputSchema` (`{ streamCode: 'TM'|'LE', code, nameAr, nameVariants: string[] (1–10), orderIndex }`).
  - `adviserSpecialtiesInputSchema` (`{ specialtyIds: number[] }`, no duplicates).
  - Table `specialties(id serial, code varchar(20) unique, stream_id int FK streams not null, name_ar varchar(100), name_variants text[] not null, order_index int, retired_at timestamptz null)`.

**Seed (verbatim from spec §2):**

| code | stream | nameAr | nameVariants |
|---|---|---|---|
| `ENG_CIV` | TM | هندسة مدنية | هندسة مدنية، مدنية، ه م |
| `ENG_ELEC` | TM | هندسة كهربائية | هندسة كهربائية، كهربائية، كهرباء، ه ك |
| `ENG_MEC` | TM | هندسة ميكانيكية | هندسة ميكانيكية، ميكانيكية، ميكانيك، ه مك |
| `ENG_PROC` | TM | هندسة الطرائق | هندسة الطرائق، الطرائق، طرائق، ه ط |
| `LE_DE` | LE | اللغة الألمانية | ألمانية، المانية، الماني |
| `LE_ES` | LE | اللغة الإسبانية | إسبانية، اسبانية، اسباني |
| `LE_IT` | LE | اللغة الإيطالية | إيطالية، ايطالية، ايطالي |

- [ ] **Step 1: Write the failing tests** in `specialties.test.ts`:
  - `detectSpecialty('2 ث ت ر ه ك 1', CAT, 'TM')` → `ENG_ELEC`.
  - `detectSpecialty('ثانية ثانوي تقني رياضي هندسة مدنية 2', CAT, 'TM')` → `ENG_CIV`.
  - `detectSpecialty('2 ث لغات أجنبية المانية 1', CAT, 'LE')` → `LE_DE`.
  - `detectSpecialty('2 ث ت ر 1', CAT, 'TM')` → `null` (no specialty word).
  - `detectSpecialty('2 ث ت ر مدنية كهربائية 1', CAT, 'TM')` → `null` (ambiguous).
  - `detectSpecialty('2 ث ع ت المانية 1', CAT, 'SE')` → `null` (another stream's specialty).
  - `detectSpecialty('', CAT, 'TM')` → `null`.

- [ ] **Step 2: Run the tests and check they fail.** Run `pnpm --filter @oriachad/shared test -- specialties`.
  Expected: FAIL, "detectSpecialty is not defined".

- [ ] **Step 3: Implement `detectSpecialty`.**
  - Normalise with `normalizeArabic` (`packages/shared/src/text/normalize.ts`).
  - Match each variant as whole words inside the label, restricted to the given `streamCode`.
  - Return the single matching specialty, else `null`.
  - Add the schemas and exports.

- [ ] **Step 4: Run the tests and check they pass.** Then rebuild shared and run the shared DoD.

- [ ] **Step 5: Add the table, the seed and the `resetDb` seeding.**
  - Run `pnpm db:generate` and read the SQL: it must create only `specialties` and `adviser_specialties`.
  - Run the api DoD.

- [ ] **Step 6: Commit** — `feat: add the specialty catalogue, offer table and name detection`.

---

### Task 4: Admin catalogue page and read endpoint

**Files:**
- Create: `apps/api/src/subjects/specialties.controller.ts`, `apps/api/src/subjects/specialties.service.ts` and
  `apps/api/src/subjects/specialties.repository.ts`. Register them in `subjects.module.ts`.
- Test: `apps/api/test/specialties.e2e.test.ts`.
- Create: `apps/web/src/services/specialties.service.ts`, `apps/web/src/app/(admin)/admin/specialties/page.tsx` and
  `apps/web/src/app/(admin)/admin/specialties/specialties.test.tsx`.
- Modify: the admin menu in `packages/shared/src/menu.ts`, plus `menu.test.ts`.

**Interfaces:**
- **Consumes:** `specialtyViewSchema`, `adminSpecialtyInputSchema` (Task 3).
- **Produces:**
  - `GET /api/specialties` (ADVISER, ADMIN) → `SpecialtyView[]`, without retired entries.
  - `GET /api/admin/specialties` → all, retired included.
  - `POST /api/admin/specialties`, `PATCH /api/admin/specialties/:id`, `POST /api/admin/specialties/:id/retire`
    (ADMIN only).
  - Web `specialtiesService.list()`, `.adminList()`, `.create()`, `.update()`, `.retire()`.

- [ ] **Step 1: Write the failing e2e tests.**
  - An admin creates `ENG_TEST`; then `GET /api/specialties` contains it.
  - An adviser gets 403 on `POST /api/admin/specialties`.
  - A retired specialty is missing from `GET /api/specialties` and present in the admin list.
  - A duplicate code returns 409.

- [ ] **Step 2: Run the tests and check they fail.** Run `pnpm --filter @oriachad/api test -- specialties`.
  Expected: FAIL, 404.

- [ ] **Step 3: Implement controller → service → repository.** The controller validates with the Zod schema and
  delegates to one service method each.

- [ ] **Step 4: Run the tests and check they pass.**

- [ ] **Step 5: Build the admin page.**
  - Follow the layout of `app/(admin)/admin/school-years/page.tsx`: a list grouped by stream, a create/edit dialog,
    and a retire action.
  - Web test: the page lists the mocked `SpecialtyView[]` grouped under «الهندسة» and «لغات أجنبية».
  - Run the web DoD.

- [ ] **Step 6: Commit** — `feat: admin specialty catalogue`.

---

### Task 5: Class specialty — detection, automatic fill, pending notice (API)

**Files:**
- Modify: `apps/api/src/db/schema/students.ts` (classes). Add `specialtyId: integer('specialty_id').references(() => specialties.id)` and `pendingSpecialtyId: integer('pending_specialty_id').references(() => specialties.id)`.
- Create: the next migration (generated).
- Create: `apps/api/src/students/class-specialty.service.ts` and `apps/api/src/students/class-specialty.repository.ts`.
- Modify: `apps/api/src/students/classes.service.ts` (`create`, `update`), `apps/api/src/students/classes.repository.ts` (`listRows`, `findDetailById`), `apps/api/src/students/student-import.def.ts` (`commit`) and `apps/api/src/grades/grade-import.def.ts` (class creation at ~199).
- Modify: `apps/api/src/imports/registry.ts:22`, `imports.service.ts` and `imports.controller.ts`. The commit result
  gains `notices`.
- Modify: `packages/shared/src/schemas/classes.ts`. Add `specialtyId`, `specialtyNameAr` and `pendingSpecialty` to
  `classRowViewSchema`, and `specialtyId` to `patchClassSchema`.
- Modify: `packages/shared/src/schemas/imports.ts` (or wherever the commit result type lives). Add
  `notices: SpecialtyNotice[]`.
- Test: `apps/api/test/class-specialty.e2e.test.ts`.

**Interfaces:**
- **Consumes:** `detectSpecialty`, `SPECIALTY_LEVELS`, `SpecialtyRef` and the `adviser_specialties` table (Task 3).
  Tests set the offer by inserting `adviser_specialties` rows directly.
- **Produces:**
  - `interface SpecialtyNotice { classId: number; classCode: string; specialtyId: number; specialtyNameAr: string; messageAr: string }`,
    where `messageAr` is the Global Constraints text.
  - `ClassSpecialtyService.resolveForClasses(tx: Executor, scope: OwnerScope, entries: Array<{ classId: number; rawLabel: string }>): Promise<SpecialtyNotice[]>`.
  - `ClassSpecialtyService.fillFromOffer(tx: Executor, scope: OwnerScope): Promise<number>`. It returns the number of
    classes filled.
  - `ClassRow.specialtyId: number | null`, `ClassRow.specialtyNameAr: string | null`,
    `ClassRow.pendingSpecialty: { id: number; nameAr: string } | null`.
  - `PATCH /api/classes/:id` accepts `{ specialtyId: number | null }`.
  - The import commit response is `{ batchId, committed, notices: SpecialtyNotice[] }`.

**Resolution order** for each entry whose class has `specialty_id IS NULL` and whose level is in `SPECIALTY_LEVELS`
(spec §4):
1. `detectSpecialty(rawLabel, catalogue, classStreamCode)` finds a specialty:
   - **offered** → set `specialty_id`, clear `pending_specialty_id`;
   - **not offered** → set `pending_specialty_id`, and return a notice.
2. Nothing detected, and the adviser offers **exactly one** specialty of the stream → set it.
3. Otherwise → leave it empty.

`fillFromOffer` handles step 2 for all current-year classes of the adviser. It also promotes every
`pending_specialty_id` that is now offered to `specialty_id`.

- [ ] **Step 1: Write the failing e2e tests** in `class-specialty.e2e.test.ts`:
  1. The adviser offers `[ENG_ELEC]`. A student import with class label «ثانية ثانوي تقني رياضي هندسة كهربائية 1»
     gives `2AS-TM1.specialtyId = ENG_ELEC`, and `notices` is empty.
  2. The adviser offers `[ENG_ELEC]`. A label «… هندسة مدنية 2» gives `2AS-TM2.specialtyId = null` and
     `pendingSpecialty.nameAr = 'هندسة مدنية'`. `notices[0].messageAr` equals the Global Constraints text with
     «هندسة مدنية» and `2AS-TM2`.
  3. The adviser offers `[ENG_ELEC]`. A label with no specialty word gets `ENG_ELEC`.
  4. The adviser offers `[ENG_ELEC, ENG_CIV]`. A label with no specialty word gets `null`, and there is no notice.
  5. Re-importing the file of case 2 gives exactly one pending notice, not two. Re-importing the file of case 1 after
     a manual PATCH to `ENG_CIV` leaves `ENG_CIV` (Review Focus 4).
  6. `PATCH { specialtyId: LE_DE }` on a TM class → 422. On a 1AS class → 422. With an unoffered specialty → 422.
     With an offered specialty of the class's own stream → 200.
  7. Manual `POST /api/classes { code: '2 ث ت ر ه ك 1' }` with offer `[ENG_ELEC]` → `ENG_ELEC`.

- [ ] **Step 2: Run the tests and check they fail.** Run `pnpm --filter @oriachad/api test -- class-specialty`.

- [ ] **Step 3: Implement.**
  - Rebuild shared after the schema changes.
  - In `student-import.def.ts commit`, build `entries` from `codeByLabel` (raw label → code → class id). Call
    `resolveForClasses` inside `ctx.tx`. Return the `notices`.
  - The grade import passes `options.classCode` as the raw label.
  - `ClassesService.create` passes `input.code`.
  - Validate `update` in the service: same stream, level in `SPECIALTY_LEVELS`, offered.

- [ ] **Step 4: Run the tests and check they pass.** Then run the shared and api DoD.

- [ ] **Step 5: Commit** — `feat: class specialty from name, single offer and pending notice`.

---

### Task 6: Each adviser's offered specialties

**Files:**
- Modify: `apps/api/src/profile/profile.controller.ts`, `profile.service.ts` and `profile.repository.ts`.
- Test: `apps/api/test/profile-specialties.e2e.test.ts`.
- Modify: `apps/web/src/services/profile.service.ts` and `apps/web/src/app/(app)/establishment/page.tsx`, plus a new
  section component `apps/web/src/app/(app)/establishment/components/OfferedSpecialtiesSection.tsx`.
- Test: `apps/web/src/app/(app)/establishment/establishment.test.tsx`.

**Interfaces:**
- **Consumes:**
  - `adviserSpecialtiesInputSchema` and `SpecialtyView` (Task 3).
  - `ClassSpecialtyService.fillFromOffer(tx, scope)` (Task 5), called after saving.
- **Produces:**
  - `GET /api/profile/specialties` → `{ offered: number[] }`.
  - `PUT /api/profile/specialties` with body `{ specialtyIds }` → `{ offered: number[]; filledClasses: number }`.
  - Web `profileService.getSpecialties()` and `.saveSpecialties(ids)`.

- [ ] **Step 1: Write the failing e2e tests.**
  - A secondary adviser saves `[ENG_ELEC]`, and the `GET` returns it.
  - Adviser B's `GET` does not see adviser A's list.
  - A middle-school adviser's `PUT` returns **422**, and nothing is stored (Review Focus 5).
  - After saving `[ENG_ELEC]`, the adviser's current-year `2AS-TM1` with no specialty now has `ENG_ELEC`, and
    `filledClasses = 1`.
  - Saving `[]` afterwards leaves `2AS-TM1` on `ENG_ELEC` (Review Focus 3).
  - Saving `[ENG_ELEC, ENG_CIV]` fills nothing.
  - A class with `pendingSpecialty` «هندسة مدنية» (`2AS-TM2`): saving `[ENG_ELEC, ENG_CIV]` gives
    `2AS-TM2.specialtyId = ENG_CIV`, and `pendingSpecialty` becomes `null`.

- [ ] **Step 2: Run the tests and check they fail.** Run `pnpm --filter @oriachad/api test -- profile-specialties`.

- [ ] **Step 3: Implement the save.**
  - `ProfileService.saveSpecialties(scope, input)` runs in one `uow.execute`.
  - It replaces the adviser's rows, then calls `ClassSpecialtyService.fillFromOffer(tx, scope)`.
  - It rejects with `AppError(ErrorCode.VALIDATION)` when `principal.schoolType !== 'SECONDARY'`.

- [ ] **Step 4: Run the tests and check they pass.**

- [ ] **Step 5: Build the web section.**
  - The section shows only for secondary advisers.
  - It shows one check list per stream (`TM` «الهندسة», `LE` «لغات أجنبية»), built from `specialtiesService.list()`.
  - A save button shows the toast «تم الحفظ — {n} أقسام أخذت تخصصها تلقائيًا» when `filledClasses > 0`.
  - Web test with contract-shaped mocks.
  - Run the web DoD.

- [ ] **Step 6: Commit** — `feat: offered specialties per adviser`.

---

### Task 7: Class specialty in the web app

**Files:**
- Modify: `apps/web/src/services/classes.service.ts` (patch `specialtyId`) and `apps/web/src/services/imports.service.ts`
  (`notices` in the commit result).
- Modify: `apps/web/src/app/(app)/data/classes/page.tsx` (specialty column and notices banner),
  `apps/web/src/app/(app)/data/classes/[id]/page.tsx` (specialty select) and
  `apps/web/src/components/classes/ClassFormDialog.tsx`.
- Modify: the import result view, which shows `notices`. Find it with `grep -rn "committed" apps/web/src/app`.
- Modify: `components/students/StudentFormDialog.tsx`, `app/(app)/casework/groups/components/GroupCreateModal.tsx`
  and `app/(app)/casework/interviews/components/InterviewFormModal.tsx`. These add `· {specialtyNameAr}` after the
  class.
- Test: `apps/web/src/app/(app)/data/classes/classes.test.tsx` and
  `apps/web/src/app/(app)/data/classes/[id]/class-detail.test.tsx`.

**Interfaces:**
- **Consumes:** `ClassRow.specialtyId/specialtyNameAr/pendingSpecialty`, `PATCH { specialtyId }` and the commit
  `notices` (Task 5); `profileService.saveSpecialties` (Task 6); `specialtiesService.list` (Task 4).

- [ ] **Step 1: Write the failing web tests**, with mocks shaped exactly like `ClassRow[]`:
  - The classes page shows «3 أقسام بلا تخصص» when three 2AS/3AS TM/LE rows have `specialtyId: null`.
  - It shows a notice with the Global Constraints text for a row with `pendingSpecialty`.
  - Clicking «إضافة التخصص» calls `profileService.saveSpecialties` with the current offer plus the pending id.
  - The class detail select lists only the offered specialties of the class's stream.

- [ ] **Step 2: Run the tests and check they fail.** Run `pnpm --filter @oriachad/web test -- classes`.

- [ ] **Step 3: Implement.** Data flows service → page/component, as in the frontend skill. The pickers show the
  specialty after the class name.

- [ ] **Step 4: Run the tests and check they pass.** Then run the web DoD.

- [ ] **Step 5: Final check across all three packages.**
  - Rebuild shared.
  - Run the shared, api and web DoD.
  - Run a fresh database: `pnpm db:down && pnpm db:up && pnpm db:migrate && pnpm db:seed`.
  - Report:
    - the before/after test counts,
    - the §12 pre-release exception (Task 1 single-step rename),
    - anything not verified in a browser.

- [ ] **Step 6: Commit** — `feat(web): class specialties, offer notices and pickers`.
