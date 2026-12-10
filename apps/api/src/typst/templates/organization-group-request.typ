#import "oria.typ": doc-field, doc-section
#import "doc-theme.typ": border-slate, doc-empty-row, doc-page-rules, doc-rich, doc-signatures, doc-styled-table, format-directorate, header-bg, surface-tint, text-dark, text-muted

#let payload = json(bytes(sys.inputs.data))
#let data = payload.at("data", default: (:))
#let edits = payload.at("edits", default: (:))
#let raw-header = data.at("header", default: (:))
#let req = data.at("request", default: (:))
#let meta = req.at("meta", default: (:))
#let header = (
  wilaya: raw-header.at("wilaya", default: meta.at("wilayaAr", default: "")),
  establishmentName: raw-header.at("establishmentName", default: meta.at("establishmentNameAr", default: "")),
)
#let rows = req.at("rows", default: ())
#let totals = req.at("totals", default: (:))

#let fmt-num(v) = if v == none { "—" } else { str(calc.round(v, digits: 1)) }
#let row-label(r) = {
  let lbl = r.at("labelAr", default: "")
  let lvl = r.at("levelCode", default: "")
  if lvl.ends-with("AS") { lvl + " — " + lbl } else { lbl }
}

#doc-page-rules(edits, header, "طلب فتح أفواج تربوية إضافية", {
  set text(font: ("Amiri", "Traditional Arabic", "Cairo"), fallback: true)
  set par(leading: 0.85em, spacing: 1.05em)

  align(center)[
    #text(weight: "bold")[الجمهورية الجزائرية الديمقراطية الشعبية] \
    #text(weight: "bold")[وزارة التربية الوطنية] \
    #format-directorate(meta.at("wilayaAr", default: "")) \
    #text(size: 9.5pt, fill: text-muted)[المؤسسة: #meta.at("establishmentNameAr", default: "") · السنة الدراسية: #meta.at("nextSchoolYearLabel", default: "") · #req.at("stationLabelAr", default: "")]
  ]

  v(8pt)
  let wilaya = meta.at("wilayaAr", default: "")
  let recipient = if wilaya != "" { "إلى السيد(ة) مدير(ة) التربية لولاية " + wilaya } else { "إلى السيد(ة) مدير(ة) التربية" }
  align(center, text(weight: "bold", size: 10.5pt, fill: text-dark)[#recipient])

  v(8pt)
  doc-field("doc.title", doc-rich(req.at("subject", default: "طلب فتح أفواج تربوية إضافية")), edits)

  v(8pt)
  doc-field("opening", doc-rich(req.at("openingParagraphAr", default: "")), edits)

  v(8pt)
  doc-section("table", "جدول الأفواج المطلوبة", edits, {
    doc-styled-table(
      columns: (2fr, 0.8fr, 0.7fr, 0.7fr, 0.7fr, 0.8fr, 0.8fr, 2fr),
      table.header(
        [#strong("المستوى / الشعبة")],
        [#strong("التعداد المتوقع")],
        [#strong("المعتمدة")],
        [#strong("السعة")],
        [#strong("دون مقعد")],
        [#strong("المطلوبة")],
        [#strong("المتوسط")],
        [#strong("التبرير")],
        repeat: true,
      ),
      ..if rows.len() == 0 {
        (doc-empty-row(8, "الأفواج المعتمدة كافية."),)
      } else {
        (
          rows.map(r => (
            align(right, row-label(r)),
            str(r.at("headcount", default: 0)),
            str(r.at("approvedGroups", default: 0)),
            str(r.at("capacity", default: 0)),
            str(r.at("seatless", default: 0)),
            strong(str(r.at("keptNew", default: 0))),
            fmt-num(r.at("averageAfter", default: none)),
            align(right, r.at("justificationAr", default: "")),
          )).flatten()
          + (
            table.cell(fill: header-bg, align(right, strong("المجموع"))),
            table.cell(fill: header-bg, strong(str(totals.at("headcount", default: 0)))),
            table.cell(fill: header-bg, strong(str(totals.at("approvedGroups", default: 0)))),
            table.cell(fill: header-bg, "—"),
            table.cell(fill: header-bg, "—"),
            table.cell(fill: header-bg, strong(str(totals.at("keptNew", default: 0)))),
            table.cell(fill: header-bg, "—"),
            table.cell(fill: header-bg, "—"),
          )
        )
      },
    )
  })

  v(8pt)
  let rooms = totals.at("rooms", default: none)
  if rooms != none {
    box(
      width: 100%,
      inset: (x: 10pt, y: 6pt),
      radius: 4pt,
      fill: surface-tint,
      stroke: 0.5pt + border-slate,
    )[
      #text(size: 9pt, fill: text-dark)[
        *وضعية الحجرات:* المتاحة #str(rooms) · اللازمة #str(totals.at("neededRooms", default: 0)) · العجز #str(totals.at("roomShortfall", default: 0))
      ]
    ]
  }

  v(8pt)
  doc-field("note", doc-rich(req.at("noteAr", default: "")), edits)

  doc-signatures(edits, header: header)
})
