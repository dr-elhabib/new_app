#import "oria.typ": doc-field, doc-section, doc-table
#import "doc-theme.typ": doc-custom-blocks, doc-empty-row, doc-official-header, doc-page-rules, doc-rich, doc-section-heading, doc-signatures, doc-styled-table, header-bg, s-val, text-dark

// Data: JournalReport ({ kind, period: { label, from, to }, rows, entries? }).
#let payload = json(bytes(sys.inputs.data))
#let data = payload.at("data", default: (:))
#let edits = payload.at("edits", default: (:))
#let header = data.at("header", default: (:))
#let period = data.at("period", default: (:))
#let rows = data.at("rows", default: ())
#let entries = data.at("entries", default: none)
#let entries = if entries == none { () } else { entries }

// JOURNAL_ACTIVITY_AR (packages/shared schemas/journal.ts).
#let activity-labels = (
  INTERVIEW: "مقابلة فردية",
  GROUP_SESSION: "حصة إرشاد جماعي",
  FOLLOW_UP: "متابعة",
  TASK: "مهمة من البرنامج",
  INFORMATION_SESSION: "حصة إعلامية",
  MEETING: "لقاء / اجتماع",
  COUNCIL: "مجلس",
  OTHER: "نشاط آخر",
)
#let activity-ar(t) = activity-labels.at(str(t), default: "نشاط آخر")

// Minutes as hours with one decimal, like `(m / 60).toFixed(1)`.
#let hours(m) = {
  let tenths = int(calc.round(m / 6))
  str(calc.quo(tenths, 10)) + "." + str(calc.rem(tenths, 10))
}

#let period-label = s-val(period.at("label", default: none), fallback: "")
// The Cairo fonts have no arrow glyph, so the from → to range is worded «من … إلى …».
#let period-range = if period.at("from", default: none) != none and period.at("to", default: none) != none {
  " من " + str(period.from) + " إلى " + str(period.to)
} else { "" }
#let doc-title = "التقرير اليومي للنشاطات" + (if period-label != "" { " — " + period-label } else { "" }) + period-range

#let total-count = rows.fold(0, (acc, r) => acc + r.at("count", default: 0))
#let total-ben = rows.fold(0, (acc, r) => acc + r.at("beneficiaries", default: 0))
#let total-min = rows.fold(0, (acc, r) => acc + r.at("minutes", default: 0))

#doc-page-rules(edits, header, "التقرير اليومي للنشاطات", {
  doc-official-header(header, "doc.title", doc-title, edits)

  doc-section("daily-tally", "حصيلة النشاطات اليومية", edits, {
    doc-section-heading("sec.tally", "1. حصيلة النشاطات حسب النوع", edits)
    doc-table("tally-table", "الحصيلة اليومية", 4, {
      doc-styled-table(
        columns: (1.8fr, 0.8fr, 0.9fr, 0.9fr),
        table.header([#strong("نوع النشاط")], [#strong("العدد")], [#strong("المستفيدون")], [#strong("الساعات")], repeat: true),
        ..(if rows.len() == 0 {
          (doc-empty-row(4, "لا توجد نشاطات مسجلة لهذا اليوم."),)
        } else {
          (
            ..rows.map(r => (
              align(right, activity-ar(r.at("activityType", default: "OTHER"))),
              [#r.at("count", default: 0)],
              [#r.at("beneficiaries", default: 0)],
              hours(r.at("minutes", default: 0)),
            )).flatten(),
            table.cell(fill: header-bg, text(fill: text-dark, weight: "bold", "المجموع")),
            table.cell(fill: header-bg, text(fill: text-dark, weight: "bold", str(total-count))),
            table.cell(fill: header-bg, text(fill: text-dark, weight: "bold", str(total-ben))),
            table.cell(fill: header-bg, text(fill: text-dark, weight: "bold", hours(total-min))),
          )
        }),
      )
    })
    doc-custom-blocks("daily-tally", edits)
  })

  doc-section("daily-entries", "تفصيل النشاطات اليومية", edits, {
    doc-section-heading("sec.entries", "2. سجل النشاطات المنجزة (" + str(entries.len()) + ")", edits)
    doc-table("entries-table", "تفصيل النشاطات", 7, {
      doc-styled-table(
        columns: (0.85fr, 0.95fr, 1.7fr, 0.85fr, 0.75fr, 0.6fr, 1.1fr),
        table.header([#strong("التاريخ")], [#strong("النوع")], [#strong("النشاط")], [#strong("الفئة")], [#strong("المستفيدون")], [#strong("المدة")], [#strong("ملاحظات")], repeat: true),
        ..(if entries.len() == 0 {
          (doc-empty-row(7, "لا توجد إدخالات مسجلة في السجل اليومي."),)
        } else {
          entries.map(e => (
            s-val(e.at("date", default: none)),
            activity-ar(e.at("activityType", default: "OTHER")),
            align(right, s-val(e.at("titleAr", default: none))),
            s-val(e.at("audience", default: none), fallback: ""),
            [#e.at("beneficiaries", default: 0)],
            str(e.at("durationMinutes", default: 0)) + " د",
            align(right, s-val(e.at("notes", default: none), fallback: "")),
          )).flatten()
        }),
      )
    })
    doc-custom-blocks("daily-entries", edits)
  })

  doc-signatures(edits, header: header)
})
