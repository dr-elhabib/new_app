# Oriachad 2 — Proposal for a new app

Nov 11, 2026 · @M Elhabib · Status: reviewed (EGM stages 5–8), placeholders still open

## Vision

Oriachad 2 is a new app, written from scratch. It keeps every feature of today's Oriachad and the fixes found in its code, but reuses none of that code, and it organises the features around the adviser's school year instead of around database tables. Today the features exist, but many are hidden, unfinished or disconnected. Oriachad 2 links them into one guided path: set up the school → plan → do and record → analyse → orient → report.

**Who uses it.** Oriachad is used by guidance and orientation advisers (مستشار التوجيه) in Algerian schools. Primary schools, middle schools (متوسطة) and lycées each have their own advisers: a lycée adviser works with 1AS–3AS, a middle-school adviser works with 1AM–4AM, including 4AM orientation, and a primary-school adviser works with the primary levels. Primary advisers use the shared modules plus the term analysis and guidance pathway, with no stream orientation.

A school can have more than one adviser. Each one covers all of the school's students, and each one works separately: nothing is shared between them. Every adviser imports the student and grade files, fills in the school profile, and keeps their own aliases, programs, interviews, follow-ups and analysis results. In this document "the adviser's data" always means that one adviser's own copy.

The problems it solves, all found in today's app:

- **Hidden features.** Desires, class councils, review cards, university and vocational proposals, and orientation settings work but have no menu entry.
- **Dead ends.** Some deletes do nothing, the desire import calls missing endpoints, cards with no actions block their tasks, and a closed council can be wiped.
- **No guidance.** A new account starts empty, and scripts fail with "set the settings first".
- **Re-typing.** Script results don't become interviews or groups, council decisions don't reach the student file, and nothing carries over to next year.
- **Weak trust.** Imports half-save, grades silently drop, and security lets anyone manage users.

**Out of scope (non-goals).**

- Moving data from today's app: advisers start fresh and re-import the Ministry files (see Roadmap and switch-over).
- Changing today's app while Oriachad 2 is built: it is frozen.
- Changing the Ministry digitisation-platform export formats.
- Recovering data that today's app has already deleted.
- [Processing payments inside the app. 11.1 tracks payments; it does not take them.]
- [A native mobile app. The web app works on tablets and phones.]

**How to read the stories.** Each feature has three parts:

1. **Story:** what the feature does, told from the adviser's day.
2. **How the user does it:** the steps in the new app.
3. **What's improved:** the difference from today's Oriachad.

Some sections that change the data model (3.4) also have a **Today** part (how it works now) and a **The fix** part (the data change).

The Ministry digitisation-platform export formats for students and grades stay exactly as they are. The improvements are in how the files are checked and matched, not in the files themselves.

## Design principles

Every feature below follows the same eight rules.

1. **One path through the year.** The home page shows where the adviser is in the year and what comes next. Every feature is reachable from the menu, filtered by school type (primary, middle, secondary).
2. **Nothing is typed twice.** A result from one feature becomes a one-click action in the next. A diagnosed student becomes an interview, a group becomes a follow-up, and a council decision becomes next year's class.
3. **Check before saving.** Imports and scripts first show what they will do and every problem at once, then save everything or nothing.
4. **Explain every automatic result.** A proposal or diagnosis shows the rule, the threshold and the student's value.
5. **Nothing is lost.** Records with history (students, classes, interviews, follow-ups, councils) are archived, not deleted. A closed council is protected, and each script run is kept with its date.
6. **Built for the field.** Works on a tablet or phone during an interview, keeps interview notes when the network drops, and is Arabic RTL first.
7. **Official documents in one click.** Every document prints from one shared print layout, with the Ministry header filled from the school profile. It can be printed or saved as PDF from the browser, and reprinted later from the stored data.
8. **The admin knows how the app is used.** Usage, errors and feedback are visible, so the catalogue improves every year.

## Module 1 — Onboarding, accounts, school profile, school years

### 1.1 Sign-up and activation (التسجيل والتفعيل)

**Story.** Amina is a new adviser at a lycée in Oran. She signs up from her phone, gets a code by email to prove the address is hers, and uploads her attestation. A clear page tells her the account is under review and what to expect. Two days later she gets an Arabic email "تم تفعيل حسابك" with a sign-in link.

**How the user does it.**

1. Enter name, phone and email, and confirm the email with a 6-digit code.
2. Choose wilaya → commune → establishment, which shows the school type.
3. Upload the attestation (image or PDF), set a password, and submit.
4. Wait on the "قيد المراجعة" page, which shows the request status.

**What's improved.**

- The email is verified at sign-up (planned after release 6; see Roadmap).
- Status page plus Arabic emails, instead of a silent wait and a French email.
- The admin gets a queue with filters and bulk activation, and can give a rejection reason that is sent to the adviser.

### 1.2 Sign-in, session and password (الدخول وكلمة السر)

**Story.** Amina works all afternoon. Her session renews itself, and when it really expires she is sent to sign-in with "انتهت الجلسة" instead of seeing random errors.

**How the user does it.**

1. Sign in with email and password; "remember me" on a trusted device.
2. If she forgets her password, a code valid for 10 minutes is sent, with a resend timer and a limit of 5 attempts.

**What's improved.**

- Refresh tokens instead of a hard 5-hour expiry that left the app half-broken.
- Roles enforced (adviser vs admin), user endpoints protected, and no password hash ever returned.
- Every request is limited to the adviser's own data for the selected year, checked in one place. A changed id in a URL can't open another adviser's students or notes, even at the same school.
- Refresh tokens are rotated on use and revoked at sign-out; sign-up and code attempts are rate-limited.
- The secrets hard-coded today are replaced and the old values revoked at release.
- Uploads (attestations, photos, attachments) are limited by type and size.

### 1.3 Setup wizard (معالج الانطلاق)

**Story.** On first sign-in Amina sees a checklist: school profile → staff → students (the import also creates the classes) → class details (head teachers, breaks) → professors → year program. Each step links to its screen and ticks itself when done. She finishes in one morning without reading a manual.

**How the user does it.** She follows the checklist on the home page and can skip a step and come back later.

**What's improved.**

- Today a new account starts empty and nothing says what to do.
- Scripts no longer stop with "set the settings first": the checklist covers the settings, and each analysis's readiness check (Module 6) names any setting still missing and links to it.

### 1.4 School profile and staff (ملف المؤسسة والموظفون)

**Story.** Amina fills in the lycée's address, phone, stamp and logo once, and lists the director, the overseer and the supervisors for this year. Every document she prints now carries the right header and names.

**How the user does it.**

1. Settings → School profile: contacts, regime, logo, stamp image.
2. Staff tab: add people by role, valid for a school year.

**What's improved.**

- Document headers are filled automatically, not with ..........
- Staff are recorded per year, so old documents keep the right names.
- Each adviser keeps their own school profile and staff list, even when a colleague at the same school has one too.
- Phone and email are unique within each adviser's data, not across the whole database.
- Only admins can create or delete establishments.

### 1.5 School years and terms (السنوات والفصول)

**Story.** On 1 September the school year the admin has published becomes current by itself (until it is published, last year stays current). Amina gets a banner: "Start the new year: import this year's student list, review promotions, renew the program." Last year stays readable in archive mode.

**How the user does it.**

1. The admin publishes the year, the trimesters with exam dates, and the official holidays.
2. The adviser runs the **year rollover assistant**:
   1. import the new year's student list (2.2), which places students in their classes and creates the classes that don't exist yet
   2. review the proposed promotions (from council decisions and final averages)
   3. re-implement the permanent activity cards
   4. carry open follow-ups over
3. A year selector in the header opens any past year read-only.

**What's improved.**

- Today classes and enrolments already come from the new student file, but tasks and open follow-ups are restarted by hand each September.
- Holidays are known, so plans and "this week" lists skip them.

### 1.6 Subscription (الاشتراك)

**Story.** Amina's plan ends in June. Fifteen days before, she gets a reminder and sees the plan status on her profile. If it lapses, the app becomes read-only, not locked, so her data is safe.

**How the user does it.** Profile → Subscription: status, end date, renewal instructions.

**What's improved.** Plans are actually enforced and visible from launch. Today `PlanUser` exists but nothing reads it.

## Module 2 — School data: classes, students, professors, grades

### 2.1 Classes (الأقسام)

**Story.** Amina's lycée has 24 classes. She never types them: the yearly student import (2.2) creates each class from the students' level and stream. She picks a head teacher for each and sees the student count on every class card.

