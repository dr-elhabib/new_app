// Renderer test fixture: runs `data.n`² loop steps before printing the count. A large `n`
// keeps the compiler busy long enough to trip the renderer's timeout (Typst caps `while`
// loops, not `for` loops over a range); a small one compiles at once.
#let data = json(bytes(sys.inputs.data))

#let count = 0
#for i in range(data.n) {
  for j in range(data.n) { count += 1 }
}

#set text(font: "Cairo Latin")
#count
