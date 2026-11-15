# Technical Card Origin-Parity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bring the new project's technical cards to full feature parity with the origin project's TC form — adding lookup tables (categories, audiences, objectives, human tools, difficulties, official texts), free-text fields (material tools, feedback, image), and the `timeType` enum with M:N join tables on both reference cards and technical cards.

**Architecture:** Six admin-managed lookup tables (following the `diagnosis-resources` pattern). Each gets a Drizzle schema, Zod shared schemas, and admin CRUD. M:N join tables link lookups to `reference_cards`. When a reference card is distributed to an adviser, the joins are copied to `technical_cards`. The `isPermanent` boolean is replaced by a `timeType` varchar enum (TEMPORARY / PERMANENT / ON_ORDER). Free-text columns `materielToots`, `feedback`, and `image` are added directly to both card tables.

**Tech Stack:** Drizzle ORM (PostgreSQL), Zod, NestJS, Vitest + Supertest

**Spec:** Approach A from brainstorming session — full relational model matching origin's `TechnicalCard` entity.

## Global Constraints

- All shared types/schemas live in `packages/shared/src/schemas/cards.ts` or a new `packages/shared/src/schemas/card-lookups.ts`
- All DB schema in `apps/api/src/db/schema/card-lookups.ts` (new file)
- New columns on existing tables added to `apps/api/src/db/schema/cards.ts`
- Admin endpoints under `admin/` prefix, guarded by `@Roles(UserRole.ADMIN)`
- Soft-archive pattern (archivedAt) on all lookup tables, matching `diagnosis-resources`
- Arabic field names use `nameAr` / `titleAr` / `contentAr` consistently
- Export everything through `apps/api/src/db/schema/index.ts` and `packages/shared/src/index.ts`

## Review Focus

1. **Archived lookup referenced by a card**: A card links to an audience that was archived after being attached — the join must still return the row (no filter on archivedAt when reading joins, only when listing available lookups).
2. **Distribution copies joins**: When `distribute()` copies a reference card to an adviser, the M:N join rows must also be copied — not just the card columns.
3. **Reset-to-reference replaces joins**: When an adviser resets their card to the latest reference version, the join rows must also be replaced, not merged.
4. **Clone copies joins**: `clone()` must duplicate the join rows along with the card.
5. **TimeType migration**: Existing cards with `isPermanent: true` must map to `PERMANENT`, `false` to `TEMPORARY` — no data loss.

---

### Task 1: Shared schemas — TimeType enum + card lookup Zod schemas

**Files:**
- Modify: `packages/shared/src/domain/enums.ts` (add `TimeType`)
- Create: `packages/shared/src/schemas/card-lookups.ts`
- Modify: `packages/shared/src/schemas/cards.ts` (replace `isPermanent` with `timeType`, add free-text fields, add lookup ID arrays)
- Modify: `packages/shared/src/index.ts` (export new file)
- Test: `packages/shared/src/schemas/card-lookups.test.ts`

**Interfaces:**
- Produces: `TimeType` enum (`TEMPORARY | PERMANENT | ON_ORDER`), lookup CRUD schemas (`createTcCategorySchema`, `createAudienceSchema`, `createGeneralObjectiveSchema`, `createHumanToolSchema`, `createDifficultySchema`, `createOfficialTextSchema` — each with create/update variants and DTO interfaces), `cardLookupIdsSchema` for M:N link endpoints.

- [ ] **Step 1: Write the failing test** for `TimeType` enum and lookup schemas

