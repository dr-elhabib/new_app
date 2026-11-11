# Stage 7 — Critic Review (round 1)

**Target:** `Oriachad2-proposal.md`, lines 1-972. The whole document is the feature range.
**Reviewers:** each ran in a fresh context, read only the proposal, and did not open the URL on line 940. None could check claims about today's code.

| Reviewer | Standard | Status | Blocker | Major | Nit |
| --- | --- | --- | --- | --- | --- |
| egm-design (design critic) | feature-spec-standard | completed | 2 | 13 | 4 |
| egm-structural | feature-spec-standard | completed | 2 | 6 | 6 |
| egm-style | persona rules | completed | 0 | 10 | 8 |

**Verdict:** both standard-based reviewers fail the document against the feature-spec standard. Their two Blockers are the same two missing sections. After merging duplicates, there are **2 Blockers, 22 Majors and 14 Nits**. Raw finding ids are listed against each item for traceability; each id is reviewer, round and number (for example `design-1-B1`).

---

## 🔴 Blockers

### K-1. No "Alternatives considered" section
**Raised by:** design-1-B1, structural-1-1. **Scope:** whole document; the only trace is line 910.
The standard says a spec fails if it gives one path without the options it rejected and why. Decisions presented as the only option:

| Decision | Lines | Alternatives the reviewers named |
| --- | --- | --- |
| Adviser-owned card steps plus versioned templates | 290-297 | Shared steps with an overlay or override table; template diffs |
| Background jobs (no mechanism chosen) | 916 | In-process async; a queue kept in the database; an external broker |
| Server-side PDF | 919 | Headless-browser rendering; a template engine; keeping browser printing with fixed headers |
| 13 scripts merged into 7 analyses | 583, 922 | Fixing the existing scripts in place |
| Offline notes | 34, 383, 920 | A local web-app store; autosave of drafts only; no offline mode |
| Name and birth-date matching | 201, 970 | Waiting for the digitisation ID |
| Soft delete everywhere | 918 | Soft delete only on records with history |
| Evolve instead of rewrite | 910 | One-line reason given; no trade-offs |

**Fix:** add an "Alternatives considered" section that covers at least these decisions, with each rejected option and its concrete cost: complexity, performance or migration risk.

### K-2. No "Risks and mitigations" section
**Raised by:** design-1-B2, structural-1-2. **Scope:** whole document.
The proposal adds high-risk areas and names none of their risks:
- Sensitive data about minors: health, orphan status, confidential interview notes (392, 724).
- That data stored offline on devices (34, 376).
- File uploads: attestations, photos, screenshots (48, 332, 891).
- In-place migration of live production data, including shared `Action` rows becoming `CardStep` rows (294, 944-950).
- A rewritten allocation algorithm that drives official orientation decisions (513, 682).
- A global alias table that changes how imports match (164, 874).
- Dependence on the Ministry file format as an external contract (23, 165).
- Phases timed against the school year with no dates or team size (942, 968).

**Fix:** add a "Risks and mitigations" section covering at least these areas:
- security and privacy;
- the integrity of imports and allocation;
- migration and rollback;
- capacity for jobs and PDFs at peak times;
- offline sync.

K-4 to K-14 below give the details.

---

## 🟡 Major

### Missing sections the standard requires

**K-3. Goals and non-goals are not a section** — structural-1-3, design-1 compliance table
Goals are spread across Vision (7), Design principles (25-36) and the metrics (925). Non-goals are only implied: export formats unchanged (23), no rewrite (910), and the "Later" items (964). Add a "Goals and non-goals" section that names what is out of scope. The reviewers' examples:
- payment processing;
- a native mobile app;
- recovering data already deleted (949).

