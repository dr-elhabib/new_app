# Streams and specialties (الشعب والتخصصات) — design

> Status: draft for approval · 2026-12-04
> Prerequisite of `2026-12-04-pre-orientation-design.md`.
> **No production data (user):** the system is not released, so every step assumes an empty or re-seedable database.
> There are no past-year records, no deploy overlap and no data to preserve.
> **(user)** marks decisions taken by the product owner in the design conversation. **(call)** marks the author's
> calls, open to correction.

---

## 1. Intent

In the Algerian secondary school, a **stream** (شعبة) can be split into **specialties** (تخصصات):
- engineering (الهندسة) into civil, electrical, mechanical and process engineering,
- foreign languages into the third language studied.

Today the app knows streams only. Worse, the code calls the stream a "specialty": the `classes.specialty_id` column,
`CardScope 'SPECIALTY'`, and the label «التخصص» on the stream card. So the word "specialty" is already taken by the
wrong meaning.

This project makes the distinction **across the whole system (user)**:

- **Stream** = شعبة.
- **Specialty** = تخصص, which always belongs to one stream.
- The stream «تقني رياضي» is renamed «**الهندسة**» everywhere **(user)**.
- Each establishment declares which specialties it offers. A school may offer **one or several** specialties of a
  stream, or none **(user)**.
- Each class of a stream that has specialties belongs to **exactly one** specialty. There are no mixed classes
  **(user)**.

## 2. The national catalogue (seeded)

Specialties apply to **2AS and 3AS** classes. 1AS classes are common cores and have none **(call)**.

| Stream (code) | Stream name after this project | Specialties (code · name) |
|---|---|---|
| `TM` | **الهندسة** (was «تقني رياضي») | `ENG_CIV` · هندسة مدنية<br>`ENG_ELEC` · هندسة كهربائية<br>`ENG_MEC` · هندسة ميكانيكية<br>`ENG_PROC` · هندسة الطرائق |
| `LE` | لغات أجنبية | `LE_DE` · اللغة الألمانية<br>`LE_ES` · اللغة الإسبانية<br>`LE_IT` · اللغة الإيطالية |
| `ST`, `L`, `SE`, `M`, `GE`, `LP` | unchanged | none |

The admin can add, rename or retire specialties (catalogue page under `/admin`). The seed above is the starting
content and should be confirmed with the domain experts.

Every specialty is displayed with its stream. For example: «هندسة كهربائية — تابعة لشعبة الهندسة».

## 3. Specialties available in each establishment

This is the setting that tells which specialties a school actually offers.

- **Where:** establishment settings → «التخصصات المتوفرة في المؤسسة». Secondary schools only.
- **What the adviser sees:** for each stream that has specialties (`TM`, `LE`), a check list of its specialties.
  Example:

  ```
  الهندسة          ☑ هندسة كهربائية   ☑ هندسة مدنية   ☐ هندسة ميكانيكية   ☐ هندسة الطرائق
  لغات أجنبية      ☐ الألمانية        ☑ الإسبانية      ☐ الإيطالية
  ```

  - Ticking nothing for a stream means the school does not offer that stream's specialties.
  - Ticking one means it offers a single specialty.
  - Ticking several means it offers several.
- **Storage:** `adviser_specialties(adviser_id, specialty_id)`, unique on the pair. It is owned by the adviser, like
  every other school setting (`school_profiles`, classes), and follows backend skill §5: each adviser sees and edits
  only their own **(call)**.
  - In practice one adviser covers one school, so "the adviser's list" is "the school's list".
  - No data is shared between advisers of the same school, so there is no exception to the tenancy rule.
  - It is not per school year **(call)**: a school's offer rarely changes, and changing it never edits past classes.

## 4. The specialty of a class

- **Column:** `classes.specialty_id`, a nullable FK to `specialties`. The name is free after the rename in §5.1.
- **Validation** (shared Zod schema and API):
  - only for 2AS/3AS classes whose stream has specialties,
  - the specialty must belong to the class's stream,
  - on create or change, it must be one the establishment offers.
  
  A class keeps its specialty if the school later stops offering it.
