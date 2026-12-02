#import "oria.typ": doc-field, doc-section, doc-table
#import "doc-theme.typ": doc-custom-blocks, doc-official-header, doc-page-rules, doc-rich, doc-section-heading, doc-signatures, doc-styled-table

#let payload = json(bytes(sys.inputs.data))
#let data = payload.at("data", default: (:))
#let edits = payload.at("edits", default: (:))
#let header = data.at("header", default: (:))

#let stat-row(label, val) = (align(right, label), text(weight: "bold", str(val)))

#doc-page-rules(edits, header, "الإحصائيات العامة للمؤسسة", {
  doc-official-header(header, "doc.title", "الإحصائيات العامة للمؤسسة", edits)

  doc-section("general-stats", "الملخص الإحصائي", edits, {
    doc-section-heading("sec.stats", "مؤشرات المؤسسة والنشاط الإرشادي", edits)
    doc-table("general-table", "الإحصائيات العامة", 2, {
      doc-styled-table(
        columns: (2.2fr, 1fr),
        table.header([#strong("المؤشر")], [#strong("العدد")], repeat: true),
        ..stat-row("عدد الأقسام التربوية", data.at("classesCount", default: 0)),
        ..stat-row("التلاميذ المتمدرسون", data.at("activeStudentsCount", default: 0)),
        ..stat-row("التلاميذ الذكور", data.at("maleStudentsCount", default: 0)),
        ..stat-row("التلميذات الإناث", data.at("femaleStudentsCount", default: 0)),
        ..stat-row("التلاميذ المحوّلون", data.at("transferredStudentsCount", default: 0)),
        ..stat-row("التلاميذ المنقطعون / المشطوبون", data.at("removedStudentsCount", default: 0)),
        ..stat-row("عدد الأساتذة", data.at("professorsCount", default: 0)),
        ..stat-row("الأساتذة المنسقون", data.at("coordinatorsCount", default: 0)),
        ..stat-row("المقابلات الإرشادية", data.at("interviewsCount", default: 0)),
        ..stat-row("حالات المتابعة المفتوحة", data.at("openFollowUpsCount", default: 0)),
        ..stat-row("حالات المتابعة المغلقة", data.at("closedFollowUpsCount", default: 0)),
      )
    })
    doc-custom-blocks("general-stats", edits)
  })

  doc-signatures(edits, header: header)
})
