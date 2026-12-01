// Official activity report template (data-only).
// Every printable text is supplied in `sys.inputs.data.values` keyed by field id.
#import "oria.typ": field, section

#let data = json(bytes(sys.inputs.data))
#let vals = data.values
#let rows = data.rows
#let hidden = data.hidden

#let val(id) = vals.at(id, default: ((kind: "p", runs: ((text: ""),)),))
#let is-hidden(id) = id in hidden
#let f-inline(id) = field(id, val(id), rich: "inline")
#let f-block(id) = field(id, val(id), rich: "block")

#let is-empty-rich(value) = {
  if value.len() == 0 { return true }
  if value.len() > 1 { return false }
  let first = value.at(0)
  if first.kind == "li" { return false }
  first.runs.map(r => r.text).join("").trim() == ""
}

#let ruled-block(id, lines: 2) = {
  block(width: 100%, spacing: 4pt, {
    f-block(id)
    if is-empty-rich(val(id)) {
      for _ in range(lines) {
        v(14pt)
        line(length: 100%, stroke: (paint: luma(140), thickness: 0.6pt, dash: "dotted"))
      }
    }
  })
}

#let report-table(columns: auto, align: center + horizon, ..body) = {
  set text(size: 9.5pt)
  table(
    columns: columns,
    align: align,
    stroke: 0.5pt + luma(150),
    inset: (x: 5pt, y: 4pt),
    fill: (_, y) => if y == 0 { luma(242) } else { none },
    ..body,
  )
}

#let simple-table(header-ids, row-grids) = {
  let col-count = header-ids.len()
  report-table(
    columns: (1fr,) * col-count,
    table.header(..header-ids.map(id => strong(f-inline(id))), repeat: true),
    ..row-grids.map(row => row.map(id => f-inline(id))).flatten(),
  )
}

#let section-heading(id) = {
  v(8pt)
  block(below: 5pt, text(size: 12pt, weight: "bold", f-inline(id)))
}

#set page(paper: "a4", margin: (top: 15mm, bottom: 15mm, x: 12mm))
#set text(font: ("Cairo", "Cairo Latin"), lang: "ar", dir: rtl, size: 11pt, fallback: false)

// --- Cover page ---
#section("cover", is-hidden("cover"), {
  align(center, {
    text(weight: "bold", size: 11pt, f-inline("cover.ministry"))
    v(2pt)
    text(weight: "bold", size: 11pt, f-inline("cover.education"))
  })
  v(8pt)
  grid(
    columns: (1fr, 1fr),
    align(start, f-inline("cover.wilaya")),
    align(end, f-inline("cover.year")),
  )
  v(4pt)
  align(start, f-inline("cover.establishment"))
  v(36pt)
  align(center, text(size: 16pt, weight: "bold", f-inline("cover.title")))
  v(24pt)
  align(start, f-inline("cover.center"))
  v(20pt)
  align(center, text(size: 13pt, weight: "bold", f-inline("cover.period")))
  v(36pt)
  grid(
    columns: (1fr, 1fr),
    align(center, text(weight: "bold", f-inline("cover.sign.director"))),
    align(center, text(weight: "bold", f-inline("cover.sign.adviser"))),
  )
  v(1fr)
  align(end, f-inline("cover.date"))
  pagebreak(weak: true)
})

// --- Body header ---
#grid(
  columns: (1fr, 1fr),
  align(start, text(size: 9.5pt, weight: "bold", f-inline("header.establishment"))),
  align(end, text(size: 9.5pt, weight: "bold", f-inline("header.adviser"))),
)
#v(6pt)
#align(center, text(size: 12.5pt, weight: "bold", f-inline("title.main")))
#v(6pt)

