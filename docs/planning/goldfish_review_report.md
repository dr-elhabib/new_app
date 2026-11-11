# Goldfish Annotated Review Report

**Target:** `Oriachad2-proposal.md` (full file, lines 1-972)
**Source:** Stage 7 Critic Review, round 1. The findings are K-1 to K-38 from `critic_report.md`.
**Status:** resolved (auto accept). Every PROPOSE FIX was applied to the proposal, with the default for K-6 (offline notes only, phase 2) and K-11 (runs only propose). The `[…]` placeholders are still in the proposal for you to fill. K-14 was answered by the author: middle schools and lycées have separate advisers, a school can have several advisers, and each works separately with their own data. Applied as option (b): the 4AM stories (6.1, 6.3, 6.4, 6.6, 9.2) now follow Samir, a middle-school adviser; Vision states the adviser model; access is limited to each adviser's own data. One new open question asks where 4AM stream capacities come from. Still open: the list of the 19 bugs in K-21 (an empty appendix waits for it). The 6 declined Nits were not changed.

## Summary

| Suggestion | Count | Findings |
| --- | --- | --- |
| ESCALATE (only you know the answer) | 2 | K-14, K-21 (the bug list) |
| PROPOSE FIX that needs your input (my draft contains guesses or choices you must confirm) | 11 | K-1, K-2, K-3, K-6, K-9, K-10, K-11, K-19, K-20, K-21 (phase table), K-22 |
| PROPOSE FIX (text follows from the document itself) | 17 | K-4, K-5, K-7, K-8, K-12, K-13, K-15, K-16, K-17, K-18, K-23, K-24, K-25, K-28, K-29, K-34, K-35, K-37 |
| DECLINE (Nits not worth the churn) | 6 | K-26, K-27, K-31, K-32, K-33 (except line 509, fixed under K-30), K-38 |
| CONTEST | 0 | — |

I contest nothing. Every finding points at text that is in the document. Where the fix needs knowledge that is not in the document, I marked it **needs your input**. In those drafts, square brackets `[…]` mark guesses for you to confirm or replace.

---

## Prioritized Findings & AI Suggestions

