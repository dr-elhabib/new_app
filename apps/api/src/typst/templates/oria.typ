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

// Records where a field lands: one `<oria-field>` metadata per field carrying its id, its
// rich-text capability and its box (page, x, y, w, h in pt, x = left edge in any text
// direction). The marker is placed at the top-left corner of the field's own box, so the
// position does not depend on the paragraph direction.
#let field-marker(id, rich, size) = context {
  let origin = here().position()
  [#metadata((
    id: id,
    page: origin.page,
    x: origin.x.pt(),
    y: origin.y.pt(),
    w: size.width.pt(),
    h: size.height.pt(),
    rich: rich,
  ))<oria-field>]
}

// A printable, editable value. `rich`: "inline" (titles, labels, table cells) is laid out as a
// box in the surrounding text; "block" (free text, lists) takes the full available width.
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

// A report section that the adviser can hide. `hidden`: the hidden section ids (array) or a
// boolean.
#let section(id, hidden, body) = {
  let is-hidden = if type(hidden) == bool { hidden } else { id in hidden }
  if not is-hidden { body }
}