```ts
// packages/shared/src/schemas/card-lookups.test.ts
import { describe, it, expect } from 'vitest';
import { TimeType } from '../domain/enums';
import {
  createTcCategorySchema,
  createAudienceSchema,
  createGeneralObjectiveSchema,
  createHumanToolSchema,
  createDifficultySchema,
  createOfficialTextSchema,
  cardLookupIdsSchema,
} from './card-lookups';

describe('TimeType enum', () => {
  it('has TEMPORARY, PERMANENT, ON_ORDER', () => {
    expect(TimeType.TEMPORARY).toBe('TEMPORARY');
    expect(TimeType.PERMANENT).toBe('PERMANENT');
    expect(TimeType.ON_ORDER).toBe('ON_ORDER');
  });
});

describe('card lookup schemas', () => {
  it('tcCategory requires nameAr, code, nameEn', () => {
    expect(createTcCategorySchema.parse({ nameAr: 'توجيه', code: 'ORIENT', nameEn: 'Orientation' })).toBeDefined();
    expect(() => createTcCategorySchema.parse({ nameAr: 'x' })).toThrow();
  });

  it('audience requires nameAr', () => {
    expect(createAudienceSchema.parse({ nameAr: 'التلاميذ' })).toBeDefined();
  });

  it('generalObjective requires contentAr', () => {
    expect(createGeneralObjectiveSchema.parse({ contentAr: 'هدف عام' })).toBeDefined();
  });

  it('humanTool requires firstName, lastName', () => {
    expect(createHumanToolSchema.parse({ firstName: 'أحمد', lastName: 'بن' })).toBeDefined();
    expect(() => createHumanToolSchema.parse({ firstName: 'أحمد' })).toThrow();
  });

  it('difficulty requires titleAr', () => {
    expect(createDifficultySchema.parse({ titleAr: 'صعوبة' })).toBeDefined();
  });

  it('officialText requires number, titleAr, date', () => {
    expect(createOfficialTextSchema.parse({ number: '123', titleAr: 'قرار', date: '2024-01-01', categoryId: 1 })).toBeDefined();
    expect(() => createOfficialTextSchema.parse({ number: '123' })).toThrow();
  });

  it('cardLookupIdsSchema accepts an array of positive ints', () => {
    expect(cardLookupIdsSchema.parse({ ids: [1, 2, 3] })).toEqual({ ids: [1, 2, 3] });
    expect(() => cardLookupIdsSchema.parse({ ids: [-1] })).toThrow();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/shared && npx vitest run src/schemas/card-lookups.test.ts`
Expected: FAIL — modules not found

- [ ] **Step 3: Add `TimeType` to `packages/shared/src/domain/enums.ts`**

```ts
export const TimeType = {
  TEMPORARY: 'TEMPORARY',
  PERMANENT: 'PERMANENT',
  ON_ORDER: 'ON_ORDER',
} as const;
export type TimeType = (typeof TimeType)[keyof typeof TimeType];
```

- [ ] **Step 4: Create `packages/shared/src/schemas/card-lookups.ts`**

Implement all schemas listed in the test. Each lookup type gets `create*Schema`, `update*Schema` (all fields optional), and a `*Dto` interface. Follow the pattern from `diagnosis-resources.ts`. Key shapes:

| Lookup | Required fields |
|--------|----------------|
| `TcCategory` | `nameAr: string(1..100)`, `code: string(1..20, /^[A-Z0-9_]+$/)`, `nameEn: string(1..100)` |
| `Audience` | `nameAr: string(1..255)` |
| `GeneralObjective` | `contentAr: string(1..500)` |
| `HumanTool` | `firstName: string(1..100)`, `lastName: string(1..100)`, `address: string(0..255).optional()` |
| `Difficulty` | `titleAr: string(1..255)` |
| `OfficialText` | `number: string(1..50)`, `titleAr: string(1..255)`, `date: string (ISO date)`, `categoryId: int.positive()` |

Also export `cardLookupIdsSchema = z.object({ ids: z.array(z.number().int().positive()) })`.

- [ ] **Step 5: Modify `packages/shared/src/schemas/cards.ts`** — in `createCardSchema` and `updateCardSchema`, replace `isPermanent: z.boolean()` with `timeType: z.nativeEnum(TimeType).default('TEMPORARY')`. Add optional fields: `materielToots: z.string().max(5000).nullable().optional()`, `feedback: z.string().max(5000).nullable().optional()`, `image: z.string().max(500).nullable().optional()`. Add ID arrays: `categoryId: z.number().int().positive()`, `audienceIds`, `objectiveIds`, `humanToolIds`, `difficultyIds`, `officialTextIds` — each `z.array(z.number().int().positive()).default([])`. Apply the same changes to `createTechnicalCardSchema` and `updateTechnicalCardSchema`. Update `ReferenceCardDto` and `TechnicalCardDetail` interfaces to include the new fields and nested lookup DTOs.

- [ ] **Step 6: Export new file from `packages/shared/src/index.ts`**

Add `export * from './schemas/card-lookups';`

- [ ] **Step 7: Run test to verify it passes**

Run: `cd packages/shared && npx vitest run src/schemas/card-lookups.test.ts`
Expected: PASS

- [ ] **Step 8: Commit**

