#import "oria.typ": doc-field, doc-section, doc-table
#import "doc-theme.typ": accent-green, doc-custom-blocks, doc-empty-row, doc-official-header, doc-page-rules, doc-rich, doc-section-heading, doc-signatures, doc-styled-table, s-val

#let payload = json(bytes(sys.inputs.data))
#let data = payload.at("data", default: (:))
#let edits = payload.at("edits", default: (:))
#let header = data.at("header", default: (:))
#let items = data.at("items", default: ())

#let status-ar(s) = {
  if s == "DONE" { "منجزة" }
  else if s == "IN_PROGRESS" { "قيد الإنجاز" }
  else if s == "SKIPPED" { "متجاوزة" }
  else { "مخططة" }
}

#let total-count = items.len()
#let done-count = items.filter(it => it.at("status", default: "") == "DONE").len()
#let prog-count = items.filter(it => it.at("status", default: "") == "IN_PROGRESS").len()
#let plan-count = items.filter(it => it.at("status", default: "") == "PLANNED").len()

#doc-page-rules(edits, header, "البرنامج السنوي", {
  doc-official-header(header, "doc.title", "البرنامج السنوي لنشاطات مستشار التوجيه", edits)

  doc-section("program-summary", "ملخص الإنجاز", edits, {
    doc-styled-table(
      columns: (1fr, 1fr, 1fr, 1fr),
      table.header([#strong("إجمالي المهام")], [#strong("المنجزة")], [#strong("قيد الإنجاز")], [#strong("المخططة")], repeat: true),
      text(weight: "bold", fill: accent-green, str(total-count)),
      text(weight: "bold", str(done-count)),
      text(weight: "bold", str(prog-count)),
      text(weight: "bold", str(plan-count)),
    )
  })

  doc-section("program-table", "جدول المهام السنوية", edits, {
    doc-section-heading("sec.program", "المهام والأنشطة المبرمجة (" + str(total-count) + ")", edits)
    doc-table("year-items", "البرنامج السنوي", 7, {
      doc-styled-table(
        columns: (0.4fr, 2fr, 1fr, 0.9fr, 0.9fr, 0.7fr, 0.8fr),
        table.header([#strong("م")], [#strong("المهمة / النشاط")], [#strong("المجال")], [#strong("البداية")], [#strong("النهاية")], [#strong("التقدم")], [#strong("الحالة")], repeat: true),
        ..(if items.len() == 0 {
          (doc-empty-row(7, "لا توجد مهام مسجلة في البرنامج السنوي."),)
        } else {
          items.enumerate().map(((i, it)) => {
            let prog = it.at("progress", default: (:))
            let prog-str = str(prog.at("done", default: 0)) + "/" + str(prog.at("total", default: 0))
            (
              [#(i + 1)],
              align(right, s-val(it.at("titleAr", default: none))),
              s-val(it.at("categoryNameAr", default: it.at("categoryCode", default: none))),
              s-val(it.at("plannedStart", default: none)),
              s-val(it.at("plannedEnd", default: none)),
              prog-str,
              status-ar(it.at("status", default: "")),
            )
          }).flatten()
        }),
      )
    })
    doc-custom-blocks("program-table", edits)
  })

  doc-signatures(edits, header: header)
})
