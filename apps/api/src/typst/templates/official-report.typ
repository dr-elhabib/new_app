// Official activity report template (data-only).
// Every printable text is supplied in `sys.inputs.data.values` keyed by field id.
#import "oria.typ": field, rich, section

#let data = json(bytes(sys.inputs.data))
#let vals = data.values
#let rows = data.rows
#let hidden = data.hidden
#let styles = data.at("styles", default: (:))
#let custom-blocks = data.at("customBlocks", default: (:))
#let page-breaks = data.at("pageBreaksBefore", default: (:))
#let doc-layout = data.at("layout", default: (
  fontSizePt: 11,
  margins: "normal",
  lineLeading: "normal",
  showLogo: true,
  showPageNumbers: true,
))

// The establishment logo: a virtual file the server maps for this compile only, passed as
// `sys.inputs.logo` (never from the posted data). Printed when the layout shows the logo.
#let logo-path = sys.inputs.at("logo", default: none)
#let show-logo-image = doc-layout.showLogo and logo-path != none

#let margin-mm = if doc-layout.margins == "narrow" { 12mm } else if doc-layout.margins == "wide" { 24mm } else { 15mm }
#let margin-x-mm = if doc-layout.margins == "narrow" { 10mm } else if doc-layout.margins == "wide" { 20mm } else { 12mm }
#let leading-em = if doc-layout.lineLeading == "compact" { 0.65em } else if doc-layout.lineLeading == "relaxed" { 1.15em } else { 0.9em }

#let resolve-align(id) = {
  let s = styles.at(id, default: none)
  if s == none { return auto }
  let a = s.at("align", default: none)
  if a == "center" { center } else if a == "left" { left } else if a == "right" { right } else { auto }
}

#let resolve-delta(id) = {
  let s = styles.at(id, default: none)
  if s == none { return 0 }
  s.at("fontSizeDelta", default: 0)
}

#let val(id) = vals.at(id, default: ((kind: "p", runs: ((text: ""),)),))
#let is-hidden(id) = id in hidden
#let f-inline(id) = field(id, val(id), rich: "inline", align-override: resolve-align(id), size-delta: resolve-delta(id))
#let f-block(id) = field(id, val(id), rich: "block", align-override: resolve-align(id), size-delta: resolve-delta(id))

#let maybe-break(id) = {
  if page-breaks.at(id, default: false) { pagebreak(weak: true) }
}

#let render-custom-blocks(section-id) = {
  let blocks = custom-blocks.at(section-id, default: ())
  for blk in blocks {
    v(4pt)
    if blk.type == "callout" {
      block(
        width: 100%,
        fill: rgb("#f8fafc"),
        stroke: (right: 2.5pt + rgb("#064e3b"), rest: 0.6pt + rgb("#cbd5e1")),
        inset: 8pt,
        radius: 0pt,
        rich(blk.content),
      )
    } else {
      block(width: 100%, rich(blk.content))
    }
  }
}

#let brand-navy = rgb("#064e3b")
#let brand-soft = rgb("#f8fafc")
#let border-gray = rgb("#cbd5e1")
#let table-stroke = rgb("#cbd5e1")
#let header-bg = rgb("#f1f5f9")
#let text-dark = rgb("#0f172a")
#let text-muted = rgb("#475569")

#let is-empty-rich(value) = {
  if value.len() == 0 { return true }
  if value.len() > 1 { return false }
  let first = value.at(0)
  if first.kind == "li" or first.kind == "ol" { return false }
  first.runs.map(r => r.text).join("").trim() == ""
}

#let ruled-block(id, lines: 2) = {
  block(width: 100%, spacing: 4pt, {
    f-block(id)
    if is-empty-rich(val(id)) {
      for _ in range(lines) {
        v(14pt)
        line(length: 100%, stroke: (paint: border-gray, thickness: 0.6pt, dash: "dotted"))
      }
    }
  })
}

