// Shared theme & layout helpers for Oriachad Typst documents.
#import "oria.typ": doc-field, doc-section, doc-table, rich

#let accent-green = rgb("#111827")
#let surface-tint = rgb("#f8fafc")
#let header-bg = rgb("#f1f5f9")
#let border-slate = rgb("#cbd5e1")
#let text-dark = rgb("#0f172a")
#let text-secondary = rgb("#1e293b")
#let text-muted = rgb("#475569")

// Backward-compatible aliases for templates importing these tokens.
#let brand-navy = accent-green
#let brand-soft = surface-tint
#let border-gray = border-slate
#let table-stroke = border-slate

#let s-val(v, fallback: "—") = {
  if v == none { fallback } else {
    let t = str(v).trim()
    if t == "" { fallback } else { t }
  }
}

#let format-directorate(v) = {
  if v == none { "مديرية التربية" } else {
    let t = str(v).trim()
    if t == "" { "مديرية التربية" }
    else if t.starts-with("مديرية التربية") { t }
    else { "مديرية التربية لولاية " + t }
  }
}

#let format-wilaya-city(v) = {
  if v == none { "" } else {
    let t = str(v).trim()
    if t.starts-with("مديرية التربية لولاية ") { t.slice("مديرية التربية لولاية ".len()).trim() }
    else { t }
  }
}

#let doc-rich(v) = ((kind: "p", runs: ((text: str(v)),)),)

// The Algiers calendar day (YYYY-MM-DD) of an API timestamp (`Date.toISOString()`, UTC). Algeria
// is UTC+1 all year. A plain YYYY-MM-DD date is returned as is; none stays none.
#let algiers-date(v) = {
  if v == none { return none }
  let s = str(v)
  if s.len() < 16 or s.at(10) != "T" { return s }
  let utc = datetime(
    year: int(s.slice(0, 4)),
    month: int(s.slice(5, 7)),
    day: int(s.slice(8, 10)),
    hour: int(s.slice(11, 13)),
    minute: int(s.slice(14, 16)),
    second: 0,
  )
  (utc + duration(hours: 1)).display("[year]-[month]-[day]")
}

// Arabic label of every TaskStatus (packages/shared domain/enums.ts).
#let task-status-labels = (
  PLANNED: "مخططة",
  IN_PROGRESS: "قيد الإنجاز",
  PAUSED: "متوقفة مؤقتًا",
  DONE: "منجزة",
  CANCELLED: "ملغاة",
  NOT_COMPLETED: "غير منجزة",
)
#let task-status-ar(s) = task-status-labels.at(str(s), default: s-val(s))

#let doc-empty-row(colspan, msg) = {
  table.cell(
    colspan: colspan,
    inset: (x: 8pt, y: 14pt),
    align(center, text(size: 9.5pt, fill: text-muted, msg)),
  )
}

// A note under a list's heading when the list prints only the first `shown` of `total` rows
// (`noun` names one row: "حالة", "مقابلة"). Nothing when every row is listed.
#let doc-truncation-note(shown, total, noun) = {
  if shown < total {
    block(below: 6pt, text(size: 9pt, fill: text-muted, "يعرض الجدول أول " + str(shown) + " " + noun + " من أصل " + str(total) + "."))
  }
}

#let doc-custom-blocks(section-id, edits) = {
  let custom = edits.at("customBlocks", default: (:))
  let blocks = custom.at(section-id, default: ())
  for blk in blocks {
    v(4pt)
    let btype = blk.at("type", default: "paragraph")
    if btype == "callout" {
      block(
        width: 100%,
        inset: (x: 8pt, y: 6pt),
        fill: surface-tint,
        stroke: (right: 2.5pt + accent-green, top: 0.6pt + border-slate, bottom: 0.6pt + border-slate, left: 0.6pt + border-slate),
        radius: 0pt,
        rich(blk.content),
      )
    } else {
      block(width: 100%, rich(blk.content))
    }
  }
}

#let doc-section-heading(id, default-label, edits) = {
  block(
    width: 100%,
    fill: surface-tint,
    stroke: (right: 3pt + accent-green, top: 0.6pt + border-slate, bottom: 0.6pt + border-slate, left: 0.6pt + border-slate),
    inset: (x: 9pt, y: 6pt),
    above: 12pt,
    below: 7pt,
    text(size: 11pt, weight: "bold", fill: text-dark, doc-field(id, doc-rich(default-label), edits)),
  )
}

#let doc-styled-table(columns: auto, align: center + horizon, ..body) = {
  set text(size: 8.5pt, fill: text-secondary)
  show table.cell.where(y: 0): set text(fill: white, weight: "bold", size: 8.5pt)
  box(
    width: 100%,
    radius: 4pt,
    clip: true,
    stroke: 0.6pt + border-slate,
    table(
      columns: columns,
      align: align,
      stroke: 0.5pt + border-slate,
      inset: (x: 6pt, y: 7pt),
      fill: (_, y) => if y == 0 { accent-green } else if calc.even(y) { surface-tint } else { white },
      ..body,
    ),
  )
}