// --- 1) Sector statistics ---
#section("sector", is-hidden("sector"), {
  section-heading("axis1.heading")
  let by-stream = rows.sectorByStream
  let col-spec = if by-stream {
    (1.2fr, 1.6fr, 1fr, 1fr, 1fr, 1fr, 1fr, 1fr)
  } else {
    (1.8fr, 1fr, 1fr, 1fr, 1fr, 1fr, 1fr)
  }
  let head-row-1 = (
    table.cell(rowspan: 2, strong(f-inline("sector.h.level"))),
    ..(if by-stream { (table.cell(rowspan: 2, strong(f-inline("sector.h.stream"))),) } else { () }),
    table.cell(colspan: 3, strong(f-inline("sector.h.students"))),
    table.cell(colspan: 3, strong(f-inline("sector.h.repeaters"))),
  )
  let count-heads = ("sector.h.girls", "sector.h.boys", "sector.h.total")
  let head-row-2 = (..count-heads, ..count-heads).map(id => strong(f-inline(id)))

  let body-cells = ()
  for r in rows.sector {
    if r.isFirstInLevel {
      body-cells.push(table.cell(rowspan: r.levelRowSpan, strong(f-inline(r.levelLabelId))))
    }
    if by-stream {
      body-cells.push(f-inline(r.streamLabelId))
    }
    for cell-id in r.cells {
      body-cells.push(f-inline(cell-id))
    }
  }
  let total-span = if by-stream { 2 } else { 1 }
  let total-cols = ("girls", "boys", "total", "repeat-girls", "repeat-boys", "repeat-total")
  let total-row = (
    table.cell(colspan: total-span, fill: luma(242), strong(f-inline("sector.total.label"))),
    ..total-cols.map(c => table.cell(fill: luma(242), strong(f-inline("sector.total." + c)))),
  )

  set text(size: 9.5pt)
  table(
    columns: col-spec,
    align: center + horizon,
    stroke: 0.5pt + luma(150),
    inset: (x: 4pt, y: 3.5pt),
    fill: (_, y) => if y < 2 { luma(242) } else { none },
    table.header(..head-row-1, ..head-row-2, repeat: true),
    ..body-cells,
    ..total-row,
  )
})

// --- 2) Information axis ---
#section("information", is-hidden("information"), {
  section-heading("axis2.heading")
  block(below: 3pt, strong(f-inline("info.students.caption")))
  let student-heads = (
    "info.h.num",
    "info.h.audience",
    "info.h.classes",
    "info.h.progress",
    "info.h.period",
    "info.h.content",
    "info.h.tools",
    "info.h.notes",
  )
  report-table(
    columns: (0.5fr, 1.3fr, 0.8fr, 0.8fr, 1.4fr, 1.8fr, 1.2fr, 1.2fr),
    table.header(..student-heads.map(id => strong(f-inline(id))), repeat: true),
    ..rows.infoStudents.map(row => row.map(id => f-inline(id))).flatten(),
  )
  v(6pt)
  block(below: 3pt, strong(f-inline("info.teachers.caption")))
  let teacher-heads = (
    "info.h.num",
    "info.h.audience",
    "info.h.period",
    "info.h.content",
    "info.h.tools",
    "info.h.notes",
  )
  report-table(
    columns: (0.5fr, 1.4fr, 1.4fr, 2fr, 1.3fr, 1.4fr),
    table.header(..teacher-heads.map(id => strong(f-inline(id))), repeat: true),
    ..rows.infoTeachers.map(row => row.map(id => f-inline(id))).flatten(),
  )
})

// --- 3) Guidance axis ---
#section("guidance", is-hidden("guidance"), {
  section-heading("axis3.heading")
  simple-table(("guidance.h.activity", "guidance.h.period", "guidance.h.notes"), rows.guidance)
})

