#import "oria.typ": doc-field, doc-section, doc-table
#import "doc-theme.typ": doc-custom-blocks, doc-empty-row, doc-official-header, doc-page-rules, doc-rich, doc-section-heading, doc-signatures, doc-styled-table, header-bg, s-val, text-dark

#let payload = json(bytes(sys.inputs.data))
#let data = payload.at("data", default: (:))
#let edits = payload.at("edits", default: (:))
#let header = data.at("header", default: (:))
#let rows = data.at("rows", default: ())
#let totals = data.at("totals", default: (:))

#doc-page-rules(edits, header, "إحصائيات التلاميذ حسب الأقسام", {
  doc-official-header(header, "doc.title", "إحصائيات التلاميذ حسب الأقسام", edits)

  doc-section("students-mains", "توزيع التلاميذ", edits, {
    doc-section-heading("sec.students", "الأقسام والمستويات (" + str(rows.len()) + ")", edits)
    doc-table("students-mains-table", "إحصائيات التلاميذ", 7, {
      doc-styled-table(
        columns: (0.9fr, 1.3fr, 1.3fr, 0.7fr, 0.7fr, 0.7fr, 0.7fr),
        table.header([#strong("القسم")], [#strong("المستوى")], [#strong("الشعبة")], [#strong("إناث")], [#strong("ذكور")], [#strong("المجموع")], [#strong("المعيدون")], repeat: true),
        ..(if rows.len() == 0 {
          (doc-empty-row(7, "لا توجد بيانات أقسام مسجلة."),)
        } else {
          (
            ..rows.map(r => (
              s-val(r.at("classCode", default: none)),
              s-val(r.at("levelNameAr", default: none)),
              s-val(r.at("specialtyNameAr", default: none)),
              [#r.at("female", default: 0)],
              [#r.at("male", default: 0)],
              [#r.at("total", default: 0)],
              [#r.at("repeaters", default: 0)],
            )).flatten(),
            table.cell(colspan: 3, fill: header-bg, text(fill: text-dark, weight: "bold", "المجموع العام")),
            table.cell(fill: header-bg, text(fill: text-dark, weight: "bold", str(totals.at("female", default: 0)))),
            table.cell(fill: header-bg, text(fill: text-dark, weight: "bold", str(totals.at("male", default: 0)))),
            table.cell(fill: header-bg, text(fill: text-dark, weight: "bold", str(totals.at("total", default: 0)))),
            table.cell(fill: header-bg, text(fill: text-dark, weight: "bold", str(totals.at("repeaters", default: 0)))),
          )
        }),
      )
    })
    doc-custom-blocks("students-mains", edits)
  })

  doc-signatures(edits, header: header)
})
