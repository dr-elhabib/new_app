#import "oria.typ": doc-field, doc-section, doc-table
#import "doc-theme.typ": accent-green, doc-custom-blocks, doc-empty-row, doc-official-header, doc-page-rules, doc-rich, doc-section-heading, doc-signatures, doc-styled-table, s-val, task-status-ar, task-status-labels

#let payload = json(bytes(sys.inputs.data))
#let data = payload.at("data", default: (:))
#let edits = payload.at("edits", default: (:))
#let header = data.at("header", default: (:))
#let items = data.at("items", default: ())

#let total-count = items.len()
// One column per TaskStatus, so the counts add up to the total.
#let status-count(s) = items.filter(it => it.at("status", default: "") == s).len()

#doc-page-rules(edits, header, "البرنامج السنوي", {
  doc-official-header(header, "doc.title", "البرنامج السنوي لنشاطات مستشار التوجيه", edits)

  doc-section("program-summary", "ملخص الإنجاز", edits, {
    let statuses = task-status-labels.keys()
    doc-styled-table(
      columns: (1.1fr,) + (1fr,) * statuses.len(),
      table.header(
        [#strong("إجمالي المهام")],
        ..statuses.map(s => [#strong(task-status-labels.at(s))]),
        repeat: true,
      ),
      text(weight: "bold", fill: accent-green, str(total-count)),
      ..statuses.map(s => text(weight: "bold", str(status-count(s)))),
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
              s-val(it.at("categoryNameAr", default: none), fallback: s-val(it.at("categoryCode", default: none))),
              s-val(it.at("plannedStart", default: none)),
              s-val(it.at("plannedEnd", default: none)),
              prog-str,
              task-status-ar(it.at("status", default: none)),
            )
          }).flatten()
        }),
      )
    })
    doc-custom-blocks("program-table", edits)
  })

  doc-signatures(edits, header: header)
})