#let response-box(title-node, id, lines: 2) = {
  if not is-hidden(id) {
    block(
      width: 100%,
      stroke: 0.6pt + table-stroke,
      radius: 0pt,
      clip: true,
      breakable: true,
      above: 5pt,
      below: 5pt,
      {
        block(
          width: 100%,
          fill: header-bg,
          inset: (x: 8pt, y: 4.5pt),
          stroke: (bottom: 0.6pt + table-stroke),
          text(size: calc.max(8.5pt, doc-layout.fontSizePt * 1pt - 1pt), weight: "bold", fill: text-dark, title-node),
        )
        block(
          width: 100%,
          inset: (x: 8pt, y: 6pt),
          ruled-block(id, lines: lines),
        )
      },
    )
  }
}

#let report-table(columns: auto, align: center + horizon, ..body) = {
  set text(size: calc.max(8pt, doc-layout.fontSizePt * 1pt - 1.5pt))
  show table.cell.where(y: 0): set text(fill: brand-navy, weight: "bold")
  table(
    columns: columns,
    align: align,
    stroke: 0.5pt + table-stroke,
    inset: (x: 5pt, y: 4pt),
    fill: (_, y) => if y == 0 { header-bg } else { none },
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
  block(
    width: 100%,
    fill: header-bg,
    stroke: (right: 3pt + brand-navy, top: 0.6pt + table-stroke, bottom: 0.6pt + table-stroke, left: 0.6pt + table-stroke),
    inset: (x: 8pt, y: 5pt),
    above: 10pt,
    below: 5pt,
    text(size: doc-layout.fontSizePt * 1pt + 0.5pt, weight: "bold", fill: text-dark, f-inline(id)),
  )
}

#let sub-caption(id) = {
  block(
    above: 6pt,
    below: 3pt,
    text(size: calc.max(8.5pt, doc-layout.fontSizePt * 1pt - 0.5pt), weight: "bold", fill: brand-navy, f-inline(id)),
  )
}

#set page(
  paper: "a4",
  margin: (top: margin-mm, bottom: margin-mm, x: margin-x-mm),
  numbering: if doc-layout.showPageNumbers { "1" } else { none },
  footer: context {
    if doc-layout.showPageNumbers and counter(page).get().first() > 1 {
      set text(size: 8pt, fill: text-muted)
      line(length: 100%, stroke: 0.5pt + border-gray)
      v(3pt)
      grid(
        columns: (1fr, 1fr, auto),
        align(right, rich(val("header.establishment"))),
        align(center, rich(val("title.main"))),
        align(left, [صفحة #counter(page).display("1 / 1", both: true)]),
      )
    }
  },
)
#set text(font: ("Amiri", "Traditional Arabic", "Cairo"), lang: "ar", dir: rtl, size: doc-layout.fontSizePt * 1pt, fill: text-dark, fallback: true)
#set par(leading: leading-em, spacing: leading-em + 0.2em)

// --- Cover page ---
#section("cover", is-hidden("cover"), {
  rect(
    width: 100%,
    height: 100%,
    stroke: 1.25pt + text-dark,
    radius: 0pt,
    inset: 1.1cm,
    {
      if doc-layout.showLogo {
        align(center, {
          text(size: 13pt, weight: "bold", fill: text-dark, f-inline("cover.ministry"))
          v(3pt)
          text(size: 11.5pt, weight: "bold", fill: text-dark, f-inline("cover.education"))
        })
        v(10pt)
      }
      let cover-identity = align(right, stack(spacing: 4pt, f-inline("cover.wilaya"), text(weight: "bold", f-inline("cover.establishment"))))
      let cover-year = align(left, text(weight: "bold", f-inline("cover.year")))
      if show-logo-image {
        grid(columns: (1fr, auto, 1fr), column-gutter: 8pt, align: horizon, cover-identity, image(logo-path, height: 20mm), cover-year)
      } else {
        grid(columns: (1fr, auto), cover-identity, cover-year)
      }
      v(1fr)
      align(center, block(
        width: 90%,
        fill: header-bg,
        stroke: 1.25pt + text-dark,
        radius: 0pt,
        inset: (x: 16pt, y: 20pt),
        {
          text(size: 16pt, weight: "bold", fill: text-dark, f-inline("cover.title"))
          v(12pt)
          text(size: 11.5pt, weight: "semibold", fill: text-dark, f-inline("cover.center"))
          v(10pt)
          text(size: 12.5pt, weight: "bold", fill: text-dark, f-inline("cover.period"))
        },
      ))
      v(1fr)
      grid(
        columns: (1fr, 1fr),
        align(center, text(weight: "bold", fill: text-dark, f-inline("cover.sign.director"))),
        align(center, text(weight: "bold", fill: text-dark, f-inline("cover.sign.adviser"))),
      )
      v(24pt)
      align(end, text(size: 9.5pt, fill: text-muted, f-inline("cover.date")))
    },
  )
  pagebreak(weak: true)
})