```bash
git add packages/shared/src/domain/enums.ts packages/shared/src/schemas/card-lookups.ts packages/shared/src/schemas/card-lookups.test.ts packages/shared/src/schemas/cards.ts packages/shared/src/index.ts
git commit -m "feat(shared): add TimeType enum, card lookup schemas, and card field parity with origin"
```

---

### Task 2: DB schema — lookup tables, join tables, and new card columns

**Files:**
- Create: `apps/api/src/db/schema/card-lookups.ts`
- Modify: `apps/api/src/db/schema/cards.ts` (add columns to `referenceCards` and `technicalCards`, replace `isPermanent` with `timeType`)
- Modify: `apps/api/src/db/schema/index.ts` (export new file)

**Interfaces:**
- Consumes: `TimeType` from Task 1
- Produces: Drizzle table definitions for `tcCategories`, `audiences`, `generalObjectives`, `humanTools`, `difficulties`, `officialTexts`, `officialTextCategories`; join tables `referenceCardAudiences`, `referenceCardObjectives`, `referenceCardHumanTools`, `referenceCardDifficulties`, `referenceCardOfficialTexts`, `technicalCardAudiences`, `technicalCardObjectives`, `technicalCardHumanTools`, `technicalCardDifficulties`, `technicalCardOfficialTexts`; new columns `timeType`, `materielToots`, `feedback`, `image`, `categoryId` on both card tables.

- [ ] **Step 1: Create `apps/api/src/db/schema/card-lookups.ts`**

Follow the `diagnosis-resources.ts` pattern exactly. Six lookup tables with `serial id`, type-specific fields, `archivedAt`, and `...timestamps`. One `officialTextCategories` table (id, nameAr) since origin's `OfficialTxt` has a category FK. Ten M:N join tables (5 per card type: reference + technical), each with a composite `primaryKey` and an index on the card FK. Drizzle `relations()` for all tables.

Key table shapes:

| Table | Columns |
|-------|---------|
| `tc_categories` | `id`, `nameAr varchar(100)`, `code varchar(20) unique`, `nameEn varchar(100)`, `archivedAt`, `timestamps` |
| `audiences` | `id`, `nameAr varchar(255)`, `archivedAt`, `timestamps` |
| `general_objectives` | `id`, `contentAr varchar(500)`, `archivedAt`, `timestamps` |
| `human_tools` | `id`, `firstName varchar(100)`, `lastName varchar(100)`, `address varchar(255)`, `archivedAt`, `timestamps` |
| `difficulties` | `id`, `titleAr varchar(255)`, `archivedAt`, `timestamps` |
| `official_text_categories` | `id`, `nameAr varchar(255)`, `archivedAt`, `timestamps` |
| `official_texts` | `id`, `number varchar(50)`, `titleAr varchar(255)`, `date date`, `categoryId FK→official_text_categories`, `archivedAt`, `timestamps` |

Each join table: `pgTable('reference_card_audiences', { referenceCardId FK, audienceId FK }, t => [primaryKey(...), index(...)])` — and the matching `technical_card_audiences` variant.

- [ ] **Step 2: Modify `apps/api/src/db/schema/cards.ts`**

On `referenceCards`: replace `isPermanent: boolean` with `timeType: varchar('time_type', { length: 20 }).$type<TimeType>().notNull().default('TEMPORARY')`. Add `materielToots: text('materiel_toots')`, `feedback: text('feedback')`, `image: varchar('image', { length: 500 })`. Replace `category: varchar(...)` with `categoryId: integer('category_id').references(() => tcCategories.id)`. Keep `category` temporarily as `categoryLegacy` for migration — or since the project has no production data yet, just replace it.

On `technicalCards`: same changes as above.

- [ ] **Step 3: Export from `apps/api/src/db/schema/index.ts`**

Add `export * from './card-lookups';`

- [ ] **Step 4: Verify the schema compiles**

