#import "oria.typ": doc-section
#import "doc-theme.typ": doc-empty-row, doc-official-header, doc-page-rules, doc-section-heading, doc-signatures, doc-styled-table, text-muted

#let payload = json(bytes(sys.inputs.data))
#let data = payload.at("data", default: (:))
#let edits = payload.at("edits", default: (:))
#let header = data.at("header", default: (:))
#let cards = data.at("cards", default: data)

#let station = cards.at("station", default: "T1")
#let station-label = cards.at("stationLabelAr", default: "")
#let students = cards.at("students", default: ())

#let fmt-num(v) = if v == none { "—" } else { str(calc.round(v, digits: 2)) }

#doc-page-rules(edits, header, "بطاقة مسار التوجيه", {
  set text(font: ("Amiri", "Traditional Arabic", "Cairo"), fallback: true)
  set par(leading: 0.85em, spacing: 1.05em)

  for (idx, st) in students.enumerate() {
    if idx > 0 { pagebreak() }

    doc-official-header(header, "doc.title", "بطاقة مسار التوجيه", edits, subtitle: station-label)

    block(below: 6pt, {
      text(size: 11pt, weight: "bold", st.at("nameAr", default: ""))
      h(10pt)
      text(size: 9.5pt, fill: text-muted, [القسم: #st.at("classCode", default: "") · المستوى: #st.at("levelCode", default: "")])
    })

    doc-section("profiles", "الرغبات والملمح", edits, {
      doc-section-heading("sec.profiles", "الرغبات والملمح", edits)
      let wishes = st.at("wishes", default: ())
      if station == "T1T2" {
        doc-styled-table(
          columns: (0.4fr, 2fr, 0.8fr, 0.8fr, 0.8fr, 0.8fr),
          table.header([#strong("ر")], [#strong("الشعبة / الخيار")], [#strong("ف1")], [#strong("ف2")], [#strong("التطور")], [#strong("العتبة")], repeat: true),
          ..if wishes.len() == 0 {
            (doc-empty-row(6, "لا توجد رغبات مسجلة."),)
          } else {
            wishes.map(w => (
              str(w.at("rank", default: 1)),
              align(right, w.at("optionNameAr", default: "")),
              fmt-num(w.at("prevProfile", default: none)),
              fmt-num(w.at("currentProfile", default: none)),
              fmt-num(w.at("delta", default: none)),
              fmt-num(w.at("threshold", default: none)),
            )).flatten()
          },
        )
      } else {
        doc-styled-table(
          columns: (0.4fr, 2.4fr, 0.9fr, 0.9fr),
          table.header([#strong("ر")], [#strong("الشعبة / الخيار")], [#strong("الملمح")], [#strong("العتبة")], repeat: true),
          ..if wishes.len() == 0 {
            (doc-empty-row(4, "لا توجد رغبات مسجلة."),)
          } else {
            wishes.map(w => (
              str(w.at("rank", default: 1)),
              align(right, w.at("optionNameAr", default: "")),
              fmt-num(w.at("currentProfile", default: none)),
              fmt-num(w.at("threshold", default: none)),
            )).flatten()
          },
        )
      }
    })

    let changes = st.at("wishChanges", default: ())
    if changes.len() > 0 {
      doc-section("changes", "سجل تغيير الرغبات", edits, {
        doc-section-heading("sec.changes", "سجل تغيير الرغبات", edits)
        for c in changes {
          block(below: 3pt, text(size: 9pt, [
            #c.at("date", default: "") ← #c.at("summaryAr", default: "")
            #if c.at("reasonAr", default: none) != none { [ — #c.at("reasonAr")] }
          ]))
        }
      })
    }

    doc-section("outcome", "الاقتراح والتوزيع", edits, {
      doc-section-heading("sec.outcome", "الاقتراح والتوزيع", edits)
      if st.at("prevProposalAr", default: none) != none {
        block(below: 2pt, text(size: 9.5pt, [ف1: #st.at("prevProposalAr") · التوزيع: #st.at("prevPlacementAr", default: "")]))
      }
      block(below: 2pt, text(size: 9.5pt, weight: "bold", [الحالي: #st.at("currentProposalAr", default: "") · التوزيع: #st.at("currentPlacementAr", default: "")]))
    })

    let findings = st.at("findings", default: ())
    if findings.len() > 0 {
      doc-section("findings", "المؤشرات والمتابعة", edits, {
        doc-section-heading("sec.findings", "المؤشرات والمتابعة", edits)
        doc-styled-table(
          columns: (1.5fr, 2fr, 0.9fr),
          table.header([#strong("المؤشر")], [#strong("التعليل")], [#strong("الحالة")], repeat: true),
          ..findings.map(f => (
            align(right, f.at("diagnosisTitleAr", default: "")),
            align(right, f.at("whyAr", default: "")),
            f.at("handledAr", default: ""),
          )).flatten(),
        )
      })
    }

    doc-section("note", "ملاحظة المستشار", edits, {
      doc-section-heading("sec.note", "ملاحظة المستشار", edits)
      let note = st.at("noteAr", default: "")
      text(size: 9.5pt, if note == "" { "—" } else { note })
    })

    doc-signatures(edits, header: header)
  }
})