// --- Body header ---
#let body-establishment = align(start, text(size: 9pt, weight: "bold", f-inline("header.establishment")))
#let body-adviser = align(end, text(size: 9pt, weight: "bold", f-inline("header.adviser")))
#if show-logo-image {
  grid(columns: (1fr, auto, 1fr), column-gutter: 8pt, align: horizon, body-establishment, image(logo-path, height: 12mm), body-adviser)
} else {
  grid(columns: (1fr, 1fr), body-establishment, body-adviser)
}
#v(6pt)
#block(
  width: 100%,
  fill: brand-soft,
  stroke: (right: 3.5pt + brand-navy, left: 3.5pt + brand-navy, top: 0.6pt + table-stroke, bottom: 0.6pt + table-stroke),
  radius: 0pt,
  inset: (x: 12pt, y: 8pt),
  align(center, text(size: 12pt, weight: "bold", fill: text-dark, f-inline("title.main"))),
)
#v(6pt)

// --- 1) Sector statistics ---
#section("sector", is-hidden("sector"), {
  maybe-break("sector")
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
      body-cells.push(table.cell(rowspan: r.levelRowSpan, fill: header-bg, text(fill: brand-navy, strong(f-inline(r.levelLabelId)))))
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
    table.cell(colspan: total-span, fill: brand-soft, text(fill: brand-navy, strong(f-inline("sector.total.label")))),
    ..total-cols.map(c => table.cell(fill: brand-soft, text(fill: brand-navy, strong(f-inline("sector.total." + c))))),
  )

  set text(size: calc.max(8pt, doc-layout.fontSizePt * 1pt - 1.5pt))
  show table.cell.where(y: 0): set text(fill: brand-navy, weight: "bold")
  show table.cell.where(y: 1): set text(fill: brand-navy, weight: "bold")
  table(
    columns: col-spec,
    align: center + horizon,
    stroke: 0.5pt + table-stroke,
    inset: (x: 4pt, y: 3.5pt),
    fill: (_, y) => if y < 2 { header-bg } else { none },
    table.header(..head-row-1, ..head-row-2, repeat: true),
    ..body-cells,
    ..total-row,
  )
})

// --- 2) Information axis ---
#section("information", is-hidden("information"), {
  maybe-break("information")
  section-heading("axis2.heading")
  sub-caption("info.students.caption")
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
  sub-caption("info.teachers.caption")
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
  render-custom-blocks("information")
})

// --- 3) Guidance axis ---
#section("guidance", is-hidden("guidance"), {
  maybe-break("guidance")
  section-heading("axis3.heading")
  simple-table(("guidance.h.activity", "guidance.h.period", "guidance.h.notes"), rows.guidance)
  render-custom-blocks("guidance")
})

