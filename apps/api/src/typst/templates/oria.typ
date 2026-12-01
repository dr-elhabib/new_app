// Oriachad template helpers. Every printable text is data (RichText JSON from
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

// Renders a RichText value: "p" blocks become paragraphs, consecutive "li" blocks one list.
#let rich(value) = {
  let parts = ()
  let items = ()
  for block in value {
    if block.kind == "li" {
      items.push(rich-runs(block.runs))
    } else {
      if items.len() > 0 {
        parts.push(list(..items))
        items = ()
      }
      parts.push(rich-runs(block.runs))
    }
  }
  if items.len() > 0 { parts.push(list(..items)) }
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
#let field(id, value, rich: "inline") = {
  assert(rich in ("inline", "block"), message: "field rich must be inline or block")
  let body = render-rich(value)
  layout(region => {
    let shown = if rich == "block" { block(width: 100%, body) } else { box(body) }
    let size = measure(shown, width: region.width)
    let marker = place(top + left, field-marker(id, rich, size))
    if rich == "block" { block(width: 100%, marker + body) } else { box(marker + body) }
  })
}

// A report section that the adviser can hide. `hidden` is a boolean (the template derives it
// from the edits, e.g. `id in data.hidden`); `id` names the section for readers of the template.
#let section(id, hidden, body) = {
  assert(type(hidden) == bool, message: "section hidden must be a boolean")
  if not hidden { body }
}
