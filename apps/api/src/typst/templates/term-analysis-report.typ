#import "oria.typ": doc-field, doc-section
#import "doc-theme.typ": border-slate, doc-custom-blocks, doc-empty-row, doc-page-rules, doc-rich, doc-signatures, format-directorate, s-val, surface-tint, text-muted, text-secondary

#let payload = json(bytes(sys.inputs.data))
#let data = payload.at("data", default: (:))
#let edits = payload.at("edits", default: (:))
#let header = data.at("header", default: (:))

#let term-label = data.at("termLabelAr", default: "الفصل الأول")
#let est = data.at("establishment", default: (:))
#let levels = data.at("levels", default: ())
#let streams = data.at("streams", default: ())
#let classes = data.at("classes", default: ())
#let subjects = data.at("subjects", default: ())
#let progress = data.at("progress", default: none)
#let by-diagnosis = data.at("byDiagnosis", default: ())
#let proposed-groups = data.at("proposedGroups", default: ())
#let yoy = data.at("yearOverYear", default: none)

#let clr-black = rgb("#111827")
#let clr-crimson = rgb("#b91c1c")
#let clr-emerald = rgb("#166534")

#let fmt-num(v) = if v == none { "—" } else { str(calc.round(v, digits: 2)) }
#let fmt-pct(v) = if v == none { "—" } else { str(calc.round(v, digits: 1)) + "%" }
#let fmt-delta(v) = if v == none { "—" } else if v > 0 { "+" + str(calc.round(v, digits: 2)) } else { str(calc.round(v, digits: 2)) }

#let section-heading(num, id, default-label) = {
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

#let styled-table(columns: auto, align: center + horizon, ..body) = {
  set text(size: 8.5pt, fill: text-secondary)
  show table.cell.where(y: 0): set text(fill: white, weight: "bold", size: 8.5pt)
  table(
    columns: columns,
    align: align,
    stroke: 0.5pt + border-slate,
    inset: (x: 5pt, y: 6pt),
    fill: (_, y) => if y == 0 { clr-black } else if calc.even(y) { surface-tint } else { white },
    ..body,
  )
}

#let kpi-card(label, value, sub) = {
  box(
    width: 100%,
    radius: 4pt,
    inset: (x: 8pt, y: 8pt),
    fill: white,
    stroke: (top: 2pt + clr-black, right: 0.6pt + border-slate, bottom: 0.6pt + border-slate, left: 0.6pt + border-slate),
    align(center, {
      set par(leading: 0.9em)
      block(below: 5pt, text(size: 8pt, fill: text-muted, label))
      block(below: 5pt, text(size: 12.5pt, weight: "bold", fill: clr-black, str(value)))
      block(below: 0pt, text(size: 7.5pt, fill: text-secondary, sub))
    }),
  )
}

