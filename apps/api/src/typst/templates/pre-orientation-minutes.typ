#import "oria.typ": doc-section
#import "doc-theme.typ": doc-empty-row, doc-official-header, doc-page-rules, doc-section-heading, doc-signatures, doc-styled-table, s-val, text-muted

// محضر إجراء عملية التوجيه المسبق: built by the server from the latest finalized copy of a station
// (orientation_draft_history), never from posted data.
#let payload = json(bytes(sys.inputs.data))
#let data = payload.at("data", default: (:))
#let edits = payload.at("edits", default: (:))
#let header = data.at("header", default: (:))
#let view = data.at("minutes", default: (:))

#let station-label = view.at("stationLabelAr", default: "")
#let counts = view.at("counts", default: ())
#let streams = view.at("streams", default: ())
#let vocational = view.at("vocational", default: ())
#let lists = view.at("lists", default: ())
#let overrides = view.at("overrides", default: ())

#let fmt-num(v) = if v == none { "—" } else { str(calc.round(v, digits: 2)) }

#let student-table(students) = doc-styled-table(
  columns: (0.4fr, 2fr, 1fr, 0.8fr, 1.6fr),
  table.header([#strong("الرقم")], [#strong("التلميذ")], [#strong("القسم")], [#strong("المعدل")], [#strong("ملاحظة")], repeat: true),
  ..if students.len() == 0 {
    (doc-empty-row(5, "لا يوجد تلاميذ."),)
  } else {
    students.enumerate().map(((i, s)) => (
      str(i + 1),
      align(right, s.at("nameAr", default: "")),
      s.at("classCode", default: ""),
      fmt-num(s.at("generalAverage", default: none)),
      s.at("noteAr", default: ""),
    )).flatten()
  },
)

#doc-page-rules(edits, header, "محضر إجراء عملية التوجيه المسبق", {
  set text(font: ("Amiri", "Traditional Arabic", "Cairo"), fallback: true)
  set par(leading: 0.85em, spacing: 1.05em)

  doc-official-header(header, "doc.title", "محضر إجراء عملية التوجيه المسبق", edits, subtitle: station-label)
  text(size: 9pt, fill: text-muted, [تاريخ احتساب السن: #s-val(view.at("referenceDate", default: none))])

  doc-section("counts", "الحصيلة", edits, {
    doc-section-heading("sec.counts", "الحصيلة", edits)
    doc-styled-table(
      columns: (2fr, 1fr),
      table.header([#strong("البيان")], [#strong("العدد")], repeat: true),
      ..counts.map(c => (align(right, c.at("labelAr", default: "")), str(c.at("count", default: 0)))).flatten(),
    )
  })

  doc-section("streams", "التوزيع على الشعب", edits, {
    doc-section-heading("sec.streams", "التوزيع على الشعب", edits)
    if streams.len() == 0 { text(fill: text-muted, "لا توجد شعب.") }
    for s in streams {
      block(above: 10pt, below: 4pt, {
        text(size: 10.5pt, weight: "bold", s.at("nameAr", default: ""))
        h(6pt)
        text(size: 9pt, fill: text-muted, [المقاعد #str(s.at("seats", default: 0)) · الموجّهون #str(s.at("admitted", default: 0)) · في الانتظار #str(s.at("waiting", default: 0)) · معدل الإغلاق #fmt-num(s.at("cutoff", default: none))])
      })
      let note = s.at("thresholdNoteAr", default: none)
      if note != none { block(below: 4pt, text(size: 9pt, fill: text-muted, note)) }
      student-table(s.at("students", default: ()))
    }
  })

  if vocational.len() > 0 {
    doc-section("vocational", "الاقتراحات نحو التعليم والتكوين المهنيين", edits, {
      doc-section-heading("sec.vocational", "الاقتراحات نحو التعليم والتكوين المهنيين (دون مقاعد)", edits)
      for v in vocational {
        block(above: 8pt, below: 4pt, text(size: 10.5pt, weight: "bold", v.at("nameAr", default: "")))
        student-table(v.at("students", default: ()))
      }
    })
  }

  if lists.len() > 0 {
    doc-section("lists", "قوائم خارج التوزيع", edits, {
      doc-section-heading("sec.lists", "قوائم خارج التوزيع", edits)
      for l in lists {
        block(above: 8pt, below: 4pt, text(size: 10.5pt, weight: "bold", l.at("titleAr", default: "")))
        student-table(l.at("students", default: ()))
      }
    })
  }

  if overrides.len() > 0 {
    doc-section("overrides", "تعديلات المستشار", edits, {
      doc-section-heading("sec.overrides", "تعديلات المستشار", edits)
      doc-styled-table(
        columns: (1.6fr, 0.8fr, 0.8fr, 1.4fr, 2fr),
        table.header([#strong("التلميذ")], [#strong("القسم")], [#strong("المرحلة")], [#strong("الخيار")], [#strong("السبب")], repeat: true),
        ..overrides.map(o => (
          align(right, o.at("nameAr", default: "")),
          o.at("classCode", default: ""),
          o.at("phaseAr", default: ""),
          {
            s-val(o.at("optionNameAr", default: none))
            if o.at("outsideWishes", default: false) { linebreak(); text(size: 8pt, fill: text-muted, "خارج الرغبات") }
          },
          align(right, o.at("reasonAr", default: "")),
        )).flatten(),
      )
    })
  }

  doc-signatures(edits, header: header)
})
