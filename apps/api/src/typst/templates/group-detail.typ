#import "oria.typ": doc-field, doc-section, doc-table
#import "doc-theme.typ": doc-custom-blocks, doc-empty-row, doc-official-header, doc-page-rules, doc-rich, doc-section-heading, doc-signatures, doc-styled-table, s-val

// Data: GroupView from /groups/:id.
#let payload = json(bytes(sys.inputs.data))
#let data = payload.at("data", default: (:))
#let edits = payload.at("edits", default: (:))
#let header = data.at("header", default: (:))
#let members = data.at("members", default: ())

#doc-page-rules(edits, header, "بطاقة فوج إرشادي", {
  doc-official-header(
    header,
    "doc.title",
    "بطاقة الفوج الإرشادي: " + s-val(data.at("nameAr", default: none)),
    edits,
    subtitle: "عدد الأعضاء: " + str(members.len()),
  )

  if data.at("descriptionAr", default: none) != none {
    doc-section("group-info", "وصف الفوج", edits, {
      doc-field("field.description", doc-rich("الوصف: " + s-val(data.at("descriptionAr", default: none))), edits, rich: "block")
      doc-custom-blocks("group-info", edits)
    })
  }

  doc-section("group-members", "قائمة أعضاء الفوج", edits, {
    doc-section-heading("sec.members", "الأعضاء المسجلون (" + str(members.len()) + ")", edits)
    doc-table("members-table", "أعضاء الفوج", 3, {
      doc-styled-table(
        columns: (0.45fr, 2fr, 1.2fr),
        table.header([#strong("م")], [#strong("الاسم واللقب")], [#strong("القسم")], repeat: true),
        ..(if members.len() == 0 {
          (doc-empty-row(3, "لا يوجد تلاميذ مسجلون في هذا الفوج."),)
        } else {
          members.enumerate().map(((i, m)) => (
            [#str(i + 1)],
            align(right, s-val(m.at("fullName", default: none))),
            s-val(m.at("classCode", default: none)),
          )).flatten()
        }),
      )
    })
    doc-custom-blocks("group-members", edits)
  })

  doc-signatures(edits, header: header)
})
