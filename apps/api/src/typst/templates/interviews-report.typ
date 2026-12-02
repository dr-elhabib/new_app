#import "oria.typ": doc-field, doc-section, doc-table
#import "doc-theme.typ": accent-green, doc-custom-blocks, doc-empty-row, doc-official-header, doc-page-rules, doc-rich, doc-section-heading, doc-signatures, doc-styled-table, s-val

#let payload = json(bytes(sys.inputs.data))
#let data = payload.at("data", default: (:))
#let edits = payload.at("edits", default: (:))
#let header = data.at("header", default: (:))
#let items = data.at("items", default: ())

#let kind-ar(k) = if k == "GROUP" { "جماعية" } else { "فردية" }
#let status-ar(s) = {
  if s == "DONE" { "منتهية" }
  else if s == "IN_PROGRESS" { "جارية" }
  else if s == "CANCELLED" { "ملغاة" }
  else { "مبرمجة" }
}
#let outcome-ar(o) = {
  if o == "RESOLVED" { "تم الحل" }
  else if o == "FOLLOW_UP" { "متابعة" }
  else if o == "REFERRED" { "إحالة" }
  else { "—" }
}

#let done-count = items.filter(iv => iv.at("status", default: "") == "DONE").len()
#let sched-count = items.filter(iv => iv.at("status", default: "") == "SCHEDULED").len()
#let ind-count = items.filter(iv => iv.at("kind", default: "") == "INDIVIDUAL").len()
#let grp-count = items.filter(iv => iv.at("kind", default: "") == "GROUP").len()

#doc-page-rules(edits, header, "تقرير المقابلات الإرشادية", {
  doc-official-header(header, "doc.title", "تقرير المقابلات الإرشادية", edits)

  doc-section("interviews-summary", "ملخص المقابلات", edits, {
    doc-styled-table(
      columns: (1fr, 1fr, 1fr, 1fr, 1fr),
      table.header([#strong("الإجمالي")], [#strong("فردية")], [#strong("جماعية")], [#strong("منتهية")], [#strong("مبرمجة")], repeat: true),
      text(weight: "bold", fill: accent-green, str(items.len())),
      text(weight: "bold", str(ind-count)),
      text(weight: "bold", str(grp-count)),
      text(weight: "bold", str(done-count)),
      text(weight: "bold", str(sched-count)),
    )
  })

  doc-section("interviews-table", "سجل المقابلات", edits, {
    doc-section-heading("sec.interviews", "المقابلات المسجلة (" + str(items.len()) + ")", edits)
    doc-table("interviews", "المقابلات", 7, {
      doc-styled-table(
        columns: (0.55fr, 0.7fr, 1.5fr, 0.75fr, 0.9fr, 0.75fr, 0.8fr),
        table.header([#strong("الرقم")], [#strong("النوع")], [#strong("المعني")], [#strong("القسم")], [#strong("التاريخ")], [#strong("المآل")], [#strong("الحالة")], repeat: true),
        ..(if items.len() == 0 {
          (doc-empty-row(7, "لا توجد مقابلات مسجلة."),)
        } else {
          items.map(iv => {
            let st = iv.at("student", default: none)
            let grp = iv.at("group", default: none)
            let target = if st != none { s-val(st.at("fullName", default: none)) } else if grp != none { s-val(grp.at("nameAr", default: none)) } else { "—" }
            let cls = if st != none { s-val(st.at("classCode", default: none)) } else { "—" }
            let dt = s-val(iv.at("conductedAt", default: none), fallback: s-val(iv.at("scheduledAt", default: none)))
            (
              s-val(iv.at("formattedNumber", default: iv.at("number", default: none))),
              kind-ar(iv.at("kind", default: "INDIVIDUAL")),
              align(right, target + (if iv.at("withParent", default: false) { " (مع الولي)" } else { "" })),
              cls,
              dt,
              outcome-ar(iv.at("outcome", default: none)),
              status-ar(iv.at("status", default: "")),
            )
          }).flatten()
        }),
      )
    })
    doc-custom-blocks("interviews-table", edits)
  })

  doc-signatures(edits, header: header)
})
