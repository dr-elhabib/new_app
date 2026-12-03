#import "oria.typ": doc-field, doc-section, doc-table
#import "doc-theme.typ": border-slate, doc-custom-blocks, doc-empty-row, doc-page-rules, doc-rich, doc-signatures, format-directorate, format-wilaya-city, header-bg, s-val, surface-tint, text-dark, text-muted, text-secondary

#let payload = json(bytes(sys.inputs.data))
#let data = payload.at("data", default: (:))
#let edits = payload.at("edits", default: (:))
#let header = data.at("header", default: (:))

#let school-type = data.at("schoolType", default: "MIDDLE")
#let is-secondary = school-type == "SECONDARY"
#let summary = data.at("summary", default: (:))
#let est-table = data.at("establishmentTable", default: none)
#let stream-summary = data.at("streamSummaryTable", default: none)
#let stream-tables = data.at("streamTables", default: ())
#let level-tables = data.at("levelTables", default: ())
#let class-tables = data.at("classTables", default: ())
#let subject-details = data.at("subjectDetails", default: ())
#let recommendations = data.at("recommendations", default: ())
#let analysis-result = data.at("result", default: none)

// Monochrome / Black administrative palette (replacing all blue with black/charcoal)
#let clr-black = rgb("#111827")
#let clr-charcoal = rgb("#374151")
#let clr-gray-bar = rgb("#4b5563")
#let clr-gray-line = rgb("#9ca3af")
#let clr-crimson = rgb("#b91c1c")
#let clr-amber = rgb("#c2852c")
#let clr-emerald = rgb("#166534")
#let clr-bg-red = rgb("#fef2f2")
#let clr-bg-amber = rgb("#fffbeb")
#let clr-bg-green = rgb("#f0fdf4")
#let clr-bg-gray = rgb("#f3f4f6")

#let fmt-num(v) = {
  if v == none { "—" } else { str(calc.round(v, digits: 2)) }
}

#let fmt-cnt-pct-stack(cnt, p) = {
  stack(
    spacing: 4pt,
    text(weight: "bold", fill: clr-black, str(cnt)),
    text(size: 7pt, fill: text-muted, "(" + str(calc.round(p, digits: 1)) + "%)"),
  )
}

#let fmt-cnt-pct-inline(cnt, p) = {
  str(cnt) + " (" + str(calc.round(p, digits: 1)) + "%)"
}

// Numbered black badge section heading
#let black-section-heading(num, id, default-label, edits) = {
  block(
    width: 100%,
    above: 12pt,
    below: 8pt,
    {
      grid(
        columns: (auto, 1fr),
        column-gutter: 7pt,
        align: horizon,
        box(
          width: 16pt,
          height: 16pt,
          radius: 3pt,
          fill: clr-black,
          align(center + horizon, text(size: 8.5pt, weight: "bold", fill: white, str(num))),
        ),
        text(size: 11pt, weight: "bold", fill: clr-black, doc-field(id, doc-rich(default-label), edits)),
      )
      v(4pt)
      line(length: 100%, stroke: 0.7pt + border-slate)
    },
  )
}

// Chart sub-heading with right black accent bar
#let chart-sub-heading(label) = {
  block(
    width: 100%,
    fill: surface-tint,
    stroke: (right: 2.5pt + clr-black),
    inset: (x: 8pt, y: 5pt),
    above: 8pt,
    below: 6pt,
    align(right, text(size: 9.5pt, weight: "bold", fill: clr-black, label)),
  )
}

// Black-themed official table with rounded header feel
#let black-styled-table(columns: auto, align: center + horizon, ..body) = {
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
      inset: (x: 5pt, y: 6.5pt),
      fill: (_, y) => if y == 0 { clr-black } else if calc.even(y) { surface-tint } else { white },
      ..body,
    ),
  )
}

