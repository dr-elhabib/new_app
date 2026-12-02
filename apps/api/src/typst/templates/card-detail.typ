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

#doc-page-rules(edits, header, "بطاقة تقنية", {
  doc-official-header(header, "doc.title", s-val(data.at("titleAr", default: none), fallback: "بطاقة تقنية"), edits, subtitle: s-val(data.at("category", default: none), fallback: ""))

  doc-section("card-info", "معلومات البطاقة", edits, {
    doc-section-heading("sec.info", "المعطيات الأساسية", edits)
    doc-styled-table(
      columns: (1fr, 1.2fr, 1.2fr, 1.2fr),
      table.header([#strong("المجال")], [#strong("الفئة المستهدفة")], [#strong("الوسائل المادية")], [#strong("الوسائل البشرية")], repeat: true),
      s-val(data.at("category", default: none)),
      if audiences.len() > 0 { audiences.map(a => s-val(a.at("nameAr", default: none))).join("، ") } else { "—" },
      s-val(data.at("materielToots", default: none)),
      if human-tools.len() > 0 { human-tools.map(h => s-val(h.at("nameAr", default: h.at("titleAr", default: none)))).join("، ") } else { "—" },
    )

    if objectives.len() > 0 {
      v(6pt)
      block(width: 100%, inset: 6pt, stroke: 0.6pt + rgb("#1F2937"), radius: 0pt, {
        strong("الأهداف العامة:")
        v(3pt)
        for obj in objectives {
          [- #s-val(obj.at("titleAr", default: none)) \ ]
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
          [- #s-val(ot.at("titleAr", default: ot.at("reference", default: none))) \ ]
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
