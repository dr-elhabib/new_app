# Stage 6 — Comprehension Test

**Target:** `Oriachad2-proposal.md`, lines 1-972. The whole document is the feature range; it has no detailed implementation plan section.
**Reviewer:** egm-comprehension (naive reader). It ran in a fresh context, read only the proposal, applied no document standard, and did not open the URL at line 940.

**Result:** the reviewer could paraphrase every section, so there are no Blockers. 16 Major findings and 9 Nits.

---

**What this proposes**

Oriachad 2 is a redesign of an existing web app used by school guidance and orientation advisers in Algeria. It keeps the current features but arranges them along the adviser's school year: set up the school, plan, do and record, analyse, orient, report.

It adds:
- a setup checklist;
- a year-rollover assistant;
- a "Today" home page;
- a case workspace for interviews, follow-ups and groups;
- an Orientation centre, where today's 12 or 13 coded scripts become 7 analyses. Each analysis has readiness checks, background runs, a run history and a "why" line for every result. Results can be turned straight into interviews, groups or review cards.

Imports from the Ministry digitisation platform keep the same file format, but become all-or-nothing: every row is checked before anything is saved. Adviser copies of activity cards get their own steps, and stay linked to versioned admin templates. Underneath, the plan adds roles, Flyway migrations, soft delete and server-side PDFs. Delivery is in four phases on the current stack, with data migrated in place.

**How the existing system works, per this document**

Today's Oriachad runs on Spring Boot, MySQL and Next.js.
- Many working screens have no menu entry: desires, councils, review cards, university and vocational proposals, and settings.
- Several delete actions do nothing.
- Imports stop at the first bad row and keep the rows already saved. Unknown subject columns drop grades without warning.
- Admin activity cards are copied to advisers at sign-up or by a "push". The copies share the admin's step rows and keep no link back to the template except the card code. So advisers cannot edit steps, and their own cards have no steps.
- Analysis scripts run only as hidden task steps inside a web request, and cannot be re-run. They have about 19 bugs: wrong parameters, crashes, an inverted allocation, table collisions.
- Security is weak: `/users/**` is public, there are no roles, and password hashes are returned in responses.

---

## Findings

### Framing and domain vocabulary

**C-1. The document never says what Oriachad is or who uses it — Major**
*Scope:* Vision (lines 5-15), the whole document.
A new reader has to work out from the wilaya, Ministry and Arabic terms that this is a tool for Algerian school guidance and orientation counsellors (مستشار التوجيه). One opening sentence would fix this, naming:
- the product and its users;
- the country and school system;
- the admin role (Karim, line 839).

**C-2. School-level codes are never explained — Major**
*Scope:* 4AM, 1AS, 2AS, 3AS, lycée, BAC (lines 42, 129, 373, 452, 590, 778, 784).
The reader cannot tell that 4AM is the last year of middle school and 1AS the first year of secondary. That is needed to follow which school type runs which analysis (585-593), and why stream fit applies to 4AM and 1AS. A short glossary of levels, streams (شعبة) and the BAC is missing.

**C-22. Undefined project terms — Nit**
*Scope:* lines 123, 317, 920, 585.
- `PlanUser` (123) is not explained.
- "Digitisation ID" (317) is never defined as the platform's student identifier.
- "Crema template" (920) is not explained.
- The TCE, TCO and TCG prefixes (585) are never expanded.

**C-23. Primary school type has no content — Nit**
*Scope:* line 29.
Primary is named as a school type, but no story, analysis or menu entry says what a primary-school adviser gets.

### Personas and examples

**C-3. Amina's school level is inconsistent — Major**
*Scope:* lines 42, 452, 491, 513, 547, 798.
Amina is "a new adviser at a lycée" (42), yet she:
- collects 4AM wishes (452);
- runs 4AM stream fit and distribution (491, 513);
- holds 4AM class councils (547);
- sees a 4AM vocational student (798).