// Formal KPI Card
#let kpi-card(label, value, sub, value-color: clr-black) = {
  box(
    width: 100%,
    radius: 4pt,
    inset: (x: 8pt, y: 9pt),
    fill: white,
    stroke: (top: 2pt + clr-black, right: 0.6pt + border-slate, bottom: 0.6pt + border-slate, left: 0.6pt + border-slate),
    align(center, {
      set par(leading: 0.9em)
      block(below: 7pt, text(size: 8pt, fill: text-muted, label))
      block(below: 7pt, text(size: 13pt, weight: "bold", fill: value-color, str(value)))
      block(below: 0pt, text(size: 7.5pt, fill: text-secondary, sub))
    }),
  )
}

// Renders any matrix table (10 statistical rows + 4 diagnostic rows) with solid black header
#let render-matrix-table(tbl, table-id, table-label) = {
  let cols = tbl.at("columns", default: ())
  if cols.len() == 0 {
    return doc-empty-row(1, "لا توجد معطيات كافية لعرض هذا الجدول.")
  }
  let diag = tbl.at("diagnostic", default: (:))
  let total-cols = cols.len() + 1
  let col-widths = (1.5fr,) + range(cols.len()).map(_ => 1fr)
  let cell-size = if cols.len() > 8 { 7.5pt } else { 8pt }

  let metric-row(label, getter, bold-row: false) = {
    let row-cells = (
      table.cell(
        fill: if bold-row { surface-tint } else { white },
        align(right, text(size: cell-size, weight: "bold", fill: clr-black, label)),
      ),
    )
    for c in cols {
      let cell-val = getter(c)
      row-cells.push(
        table.cell(
          fill: if bold-row { surface-tint } else { white },
          text(size: cell-size, fill: text-secondary, cell-val),
        ),
      )
    }
    row-cells
  }

  let diag-row(label, val) = (
    table.cell(
      fill: surface-tint,
      align(right, text(size: 8pt, weight: "bold", fill: clr-black, label)),
    ),
    table.cell(
      colspan: cols.len(),
      fill: white,
      align(right, {
        set par(leading: 1.05em)
        text(size: 8pt, fill: text-secondary, s-val(val))
      }),
    ),
  )

  block(
    breakable: true,
    below: 12pt,
    {
      if tbl.at("subtitleAr", default: "") != "" {
        block(below: 5pt, text(size: 8.5pt, fill: text-muted, tbl.at("titleAr", default: "") + " — " + tbl.at("subtitleAr", default: "")))
      }
      doc-table(table-id, table-label, total-cols, {
        set text(size: cell-size, fill: text-secondary)
        show table.cell.where(y: 0): set text(fill: white, weight: "bold", size: cell-size)
        box(
          width: 100%,
          radius: 4pt,
          clip: true,
          stroke: 0.6pt + border-slate,
          table(
            columns: col-widths,
            align: center + horizon,
            stroke: 0.5pt + border-slate,
            inset: (x: 4pt, y: 5.5pt),
            table.header(
              table.cell(fill: clr-black, strong("المؤشر / المادة")),
              ..cols.map(c => table.cell(fill: clr-black, strong(c.at("labelAr", default: "")))),
              repeat: true,
            ),
            ..metric-row("المعدل العام", c => {
              let m = c.at("mean", default: none)
              let clr = if m == none { text-muted } else if m < 10 { clr-crimson } else { clr-black }
              text(weight: "bold", fill: clr, fmt-num(m))
            }, bold-row: true),
            ..metric-row("أعلى علامة", c => fmt-num(c.at("max", default: none))),
            ..metric-row("أدنى علامة", c => fmt-num(c.at("min", default: none))),
            ..metric-row("أكثر من 10", c => fmt-cnt-pct-stack(c.at("above10Count", default: 0), c.at("above10Pct", default: 0))),
            ..metric-row("أقل من 10", c => fmt-cnt-pct-stack(c.at("below10Count", default: 0), c.at("below10Pct", default: 0))),
            ..metric-row("من 0 إلى 05", c => fmt-cnt-pct-stack(c.at("b0_5Count", default: 0), c.at("b0_5Pct", default: 0))),
            ..metric-row("من 05 إلى 10", c => fmt-cnt-pct-stack(c.at("b5_10Count", default: 0), c.at("b5_10Pct", default: 0))),
            ..metric-row("من 10 إلى 15", c => fmt-cnt-pct-stack(c.at("b10_15Count", default: 0), c.at("b10_15Pct", default: 0))),
            ..metric-row("من 15.01 إلى 20", c => fmt-cnt-pct-stack(c.at("b15_20Count", default: 0), c.at("b15_20Pct", default: 0))),
            ..metric-row("الانحراف المعياري", c => text(weight: "bold", fill: clr-black, fmt-num(c.at("stdDev", default: none))), bold-row: true),
            ..diag-row("إسم التشخيص والملاحظات", diag.at("diagnosisName", default: "—")),
            ..diag-row("مظهر التشخيص", diag.at("manifestation", default: "—")),
            ..diag-row("التوجيهات", diag.at("guidance", default: "—")),
            ..diag-row("الإجراءات", diag.at("procedures", default: "—")),
          ),
        )
      })
    },
  )
}