// The establishment logo: a virtual file the server maps for this compile only, passed as
// `sys.inputs.logo` (never from the posted data). Absent when the adviser has none.
#let establishment-logo = sys.inputs.at("logo", default: none)

#let doc-official-header(header, title-id, default-title, edits, subtitle: none) = {
  let layout = edits.at("layout", default: (:))
  let show-logo = layout.at("showLogo", default: true)
  let wilaya = format-directorate(header.at("wilaya", default: none))
  let est = s-val(header.at("establishmentName", default: header.at("establishment", default: none)), fallback: "المؤسسة")
  let year = s-val(header.at("schoolYearLabel", default: header.at("schoolYear", default: none)), fallback: "")
  let adviser = s-val(header.at("adviserName", default: none), fallback: "مستشار التوجيه")

  if show-logo {
    align(center, {
      set par(leading: 0.7em)
      text(size: 12pt, weight: "bold", fill: text-dark, [الجمهورية الجزائرية الديمقراطية الشعبية])
      v(5pt)
      text(size: 10.5pt, weight: "bold", fill: text-secondary, [وزارة التربية الوطنية])
    })
    v(10pt)
  }

  let identity = align(right, {
    set par(leading: 1.0em)
    stack(spacing: 7pt, text(size: 9pt, weight: "semibold", fill: text-secondary, wilaya), text(size: 9.5pt, weight: "bold", fill: text-dark, est))
  })
  let details = align(left, {
    set par(leading: 1.0em)
    stack(spacing: 7pt, text(size: 9pt, fill: text-muted, if year != "" { [السنة الدراسية: #year] } else { [] }), text(size: 9pt, fill: text-muted, [مستشار التوجيه: #adviser]))
  })
  if show-logo and establishment-logo != none {
    grid(
      columns: (1fr, auto, 1fr),
      column-gutter: 8pt,
      align: horizon,
      identity,
      image(establishment-logo, height: 16mm),
      details,
    )
  } else {
    grid(columns: (1fr, 1fr), identity, details)
  }
  v(12pt)
  box(
    width: 100%,
    radius: 4pt,
    fill: surface-tint,
    stroke: (right: 3pt + accent-green, left: 3pt + accent-green, top: 0.6pt + border-slate, bottom: 0.6pt + border-slate),
    inset: (x: 12pt, y: 12pt),
    align(center, stack(
      spacing: 12pt,
      text(size: 13pt, weight: "bold", fill: text-dark, doc-field(title-id, doc-rich(default-title), edits)),
      if subtitle != none and str(subtitle).trim() != "" {
        text(size: 9.5pt, fill: text-muted, str(subtitle))
      },
    )),
  )
  v(10pt)
}

#let doc-signatures(edits, header: (:)) = {
  let place = format-wilaya-city(header.at("wilaya", default: none))
  let place-text = if place != "" { "حرر بـ " + place + " في: ...................." } else { "حرر في: ...................." }
  doc-section("signatures", "التوقيعات", edits, {
    v(18pt)
    line(length: 100%, stroke: 0.6pt + border-slate)
    v(8pt)
    align(end, text(size: 9.5pt, fill: text-muted, doc-field("sign.place", doc-rich(place-text), edits)))
    v(10pt)
    grid(
      columns: (1fr, 1fr),
      align(center, stack(spacing: 56pt, text(weight: "bold", fill: text-dark, doc-field("sign.adviser", doc-rich("مستشار التوجيه والإرشاد المدرسي والمهني"), edits)), [])),
      align(center, stack(spacing: 56pt, text(weight: "bold", fill: text-dark, doc-field("sign.director", doc-rich("مدير المؤسسة"), edits)), [])),
    )
  })
}

#let doc-page-rules(edits, header, title-str, body) = {
  let layout = edits.at("layout", default: (:))
  let font-pt = layout.at("fontSizePt", default: 11)
  let margins = layout.at("margins", default: "normal")
  let leading = layout.at("lineLeading", default: "normal")
  let show-pages = layout.at("showPageNumbers", default: true)

  let m-top = if margins == "narrow" { 10mm } else if margins == "wide" { 20mm } else { 14mm }
  let m-x = if margins == "narrow" { 10mm } else if margins == "wide" { 18mm } else { 13mm }
  let lead-em = if leading == "compact" { 0.7em } else if leading == "relaxed" { 1.15em } else { 0.85em }
  let est = s-val(header.at("establishmentName", default: header.at("establishment", default: none)), fallback: "")

  set page(
    paper: "a4",
    fill: white,
    margin: (top: m-top, bottom: m-top, x: m-x),
    numbering: if show-pages { "1" } else { none },
    footer: context {
      if show-pages {
        set text(size: 8pt, fill: text-muted)
        line(length: 100%, stroke: 0.6pt + border-slate)
        v(3pt)
        grid(
          columns: (1fr, 1fr, auto),
          align(right, est),
          align(center, title-str),
          align(left, [صفحة #counter(page).display("1 / 1", both: true)]),
        )
      }
    },
  )
  set text(font: ("Amiri", "Traditional Arabic", "Cairo"), lang: "ar", dir: rtl, size: font-pt * 1pt, fill: text-dark, fallback: true)
  set par(leading: lead-em, spacing: lead-em + 0.2em)

  body
}
