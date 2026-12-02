#import "oria.typ": doc-field, doc-section, doc-table
#import "doc-theme.typ": doc-custom-blocks, doc-empty-row, doc-official-header, doc-page-rules, doc-rich, doc-section-heading, doc-signatures, doc-styled-table, s-val

#let payload = json(bytes(sys.inputs.data))
#let data = payload.at("data", default: (:))
#let edits = payload.at("edits", default: (:))
#let header = data.at("header", default: (:))
#let items = data.at("items", default: ())

#let origin-ar(o) = if o == "OWN" { "خاصة" } else { "مرجعية" }

#doc-page-rules(edits, header, "فهرس البطاقات التقنية", {
  doc-official-header(header, "doc.title", "فهرس البطاقات التقنية المعتمدة والخاصة", edits)

  doc-section("cards-list", "قائمة البطاقات التقنية", edits, {
    doc-section-heading("sec.cards", "البطاقات التقنية (" + str(items.len()) + ")", edits)
    doc-table("cards-table", "البطاقات التقنية", 6, {
      doc-styled-table(
        columns: (0.4fr, 2fr, 1.1fr, 0.7fr, 1.1fr, 0.6fr),
        table.header([#strong("م")], [#strong("عنوان البطاقة")], [#strong("المجال")], [#strong("المصدر")], [#strong("الفئة المستهدفة")], [#strong("الخطوات")], repeat: true),
        ..(if items.len() == 0 {
          (doc-empty-row(6, "لا توجد بطاقات تقنية مسجلة."),)
        } else {
          items.enumerate().map(((i, c)) => {
            let auds = c.at("audiences", default: ())
            let aud-str = if auds.len() > 0 { auds.map(a => s-val(a.at("nameAr", default: none))).join("، ") } else { "—" }
            (
              [#(i + 1)],
              align(right, s-val(c.at("titleAr", default: none))),
              s-val(c.at("category", default: none)),
              origin-ar(c.at("origin", default: "REFERENCE")),
              aud-str,
              [#c.at("stepsCount", default: 0)],
            )
          }).flatten()
        }),
      )
    })
    doc-custom-blocks("cards-list", edits)
  })

  doc-signatures(edits, header: header)
})