// Vector Chart أ: Subject Mean & Pass Rate Horizontal Bar Chart
#let chart-subject-performance(cols) = {
  let items = cols.filter(c => c.at("count", default: 0) > 0)
  if items.len() == 0 { return [] }
  let bar-w = 235pt
  let threshold-x = bar-w * 0.5

  chart-sub-heading("أ- مقارنة أداء المواد الدراسية (المعدل من 20 ونسبة النجاح ≥ 10)")
  block(below: 6pt, text(size: 7.5pt, fill: text-muted, "يمثل الخط العمودي المتقطع عتبة النجاح القانونية (10.00 / 20)."))
  box(
    width: 100%,
    radius: 4pt,
    inset: 10pt,
    stroke: 0.6pt + border-slate,
    fill: white,
    stack(
      spacing: 6pt,
      ..items.map(c => {
        let m = c.at("mean", default: 0)
        let mean-val = if m == none { 0 } else { calc.max(0, calc.min(20, m)) }
        let pct-val = c.at("above10Pct", default: 0)
        let is-annual = c.at("code", default: "") == "ANNUAL"
        let fill-clr = if is-annual { clr-black } else if mean-val >= 12 { clr-emerald } else if mean-val >= 10 { clr-gray-bar } else { clr-crimson }
        let w = bar-w * (mean-val / 20.0)
        grid(
          columns: (95pt, bar-w, 1fr),
          column-gutter: 8pt,
          align: horizon,
          align(right, text(size: 8pt, weight: if is-annual { "bold" } else { "regular" }, fill: clr-black, c.at("labelAr", default: ""))),
          box(
            width: bar-w,
            height: 11pt,
            fill: surface-tint,
            stroke: 0.4pt + border-slate,
            {
              place(left + top, rect(width: w, height: 11pt, fill: fill-clr))
              place(left + top, dx: threshold-x, line(start: (0pt, 0pt), end: (0pt, 11pt), stroke: (paint: clr-crimson, thickness: 0.7pt, dash: "dashed")))
            },
          ),
          align(left, text(size: 8pt, fill: text-secondary, "معدل: " + strong(fmt-num(m)) + " | " + str(calc.round(pct-val, digits: 1)) + "%")),
        )
      }),
    ),
  )
  v(8pt)
}

