#import "oria.typ": doc-field, doc-section
#import "doc-theme.typ": doc-empty-row, doc-page-rules, doc-rich, doc-section-heading, doc-signatures, doc-styled-table, format-directorate, text-muted, text-secondary

#let payload = json(bytes(sys.inputs.data))
#let data = payload.at("data", default: (:))
#let edits = payload.at("edits", default: (:))
#let header = data.at("header", default: (:))
#let minutes = data.at("minutes", default: (:))
#let meta = minutes.at("meta", default: (:))
#let rows = minutes.at("rows", default: ())
#let diags = minutes.at("diagnosesByLevel", default: ())
#let overrides = minutes.at("overrides", default: ())

#doc-page-rules(edits, header, "محضر إجراء عملية التنظيم التربوي", {
  set text(font: ("Amiri", "Traditional Arabic", "Cairo"), fallback: true)
  set par(leading: 0.85em, spacing: 1.05em)

  align(center)[
    #text(weight: "bold")[الجمهورية الجزائرية الديمقراطية الشعبية] \
    #text(weight: "bold")[وزارة التربية الوطنية] \
    #format-directorate(meta.at("wilayaAr", default: "")) \
    #text(size: 9pt, fill: text-muted)[المؤسسة: #meta.at("establishmentNameAr", default: "") · السنة الدراسية: #meta.at("nextSchoolYearLabel", default: "")]
  ]

  v(8pt)
  doc-field("doc.title", doc-rich("محضر إجراء عملية التنظيم التربوي"), edits)
  align(center)[
    #text(size: 10pt, fill: text-secondary)[#minutes.at("stationLabelAr", default: "")]
  ]

  v(8pt)
  doc-section("table", "جدول التنظيم التربوي المتوقع", edits, {
    doc-section-heading("sec.table", "جدول التنظيم التربوي المتوقع", edits)
    doc-styled-table(
      columns: (2fr, 0.7fr, 0.7fr, 0.7fr, 0.7fr, 0.7fr, 0.8fr, 0.8fr, 0.8fr, 0.7fr, 0.8fr),
      table.header(
        [#strong("المستوى / الشعبة")],
        [#strong("مسجلون")],
        [#strong("ناجح")],
        [#strong("معيد")],
        [#strong("متسرب")],
        [#strong("قادمون")],
        [#strong("التعداد")],
        [#strong("اللازمة")],
        [#strong("المعتمدة")],
        [#strong("الفرق")],
        [#strong("جديدة")],
        repeat: true,
      ),
      ..if rows.len() == 0 {
        (doc-empty-row(11, "لا توجد صفوف."),)
      } else {
        rows.map(r => {
          let c = r.at("counts", default: (:))
          (
            align(right, r.at("labelAr", default: "")),
            str(c.at("registered", default: 0)),
            str(c.at("pass", default: 0)),
            str(c.at("repeat", default: 0)),
            str(c.at("leave", default: 0)),
            str(c.at("fromBelow", default: 0)),
            strong(str(c.at("headcount", default: 0))),
            strong(str(r.at("groupsNeeded", default: 0))),
            str(r.at("approvedGroups", default: 0)),
            str(r.at("difference", default: 0)),
            strong(str(r.at("keptNew", default: 0))),
          )
        }).flatten()
      },
    )
  })

  if diags.len() > 0 {
    doc-section("diags", "ملخص التشخيصات حسب المستوى", edits, {
      doc-section-heading("sec.diags", "ملخص التشخيصات حسب المستوى", edits)
      for d in diags [
        - *#d.at("levelCode", default: "")*: #d.at("items", default: ()).map(it => it.at("diagnosisTitleAr", default: "") + " (" + str(it.at("count", default: 0)) + ")").join(" · ")
      ]
    })
  }

  if overrides.len() > 0 {
    doc-section("overrides", "التعديلات والقرارات", edits, {
      doc-section-heading("sec.overrides", "التعديلات والقرارات", edits)
      for ov in overrides [
        - *#ov.at("targetAr", default: "")*: #ov.at("reasonAr", default: "")
      ]
    })
  }

  doc-signatures(edits, header: header)
})