// --- 4) Care axis ---
#section("care", is-hidden("care"), {
  section-heading("axis4.heading")
  let care-heads = ("care.h.level", "care.h.count", "care.h.topic", "care.h.intervention", "care.h.notes")
  let care-cols = (1.3fr, 0.7fr, 1.8fr, 1.5fr, 1.3fr)

  block(below: 3pt, strong(f-inline("care.interviews.caption")))
  report-table(
    columns: care-cols,
    table.header(..care-heads.map(id => strong(f-inline(id))), repeat: true),
    ..rows.careInterviews.map(row => row.map(id => f-inline(id))).flatten(),
    table.cell(fill: luma(242), strong(f-inline("care.total.label"))),
    table.cell(fill: luma(242), strong(f-inline("care.interviews.total.count"))),
    table.cell(fill: luma(242), []),
    table.cell(fill: luma(242), []),
    table.cell(fill: luma(242), []),
  )

  v(6pt)
  block(below: 3pt, strong(f-inline("care.general.caption")))
  let gen-heads = ("care.h.group", "care.h.count", "care.h.topic", "care.h.intervention", "care.h.notes")
  report-table(
    columns: care-cols,
    table.header(..gen-heads.map(id => strong(f-inline(id))), repeat: true),
    ..rows.careGeneral.map(row => row.map(id => f-inline(id))).flatten(),
  )

  v(6pt)
  block(below: 3pt, strong(f-inline("care.followups.caption")))
  report-table(
    columns: care-cols,
    table.header(..care-heads.map(id => strong(f-inline(id))), repeat: true),
    ..rows.careFollowups.map(row => row.map(id => f-inline(id))).flatten(),
    table.cell(fill: luma(242), strong(f-inline("care.total.label"))),
    table.cell(fill: luma(242), strong(f-inline("care.followup.total.count"))),
    table.cell(fill: luma(242), []),
    table.cell(fill: luma(242), []),
    table.cell(fill: luma(242), []),
  )

  v(6pt)
  block(below: 3pt, strong(f-inline("care.sample.caption")))
  simple-table(("care.sample.h.status", "care.sample.h.count", "care.sample.h.problems"), rows.careSample)

  v(6pt)
  block(below: 2pt, strong(f-inline("care.repeaters.title")))
  block(below: 2pt, f-inline("care.repeaters.label"))
  ruled-block("care.repeaters.intervention", lines: 1)

  for item in rows.careBlankItems {
    v(4pt)
    block(below: 2pt, strong(f-inline(item.titleId)))
    ruled-block(item.bodyId, lines: item.lines)
  }
})

// --- 5) Evaluation axis ---
#section("evaluation", is-hidden("evaluation"), {
  section-heading("axis5.heading")
  if rows.hasExam {
    block(below: 2pt, strong(f-inline("eval.exam.title")))
    block(below: 4pt, text(size: 10pt, f-inline("eval.exam.session")))
    simple-table(rows.examHeaderIds, rows.examRows)
    v(4pt)
    block(below: 2pt, f-inline("eval.exam.comment.label"))
    ruled-block("eval.exam.comment", lines: 3)
  }

  for item in rows.evalItems {
    v(4pt)
    block(below: 2pt, strong(f-inline(item.titleId)))
    ruled-block(item.bodyId, lines: item.lines)
  }
})

// --- 6) Free text ---
#section("free-text", is-hidden("free-text"), {
  section-heading("free.heading")
  block(below: 2pt, strong(f-inline("free.comment.label")))
  ruled-block("free.comment", lines: 3)
  v(6pt)
  block(below: 2pt, strong(f-inline("free.difficulties.label")))
  ruled-block("free.difficulties", lines: 3)
})

// --- Signatures ---
#section("signatures", is-hidden("signatures"), {
  v(14pt)
  align(end, stack(dir: ltr, spacing: 6pt, f-inline("sign.date"), f-inline("sign.place")))
  v(14pt)
  grid(
    columns: (1fr, 1fr),
    align(center, text(weight: "bold", f-inline("sign.director"))),
    align(center, text(weight: "bold", f-inline("sign.adviser"))),
  )
})
