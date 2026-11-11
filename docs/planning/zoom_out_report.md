# Stage 5 — Initial Zoom Out Review

> **Later decisions (author, after Stage 8):** ZO-4 / IC-1 is settled as a version notice plus "reset to reference" (no auto-update, compare or per-change picking). ZO-5 is settled as background jobs from a queue in the database. ZO-7 is settled as browser printing from one shared layout, with no server-side PDF or archive. IC-4 is settled as all-or-nothing imports with explicit, reported skips.

**Target:** `Oriachad2-proposal.md`, all 972 lines.
**Reviewers:** egm-zoom-out (simplicity and scope) and egm-inventive-catalyst (false compromises). Each ran in a fresh context with no conversation history.
**Goldfish context:** none. The roadmap URL on line 940 was left out on purpose.

**Limits on both reviews:**
- The source code of the current app was not in the working folder, so every "Today" claim in the proposal was taken on trust. This covers the 19 script bugs, the table collisions and the unused flags.
- No project README was supplied, so fit with wider project goals was not checked.

**Totals:** no Blockers. 17 Major findings and 7 Nits.

---

## Where the two reviewers overlap

Three topics were raised by both reviewers. Read them together:

| Topic | Zoom Out | Inventive Catalyst | Where they agree, and where they differ |
| --- | --- | --- | --- |
| Card versioning (3.4) | ZO-4 | IC-1 | Both say the full per-adviser copy with merge, compare and auto-update is too heavy. ZO proposes cutting it down to a source link, a "newer version" notice and reset or keep. IC proposes replacing it with a copy-on-write overlay, or adding per-task step snapshots. Choose one direction. |
| Soft delete "everywhere" | ZO-6 | IC-7 | Both reject the blanket rule. Both say to scope archiving to students, classes and casework, and to keep real deletes for disposable records. IC adds that a purge path is needed for sensitive records about minors. |
| Offline mode | ZO-8 | IC-5 | Both note the contradiction: offline is a principle, yet it is deferred to "Later, 4+". ZO says remove it from the principles or commit to notes only. IC proposes a notes-only local outbox that ships with 5.1 in phase 2, and says to rule out offline grade entry now. |

Two other pairs touch each other:
- **ZO-10 and IC-3 (Module 6 analyses).** ZO-10 says the script-to-algorithm mapping is unconfirmed. IC-3 says distribution, organization and councils feed each other in a loop, and that the proposal contradicts itself on who owns capacity.
- **ZO-5 and IC-2 (analysis runs).** ZO-5 questions background jobs. IC-2 says stored runs should keep fingerprints of their inputs, so that out-of-date results are detected instead of flagged. Both treat stored runs as the valuable part, not the async execution.

---

## Part A — Zoom Out reviewer (simplicity and scope)

**Context sufficiency (Standard section 0): passes.** Lines 7-15 state what is being built and why, and lines 925-934 give measurable outcomes.

**Overall:** the root problems are real and Phase 1 targets them well. The main weakness is that the proposal has no cut line. It reads as a full product catalogue, and several mechanisms are heavier than the problems they answer.

### ZO-1. No scope boundary — Major
**Scope:** Vision (line 7), feature priorities (952-964), open questions (968).
The document promises "every feature of today's Oriachad" plus about 40 improved or new features across 12 modules. There is no non-goals section, and team size and dates are still open (968). Only three items are deferred to "Later" (964), so "Should" is not a real cut. Phases 1-2 cover most of the five stated problems (10-15); Phases 3-4 are mostly new product. The proposal should say what is deliberately not built.

### ZO-2. New features not traceable to the five stated problems — Major
Each item below is new surface area with no evidence of demand in the document:
- Scenario simulation and comparison in distribution and organization (513, 519, 532-537, 687, 691).
- Appeals workflow and parent letters (547, 553, 559, 715).
- Review-card day-by-day timetable with dragging, and the impact view (565-579).
- Drag-to-reschedule timelines and ICS export (235, 253).
- Year-over-year comparison in analysis and statistics (487, 832).
- Admin preview and sandbox (860).
- Public marketing site (897-901).
- Bulk activation, for a queue the story sizes at 6 per morning (839, 845).

Move them to "Later", or justify each with a named problem.

### ZO-3. Support tickets and help centre rebuild standard tools — Major
**Scope:** 12.2 and 12.3 (889-906).
A two-way ticket system with attachments, plus a searchable help centre with videos, can be bought off the shelf. An existing helpdesk or a support mailbox, with a "report a problem" link that pre-fills the page and time, covers the story at almost no build cost.

