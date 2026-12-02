amke re// Oriachad template helpers. Every printable text is data (RichText JSON from
// `sys.inputs.data`); nothing here evaluates a string as markup.
//
// RichText = array of blocks (kind: "p" | "li", runs: array of
//   (text: str, bold?: bool, italic?: bool, underline?: bool)).

// One run: the text is passed to `text()` as a string, so Typst syntax in it is inert.
#let rich-run(run) = {
  let body = text(run.text)
  if run.at("bold", default: false) { body = strong(body) }
  if run.at("italic", default: false) { body = emph(body) }
  if run.at("underline", default: false) { body = underline(body) }
  body
}

#let rich-runs(runs) = runs.map(rich-run).join()

// Renders a RichText value: "p" blocks become paragraphs, consecutive "li" blocks a bullet
// list, and consecutive "ol" blocks a numbered list.
#let rich(value) = {
  let parts = ()
  let items = ()
  let list-kind = none

  let flush-list(parts, items, list-kind) = {
    if items.len() == 0 { return (parts, (), none) }
    let node = if list-kind == "ol" { enum(..items) } else { list(..items) }
    parts.push(node)
    (parts, (), none)
  }

  for block in value {
    if block.kind == "li" or block.kind == "ol" {
      if list-kind != none and list-kind != block.kind {
        (parts, items, list-kind) = flush-list(parts, items, list-kind)
      }
      list-kind = block.kind
      items.push(rich-runs(block.runs))
    } else {
      (parts, items, list-kind) = flush-list(parts, items, list-kind)
      parts.push(rich-runs(block.runs))
    }
  }
  (parts, items, list-kind) = flush-list(parts, items, list-kind)
  parts.join(parbreak())
}

// `field()` takes a `rich:` parameter, which shadows `rich` inside it.
#let render-rich = rich

// Glyphs that reach Cairo's highest ink (alef with hamza above) and lowest ink (isolated
// yeh), plus Latin extremes.
#let ink-sample = "أيÁg"

// How far ink reaches above the cap height and below the baseline at the current text style.
// Typst's text frame (and so `measure`) spans cap height to baseline only; field boxes are
// widened by this much so they cover the printed glyphs. Measuring a sample instead of
// changing the field's text edges keeps the printed layout unchanged.
#let ink-overhang() = {
  let height(top, bottom) = measure(text(top-edge: top, bottom-edge: bottom, ink-sample)).height
  let frame = height("cap-height", "baseline")
  (above: height("bounds", "baseline") - frame, below: height("cap-height", "bounds") - frame)
}

// Records where a field lands: one `<oria-field>` metadata per field carrying its id, its
// rich-text capability and its ink box (page, x, y, w, h in pt, x = left edge in any text
// direction). The marker is placed at the top-left corner of the field's own box, so the
// position does not depend on the paragraph direction.
#let field-marker(id, rich, size) = context {
  let origin = here().position()
  let ink = ink-overhang()
  [#metadata((
    id: id,
    page: origin.page,
    x: origin.x.pt(),
    y: (origin.y - ink.above).pt(),
    w: size.width.pt(),
    h: (size.height + ink.above + ink.below).pt(),
    rich: rich,
  ))<oria-field>]
}

// A printable, editable value. `rich`: "inline" (titles, labels, table cells) is laid out as a
// box; "block" (free text, lists) takes the full available width.
// `field()` is block-level (it is built on `layout`): use it as a table cell or on its own
// line, never in the middle of a paragraph, where it would break the paragraph.
#let field(id, value, rich: "inline", align-override: auto, size-delta: 0) = {
  assert(rich in ("inline", "block"), message: "field rich must be inline or block")
  let styled = {
    let inner = render-rich(value)
    if align-override != auto { inner = align(align-override, inner) }
    if size-delta != 0 {
      context {
        let next-size = calc.max(7pt, text.size + size-delta * 1pt)
        set text(size: next-size)
        inner
      }
    } else {
      inner
    }
  }
  layout(region => {
    let shown = if rich == "block" { block(width: 100%, styled) } else { box(styled) }
    let size = measure(shown, width: region.width)
    let marker = place(top + left, field-marker(id, rich, size))
    if rich == "block" { block(width: 100%, marker + styled) } else { box(marker + styled) }
  })
}

// A report section that the adviser can hide. `hidden` is a boolean (the template derives it
// from the edits, e.g. `id in data.hidden`); `id` names the section for readers of the template.
#let section(id, hidden, body) = {
  assert(type(hidden) == bool, message: "section hidden must be a boolean")
  if not hidden { body }
}

// Self-describing helpers for generic template-only documents.
// Templates using these helpers automatically expose `defaults`, `sections`, and `tables`
// without requiring a separate TypeScript input builder.
#let doc-field(id, default-val, edits, rich: "inline") = {
  [#metadata((id: id, value: default-val))<oria-default>]
  let overrides = edits.at("overrides", default: (:))
  let styles = edits.at("fieldStyles", default: (:))
  let val = overrides.at(id, default: default-val)
  let s = styles.at(id, default: (:))
  let a = s.at("align", default: none)
  let align-val = if a == "center" { center } else if a == "left" { left } else if a == "right" { right } else { auto }
  let delta = s.at("fontSizeDelta", default: 0)
  field(id, val, rich: rich, align-override: align-val, size-delta: delta)
}

#let doc-section(id, label, edits, body, anchor-field-id: none) = {
  [#metadata((id: id, label: label, anchorFieldId: anchor-field-id))<oria-section>]
  let hidden = id in edits.at("hidden", default: ())
  if not hidden {
    let breaks = edits.at("pageBreaksBefore", default: (:))
    if breaks.at(id, default: false) { pagebreak(weak: true) }
    body
  }
}

#let doc-table(id, label, cols, body) = {
  [#metadata((id: id, label: label, cols: cols))<oria-table>]
  body
}
