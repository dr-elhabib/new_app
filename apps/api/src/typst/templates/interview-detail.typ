#import "oria.typ": doc-field, doc-section, doc-table
#import "doc-theme.typ": doc-custom-blocks, doc-empty-row, doc-official-header, doc-page-rules, doc-rich, doc-section-heading, doc-signatures, doc-styled-table, s-val, algiers-date

// Data: InterviewExport from /interviews/:id/print (confidentialNotes omitted server-side).
#let payload = json(bytes(sys.inputs.data))
#let data = payload.at("data", default: (:))
#let edits = payload.at("edits", default: (:))
#let header = data.at("header", default: (:))

#let num = s-val(data.at("formattedNumber", default: none), fallback: str(data.at("number", default: "")))
#let kind = data.at("kind", default: "INDIVIDUAL")
#let kind-ar = if kind == "GROUP" { "مقابلة جماعية" } else { "مقابلة فردية" }

#let student = data.at("student", default: none)
#let group = data.at("group", default: none)
#let target = if student != none {
  s-val(student.at("fullName", default: none))
} else if group != none {
  s-val(group.at("nameAr", default: none))
} else {
  "—"
}

#let diag = data.at("diagnosisSnapshot", default: none)
#let diag-title = if diag != none { s-val(diag.at("titleAr", default: none)) } else { "—" }

#let outcome-labels = (
  RESOLVED: "تم الحل",
  CONTINUE: "متابعة",
  REFERRED: "تحويل",
)
#let outcome-raw = data.at("outcome", default: none)
#let outcome-ar = if outcome-raw == none { "—" } else { outcome-labels.at(str(outcome-raw), default: str(outcome-raw)) }

#let attendance = data.at("attendance", default: ())

#doc-page-rules(edits, header, "محضر مقابلة إرشادية", {
  doc-official-header(
    header,
    "doc.title",
    "محضر المقابلة رقم " + num,
    edits,
    subtitle: kind-ar,
  )

  doc-section("interview-meta", "بيانات المقابلة", edits, {
    doc-section-heading("sec.meta", "المعلومات الأساسية", edits)
    doc-styled-table(
      columns: (1fr, 1.3fr, 1fr, 1fr),
      table.header([#strong("النوع")], [#strong("المعني (التلميذ / الفوج)")], [#strong("تاريخ الإنجاز")], [#strong("النتيجة")], repeat: true),
      kind-ar,
      align(right, target),
      s-val(algiers-date(data.at("conductedAt", default: none))),
      outcome-ar,
    )
    v(6pt)
    doc-field("field.diagnosis", doc-rich("التشخيص: " + diag-title), edits)
    if data.at("notes", default: none) != none {
      v(4pt)
      doc-field("field.notes", doc-rich("الملاحظات: " + s-val(data.at("notes", default: none))), edits, rich: "block")
    }
    if data.at("nextStep", default: none) != none {
      v(4pt)
      doc-field("field.nextStep", doc-rich("الخطوة التالية: " + s-val(data.at("nextStep", default: none))), edits, rich: "block")
    }
    doc-custom-blocks("interview-meta", edits)
  })

  if attendance != none and attendance.len() > 0 {
    doc-section("interview-attendance", "سجل الحضور", edits, {
      doc-section-heading("sec.attendance", "سجل الحضور (" + str(attendance.len()) + ")", edits)
      doc-table("attendance-table", "سجل الحضور", 2, {
        doc-styled-table(
          columns: (2fr, 1fr),
          table.header([#strong("التلميذ")], [#strong("الحضور")], repeat: true),
          ..attendance.map(a => (
            align(right, s-val(a.at("fullName", default: none), fallback: str(a.at("studentId", default: "")))),
            if a.at("present", default: false) { "حاضر" } else { "غائب" },
          )).flatten()
        )
      })
      doc-custom-blocks("interview-attendance", edits)
    })
  }

  doc-signatures(edits, header: header)
})
