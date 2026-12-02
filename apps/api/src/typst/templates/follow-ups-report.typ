#import "oria.typ": doc-field, doc-section, doc-table
#import "doc-theme.typ": accent-green, doc-custom-blocks, doc-empty-row, doc-official-header, doc-page-rules, doc-rich, doc-section-heading, doc-signatures, doc-styled-table, s-val

#let payload = json(bytes(sys.inputs.data))
#let data = payload.at("data", default: (:))
#let edits = payload.at("edits", default: (:))
#let header = data.at("header", default: (:))
#let items = data.at("items", default: ())

#let status-ar(s) = {
  if s == "RESOLVED" { "مغلقة (تحسن)" }
  else if s == "REFERRED" { "محالة" }
  else { "مفتوحة" }
}

#let open-count = items.filter(fu => fu.at("status", default: "") == "OPEN").len()
#let resolved-count = items.filter(fu => fu.at("status", default: "") == "RESOLVED").len()
#let referred-count = items.filter(fu => fu.at("status", default: "") == "REFERRED").len()

#doc-page-rules(edits, header, "تقرير حالات المتابعة", {
  doc-official-header(header, "doc.title", "تقرير حالات المتابعة الفردية والجماعية", edits)

  doc-section("followups-summary", "ملخص الحالات", edits, {
    doc-styled-table(
      columns: (1fr, 1fr, 1fr, 1fr),
      table.header([#strong("الإجمالي")], [#strong("المفتوحة")], [#strong("المغلقة (تحسن)")], [#strong("المحالة")], repeat: true),
      text(weight: "bold", fill: accent-green, str(items.len())),
      text(weight: "bold", str(open-count)),
      text(weight: "bold", str(resolved-count)),
      text(weight: "bold", str(referred-count)),
    )
  })

  doc-section("followups-table", "قائمة حالات المتابعة", edits, {
    doc-section-heading("sec.followups", "الحالات المسجلة (" + str(items.len()) + ")", edits)
    doc-table("followups", "حالات المتابعة", 7, {
      doc-styled-table(
        columns: (0.45fr, 1.3fr, 1.5fr, 1.1fr, 0.85fr, 0.85fr, 0.85fr),
        table.header([#strong("الرقم")], [#strong("التلميذ / الفوج")], [#strong("الموضوع")], [#strong("التشخيص")], [#strong("الفتح")], [#strong("آخر نشاط")], [#strong("الحالة")], repeat: true),
        ..(if items.len() == 0 {
          (doc-empty-row(7, "لا توجد حالات متابعة مسجلة."),)
        } else {
          items.map(fu => {
            let target = s-val(fu.at("studentName", default: none), fallback: s-val(fu.at("groupName", default: none)))
            let topic = s-val(fu.at("titleAr", default: none))
            let diag = s-val(fu.at("diagnosisTitle", default: none))
            (
              [#fu.at("number", default: "")],
              align(right, target),
              align(right, topic),
              diag,
              s-val(fu.at("openedOn", default: none)),
              s-val(fu.at("lastActivityOn", default: none)),
              status-ar(fu.at("status", default: "")),
            )
          }).flatten()
        }),
      )
    })
    doc-custom-blocks("followups-table", edits)
  })

  doc-signatures(edits, header: header)
})