Line 513 even says "next year the lycée has only 5 science classes" while she is distributing 4AM students. Either a lycée adviser handles incoming 4AM students, or the stories mix middle-school and secondary-school advisers. The reader cannot tell what a secondary-school adviser actually sees.

**C-4. Yacine appears at incompatible levels — Major**
*Scope:* lines 373, 513, 676.
Yacine is a 2AS student in 5.1 (373). He then appears in the 4AM stream distribution, with a wish for علوم and a cut-off line (513, 676). This makes the orientation examples hard to trust.

### Orientation workflows (Module 6)

**C-5. Where stream capacities come from is contradictory — Major**
*Scope:* lines 513, 518, 525, 532, 676.
- Line 513 says capacities are "already filled from the educational organization", and line 525 says they are not typed twice.
- Line 676 says "Amina enters each stream's capacity".
- In 6.5 (532), Amina "enters the capacities", and that module also "distributes the students into streams".
- The 6.4 readiness check (518) needs "stream fit run" and "capacities set", but not an Educational organization run.

The reader cannot work out the order of fit, organization and distribution, or how distribution differs from organization's "distributes students into streams and groups". The zoom-out report's IC-3 makes the same point.

**C-6. Two different distribution algorithms are described — Major**
*Scope:* lines 513, 524, 676, 682.
Line 513 describes a single pass: best average first, and when a stream is full "the next student moves to their next wish". Lines 524, 676 and 682 describe displacement instead: "the weakest admitted student moves on". These are different algorithms, and the reader cannot tell which one is intended.

**C-7. Stream fit and Stream distribution: one flow or two? — Major**
*Scope:* 6.3 step 1 (lines 495-499).
Step 1 begins "Orientation centre → Stream fit ..., then Stream distribution (6.4) for the allocation". The four sub-steps that follow could belong to either workflow.

**C-8. "Guidance-group average" uses a term defined elsewhere — Major**
*Scope:* line 491, compared with 5.3 and line 661.
A Stream fit result is explained with a "guidance-group average 13.4 ≥ threshold 12". But 5.3 defines a guidance group as a set of students for interviews, and line 661 calls the same number the stream's average over its key subjects. Is "guidance group" here a subject grouping, a stream, or the 5.3 concept?

**C-18. Where the Run centre sits is unclear — Nit**
*Scope:* lines 478, 495, 517, 599, 625, 678.
The same analyses are reached as "Orientation centre → Run centre → ...", "Orientation centre → Term analysis", "Run centre → Past schooling" and "Run centre → Distribution". Is the Run centre a screen inside the Orientation centre, or its own menu entry?

**C-19. Two names for stream distribution — Nit**
*Scope:* lines 591, 595, 972.
The table calls it "التوجيه التدريجي", while 6.4 and line 674 call it "التوزيع على الشعب". "Progressive titles" (595) is never explained. The open question covers the mapping, but a short note on what "pre-orientation" and "progressive orientation" mean would help.

**C-20. Distribution result lists differ — Nit**
*Scope:* lines 520, 678.
6.4 lists "oriented, waiting, repeating, leaving"; the engine lists "oriented, repeating, leaving, not oriented". Is "not oriented" the same as "waiting"?

**C-21. The engine section does not deliver what it promises — Nit**
*Scope:* line 448.
The text says the engine section "describes how each of today's scripts works underneath". In fact, most engine subsections are user stories and lists of improvements. Only distribution gets an algorithm. Stream fit thresholds and the Educational organization calculation stay opaque.

### Overloaded or undefined concepts

**C-9. "Card" means at least six things — Major**
*Scope:* lines 133-135, 209, 321, 563, 737, 739.
- activity or technical cards (3.1);
- a class card (135);
- Today-page UI cards (321);
- review cards (6.7);
- the student card and the guardian card (737);
- follow-up cards for a class, level or school (7.2).

"Follow-up cards" (7.2) are aggregate reports, unrelated to "follow-ups" (5.2). A reader will merge these. Add a short disambiguation, or rename.

