#import "oria.typ": doc-field, doc-section, doc-table
#import "doc-theme.typ": doc-custom-blocks, doc-empty-row, doc-official-header, doc-page-rules, doc-rich, doc-section-heading, doc-signatures, doc-styled-table, s-val

#let payload = json(bytes(sys.inputs.data))
#let data = payload.at("data", default: (:))
#let edits = payload.at("edits", default: (:))
#let header = data.at("header", default: (:))
#let steps = data.at("steps", default: ())

#let status-ar(s) = {
  if s == "DONE" { "منجزة" }
  else if s == "IN_PROGRESS" { "قيد الإنجاز" }
  else if s == "SKIPPED" { "متجاوزة" }
  else { "مخططة" }
}

#doc-page-rules(edits, header, "تقرير إنجاز مهمة", {
  doc-official-header(
    header,
    "doc.title",
    "تقرير إنجاز مهمة: " + s-val(data.at("titleAr", default: none)),
    edits,
    subtitle: s-val(data.at("categoryNameAr", default: none), fallback: ""),
  )

  doc-section("task-meta", "بطاقة المهمة", edits, {
    doc-section-heading("sec.meta", "معلومات المهمة", edits)
    doc-styled-table(
      columns: (1fr, 1fr, 1fr, 1fr, 0.8fr),
      table.header([#strong("البداية المخططة")], [#strong("النهاية المخططة")], [#strong("تاريخ البدء")], [#strong("تاريخ الإنجاز")], [#strong("الحالة / التقدم")], repeat: true),
      s-val(data.at("plannedStart", default: none)),
      s-val(data.at("plannedEnd", default: none)),
      s-val(data.at("startedAt", default: none)),
      s-val(data.at("doneAt", default: none)),
      {
        let prog = data.at("progress", default: (:))
        status-ar(data.at("status", default: "")) + " (" + str(prog.at("done", default: 0)) + "/" + str(prog.at("total", default: 0)) + ")"
      },
    )
    if data.at("statusReason", default: none) != none {
      v(4pt)
      text(size: 9pt, [*السبب / الملاحظة:* #s-val(data.at("statusReason", default: none))])
    }
    doc-custom-blocks("task-meta", edits)
  })

  doc-section("task-steps", "خطوات التنفيذ", edits, {
    doc-section-heading("sec.steps", "مراحل الإنجاز (" + str(steps.len()) + ")", edits)
    doc-table("steps-table", "خطوات المهمة", 5, {
      doc-styled-table(
        columns: (0.4fr, 2fr, 1fr, 0.8fr, 1.2fr),
        table.header([#strong("م")], [#strong("الخطوة")], [#strong("الهدف")], [#strong("الحالة")], [#strong("تاريخ الإنجاز / ملاحظة")], repeat: true),
        ..(if steps.len() == 0 {
          (doc-empty-row(5, "لا توجد خطوات مسجلة لهذه المهمة."),)
        } else {
          steps.map(st => {
            let done-on = s-val(st.at("doneOn", default: none), fallback: "")
            let note = s-val(st.at("note", default: none), fallback: "")
            let detail = if done-on != "" and note != "" { done-on + " — " + note } else if done-on != "" { done-on } else if note != "" { note } else { "—" }
            (
              [#st.at("position", default: "")],
              align(right, s-val(st.at("titleAr", default: none))),
              s-val(st.at("target", default: none)),
              if st.at("done", default: false) { "منجزة" } else { "قيد الانتظار" },
              detail,
            )
          }).flatten()
        }),
      )
    })
    doc-custom-blocks("task-steps", edits)
  })

  doc-section("task-feedback", "ملاحظات التقييم", edits, {
    doc-section-heading("sec.feedback", "التقييم والملاحظات", edits)
    doc-field("task.feedback", doc-rich(s-val(data.at("feedback", default: none), fallback: "—")), edits, rich: "block")
    doc-custom-blocks("task-feedback", edits)
  })

  doc-signatures(edits, header: header)
})
