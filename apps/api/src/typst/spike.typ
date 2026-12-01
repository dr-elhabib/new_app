// Spike document for typst-spike.test.ts: Arabic paragraph with Western digits, an RTL 3×3
// table of inline fields, a block field with a list, and a value full of Typst syntax.
#import "templates/oria.typ": field, section

#let data = json(bytes(sys.inputs.data))

#set page(paper: "a4", margin: (top: 15mm, bottom: 15mm, x: 12mm))
#set text(font: ("Cairo", "Cairo Latin"), lang: "ar", dir: rtl, size: 11pt)

#data.paragraph

#table(
  columns: (1fr, 1fr, 1fr),
  align: center + horizon,
  table.header(..data.table.at(0).enumerate().map(((j, value)) => field("t.r1.c" + str(j + 1), value)), repeat: true),
  ..data
    .table
    .slice(1)
    .enumerate()
    .map(((i, row)) => row.enumerate().map(((j, value)) => field("t.r" + str(i + 2) + ".c" + str(j + 1), value)))
    .flatten(),
)

#section("spike.list", (), field("spike.list", data.list, rich: "block"))

#section("spike.hidden", ("spike.hidden",), field("spike.never", data.list, rich: "block"))

#field("spike.syntax", data.syntax)