// --- 4) Care axis ---
#section("care", is-hidden("care"), {
  maybe-break("care")
  section-heading("axis4.heading")
  let care-heads = ("care.h.level", "care.h.count", "care.h.topic", "care.h.intervention", "care.h.notes")
  let care-cols = (1.3fr, 0.7fr, 1.8fr, 1.5fr, 1.3fr)

  sub-caption("care.interviews.caption")
  report-table(
    columns: care-cols,
    table.header(..care-heads.map(id => strong(f-inline(id))), repeat: true),
    ..rows.careInterviews.map(row => row.map(id => f-inline(id))).flatten(),
    table.cell(fill: brand-soft, text(fill: brand-navy, strong(f-inline("care.total.label")))),
    table.cell(fill: brand-soft, text(fill: brand-navy, strong(f-inline("care.interviews.total.count")))),
    table.cell(fill: brand-soft, []),
    table.cell(fill: brand-soft, []),
    table.cell(fill: brand-soft, []),
  )

  v(6pt)
  sub-caption("care.general.caption")
  let gen-heads = ("care.h.group", "care.h.count", "care.h.topic", "care.h.intervention", "care.h.notes")
  report-table(
    columns: care-cols,
    table.header(..gen-heads.map(id => strong(f-inline(id))), repeat: true),
    ..rows.careGeneral.map(row => row.map(id => f-inline(id))).flatten(),
  )

  v(6pt)
  sub-caption("care.followups.caption")
  report-table(
    columns: care-cols,
    table.header(..care-heads.map(id => strong(f-inline(id))), repeat: true),
    ..rows.careFollowups.map(row => row.map(id => f-inline(id))).flatten(),
    table.cell(fill: brand-soft, text(fill: brand-navy, strong(f-inline("care.total.label")))),
    table.cell(fill: brand-soft, text(fill: brand-navy, strong(f-inline("care.followup.total.count")))),
    table.cell(fill: brand-soft, []),
    table.cell(fill: brand-soft, []),
    table.cell(fill: brand-soft, []),
  )

  v(6pt)
  sub-caption("care.sample.caption")
  simple-table(("care.sample.h.status", "care.sample.h.count", "care.sample.h.problems"), rows.careSample)

  v(4pt)
  response-box([#f-inline("care.repeaters.title") — #f-inline("care.repeaters.label")], "care.repeaters.intervention", lines: 1)

  for item in rows.careBlankItems {
    response-box(f-inline(item.titleId), item.bodyId, lines: item.lines)
  }
  render-custom-blocks("care")
})

// --- 5) Evaluation axis ---
#section("evaluation", is-hidden("evaluation"), {
  maybe-break("evaluation")
  section-heading("axis5.heading")
  if rows.hasExam {
    sub-caption("eval.exam.title")
    block(below: 4pt, text(size: 9.5pt, fill: text-muted, f-inline("eval.exam.session")))
    simple-table(rows.examHeaderIds, rows.examRows)
    v(4pt)
    response-box(f-inline("eval.exam.comment.label"), "eval.exam.comment", lines: 3)
  }

  for item in rows.evalItems {
    response-box(f-inline(item.titleId), item.bodyId, lines: item.lines)
  }
  render-custom-blocks("evaluation")
})

// --- 6) Free text ---
#section("free-text", is-hidden("free-text"), {
  maybe-break("free-text")
  section-heading("free.heading")
  response-box(f-inline("free.comment.label"), "free.comment", lines: 3)
  response-box(f-inline("free.difficulties.label"), "free.difficulties", lines: 3)
  render-custom-blocks("free-text")
})

// --- Signatures ---
#section("signatures", is-hidden("signatures"), {
  maybe-break("signatures")
  v(14pt)
  line(length: 100%, stroke: 0.5pt + border-gray)
  v(8pt)
  align(end, text(size: 9.5pt, fill: text-muted, stack(dir: ltr, spacing: 6pt, f-inline("sign.date"), f-inline("sign.place"))))
  v(14pt)
  grid(
    columns: (1fr, 1fr),
    align(center, text(weight: "bold", fill: brand-navy, f-inline("sign.director"))),
    align(center, text(weight: "bold", fill: brand-navy, f-inline("sign.adviser"))),
  )
})

// --- Appendix: the journal tally by activity type, on its own page ---
#section("tally", is-hidden("tally"), {
  pagebreak(weak: true)
  section-heading("tally.heading")
  let heads = ("tally.h.type", "tally.h.count", "tally.h.beneficiaries", "tally.h.hours")
  report-table(
    columns: (2fr, 1fr, 1fr, 1fr),
    table.header(..heads.map(id => strong(f-inline(id))), repeat: true),
    ..rows.tally.map(row => row.map(id => f-inline(id))).flatten(),
    ..rows.tallyTotal.map(id => table.cell(fill: brand-soft, text(fill: brand-navy, strong(f-inline(id))))),
  )
  render-custom-blocks("tally")
})
