#import "oria.typ": doc-section, doc-table
#import "doc-theme.typ": doc-custom-blocks, doc-empty-row, doc-official-header, doc-page-rules, doc-section-heading, doc-signatures, doc-styled-table, s-val

// Data: CardSnapshotResponse from /analyses/cards ({ computedAt, dataset }).
#let payload = json(bytes(sys.inputs.data))
#let data = payload.at("data", default: (:))
#let edits = payload.at("edits", default: (:))
#let header = data.at("header", default: (:))
#let dataset = data.at("dataset", default: (:))
#let est = dataset.at("establishment", default: (:))

#let total-students = est.at("totalStudents", default: 0)
#let classes-count = est.at("classesCount", default: 0)
#let general-avg = est.at("generalAverage", default: none)
#let pass-rate = est.at("passRate", default: none)

#let levels = dataset.at("levels", default: ())
#let classes = dataset.at("classes", default: ())
#let subjects = dataset.at("subjects", default: ())

#let fmt-num(v) = if v == none { "—" } else { str(calc.round(float(v), digits: 2)) }
#let fmt-pct(v) = if v == none { "—" } else { str(calc.round(float(v), digits: 1)) + "%" }

#doc-page-rules(edits, header, "بطاقة التحليل الإحصائي", {
  doc-official-header(
    header,
    "doc.title",
    "بطاقة التحليل والمعطيات الإحصائية",
    edits,
  )

  doc-section("card-establishment", "ملخص المؤسسة", edits, {
    doc-section-heading("sec.establishment", "المؤشرات العامة للمؤسسة", edits)
    doc-styled-table(
      columns: (1fr, 1fr, 1fr, 1fr),
      table.header([#strong("التلاميذ")], [#strong("الأقسام")], [#strong("المعدل العام")], [#strong("نسبة النجاح")], repeat: true),
      str(total-students),
      str(classes-count),
      fmt-num(general-avg),
      fmt-pct(pass-rate),
    )
    doc-custom-blocks("card-establishment", edits)
  })

  if levels.len() > 0 {
    doc-section("card-levels", "المستويات", edits, {
      doc-section-heading("sec.levels", "نتائج المستويات (" + str(levels.len()) + ")", edits)
      doc-table("levels-table", "نتائج المستويات", 4, {
        doc-styled-table(
          columns: (1.5fr, 1fr, 1fr, 1fr),
          table.header([#strong("المستوى")], [#strong("التلاميذ")], [#strong("المعدل")], [#strong("نسبة النجاح")], repeat: true),
          ..levels.map(lv => (
            align(right, s-val(lv.at("label", default: none), fallback: s-val(lv.at("level", default: none)))),
            str(lv.at("studentCount", default: 0)),
            fmt-num(lv.at("average", default: none)),
            fmt-pct(lv.at("passRate", default: none)),
          )).flatten()
        )
      })
      doc-custom-blocks("card-levels", edits)
    })
  }

  if classes.len() > 0 {
    doc-section("card-classes", "الأقسام", edits, {
      doc-section-heading("sec.classes", "نتائج الأقسام (" + str(classes.len()) + ")", edits)
      doc-table("classes-table", "نتائج الأقسام", 4, {
        doc-styled-table(
          columns: (1.5fr, 1fr, 1fr, 1fr),
          table.header([#strong("القسم")], [#strong("التلاميذ")], [#strong("المعدل")], [#strong("نسبة النجاح")], repeat: true),
          ..classes.map(cl => (
            align(right, s-val(cl.at("classCode", default: none))),
            str(cl.at("studentCount", default: 0)),
            fmt-num(cl.at("average", default: none)),
            fmt-pct(cl.at("passRate", default: none)),
          )).flatten()
        )
      })
      doc-custom-blocks("card-classes", edits)
    })
  }

  if subjects.len() > 0 {
    doc-section("card-subjects", "المواد", edits, {
      doc-section-heading("sec.subjects", "نتائج المواد (" + str(subjects.len()) + ")", edits)
      doc-table("subjects-table", "نتائج المواد", 3, {
        doc-styled-table(
          columns: (2fr, 1fr, 1fr),
          table.header([#strong("المادة")], [#strong("المعدل")], [#strong("نسبة النجاح")], repeat: true),
          ..subjects.map(sb => (
            align(right, s-val(sb.at("label", default: none), fallback: s-val(sb.at("code", default: none)))),
            fmt-num(sb.at("average", default: none)),
            fmt-pct(sb.at("passRate", default: none)),
          )).flatten()
        )
      })
      doc-custom-blocks("card-subjects", edits)
    })
  }

  doc-signatures(edits, header: header)
})