### ZO-4. Card versioning is heavier than the problem — Major
**Scope:** 3.4 (281-305), 8.1 (763), 11.2 (852-861).
Adviser-owned steps (Phase 1 Must, line 957) fix the real defect, which is shared steps breaking tasks. The rest adds up to a merge system:
- frozen snapshots per version;
- changelogs;
- side-by-side compare;
- per-change picking;
- an auto-update policy;
- `sourceActionId` tracking.

A source link, a "newer version exists" notice and "reset to reference / keep mine" deliver most of the value. Line 763 already extends the full mechanism to lesson plans before it has been proven on cards.

### ZO-5. Background jobs proposed without a proven bottleneck — Major
**Scope:** 4.2 (345), run centre (605, 617), technical foundation (916).
The only evidence is "can time out" (345), while the story sizes a run at two minutes for 945 students (605). Stored runs with history and readiness checks solve the stated problems, and they do not need async execution. Add job infrastructure only after timings are measured, and only for the jobs that exceed them.

### ZO-6. Soft delete "everywhere" is a blanket rule for a narrow problem — Major
**Scope:** Principle 5 (33), technical foundation (918), migration (949).
The stated harms are lost student history (166) and wiped councils (558). Archive flags on every table add a filter to every query, and they complicate uniqueness rules such as per-school phone and email (95). The broken deletes in 5.2 and 5.3 (408, 424) need deletes that work, not archiving. Scope soft delete to students, classes and casework.

### ZO-7. Server-side PDF for every document, plus a file archive — Major
**Scope:** Principle 7 (35), 10.1 (815-822), technical foundation (919).
The root problem is placeholder headers (93, 819). Filling them from the school profile in the existing print path would fix it. Replacing all browser printing with server-side PDF templates in Arabic right-to-left is a large and risky workstream. Archiving every generated file adds storage and retention concerns, when regenerating documents from stored runs may be enough. The document gives no evidence that browser printing differences cause harm today.

### ZO-8. Offline mode is both a principle and deferred — Major
**Scope:** Principle 6 (34), 5.1 (376, 392), technical foundation (920), priorities (964), open question (969).
Offline is stated as a rule every feature follows, and it is listed in the technical foundation. Yet it is "Later, 4+" and its scope is still open. Remove it from the principles and foundation, or commit to the narrowest scope (interview notes only). See IC-5.

### ZO-9. Success metrics depend on tooling delivered last — Major
**Scope:** 927-934, principle 8 (36), priorities (962).
Line 927 says the admin console "can already count" these numbers, and line 931 takes a baseline in Phase 1. But the admin console and usage analytics are Phase 4 "Should" (962). Either move a few plain counters to Phase 1, or drop the dashboard as a requirement for the phase gates. That would leave the usage dashboard itself (305, 852, 861) looking speculative.

### ZO-10. The seven-analysis consolidation rests on an unconfirmed mapping — Major
**Scope:** engine table (585-595), open question (972), Phase 1 (942).
Which titles belong to which algorithm is unresolved (595, 972). Yet Phase 1 commits to fixing "inverted allocation in TCO002/003", and the document already merges the scripts in pairs. The naming shows the confusion: TCO002-003 is "التوزيع على الشعب" at lines 511 and 674, but "التوجيه التدريجي" at line 591. Confirm the mapping with the domain experts before designing the consolidation.

### ZO-11. Module 6 is written twice — Major
**Scope:** 6.2-6.6 (467-561) and the engine section (581-716).
Line 448 says the two parts read as one module, but they repeat the same stories, steps and improvements:
- the Yacine sentence at 513 and 676;
- "correct allocation" at 524 and 682;
- closed-council protection at 558 and 711.

Two sources of truth will drift apart. Give each analysis one section, and keep the bug list separately.

### ZO-12. Subscription enforcement and email verification are contradictory — Major
**Scope:** 1.1 (46, 53), 1.6 (117-123), 11.1 (847), priorities (962, 964), open question (971).
Subscription enforcement is "Later, 4+" at 964. It is also Phase 4 "Should" through 11.1 (847, 962), and a Phase 1 candidate at 971. Email verification is a headline improvement in 1.1, yet "Later" at 964. A reader cannot tell what ships.

### ZO-13. Name-matching machinery may be made unnecessary by an open question — Nit
**Scope:** 2.4 (186, 201), open question (970).
Partial matching, ambiguity flags and remembered choices all exist because the digitisation ID is missing. If the platform can export the ID, most of this disappears. Answer that question first. Until then, exact match plus a manual pick is the smallest version.

### ZO-14. Implementation detail in 3.4 and the engine sections — Nit
**Scope:** 3.4 "The fix" (292-297), engine "What's improved" lists (629-632, 667-671, 684-686, 697-701).
Section 3.4 names columns (`sourceAdminCardId`, `sourceVersion`, `CardStep`, `sourceActionId`) and a SQL migration, unlike every other section. The engine lists are per-bug fixes ("larger record ids", "capacity is 0"). Both belong in a schema note and a bug appendix.

