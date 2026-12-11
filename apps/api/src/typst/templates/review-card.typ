#import "oria.typ": doc-section
#import "doc-theme.typ": doc-empty-row, doc-official-header, doc-page-rules, doc-section-heading, doc-styled-table, text-muted

#let payload = json(bytes(sys.inputs.data))
#let data = payload.at("data", default: (:))
#let edits = payload.at("edits", default: (:))
#let header = data.at("header", default: (:))
#let cards = data.at("cards", default: ())

#let day-label(d) = {
  if d == 0 { "الأحد" }
  else if d == 1 { "الاثنين" }
  else if d == 2 { "الثلاثاء" }
  else if d == 3 { "الأربعاء" }
  else if d == 4 { "الخميس" }
  else if d == 5 { "الجمعة" }
  else { "السبت" }
}

#let task-label(t) = {
  if t == "EXERCISES" { "تمارين وتطبيقات" }
  else if t == "SUMMARY" { "ملخص ومراجعة خفيفة" }
  else { "مراجعة الدرس" }
}

#doc-page-rules(edits, header, "بطاقة المراجعة الأسبوعية", {
  set text(font: ("Amiri", "Traditional Arabic", "Cairo"), fallback: true)
  set par(leading: 0.85em, spacing: 1.0em)

  for (idx, card) in cards.enumerate() {
    if idx > 0 { pagebreak() }

    doc-official-header(
      header,
      "doc.title",
      "بطاقة المراجعة الأسبوعية",
      edits,
      subtitle: "الفترة: " + card.at("startDate", default: "") + " ← " + card.at("endDate", default: "") + " (" + str(card.at("effectiveStudyDays", default: 0)) + " يوماً فعلياً)",
    )

    block(below: 8pt, {
      text(size: 11pt, weight: "bold", card.at("studentNameAr", default: ""))
      h(10pt)
      text(size: 9.5pt, fill: text-muted, [القسم: #card.at("classNameAr", default: "") · الحجم الساعي الأسبوعي: #str(card.at("totalWeeklyMinutes", default: 0)) دقيقة])
    })

    doc-section("subjects", "توزيع الوقت حسب المواد", edits, {
      doc-section-heading("sec.subjects", "توزيع الوقت حسب المواد", edits)
      let subjects = card.at("subjects", default: ())
      doc-styled-table(
        columns: (2fr, 0.7fr, 0.8fr, 0.8fr, 1fr),
        table.header([#strong("المادة")], [#strong("المعامل")], [#strong("العلامة")], [#strong("النسبة")], [#strong("الوقت (د)")], repeat: true),
        ..if subjects.len() == 0 {
          (doc-empty-row(5, "لا توجد مواد."),)
        } else {
          subjects.map(s => (
            align(right, s.at("subjectNameAr", default: "")),
            str(s.at("coefficient", default: 1)),
            if s.at("referenceMark", default: none) == none { "—" } else { str(s.at("referenceMark")) },
            str(calc.round(s.at("percentage", default: 0) * 100, digits: 1)) + "%",
            str(s.at("allocatedMinutes", default: 0)),
          )).flatten()
        },
      )
    })

    doc-section("timetable", "الجدول الأسبوعي المقترح", edits, {
      doc-section-heading("sec.timetable", "الجدول الأسبوعي المقترح", edits)
      let slots = card.at("slots", default: ())
      doc-styled-table(
        columns: (1fr, 1.1fr, 1.8fr, 0.7fr, 1.4fr),
        table.header([#strong("اليوم")], [#strong("التوقيت")], [#strong("المادة")], [#strong("المدة")], [#strong("النشاط")], repeat: true),
        ..if slots.len() == 0 {
          (doc-empty-row(5, "لا توجد حصص مجدولة."),)
        } else {
          slots.map(sl => (
            day-label(sl.at("dayOfWeek", default: 0)),
            sl.at("startTime", default: "") + " – " + sl.at("endTime", default: ""),
            align(right, sl.at("subjectNameAr", default: "")),
            str(sl.at("durationMinutes", default: 0)) + " د",
            task-label(sl.at("taskType", default: "REVISION")),
          )).flatten()
        },
      )
    })
  }
})