**How the user does it.**

1. Classes are created by the student import. "Add class" covers a class the file doesn't contain.
2. Open a class to set the head teacher and break slots on a weekly grid.
3. From a class: its students, grades, desires and class card.

**What's improved.**

- Kept from today: classes come from the student file, not from a form.
- Headcount and quick links on each class.
- Deleting a class with students asks first, or archives it.

### 2.2 Students (التلاميذ)

**Story.** Each September the director downloads the school's student list from the Ministry digitisation platform (الرقمنة) and gives the file to Amina. She drops it into Oriachad without changing anything. The app checks all 950 rows first:

- 948 rows are fine.
- One row has an unknown stream label.
- One row has an empty birth date.
- Two classes in the file don't exist yet (1AS7, 2AS5) and will be created.

She corrects the two rows and imports. The app reports "920 updated, 30 created, 2 classes created".

**How the user does it.**

1. Students → Import → drop the platform file. The format stays exactly the platform's export.
2. Review the check report: every problem with row, column and value, at once, plus the classes the import will create.
3. Fix the rows (in the file or with "map this label once"), or skip a row explicitly, then import. It is all or nothing: nothing is saved until every row is fixed or skipped, and skipped rows are listed in the import report.
4. Each student is placed in their class. If the class already exists, the student joins it; if not, the class is created from the student's level and stream.
5. Day to day, use the student list: change class, remove (شطب) and restore.

**What's improved.**

- Kept from today: one yearly file places every student and creates the missing classes.
- The check report lists the classes the import will create, so a renamed or misspelled stream label is caught before it makes a wrong class.
- Today the import stops at the first bad row and keeps the rows before it (half-imported lists).
- Now nothing is saved until the whole file is valid, and every error is shown in one go.
- **Label aliases.** When the platform renames a label (a stream, a schooling system), the adviser maps it once for their own imports and the import goes ahead. The mapping is sent to the admin, who can make it apply to every school (11.3).
- **Header check.** If the platform changes its export columns, the app says so clearly.
- **Archive, not delete.** History (grades, interviews) is never erased.

### 2.3 Professors (الأساتذة)

**Story.** Amina adds the 60 teachers from a simple Excel sheet, marks the subject coordinators, and links them to classes. During the council she sees each teacher's class averages in their subject.

**How the user does it.**

1. Professors → Import or Add: name, subject, coordinator flag. Phone and email are optional.
2. Assign classes per year, and set free slots on the weekly grid.

**What's improved.**

- Import, optional contacts, and an active-per-year flag.
- A per-professor view of results.

### 2.4 Grades (النتائج)

**Story.** After the first term, Amina imports the 24 class grade sheets exported from the digitisation platform, one after another. For 1AS3 the app shows a report:

- Two students could not be matched: a spelling difference and a homonym. She picks the right student for each from the class list, and the app remembers the choice for this school year.
- One subject header ("العلوم الفيزيائية والتكنولوجيا") has no matching subject. She links it to the right subject once for her own imports, and the link is suggested to the admin.

**How the user does it.**

1. Grades → year, term, class → Import the platform file. The format is unchanged: header on row 6, full name and birth date.
2. Check report: matched students, unmatched students (choose or skip), and ignored columns (link or ignore).
3. Confirm. Grades and the term average are saved in one transaction.
4. A completeness board shows which classes are done for the term.
5. "Validate the term" locks the grades, so saved analysis results and orientation drafts rest on final data. Live analyses always read the current grades. A saved result or draft made before the grades last changed shows "the data changed since this was made → regenerate"; closed councils are never touched.

**What's improved.**

- Today one unmatched student cancels the whole file and only the first one is named. Now all are listed and resolved in the screen.
- Today an unknown subject header silently drops its grades. Now it is reported and mapped once.
- Students are matched exactly first (normalised name + birth date). Any other match, even a single close one, is shown for the adviser to confirm; nothing but an exact match is applied without asking.
- A completeness board and term locking protect the analysis results.
- A spreadsheet-like grid for quick manual corrections.

## Module 3 — Planning: activity cards, year program, week program

### 3.1 Activity cards (البطاقات التقنية)

**Story.** Amina receives the Ministry-aligned reference cards for a lycée. She clones "حصة إعلامية حول الشعب" and adapts it to her school: adds a step "invite a former student", sets the audience and dates. When the admin improves the reference card, she gets "a newer version exists — reset to reference / keep mine".

**How the user does it.**

1. Cards → filter by area, month and school type → open, clone, or create.
2. The card editor has the fields of today plus a **steps editor**. Each step has a type:

   - manual (with notes and attachments)
   - open a screen
   - open an analysis (done when the adviser saves its result or finalizes its draft)
   - check (ticks itself when a condition is true, e.g. "term 1 grades complete")
   - download a file
   - deliver a lesson plan

   Steps can depend on each other. A step never runs anything itself: it links to the screen where the work is done, or checks that the work is there. Targets (screens, analyses, checks) are picked from a list, never typed.
3. Planning by real dates on the school calendar (start/end week), not "month + week number".

**What's improved.**

- Advisers can define steps on their own cards. Today user cards have no actions, so their tasks never finish.
- Clone and "reset to reference", plus a version notice for reference updates.
- Calendar dates that respect holidays.

### 3.2 Year program (البرنامج السنوي)

**Story.** On her first day Amina clicks "Build my year program". All reference cards for her school type are placed on a timeline from September to June. She drags the "orientation info session" two weeks later because of exams, and cancels one activity with a reason. All year, the timeline shows what is done, in progress and overdue.

**How the user does it.**

1. Year program → "Build from reference cards" (or pick cards).
2. Timeline view (months × weeks) or list view. Drag to reschedule.
3. Per task: start, postpone, pause, cancel (with reason), mark not completed.
4. A progress bar per area and per month feeds the term and annual reports.

**What's improved.**

- One click instead of discovering a hidden configuration modal.
- A timeline with drag-to-reschedule, instead of a flat list with fixed month and week.
- Every status that already exists in the code (pause, cancel, not completed) is usable.
- Overdue highlighting.

### 3.3 Week program (البرمجة الأسبوعية)

**Story.** Every Sunday morning Amina opens "This week". The tasks planned for the week are already on a week grid (days × morning/evening), placed in free slots that respect class breaks. She moves one session to Tuesday, adds a parents' meeting, and prints the week for the director.

**How the user does it.**

1. Week program → pick the week. "Auto" pre-fills the grid from the year program.
2. Drag tasks between slots, add custom items, print or export to calendar (ICS).
3. Tick an item as done from the grid; that records it in the journal (Module 4).

**What's improved.**

- "Auto" fills the week from the year program. Today the adviser picks every activity by hand.
- One program per week, with no duplicates.
- Doing a scheduled item updates the task and the journal.

### 3.4 Reference cards and the adviser's copies (البطاقة المرجعية ونسخة المستشار)

**Today.** An admin card (`AdminTechnicalCard`) is a template, and an adviser's card (`TechnicalCard`) is a copy of it. Once copied, nothing in the database links the copy back to its template; the only shared value is the card `code`. Copies are made at sign-up (only the cards whose school type matches exactly) or when the admin pushes a card (advisers who already have that code are skipped). What gets copied:


| Part of the card                                                                  | Today                                                                             |
| --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Title, code, category, time type, run month/week, tools, feedback, official texts | Copied as values                                                                  |
| Audiences, difficulties                                                           | Shared with the template                                                          |
| **Steps (actions)**                                                               | **Shared with the template**: the copy points to the admin's `Action` rows        |
| Objectives, human tools                                                           | New copies owned by the adviser (reused if one with the same text or name exists) |

The problems this causes:

- Admin improvements never reach existing advisers: editing the template changes only the template, and a push skips anyone who already has that code.
- Cards marked "all" school types are not copied at sign-up.
- Editing or deleting an admin step changes or breaks every adviser's tasks, because the steps are shared.
- Advisers can't edit their own steps, and cards they create have no steps at all.
- There is no "reset to reference" and no way to compare a copy with the latest template.

**Story.** In January the admin adds a step "present to the pedagogical council" to the reference card "Term 1 analysis" and publishes version 3. Amina gets a notice: "A newer version of تحليل نتائج الفصل الأول is available", with the admin's changelog. She has added her own step "meet the parents' association", so she keeps her copy and adds the new step by hand. Her colleague, who never changed the card, chooses "reset to reference" and gets version 3 in one click.

