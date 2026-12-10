#import "oria.typ": doc-field, doc-section
#import "doc-theme.typ": border-slate, doc-empty-row, doc-page-rules, doc-rich, doc-section-heading, doc-signatures, doc-styled-table, format-directorate, header-bg, surface-tint, text-dark, text-muted, text-secondary

#let payload = json(bytes(sys.inputs.data))
#let data = payload.at("data", default: (:))
#let edits = payload.at("edits", default: (:))
#let raw-header = data.at("header", default: (:))
#let minutes = data.at("minutes", default: (:))
#let meta = minutes.at("meta", default: (:))
#let header = (
  wilaya: raw-header.at("wilaya", default: meta.at("wilayaAr", default: "")),
  establishmentName: raw-header.at("establishmentName", default: meta.at("establishmentNameAr", default: "")),
)
#let rows = minutes.at("rows", default: ())
#let totals = minutes.at("totals", default: (:))
#let total-counts = totals.at("counts", default: (:))
#let diags = minutes.at("diagnosesByLevel", default: ())
#let overrides = minutes.at("overrides", default: ())

#let row-label(r) = {
  let lbl = r.at("labelAr", default: "")
  let lvl = r.at("levelCode", default: "")
  if lvl.ends-with("AS") { lvl + " — " + lbl } else { lbl }
}

#let kpi-tile(label, value) = box(
  width: 100%,
  inset: (x: 8pt, y: 7pt),
  radius: 5pt,
  fill: surface-tint,
  stroke: 0.5pt + border-slate,
  align(center)[
    #text(size: 8.5pt, fill: text-muted)[#label] \
    #v(2pt)
    #text(size: 13pt, weight: "bold", fill: text-dark)[#str(value)]
  ],
)

