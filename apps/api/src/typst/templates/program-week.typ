#import "oria.typ": doc-field, doc-section, doc-table
#import "doc-theme.typ": brand-navy, brand-soft, doc-custom-blocks, doc-official-header, doc-page-rules, doc-rich, doc-section-heading, doc-signatures, doc-styled-table, s-val, text-muted

#let payload = json(bytes(sys.inputs.data))
#let data = payload.at("data", default: (:))
#let edits = payload.at("edits", default: (:))
#let header = data.at("header", default: (:))
#let week = data.at("week", default: 1)
#let dates = data.at("dates", default: ())
#let holiday-days = data.at("holidayDays", default: ())
#let slots = data.at("slots", default: ())

// `periodTimes` is the shared PERIOD_TIMES ({ "1": { start, end }, … }), passed by the studio.
#let period-times = data.at("periodTimes", default: (:))

#let day-names = ("الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس")
#let period-label(p) = {
  let t = period-times.at(str(p), default: none)
  if t == none { strong("ح" + str(p)) } else {
    stack(spacing: 2pt, strong("ح" + str(p)), text(size: 7pt, t.at("start", default: "") + "–" + t.at("end", default: "")))
  }
}
#let period-labels = range(1, 9).map(period-label)

// The Cairo fonts have no arrow glyph, so the range is worded «من … إلى …».
#let date-range = if dates.len() >= 5 { " من " + str(dates.at(0)) + " إلى " + str(dates.at(4)) } else { "" }

#doc-page-rules(edits, header, "البرنامج الأسبوعي", {
  doc-official-header(header, "doc.title", "البرنامج الأسبوعي — الأسبوع " + str(week) + date-range, edits)

  doc-section("week-schedule", "توزيع الحصص الأسبوعية", edits, {
    doc-section-heading("sec.week", "الجدول الأسبوعي", edits)
    doc-table("week-grid", "البرنامج الأسبوعي", 9, {
      doc-styled-table(
        columns: (0.9fr, 1fr, 1fr, 1fr, 1fr, 1fr, 1fr, 1fr, 1fr),
        table.header(
          [#strong("اليوم")],
          ..period-labels,
          repeat: true,
        ),
        ..range(0, 5).map(d => {
          let date-label = if d < dates.len() { "\n" + str(dates.at(d)) } else { "" }
          let is-holiday = if d < holiday-days.len() { holiday-days.at(d) } else { false }
          let day-cell = table.cell(
            fill: if is-holiday { rgb("#E5E7EB") } else { brand-soft },
            text(fill: brand-navy, weight: "bold", day-names.at(d) + date-label + (if is-holiday { "\n(عطلة)" } else { "" })),
          )
          let period-cells = range(1, 9).map(p => {
            if is-holiday {
              table.cell(fill: rgb("#E5E7EB"), text(size: 8pt, fill: text-muted, "—"))
            } else {
              let found = slots.filter(s => s.at("day", default: -1) == d and s.at("period", default: -1) == p)
              if found.len() > 0 {
                let sl = found.at(0)
                let title = s-val(sl.at("titleAr", default: none), fallback: "")
                let note = s-val(sl.at("note", default: none), fallback: "")
                if note != "" {
                  stack(spacing: 2pt, text(weight: "semibold", size: 8.5pt, title), text(size: 7.5pt, fill: text-muted, note))
                } else {
                  text(size: 8.5pt, title)
                }
              } else { "" }
            }
          })
          (day-cell, ..period-cells)
        }).flatten(),
      )
    })
    doc-custom-blocks("week-schedule", edits)
  })

  doc-signatures(edits, header: header)
})