### ZO-15. Refresh tokens and an audit log without a stated need — Nit
**Scope:** 1.2 (68), 11.1 (848), technical foundation (914).
The described harm is a half-broken app after the session expires, which clean handling of expiry fixes. Refresh tokens are optional on top of that. The admin audit log has no problem statement behind it. The role checks, secrets fix and password-hash exposure fix are the real work, and they are correctly in Phase 1.

### ZO-16. Overlap between 3.1 and 3.4 — Nit
**Scope:** 3.1 (209, 225) and 3.4 (285-288).
Clone, reset to reference and the version notice are described in both sections. Merge them.

### What holds up (Zoom Out)
These address root causes directly and are sized to the problem:
- Evolving the current stack instead of rewriting it (910).
- Flyway migrations with a production rehearsal (946-950).
- All-or-nothing imports with a full error report (162-165, 199-200). IC-4 challenges this one.
- Server-side protection of closed councils (558).
- Phase 1 as a bug-and-safety phase (942, 956-957).

---

## Part B — Inventive Catalyst reviewer (false compromises)

**Verdict:** false compromises found. All findings are advisory.

**Where no false compromise was found:**
- Closed-council protection with "re-open with reason" and appeals (554, 711).
- Simulate, compare, then apply for distribution and organization (519, 537).
- Interview snapshots of the catalogue (442).
- Guidance pathway as a live view with no run (649-656).
- Evolving the stack instead of rewriting it (910).

### IC-1. Card copies: the hazard is mutability, not sharing — Major
**Scope:** 3.4 (262-305), 8.1 (763), migration (947).
The document blames "shared steps" (270, 277) and switches to a full copy per adviser (294). But the real cause is sharing a template that can change, and frozen published versions (293) already remove that. The full copy has three costs:
- **Merge machinery:** `sourceActionId`, compare, pick-changes, and a mass update on publish (286, 294-295).
- **Coarse opt-out:** with a card-level `modified` flag (292), one changed date takes the whole card out of automatic updates.
- **The hazard moves down a level:** adviser steps are editable (287), yet existing tasks "keep their steps" (295). Nothing says what a running task points at when the adviser edits or deletes a step.

**Proposed:** an adviser card points to a frozen template version and stores only its changes (added, overridden or hidden steps). A task pins the version and the changes it started from. Auto-update then only moves the pointer, for cards with no changes. "Reset" drops the changes, and "modified" is derived per step. A smaller alternative keeps the full copy, but adds a frozen per-task snapshot of the steps and tracks changes per step.

**New costs:**
- Every query must combine the template and the changes when it reads.
- The migration is harder.
- Frozen versions can never be deleted while a card or task pins them.
- "Hide" needs a rule for when a later version reorders or removes the step it hid.

### IC-2. Grade locking relies on events to flag out-of-date analyses — Major
**Scope:** 2.4 (195, 202), run centre (597-619), technical foundation (922).
The document uses a manual lock, an unlock event that flags dependent analyses as out of date, and "closed councils are never touched". Three weaknesses:
- The flag is only correct if every write fires it: the correction grid (203), a re-import, a late wish change.
- The lock covers grades, but runs also read wishes, settings, capacities and aliases.
- A closed council can silently rest on grades that no longer match the database.

**Proposed:** make every analysis a pure calculation over an explicit set of inputs. The document already assumes this for simulation and shared calculators. Store a fingerprint of the inputs with each run, and compute "out of date" by comparing it with current data. Closed councils then show a notice: "inputs changed since closure: N students". The lock becomes optional, and readiness checks, simulation, run comparison and out-of-date detection all come from one mechanism.

**New costs:**
- Snapshot storage per run, or recomputing the fingerprint on page load.
- The list of inputs must be complete for each analysis; one missed input means a run wrongly shown as current.
- Side effects such as auto-created groups (605, 623) must move to a separate apply step, and applying twice must be safe.
- Out-of-date notices on closed councils may push advisers to re-open them.

### IC-3. Distribution, organization and councils form a loop — Major
**Scope:** 6.4-6.6 and their engine sections (511-543, 674-716).
- Distribution takes capacities from the organization (513, 525).
- The organization computes headcounts from how students are distributed (532, 691).
- Councils take capacities "from the distribution" (705, 712).
- Ownership of capacity contradicts itself: "already filled from the educational organization" (513) versus "Amina enters each stream's capacity" (676).
- Each analysis has its own scenarios (519, 537), so they can disagree with each other.
- For 4AM, capacity seems to belong to the receiving lycée, which is outside the adviser's school data. Confirm this with domain experts.