#doc-page-rules(edits, header, "محضر إجراء عملية التنظيم التربوي", {
  set text(font: ("Amiri", "Traditional Arabic", "Cairo"), fallback: true)
  set par(leading: 0.85em, spacing: 1.05em)

  align(center)[
    #text(weight: "bold")[الجمهورية الجزائرية الديمقراطية الشعبية] \
    #text(weight: "bold")[وزارة التربية الوطنية] \
    #format-directorate(meta.at("wilayaAr", default: "")) \
    #text(size: 9pt, fill: text-muted)[المؤسسة: #meta.at("establishmentNameAr", default: "") · السنة الدراسية: #meta.at("nextSchoolYearLabel", default: "") · المستشار: #meta.at("adviserNameAr", default: "")]
  ]

  v(8pt)
  doc-field("doc.title", doc-rich("محضر إجراء عملية التنظيم التربوي"), edits)
  align(center)[
    #text(size: 10pt, fill: text-secondary)[#minutes.at("stationLabelAr", default: "")]
  ]

  v(8pt)
  doc-section("summary", "ملخص المؤشرات", edits, {
    grid(
      columns: (1fr, 1fr, 1fr, 1fr),
      gutter: 6pt,
      kpi-tile("التعداد المتوقع", total-counts.at("headcount", default: 0)),
      kpi-tile("الأفواج اللازمة", totals.at("groupsNeeded", default: 0)),
      kpi-tile("الأفواج المعتمدة", totals.at("approvedGroups", default: 0)),
      kpi-tile("الأفواج الجديدة", totals.at("keptNew", default: 0)),
    )
    let rooms = totals.at("rooms", default: none)
    if rooms != none {
      v(6pt)
      box(
        width: 100%,
        inset: (x: 10pt, y: 6pt),
        radius: 4pt,
        fill: surface-tint,
        stroke: 0.5pt + border-slate,
      )[
        #text(size: 9pt, fill: text-dark)[
          *وضعية الحجرات:* المتاحة #str(rooms) · الأفواج اللازمة #str(totals.at("groupsNeeded", default: 0)) · العجز #str(totals.at("roomShortfall", default: 0))
        ]
      ]
    }
  })

  v(8pt)
  doc-section("table", "جدول التنظيم التربوي المتوقع", edits, {
    doc-section-heading("sec.table", "جدول التنظيم التربوي المتوقع", edits)
    doc-styled-table(
      columns: (2.2fr, 0.7fr, 0.7fr, 0.7fr, 0.7fr, 0.7fr, 0.8fr, 0.8fr, 0.8fr, 0.7fr, 0.8fr),
      table.header(
        [#strong("المستوى / الشعبة")],
        [#strong("مسجلون")],
        [#strong("ناجح")],
        [#strong("معيد")],
        [#strong("متسرب")],
        [#strong("قادمون")],
        [#strong("التعداد")],
        [#strong("اللازمة")],
        [#strong("المعتمدة")],
        [#strong("الفرق")],
        [#strong("جديدة")],
        repeat: true,
      ),
      ..if rows.len() == 0 {
        (doc-empty-row(11, "لا توجد صفوف."),)
      } else {
        (
          rows.map(r => {
            let c = r.at("counts", default: (:))
            (
              align(right, row-label(r)),
              str(c.at("registered", default: 0)),
              str(c.at("pass", default: 0)),
              str(c.at("repeat", default: 0)),
              str(c.at("leave", default: 0)),
              str(c.at("fromBelow", default: 0)),
              strong(str(c.at("headcount", default: 0))),
              strong(str(r.at("groupsNeeded", default: 0))),
              str(r.at("approvedGroups", default: 0)),
              str(r.at("difference", default: 0)),
              strong(str(r.at("keptNew", default: 0))),
            )
          }).flatten()
          + (
            table.cell(fill: header-bg, align(right, strong("المجموع العام"))),
            table.cell(fill: header-bg, strong(str(total-counts.at("registered", default: 0)))),
            table.cell(fill: header-bg, strong(str(total-counts.at("pass", default: 0)))),
            table.cell(fill: header-bg, strong(str(total-counts.at("repeat", default: 0)))),
            table.cell(fill: header-bg, strong(str(total-counts.at("leave", default: 0)))),
            table.cell(fill: header-bg, strong(str(total-counts.at("fromBelow", default: 0)))),
            table.cell(fill: header-bg, strong(str(total-counts.at("headcount", default: 0)))),
            table.cell(fill: header-bg, strong(str(totals.at("groupsNeeded", default: 0)))),
            table.cell(fill: header-bg, strong(str(totals.at("approvedGroups", default: 0)))),
            table.cell(fill: header-bg, strong(str(totals.at("groupsNeeded", default: 0) - totals.at("approvedGroups", default: 0)))),
            table.cell(fill: header-bg, strong(str(totals.at("keptNew", default: 0)))),
          )
        )
      },
    )
  })

  if diags.len() > 0 {
    doc-section("diags", "ملخص التشخيصات حسب المستوى", edits, {
      doc-section-heading("sec.diags", "ملخص التشخيصات حسب المستوى", edits)
      doc-styled-table(
        columns: (0.8fr, 3fr),
        table.header([#strong("المستوى")], [#strong("التشخيصات المسجلة")], repeat: true),
        ..diags.map(d => (
          strong(d.at("levelCode", default: "")),
          align(right, d.at("items", default: ()).map(it => it.at("diagnosisTitleAr", default: "") + " (" + str(it.at("count", default: 0)) + ")").join(" · ")),
        )).flatten(),
      )
    })
  }

  if overrides.len() > 0 {
    doc-section("overrides", "التعديلات والقرارات", edits, {
      doc-section-heading("sec.overrides", "التعديلات والقرارات", edits)
      doc-styled-table(
        columns: (1.5fr, 2.5fr),
        table.header([#strong("المستوى / الشعبة")], [#strong("مبرر القرار")], repeat: true),
        ..overrides.map(ov => (
          align(right, strong(ov.at("targetAr", default: ""))),
          align(right, ov.at("reasonAr", default: "")),
        )).flatten(),
      )
    })
  }

  doc-signatures(edits, header: header)
})
