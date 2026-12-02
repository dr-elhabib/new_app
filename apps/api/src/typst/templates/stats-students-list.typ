#import "oria.typ": doc-field, doc-section, doc-table
#import "doc-theme.typ": doc-custom-blocks, doc-empty-row, doc-official-header, doc-page-rules, doc-rich, doc-section-heading, doc-signatures, doc-styled-table, s-val

#let payload = json(bytes(sys.inputs.data))
#let data = payload.at("data", default: (:))
#let edits = payload.at("edits", default: (:))
#let header = data.at("header", default: (:))
#let items = data.at("items", default: ())
#let doc-title = s-val(data.at("docTitle", default: none), fallback: "قائمة التلاميذ")
#let detail-header = s-val(data.at("detailHeader", default: none), fallback: "التفاصيل")

#doc-page-rules(edits, header, doc-title, {
  doc-official-header(header, "doc.title", doc-title, edits)

  doc-section("students-list", "قائمة التلاميذ", edits, {
    doc-section-heading("sec.list", doc-title + " (" + str(items.len()) + ")", edits)
    doc-table("students-list-table", doc-title, 6, {
      doc-styled-table(
        columns: (0.4fr, 1.6fr, 0.55fr, 0.9fr, 0.8fr, 1.5fr),
        table.header([#strong("م")], [#strong("اللقب والاسم")], [#strong("الجنس")], [#strong("تاريخ الميلاد")], [#strong("القسم")], [#strong(detail-header)], repeat: true),
        ..(if items.len() == 0 {
          (doc-empty-row(6, "لا توجد حالات مسجلة في هذه القائمة."),)
        } else {
          items.enumerate().map(((i, st)) => (
            [#(i + 1)],
            align(right, s-val(st.at("fullName", default: none))),
            if st.at("sex", default: "M") == "F" { "أنثى" } else { "ذكر" },
            s-val(st.at("birthDate", default: none)),
            s-val(st.at("classCode", default: none)),
            align(right, s-val(st.at("detailAr", default: none))),
          )).flatten()
        }),
      )
    })
    doc-custom-blocks("students-list", edits)
  })

  doc-signatures(edits, header: header)
})
