# Stage 8 — Intermediate Zoom Out Review

**Target:** `Oriachad2-proposal.md`, the revised version: 1,062 lines after the Stage 7 fixes and your answers on advisers and the student import.
**Reviewer:** egm-zoom-out, run in a fresh context. It read the persona, the Zoom-Out Standard, the proposal and `zoom_out_report.md` (Stage 5).

**Limits on this review:**
- No source code was available, so every "Today" claim was taken on trust.
- No README was supplied.
- The roadmap URL was not opened.

**Context sufficiency:** passes. "Who uses it", the five problems and the metrics state what is being built, for whom and why.

**Totals:** no Blockers, **10 Major** and **4 Nits**. The reviewer's own summary said "7 Major", but its report lists M-1 to M-10.

**Overall:** the revision fixes most of the contradictions Stage 5 found. Soft delete, offline, metrics tooling, email verification and subscription now read consistently, and Phase 1 is still well aimed. But the new material mostly adds rather than cuts:
- The non-goals exclude things nobody planned to build.
- No Stage 5 ZO-2 feature moved to Later.
- The four heaviest mechanisms are still in the body text, with their decisions left as placeholders.
- Three new mechanisms add weight: per-school feature flags, run locks, and a sensitive-data purge.

---

## Decisions made after this review

The author settled the four open design choices, and the proposal was updated to match:

