#import "oria.typ": doc-field, doc-section, doc-table
#import "doc-theme.typ": doc-custom-blocks, doc-empty-row, doc-official-header, doc-page-rules, doc-rich, doc-section-heading, doc-signatures, doc-styled-table, header-bg, s-val, text-dark

#let payload = json(bytes(sys.inputs.data))
#let data = payload.at("data", default: (:))
#let edits = payload.at("edits", default: (:))
#let header = data.at("header", default: (:))
#let period = data.at("period", default: (:))
#let rows = data.at("rows", default: ())
#let entries = data.at("entries", default: ())

#let activity-ar(t) = {
  if t == "INTERVIEW" { "مقابلة فردية" }
  else if t == "GROUP_SESSION" { "حصة إرشاد جماعي" }
  else if t == "FOLLOW_UP" { "متابعة" }
  else if t == "TASK" { "مهمة من البرنامج" }
  else if t == "INFORMATION_SESSION" { "حصة إعلامية" }
  else if t == "MEETING" { "لقاء / اجتماع" }
  else if t == "COUNCIL" { "مجلس" }
  else { "نشاط آخر" }
}

#let period-label = s-val(period.at("label", default: none), fallback: "")
#let total-count = rows.fold(0, (acc, r) => acc + r.at("count", default: 0))
#let total-ben = rows.fold(0, (acc, r) => acc + r.at("beneficiaries", default: 0))
#let total-min = rows.fold(0, (acc, r) => acc + r.at("minutes", default: 0))

#doc-page-rules(edits, header, "التقرير اليومي للنشاطات", {
  doc-official-header(
    header,
    "doc.title",
    "التقرير اليومي للنشاطات",
    edits,
    subtitle: if period-label != "" { "التاريخ: " + period-label } else { none },
  )

  doc-section("daily-tally", "حصيلة النشاطات اليومية", edits, {
    doc-section-heading("sec.tally", "1. الحصيلة الإجمالية حسب نوع النشاط", edits)
    doc-table("tally-table", "الحصيلة اليومية", 4, {
      doc-styled-table(
        columns: (1.8fr, 0.8fr, 0.9fr, 0.9fr),
        table.header([#strong("نوع النشاط")], [#strong("العدد")], [#strong("المستفيدون")], [#strong("المدة (دقيقة)")], repeat: true),
        ..(if rows.len() == 0 {
          (doc-empty-row(4, "لا توجد نشاطات مسجلة لهذا اليوم."),)
        } else {
          (
            ..rows.map(r => (
              align(right, activity-ar(r.at("activityType", default: "OTHER"))),
              [#r.at("count", default: 0)],
              [#r.at("beneficiaries", default: 0)],
              [#r.at("minutes", default: 0)],
            )).flatten(),
            table.cell(fill: header-bg, text(fill: text-dark, weight: "bold", "المجموع")),
            table.cell(fill: header-bg, text(fill: text-dark, weight: "bold", str(total-count))),
            table.cell(fill: header-bg, text(fill: text-dark, weight: "bold", str(total-ben))),
            table.cell(fill: header-bg, text(fill: text-dark, weight: "bold", str(total-min))),
          )
        }),
      )
    })
    doc-custom-blocks("daily-tally", edits)
  })

  doc-section("daily-entries", "تفصيل النشاطات اليومية", edits, {
    doc-section-heading("sec.entries", "2. سجل النشاطات المنجزة (" + str(entries.len()) + ")", edits)
    doc-table("entries-table", "تفصيل النشاطات", 6, {
      doc-styled-table(
        columns: (0.4fr, 1.1fr, 1.8fr, 0.9fr, 0.7fr, 1.2fr),
        table.header([#strong("م")], [#strong("النوع")], [#strong("النشاط")], [#strong("الفئة المستهدفة")], [#strong("المدة")], [#strong("ملاحظات")], repeat: true),
        ..(if entries.len() == 0 {
          (doc-empty-row(6, "لا توجد إدخالات مسجلة في السجل اليومي."),)
        } else {
          entries.enumerate().map(((i, e)) => (
            [#(i + 1)],
            activity-ar(e.at("activityType", default: "OTHER")),
            align(right, s-val(e.at("titleAr", default: none))),
            s-val(e.at("audience", default: none)),
            str(e.at("durationMinutes", default: 0)) + " د",
            align(right, s-val(e.at("notes", default: none))),
          )).flatten()
        }),
      )
    })
    doc-custom-blocks("daily-entries", edits)
  })

  doc-signatures(edits, header: header)
})