**How the user does it.**

1. On a card from the reference library, a badge shows its origin and version: "مرجعية v2", "معدّلة" (modified) or "خاصة" (own card).
2. When a newer version is published, the adviser sees a notice with the changelog and chooses: reset to reference, or keep mine. "Reset to reference" is always available.
3. Steps are edited inside the adviser's copy without affecting anyone else.
4. A card of their own can be built from scratch or by cloning any reference card.

**The fix.**

1. **Link the copy to its template.** Add `sourceAdminCardId` and `sourceVersion` to `TechnicalCard`, plus a `modified` flag set when the adviser edits the copy.
2. **Number the template versions.** Each publish raises the `AdminTechnicalCard` version number and records a changelog.
3. **Give each copy its own steps.** Copy the template's steps into adviser-owned `CardStep` rows (title, order, type, target, dependencies). Admin step edits then never break running tasks, and advisers can edit their own steps. When a task starts, it keeps its own copy of the card's steps, so later edits to the card don't change it.
4. **Notify on publish, never overwrite.** Every adviser whose copy is older gets a notice; nothing changes until they choose "reset to reference". A task keeps the steps it started with, so a reset applies only to tasks not yet started. Automatic updates, side-by-side comparison and picking individual changes are left out until the usage counters show advisers need them.
5. **Fix the sign-up and push rules.** Sign-up copies the cards of the adviser's school type **and** the cards marked "all". A push targets all, a school type, or selected advisers, and reports created / updated / notified / skipped.
6. **Use the link, not the code.** Matching goes through `sourceAdminCardId`; the code becomes a plain display value the admin can change safely.

**What's improved.**

- Reference improvements reach advisers every year, and only when they choose.
- Each adviser's steps are their own, so cards they create get real steps and an admin change can't break their tasks.
- The version notice and "reset" end copies drifting silently away from the reference.
- No missing "all" cards at sign-up, and a push report the admin can trust.
- The admin's usage dashboard (11.2) can count implementations per reference card and version.

## Module 4 — Today home, doing tasks, the activity journal

### 4.1 Today home (اليوم)

**Story.** When Amina opens the app at 8:00, she sees one page:

- 2 interviews planned today
- 3 tasks this week, 1 overdue
- 4 follow-ups with no interview for 3 weeks
- "Term 1 grades: 18/24 classes imported"
- a search box to find a student by name or digitisation ID

It replaces the separate "rapid access" page and the "this week" drop-down.

**How the user does it.** Open the app; every card on the page links to the action (start the interview, open the task, import the missing class).

**What's improved.** Today the landing page is the year-program list. The useful pieces are scattered (rapid access, the header drop-down) and nothing warns about overdue work.

### 4.2 Doing a task (تنفيذ المهام)

**Story.** Amina starts the task "Analysis of term 1 results". It shows four steps:

1. Check grades are complete: the app shows 24/24 ✓ and the step ticks itself.
2. Open the term-1 analysis: the results are on screen at once. She reviews them and clicks "Save result"; the step is done.
3. Act on the results: create a group for the struggling students.
4. Present to the director, which she marks done with a note and a photo of the meeting.

The task closes itself when the last step is done.

**How the user does it.**

