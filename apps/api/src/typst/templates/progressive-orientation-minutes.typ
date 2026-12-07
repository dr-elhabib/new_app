#import "oria.typ": doc-section
#import "doc-theme.typ": doc-empty-row, doc-official-header, doc-page-rules, doc-section-heading, doc-signatures, doc-styled-table, text-muted

#let payload = json(bytes(sys.inputs.data))
#let data = payload.at("data", default: (:))
#let edits = payload.at("edits", default: (:))
#let header = data.at("header", default: (:))
#let view = data.at("minutes", default: (:))

#let station = view.at("station", default: "T1")
#let station-label = view.at("stationLabelAr", default: "")
#let overview = view.at("overview", default: none)
#let movement = view.at("movement", default: ())
#let signals = view.at("signals", default: ())

#doc-page-rules(edits, header, "محضر التوجيه التدريجي", {
  set text(font: ("Amiri", "Traditional Arabic", "Cairo"), fallback: true)
  set par(leading: 0.85em, spacing: 1.05em)

  doc-official-header(header, "doc.title", "محضر التوجيه التدريجي", edits, subtitle: station-label)

  if overview != none {
    doc-section("overview", "الحصيلة العامة", edits, {
      doc-section-heading("sec.overview", "الحصيلة العامة", edits)
      doc-styled-table(
        columns: (2fr, 1fr),
        table.header([#strong("البيان")], [#strong("العدد")], repeat: true),
        align(right, "التلاميذ المقارنون"), str(overview.at("compared", default: 0)),
        align(right, "الوافدون"), str(overview.at("arrivals", default: 0)),
        align(right, "المغادرون"), str(overview.at("departures", default: 0)),
        align(right, "تغيّر الاقتراح"), str(overview.at("proposalChanged", default: 0)),
        align(right, "إلى شعبة أخرى"), str(overview.at("toOtherStream", default: 0)),
        align(right, "إلى بلا اقتراح"), str(overview.at("toNoProposal", default: 0)),
        align(right, "إلى إعادة أو مغادرة"), str(overview.at("toRepeatOrLeave", default: 0)),
        align(right, "تغييرات الرغبات"), str(overview.at("wishChangeCount", default: 0)),
      )
    })
  }

  if station == "T1T2" and movement.len() > 0 {
    doc-section("movement", "حركة الاقتراح بين المحطتين", edits, {
      doc-section-heading("sec.movement", "حركة الاقتراح بين المحطتين", edits)
      doc-styled-table(
        columns: (2fr, 2fr, 0.8fr),
        table.header([#strong("من (ف1)")], [#strong("إلى (ف2)")], [#strong("العدد")], repeat: true),
        ..movement.map(m => (
          align(right, if m.at("fromNameAr", default: none) == none { "بلا اقتراح" } else { m.at("fromNameAr") }),
          align(right, if m.at("toNameAr", default: none) == none { "بلا اقتراح" } else { m.at("toNameAr") }),
          str(m.at("count", default: 0)),
        )).flatten(),
      )
    })
  }

  doc-section("signals", "المؤشرات والمتابعة", edits, {
    doc-section-heading("sec.signals", "المؤشرات والمتابعة", edits)
    if signals.len() == 0 {
      text(fill: text-muted, "لا توجد مؤشرات مسجلة.")
    }
    for sig in signals {
      block(above: 8pt, below: 4pt, text(size: 10.5pt, weight: "bold", sig.at("diagnosisTitleAr", default: "")))
      let sts = sig.at("students", default: ())
      doc-styled-table(
        columns: (1.6fr, 0.8fr, 2fr, 1fr),
        table.header([#strong("التلميذ")], [#strong("القسم")], [#strong("التعليل")], [#strong("المعالجة")], repeat: true),
        ..if sts.len() == 0 {
          (doc-empty-row(4, "لا يوجد تلاميذ."),)
        } else {
          sts.map(s => (
            align(right, s.at("nameAr", default: "")),
            s.at("classCode", default: ""),
            align(right, s.at("whyAr", default: "")),
            s.at("handledAr", default: ""),
          )).flatten()
        },
      )
    }
  })

  doc-signatures(edits, header: header)
})
