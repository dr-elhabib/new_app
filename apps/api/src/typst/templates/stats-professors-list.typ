#import "oria.typ": doc-field, doc-section, doc-table
#import "doc-theme.typ": doc-custom-blocks, doc-empty-row, doc-official-header, doc-page-rules, doc-rich, doc-section-heading, doc-signatures, doc-styled-table, s-val

#let payload = json(bytes(sys.inputs.data))
#let data = payload.at("data", default: (:))
#let edits = payload.at("edits", default: (:))
#let header = data.at("header", default: (:))
#let items = data.at("items", default: ())
#let doc-title = s-val(data.at("docTitle", default: none), fallback: "قائمة الأساتذة")
#let detail-header = s-val(data.at("detailHeader", default: none), fallback: "التفاصيل")

#doc-page-rules(edits, header, doc-title, {
  doc-official-header(header, "doc.title", doc-title, edits)

  doc-section("professors-list", "قائمة الأساتذة", edits, {
    doc-section-heading("sec.profs-list", doc-title + " (" + str(items.len()) + ")", edits)
    doc-table("professors-list-table", doc-title, 4, {
      doc-styled-table(
        columns: (0.45fr, 1.7fr, 1.2fr, 1.5fr),
        table.header([#strong("م")], [#strong("اللقب والاسم")], [#strong("المادة")], [#strong(detail-header)], repeat: true),
        ..(if items.len() == 0 {
          (doc-empty-row(4, "لا توجد بيانات مسجلة في هذه القائمة."),)
        } else {
          items.enumerate().map(((i, p)) => (
            [#(i + 1)],
            align(right, s-val(p.at("fullName", default: none))),
            s-val(p.at("subjectNameAr", default: none)),
            align(right, s-val(p.at("detailAr", default: none))),
          )).flatten()
        }),
      )
    })
    doc-custom-blocks("professors-list", edits)
  })

  doc-signatures(edits, header: header)
})