| Finding | Decision | Effect |
| --- | --- | --- |
| M-2 Card versioning | Notice and "reset to reference" only | Auto-update, side-by-side compare, per-change picking and `sourceActionId` are removed from 3.4. Lesson plans get no versioning yet. **Resolved.** |
| M-3 Background runs | Background jobs, from a queue in the database with workers inside the API | The progress bars and notifications are now consistent with the design. The worker count is sized from phase-1 timings. The "measure before queueing" advice was not taken. **Resolved by decision.** |
| M-4 Server-side PDF | Browser printing from one shared print layout, with headers from the school profile (Claude's recommendation; the author deferred) | Server-side PDF and the per-year archive are removed; documents are reprinted from stored data. **Resolved.** |
| M-6 (imports) | All-or-nothing, with explicit skips listed in the report | The phase-1 gate is now "no unacknowledged partial import". **Resolved.** |

M-6 still has open placeholders: the remaining gate criteria, the metric targets, the retention period, and the "[confirm phase]" rows.

## Part 1 — Status of the Stage 5 findings

| Stage 5 | Status | Evidence |
| --- | --- | --- |
| ZO-1 No scope boundary | **Partly addressed** | A non-goals list now exists (lines 19-25), and "Should" has a slip rule (line 1035). But three non-goals exclude only things nobody proposed, two are placeholders, and "Later" still holds three items. See M-1. |
| ZO-2 Features not traceable to the problems | **Open** | Every listed item remains: scenarios, appeals and parent letters, the review-card timetable and impact view, drag-to-reschedule and ICS export, year-over-year comparison, the sandbox, the public site, bulk activation. Scenarios and appeals now sit in Phase 3 **Must** (line 1044). |
| ZO-3 Tickets and help centre | **Open** | 12.2-12.3 are unchanged, and buying a helpdesk is not considered. Phase 4 Should limits the harm. |
| ZO-4 Card versioning too heavy | **Partly addressed** | The Phase 1 / Phase 2 split is right. But the full mechanism is still specified, a per-task step copy was added, and lesson plans still inherit it. See M-2. |
| ZO-5 Background jobs | **Partly addressed** | Line 970 has the right "measure first" rule, but six other places still promise background runs. See M-3. |
| ZO-6 Soft delete everywhere | **Addressed** | Archiving is scoped to records with history. The new purge path is covered in N-2. |
| ZO-7 Server-side PDF | **Open, and weaker than before** | 1.4 now fills headers in Phase 2, which removes the stated problem before the Phase 4 PDF work. See M-4. |
| ZO-8 Offline | **Addressed** | Narrowed to interview notes everywhere. |
| ZO-9 Metrics tooling | **Mostly addressed** | Counters are in Phase 1. The targets and gates are placeholders (M-6). |
| ZO-10 Script-to-algorithm mapping | **Mostly addressed** | Names are consistent. Only a title question is left (N-4). |
| ZO-11 Module 6 written twice | **Partly addressed** | 6.3-6.6 now point to their screens. But the Run centre and Term analysis stories repeat 6.2, and some improvement bullets are still duplicated (lines 553/708, 587/733, 538/725). |
| ZO-12 Subscription and email | **Mostly addressed** | The open question still offers Phase 1 (line 1056), and the 1.1 story still describes the email code as shipping (N-4). |
| ZO-13 Name matching | **Addressed** | Only exact matches are applied automatically. |
| ZO-14 Implementation detail | **Open, and slightly heavier** | 3.4 now names ORM entities, and the appendix meant to absorb the bug detail is empty (M-5, N-1). |
| ZO-15 Refresh tokens and audit log | **Open (Nit)** | Slightly extended. Low priority. |
| ZO-16 Overlap between 3.1 and 3.4 | **Open (Nit)** | Clone, reset and the version notice are still described in 3.1. |

---

## Part 2 — Findings on the revision

### 🟡 M-1. The non-goals and priorities still don't cut scope
**Scope:** lines 19-25, 1035-1049, 1042, 1044, 991.
- Three of the five non-goals exclude work nobody proposed. The two real decisions (payments, a native app) are still placeholders.
- Phase 2 Must covers 13 features. Phase 3 Must includes all of 6.2-6.6, with scenarios, appeals and parent letters.
- No ZO-2 item moved to Later. With dates and team size open, "Should slips to the next phase" is the only cut mechanism left.

**Recommendation:** name the ZO-2 items as Later or out of scope, unless one of the five stated problems justifies them.

### 🟡 M-2. Card versioning: the heaviest part serves almost no one at launch
**Scope:** 3.4 (lines 304-320), line 1025, line 935, line 785.
- Every migrated copy is marked "modified" (line 1025), so auto-update never fires for an existing adviser.
- Auto-update would then serve only new advisers who never edit their copy.
- Per-change picking needs step-by-step diffing, and the new per-task copy makes three layers of steps.

**Recommendation:** in Phase 2, ship only a source link, a "newer version exists" notice, and "reset to reference / keep mine". Drop auto-update and per-change picking until the usage counters show demand. Don't extend the mechanism to lesson plans yet.

### 🟡 M-3. Background runs are promised while the decision is open, and new run locks were added
**Scope:** lines 368, 506, 634, 646, 955, 970, 976, 937, 989, 1045.
- Line 970 says to measure first and queue only slow runs. But 4.2, 6.2 and the Run centre still promise progress bars and completion notifications, and line 1045 makes jobs a Phase 3 Must "if kept".
- "A run waits while an import is in progress" is already a queue. Refusing with "import in progress, try again" is simpler.
- The lock is per school, while data is per adviser (M-7).

**Recommendation:** promise stored runs and history only. Make the progress bar and notification depend on the Phase 1 measurements. Replace "waits" with a refusal.

### 🟡 M-4. Server-side PDF no longer solves the stated problem
**Scope:** line 47, line 109, lines 839-844, lines 956, 973, line 938, lines 1042, 1047.
- Placeholder headers are fixed by 1.4 in Phase 2.
- What remains for the Phase 4 PDF work, "the same on every browser" and an archive of every file, has no evidence of harm.
- Arabic right-to-left server templates are risky, and the archive adds retention scope.

**Recommendation:** resolve the Alternatives row in favour of the existing print path with headers filled from the profile. Rewrite Principle 7, and remove the document service from the core components.

### 🟡 M-5. The Phase 1 Must list is undefined
**Scope:** lines 1018, 1039, 1061, 986, 936.
- "The 19 script bugs" is a Phase 1 Must and part of the Phase 1 gate, but the appendix is empty.
- Each fix that changes results also needs expert before/after review (line 986).

**Recommendation:** fill the appendix, mark which fixes change results, and move the per-bug bullets out of the engine sections.

### 🟡 M-6. The placeholders hide the main design decisions
**Scope:** Alternatives (lines 935, 937, 938, 942); foundation (lines 955, 970, 972); gates (lines 1011-1013); metrics (lines 1001-1002); "[confirm phase]" (lines 1041, 1042, 1045, 1047).
- Four of the nine Alternatives rows are open, and they are exactly the four heavy mechanisms: card storage, background jobs, server-side PDF, and the import draft.
- All phase gates are placeholders.
- 2.4 allows "skip" for students and "ignore" for columns, which contradicts the "0 partial imports" gate. Reword the gate to "no unacknowledged partial import" instead of building a draft system.
- The Phase 2 gate depends on enough sign-ups arriving during Phase 2, and sign-ups likely cluster around September.

**Recommendation:** decide these rows. Defaulting each one to the simpler option removes the most weight:
- keep the full copy, without merging;
- run synchronously and store each run;
- keep the existing print path;
- keep all-or-nothing imports.

### 🟡 M-7. Is data owned by the adviser or by the school?
**Scope:** lines 9, 82, 100-112, 185, 208, 970, 983, 987, 989, 1031, 41.
- Line 9 says each adviser works separately with their own data, even at the same school.
- But aliases, subject links, the run lock, phone and email uniqueness, feature flags, and the school profile and staff are all described per school.
- When two advisers share a school, the document doesn't say who owns the profile, aliases or lock, or whether each adviser imports the same student file.

**Recommendation:** make everything per adviser (profile, aliases, locks), with global aliases coming only from the admin. List explicitly any record that really is per school.

**Also:** Principle 1 and the engine table mention primary schools, but "Who uses it" does not.

**Resolved by the author:** nothing is shared between advisers at the same school. Each one covers all of the school's students and keeps a separate copy of everything (student and grade imports, school profile, aliases, programs, casework, results). Primary-school advisers do use Oriachad. The proposal now says this in "Who uses it", 1.4, 2.2, 2.4, the technical foundation, the risks and data migration. All per-school wording (aliases, run lock, feature flags, uniqueness) is now per adviser. What primary advisers use is a placeholder to confirm.

### 🟡 M-8. The 4AM capacity chain depends on an open question
**Scope:** line 472, lines 542, 547, 554, line 1054.
A middle school's educational organization plans its own classes, not lycée 1AS streams, so the chain "organization → distribution → councils" may be wrong for every middle-school adviser.

**Recommendation:** until the open question is answered, make 4AM capacity a plain input, and keep the organization-to-distribution link for 1AS only.

### 🟡 M-9. Per-school feature flags conflict with migrating the data in place
**Scope:** line 1031, lines 1025-1027.
The steps migration, the archive flags and the TCO table split change the data under the old screens. Keeping the old screens alive means updating them to the new model too, which doubles the front-end work.

**Recommendation:** limit flags to screens whose data model doesn't change.

### 🟡 M-10. Merging the scripts into 7 analyses has lost its reason
**Scope:** line 936; lines 672, 700, 738; line 1044.
- The reason given was "copied scripts carry the same bugs twice", but Phase 1 fixes those bugs in place.
- A second rewrite repeats the regression risk and the expert review.
- The run centre can call the fixed scripts without merging them.

**Recommendation:** separate the run centre from the merge in Phase 3. Merge only where the Phase 1 tests make it cheap, or move the merge to Later.

### 🟢 N-1. Section 3.4 has grown implementation detail
**Scope:** lines 287-301, 315-320.
The ORM entity names, columns and SQL belong in a schema note.

### 🟢 N-2. The purge path is new scope hidden in a placeholder
**Scope:** lines 972, 984.
The document doesn't say what counts as sensitive, whether the purge is a job or an admin action, or how it interacts with the document archive. Give it a phase, or state retention as a policy for now.

### 🟢 N-3. "Delete works" in 5.1 and 5.2 contradicts Principle 5
**Scope:** lines 417, 432 vs line 45.
Say "archive works" for these records.

### 🟢 N-4. Leftover notes
- The engine table assigns a title that line 624 calls unconfirmed. Mark it provisional.
- Remove the Phase 1 option from the subscription question (line 1056), and mark the 1.1 email code as Later.
- Remove the Run centre and Term analysis stories that repeat 6.2.

---

## What holds up in the revision
- The Phase 1 split of adviser-owned steps (Must) from versioning (Should).
- The measure-first rule for long runs (line 970).
- Plain usage counters in Phase 1.
- Offline limited to interview notes, with offline grade entry ruled out.
- Archiving scoped to records with history.
- Exact-only automatic matching.
- The risk rows on before/after review and on migration rehearsal.
- The component list in Technical foundation, which is at the right level.
