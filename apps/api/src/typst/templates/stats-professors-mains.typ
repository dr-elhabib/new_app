#import "oria.typ": doc-field, doc-section, doc-table
#import "doc-theme.typ": doc-custom-blocks, doc-empty-row, doc-official-header, doc-page-rules, doc-rich, doc-section-heading, doc-signatures, doc-styled-table, s-val

#let payload = json(bytes(sys.inputs.data))
#let data = payload.at("data", default: (:))
#let edits = payload.at("edits", default: (:))
#let header = data.at("header", default: (:))
#let items = data.at("items", default: ())

#doc-page-rules(edits, header, "إحصائيات الأساتذة", {
  doc-official-header(header, "doc.title", "إحصائيات الأساتذة", edits)

  doc-section("professors-mains", "قائمة الأساتذة", edits, {
    doc-section-heading("sec.profs", "الطاقم التربوي (" + str(items.len()) + ")", edits)
    doc-table("professors-mains-table", "إحصائيات الأساتذة", 7, {
      doc-styled-table(
        columns: (0.4fr, 1.5fr, 1.1fr, 0.6fr, 0.6fr, 1fr, 1.2fr),
        table.header([#strong("م")], [#strong("اللقب والاسم")], [#strong("المادة")], [#strong("الأقسام")], [#strong("منسق")], [#strong("الهاتف")], [#strong("البريد الإلكتروني")], repeat: true),
        ..(if items.len() == 0 {
          (doc-empty-row(7, "لا توجد بيانات أساتذة مسجلة."),)
        } else {
          items.enumerate().map(((i, p)) => (
            [#(i + 1)],
            align(right, s-val(p.at("fullName", default: none))),
            s-val(p.at("subjectNameAr", default: none)),
            [#p.at("classesCount", default: 0)],
            if p.at("isCoordinator", default: false) { "نعم" } else { "لا" },
            s-val(p.at("phone", default: none)),
            s-val(p.at("email", default: none)),
          )).flatten()
        }),
      )
    })
    doc-custom-blocks("professors-mains", edits)
  })

  doc-signatures(edits, header: header)
})