- **Specialty from the class name (user).** When a class is created (manual form, or student import through
  `ClassesService.ensureClasses`), the specialty is first read from the **class name**. Examples: «هندسة كهربائية»,
  an abbreviation such as «ه ك», «ألمانية». Each specialty in the catalogue carries the name variants it is
  recognised by.
  - **Recognised and offered by the school:** the class takes it.
  - **Recognised but not offered:** the class is created **without** a specialty. The adviser is told:
    «التخصص «هندسة مدنية» (القسم 2AS-TM2) غير موجود في التخصصات المتوفرة في المؤسسة، يجب إضافته». The message
    appears in the import result and on the classes page, with a button that adds the specialty to the school's list
    and assigns it to the class(es) concerned.
  - **Not recognised:** the class falls through to the automatic fill below.
  - **Effect on imports:** extra specialty words must never stop a class name from parsing. A name with a specialty
    still resolves to its level, stream and number (`parseClassCode`, `packages/shared/src/domain/classes.ts`), and
    is tested with real Ministry-format names.
- **Automatic fill (user):**
  - When the class name gives no specialty and the school offers **exactly one** specialty of the class's stream, the
    class takes it, both on manual creation and after an import.
  - When the adviser saves the offer list and a stream now has exactly one offered specialty, **that adviser's**
    current-year classes of that stream that have no specialty receive it.
  - With several offered specialties, the adviser picks one per class. The class form and the classes list show only
    the offered ones.
- **Missing specialty:** the classes page shows "3 أقسام بلا تخصص", with a link to each class. This covers classes
  whose name gave no specialty in a school with several, and classes whose specialty is not yet offered.
- **Display (call):**
  - The class code and `formatClassCodeAr` are unchanged (`2AS-TM1`).
  - The specialty is added only where the class itself is managed: the classes list, the class form, the class page,
    the student page and the class pickers. Example: «2 ث الهندسة 1 · هندسة كهربائية».
  - Reports, PDFs and card labels are unchanged in this project.
- **Curriculum is unchanged:** it stays per stream **(call)**. The specialties of one stream share subjects and
  coefficients.

## 5. Work, in order

### 5.1 Rename: "specialty" that means stream → "stream" (user: approach B)

This step is a **pure rename**: no behaviour changes. It must be fully green before §5.2 starts.

- **Database:** one migration renames `classes.specialty_id` to `stream_id`, with its foreign key and index names.
  - **Exception to backend skill §12 🔴, to be listed in the report.** That rule requires a multi-step deprecation for
    renames, because old and new code overlap during a production deploy and live data must survive. Neither applies
    before the first release (user). The rule applies again from the first production release.
- **Code:** rename every identifier where "specialty" means the stream.
  - About 26 files: the API repositories, the shared card parts and schemas, the web pages and forms.
  - Found with `grep -rnE "specialty|Specialty|SPECIALTY"` over `apps/*/src` and `packages/shared/src`.
  - After the step, **zero** such identifiers remain, except the new real specialty work.
- **Card scope:** `CardScope 'SPECIALTY'` becomes `'STREAM'`, matching `RuleTarget 'STREAM'`.
  - The route `/analyses/cards/specialty` becomes `/analyses/cards/stream`.
  - No compatibility reader and no redirect from the old route: there are no stored snapshots or bookmarks to keep.
- **Labels:** every Arabic label that says «التخصص» or «بطاقة متابعة التخصص» but means the stream becomes «الشعبة».
  This includes the class form label «الشعبة / التخصص» and the public pages that describe the six cards.
- **Docs:** update `docs/analyses/adding-an-analysis.md`, where the scope list names `SPECIALTY`.

### 5.2 «تقني رياضي» → «الهندسة» (user)

- **Data:** the `streams` seed sets `TM.name_ar = 'الهندسة'`. The code `TM` is unchanged. There is no data
  migration: the database is re-seeded.