**K-4. No architecture view** — structural-1-4, design-1 compliance table
"Technical foundation" (908-923) is a Today / Oriachad 2 table with no components and no data flow. The main cross-module flow (analysis → interview/group → follow-up → council → rollover) is told only in stories. These components are never placed anywhere:
- the run centre and the job runner;
- the shared rule table;
- the alias tables;
- the PDF service and archive;
- notifications;
- the offline store.

Add components, data flow and integration points (Ministry files, email).

### Security, privacy and data integrity

**K-5. Access is checked by role only, not by school** — design-1-M1
"Roles checked on every endpoint" (914) does not stop adviser A from opening school B's students or notes by id. Missing:
- a rule that every query is scoped to the caller's school and year, enforced in one place;
- refresh-token storage, rotation and revocation (68);
- rate limits on sign-up and on the 6-digit codes (46, 64);
- rotation of the secrets that are hard-coded today (914);
- upload checks: type, size and malware.

**K-6. Offline confidential notes: a principle, but deferred, and with no design** — design-1-M2, style-1-9
Principle 6 and story 5.1 rely on offline notes, yet offline is "Later" (964) and its scope is open (969). Nothing says where offline data is kept, whether it is encrypted on a shared tablet, whether it is wiped on sign-out, or how edits made online and offline are reconciled. "Every feature follows the same eight rules" (27) is then not true. Stage 5 raised the same point (ZO-8, IC-5).

**K-7. Mapping labels and subjects: who can do it, and for whom** — design-1-M6
Line 164 says the admin maps aliases. Lines 157 and 187 have the adviser map a label "once, for everyone". If an adviser's mapping applies to every school, one mistake misroutes grades everywhere. Remembered student matches (186) have no scope and no undo. Define a global admin table plus per-school overrides. Stage 5 raised the same point (IC-6).

**K-8. A partial name match can attach grades to the wrong student** — design-1-M7, style-1-18
Matching is "exactly first … then partially" (201), but the proposal does not say whether a unique partial match is applied without asking. The "95% matched without manual picks" metric (930) pushes toward more automatic matching. Require confirmation for every match that is not exact, state the threshold, and count only exact matches in the metric. The style reviewer adds that "0 partial imports" is guaranteed by the design, so it measures nothing.

**K-9. Soft delete everywhere: side effects not analysed** — design-1-M10
Archived rows collide with unique rules such as phone and email per school (95), every query must filter them, and data about minors is kept forever with no purge. Name which records are archived, say how unique indexes and filtering work, and add a retention and purge policy. Stage 5 raised the same point (ZO-6, IC-7).

### Jobs, runs and migration

**K-10. No design for background jobs, and no capacity estimate** — design-1-M3
Load peaks for the whole country at once: every grade import and term analysis in the same weeks, and every council in June. The proposal is missing:
- a choice of job mechanism;
- whether queued jobs survive a server restart;
- a lock against two runs of the same analysis;
- a rule for a run that starts during a grade import;
- fairness between schools;
- a peak-load estimate. The "two minutes" figure (469, 605) has no stated basis, and PDF generation peaks at the same times.

**K-11. Re-running an analysis can duplicate or orphan what it created** — design-1-M4
Runs create groups (605, 623) and diagnoses, and re-running is now encouraged (340, 615). A re-run might duplicate groups, update them, or orphan groups that already have interviews attached; the proposal does not say which. It also does not say what happens to objects created from a run that unlocking a term (197) has made out of date. Stage 5 raised the related point that out-of-date detection should use an input fingerprint (IC-2).

**K-12. Card migration cannot tell which copies advisers changed** — design-1-M5
- Linking "by code and school type" (947) can fail, because codes can be changed (297) and can collide.
- Templates were edited after copying (275), so comparing a copy with today's template cannot tell an adviser's edit from a later template change. A wrong `modified` flag either overwrites adviser edits or floods everyone with notices.
- Task progress that points at `Action` ids must be remapped. This is not mentioned.
- "Tasks keep their steps" (295) needs a per-task step snapshot, which the data model lacks.