1. Open a task → its steps, with their dependencies.
2. Each step says how it is done:
   - manual and screen steps have an explicit "done" button, with an optional note, date and attachment (opening a screen doesn't count as done);
   - analysis steps are done when the adviser saves the analysis result (or finalizes the draft, for orientation and councils);
   - check steps tick themselves when their condition is true.
3. Re-open a step at any time. Opening the analysis again shows the current data; saving again keeps the earlier saved results.

**What's improved.**

- Today clicking a step marks it finished even if nothing was done, and it can't be undone or re-run.
- A step never hides the work: every analysis has its own page, usable with or without a task.
- The saved result is what the journal and reports point to, so the figures shown to the director never change afterwards.
- Evidence (notes, photos, attendance) is stored and appears in reports.
- A task without steps can be finished directly, with feedback.

### 4.3 Activity journal (سجل النشاطات)

**Story.** Every step, interview, follow-up and information session Amina completes lands in her journal automatically. In the afternoon she adds two things that weren't planned: a call with a parent and an urgent meeting with a teacher. At the end of the month the journal produces the monthly report.

**How the user does it.**

1. Journal → day, week or month view; filter by type.
2. "Add activity": date, type, title, audience, number of beneficiaries, duration, notes.
3. Print: daily notebook, monthly report, term report, annual report (حصيلة سنوية).

**What's improved.**

- Manual entries, so the notebook reflects real work.
- One journal instead of two near-duplicate screens.
- Monthly and annual reports in the official format.
- Structured data (beneficiaries, duration) that feeds statistics.
- No broken "details" links.

## Module 5 — Guidance casework: interviews, follow-ups, groups, diagnosis catalogue

In Oriachad 2 these become one **case** workspace. A case (student or group) holds its diagnosis, its interviews in order, the supports used and its outcome.

### 5.1 Interviews (المقابلات)

**Story.** The term-1 analysis flags Yacine (2AS) for a sharp drop in maths. Amina clicks "plan interview" from the result. The interview is created with the diagnosis already filled (category and symptoms) and booked for Tuesday 10:00. On Tuesday, on her tablet, she opens it:

- The recommended supports for her and for Yacine, the required procedures and the guidance directions are listed.
- She ticks what she used and writes notes. If the network drops, the notes are kept offline.
- She closes with an outcome: "convene the parents". That creates a follow-up and a reminder.

**How the user does it.**

1. Create an interview from anywhere: a student, an analysis result, a follow-up, the Today page. Individual or group.
2. Plan the date and time; it appears on Today and in the week program.
3. Conduct: diagnosis → supports (previewed inline, PDF or video) → notes → attendance for groups.
4. Close with an outcome (resolved / continue / referred) and a next step.

**What's improved.**

- Interviews can be scheduled. Today "do interview" just stamps today's date.
- Automatic proposals from the analysis results. Today `automatic` exists in the code but nothing uses it.
- A structured outcome and next step, instead of free text only.
- Group attendance, offline notes, and per-year numbering (2026/015).
- Offline notes: the notes and ticked supports are saved on the device until they are sent, with a "not yet sent" marker. They are wiped at sign-out, and a resend can't create a duplicate. Grades entry is never offline.
- Confidential notes are hidden from exports unless chosen.
- Delete works and asks for confirmation.

### 5.2 Follow-ups (المتابعات)

**Story.** Yacine's follow-up page shows a timeline: diagnosis in November → interview 1 → parents' meeting → interview 2 → grades improving in term 2. Amina closes it with a summary "resolved". Another student's follow-up stays open and moves to next year automatically.

**How the user does it.**

1. Open a follow-up: timeline of interviews and notes, supports used, grade trend.
2. "New interview in this follow-up" from the timeline.
3. Close with a summary and outcome, or carry over to next year.

**What's improved.**

- A follow-up detail page. Today none exists, and the link to one is commented out.
- Delete works. Today it shows success but deletes nothing.
- Alerts for follow-ups with no interview for N days.
- Carried over in the year rollover.

### 5.3 Guidance groups (المجموعات الإرشادية)

**Story.** The analysis lists 14 students in 1AS with weak results in scientific subjects. Amina selects them and clicks "create group". The group "تقوية المواد العلمية" is ready for a group interview, and its page shows members, sessions and attendance.

**How the user does it.**

1. Create a group from a class, an analysis result, a diagnosis or a filtered list, or by picking students.
2. Group page: members, their cards, sessions with attendance, and the group's follow-up.

**What's improved.**

- One-click groups from analysis results. Today it is a manual multi-select over all students.
- Delete is implemented. Today it isn't.
- A group page instead of just a list.

### 5.4 Diagnosis catalogue (دليل التشخيص والسندات)

**Story.** When Amina picks the diagnosis "ضعف الدافعية" in an interview, she sees its symptoms. For each symptom she sees the supports for her and for the student, the required procedures and the guidance directions. She also keeps her own support (a local association's contact) and suggests it to the admin.

**How the user does it.**

1. The catalogue opens inside an interview or follow-up, with a search.
2. "My supports": private additions, plus a "suggest to admin" button.
3. A help page explains category → symptom → supports with examples.

**What's improved.**

- One name for the concept. Today the labels فئات التوجيه, التشخيص and جدول الإرشاد are used for the same idea.
- Inline preview of supports.
- Advisers can add their own supports.
- Interviews keep a snapshot of what was used, so later catalogue edits don't rewrite history.

## Module 6 — Orientation: desires, analysis, orientation, councils, review cards

All orientation work is grouped into one **Orientation centre** (مركز التوجيه), shown according to the school type. Every analysis page has the same three blocks: readiness (what's missing, with a link to fix it) → summary → details, each result with its "why" line. There is no Run button and no waiting: the page calculates from the current data when it opens.

The orientation workflows follow this order: stream fit (6.3) → educational organization (6.5) sets next year's classes per stream → stream distribution (6.4) fills them → class councils (6.6) use the applied distribution. These four are **drafts**: generate → review and edit → finalize. A draft made before its inputs changed (grades, wishes, an applied organization) shows "the data changed since this was made → regenerate".

The Orientation centre lists every analysis; each analysis can also be opened from its own menu entry, from a task step, or from a card.

Sections 6.1–6.7 describe what the adviser sees. The analyses section after 6.7 lists, per analysis, what changes underneath: the bugs fixed and the rules. Where an analysis has a 6.x screen, its story is told there only.

### 6.1 Student desires (الرغبات)

**Story.** Samir is the adviser at a middle school (متوسطة) in Oran. In January he collects the 4AM wish forms. In Oriachad 2 he opens the class grid. Each row is a student, each column a wish (1, 2, 3), and each cell a drop-down of the allowed streams. He fills 40 students in ten minutes and saves once. For another class he downloads a pre-filled Excel with drop-downs, has the head teacher fill it, and imports it.

**How the user does it.**

1. Orientation centre → Desires → class.
2. Grid entry with one save for the whole class, or Excel (export a class template → fill → import, checked before saving).
3. A completeness bar per class; wishes are validated (no duplicates, minimum count).
4. Optional: a printable wish form per student.

**What's improved.**

- Visible in the menu. Today the page is hidden.
- Import and export work. Today the buttons call endpoints that don't exist.
- One save per class instead of one request per wish.

### 6.2 Results analysis (تحليل النتائج: TCE003–005)

**Story.** After term 1 grades are validated, Amina opens "Term 1 analysis". The readiness block shows 24/24 classes complete, and the interactive dashboard is already on screen:

- establishment → level → class → student
- grade bands, gender split, subject comparison, struggling students

From the list of 37 students in difficulty she creates a guidance group, plans 5 interviews and generates review cards, all from the same screen. She clicks "Save result" and prints the official report for the director from it.

**How the user does it.**

1. Orientation centre → Term analysis → term. The readiness block lists anything missing.
2. Explore the dashboard. "Save result" keeps a dated copy for the report and the journal.
3. Print the report or export to Excel; act on any list: group, interviews, review cards.

**What's improved.**

- Its own page with a data check, always current. Today the analysis is only reachable as a hidden step inside a task, and missing grades silently lower the counts.
- An interactive dashboard plus the printed report.
- Results become actions.
- A term 3 / annual analysis and a year-over-year comparison are added.

### 6.3 Stream fit — pre-orientation (التوجيه المسبق: TCO001, TCO004)

**Story.** For each 4AM student the app proposes a stream from their wishes and their averages in each stream's key subjects. For Sara it shows why: "علوم وتكنولوجيا: guidance-group average 13.4 ≥ threshold 12 ✓; wish 1 ✓". Samir overrides one proposal with a reason, and the report shows the override. Amina uses the same analysis for her 1AS students at the lycée.

**How the user does it.**

1. Orientation centre → Stream fit (pre-orientation; T1, or T1+T2):
   1. settings (pre-filled, editable)
   2. readiness: grades ✓, wishes 38/40
   3. generate the draft
   4. results table
2. Click a student to see the rule, their value against the threshold, and the linked supports.
3. Override with a reason, compare with the previous draft, finalize, print the official minutes (محضر).
4. Go on to Stream distribution (6.4) for the allocation.

**What's improved.**

- Explainable results.
- Overrides with an audit trail.
- A diff between drafts ("12 students changed proposal").
- The settings pages are part of the flow instead of hidden URLs.
- The table-name collisions between scripts are fixed, so one script's results no longer overwrite another's.

### 6.4 Stream distribution (التوزيع على الشعب: TCO002–003)

**Story.** After the stream fit, Samir knows what each 4AM student wants and suits, but the places for next year allow only 5 science classes. He opens Stream distribution. The capacities are already filled from the educational organization (classes × max per class, minus expected repeaters). He generates a draft: each stream is filled in wish order, best stream average first; when a stream is full, the weakest admitted student moves to their next wish. Per stream he sees the capacity, the admitted students, the waiting list and the cut-off average. Walid's line reads "wish 1 علوم full (cut-off 13.2 > 12.8) → wish 2 آداب admitted". He tries 6 science classes, compares the two scenarios, keeps the first and applies it.

**How the user does it.**

1. Orientation centre → Stream distribution → T1, or T1+T2.
2. Readiness check: stream fit finalized ✓, educational organization applied ✓ (capacities), wishes complete (students without wishes are listed).
3. Simulate, compare scenarios, apply.
4. Lists per stream (oriented, waiting, repeating, leaving), override a placement with a reason, print the minutes.

**What's improved.**

- Correct allocation: when a stream is full, the weakest admitted student moves on. Today the strongest one is pushed out.
- Capacities come from the educational organization (6.5) instead of being typed twice.
- Visible cut-offs and a why line for every student.
- Scenarios before anything is saved.
- The applied distribution feeds the class council proposals (6.6).

### 6.5 Educational organization (التنظيم التربوي: TCO005–006)

**Story.** The director asks how many 2AS classes per stream are needed next year. Amina sets the max per class and the expected success rates; transfers in and out come from the student file. The app computes each stream's headcount and the classes needed. She tries a "what if" (max 38 students per group instead of 40) before saving, then prints the organization table.

**How the user does it.**

1. Orientation centre → Educational organization → term → settings (pass average, age and repeat limits, max per class, stream rates, success estimates).
2. Simulate, compare scenarios, apply, print.

**What's improved.**

- A simulation mode.
- Transfers in and out come from the student file (Module 2) instead of typed counts.
- Hidden settings are now in the flow.

### 6.6 Class councils (مجالس الأقسام: 4AM and 1AS)

**Story.** In June Samir opens "Class councils 4AM" (Amina does the same for 1AS at the lycée). The wizard prepares every student's annual average, wishes and a proposal. During each class council he shows that class's sheet on the projector, edits decisions live, and the teachers sign the per-class minutes. He closes the councils, and the decisions are locked. One appeal (طعن) comes in, is reviewed and accepted, and the change is traced. In September the decisions feed the promotion step of the year rollover.

**How the user does it.**

1. Orientation centre → Councils → level.
2. The wizard: prepare → study (per-class view) → close.
3. After closing: appeals (request → decision), parent letters, official report.
4. Re-open only with a reason, recorded in the history.

**What's improved.**

- Server-side protection. Today a re-run can wipe a closed council and all edited decisions.
- Per-class sheets and minutes, appeals, parent letters.
- Decisions flow to the student file and the next year.
- Every edit, close and re-open is kept as history.

### 6.7 Review cards (بطاقات المراجعة)

**Story.** Before the term-2 exams, Amina generates review plans for the 37 struggling students in one batch. Each student gets a weekly timetable: more minutes for weak subjects with high coefficients, in slots that fit their free time. After term 2 the app shows that 24 of them improved.

**How the user does it.**

1. Orientation centre → Review cards → one student or a list (class, group, analysis result).
2. Enter free time per day → the weekly timetable is generated → adjust by dragging → print one PDF per student.
3. The impact view compares results before and after.

**What's improved.**

- In the menu. Today the page is hidden.
- Batch generation.
- A day-by-day timetable, instead of minutes per subject only.
- Clear messages when grades or the exam date are missing.
- Impact is measured.

## Module 6 (analyses) — The analyses behind the Orientation centre

Oriachad 2 keeps today's 12 working scripts (the 13th, the `DepartmentalCouncilLYC` placeholder, is removed), reorganised into 7 parameterised **analyses**, each with its own page, a readiness check, explained results and saved results. There is no generic script engine: each analysis is an ordinary feature module. The old codes (TCE002, TCO001…) are kept as names, so advisers and reference cards recognise them.


| Today's code               | Oriachad 2 analysis                                      | Options                          | School type       |
| -------------------------- | -------------------------------------------------------- | -------------------------------- | ----------------- |
| TCE002                     | Past schooling (الماضي الدراسي)             | previous year                    | middle, secondary |
| TCE003, TCE004, new TCE005 | Term analysis (تحليل النتائج)                | term 1, term 2, term 3 or annual | all               |
| TCG001                     | Guidance pathway (مسار المتابعة)             | none, always on the pages        | all               |
| TCO001, TCO004             | Stream fit (التوجيه المسبق)                 | T1, or T1+T2                     | 4AM, 1AS          |
| TCO002, TCO003             | Stream distribution (التوزيع على الشعب)   | T1, or T1+T2                     | 4AM, 1AS          |
| TCO005, TCO006             | Educational organization (التنظيم التربوي) | T1, or T1+T2                     | middle, secondary |
| TCO013, TCO014             | Class councils (مجالس الأقسام)               | 4AM or 1AS                       | middle, secondary |

The `DepartmentalCouncilLYC` placeholder is removed; its settings check becomes step 1 of the 1AS council. Today the Ministry titles "pre-orientation" (التوجيه المسبق) and "progressive orientation" (التوجيه التدريجي) do not line up with the script codes; which title belongs to which algorithm is confirmed with the domain experts before release.

### How every analysis works (load → calculate → show)

**Story.** Amina opens Orientation centre → "Term analysis" and picks term 1. The page opens with its readiness block:

- grades 24/24 classes ✓
- 3 students have a missing Physics mark ⚠ → see the list
- the conditions are set ✓

Below it, the summary ("945 students, 37 diagnosed") and the details are already there. She fixes the missing Physics mark in the grade grid, comes back, and the numbers have updated. She clicks "Save result"; the saved copy, dated, is what her report and journal show.

**How the user does it.**

1. Pick an analysis, a term and a level. Read the readiness block; each problem links to the screen that fixes it.
2. Read the results. Each result has a "why" line: the value, the rule and the threshold.
3. Live analyses (past schooling, term analysis): "Save result" keeps a dated copy. Drafts (stream fit, organization, distribution, councils): generate → edit → finalize.

**Two kinds of analysis.**

| Kind | Analyses | What is stored | Out of date? |
| --- | --- | --- | --- |
| Live | Past schooling, term analysis, guidance pathway | Nothing until the adviser saves a result; each saved result is a dated copy (summary + findings) | Never: the page always reads the current data. A saved result made before the grades last changed shows a notice |
| Draft | Stream fit, educational organization, stream distribution, class councils | The draft with its status (draft / final), when and by whom it was generated | When its inputs changed after it was generated: "the data changed since this was made → regenerate" |

**How it is built.** Each analysis is a plain feature module with the same three parts:

1. a **pure calculation function** in the shared package (data in → results, findings and warnings out; no database, no current user, no "today"), unit-tested against the golden fixture school;
2. a **service** that loads the data in a few queries and calls the calculation;
3. a **page** with the readiness, summary and details blocks.

**Past years are history only.** Opening a past year shows what was saved that year (saved results and finalized drafts) and nothing else: no recalculation, no saving, no regenerating. So rules and the diagnosis catalogue are never needed for a past year, and each saved finding keeps its own copy of the diagnosis name and category, as interviews already do. Analyses of the current year may still read last year's data as an input (past schooling, year-over-year comparison, rollover); a student with no data last year shows "no data", never 0. Saved results hold only marks, findings and diagnoses, never sensitive data, so the yearly purge (decision 0.6) does not touch them.

Its rules live in its own small rule table, scoped by school type and level. There is no registry of scripts, no run queue and no run status. If one analysis proves too slow for a large school, that analysis alone moves to a background job.

**What's improved.**

- Open any time, always current. Today scripts run only as a hidden task step and can't be re-run.
- Readiness checks. Today scripts run on missing data and give wrong but believable results.
- No waiting and nothing to go stale: results are calculated when the page opens, in a few hundred milliseconds for one school.
- **Missing data is never counted as 0.** A missing mark makes the student "incomplete" for that stream, and the result says so.
- **Repeats are imported** from the grade sheet's "الإعادة" column, and **age is taken at the official reference date**, not on the day the page is opened.
- **An analysis only proposes.** Groups, interviews and review cards are created when the adviser accepts a proposal. Regenerating a draft never touches what the adviser already created; those keep a link to the saved result or draft they came from.

### Past schooling (الماضي الدراسي)

**Story.** In September, before any grades exist, Amina opens "Past schooling". It reads last year's results and lists the 2AS and 3AS students and classes that start the year weak in Arabic, French and Maths. 14 students are proposed as a group "دعم المواد الأساسية", and she plans their first interviews from the list.

**How the user does it.** Orientation centre → Past schooling. The readiness block shows the previous year and how many students have last-year data. Results are grouped by diagnosis (with its supports), then listed per student, class, level, stream, subject and professor, each with its why line; a proposed group or an interview is one click away.

**What's improved.**

- Student, class, level and stream diagnoses work. Today a wrong parameter stops most of them from firing.
- Professor diagnoses use each professor's own classes.
- New students without last-year data are shown as "no data", not as an average of 0.
- One group per group rule; today several rules overwrite each other in one group.
- **Conditions are average bands, linked to diagnoses.** The admin writes conditions such as `10 < MATH ≤ 14 OR 10 < AR ≤ 14` (any subject or the general average, either bound optional, combined with AND or OR) and attaches each rule to an entry of the diagnosis catalogue, from that diagnosis's page. A match shows that diagnosis with its supports and procedures, and can become a group or an interview with the diagnosis already filled in. A missing mark makes a condition "no data", never 0.
- Class, level and stream results use this year's classes, the ones the adviser works with now.

### Term analysis — TCE003, TCE004, new TCE005 (تحليل النتائج)

**Story.** After each term Amina opens one analysis and picks the term. Term 2 shows each student's T1 → T2 progress, with arrows. At year end she opens the annual version, which today doesn't exist, for her yearly report. The director gets the same official report as today, and she explores the numbers on screen from the school down to one student.

**How the user does it.** Orientation centre → Term analysis → term (1, 2, 3 or annual) → readiness → dashboard → save result → report. From any list she can create a group, plan interviews or generate review cards.

**What's improved.**

- One analysis for all terms instead of separate copied scripts.
- Term 2 no longer silently depends on term 1 having been run; it reads term 1 straight from the grades.
- Mark comparison with last year. Today each subject shows 0% or 100%.
- An interactive dashboard on top of the printed report.

### Guidance pathway — TCG001 (مسار المتابعة والمقابلات)

**Story.** On every student, class and school page, Amina sees how many interviews and follow-ups were done, by diagnosis and symptom, and how many are resolved. Nothing has to be run.

**How the user does it.** Nothing to do: the section is always on the pages, with a monthly trend.

**What's improved.**

- No meaningless "run" step. Today running TCG001 only unlocks its report.
- Database totals instead of loops, so pages stay fast in large schools.
- Outcomes (resolved, ongoing) once interviews have structured outcomes.

### Stream fit — TCO001, TCO004 (التوجيه المسبق)

Screen and story: see 6.3. Underneath, each student gets every stream's average from its key subjects and coefficients, the wish order and the rank among their streams; results are kept per student, class, level, stream, subject and school.

**What's improved.**

- No crash when the admin adds a school-level rule. Today that crashes the run.
- Rules no longer fail silently for larger record ids.
- Level results are filed as level results (today they are saved as class results).
- Subject "between" rules work.
- Students without wishes are listed instead of silently skipped.
- One analysis with a term setting instead of two copied scripts.

### Stream distribution — TCO002, TCO003 (التوزيع على الشعب)

Screen and story: see 6.4.

**What's improved.**

- **Correct allocation.** Today, when a stream is full, the queue removes the **strongest** admitted student instead of the weakest.
- Repeating and leaving students are kept apart, and a repeater is never also oriented.
- No crash when a capacity is 0.
- Diagnoses are saved only when their rule matches; today every student gets every diagnosis.
- Settings clearly say whether they apply to the current stream or the target stream.
- A simulation mode and visible cut-offs.

### Educational organization — TCO005, TCO006 (التنظيم التربوي)

Screen and story: see 6.5. Underneath, per level and stream, the analysis counts students passing, repeating and leaving, arrivals from other schools and students moving up from the level below, then gives the next-year headcount and the number of classes needed.

**What's improved.**

- **Students moving up from the level below are counted.** Today they are lost, so next-year stream headcounts are too low.
- Stream rates are applied to the right target stream; today every target gets the same number.
- Diagnoses are actually produced; today the rules are loaded but never checked.
- No crash when the max per class is 0.
- Term 1 and term 2 results stop overwriting each other; today TCO006 writes into one of TCO005's tables.

### Class councils — TCO013 (4AM) and TCO014 (1AS) (مجالس الأقسام)

Screen and story: see 6.6. Underneath, the proposal for each student (stream, repetition or vocational path) uses the stream averages and the stream capacities from the applied distribution, not just the general average.

**What's improved.**

- **A closed council is protected on the server.** Today a re-run can wipe it and every edited decision.
- Proposals respect capacity and stream averages.
- No arbitrary fallback to "the first stream in the list".
- Clear setting names: today the pass average is stored in a field called "success percentage".
- History of edits, plus per-class minutes, appeals and parent letters.
- One council module for both levels instead of two copies.

## Module 7 — Student 360 and follow-up cards

### 7.1 Student 360 (ملف التلميذ الشامل)

**Story.** A father comes to ask about his daughter. Amina types her name on the Today page and opens one page with tabs:

- identity and family (orphan, needs, health)
- grades by term as a chart
- wishes
- analysis diagnostics
- interviews and follow-ups
- review card
- council decision
- university or vocational proposals

She prints a summary for the father in one click.

**How the user does it.** Search a student anywhere → Student 360 → tabs → print or export.

**What's improved.** Today this information is spread over the student form, the student card (diagnostics only), interviews, desires and councils. The guardian card exists in the API but has no data or page. Now one page shows everything, with a printable summary.

### 7.2 Follow-up cards (بطاقات المتابعة: class, level, stream, subject, school)

**Story.** Before the class council, Amina opens the 1AS2 class card. It compares the class with the level and the school, term 1 against term 2. A section that is still empty says "Run the term-2 analysis to fill this", with the button. She prints the card for the council file.

**How the user does it.** Cards → target (class, level, stream, subject, school) → sections from each analysis → compare → print.

**What's improved.**

- Empty sections say what fills them and link to it. Today they show only "لا توجد اي بيانات".
- Comparison widgets.
- PDF print.
- Council decisions included.

## Module 8 — Information sessions and lesson plans

### 8.1 Lesson plans library (المذكرات التربوية)

**Story.** Amina finds the admin's lesson plan "التعريف بالشعب التكنولوجية" in her library from day one. She clones it, adds a local video and a slide about her lycée's results, and saves it as her own.

**How the user does it.** Library → curriculum → courses → lesson plans → view (inline PDF and video preview) → clone or create, in the same rich editor the admin uses.

**What's improved.**

- Advisers can write and clone lesson plans. Today they can only view and delete.
- The default plans arrive at sign-up, like the activity cards. Today the admin must push them. Version notices for lesson plans wait until they have proven useful on cards (3.4).
- Inline previews.

### 8.2 Delivering a session (تنشيط حصة إعلامية)

**Story.** On Tuesday Amina delivers the session to 1AS1 and 1AS3. She opens it from the week grid, presents it, and records the delivery: classes, date, 72 students present, 50 minutes, a photo. The year program shows that 4 of the 6 classes have received it so far.

**How the user does it.** From the task or the week grid → "Deliver" → present → record classes, attendance, duration, notes → done. This goes into the journal and statistics.

**What's improved.** Today finishing the step only records "lessonPlan". Now each delivery is recorded with its classes and attendance, so coverage per class is known.

## Module 9 — Post-school orientation: university and vocational

### 9.1 University proposals (التسجيلات الجامعية)

**Story.** In May a 3AS student, Nour, asks which university programmes she can get. Amina opens Nour's proposals:

- They are marked "تقدير مبني على معدل الفصل الثاني: 14.20" (an estimate based on her term-2 average).
- They are sorted by margin over the threshold.
- Programmes she misses by less than 0.5 point are shown separately.

She types an expected BAC average of 13.5 to see what changes. Nour leaves with a printed list of her top 10 choices. In July, after the BAC, Amina enters the real average and the list updates.

**How the user does it.** Post-school → University → student (or a whole class) → estimate source (term average, expected BAC or real BAC) → results → shortlist → print.

**What's improved.**

- In the menu. Today the page is hidden.
- The estimate is labelled, and real or expected BAC marks can be used.
- Margins and near misses are shown. Today it is pass/fail only.
- Class reports.
- The catalogue is imported yearly from the official guide (admin), with one version per year.

### 9.2 Vocational training proposals (التكوين المهني)

**Story.** A 4AM student whose council proposed "التكوين المهني" visits Samir with his mother. Samir opens the student's proposals. They are filtered to the current session, his level, his wilaya and nearby wilayas, and his vocational wish (كهرباء المباني) is pre-selected. Samir prints the sheet with the institutions, dates and diploma.

**How the user does it.** Post-school → Vocational → any student (4AM, 1AS, repeaters, dropouts) → filters (wilaya, mode, branch, open sessions) → print.

**What's improved.**

- Every level can be picked.
- Filters by wilaya, mode and branch.
- Expired sessions are hidden.
- Pre-filled from the wishes and the council decision.

## Module 10 — Documents, reports, statistics

### 10.1 Documents centre (مركز الوثائق)

**Story.** At the end of term 1 the directorate asks for the term report, the orientation minutes and the student statistics. Amina opens the Documents centre, filters "Term 1", and prints the three documents, saving them as PDF from the browser. They carry the right wilaya directorate, the lycée's name and stamp, and her name. A week later she reprints the same term report from the saved term-1 result.

**How the user does it.** Documents → category (programs, reports, minutes, statistics, student documents) → period and class → preview → print (or save as PDF) or export to Excel. Any document can be printed again from the stored data, saved results and finalized drafts.

**What's improved.**

- Headers are filled from the school profile. Today several still show ...........
- One shared print layout (Arabic RTL, A4, Ministry header) for every document, instead of a different print style on each screen.
- One place for all documents, instead of print buttons scattered over many screens.
- Past documents can be reprinted from saved results and data.

### 10.2 Statistics (الإحصائيات)

**Story.** The director asks how many orphan students and students with chronic illness the school has, and how that compares with last year. Amina opens Statistics and sees charts with this year next to last year, then exports them.

**How the user does it.** Statistics → students (main, breaks, illnesses, needs, orphans) or professors (main, breaks, coordinators), or activity statistics → chart or table → export.

**What's improved.**

- Charts and year comparison, instead of flat lists.
- New activity statistics (sessions delivered, interviews, beneficiaries) from the journal.

## Module 11 — Admin console

### 11.1 Members and subscriptions (المشتركون)

**Story.** Every morning the platform admin, Karim, opens the queue: 6 pending sign-ups. He checks each attestation inline, activates 5 in one action, and rejects one with a reason. The adviser receives the reason by email. He also sees the subscriptions expiring this month.

**How the user does it.** Members → filters (pending, active, expiring, expired) → view the attestation → activate or reject (single or bulk) → plans and payments.

**What's improved.**

- Filters and bulk actions.
- Rejection reasons.
- Subscription tracking and enforcement.
- An audit log of admin actions.

### 11.2 Reference cards and steps (البطاقات المرجعية والخطوات)

**Story.** Karim improves the reference card "Term 1 analysis" by adding a step "present to the pedagogical council". He previews it as an adviser would see it, publishes version 3 with a changelog to all secondary schools, and the push report shows 412 advisers notified. The usage dashboard tells him this card is finished by 81% of advisers, while "parents' day" stalls at step 2.

**How the user does it.** Reference cards → edit → steps (screen and analysis chosen from lists, validated) → preview → publish version (target: all, a school type, or selected users) → usage dashboard.

**What's improved.**

- Pick lists replace the free-text page keys that create dead buttons.
- Versioned publishing with a report.
- Preview and sandbox.
- Usage analytics.
- Clear menu labels. Today two entries have the same name.

### 11.3 Orientation settings and catalogues (إعدادات التوجيه والفهارس)

**Story.** Each spring Karim updates the conditions for each analysis (TCE002–004), the pre-orientation conditions and the diagnosis catalogue. He imports the new university guide and vocational offers from Excel, and adds two aliases because the digitisation platform renamed a stream. Every page is in one "Settings" menu, with nothing hidden.

**How the user does it.** Settings → analyses and orientation conditions, diagnosis catalogue, label aliases (import), university and vocational catalogues (yearly import), years and terms with holidays, lesson-plan library.

**What's improved.**

- Every settings page is in the menu. Today TCE003/004 and the admin lesson plans are missing from it.
- Yearly catalogue imports instead of hand entry.
- An alias table that keeps the digitisation-platform imports working when labels change.

## Module 12 — Communication and help

### 12.1 Announcements (الإعلانات)

**Story.** Karim announces "New: class councils module" to middle and secondary schools for one week. Amina sees it once, clicks "show me", lands on the feature, and isn't shown the announcement again.

**How the user does it.** Admin: create → audience (school type, wilaya) → start and end dates → publish. Adviser: a notification bell with an announcement history.

**What's improved.**

- Shown once per user. Today the pop-up comes back every time the app is opened or refreshed.
- Several announcements at once, targeted and scheduled.

### 12.2 Support and feedback (الدعم والملاحظات)

**Story.** An import fails strangely. Amina clicks "report a problem". The app attaches the page, the time and a screenshot. Karim answers in the ticket the same day, and Amina sees the reply in the app.

**How the user does it.** "?" button → help article for this page, or a ticket (bug, idea, question) → status and replies in "My tickets".

**What's improved.** Two-way tickets with status and attachments. Today feedback is a one-way rating and message.

### 12.3 Help centre and public site (مركز المساعدة)

**Story.** A new adviser watches a 2-minute video on "importing grades from the digitisation platform" and searches the FAQ for "طعن". The public site explains the features to school directors and shows the subscription offers.

**How the user does it.** Help centre: search, articles per feature (based on the feature guide), videos. Public site: features, offers, sign-up.

**What's improved.**

- A help centre with contextual "?" links.
- An "about" page with the version and changelog. Today that menu item is a dead `#` link.

## Alternatives considered

| Decision | Chosen | Rejected | Why rejected |
| --- | --- | --- | --- |
| Platform | A new app, written from scratch, reusing today's ideas and fixes but none of its code | Evolve today's code base in place | Today's code has no migrations, no tests, hard-coded secrets, about 6,000 duplicated script lines and the same bugs in pairs. Fixing it in place means migrating a schema built by `ddl-auto=update` and keeping the old screens alive beside the new ones. A clean build lets security, ownership, imports and the analyses be designed once. [Add cost or time estimate if you have one.] |
| Stack | TypeScript everywhere: Next.js (web), NestJS (API), PostgreSQL + Drizzle, pg-boss jobs [confirm] | (a) Spring Boot + MySQL + Next.js, as today. (b) Spring Boot + PostgreSQL + Next.js. | (a) MySQL has no transactional migrations and a weaker fit for the job queue and stored explanations. (b) Kept as the fallback if the backend team is much stronger in Java; it loses the validation rules shared between the import screens and the server. |
| Old data | Start fresh: advisers re-import the Ministry files | One-time migration from today's database | Today's data carries the bugs being fixed (wrong diagnoses, overwritten groups, collided TCO tables, half-saved imports). The Ministry files rebuild students, classes and grades in minutes; a migration tool would cost more than it saves. |
| Switch-over | Everyone moves at the start of a school year (September) | Release module by module while advisers use both apps | Two apps at once means two sets of students and grades to keep in step. A September start matches the yearly student import that rebuilds the data anyway. |
| Adviser card steps (3.4) | Each copy owns its steps; a new template version brings a notice and "reset to reference" | (a) Shared steps. (b) Store only the adviser's changes on top of the template. (c) Automatic updates with side-by-side compare and picking changes. | (a) An admin edit breaks every running task. (b) Every card read must combine template and changes. (c) Costly; added later only if the usage counters show the need. |
| Analyses (Module 6) | 7 parameterised analyses, each a plain feature module (pure calculation + service + page) with its own small rule table | (a) One analysis per old script code. (b) A generic analysis engine: registry, run queue, run status, one shared condition table. | (a) Today's copied scripts (TCE003/TCE004, TCO001/TCO004, TCO002/TCO003, TCO005/TCO006) carry the same bugs twice. (b) Harder to read and to explain to advisers ("run", "stale", "queued") for no gain at one-school scale; it was built in phase 1 and removed before any analysis used it. The old codes stay as names only. |
| Running analyses | Calculated when the page opens; live analyses store a result only when the adviser saves it; orientation work is a draft (generate → edit → finalize) | (a) Background runs from a queue with progress and run history. (b) An external message broker. | (a) One school's grades take milliseconds to process, so a queue adds waiting, an "out of date" state and failure modes without benefit; a single slow analysis can still move to a background job. (b) Another service to run and monitor. |
| Documents | Browser printing from one shared print layout, headers filled from the school profile | Server-side PDF from templates, with a per-year archive of every file | Server-side Arabic RTL templates for every document are a large, risky workstream, and an archive adds storage and retention rules. Saved results and finalized drafts already let any document be reprinted. |
| Offline | Interview notes only (5.1) | Full offline mode; no offline | Full offline is costly and conflicts with term locking; none loses notes when the network drops. |
| Student matching | Normalised name + birth date | Wait for a digitisation ID in grade sheets | The platform does not export the ID today (open question). Matching is needed now. |
| Deleting | Archive only records with history | Archive everything; real delete everywhere | Archiving everything breaks unique rules and keeps sensitive data forever; real delete loses student history. |
| Imports | All-or-nothing commit; rows the adviser explicitly skips are listed in the import report | Saved import draft that commits accepted rows and keeps a pending list | The draft needs staging tables and a draft lifecycle, and every readiness check would have to treat pending rows as missing data. Explicit skips already cover the cases the platform files produce. |

## Technical foundation

Oriachad 2 is a new app, written from scratch on a modern, strictly-typed stack. Nothing from today's code base is reused. Phase 1 (Foundations) has fully delivered the core infrastructure:

**Stack:**

| Layer | Choice | Implemented in Phase 1 |
| --- | --- | --- |
| Monorepo | pnpm workspace + Turborepo | `apps/web`, `apps/api`, `packages/shared`, `packages/fixtures` |
| Language | TypeScript in strict mode everywhere | Strict tsconfig with no implicit any; typechecks green across all packages |
| Web | Next.js (App Router), React, Tailwind (RTL) | RTL responsive shell, drawer for mobile/tablet, role- and school-type menu |
| API | NestJS | Global default-deny access guards, route audit test, structured app error filter |
| Database | PostgreSQL + Drizzle ORM | Versioned SQL migrations from day one; snake_case casing |
| Jobs | pg-boss 10 | Background queue in PostgreSQL for mail, notifications and scheduled jobs; worker auto-recovery on restart |
| Validation | Zod schemas in `@oriachad/shared` | Shared schemas used across web forms and API pipes |
| Excel | ExcelJS | Cell text flattening, formula/richText handling, merged cell resolution |
| Tests | Vitest + Playwright | Unit tests, e2e test suite, test harness with isolation tests |
| Fixtures | `@oriachad/fixtures` | Golden fixture school (60 students, known grades, known edge cases) |

**Core Architectural Pillars:**

1. **Authentication & Session Management:**
   - Sign-in with rotating HTTP-only refresh tokens and short-lived access cookies (`oa_rt`, `oa_at`).
   - 30-second reuse grace window protects against concurrent tab races without sacrificing replay detection.
   - Global CSRF protection on all state-changing requests via `x-oriachad: 1` custom header.
   - Rate limiting via NestJS Throttler on auth endpoints and password resets.

2. **Access Control & Multi-Tenancy Scope:**
   - Default-deny architecture enforced by `route-audit.test.ts` (every endpoint must declare `@Public()`, `@Roles()`, or `@AdviserScoped()`).
   - Ownership isolation: `@AdviserScoped()` ensures queries are automatically constrained to `adviserId` and the active `schoolYearId`.
   - Access to other advisers' data returns HTTP 404 (never 403), preventing existence leaks.
   - Read-only enforcement for past school years (blocks mutations with `YEAR_READ_ONLY`).

3. **File Storage & Security:**
   - File uploads with real MIME signature sniffing (PDF, PNG, JPEG, XLSX via ZIP magic bytes) that ignores client-declared content-type headers.
   - Strict size limits (`MAX_UPLOAD_BYTES`, default 10MB) and per-kind type whitelisting.
   - Files are stored using UUIDs under date-based paths; client original filenames are never placed on disk.

4. **Import Pipeline:**
   - Synchronous header detection with Arabic normalisation (`locateHeader`) scanning the first 15 rows.
   - Full-file validation reporting all row issues at once (`checkRows`), allowing explicit row skipping (`skipRows`).
   - All-or-nothing atomic transactional commit recorded in `import_batches`.
   - Normalised label alias system (`label_aliases`) with adviser-specific overrides and admin global promotion.

5. **Job Queue:**
   - pg-boss queue for mail, notifications and scheduled jobs, with recovery on restart.
   - The phase-1 run store (`runs` table, analysis registry, `run.execute` worker) is removed: analyses are plain feature modules that calculate on request (see Module 6, "How every analysis works").

6. **Print Engine:**
   - Shared A4 RTL print layout (`PrintLayout`, `print.css`) featuring official Algerian Ministry header formatting, repeat table headers across pages (`thead { display: table-header-group }`), and automatic shell/button hiding in `@media print`.

7. **Telemetry & Error Tracking:**
   - Anonymised usage counter events (`usage_events`) for product insights.
   - Error logging (`error_events`) capturing 5xx exceptions and web client crashes with request ID correlation.
   - Zero-leak guarantee: request bodies, authorization headers, and cookies are never stored in error logs.

---

## Roadmap and switch-over

Oriachad 2 is built as a new app and replaces today's Oriachad at the start of a school year. Today's app is frozen during the build and stays read-only for past years after the switch. Advisers start with empty data and rebuild it from the Ministry files in the setup wizard.

The releases follow the school calendar: each feature is live before the month advisers first need it.

| Release | Live by | Delivers | Gate |
| --- | --- | --- | --- |
| 1 — Foundations | (completed) | Monorepo, CI, environments, database and migrations, auth, roles and ownership, app shell (RTL, menu by school type), print layout, job queue, import pipeline, usage counters, golden fixture school | All security and isolation tests green; golden fixtures pass |
| 2 — Launch | September [year] | Sign-up and admin queue, subscription, school years, school profile and staff, students, classes, professors, grades with term lock, reference and adviser cards, year and week program, tasks, journal, Today, setup wizard, diagnosis catalogue, interviews, follow-ups, groups | Pilot advisers complete setup on real Ministry sample files; [no open security issue] |
| 3 — Term analysis | Before term 1 ends (December) | Rules, calculators, readiness checks, saved results, Orientation centre, term analysis, guidance pathway, results → actions; Should: follow-up cards, Student 360, review cards | [Term analysis saved by X% of advisers before term 2] |
| 4 — Orientation | January–February | Desires, stream configs, stream fit, educational organization, stream distribution | Every analysis matches the expected results on the fixture school |
| 5 — Councils and post-school | May | Class councils, year rollover (needed in the second September), university and vocational proposals | — |
| 6 — Outputs and content | During the first year | Documents centre, statistics, admin usage dashboard, lesson plans and delivery, announcements, tickets, help centre and public site | — |

The roadmap diagram is also online: https://claude.ai/artifact/RFWKNc5cjwYxqRKnwiwPad [update it to the new releases]

The detailed, ordered task list is in `Oriachad2-subtasks.md`.

### Switch-over

- No data is moved from today's app. In September each adviser signs up (or is re-activated), then follows the setup wizard: school profile → staff → student import → class details → professors → year program.
- Reference cards, the diagnosis catalogue, stream configs, analysis conditions and the university and vocational catalogues are entered by the admin before launch [from today's admin data, re-entered or imported from an export of it].
- Today's app is frozen: no changes until the switch. After the switch it stays available read-only for past years, then is shut down after [period].
- A pilot group of advisers uses the launch release on the previous year's files during the spring and summer before launch.
- Releases after launch avoid the term-end import weeks and June councils.

### Feature priorities

Must = needed for the release to ship. Should = planned in the release, and moved to the next one if time runs out. Later = after release 6.

| Features | Priority | Release |
| --- | --- | --- |
| Security, roles and ownership (1.2); import pipeline; job queue; print layout; usage counters | Must | 1 |
| 1.1 sign-up; 1.3 setup wizard; 1.4 school profile and staff; 1.5 school years and terms; 1.6 subscription enforcement; 2.1–2.4 classes, students, professors, grades with term lock | Must | 2 |
| 3.1–3.3 cards and programs; 3.4 adviser-owned card steps; 4.1–4.3 Today, tasks, journal; 5.1–5.4 case workspace; 11.1 members queue | Must | 2 |
| 3.4 version notice and reset to reference; 5.1 offline interview notes; past schooling (TCE002) | Should | 2 |
| Orientation centre; term analysis (6.2); guidance pathway | Must | 3 |
| 6.7 review cards; 7.1–7.2 Student 360 and follow-up cards | Should | 3 |
| 6.1 desires; 6.3–6.5 stream fit, educational organization, stream distribution | Must | 4 |
| 6.6 class councils; 1.5 year rollover assistant | Must | 5 |
| 9.1–9.2 post-school | Should | 5 |
| 10.1–10.2 documents centre and statistics; 11.2–11.3 admin usage dashboard and settings; 8.1–8.2 lesson plans; 12.1–12.3 communication and help | Should | 6 |
| Offline mode beyond interview notes; email verification at sign-up | Later | 6+ |

## Open questions

- [ ] Dates and team size for each release, and which September is the launch.
- [ ] Confirm the stack (TypeScript + PostgreSQL), or keep Spring Boot for the API.
- [ ] Allow one security-only patch to today's frozen app before the switch?
- [ ] How long does today's app stay read-only after the switch?
- [ ] Will the Ministry digitisation platform offer an export with the digitisation ID in grade sheets? That would remove name matching.
- [ ] Which pre-orientation and progressive-orientation titles map to which algorithm (TCO001–004)? To confirm with the domain experts.

**Decided** (see `Oriachad2-phase0-decisions.md`): 4AM stream capacities are typed by the adviser; primary advisers get the shared modules, term analysis and guidance pathway; sensitive data is purged one school year after a student leaves; subscription enforcement ships at launch; no data is migrated; today's app is frozen; the switch happens in September.

## Appendix — Today's script bugs, as acceptance tests

Oriachad 2 does not reuse today's scripts, so these bugs are not fixed in place. Each one becomes a golden test on a small fixture school (2 levels, 4 classes, 60 students, known grades and wishes) that the new analyses must pass. Source: `oriachad/docs/scripts/`.

| # | Old script | Defect in today's app | The new analysis must |
| --- | --- | --- | --- |
| 1 | TCE002 | Passes the year id where the adviser id is expected | Produce student, class, level and stream diagnoses from last year's results |
| 2 | TCE002 | Professor rule uses the whole subject's average | Use each professor's own classes |
| 3 | All with groups | Groups found by script code only | Create one group per group rule |
| 4 | TCO001, TCO004 | Crash when a school-level rule exists | Run with school-level rules |
| 5 | TCO001–006 | `Long` ids compared with `==` | Match records for any id |
| 6 | TCO001–006 | Missing grade read as 0 | Mark the student "incomplete" for that stream |
| 7 | TCO001, TCO004 | Level diagnosis filed as class | File level results as level results |
| 8 | TCO001, TCO004 | "Between" subject rules ignore the max | Apply min and max |
| 9 | TCO002, TCO003 | Full stream pushes out the strongest student | Push out the weakest admitted student |
| 10 | TCO002, TCO003 | Every student gets every diagnosis | Save a diagnosis only when its rule matches |
| 11 | TCO002, TCO003 | Leavers saved as repeaters | Keep repeaters and leavers apart |
| 12 | TCO002, TCO003 | Crash when a capacity is 0 | Handle capacity 0 |
| 13 | TCO005, TCO006 | Promotions from the level below lost | Count students moving up |
| 14 | TCO005, TCO006 | Rate taken from the source stream | Apply each target stream's rate |
| 15 | TCO005, TCO006 | Rules never checked | Produce diagnoses |
| 16 | TCO005, TCO006 | Division by zero when max per class is 0 | Handle max 0 |
| 17 | TCO013, TCO014 | A re-run wipes a closed council | Refuse to change a closed council without a recorded re-open |
| 18 | TCO013 | Pass average stored as "success percentage"; capacities ignored | Use stream averages and capacities |
| 19 | DepartmentalCouncilLYC | Duplicate placeholder entry | Have no placeholder analysis |
| 20 | TCE003, TCE004 | Last-year comparison shows 0% or 100% per subject | Show the actual marks and the difference |
| 21 | TCO002, TCO003 | Failed students also distributed | Never orient a repeater |
| 22 | Engine | `@Transactional` on `run()` has no effect | Save each result or draft in one transaction |