### [Issue K-1] [`egm-design`, `egm-structural`] - Severity: Blocker
*   **Affected Scope:** [Lines 908-923](Oriachad2-proposal.md#L908-L923) (Technical foundation); decisions throughout.
*   **Discrepancy Description:** There is no "Alternatives considered" section. Card copies, background jobs, server-side PDF, the 7 analyses, offline notes, name matching, soft delete and evolve-vs-rewrite are each presented as the only option.
*   **Rationale:** The feature-spec standard fails a spec that proposes one path without the options it rejected and the reasons.
*   ***AI Suggestion:*** PROPOSE FIX — **needs your input**
*   ***Justification:*** The finding is valid. I can draft the rows, but only you know which options you actually weighed. I filled the rows the document already argues for, and left `[…]` where the reason must come from you. The cells marked "your call" overlap with the decisions in K-6, K-9 and K-10.
*   ***Proposed Edit:***
    *   Location: new H2 `## Alternatives considered`, inserted before `## Technical foundation` (line 908).
    *   Change:

        ```markdown
        ## Alternatives considered

        | Decision | Chosen | Rejected | Why rejected |
        | --- | --- | --- | --- |
        | Platform | Evolve Spring Boot + MySQL + Next.js | Rewrite on a new stack | Existing data and team skills carry over, and the phase-1 safety fixes can ship on today's code. [Add cost or time estimate if you have one.] |
        | Adviser card steps (3.4) | Each copy owns its steps | (a) Keep shared steps. (b) Store only the adviser's changes on top of the template. | (a) An admin edit breaks every running task. (b) Every card read must combine template and changes, and the migration is harder. [Confirm: Stage 5 IC-1 argues for (b).] |
        | Analyses (Module 6 engine) | 7 parameterised analyses | Fix the 13 scripts in place and keep them separate | Copied scripts (TCE003/TCE004, TCO001/TCO004, TCO002/TCO003, TCO005/TCO006) carry the same bugs twice. Phase 1 fixes in place; phase 3 merges. |
        | Long runs | Background jobs | Run in the request, but store each run | [Your call: Stage 5 ZO-5 says stored runs may be enough until timings are measured.] |
        | Documents | Server-side PDF from templates | Keep browser printing, fill headers from the school profile | [Your call: Stage 5 ZO-7 says filling the headers fixes the stated problem.] |
        | Offline | [Notes-only outbox, see K-6] | Full offline mode; no offline | [Full offline is costly and conflicts with term locking; none loses notes when the network drops.] |
        | Student matching | Normalised name + birth date | Wait for a digitisation ID in grade sheets | The platform does not export the ID today (open question). Matching is needed now. |
        | Deleting | [Archive only records with history, see K-9] | Archive everything; real delete everywhere | Archiving everything breaks unique rules and keeps sensitive data forever; real delete loses student history. |
        | Imports | All-or-nothing commit | Saved import draft that commits accepted rows and keeps a pending list | [Your call: Stage 5 IC-4 argues for the draft.] |
        ```

### [Issue K-2] [`egm-design`, `egm-structural`] - Severity: Blocker
*   **Affected Scope:** whole document.
*   **Discrepancy Description:** There is no "Risks and mitigations" section. The proposal handles data about minors, offline storage, uploads, a live in-place migration, an allocation rule that drives official decisions, a global alias table, an external file format, and a school-year-bound timeline.
*   **Rationale:** The standard requires the spec to name its failure modes, security implications and limits, with mitigations.
*   ***AI Suggestion:*** PROPOSE FIX — **needs your input** (confirm the mitigations you accept)
*   ***Justification:*** Each mitigation below points to the fix proposed for that issue in this report. If you reject one of those fixes, its row changes.
*   ***Proposed Edit:***
    *   Location: new H2 `## Risks and mitigations`, after `## Technical foundation` and before `## How we will know it works`.
    *   Change:

        ```markdown
        ## Risks and mitigations

        | Risk | Mitigation |
        | --- | --- |
        | An adviser opens another school's students or notes by id | Every query is scoped to the caller's school and year, enforced in one place, with a test per endpoint (1.2). |
        | Confidential notes about minors leak through exports or devices | Hidden from exports unless chosen (5.1); offline drafts wiped at sign-out (5.1); retention rule for sensitive data (Technical foundation, Deleting). |
        | Grades are attached to the wrong student | Only exact matches are applied without asking; every other match needs the adviser's confirmation (2.4). |
        | A corrected allocation or promotion rule changes official results | Before release, each result-changing fix is run on last year's data and the before/after difference is reviewed with the domain experts. |
        | One wrong label alias misroutes imports | An adviser's alias applies to their own school; only the admin makes an alias global (2.2). |
        | The in-place migration damages live data | Backup, rehearsal on a production copy, row-count checks, rollback procedure, deploy outside term ends and June (Roadmap). |
        | Load peaks: every school imports and runs analyses in the same weeks, and every council is held in June | Run times are measured in phase 1; one run at a time per school, analysis and term; long runs queued. |
        | The Ministry changes its export format | Header check reports changed columns (2.2); aliases absorb renamed labels. |
        | Phases miss term 2 or June | [Dates and team size are open; see Roadmap gates.] |
        | Uploaded files are oversized or harmful | Type and size limits on every upload (1.2). |
        ```

### [Issue K-3] [`egm-structural`, `egm-design`] - Severity: Major
*   **Affected Scope:** [Lines 5-36](Oriachad2-proposal.md#L5-L36) (Vision, Design principles).
*   **Discrepancy Description:** Goals are spread across sections, and non-goals are only implied.
*   **Rationale:** A reader cannot see what is deliberately out of scope.
*   ***AI Suggestion:*** PROPOSE FIX — **needs your input** (the bracketed non-goals)
*   ***Justification:*** The first three non-goals are already stated in the document; the bracketed ones are guesses. This section also answers Stage 5 ZO-1, which found no cut line.
*   ***Proposed Edit:***
    *   Location: after line 15, before "**How to read the stories.**".
    *   Change: insert

        ```markdown
        **Out of scope (non-goals).**

        - Rewriting the app on a new stack (see Technical foundation).
        - Changing the Ministry digitisation-platform export formats.
        - Recovering data that today's app has already deleted.
        - [Processing payments inside the app. 11.1 tracks payments; it does not take them.]
        - [A native mobile app. The web app works on tablets and phones.]
        ```

### [Issue K-4] [`egm-structural`, `egm-design`] - Severity: Major
*   **Affected Scope:** [Lines 908-923](Oriachad2-proposal.md#L908-L923).
*   **Discrepancy Description:** There is no component or data-flow view. The run centre, job runner, rule table, alias tables, PDF service, notifications and offline store are never placed anywhere.
*   **Rationale:** The standard asks for components, data flow and integration points.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Every component and flow below already appears in the modules. The only open item is the job mechanism, which K-10 decides.
*   ***Proposed Edit:***
    *   Location: start of `## Technical foundation`, after line 910 and before the table.
    *   Change: insert

        ```markdown
        **Components.**

        - **Web app** (Next.js): one menu driven by school type and role.
        - **API** (Spring Boot), grouped by module, with a single access check per request (school, year, role).
        - **Database** (MySQL), changed only through Flyway migrations.
        - **Import pipeline:** check every row → report → commit in one transaction. Uses the label alias tables.
        - **Analysis calculators:** the 7 analyses as tested functions over grades, wishes and settings, sharing one rule table.
        - **Run store and job runner:** each run is saved with its inputs, warnings and results. [Mechanism: see Alternatives considered.]
        - **Document service:** templates plus the school profile → PDF, archived per year.
        - **Notifications:** email and the in-app bell (12.1).
        - **File storage:** attestations, photos, supports, generated documents.

        **Data flow through the year.** Platform files → students and grades → analysis runs → results → actions (interview, group, review card) → follow-ups → class councils → year rollover → next year's classes and promotions.

        **Integrations.** The Ministry digitisation platform (file upload only, no API) and an email provider.
        ```

### [Issue K-5] [`egm-design`] - Severity: Major
*   **Affected Scope:** [Lines 66-69](Oriachad2-proposal.md#L66-L69), [line 914](Oriachad2-proposal.md#L914).
*   **Discrepancy Description:** Access is checked by role only, not by school. There are no rules for tokens, rate limits, rotating today's exposed secrets, or upload checks.
*   **Rationale:** A role check alone lets one adviser read another school's data about minors by id.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** These are minimum requirements for the data the proposal handles, and they add no features.
*   ***Proposed Edit:***
    *   Location: 1.2 "What's improved", replace line 69.
    *   Change:

        ```markdown
        - Roles enforced (adviser vs admin), user endpoints protected, and no password hash ever returned.
        - Every request is limited to the adviser's own school and year, checked in one place, so a changed id in a URL can't open another school's students or notes.
        - Refresh tokens are rotated on use and revoked at sign-out; sign-up and code attempts are rate-limited.
        - The secrets hard-coded today are replaced and the old values revoked at release.
        - Uploads (attestations, photos, attachments) are limited by type and size.
        ```

    *   Location: line 914, Security row, "Oriachad 2" cell.
    *   Change: `Roles ADVISER / ADMIN and school scope checked on every endpoint, secrets in environment variables (old ones revoked), rotated refresh tokens, rate limits, upload limits, audit log`.

### [Issue K-6] [`egm-design`, `egm-style`] - Severity: Major
*   **Affected Scope:** [line 34](Oriachad2-proposal.md#L34), [line 376](Oriachad2-proposal.md#L376), [line 391](Oriachad2-proposal.md#L391), [line 920](Oriachad2-proposal.md#L920), [line 964](Oriachad2-proposal.md#L964), [line 969](Oriachad2-proposal.md#L969).
*   **Discrepancy Description:** Offline notes are a design principle and part of the phase-2 interview story, yet "offline mode" is "Later" and its scope is open. Storage, encryption, wipe and sync rules are missing.
*   **Rationale:** The principle contradicts the roadmap, and confidential notes about minors would sit on devices with no rules.
*   ***AI Suggestion:*** PROPOSE FIX — **needs your decision**
*   ***Justification:*** All three Stage 5 and Stage 7 reviewers converge on the narrowest version. My default follows them, and it also answers open question 969.
*   ***Proposed Edit (default: notes-only, phase 2):***
    *   Line 34: replace "works offline for notes" with "keeps interview notes when the network drops".
    *   Line 376: keep.
    *   In 5.1 "What's improved", add after line 391: `- Offline notes: the notes and ticked supports are saved on the device until they are sent, with a "not yet sent" marker. They are wiped at sign-out, and a resend can't create a duplicate. Grades entry is never offline.`
    *   Line 920: replace "offline notes" with "interview notes kept when offline".
    *   Line 964: change "offline mode" to "offline mode beyond interview notes", and add `5.1 offline interview notes` to the phase-2 row on line 958.
    *   Line 969: delete the open question (answered).
    *   *Alternative:* remove offline from principle 6, line 376, line 391 and line 920, and leave it "Later".

### [Issue K-7] [`egm-design`] - Severity: Major
*   **Affected Scope:** [line 157](Oriachad2-proposal.md#L157), [line 164](Oriachad2-proposal.md#L164), [line 187](Oriachad2-proposal.md#L187), [line 186](Oriachad2-proposal.md#L186).
*   **Discrepancy Description:** The text says both that the admin maps labels and that an adviser maps a label "once, for everyone". Remembered student matches have no scope.
*   **Rationale:** One adviser's mistake would misroute grades for every school.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** This follows the "suggest to admin" pattern the document already uses for supports (line 434).
*   ***Proposed Edit:***
    *   Line 164: `- **Label aliases.** When the platform renames a label (a stream, a schooling system), the adviser maps it once for their school and the import goes ahead. The mapping is sent to the admin, who can make it apply to every school (11.3).`
    *   Line 187: replace "She links it to the right subject once, for everyone." with "She links it to the right subject once for her school, and the link is suggested to the admin."
    *   Line 186: replace "the app remembers the choice for term 2" with "the app remembers the choice for this school year".

### [Issue K-8] [`egm-design`, `egm-style`] - Severity: Major
*   **Affected Scope:** [line 201](Oriachad2-proposal.md#L201), [line 930](Oriachad2-proposal.md#L930).
*   **Discrepancy Description:** The proposal does not say whether a unique partial match is applied without asking. The 95% metric encourages automatic matching, and "0 partial imports" is guaranteed by the design, so it measures nothing.
*   **Rationale:** A wrong match puts one student's grades into another's orientation.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:***
    *   Line 201: `- Students are matched exactly first (normalised name + birth date). Any other match, even a single close one, is shown for the adviser to confirm; nothing but an exact match is applied without asking.`
    *   Line 930: `- **Import success:** 95% of grade-file students matched exactly, with no manual pick, after term 1. Every import either commits completely or not at all.`

### [Issue K-9] [`egm-design`] - Severity: Major
*   **Affected Scope:** [line 33](Oriachad2-proposal.md#L33), [line 918](Oriachad2-proposal.md#L918), [line 949](Oriachad2-proposal.md#L949).
*   **Discrepancy Description:** Soft delete "everywhere" collides with unique rules, adds a filter to every query, and keeps data about minors forever.
*   **Rationale:** The stated harms (lost history, wiped councils) need archiving only where records have history.
*   ***AI Suggestion:*** PROPOSE FIX — **needs your input** (the retention period is a legal or Ministry question)
*   ***Proposed Edit:***
    *   Line 33: `5. **Nothing is lost.** Records with history (students, classes, interviews, follow-ups, councils) are archived, not deleted. A closed council is protected, and each script run is kept with its date.`
    *   Line 918, Oriachad 2 cell: `Archive for records with history; real delete (with confirmation) for drafts and unsaved scenarios; sensitive personal data purged after [retention period]`.
    *   Line 949: `- Existing rows of the archived record types get an archive flag; nothing already deleted can be recovered.`

### [Issue K-10] [`egm-design`] - Severity: Major
*   **Affected Scope:** [line 345](Oriachad2-proposal.md#L345), [line 605](Oriachad2-proposal.md#L605), [line 916](Oriachad2-proposal.md#L916).
*   **Discrepancy Description:** No job mechanism is chosen. There is nothing on surviving a restart, on two runs at once, on a run during an import, or on peak load.
*   **Rationale:** Load peaks for the whole country at once, and the "two minutes" figure has no basis.
*   ***AI Suggestion:*** PROPOSE FIX — **needs your input** (the mechanism, and whether runs need to be asynchronous at all; see Stage 5 ZO-5)
*   ***Proposed Edit:***
    *   Line 916, Oriachad 2 cell: `Each run is stored (inputs, warnings, results). One run at a time per school, analysis and term; a run waits while a grade import for that term is in progress. Run times are measured in phase 1; runs that exceed [N seconds] move to a queue kept in the database that survives a restart.`
    *   Line 469 and line 605: replace "two minutes later" with "a few minutes later".

### [Issue K-11] [`egm-design`] - Severity: Major
*   **Affected Scope:** [line 605](Oriachad2-proposal.md#L605), [line 623](Oriachad2-proposal.md#L623), [line 632](Oriachad2-proposal.md#L632), [line 340](Oriachad2-proposal.md#L340), [line 195](Oriachad2-proposal.md#L195).
*   **Discrepancy Description:** Runs create groups and diagnoses, and re-running is encouraged. Nothing says whether a re-run duplicates or orphans what an earlier run created.
*   **Rationale:** Groups may already have interviews attached.
*   ***AI Suggestion:*** PROPOSE FIX — **needs your decision**
*   ***Justification:*** My default makes a run produce proposals only. That matches the 5.3 story, where the adviser selects students and clicks "create group" (line 414), and it removes the duplicate problem.
*   ***Proposed Edit (default):***
    *   Line 605: replace "37 diagnosed, 2 groups created" with "37 diagnosed, 2 groups proposed".
    *   Line 623: replace "14 students land in an automatic group" with "14 students are proposed as a group".
    *   After line 619, add: `- **A run only proposes.** Groups, interviews and review cards are created when the adviser accepts a proposal. A re-run replaces the run's own results and never touches what the adviser already created; those keep a link to the run they came from.`
    *   *Alternative:* runs create groups automatically, and a re-run updates the same group (keyed by analysis, term and rule).

### [Issue K-12] [`egm-design`] - Severity: Major
*   **Affected Scope:** [Lines 290-297](Oriachad2-proposal.md#L290-L297), [line 947](Oriachad2-proposal.md#L947).
*   **Discrepancy Description:** The migration cannot tell which copies advisers changed. Code matching can fail. Task progress that points at `Action` ids is not remapped. "Tasks keep their steps" needs a per-task snapshot that the data model lacks.
*   **Rationale:** A wrong `modified` flag either overwrites an adviser's edits or floods everyone with notices.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:***
    *   Line 294, append: `Task progress that points at a shared action is moved to the new card step. When a task starts, it keeps its own copy of the card's steps, so later edits to the card don't change it.`
    *   Line 295: replace "Tasks already created this year keep their steps, so an update applies only to tasks not yet started." with "A task keeps the steps it started with, so an update applies only to tasks not yet started."
    *   Line 947: `- Adviser cards are linked to their templates by code and school type (3.4), and each shared action becomes an adviser-owned step. Cards that match no template, or more than one, are listed for the admin. Migrated copies are marked "modified", because today's data can't show who changed what: their owners get a notice instead of an automatic update.`

### [Issue K-13] [`egm-design`] - Severity: Major
*   **Affected Scope:** [Lines 944-950](Oriachad2-proposal.md#L944-L950).
*   **Discrepancy Description:** The only safeguard for the in-place migration is a rehearsal. There is no backup, no rollback, no data checks, no deploy window and no feature flags.
*   **Rationale:** This is live production data, and advisers work all year.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** after line 950, add:

    ```markdown
    - Before each release: a full backup and a tested restore. After it: row counts and totals are compared with the backup (for example, the TCO tables split out in phase 1).
    - Releases avoid the term-end import weeks and June councils.
    - New screens are switched on per school behind a flag, so the old screen stays available until the new one is proven.
    ```

### [Issue K-14] [`egm-design`; also Stage 6 C-3] - Severity: Major
*   **Affected Scope:** [line 42](Oriachad2-proposal.md#L42), [line 452](Oriachad2-proposal.md#L452), [line 491](Oriachad2-proposal.md#L491), [line 513](Oriachad2-proposal.md#L513), [line 547](Oriachad2-proposal.md#L547), [line 798](Oriachad2-proposal.md#L798).
*   **Discrepancy Description:** Amina is a lycée adviser, yet she does 4AM wishes, stream fit, distribution and councils, and distributes 4AM students into the lycée's capacities. That data would belong to a middle school.
*   **Rationale:** Either the stories mix two kinds of adviser, or data has to flow between schools, which brings privacy and access consequences.
*   ***AI Suggestion:*** ESCALATE
*   ***Justification:*** The answer depends on how guidance advisers are assigned in practice: for example, whether a lycée adviser also covers the middle schools that feed it. Nothing in the document says. If such coverage exists, it needs a sentence in Vision and an access rule: an adviser covers several schools. If it does not, the 4AM stories should name a middle-school adviser. This finding also decides the order of capacity flows in K-15.
*   ***Proposed Edit:*** none until you answer. Then one of:
    *   (a) After line 7, add: `An adviser is posted at one school [and also covers the middle schools that feed it]; Oriachad 2 shows each adviser the schools they cover.` In this case, K-5's school scope becomes "the schools the adviser covers".
    *   (b) Change line 452 and lines 491-547 so that a middle-school adviser (for example, "Samir, at a middle school in Oran") does the 4AM work, and Amina does the 1AS work.

### [Issue K-15] [`egm-design`, `egm-style`, `egm-structural`] - Severity: Major
*   **Affected Scope:** [line 513](Oriachad2-proposal.md#L513), [line 518](Oriachad2-proposal.md#L518), [line 525](Oriachad2-proposal.md#L525), [line 532](Oriachad2-proposal.md#L532), [line 676](Oriachad2-proposal.md#L676).
*   **Discrepancy Description:** Capacities are said to be both "already filled from the educational organization" and entered by Amina. Organization also "distributes students into streams". The order of 6.4 and 6.5 is not stated.
*   **Rationale:** A reader cannot tell which screen owns capacity, or what runs first.
*   ***AI Suggestion:*** PROPOSE FIX (the order also depends on K-14)
*   ***Justification:*** Lines 513, 525 and 712 all point the same way (organization → distribution → councils), so I keep that order and fix the lines that disagree with it.
*   ***Proposed Edit:***
    *   After line 446, add: `The orientation workflows run in this order: stream fit (6.3) → educational organization (6.5) sets next year's classes per stream → stream distribution (6.4) fills them → class councils (6.6) use the applied distribution. Changing an applied organization marks the distribution and councils that used it as out of date.`
    *   Line 518: `2. Readiness check: stream fit run ✓, educational organization applied ✓ (capacities), wishes complete (students without wishes are listed).`
    *   Line 532: replace "Amina enters the capacities, expected repeaters and transfers in and out. The app distributes the students into streams and groups." with "Amina sets the max per class and the expected success rates; transfers in and out come from the student file. The app computes each stream's headcount and the classes needed."
    *   Line 676: replace "Amina enters each stream's capacity: classes × students, minus repeaters and transfers." with "Each stream's capacity comes from the applied educational organization (classes × max per class, minus repeaters); Amina can try a different number before saving."

### [Issue K-16] [`egm-style`; also Stage 6 C-6] - Severity: Major
*   **Affected Scope:** [line 513](Oriachad2-proposal.md#L513).
*   **Discrepancy Description:** Line 513 describes a different allocation rule from lines 524, 676 and 682.
*   **Rationale:** This is the headline TCO002/TCO003 fix, so the document must state it once, the same way.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** in line 513, replace "each stream is filled in wish order, best stream average first, and when a stream is full the next student moves to their next wish." with "each stream is filled in wish order, best stream average first; when a stream is full, the weakest admitted student moves to their next wish."

### [Issue K-17] [`egm-structural`, `egm-style`] - Severity: Major
*   **Affected Scope:** [line 448](Oriachad2-proposal.md#L448), [Lines 659-716](Oriachad2-proposal.md#L659-L716).
*   **Discrepancy Description:** Stream fit, distribution, organization and councils are each told twice, and the copies disagree. Line 448 claims they don't repeat each other.
*   **Rationale:** Two sources of truth drift apart; K-15 and K-16 are the result.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** This is the smallest change that removes the duplication without restructuring the module. Engine sections keep their engine-only bug lists, and the four duplicated stories go.
*   ***Proposed Edit:***
    *   Line 448: `Sections 6.1–6.7 describe what the adviser sees. The engine section after 6.7 lists, per analysis, what changes underneath: the bugs fixed and the rules. Where an analysis has a 6.x screen, its story is told there only.`
    *   Lines 661, 676, 691 and 705: delete the "**Story.**" paragraph. In its place, write one line: `Screen and story: see 6.3.` (respectively 6.4, 6.5, 6.6).
    *   Lines 663, 678, 693 and 707: delete the "**How the user does it.**" line, which repeats 6.x. Before deleting line 693, move its detail "(pass average, age and repeat limits, max per class, stream rates)" into line 536.

### [Issue K-18] [`egm-style`, `egm-structural`] - Severity: Major
*   **Affected Scope:** [line 467](Oriachad2-proposal.md#L467), [line 591](Oriachad2-proposal.md#L591), [line 595](Oriachad2-proposal.md#L595), [line 922](Oriachad2-proposal.md#L922).
*   **Discrepancy Description:** The analyses have more than one name and code range.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:***
    *   Line 467: `### 6.2 Results analysis (تحليل النتائج: TCE003–005)`
    *   Line 591: change "التوجيه التدريجي" to "التوزيع على الشعب".
    *   Line 595: replace the last sentence with: `Today the Ministry titles "pre-orientation" (التوجيه المسبق) and "progressive orientation" (التوجيه التدريجي) do not line up with the script codes; which title belongs to which algorithm is confirmed with the domain experts before release.`
    *   Line 922: replace "(Module 6+)" with "(Module 6 engine)".

### [Issue K-19] [`egm-design`, `egm-style`] - Severity: Major
*   **Affected Scope:** [Lines 927-933](Oriachad2-proposal.md#L927-L933), [line 962](Oriachad2-proposal.md#L962).
*   **Discrepancy Description:** The metrics rely on the 11.2 dashboard, which ships in phase 4. The setup metric has three definitions, and two metrics have no target.
*   ***AI Suggestion:*** PROPOSE FIX — **needs your input** (the two targets)
*   ***Proposed Edit:***
    *   Line 927: `Each phase is judged on a few numbers. Plain counters for them (sign-ups, setup steps done, imports, task status, analysis runs, tickets) are added in phase 1; the admin usage dashboard (11.2) shows them later.`
    *   Line 929: `- **Setup:** 80% of new advisers complete every setup-wizard step within 7 days of activation.`
    *   Line 932: append `Target: [X]% of advisers each term.`
    *   Line 933: `- **Support load:** tickets per 100 advisers per month, measured from phase 1; target [−Y]% after each phase.`
    *   Line 956: add "usage counters" to the phase-1 Must row.

### [Issue K-20] [`egm-structural`, `egm-style`] - Severity: Major
*   **Affected Scope:** [line 940](Oriachad2-proposal.md#L940).
*   **Discrepancy Description:** The phases and gates exist only in an external link, and gates are never defined.
*   ***AI Suggestion:*** PROPOSE FIX — **needs your input** (the gate criteria are your decision)
*   ***Proposed Edit:*** replace line 940 with:

    ```markdown
    | Phase | Delivers | Gate to the next phase |
    | --- | --- | --- |
    | 1 — Make it safe | Security, imports, the script bugs, broken deletes, closed-council protection, adviser-owned card steps, usage counters | [0 partial imports; no open security issue; all phase-1 Must items released] |
    | 2 — Guided year | Setup wizard, rollover, cards and programs, Today, tasks, journal, case workspace | [Setup metric met for advisers who joined in phase 2] |
    | 3 — Orientation centre | Run centre, 7 analyses, 6.2–6.6, review cards, Student 360 | [Term analysis run by X% of advisers before term 2] |
    | 4 — Outputs and content | Documents, statistics, admin console, lesson plans, post-school, communication and help | — |

    The roadmap diagram is also online: https://claude.ai/artifact/RFWKNc5cjwYxqRKnwiwPad
    ```

### [Issue K-21] [`egm-design`, `egm-style`] - Severity: Major
*   **Affected Scope:** [line 583](Oriachad2-proposal.md#L583), [line 942](Oriachad2-proposal.md#L942), [Lines 954-964](Oriachad2-proposal.md#L954-L964).
*   **Discrepancy Description:** The 19 bugs are never listed. "All 13 scripts" does not match the table. The foundation work has no phase.
*   ***AI Suggestion:*** ESCALATE (the list of 19) plus PROPOSE FIX — **needs your input** (the count and the phases)
*   ***Justification:*** When I count the defects named in the engine "What's improved" lists, I get about 25, not 19, so I can't tell which 19 you mean. You have the list. For the script count, the only reading the table supports is 12 working scripts plus the removed placeholder.
*   ***Proposed Edit:***
    *   Line 583: `Oriachad 2 keeps today's 12 working scripts (the 13th, the `DepartmentalCouncilLYC` placeholder, is removed), reorganised into 7 parameterised **analyses** ...`
    *   New `### Appendix — Script bugs fixed in phase 1` at the end of the document, with one numbered line per bug: code, defect, effect. [You supply the list, or confirm that every defect in the engine lists counts, and I change "19" to the real number.]
    *   Phase table, add rows: `Flyway baseline; error codes; CI type-checking and tests for every fixed script | Must | 1`, `Background jobs (if kept, see K-10) | Must | 3`, `Server-side PDF | Should | 4` [confirm phases].

### [Issue K-22] [`egm-structural`, `egm-style`, `egm-design`] - Severity: Major
*   **Affected Scope:** [line 53](Oriachad2-proposal.md#L53), [line 123](Oriachad2-proposal.md#L123), [line 847](Oriachad2-proposal.md#L847), [Lines 952-971](Oriachad2-proposal.md#L952-L971).
*   **Discrepancy Description:** Features 1.4, 2.1 and 2.3 have no row. Email verification and subscription enforcement have contradictory phases. "Later" mixes a phase with a condition.
*   ***AI Suggestion:*** PROPOSE FIX — **needs your input** (confirm the phases)
*   ***Proposed Edit:***
    *   Line 958 (phase-2 Must row): add "1.4 school profile and staff; 2.1 classes and 2.3 professors (bulk create, yearly copy, import)".
    *   Line 53: `- The email is verified at sign-up (planned after phase 4; see Roadmap).`
    *   Line 123: append ` Enforcement is planned after phase 4.` Line 847: `- Subscription tracking (enforcement after phase 4).`
    *   Line 952: `**Feature priorities.** Must = needed for the phase to ship. Should = planned in the phase, and moved to the next phase if time runs out. Later = after phase 4.`
    *   Line 971: keep the open question, but make it point at the decision: `Should subscription enforcement (1.6) move from Later into phase 1?`

### [Issue K-23] [`egm-structural`] - Severity: Major
*   **Affected Scope:** [Lines 17-21](Oriachad2-proposal.md#L17-L21).
*   **Discrepancy Description:** Section 3.4 has "Today" and "The fix" parts that the reading guide does not mention.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** after line 21, add: `Some sections that change the data model (3.4) also have a **Today** part (how it works now) and a **The fix** part (the data change).`

### [Issue K-24] [`egm-style`] - Severity: Major
*   **Affected Scope:** [line 80](Oriachad2-proposal.md#L80).
*   **Discrepancy Description:** The claim that scripts "no longer fail" overstates what the wizard guarantees, because its steps can be skipped (line 75).
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** `- Scripts no longer stop with "set the settings first": the checklist covers the settings, and each analysis's readiness check (Module 6) names any setting still missing and links to it.`

### [Issue K-25] [`egm-structural`, `egm-style`, `egm-design`] - Severity: Nit
*   **Affected Scope:** [line 219](Oriachad2-proposal.md#L219).
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** split line 219 into `   - deliver a lesson plan` and, on a new line, `   Steps can depend on each other.`

### [Issue K-26] [`egm-structural`] - Severity: Nit
*   **Affected Scope:** lines 123, 323, 737, 772, 895 ("What's improved" written as a paragraph).
*   ***AI Suggestion:*** DECLINE
*   ***Justification:*** These are one-sentence sections; the paragraph form reads fine and costs nothing.

### [Issue K-27] [`egm-structural`] - Severity: Nit
*   **Affected Scope:** lines 597-703 (engine H3s are unnumbered).
*   ***AI Suggestion:*** DECLINE
*   ***Justification:*** After K-17, each engine section names its 6.x section, and K-18 fixes the "Module 6+" label.

### [Issue K-28] [`egm-structural`] - Severity: Nit
*   **Affected Scope:** [line 944](Oriachad2-proposal.md#L944), [line 952](Oriachad2-proposal.md#L952), [line 966](Oriachad2-proposal.md#L966).
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** turn the three bold labels into `### Data migration`, `### Feature priorities` and `## Open questions`.

### [Issue K-29] [`egm-structural`] - Severity: Nit
*   **Affected Scope:** [line 3](Oriachad2-proposal.md#L3).
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** `Nov 11, 2026 · @M Elhabib · Status: in review (EGM stage 7)`.

### [Issue K-30] [`egm-style`] - Severity: Nit
*   **Affected Scope:** lines 7, 35, 226, 258, 464, 509, 577, 629, 644, 805, 813, 905.
*   **Discrepancy Description:** "Real" and "really" add emphasis but no information.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:***
    *   7: "the adviser's real year" → "the adviser's school year".
    *   35: "a real PDF" → "a PDF".
    *   226: "Real calendar dates" → "Calendar dates".
    *   258: "'Auto' really fills the week." → "'Auto' fills the week from the year program."
    *   464: "really work" → "work".
    *   509: "so data can't leak between them" → "so one script's results no longer overwrite another's".
    *   577: "A real day-by-day timetable" → "A day-by-day timetable".
    *   629: "really work" → "work".
    *   644: "Real mark comparison" → "Mark comparison".
    *   805: "Real filters." → "Filters by wilaya, mode and branch."
    *   813: "three real PDFs" → "three PDFs".
    *   905: "A real help centre" → "A help centre".

### [Issue K-31] [`egm-style`] - Severity: Nit
*   **Affected Scope:** "clear" and "clearly" (lines 42, 165, 578, 686, 714, 862).
*   ***AI Suggestion:*** DECLINE
*   ***Justification:*** In each case the sentence already says what is shown.

### [Issue K-32] [`egm-style`] - Severity: Nit
*   **Affected Scope:** vague failure descriptions (lines 59, 68, 616).
*   ***AI Suggestion:*** DECLINE
*   ***Justification:*** Naming the exact failure needs the code, which reviewers could not read; the user-level description is enough for this document.

### [Issue K-33] [`egm-style`] - Severity: Nit
*   **Affected Scope:** claims that can't be checked (lines 36, 119, 304, 509, 656).
*   ***AI Suggestion:*** DECLINE. Line 509 is fixed under K-30.
*   ***Justification:*** The rest describe intended effects, which is acceptable in a story.

### [Issue K-34] [`egm-style`] - Severity: Nit
*   **Affected Scope:** [line 252](Oriachad2-proposal.md#L252).
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** `1. Week program → pick the week. "Auto" pre-fills the grid from the year program.`

### [Issue K-35] [`egm-style`] - Severity: Nit
*   **Affected Scope:** [line 446](Oriachad2-proposal.md#L446), [Lines 495-499](Oriachad2-proposal.md#L495-L499), line 599.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:***
    *   After line 446, add: `The **Run centre** is the Orientation centre's tab that lists every analysis; each analysis can also be opened from its own entry.`
    *   Line 495: `1. Orientation centre → Stream fit (pre-orientation; T1, or T1+T2):`. Then add a line 4 to the steps: `4. Go on to Stream distribution (6.4) for the allocation.`

### [Issue K-36] [`egm-design`] - Severity: Nit
*   **Affected Scope:** line 583.
*   ***AI Suggestion:*** PROPOSE FIX (covered by K-21's line 583 edit).

### [Issue K-37] [`egm-design`] - Severity: Nit
*   **Affected Scope:** [line 100](Oriachad2-proposal.md#L100).
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** `**Story.** On 1 September the school year the admin has published becomes current by itself (until it is published, last year stays current). Amina gets a banner: ...`

### [Issue K-38] [all reviewers] - Severity: Nit
*   **Affected Scope:** claims about today's code.
*   ***AI Suggestion:*** DECLINE
*   ***Justification:*** This is a limit of the review (no source code was available), not a defect in the document.