Default every migrated copy to "modified", and add a task-step entity. Stage 5 raised related points (ZO-4, IC-1).

**K-13. The in-place migration has no rollback or cut-over plan** — design-1-M11
"Rehearsed on a copy of production" (950) is the only safeguard. Missing, for each phase:
- a backup and rollback procedure;
- a deploy window outside term ends and June;
- checks on migrated data, such as row counts for the TCO table split (948);
- feature flags so old and new flows can run side by side.

### Module 6 contradictions

**K-14. 4AM work sits in a lycée adviser's stories: data between schools is not designed** — design-1-M8
Amina is at a lycée (42), yet she collects 4AM wishes and runs 4AM fit and distribution against the lycée's capacities (452, 491, 513). 4AM students' data would sit with a middle school, and the capacities with a lycée. Either fix the stories, or design a link between feeder schools and receiving schools, with its privacy rules. Stage 6 raised the same point (C-3).

**K-15. Capacities, and the order of 6.4 and 6.5** — design-1-M9, style-1-6, structural-1-5
- Capacities are "already filled from the educational organization" (513, 525).
- Yet Amina enters them herself (532, 676).
- Organization also "distributes students into streams" (532).
- Organization's headcounts depend on promotion outcomes (697), which makes the two depend on each other in a loop.
- The 6.4 readiness check (518) does not require 6.5 to have been applied.

State the order, what each step reads, and what happens to an applied distribution when capacities change. Stage 5 (IC-3) and Stage 6 (C-5) raised the same point.

**K-16. Two allocation algorithms** — style-1-5
Line 513 says "the next student moves to their next wish". Lines 524, 676 and 682 say "the weakest admitted student moves on". This is the headline TCO002/003 fix, so the document needs one rule. Stage 6 raised the same point (C-6).

**K-17. Module 6 is written twice and the copies disagree** — structural-1-5, style-1-7
"Module 6" (444) and "Module 6 (engine)" (581) describe 6.3-6.6 twice; line 448 says they don't. The copies now differ on:
- capacities (513 vs 676);
- transfers (532 vs 542);
- result lists (520 vs 678);
- entry point (517 vs 678).

Keep one adviser story per feature and one place for engine changes. Stage 5 raised the same point (ZO-11).

**K-18. Analyses have more than one name and code range** — style-1-8, structural-1-11
- The 6.2 heading says TCE002-004, while the engine splits these into TCE002 and TCE003-005.
- TCO002/003 is called "التوجيه التدريجي" (591) and "التوزيع على الشعب" (511, 674).
- "Progressive" is never defined (595, 972).
- Line 922 refers to "Module 6+", which is not a heading.
- Past schooling and Guidance pathway have no adviser-facing 6.x section.

Use one English name, one Arabic name and one code range per analysis.

### Scope, roadmap and metrics

**K-19. Metrics rely on a dashboard that ships last, and some cannot be measured** — design-1-M12, style-1-1, style-1-2
- Line 927 says the admin console "can already count" the metrics, but 11.2 is Phase 4 Should (962), and support tickets (933) come from 12.2, also Phase 4.
- The setup metric has three different definitions (73, 929).
- "Analyses used" (932) has no target.
- "Support load falls" (933) has no baseline.

Move basic counters into Phase 1 and give each metric one definition and one number. Stage 5 (ZO-9) and Stage 6 (C-15) raised the same point.

**K-20. The roadmap depends on an external link, and "gates" are undefined** — structural-1-7, style-1-10
"4 phases, 3 gates" exists only in the claude.ai link (940). Put the phases and each gate's exit criteria into the text, using the metrics. Stage 6 raised the same point (C-16).

**K-21. Phase 1 scope cannot be verified, and the foundation work has no phase** — design-1-M13, style-1-3, style-1-4
- "The 19 script bugs" is a Must, but only about 5 are named.
- "All 13 scripts" (583) does not match the table's 12 codes. `DepartmentalCouncilLYC` is "removed" (595), which contradicts "keeps all".
- Flyway, background jobs, error codes, CI tests and server-side PDF have no phase, though Phase 1 depends on some of them.
- "Timed for term 2 and June" (942) has no dates behind it (968).