// Vector Chart ب / د: Stacked Grade Distribution Chart (charcoal/black instead of blue for [10-15])
#let chart-grade-distribution(title, items) = {
  let valid = items.filter(c => c.at("count", default: 0) > 0)
  if valid.len() == 0 { return [] }
  let bar-w = 240pt
  chart-sub-heading(title)
  box(
    width: 100%,
    radius: 4pt,
    inset: 10pt,
    stroke: 0.6pt + border-slate,
    fill: white,
    {
      block(
        below: 8pt,
        align(center, stack(
          dir: ltr,
          spacing: 14pt,
          ..((clr-crimson, "من 0 إلى 05"), (clr-amber, "من 05 إلى 10"), (clr-charcoal, "من 10 إلى 15"), (clr-emerald, "من 15.01 إلى 20")).map(((clr, lbl)) => box({
            box(width: 8pt, height: 8pt, fill: clr)
            h(4pt)
            text(size: 7.5pt, fill: text-dark, lbl)
          })),
        )),
      )
      stack(
        spacing: 6pt,
        ..valid.map(c => {
          let p1 = c.at("b0_5Pct", default: 0)
          let p2 = c.at("b5_10Pct", default: 0)
          let p3 = c.at("b10_15Pct", default: 0)
          let p4 = c.at("b15_20Pct", default: 0)
          let seg(p, clr) = {
            if p <= 0 { return none }
            let w = bar-w * (p / 100.0)
            box(width: w, height: 12pt, fill: clr, align(center + horizon, if p >= 10 { text(size: 6.5pt, weight: "bold", fill: white, str(calc.round(p, digits: 1)) + "%") }))
          }
          grid(
            columns: (95pt, bar-w, 1fr),
            column-gutter: 8pt,
            align: horizon,
            align(right, text(size: 8pt, fill: clr-black, c.at("labelAr", default: ""))),
            box(
              width: bar-w,
              height: 12pt,
              stroke: 0.4pt + border-slate,
              stack(
                dir: ltr,
                ..((p1, clr-crimson), (p2, clr-amber), (p3, clr-charcoal), (p4, clr-emerald)).map(((p, clr)) => seg(p, clr)).filter(x => x != none),
              ),
            ),
            align(left, text(size: 7.5pt, weight: "bold", fill: clr-black, "≥ 10: " + str(calc.round(p3 + p4, digits: 1)) + "%")),
          )
        }),
      )
    },
  )
  v(8pt)
}

// Vector Chart ج: Dispersion / Spread Whisker Plot (black circles & charcoal lines)
#let chart-dispersion(cols) = {
  let valid = cols.filter(c => c.at("count", default: 0) > 0 and c.at("mean", default: none) != none)
  if valid.len() == 0 { return [] }
  let track-w = 235pt
  chart-sub-heading("ج- مخطط التشتت والفوارق (أدنى علامة — المعدل — الانحراف المعياري — أعلى علامة)")
  block(below: 6pt, text(size: 7.5pt, fill: text-muted, "يوضح مدى تجانس النتائج (انحراف ضعيف) أو تفاوتها الحاد بين التلاميذ (انحراف مرتفع). النقطة الداكنة تمثل المعدل العام."))
  box(
    width: 100%,
    radius: 4pt,
    inset: 10pt,
    stroke: 0.6pt + border-slate,
    fill: white,
    {
      stack(
        spacing: 7pt,
        ..valid.map(c => {
          let mn = calc.max(0, calc.min(20, c.at("min", default: 0)))
          let mx = calc.max(0, calc.min(20, c.at("max", default: 20)))
          let avg = calc.max(0, calc.min(20, c.at("mean", default: 10)))
          let sd = c.at("stdDev", default: 0)
          let sd-val = if sd == none { 0 } else { sd }

          let x-mn = track-w * (mn / 20.0)
          let x-mx = track-w * (mx / 20.0)
          let x-avg = track-w * (avg / 20.0)

          grid(
            columns: (95pt, track-w, 1fr),
            column-gutter: 8pt,
            align: horizon,
            align(right, text(size: 8pt, fill: clr-black, c.at("labelAr", default: ""))),
            box(
              width: track-w,
              height: 12pt,
              {
                place(left + top, dy: 6pt, line(start: (0pt, 0pt), end: (track-w, 0pt), stroke: (paint: border-slate, thickness: 0.4pt, dash: "dotted")))
                place(left + top, dy: 4.5pt, dx: x-mn, rect(width: calc.max(2pt, x-mx - x-mn), height: 3pt, radius: 1.5pt, fill: clr-gray-line))
                place(left + top, dy: 2pt, dx: calc.max(0pt, x-avg - 4pt), circle(radius: 4pt, fill: white, stroke: 1.2pt + clr-black))
                place(left + top, dy: 3.8pt, dx: calc.max(0pt, x-avg - 2.2pt), circle(radius: 2.2pt, fill: clr-black))
              },
            ),
            align(left, text(size: 7.5pt, fill: text-muted, "[" + fmt-num(mn) + " - " + fmt-num(mx) + "] | σ=" + fmt-num(sd-val))),
          )
        }),
      )
      v(4pt)
      grid(
        columns: (95pt, track-w, 1fr),
        column-gutter: 8pt,
        [],
        grid(
          columns: (1fr, 1fr, 1fr, 1fr, 1fr),
          align(left, text(size: 7pt, fill: text-muted, "0")),
          align(center, text(size: 7pt, fill: text-muted, "5")),
          align(center, text(size: 7pt, fill: text-muted, "10")),
          align(center, text(size: 7pt, fill: text-muted, "15")),
          align(right, text(size: 7pt, fill: text-muted, "20")),
        ),
        [],
      )
    },
  )
  v(8pt)
}