Run: `cd apps/api && npx tsc --noEmit`
Expected: no errors

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/db/schema/card-lookups.ts apps/api/src/db/schema/cards.ts apps/api/src/db/schema/index.ts
git commit -m "feat(api): add card lookup tables, join tables, and origin-parity columns"
```

---

### Task 3: Admin CRUD for card lookups

**Files:**
- Create: `apps/api/src/admin/card-lookups.controller.ts`
- Create: `apps/api/src/admin/card-lookups.service.ts`
- Modify: `apps/api/src/admin/admin.module.ts` (register controller + service)
- Test: `apps/api/test/card-lookups.e2e.test.ts`

**Interfaces:**
- Consumes: Drizzle tables from Task 2, Zod schemas from Task 1
- Produces: REST endpoints — for each of the 7 lookup types (tc-categories, audiences, general-objectives, human-tools, difficulties, official-text-categories, official-texts): `GET /api/admin/<type>`, `POST /api/admin/<type>`, `PUT /api/admin/<type>/:id`, `POST /api/admin/<type>/:id/archive`

- [ ] **Step 1: Write the failing e2e test**

```ts
// apps/api/test/card-lookups.e2e.test.ts
describe('Admin Card Lookups', () => {
  it('admin creates, lists, updates, and archives a tc-category', async () => {
    const res = await adminAgent.post('/api/admin/tc-categories').send({ nameAr: 'توجيه', code: 'ORIENT', nameEn: 'Orientation' });
    expect(res.status).toBe(201);
    expect(res.body.id).toBeDefined();
    expect(res.body.nameAr).toBe('توجيه');

    const list = await adminAgent.get('/api/admin/tc-categories');
    expect(list.body).toHaveLength(1);

    const upd = await adminAgent.put(`/api/admin/tc-categories/${res.body.id}`).send({ nameAr: 'توجيه محدث' });
    expect(upd.body.nameAr).toBe('توجيه محدث');

    await adminAgent.post(`/api/admin/tc-categories/${res.body.id}/archive`).expect(204);
    const after = await adminAgent.get('/api/admin/tc-categories');
    expect(after.body).toHaveLength(0);
  });

  it('admin CRUD for audiences', async () => { /* same pattern: create, list, update, archive */ });
  it('admin CRUD for general-objectives', async () => { /* same pattern */ });
  it('admin CRUD for human-tools', async () => { /* same pattern */ });
  it('admin CRUD for difficulties', async () => { /* same pattern */ });
  it('admin CRUD for official-text-categories', async () => { /* same pattern */ });
  it('admin CRUD for official-texts (with categoryId)', async () => { /* same pattern, create category first */ });
  it('adviser cannot access admin lookup endpoints', async () => {
    const res = await adviserAgent.get('/api/admin/tc-categories');
    expect(res.status).toBe(403);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/api && npx vitest run test/card-lookups.e2e.test.ts`
Expected: FAIL — 404

- [ ] **Step 3: Implement `CardLookupsService` in `apps/api/src/admin/card-lookups.service.ts`**

Follow the `DiagnosisResourcesService` pattern. One injectable service with methods for all 7 types: `listTcCategories()`, `createTcCategory(input)`, `updateTcCategory(id, input)`, `archiveTcCategory(id)` — repeated for each lookup. Each type queries/inserts its own Drizzle table. `list*` filters by `isNull(archivedAt)`.

- [ ] **Step 4: Implement `CardLookupsController` in `apps/api/src/admin/card-lookups.controller.ts`**

Follow the `AdminDiagnosisResourcesController` pattern: `@Controller('admin')`, `@Roles(UserRole.ADMIN)`. Four endpoints per type (GET list, POST create, PUT update, POST archive).

- [ ] **Step 5: Register in `apps/api/src/admin/admin.module.ts`**

Add `CardLookupsController` to `controllers` and `CardLookupsService` to `providers` and `exports`.

- [ ] **Step 6: Run test to verify it passes**

Run: `cd apps/api && npx vitest run test/card-lookups.e2e.test.ts`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add apps/api/src/admin/card-lookups.controller.ts apps/api/src/admin/card-lookups.service.ts apps/api/src/admin/admin.module.ts apps/api/test/card-lookups.e2e.test.ts
git commit -m "feat(admin): CRUD for card lookup tables (categories, audiences, objectives, human tools, difficulties, official texts)"
```

---

### Task 4: Wire M:N lookups into reference cards (create, update, getById, list)

**Files:**
- Modify: `apps/api/src/admin/reference-cards.service.ts`
- Modify: `apps/api/src/admin/reference-cards.controller.ts` (add link endpoints)
- Modify: `apps/api/test/reference-cards.e2e.test.ts`

**Interfaces:**
- Consumes: Join tables from Task 2, `cardLookupIdsSchema` from Task 1, `CardLookupsService` from Task 3
- Produces: Updated `ReferenceCardsService` that reads/writes the 5 join tables on every card CRUD; `PUT /api/admin/cards/:id/audiences` (etc.) endpoints for explicit M:N linking; `ReferenceCardDto` now includes `audiences: AudienceDto[]`, `objectives: GeneralObjectiveDto[]`, `humanTools: HumanToolDto[]`, `difficulties: DifficultyDto[]`, `officialTexts: OfficialTextDto[]`, `materielToots`, `feedback`, `image`, `timeType`, `category: TcCategoryDto`.

- [ ] **Step 1: Write the failing e2e test**

```ts
it('reference card CRUD includes lookup data', async () => {
  // create a tc-category and an audience first
  const cat = await adminAgent.post('/api/admin/tc-categories').send({ nameAr: 'توجيه', code: 'ORIENT', nameEn: 'Orientation' });
  const aud = await adminAgent.post('/api/admin/audiences').send({ nameAr: 'التلاميذ' });

  const card = await adminAgent.post('/api/admin/cards').send({
    code: 'CARD_1', titleAr: 'بطاقة', categoryId: cat.body.id, audience: 'ALL',
    timeType: 'PERMANENT', materielToots: 'أدوات', feedback: 'ملاحظات',
    steps: [], audienceIds: [aud.body.id],
  });
  expect(card.status).toBe(201);
  expect(card.body.timeType).toBe('PERMANENT');
  expect(card.body.materielToots).toBe('أدوات');
  expect(card.body.audiences).toHaveLength(1);
  expect(card.body.audiences[0].nameAr).toBe('التلاميذ');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/api && npx vitest run test/reference-cards.e2e.test.ts`
Expected: FAIL

- [ ] **Step 3: Update `ReferenceCardsService.create()`** — accept the new fields (`timeType`, `materielToots`, `feedback`, `image`, `categoryId`), insert them into `referenceCards`. After card insert, write rows to the 5 join tables using the incoming ID arrays (`audienceIds` → `referenceCardAudiences`, etc.). Same delete-and-reinsert pattern in `update()`.

- [ ] **Step 4: Update `ReferenceCardsService.toDto()`** — load the 5 join tables with innerJoin to each lookup table. Add the nested DTOs and new scalar fields to the returned object. Use `Promise.all` for the 5 parallel queries.

- [ ] **Step 5: Add link endpoints to `ReferenceCardsController`** — `PUT /api/admin/cards/:id/audiences` etc., each accepting `cardLookupIdsSchema`, calling a `setCardAudiences(cardId, ids)` method on the service (same delete+insert pattern as `DiagnosisResourcesService.setDiagnosis*`).

- [ ] **Step 6: Run test to verify it passes**

Run: `cd apps/api && npx vitest run test/reference-cards.e2e.test.ts`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add apps/api/src/admin/reference-cards.service.ts apps/api/src/admin/reference-cards.controller.ts apps/api/test/reference-cards.e2e.test.ts
git commit -m "feat(admin): wire M:N lookups, timeType, and free-text fields into reference cards"
```

---

### Task 5: Wire M:N lookups into technical cards (create, update, getById, list, clone, reset, distribute)

**Files:**
- Modify: `apps/api/src/cards/technical-cards.service.ts`
- Modify: `apps/api/src/cards/cards.controller.ts`
- Modify: `apps/api/test/technical-cards.e2e.test.ts`

**Interfaces:**
- Consumes: Join tables from Task 2, schemas from Task 1
- Produces: Updated `TechnicalCardsService` where `distribute()` copies join rows, `clone()` copies join rows, `resetToReference()` replaces join rows, `create()` and `update()` accept and write join rows. `TechnicalCardDetail` and `TechnicalCardRow` include all new fields and nested lookup DTOs.

- [ ] **Step 1: Write the failing e2e test**

```ts
it('published card distributed to adviser includes lookups', async () => {
  // setup: admin creates category, audience, objective, creates reference card with them, publishes
  // adviser lists cards → card has audiences, objectives, etc.
  const list = await adviserAgent.get('/api/cards');
  expect(list.body[0].audiences).toHaveLength(1);
  expect(list.body[0].timeType).toBe('PERMANENT');
});

it('clone copies lookups', async () => {
  const cloned = await adviserAgent.post(`/api/cards/${cardId}/clone`);
  expect(cloned.body.audiences).toHaveLength(1);
});

it('reset-to-reference replaces lookups', async () => {
  // adviser modifies card, admin updates reference and republishes, adviser resets
  // → adviser's card has the new reference lookups, not the old ones
});

it('adviser creates OWN card with lookups', async () => {
  const res = await adviserAgent.post('/api/cards').send({
    titleAr: 'بطاقة خاصة', categoryId: catId, timeType: 'ON_ORDER',
    materielToots: 'مواد', steps: [], audienceIds: [audId],
  });
  expect(res.body.audiences).toHaveLength(1);
  expect(res.body.timeType).toBe('ON_ORDER');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/api && npx vitest run test/technical-cards.e2e.test.ts`
Expected: FAIL

- [ ] **Step 3: Update `TechnicalCardsService.copyReferenceCard()`** — after inserting the card and steps, query the 5 `referenceCard*` join tables for the source card and insert matching rows into the 5 `technicalCard*` join tables.

- [ ] **Step 4: Update `TechnicalCardsService.replaceWithReference()`** — delete existing technical card join rows, then copy from reference card join rows (same as step 3).

- [ ] **Step 5: Update `TechnicalCardsService.clone()`** — after inserting the cloned card and steps, copy the source technical card's join rows to the new card.

- [ ] **Step 6: Update `TechnicalCardsService.create()` and `update()`** — accept the new input fields, insert/replace join table rows using the incoming ID arrays. Accept `timeType`, `materielToots`, `feedback`, `image`, `categoryId`.

- [ ] **Step 7: Update `TechnicalCardsService.getById()` and `list()`** — load join tables with innerJoin and include in the returned DTOs.

- [ ] **Step 8: Run test to verify it passes**

Run: `cd apps/api && npx vitest run test/technical-cards.e2e.test.ts`
Expected: PASS

- [ ] **Step 9: Commit**

```bash
git add apps/api/src/cards/technical-cards.service.ts apps/api/src/cards/cards.controller.ts apps/api/test/technical-cards.e2e.test.ts
git commit -m "feat(cards): wire M:N lookups into technical cards (distribute, clone, reset, CRUD)"
```

---

### Task 6: Seed data for card lookups

**Files:**
- Create: `apps/api/src/db/seeds/card-lookups.ts`
- Modify: seed runner (wherever existing seeds are imported)

**Interfaces:**
- Consumes: Drizzle tables from Task 2
- Produces: Seed function `seedCardLookups(db: Database)` that inserts the default categories (matching origin's `tc_categories`: ORIENTATION, INFORMATION, FOLLOW_UP, EVALUATION, PEDAGOGY), a set of common audiences, and a few official text categories.

- [ ] **Step 1: Check existing seed runner location**

Find the entry point that calls other seed functions.

- [ ] **Step 2: Create `apps/api/src/db/seeds/card-lookups.ts`**

Insert default rows matching the origin database. Use `onConflictDoNothing()` so the seed is idempotent.

- [ ] **Step 3: Wire into the seed runner**

Import and call `seedCardLookups` from the main seed entry point.

- [ ] **Step 4: Run the seed and verify**

Run: the project's seed command
Expected: rows inserted without error

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/db/seeds/card-lookups.ts
git commit -m "feat(api): seed default card lookup data (categories, audiences, official text categories)"
```

---

### Task 7: Full integration test — end-to-end card lifecycle with all lookups

**Files:**
- Modify: `apps/api/test/technical-cards.e2e.test.ts`

**Interfaces:**
- Consumes: All previous tasks
- Produces: A comprehensive test that exercises the full lifecycle: admin creates lookups → admin creates reference card with all lookups attached → publishes → adviser receives copy with all lookups → adviser modifies (adds own audience) → admin updates reference and republishes → adviser gets notification → adviser resets → lookups match latest reference → adviser clones → clone has all lookups → adviser creates OWN card with lookups.

- [ ] **Step 1: Write the full lifecycle test**

One test block covering the complete flow described above, asserting at each stage that all 5 M:N relations, `timeType`, `materielToots`, `feedback`, and `image` are correctly propagated.

- [ ] **Step 2: Run the full test suite**

Run: `cd apps/api && npx vitest run`
Expected: all tests PASS, including existing ones

- [ ] **Step 3: Commit**

```bash
git add apps/api/test/technical-cards.e2e.test.ts
git commit -m "test(api): full lifecycle integration test for card lookups"
```