**Proposed:** one versioned "capacity plan" per year and level, as the single owner of classes, maximum per class, repeaters and transfers. The organization proposes edits to it, distribution and councils read the applied plan, and a scenario covers all three. Changing the plan marks dependent runs out of date (IC-2).

**New costs:**
- One more object with its own lifecycle (draft, applied, superseded).
- One edit to the plan makes three analyses out of date.
- A scenario comparison that spans several screens.
- A rule for which plan a closed council is pinned to.

### IC-4. "Never half-saved" is equated with "whole file or nothing" — Major
**Scope:** Principle 3 (31), 2.2 (153-166), 2.4 (189-203), technical foundation (917), metric (930).
948 valid rows wait on 2 bad ones, and the fix loop is: edit the file, re-upload, re-check. The document also contradicts itself:
- The grades import already allows "choose or skip" for students and "link or ignore" for columns (192). That is a deliberate partial import.
- The metric demands "0 partial imports" (930).
- The 24 class sheets are imported one after another (184).

The real requirement is that nothing is saved without the adviser knowing.

**Proposed:** a saved import draft, in five steps: upload, staging rows, check report, resolve on screen, commit. The commit is all-or-nothing for the rows the adviser accepted. Excluded rows stay in a named "pending" list, shown on the completeness board (194). All 24 sheets can be dropped in at once and resolved in one report. Reword the metric to "0 unacknowledged partial imports".

**New costs:**
- Staging tables and a draft lifecycle: expiry, abandoned drafts, and drafts going out of date when student data changes.
- Every readiness check must count pending rows as incomplete data.
- More screen states than a single upload-and-report screen.

### IC-5. Offline is treated as one big capability — Major
**Scope:** Principle 6 (34), 5.1 (376, 391), technical foundation (920), roadmap (964), open question (969).
Offline is in the 5.1 story (phase 2), yet deferred to "4+" with its scope undecided. The need the document actually states is narrow: do not lose interview notes when the network drops.

**Proposed:** a local outbox for interview notes and ticked supports, shipped with 5.1 in phase 2:
- autosave on the device;
- a submit keyed by an id the device generates, so a retry cannot create a duplicate;
- a visible "not yet synced" marker.

Decide now that offline grade entry is out of scope.

**New costs:**
- Confidential notes about minors (392) would sit unencrypted in browser storage. This needs clear-on-logout and a device policy.
- A rule for two devices editing the same interview.
- Drafts lost if the session expires before they sync (59).
- More code to test: the service worker and local storage.

### IC-6. Who owns label aliases is unclear — Nit
**Scope:** 2.2 (157, 164), 11.3 (866, 874).
Step 3 lets the adviser "map this label once" (157), but the improvement list says the admin does it (164, 866). If the admin owns it, every school's import is blocked on one person when the platform renames a label.
**Proposed:** an adviser's alias applies to their own school at once, and is sent to the admin as a suggestion to make it global. This is the same pattern as supports (434).
**New costs:**
- A wrong local mapping mis-files students in one school.
- Local and global aliases need a precedence rule.
- The admin gets a moderation queue.

### IC-7. Soft delete everywhere — Nit
**Scope:** Principle 5 (33), technical foundation (918), 1.4 (95), 2.2 (166).
Soft delete everywhere brings three new problems:
- Every query must filter on the archive flag.
- Unique constraints collide with archived rows.
- Re-importing an archived student is undefined: bring it back, or create a duplicate (151)?

It also makes keeping health, orphan and confidential notes about minors forever a design rule (392, 724).

**Proposed:**
- Records with history (students, interviews, follow-ups, councils) get lifecycle states. شطب is already an enrolment state (158).
- Disposable records get a real delete.
- Add a defined purge path for sensitive records.

**New costs:**
- Two kinds of delete to document and test.
- A per-entity decision on which kind applies.
- The purge path is itself destructive and needs admin controls and an audit trail.

### IC-8. The algorithms are touched twice — Nit
**Scope:** roadmap (942, 956, 960), technical foundation (922-923).
The 19 bugs are fixed in the 13 scripts in phase 1, with one test in the codebase. The same logic is then rewritten into 7 analyses in phase 3. Some phase-1 fixes change official results: the inverted allocation (682) and the lost promotions (697).
**Proposed:** in phase 1, wrap each script that is touched in tests that record its current behaviour, and move only the corrected calculation into a pure function. Phase 3 then wraps that function instead of rewriting it. Ship each fix that changes results with a before-and-after comparison on existing data.
**New costs:**
- Phase 1 grows.
- Extracting code from an untested codebase carries its own regression risk.
- One-line fixes do not justify extraction, so this needs judgement per bug.
