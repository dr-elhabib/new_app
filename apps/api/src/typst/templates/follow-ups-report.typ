#import "oria.typ": doc-field, doc-section, doc-table
#import "doc-theme.typ": accent-green, doc-custom-blocks, doc-empty-row, doc-official-header, doc-page-rules, doc-rich, doc-section-heading, doc-signatures, doc-styled-table, s-val, text-muted

// Data: the follow-ups page ({ items: FollowUpRow[], total, stats: { total, closed } }).
#let payload = json(bytes(sys.inputs.data))
#let data = payload.at("data", default: (:))
#let edits = payload.at("edits", default: (:))
#let header = data.at("header", default: (:))
#let items = data.at("items", default: ())
// `total` counts the listed query; `stats` counts every follow-up of the year.
#let listed-total = data.at("total", default: items.len())
#let stats = data.at("stats", default: (total: items.len(), closed: items.filter(fu => fu.at("status", default: "") != "OPEN").len()))
#let stats-total = stats.at("total", default: 0)
#let stats-closed = stats.at("closed", default: 0)

#let status-labels = (
  OPEN: "مفتوحة",
  RESOLVED: "تمت المعالجة",
  REFERRED: "محالة",
)
#let status-ar(s) = if s == none { "—" } else { status-labels.at(str(s), default: str(s)) }

#doc-page-rules(edits, header, "تقرير حالات المتابعة", {
  doc-official-header(header, "doc.title", "تقرير حالات المتابعة الفردية والجماعية", edits)

  doc-section("followups-summary", "ملخص الحالات", edits, {
    doc-styled-table(
      columns: (1fr, 1fr, 1fr),
      table.header([#strong("إجمالي المتابعات")], [#strong("المفتوحة")], [#strong("المغلقة")], repeat: true),
      text(weight: "bold", fill: accent-green, str(stats-total)),
      text(weight: "bold", str(stats-total - stats-closed)),
      text(weight: "bold", str(stats-closed)),
    )
  })

  doc-section("followups-table", "قائمة حالات المتابعة", edits, {
    doc-section-heading("sec.followups", "الحالات المسجلة (" + str(items.len()) + ")", edits)
    if items.len() < listed-total {
      block(below: 6pt, text(size: 9pt, fill: text-muted, "يعرض الجدول أول " + str(items.len()) + " حالة من أصل " + str(listed-total) + "."))
    }
    doc-table("followups", "حالات المتابعة", 7, {
      doc-styled-table(
        columns: (0.45fr, 1.3fr, 1.5fr, 1.1fr, 0.85fr, 0.85fr, 0.85fr),
        table.header([#strong("الرقم")], [#strong("التلميذ / الفوج")], [#strong("الموضوع")], [#strong("التشخيص")], [#strong("الفتح")], [#strong("آخر نشاط")], [#strong("الحالة")], repeat: true),
        ..(if items.len() == 0 {
          (doc-empty-row(7, "لا توجد حالات متابعة مسجلة."),)
        } else {
          items.map(fu => {
            let target = if fu.at("kind", default: "") == "GROUP" {
              s-val(fu.at("groupName", default: none), fallback: "فوج")
            } else {
              s-val(fu.at("studentName", default: none))
            }
            (
              [#fu.at("number", default: "")],
              align(right, target),
              align(right, s-val(fu.at("titleAr", default: none))),
              s-val(fu.at("diagnosisTitle", default: none)),
              s-val(fu.at("openedOn", default: none)),
              s-val(fu.at("lastActivityOn", default: none)),
              status-ar(fu.at("status", default: none)),
            )
          }).flatten()
        }),
      )
    })
    doc-custom-blocks("followups-table", edits)
  })

  doc-signatures(edits, header: header)
})
