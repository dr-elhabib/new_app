#import "oria.typ": doc-field, doc-section, doc-table
#import "doc-theme.typ": doc-custom-blocks, doc-empty-row, doc-official-header, doc-page-rules, doc-rich, doc-section-heading, doc-signatures, doc-styled-table, s-val

#let payload = json(bytes(sys.inputs.data))
#let data = payload.at("data", default: (:))
#let edits = payload.at("edits", default: (:))
#let header = data.at("header", default: (:))
#let steps = data.at("steps", default: ())
#let objectives = data.at("objectives", default: ())
#let audiences = data.at("audiences", default: ())
#let human-tools = data.at("humanTools", default: ())
#let diagnoses = data.at("diagnoses", default: ())
#let official-texts = data.at("officialTexts", default: ())

// TechnicalCardDetail: `category` is the category code; its name comes from `categoryLookup`.
#let category-lookup = data.at("categoryLookup", default: none)
#let category-name = s-val(
  if category-lookup != none { category-lookup.at("nameAr", default: none) } else { none },
  fallback: s-val(data.at("category", default: none)),
)
#let planned-start = data.at("plannedStart", default: none)
#let planned-end = data.at("plannedEnd", default: none)
// The Cairo fonts have no arrow glyph, so the range is worded «من … إلى …».
#let planned-period = if planned-start == none and planned-end == none { "—" } else {
  "من " + s-val(planned-start) + " إلى " + s-val(planned-end)
}
#let person-name(h) = (s-val(h.at("firstName", default: none), fallback: "") + " " + s-val(h.at("lastName", default: none), fallback: "")).trim()
#let official-text-label(ot) = {
  let number = ot.at("number", default: none)
  s-val(ot.at("titleAr", default: none)) + if number != none { " (" + str(number) + ")" } else { "" }
}

#doc-page-rules(edits, header, "بطاقة تقنية", {
  doc-official-header(header, "doc.title", s-val(data.at("titleAr", default: none), fallback: "بطاقة تقنية"), edits, subtitle: category-name)

  doc-section("card-info", "معلومات البطاقة", edits, {
    doc-section-heading("sec.info", "المعطيات الأساسية", edits)
    doc-styled-table(
      columns: (1fr, 1.1fr, 1.2fr, 1.2fr, 1.2fr),
      table.header([#strong("المجال")], [#strong("الفترة المبرمجة")], [#strong("الفئة المستهدفة")], [#strong("الوسائل المادية")], [#strong("الوسائل البشرية")], repeat: true),
      category-name,
      planned-period,
      if audiences.len() > 0 { audiences.map(a => s-val(a.at("nameAr", default: none))).join("، ") } else { "—" },
      s-val(data.at("materielToots", default: none)),
      if human-tools.len() > 0 { human-tools.map(person-name).join("، ") } else { "—" },
    )

    if objectives.len() > 0 {
      v(6pt)
      block(width: 100%, inset: 6pt, stroke: 0.6pt + rgb("#1F2937"), radius: 0pt, {
        strong("الأهداف العامة:")
        v(3pt)
        for obj in objectives {
          [- #s-val(obj.at("contentAr", default: none)) \ ]
        }
      })
    }

    if diagnoses.len() > 0 {
      v(4pt)
      block(width: 100%, inset: 6pt, stroke: 0.6pt + rgb("#1F2937"), radius: 0pt, {
        strong("التشخيصات المرتبطة: ")
        text(diagnoses.map(d => s-val(d.at("titleAr", default: none))).join("، "))
      })
    }

    if official-texts.len() > 0 {
      v(4pt)
      block(width: 100%, inset: 6pt, stroke: 0.6pt + rgb("#1F2937"), radius: 0pt, {
        strong("النصوص المرجعية:")
        v(3pt)
        for ot in official-texts {
          [- #official-text-label(ot) \ ]
        }
      })
    }
    doc-custom-blocks("card-info", edits)
  })

  doc-section("card-steps", "مراحل التنفيذ", edits, {
    doc-section-heading("sec.steps", "الخطوات الإجرائية (" + str(steps.len()) + ")", edits)
    doc-table("card-steps-table", "خطوات البطاقة", 3, {
      doc-styled-table(
        columns: (0.45fr, 2.5fr, 1.1fr),
        table.header([#strong("م")], [#strong("الخطوة")], [#strong("الهدف / المخرج")], repeat: true),
        ..(if steps.len() == 0 {
          (doc-empty-row(3, "لا توجد خطوات مسجلة لهذه البطاقة."),)
        } else {
          steps.map(st => (
            [#st.at("position", default: "")],
            align(right, s-val(st.at("titleAr", default: none))),
            s-val(st.at("target", default: none)),
          )).flatten()
        }),
      )
    })
    doc-custom-blocks("card-steps", edits)
  })

  if data.at("feedback", default: none) != none {
    doc-section("card-feedback", "ملاحظات", edits, {
      doc-section-heading("sec.feedback", "ملاحظات وتوجيهات", edits)
      doc-field("card.feedback", doc-rich(s-val(data.at("feedback", default: none))), edits, rich: "block")
    })
  }

  doc-signatures(edits, header: header)
})