**C-10. Card, task and step are never related — Major**
*Scope:* lines 108, 213, 230, 237, 238, 295, 305, 327.
- Line 230 places "cards" on the timeline, but line 238 acts on "tasks".
- "Re-implement the permanent activity cards" (108) and "count implementations per reference card" (305) use "implementation" as an undefined term.
- "Permanent" (108) and "area" (213, 237) are undefined.
- Line 295 says an update "applies only to tasks not yet started", which relies on a card-to-task model the reader is never given.

**C-11. Diagnoses, rules, conditions and the catalogue are not connected — Major**
*Scope:* lines 373, 375, 414, 429, 595, 603, 605, 622, 623, 627-632, 685, 699, 866, 922.
Related-looking terms that the document never links:
- analysis "diagnoses" for students, classes and professors (627-632);
- "rules", "group rules" (632) and "one shared rule table" (922);
- "conditions" (603, 866) and "settings" (595);
- the diagnosis catalogue of category → symptom → supports (5.4).

Line 373 suggests an analysis result fills in the catalogue category and symptoms, but nothing says how analysis rules map to catalogue entries. "Required procedures" and "guidance directions" (375, 429) are listed but not defined. The reader also cannot tell whether analyses create groups automatically (605, 623) or the adviser does (414).

**C-12. The "case" workspace is introduced and then dropped — Major**
*Scope:* line 369, compared with 5.1-5.3.
Interviews, follow-ups and groups "become one case workspace" holding the diagnosis, interviews, supports and outcome. Sections 5.1-5.3 then describe separate interview, follow-up and group pages, and never return to "case". Is a case the same as a follow-up, a new container above follow-ups, or just a label?

**C-13. "One name for the concept" does not give the name — Major**
*Scope:* line 439.
It says three labels are used today for the same idea, but not which name Oriachad 2 picks, or which concept it means (the catalogue as a whole, or the category).

### Scope, measurement and roadmap

**C-14. Script count and the "19 bugs" cannot be pinned down — Major**
*Scope:* lines 583-593, 942, 956.
Line 583 says "all 13 of today's scripts", but the table lists 12 existing codes. TCE005 is new, and the `DepartmentalCouncilLYC` placeholder may or may not be the 13th. Phase 1 has "the 19 script bugs" as a Must (956), but the 19 are never listed. The engine "What's improved" lists hold about 25 items mixed with new features. The reader cannot determine Phase 1's scope.

**C-15. Phases 1-3 have no way to be measured — Major**
*Scope:* lines 927, 931, 962.
Each phase is "judged on a few numbers the admin console (11.2) can already count". But the usage dashboard is Phase 4 Should (962), and the setup-wizard metrics depend on Phase 2. "Baseline taken in phase 1" (931) has nothing to take it with. The zoom-out report's ZO-9 makes the same point.

**C-16. The roadmap's gates are only in the external diagram — Major**
*Scope:* lines 938-942.
"4 phases, 3 gates" exists only in the linked diagram. The text never defines a gate: no criteria, and no position between phases. The priority table gives each phase's content, but not what must be true to pass a gate.

**C-24. "Later" is defined two ways — Nit**
*Scope:* lines 34, 376, 952, 964.
"Later = after phase 4 if time is short" reads as conditional, but the table lists Later items as phase "4+". Principle 6 (34) and the 5.1 story (376) treat offline notes as core, while offline mode is Later. That may be defensible, but the document does not explain it.

### Small fixes

**C-17. The "update policy" is not a choice — Nit**
*Scope:* 3.4, fix 4 (line 295).
The heading says "Choose the update policy on publish", but the text describes a fixed policy: unmodified copies update automatically, modified copies are notified. Does the admin choose anything?

**C-25. Formatting error — Nit**
*Scope:* line 219.
"deliver a lesson plan Steps can depend on each other." The dependency sentence is merged into the list item.