#let group-rows(items, name-fn, show-rank: false) = {
  if items.len() == 0 {
    return doc-empty-row(1, "لا توجد معطيات.")
  }
  let cols = if show-rank {
    (1.4fr, 0.7fr, 0.7fr, 0.7fr, 0.9fr, 0.9fr, 0.8fr, 0.8fr, 0.8fr, 0.8fr)
  } else {
    (1.6fr, 0.7fr, 0.7fr, 0.9fr, 0.9fr, 0.8fr, 0.8fr, 0.8fr, 0.8fr)
  }
  let hdr = if show-rank {
    table.header([#strong("الفئة")], [#strong("الرتبة")], [#strong("التعداد")], [#strong("بمعدل")], [#strong("المعدل")], [#strong("النجاح")], [#strong("أقل من 10")], [#strong("المعيدون")], [#strong("أعلى")], [#strong("أدنى")], repeat: true)
  } else {
    table.header([#strong("الفئة")], [#strong("التعداد")], [#strong("بمعدل")], [#strong("المعدل")], [#strong("النجاح")], [#strong("أقل من 10")], [#strong("المعيدون")], [#strong("أعلى")], [#strong("أدنى")], repeat: true)
  }
  styled-table(
    columns: cols,
    hdr,
    ..items.map(g => {
      let avg = g.at("average", default: none)
      let avg-clr = if avg == none { text-muted } else if avg < 10 { clr-crimson } else { clr-emerald }
      let base = (
        str(g.at("headcount", default: 0)),
        str(g.at("withAverage", default: 0)),
        text(weight: "bold", fill: avg-clr, fmt-num(avg)),
        fmt-pct(g.at("passRate", default: none)),
        str(g.at("below10Count", default: 0)),
        str(g.at("repeaters", default: 0)),
        fmt-num(g.at("highest", default: none)),
        fmt-num(g.at("lowest", default: none)),
      )
      if show-rank {
        let rk = g.at("rankInLevel", default: none)
        (align(right, strong(name-fn(g))), if rk == none { "—" } else { str(rk) }, ..base)
      } else {
        (align(right, strong(name-fn(g))), ..base)
      }
    }).flatten(),
  )
}

#doc-page-rules(edits, header, "تقرير تحليل نتائج " + term-label, {
  set text(font: ("Amiri", "Traditional Arabic", "Cairo"), fallback: true)
  set par(leading: 0.85em, spacing: 1.05em)

  let wilaya = format-directorate(header.at("wilaya", default: none))
  let est-name = s-val(header.at("establishmentName", default: header.at("establishment", default: none)), fallback: "المؤسسة")
  let year = s-val(header.at("schoolYearLabel", default: header.at("schoolYear", default: none)), fallback: "")
  let adviser = s-val(header.at("adviserName", default: none), fallback: "مستشار التوجيه")

  align(center, {
    set par(leading: 0.7em)
    text(size: 12pt, weight: "bold", fill: clr-black, [الجمهورية الجزائرية الديمقراطية الشعبية])
    v(5pt)
    text(size: 10.5pt, weight: "bold", fill: text-secondary, [وزارة التربية الوطنية])
  })
  v(10pt)
  grid(
    columns: (1fr, 1fr),
    align(right, stack(spacing: 6pt, text(size: 9pt, weight: "bold", fill: clr-black, wilaya), text(size: 9.5pt, weight: "bold", fill: clr-black, est-name), text(size: 8.5pt, fill: text-muted, [مصلحة التوجيه والإرشاد المدرسي والمهني]))),
    align(left, stack(spacing: 6pt, text(size: 9pt, fill: text-secondary, [السنة الدراسية: #year]), text(size: 9pt, fill: text-secondary, [مستشار التوجيه: #adviser]), text(size: 8.5pt, fill: text-muted, [الفترة: #term-label]))),
  )
  v(10pt)

  box(
    width: 100%,
    radius: 4pt,
    fill: surface-tint,
    stroke: (left: 3pt + clr-black, right: 3pt + clr-black, top: 0.6pt + border-slate, bottom: 0.6pt + border-slate),
    inset: (x: 12pt, y: 12pt),
    align(center, stack(
      spacing: 8pt,
      text(size: 14pt, weight: "bold", fill: clr-black, doc-field("doc.title", doc-rich("تقرير تحليل نتائج " + term-label), edits)),
      text(size: 9pt, fill: text-secondary, "مبني على النسخة المحفوظة"),
    )),
  )
  v(8pt)

  // 1. Establishment Summary & Gender Breakdown
  doc-section("summary", "ملخص المؤسسة وتوزيع الجنس", edits, {
    section-heading(1, "sec.summary", "ملخص المؤسسة وتوزيع الجنس")
    let by-gender = est.at("byGender", default: (:))
    let m = by-gender.at("M", default: (:))
    let f = by-gender.at("F", default: (:))
    grid(
      columns: (1fr, 1fr, 1fr, 1fr),
      column-gutter: 8pt,
      kpi-card("معدل المؤسسة", fmt-num(est.at("average", default: none)), "تطور: " + fmt-delta(est.at("progress", default: none))),
      kpi-card("نسبة النجاح", fmt-pct(est.at("passRate", default: none)), str(est.at("passCount", default: 0)) + " / " + str(est.at("withAverage", default: 0))),
      kpi-card("التعداد", str(est.at("headcount", default: 0)), "معيدون: " + str(est.at("repeaters", default: 0))),
      kpi-card("أقل من 10", str(est.at("below10Count", default: 0)), "أعلى: " + fmt-num(est.at("highest", default: none)) + " | أدنى: " + fmt-num(est.at("lowest", default: none))),
    )
    v(8pt)
    group-rows(
      (
        (..est, label: "المؤسسة (الكل)"),
        (..m, label: "الذكور"),
        (..f, label: "الإناث"),
      ),
      g => g.at("label", default: ""),
    )
    doc-custom-blocks("summary", edits)
  })

  // 2. Year-over-Year Comparison (when previous year snapshot exists)
  if yoy != none {
    doc-section("yoy", "المقارنة مع السنة الماضية", edits, {
      section-heading(2, "sec.yoy", "المقارنة مع السنة الماضية (" + yoy.at("previousYearLabel", default: "") + ")")
      let yoy-est = yoy.at("establishment", default: (:))
      let yoy-lvls = yoy.at("levels", default: ())
      let all-yoy = ((levelCode: "المؤسسة", levelLabelAr: "المؤسسة", ..yoy-est),) + yoy-lvls
      styled-table(
        columns: (1.2fr, 1fr, 1fr, 0.9fr, 1fr, 1fr, 0.9fr),
        table.header([#strong("المستوى")], [#strong("معدل حالي")], [#strong("معدل سابق")], [#strong("الفرق")], [#strong("نجاح حالي")], [#strong("نجاح سابق")], [#strong("الفرق")], repeat: true),
        ..all-yoy.map(r => (
          align(right, strong(r.at("levelLabelAr", default: r.at("levelCode", default: "")))),
          fmt-num(r.at("currentAverage", default: none)),
          fmt-num(r.at("previousAverage", default: none)),
          fmt-delta(r.at("averageDelta", default: none)),
          fmt-pct(r.at("currentPassRate", default: none)),
          fmt-pct(r.at("previousPassRate", default: none)),
          fmt-delta(r.at("passRateDelta", default: none)),
        )).flatten(),
      )
      doc-custom-blocks("yoy", edits)
    })
  }

  // 3. Levels & Streams
  doc-section("levels", "النتائج حسب المستويات والشعب", edits, {
    section-heading(3, "sec.levels", "النتائج حسب المستويات والشعب")
    group-rows(levels, l => l.at("levelLabelAr", default: l.at("levelCode", default: "")))
    if streams.len() > 0 {
      v(8pt)
      group-rows(streams, s => s.at("streamLabelAr", default: s.at("streamCode", default: "")) + " (" + s.at("levelLabelAr", default: s.at("levelCode", default: "")) + ")", show-rank: true)
    }
    doc-custom-blocks("levels", edits)
  })

  // 4. Classes
  doc-section("classes", "النتائج حسب الأقسام", edits, {
    section-heading(4, "sec.classes", "النتائج حسب الأقسام")
    group-rows(classes, c => c.at("codeAr", default: c.at("code", default: "")), show-rank: true)
    doc-custom-blocks("classes", edits)
  })

  // 5. Subjects
  doc-section("subjects", "النتائج حسب المواد", edits, {
    section-heading(5, "sec.subjects", "النتائج حسب المواد")
    if subjects.len() == 0 {
      doc-empty-row(1, "لا توجد مواد مسجلة.")
    } else {
      styled-table(
        columns: (1.6fr, 0.9fr, 0.7fr, 0.7fr, 0.9fr, 0.9fr, 0.8fr),
        table.header([#strong("المادة")], [#strong("المستوى")], [#strong("الرتبة")], [#strong("العدد")], [#strong("المتوسط")], [#strong("نسبة النجاح")], [#strong("التطور")], repeat: true),
        ..subjects.map(s => (
          align(right, strong(s.at("nameAr", default: ""))),
          if s.at("levelCode", default: none) == none { "المؤسسة" } else { s.at("levelLabelAr", default: s.at("levelCode", default: "")) },
          if s.at("rankInLevel", default: none) == none { "—" } else { str(s.at("rankInLevel", default: 0)) },
          str(s.at("count", default: 0)),
          fmt-num(s.at("mean", default: none)),
          fmt-pct(s.at("passRate", default: none)),
          fmt-delta(s.at("progress", default: none)),
        )).flatten(),
      )
    }
    doc-custom-blocks("subjects", edits)
  })

  // 6. Diagnoses & Proposed Guidance Groups
  doc-section("diagnoses", "التشخيصات والأفواج الإرشادية المقترحة", edits, {
    section-heading(6, "sec.diagnoses", "التشخيصات والأفواج الإرشادية المقترحة")
    if by-diagnosis.len() == 0 and proposed-groups.len() == 0 {
      text(size: 9pt, fill: text-muted, "لا توجد تشخيصات أو أفواج مقترحة مسجلة.")
    } else {
      if by-diagnosis.len() > 0 {
        styled-table(
          columns: (1.8fr, 1.2fr, 0.9fr, 0.9fr),
          table.header([#strong("التشخيص")], [#strong("الفئة")], [#strong("تلاميذ معنيون")], [#strong("أهداف أخرى")], repeat: true),
          ..by-diagnosis.map(g => {
            let d = g.at("diagnosis", default: (:))
            (
              align(right, strong(d.at("titleAr", default: ""))),
              align(right, d.at("categoryAr", default: "")),
              str(g.at("students", default: ()).len()),
              str(g.at("others", default: ()).len()),
            )
          }).flatten(),
        )
        v(8pt)
      }
      if proposed-groups.len() > 0 {
        styled-table(
          columns: (0.6fr, 2.6fr, 1.2fr),
          table.header([#strong("الرقم")], [#strong("اسم الفوج المقترح")], [#strong("عدد التلاميذ")], repeat: true),
          ..proposed-groups.enumerate().map(((idx, g)) => (
            str(idx + 1),
            align(right, strong(g.at("nameAr", default: ""))),
            str(g.at("studentIds", default: ()).len()) + " تلميذ",
          )).flatten(),
        )
      }
    }
    doc-custom-blocks("diagnoses", edits)
  })

  doc-signatures(edits, header: header)
})
