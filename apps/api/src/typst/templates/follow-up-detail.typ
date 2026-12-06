#import "oria.typ": doc-field, doc-section
#import "doc-theme.typ": doc-custom-blocks, doc-official-header, doc-page-rules, doc-rich, doc-section-heading, doc-signatures, doc-styled-table, s-val

// Data: FollowUpRow from /follow-ups/:id.
#let payload = json(bytes(sys.inputs.data))
#let data = payload.at("data", default: (:))
#let edits = payload.at("edits", default: (:))
#let header = data.at("header", default: (:))

#let num = str(data.at("number", default: ""))
#let kind = data.at("kind", default: "INDIVIDUAL")
#let kind-ar = if kind == "GROUP" { "متابعة جماعية" } else { "متابعة فردية" }
#let target = if kind == "GROUP" {
  s-val(data.at("groupName", default: none), fallback: "فوج")
} else {
  s-val(data.at("studentName", default: none))
}

#let status-labels = (
  OPEN: "مفتوحة",
  RESOLVED: "تمت المعالجة",
  REFERRED: "محالة",
)
#let status-ar = status-labels.at(str(data.at("status", default: "OPEN")), default: str(data.at("status", default: "")))

#doc-page-rules(edits, header, "بطاقة متابعة إرشادية", {
  doc-official-header(
    header,
    "doc.title",
    "بطاقة المتابعة رقم " + num + ": " + s-val(data.at("titleAr", default: none)),
    edits,
    subtitle: kind-ar,
  )

  doc-section("followup-meta", "تفاصيل المتابعة", edits, {
    doc-section-heading("sec.meta", "المعلومات الأساسية", edits)
    doc-styled-table(
      columns: (1.4fr, 1fr, 1fr, 0.9fr),
      table.header([#strong("المعني (التلميذ / الفوج)")], [#strong("تاريخ الفتح")], [#strong("آخر نشاط")], [#strong("الحالة")], repeat: true),
      align(right, target),
      s-val(data.at("openedOn", default: none)),
      s-val(data.at("lastActivityOn", default: none)),
      status-ar,
    )
    v(6pt)
    doc-field("field.diagnosis", doc-rich("التشخيص: " + s-val(data.at("diagnosisTitle", default: none))), edits)
    if data.at("description", default: none) != none {
      v(4pt)
      doc-field("field.description", doc-rich("تفاصيل التشخيص: " + s-val(data.at("description", default: none))), edits, rich: "block")
    }
    if data.at("closeSummary", default: none) != none {
      v(4pt)
      doc-field("field.closeSummary", doc-rich("خلاصة الإغلاق: " + s-val(data.at("closeSummary", default: none))), edits, rich: "block")
    }
    if data.at("resourceUrl", default: none) != none {
      v(4pt)
      doc-field("field.resourceUrl", doc-rich("المرجع الخارجي: " + s-val(data.at("resourceUrl", default: none))), edits)
    }
    doc-custom-blocks("followup-meta", edits)
  })

  doc-signatures(edits, header: header)
})
