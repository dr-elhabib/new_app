#import "oria.typ": doc-field, doc-section, doc-table
#import "doc-theme.typ": accent-green, algiers-date, doc-custom-blocks, doc-empty-row, doc-official-header, doc-page-rules, doc-rich, doc-section-heading, doc-signatures, doc-styled-table, doc-truncation-note, s-val

// Data: InterviewsPage ({ items: InterviewView[], total, counts? }). Only the fields read here
// are printed; `notes` and `confidentialNotes` never are.
#let payload = json(bytes(sys.inputs.data))
#let data = payload.at("data", default: (:))
#let edits = payload.at("edits", default: (:))
#let header = data.at("header", default: (:))
#let items = data.at("items", default: ())
// `total` counts the listed query; the list may hold only its first page.
#let listed-total = data.at("total", default: items.len())

#let kind-ar(k) = if k == "GROUP" { "جماعية" } else { "فردية" }
#let status-labels = (
  SCHEDULED: "مبرمجة",
  IN_PROGRESS: "جارية",
  DONE: "منجزة",
  CANCELLED: "ملغاة",
)
#let outcome-labels = (
  RESOLVED: "تمت المعالجة",
  CONTINUE: "تتواصل المتابعة",
  REFERRED: "توجيه / إحالة",
)
#let label-of(labels, v) = if v == none { "—" } else { labels.at(str(v), default: str(v)) }

// The server's counts cover every interview, not only the listed page.
#let count-status(s) = items.filter(iv => iv.at("status", default: "") == s).len()
#let counts = {
  let c = data.at("counts", default: none)
  if c != none { c } else {
    (
      all: items.len(),
      scheduled: count-status("SCHEDULED"),
      inProgress: count-status("IN_PROGRESS"),
      done: count-status("DONE"),
      cancelled: count-status("CANCELLED"),
    )
  }
}

#doc-page-rules(edits, header, "تقرير المقابلات الإرشادية", {
  doc-official-header(header, "doc.title", "تقرير المقابلات الإرشادية", edits)

  doc-section("interviews-summary", "ملخص المقابلات", edits, {
    let keys = ("all", "scheduled", "inProgress", "done", "cancelled")
    doc-styled-table(
      columns: (1fr,) * keys.len(),
      table.header([#strong("المجموع")], [#strong("المبرمجة")], [#strong("الجارية")], [#strong("المنجزة")], [#strong("الملغاة")], repeat: true),
      text(weight: "bold", fill: accent-green, str(counts.at("all", default: 0))),
      ..keys.slice(1).map(k => text(weight: "bold", str(counts.at(k, default: 0)))),
    )
  })

  doc-section("interviews-table", "سجل المقابلات", edits, {
    doc-section-heading("sec.interviews", "المقابلات المسجلة (" + str(items.len()) + ")", edits)
    doc-truncation-note(items.len(), listed-total, "مقابلة")
    doc-table("interviews", "المقابلات", 8, {
      doc-styled-table(
        columns: (0.6fr, 0.65fr, 1.4fr, 0.6fr, 0.85fr, 1.1fr, 0.6fr, 0.85fr),
        table.header([#strong("الرقم")], [#strong("النوع")], [#strong("المعني / الفوج")], [#strong("القسم")], [#strong("التاريخ")], [#strong("التشخيص")], [#strong("الحالة")], [#strong("المآل")], repeat: true),
        ..(if items.len() == 0 {
          (doc-empty-row(8, "لا توجد مقابلات مسجلة."),)
        } else {
          items.map(iv => {
            let st = iv.at("student", default: none)
            let grp = iv.at("group", default: none)
            let target = if iv.at("kind", default: "") == "GROUP" {
              if grp != none { s-val(grp.at("nameAr", default: none), fallback: "فوج") } else { "فوج" }
            } else if st != none { s-val(st.at("fullName", default: none)) } else { "—" }
            let cls = if st != none { s-val(st.at("classCode", default: none)) } else { "—" }
            let when = iv.at("conductedAt", default: none)
            let dt = s-val(algiers-date(if when != none { when } else { iv.at("scheduledAt", default: none) }))
            let diag = iv.at("diagnosisSnapshot", default: none)
            (
              s-val(iv.at("formattedNumber", default: none), fallback: s-val(iv.at("number", default: none))),
              kind-ar(iv.at("kind", default: "INDIVIDUAL")),
              align(right, target + (if iv.at("withParent", default: false) == true { " (مع الولي)" } else { "" })),
              cls,
              dt,
              align(right, if diag != none { s-val(diag.at("titleAr", default: none)) } else { "—" }),
              label-of(status-labels, iv.at("status", default: none)),
              label-of(outcome-labels, iv.at("outcome", default: none)),
            )
          }).flatten()
        }),
      )
    })
    doc-custom-blocks("interviews-table", edits)
  })

  doc-signatures(edits, header: header)
})