#doc-page-rules(edits, header, "تقرير تحليل نتائج الماضي الدراسي", {
  set text(font: ("Amiri", "Traditional Arabic", "Cairo"), fallback: true)
  set par(leading: 0.85em, spacing: 1.05em)
  let type-badge = if is-secondary { "مرحلة التعليم الثانوي" } else { "مرحلة التعليم المتوسط" }
  let wilaya = format-directorate(header.at("wilaya", default: none))
  let est = s-val(header.at("establishmentName", default: header.at("establishment", default: none)), fallback: "المؤسسة")
  let year = s-val(header.at("schoolYearLabel", default: header.at("schoolYear", default: none)), fallback: "")
  let adviser = s-val(header.at("adviserName", default: none), fallback: "مستشار التوجيه")

  // Official Algerian Header
  align(center, {
    set par(leading: 0.7em)
    text(size: 12pt, weight: "bold", fill: clr-black, [الجمهورية الجزائرية الديمقراطية الشعبية])
    v(5pt)
    text(size: 10.5pt, weight: "bold", fill: text-secondary, [وزارة التربية الوطنية])
  })
  v(10pt)
  {
    set par(leading: 1.0em)
    grid(
      columns: (1fr, 1fr),
      align(right, stack(spacing: 7pt, text(size: 9pt, weight: "bold", fill: clr-black, wilaya), text(size: 9.5pt, weight: "bold", fill: clr-black, est), text(size: 8.5pt, fill: text-muted, [مصلحة التوجيه والإرشاد المدرسي والمهني]))),
      align(left, stack(spacing: 7pt, text(size: 9pt, fill: text-secondary, [السنة الدراسية: #year]), text(size: 9pt, fill: text-secondary, [مستشار التوجيه: #adviser]), text(size: 8.5pt, fill: text-muted, [المرجع: ............ / ت.إ.م.م]))),
    )
  }
  v(12pt)

  // Rounded Title Banner with Black Vertical Bars
  box(
    width: 100%,
    radius: 4pt,
    fill: surface-tint,
    stroke: (left: 3pt + clr-black, right: 3pt + clr-black, top: 0.6pt + border-slate, bottom: 0.6pt + border-slate),
    inset: (x: 12pt, y: 14pt),
    align(center, stack(
      spacing: 14pt,
      text(size: 14pt, weight: "bold", fill: clr-black, doc-field("doc.title", doc-rich("تقرير تحليل نتائج الماضي الدراسي"), edits)),
      text(size: 9.5pt, weight: "semibold", fill: clr-emerald, type-badge),
    )),
  )
  v(8pt)

  // 1. General Summary
  doc-section("exec-summary", "البطاقة الإحصائية العامة", edits, {
    black-section-heading(1, "sec.summary", "البطاقة الإحصائية العامة (" + type-badge + ")", edits)
    grid(
      columns: (1fr, 1fr, 1fr, 1fr),
      column-gutter: 8pt,
      kpi-card("التعداد العام للتلاميذ", summary.at("totalStudents", default: 0), "مع معطيات: " + str(summary.at("withDataCount", default: 0)) + " | بدون: " + str(summary.at("noDataCount", default: 0))),
      kpi-card("المعدل العام للمؤسسة", fmt-num(summary.at("overallMean", default: none)) + " / 20", "أعلى: " + fmt-num(summary.at("highestMark", default: none)) + " | أدنى: " + fmt-num(summary.at("lowestMark", default: none)), value-color: clr-emerald),
      kpi-card("نسبة النجاح (≥ 10)", str(calc.round(summary.at("passRate", default: 0), digits: 1)) + "%", "الانحراف المعياري: " + fmt-num(summary.at("stdDev", default: none)), value-color: clr-emerald),
      kpi-card("الأفواج الإرشادية المقترحة", summary.at("proposedGroupsCount", default: 0), "إجمالي التشخيصات: " + str(summary.at("findingsCount", default: 0))),
    )
    v(6pt)
    doc-custom-blocks("exec-summary", edits)
  })

  // 2. Adviser Guidance & Recommendations
  doc-section("adviser-support", "قراءة مستشار التوجيه والتوصيات العملية", edits, {
    black-section-heading(2, "sec.adviser", "قراءة مستشار التوجيه والتوصيات العملية", edits)
    if recommendations.len() == 0 {
      text(size: 9pt, fill: text-muted, "لا توجد توصيات مسجلة حالياً.")
    } else {
      black-styled-table(
        columns: (1.2fr, 1.8fr, 2.5fr),
        table.header([#strong("المحور والأولوية")], [#strong("المعاينة الإحصائية")], [#strong("الإجراء التربوي والإرشادي المقترح")], repeat: true),
        ..recommendations.map(rec => {
          let p = rec.at("priority", default: "INFO")
          let (badge-lbl, badge-bg, badge-fg) = if p == "CRITICAL" {
            ("أولوية قصوى", clr-bg-red, clr-crimson)
          } else if p == "HIGH" {
            ("أولوية عالية", clr-bg-amber, clr-amber)
          } else if p == "MEDIUM" {
            ("متابعة", clr-bg-gray, clr-black)
          } else {
            ("مؤشر إيجابي", clr-bg-green, clr-emerald)
          }
          (
            align(right, stack(
              spacing: 6pt,
              strong(text(fill: clr-black, rec.at("categoryAr", default: ""))),
              box(radius: 3pt, inset: (x: 7pt, y: 4pt), fill: badge-bg, stroke: 0.4pt + badge-fg, text(size: 7pt, weight: "bold", fill: badge-fg, badge-lbl)),
            )),
            align(right, {
              set par(leading: 1.05em)
              stack(spacing: 6pt, strong(text(fill: clr-black, rec.at("titleAr", default: ""))), text(size: 8pt, rec.at("detailAr", default: "")))
            }),
            align(right, {
              set par(leading: 1.05em)
              rec.at("actionAr", default: "")
            }),
          )
        }).flatten(),
      )
    }
    doc-custom-blocks("adviser-support", edits)
  })

  // 3. Advanced Charts
  doc-section("advanced-charts", "الرسوم البيانية التحليلية المتقدمة", edits, {
    black-section-heading(3, "sec.charts", "الرسوم البيانية التحليلية المتقدمة", edits)
    let est-cols = if est-table != none { est-table.at("columns", default: ()) } else { () }
    let has-chart-data = est-cols.filter(c => c.at("count", default: 0) > 0).len() > 0
    if not has-chart-data {
      box(
        width: 100%,
        radius: 4pt,
        inset: (x: 10pt, y: 8pt),
        fill: surface-tint,
        stroke: 0.6pt + border-slate,
        text(size: 8.5pt, fill: text-muted, "لا توجد علامات مسجلة في السنة الماضية لعرض الرسوم البيانية بعد."),
      )
    } else {
      chart-subject-performance(est-cols)
      chart-grade-distribution("ب- توزيع العلامات حسب الفئات على مستوى المواد والمعدل السنوي", est-cols)
      chart-dispersion(est-cols)
    }

    let comp-items = ()
    if is-secondary and stream-summary != none {
      for c in stream-summary.at("columns", default: ()) {
        comp-items.push((..c, labelAr: "تخصص: " + c.at("labelAr", default: "")))
      }
    }
    for lt in level-tables {
      let ann = lt.at("columns", default: ()).find(c => c.at("code", default: "") == "ANNUAL")
      if ann != none {
        comp-items.push((..ann, labelAr: "مستوى: " + lt.at("levelNameAr", default: "")))
      }
    }
    if comp-items.len() > 0 {
      chart-grade-distribution("د- مقارنة توزيع المعدلات حسب التخصصات والمستويات الدراسية", comp-items)
    }
    doc-custom-blocks("advanced-charts", edits)
  })

  // 4. Establishment-wide general results table
  doc-section("establishment-table", "النتائج العامة على مستوى المؤسسة", edits, {
    black-section-heading(4, "sec.est", "النتائج العامة في الماضي الدراسي على مستوى المؤسسة", edits)
    if est-table != none {
      render-matrix-table(est-table, "est-matrix", "جدول النتائج العامة للمؤسسة")
    }
    doc-custom-blocks("establishment-table", edits)
  })

  // 5. Streams (SECONDARY ONLY), Levels & Classes
  doc-section("scopes-section", "النتائج العامة حسب التخصصات، المستويات والأقسام", edits, {
    black-section-heading(5, "sec.scopes", if is-secondary { "النتائج العامة حسب التخصصات، المستويات والأقسام" } else { "النتائج العامة حسب المستويات والأقسام" }, edits)
    if is-secondary and stream-summary != none {
      render-matrix-table(stream-summary, "stream-summary-matrix", "جدول إجمالي التخصصات حسب المعدل السنوي")
    }
    if is-secondary {
      for (idx, st) in stream-tables.enumerate() {
        render-matrix-table(st, "stream-matrix-" + str(idx), st.at("titleAr", default: "جدول التخصص"))
      }
    }
    for (idx, lt) in level-tables.enumerate() {
      render-matrix-table(lt, "level-matrix-" + str(idx), lt.at("titleAr", default: "جدول المستوى"))
    }
    for (idx, ct) in class-tables.enumerate() {
      render-matrix-table(ct, "class-matrix-" + str(idx), ct.at("titleAr", default: "جدول القسم"))
    }
    doc-custom-blocks("scopes-section", edits)
  })

  // 6. Per-subject Count & Percentage breakdown
  doc-section("subjects-detail", "النتائج التفصيلية حسب كل مادة", edits, {
    black-section-heading(6, "sec.subjects", "النتائج التفصيلية حسب كل مادة (العدد والنسبة)", edits)
    doc-table("subjects-detail-table", "تفصيل المواد", 8, {
      black-styled-table(
        columns: (1.5fr, 0.7fr, 0.7fr, 0.7fr, 1.1fr, 1.1fr, 0.9fr, 0.7fr),
        table.header(
          [#strong("المادة الدراسية")],
          [#strong("المعدل")],
          [#strong("أعلى علامة")],
          [#strong("أدنى علامة")],
          [#strong("أكثر من 10")],
          [#strong("أقل من 10")],
          [#strong("الانحراف")],
          [#strong("العدد")],
          repeat: true,
        ),
        ..if subject-details.len() == 0 {
          (doc-empty-row(8, "لا توجد معطيات مواد مسجلة."),)
        } else {
          subject-details.map(s => {
            let m = s.at("mean", default: none)
            let m-clr = if m == none { text-muted } else if m < 10 { clr-crimson } else { clr-emerald }
            (
              align(right, strong(text(fill: clr-black, s.at("labelAr", default: "")))),
              text(weight: "bold", fill: m-clr, fmt-num(m)),
              fmt-num(s.at("max", default: none)),
              fmt-num(s.at("min", default: none)),
              fmt-cnt-pct-inline(s.at("above10Count", default: 0), s.at("above10Pct", default: 0)),
              fmt-cnt-pct-inline(s.at("below10Count", default: 0), s.at("below10Pct", default: 0)),
              fmt-num(s.at("stdDev", default: none)),
              str(s.at("count", default: 0)),
            )
          }).flatten()
        },
      )
    })
    doc-custom-blocks("subjects-detail", edits)
  })

  // 7. Institutional Findings & Proposed Groups (No individual student lists)
  doc-section("analysis-findings", "التشخيصات التربوية على مستوى المؤسسة والأفواج المقترحة", edits, {
    black-section-heading(7, "sec.findings", "التشخيصات التربوية على مستوى المؤسسة والأفواج المقترحة", edits)
    if analysis-result == none {
      text(size: 9pt, fill: text-muted, "لم يتم تشغيل قواعد التشخيص بعد؛ يُرجى تشغيل تحليل الماضي الدراسي لعرض التشخيصات والأفواج المقترحة.")
    } else {
      let proposed = analysis-result.at("proposedGroups", default: ())
      let non-student-findings = analysis-result.at("findings", default: ()).filter(f => f.at("target", default: (:)).at("kind", default: "") != "STUDENT")

      if non-student-findings.len() > 0 {
        black-styled-table(
          columns: (0.9fr, 1.3fr, 1.5fr, 2.3fr),
          table.header([#strong("النطاق")], [#strong("المعني")], [#strong("التشخيص")], [#strong("مبرر التشخيص")], repeat: true),
          ..non-student-findings.map(f => {
            let tgt = f.at("target", default: (:))
            let kind = tgt.at("kind", default: "")
            let kind-ar = if kind == "CLASS" { "قسم" } else if kind == "LEVEL" { "مستوى" } else if kind == "STREAM" { "تخصص" } else if kind == "SUBJECT" { "مادة" } else if kind == "PROFESSOR" { "أستاذ" } else { kind }
            (
              kind-ar,
              align(right, tgt.at("labelAr", default: "")),
              align(right, f.at("diagnosis", default: (:)).at("titleAr", default: "")),
              align(right, {
                set par(leading: 1.05em)
                f.at("whyAr", default: "")
              }),
            )
          }).flatten(),
        )
        v(8pt)
      }

      if proposed.len() > 0 {
        black-styled-table(
          columns: (0.6fr, 2.6fr, 1.2fr),
          table.header([#strong("الرقم")], [#strong("اسم الفوج الإرشادي المقترح")], [#strong("عدد التلاميذ المعنيين")], repeat: true),
          ..proposed.enumerate().map(((idx, g)) => {
            let num-str = if idx + 1 < 10 { "0" + str(idx + 1) } else { str(idx + 1) }
            (
              num-str,
              align(right, strong(text(fill: clr-black, g.at("nameAr", default: "")))),
              strong(text(fill: clr-black, str(g.at("studentIds", default: ()).len()) + " تلميذ")),
            )
          }).flatten(),
        )
      } else if non-student-findings.len() == 0 {
        text(size: 9pt, fill: text-muted, "لا توجد تشخيصات أو أفواج مقترحة مسجلة حالياً.")
      }
    }
    doc-custom-blocks("analysis-findings", edits)
  })

  doc-signatures(edits, header: header)
})