List the 19 bugs, put the foundation items in the phase table, and size each phase. Stage 6 raised the same point (C-14).

**K-22. The priority table misses features and contradicts the feature sections** — structural-1-6, style-1-9, design-1-N1
- Features with no row: 1.4, 2.1, 2.3, most of 1.1, the 6.1 grid entry, and the foundation rows.
- Email verification is part of sign-up (53) but "Later" (964).
- Subscription enforcement is shown as delivered (123, 847), as "Later" (964), and as possibly Phase 1 (971).
- "Later = after phase 4 if time is short" (952) mixes a phase with a condition.

Stage 5 raised the same point (ZO-12).

**K-23. The feature sections don't follow the declared template** — structural-1-8
Lines 17-21 promise Story / How / What's improved. Section 3.4 instead has Today → Story → How → The fix → What's improved. Either define the extra blocks in the reading guide, or restructure 3.4.

**K-24. Claims that outrun the plan** — style-1-9
Line 80 says scripts "no longer fail" because of the wizard, but wizard steps can be skipped (75). Narrow the claim.

---

## 🟢 Nits

| Id | Issue | Lines | Raised by |
| --- | --- | --- | --- |
| K-25 | Merged list item: "deliver a lesson plan Steps can depend on each other." | 219 | structural-1-9, style-1-15, design-1-N4 |
| K-26 | "What's improved" is a list in most sections but a paragraph in some | 123, 323, 737, 772, 895 | structural-1-10 |
| K-27 | Engine H3s are unnumbered, and "Module 6+" is undefined | 597-703, 922 | structural-1-12 |
| K-28 | "Data migration", "Feature priorities" and "Open questions" are bold text, not headings | 944, 952, 966 | structural-1-13 |
| K-29 | Header has no status or version | 3 | structural-1-14 |
| K-30 | "Real" and "really" used as filler | 7, 35, 226, 258, 464, 577, 629, 644, 805, 813, 905 | style-1-11 |
| K-31 | "Clear" and "clearly" used without saying what is shown | 42, 165, 578, 686, 714, 862 | style-1-12 |
| K-32 | Vague failure descriptions ("random errors", "half-broken") | 59, 68, 616 | style-1-13 |
| K-33 | Claims that can't be checked ("data can't leak", "pages stay fast") | 36, 119, 304, 509, 656 | style-1-14 |
| K-34 | The "Auto" control is not in the 3.3 steps | 258 | style-1-16 |
| K-35 | Navigation paths written inconsistently; 6.3 sub-steps are under two screens | 478, 495-499, 599, 625, 638, 663, 678 | style-1-17 |
| K-36 | Script count of 13 does not match the table (also part of K-21) | 583-593 | design-1-N2 |
| K-37 | Rollover: the year is current "by itself", yet the admin must publish it | 100, 104 | design-1-N3 |
| K-38 | Some proposal claims can't be checked against the code (no source available) | — | all reviewers, as a limit |

---

## Overlap with earlier stages

Many Stage 7 findings repeat earlier ones. That is a sign they are real, not noise:
- Module 6 contradictions: K-14 to K-18, also ZO-10, ZO-11, IC-3, C-3 to C-7.
- Metrics and roadmap: K-19 to K-22, also ZO-9, ZO-12, C-14 to C-16.
- Offline, soft delete and card versioning: K-6, K-9, K-12, also ZO-4, ZO-6, ZO-8, IC-1, IC-5, IC-7.

Stage 7 adds these new items: the two missing sections (K-1, K-2), the security model (K-5), wrong-student matching (K-8), job capacity and run side effects (K-10, K-11), and the migration rollback plan (K-13).