- **Official report:** the TM label in `apps/api/src/journal/report-template-input.ts`, and its test.
- **Reference content:** seeded texts that name «تقني رياضي» (card lookups, diagnosis resources) are changed in the
  seed files only.
- **Imports keep working:** Ministry files still write «تقني رياضي». The student and grade imports must still resolve
  it, and its spelling variants, to `TM`, through the existing stream recognition or the aliases module. A test feeds
  a real-format row with «تقني رياضي» and expects a `2AS-TM…` class.

### 5.3 Specialties

1. **Catalogue:** `specialties(id, code unique, stream_id FK streams, name_ar, name_variants text[], order_index, retired_at NULL)`, with
   the seed of §2 and the admin page.
2. **Establishment offer:** `adviser_specialties` and the settings section of §3.
3. **Class specialty:** `classes.specialty_id`, the validation, the automatic fill, the missing-specialty notice and
   the display rules of §4.
4. **Shared contract:** in `@oriachad/shared`, the specialty types and schemas, plus a
   `SPECIALTY_LEVELS = ['2AS','3AS']` constant.

## 6. Goals, non-goals, anti-goals

**Goals:**
- One meaning per word across database, code and screens.
- The «الهندسة» name everywhere.
- Each school's specialty offer.
- One specialty per class, filled automatically whenever there is only one choice.

**Non-goals:**
- Mixed classes.
- Per-specialty curriculum or coefficients.
- A specialty card scope or specialty-level analyses. The stream card and stream rules stay the unit; the specialty is
  an attribute of the class.
- Changing class codes.
- The missing third-language subject in the `LE` curriculum (`apps/api/src/db/seeds/curriculum.ts` has none). It is a
  separate fix and needs its coefficients from the domain experts.

**Anti-goals:**
- A Ministry file that stopped importing because «تقني رياضي» is no longer recognised.
- One adviser's specialty offer read or changed by another adviser.

## 7. Approaches considered

| | Approach | Trade-off |
|---|---|---|
| A | Add `stream_specialty_id`, and leave `specialty_id` meaning the stream | Smallest change. But a column named "specialty" that means stream, next to one that means specialty, stays a lasting trap |
| **B (chosen, user)** | Rename the misnamed column and identifiers first, then add the real specialty | About 26 files and one migration. Afterwards the code says شعبة = `stream` and تخصص = `specialty` everywhere |

## 8. Tests and definition of done

- **After §5.1:**
  - typecheck, lint and tests are green for `shared`, `api` and `web` (AGENTS.md §3), with no new suppressions,
  - the grep in §5.1 finds no stream-meaning "specialty",
  - migrations run cleanly on an empty database, followed by the seed.
- **After §5.2:**
  - the import test with «تقني رياضي»,
  - the official report shows «الهندسة».
- **After §5.3** (pure and API tests):
  - a class name with an offered specialty takes it,
  - a class name with an unoffered specialty creates the class without one and raises the «يجب إضافته» notice,
  - a class name with specialty words still parses to the right level, stream and number,
  - automatic fill with one offered specialty, no fill with several,
  - a specialty from another stream is rejected,
  - an adviser cannot read or edit another adviser's offer,
  - a 1AS class cannot take a specialty,
  - a retired or no-longer-offered specialty stays on existing classes.

## 9. Effect on the pre-orientation design

Once this lands, the pre-orientation options (`2026-12-04-pre-orientation-design.md` §6) change in three ways:
- They point to `specialties.id` instead of carrying their own `specialty_code`.
- 1AS → 2AS wishes list the specialties **offered by the school**.
- The adviser may add an unoffered specialty (students transferring to another lycée) with its own seats.

That design doc is updated when this one is approved.

## 10. Left to the builder

- Migration file names and order within each step.
- The exact list of renamed identifiers.
- Whether stream recognition in imports uses the aliases module or the existing name map.
- The admin catalogue page layout.
- How the "missing specialty" notice is placed on the classes page.
