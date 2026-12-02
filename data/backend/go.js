/* Dev Recall — Go interview cheat sheet.
   Sources consulted: go.dev (Language Specification, Effective Go, Go 1.22 / 1.25 / 1.26 release notes,
   Go Blog posts on slices, errors, loop variables, routing enhancements and the race detector, Go Memory Model),
   pkg.go.dev docs for sync, context, errors, net/http and testing, and common question lists
   (InterviewBit, GeeksforGeeks, roadmap.sh). Written in our own words. Every snippet with `out`
   is executed by tools/check.mjs and must print exactly that output. */
DR.register({
  id: "go",
  module: "backend",
  title: "Go",
  sub: "Types, slices & maps, interfaces, goroutines, channels, context and the runtime",
  lang: "go",
  intro: "Go interviews test whether you know **how the language really behaves**, not just its syntax: zero values, slices sharing a backing array, the nil interface trap, pointer vs value receivers, and error wrapping. Senior rounds go deep on **concurrency**: goroutines and the GMP scheduler, channels and `select`, `sync`, `context`, data races and worker pools. Snippets target Go 1.26; read the 15-minute revision first, then switch to **Quiz** mode and answer out loud.",
  quick: [
    "Every type has a **zero value**: `0`, `\"\"`, `false`, `nil` for pointers, slices, maps, channels, funcs and interfaces. Design types so the zero value is useful (`sync.Mutex`, `bytes.Buffer`).",
    "`:=` declares and assigns, only inside functions, and needs at least one new name on the left. `var` works everywhere and lets you skip the initial value.",
    "`iota` counts from 0 inside each `const (...)` block. Untyped constants have arbitrary precision until they are used.",
    "A string is an immutable byte sequence (usually UTF-8). `len` counts **bytes**; `range` over a string yields **runes** and byte offsets.",
    "Arrays are values with a fixed length. A slice is a 3-word header (**pointer, len, cap**) over a backing array; `append` may or may not reallocate.",
    "Sub-slices share memory. Use a full slice expression `s[lo:hi:max]` or `slices.Clone` to stop `append` from overwriting the parent.",
    "Reading a nil map returns zero values; **writing panics**. Map iteration order is randomised. Maps are **not** safe for concurrent writes.",
    "Embedding gives **promotion, not inheritance**: there is no virtual dispatch back into the outer type.",
    "Pointer receivers can mutate and avoid copies. The method set of `T` has only value-receiver methods; `*T` has both. Do not mix receiver kinds on one type.",
    "Interfaces are satisfied **implicitly**. An interface is nil only if both its type and value are nil, so returning a typed nil pointer as `error` is never `== nil`.",
    "Errors are values. Wrap with `fmt.Errorf(\"...: %w\", err)`, inspect with `errors.Is` (value) and `errors.As` / `errors.AsType` (type).",
    "`defer` runs LIFO when the function returns; its **arguments are evaluated immediately**. `recover` only works inside a deferred function.",
    "Goroutines are cheap (KB-size growable stacks) and scheduled by the runtime's **GMP** model onto `GOMAXPROCS` OS threads.",
    "Unbuffered channels synchronise sender and receiver. Only the sender closes. Sending on a closed channel panics; nil channels block forever.",
    "Pass `context.Context` as the first argument; always `defer cancel()`. Run tests with `-race` because data races are undefined behaviour.",
    "Since Go 1.22 each `for` iteration has its **own loop variable**, and `ServeMux` supports patterns like `GET /users/{id}`."
  ],
  groups: [
    {
      g: "Language foundations",
      items: [
        {
          id: "go-basics", t: "Philosophy, zero values, var vs := & constants", level: "basic",
          tldr: "Go is a small, explicit, statically typed language where every variable starts at a usable zero value.",
          points: [
            "**Philosophy**: simplicity over cleverness, composition over inheritance, explicit errors instead of exceptions, fast compiles, one formatting style (`gofmt`), and concurrency built in.",
            "Statically typed and compiled to a single native binary with a garbage collector. No classes, no implicit numeric conversions, no unused imports or unused local variables.",
            "**Zero values**: numbers `0`, strings `\"\"`, bools `false`, and `nil` for pointers, slices, maps, channels, functions and interfaces. Structs are zeroed field by field.",
            "`var x T` or `var x = v` works at package and function level. `x := v` is the short form, **only inside functions**, and needs at least one new variable on the left.",
            "**Constants** are compile-time values. Untyped constants (`const big = 1 << 100`) keep arbitrary precision and take a type only when used.",
            "`iota` starts at 0 in each `const` block and increases by one per line. Use it for enums and bit flags; skip a value with `_`."
          ],
          table: {
            title: "var vs :=",
            head: ["", "var", ":="],
            rows: [
              ["Where", "Package and function level", "Function level only"],
              ["Explicit type", "Optional (`var n int64 = 5`)", "Inferred from the right side"],
              ["Without a value", "Yes, gets the zero value", "No, a value is required"],
              ["Redeclare", "No", "Allowed if at least one name is new in the same scope"],
              ["Typical use", "Zero values, package vars, a specific type", "Most local variables, `v, err :=`"]
            ]
          },
          code: {
            src: `package main

import "fmt"

type Weekday int

const (
	Sunday Weekday = iota
	Monday
	Tuesday
)

const (
	_  = iota // skip 0
	KB = 1 << (10 * iota)
	MB
	GB
)

func main() {
	var i int
	var s string
	var p *int
	var m map[string]int
	var sl []int
	fmt.Printf("%d %q %v %v %v\\n", i, s, p, m == nil, sl == nil)

	x := 10
	x, y := 20, 30 // allowed: y is new, x is just reassigned
	fmt.Println(x, y)

	fmt.Println(Sunday, Monday, Tuesday, KB, MB, GB)

	const big = 1 << 100 // untyped: too big for any int type, still fine
	fmt.Println(big >> 98)
	var f float64 = 3 // untyped 3 becomes a float64
	fmt.Printf("%T %v\\n", f, f/2)
}`,
            out: `0 "" <nil> true true
20 30
0 1 2 1024 1048576 1073741824
4
float64 1.5`
          },
          tips: [
            "**Shadowing**: `x, err := f()` inside an `if` or `for` block creates new variables. The outer `err` stays unchanged, a classic bug. Linters with the `shadow` analyzer (e.g. golangci-lint's govet shadow check) catch it.",
            "Go has no implicit numeric conversion: `int32 + int64` does not compile. Convert explicitly with `int64(a)`.",
            "Unused imports and unused local variables are compile errors. Use `_` to discard values on purpose."
          ],
          qa: [
            ["What is the zero value in Go and why does it matter?", "Every variable is initialised to its type's **zero value**: 0, \"\", false, or nil for reference-like types. There is no uninitialised memory.\nIdiomatic types are designed so the zero value is ready to use: a `sync.Mutex{}` is an unlocked mutex and a `bytes.Buffer{}` is an empty buffer, so no constructor is needed."],
            ["Difference between `var` and `:=`?", "`:=` is **short variable declaration**: it only works inside functions, infers the type and requires a value. `var` works at package level too, can name a type explicitly and can leave the variable at its zero value.\n`:=` can redeclare existing names only if at least one name on the left is new in that scope."],
            ["Why does Go not have classes, inheritance or exceptions?", "It is a deliberate design choice for **simplicity and explicitness**. Structs plus methods plus interfaces cover most OOP needs; **composition** (embedding) replaces inheritance; errors are ordinary return values so control flow is visible. `panic` exists but is for truly unrecoverable bugs."]
          ]
        },
        {
          id: "strings-runes", t: "Strings, bytes & runes", level: "basic",
          tldr: "A string is an immutable slice of bytes; a rune is an `int32` Unicode code point.",
          points: [
            "`string` is a read-only byte sequence, usually UTF-8. `len(s)` is the number of **bytes**, not characters.",
            "Indexing `s[i]` gives a `byte` (`uint8`). `for i, r := range s` decodes UTF-8 and yields the byte offset and a **rune** (`int32`).",
            "Convert with `[]byte(s)` and `[]rune(s)`. Both conversions **copy** the data (the compiler can sometimes avoid it).",
            "Strings are immutable, so `s += x` in a loop copies every time. Use `strings.Builder` (or `bytes.Buffer`) to build strings.",
            "Use `unicode/utf8` for rune counting and validation, and the `strings` package for searching, splitting and trimming."
          ],
          table: {
            title: "string vs []byte vs []rune",
            head: ["Type", "Element", "Mutable", "Use it for"],
            rows: [
              ["`string`", "byte (read-only)", "No", "Text values, map keys, comparisons"],
              ["`[]byte`", "`byte` = `uint8`", "Yes", "I/O, encoding, building binary data"],
              ["`[]rune`", "`rune` = `int32`", "Yes", "Per-character work on Unicode text"]
            ]
          },
          code: {
            src: `package main

import (
	"fmt"
	"strings"
	"unicode/utf8"
)

func main() {
	s := "héllo, 世界"
	fmt.Println(len(s), utf8.RuneCountInString(s)) // bytes vs runes

	fmt.Println(s[1], s[1] == 'é') // a single byte of the 2-byte 'é'

	for i, r := range "héy" { // i is a byte offset
		fmt.Print(i, ":", string(r), " ")
	}
	fmt.Println()

	r := []rune(s)
	fmt.Println(string(r[7:]), len(r))

	b := []byte("go")
	b[0] = 'G' // []byte is mutable, string is not
	fmt.Println(string(b))

	var sb strings.Builder
	for i := range 3 {
		fmt.Fprintf(&sb, "%d,", i)
	}
	fmt.Println(sb.String())
	fmt.Println(strings.Fields(" a b  c "), strings.EqualFold("Go", "GO"))
}`,
            out: `14 9
195 false
0:h 1:é 3:y 
世界 9
Go
0,1,2,
[a b c] true`
          },
          tips: [
            "Slicing a string by bytes (`s[:3]`) can cut a multi-byte character in half. Convert to `[]rune` first when you need characters.",
            "`string(65)` gives \"A\", not \"65\". Use `strconv.Itoa` for number-to-text."
          ],
          qa: [
            ["What is the difference between a byte and a rune?", "A **byte** is an alias for `uint8` and is one unit of a string's raw data. A **rune** is an alias for `int32` and holds one Unicode code point. A character like 'é' is one rune but two bytes in UTF-8."],
            ["Why does `len(\"世界\")` return 6?", "`len` on a string counts **bytes**. Each of those characters takes 3 bytes in UTF-8. Use `utf8.RuneCountInString` or `len([]rune(s))` to count characters."],
            ["How do you build a large string efficiently?", "Use **`strings.Builder`**. Strings are immutable, so `+=` in a loop allocates and copies a new string every time (O(n²)). A Builder appends into a growing byte buffer and converts once at the end; call `Grow` if you know the size."]
          ]
        }
      ]
    },
    {
      g: "Collections",
      items: [
        {
          id: "arrays-slices", t: "Arrays vs slices, len, cap & append", level: "basic",
          tldr: "Arrays are fixed-size values; slices are small views (pointer, len, cap) over an array and are what you use day to day.",
          points: [
            "An **array** `[3]int` has its length in its type. Assigning or passing it **copies all elements**. `[3]int` and `[4]int` are different types.",
            "A **slice** `[]int` is a header with a pointer to a backing array, a **length** (elements visible) and a **capacity** (room until the end of the backing array).",
            "`append` writes in place if `len < cap`. Otherwise it allocates a bigger array, copies, and returns a slice pointing to the **new** array. Always use the result: `s = append(s, v)`.",
            "Growth is roughly **2x** for small slices and gradually closer to **1.25x** for large ones (the threshold is 256 elements), then rounded up to a memory size class.",
            "`s[lo:hi]` has len `hi-lo` and cap `cap(s)-lo`. `make([]T, len, cap)` pre-allocates when you know the size.",
            "A **nil slice** (`var s []int`) and an **empty slice** (`[]int{}`) both have len 0 and work with `append` and `range`; only the nil one is `== nil` (and JSON-encodes as `null`)."
          ],
          table: {
            title: "Array vs slice",
            head: ["", "Array `[N]T`", "Slice `[]T`"],
            rows: [
              ["Size", "Fixed, part of the type", "Dynamic"],
              ["Assignment / passing", "Copies every element", "Copies the 3-word header; shares data"],
              ["Comparable with `==`", "Yes (if T is comparable)", "No, only with nil (use `slices.Equal`)"],
              ["Map key", "Yes", "No"],
              ["Typical use", "Small fixed data, hashes (`[32]byte`)", "Almost everything else"]
            ]
          },
          code: {
            src: `package main

import (
	"fmt"
	"slices"
)

func main() {
	a := [3]int{1, 2, 3}
	b := a // full copy
	b[0] = 99
	fmt.Println(a, b)

	s := make([]int, 0, 2)
	for i := range 5 {
		s = append(s, i)
		fmt.Print(len(s), "/", cap(s), " ")
	}
	fmt.Println()

	t := []int{0, 1, 2, 3, 4, 5}
	u := t[1:3]
	fmt.Println(u, len(u), cap(u))

	var nilS []int
	empty := []int{}
	fmt.Println(nilS == nil, empty == nil, len(nilS), len(empty))

	dst := make([]int, 2)
	n := copy(dst, t) // copies min(len(dst), len(src))
	fmt.Println(n, dst, slices.Equal(dst, []int{0, 1}))
}`,
            out: `[1 2 3] [99 2 3]
1/2 2/2 3/4 4/4 5/8 
[1 2] 2 5
true false 0 0
2 [0 1] true`
          },
          tips: [
            "Pre-size with `make([]T, 0, n)` when you know `n`; it avoids repeated grow-and-copy.",
            "`range 5` over an integer is valid since Go 1.22.",
            "Use the `slices` package (Go 1.21+) for `Contains`, `Index`, `Sort`, `Equal`, `Clone`, `Insert` and `Delete`."
          ],
          qa: [
            ["Difference between an array and a slice?", "An **array** has a fixed length that is part of its type and is a value: assignment copies all elements. A **slice** is a descriptor (pointer, len, cap) over an underlying array. Copying a slice copies only the header, so both copies see the same elements."],
            ["How does `append` grow a slice?", "If there is spare capacity it writes in place. Otherwise the runtime (`growslice`) allocates a larger array, about **double** for small slices and moving toward **1.25x** for large ones, rounds up to a size class, copies the elements and returns a new header. That is why you must assign the result."],
            ["Nil slice vs empty slice?", "Both have length 0 and both work with `len`, `range` and `append`. A **nil slice** has no backing array and compares equal to nil; an **empty slice** points to a zero-size array. The difference shows in `== nil` checks and in JSON (`null` vs `[]`). Prefer returning nil unless an API needs `[]`."]
          ]
        },
        {
          id: "slice-gotchas", t: "Slice gotchas: shared backing arrays", level: "mid",
          tldr: "Sub-slices and slices passed to functions share memory, so `append` and writes can leak into each other.",
          points: [
            "`sub := s[:2]` shares the backing array. If `sub` has spare capacity, `append(sub, x)` **overwrites** `s[2]`.",
            "A **full slice expression** `s[lo:hi:max]` caps the capacity, so the next `append` must allocate and the parent is safe.",
            "A function receives a **copy of the header**. Writes to elements are visible to the caller, but an `append` that changes len is not (the caller's len is unchanged).",
            "Keeping a small sub-slice of a huge array keeps the **whole array alive** in memory. Copy what you need with `slices.Clone` or `copy`.",
            "Never share a slice between goroutines for writes without synchronisation; disjoint index writes are fine, `append` is not."
          ],
          code: {
            src: `package main

import "fmt"

func addOne(s []int) {
	s[0] = 100        // visible to caller: same backing array
	s = append(s, 5)  // fits in cap: writes the array, but caller's len stays 1
}

func main() {
	orig := []int{1, 2, 3, 4}
	sub := orig[:2]
	sub = append(sub, 99) // cap is 4, so this overwrites orig[2]
	fmt.Println(orig, sub)

	safe := orig[:2:2] // len 2, cap 2
	safe = append(safe, 7)
	fmt.Println(orig, safe)

	x := make([]int, 1, 10)
	addOne(x)
	fmt.Println(x, len(x), x[:2])
}`,
            out: `[1 2 99 4] [1 2 99]
[1 2 99 4] [1 2 7]
[100] 1 [100 5]`
          },
          tips: [
            "If a function must grow a slice for the caller, **return** the new slice (like `append` does) or take a pointer to it.",
            "`for i, v := range s` gives a **copy** of each element. To modify structs in place, use `s[i].Field = x`."
          ],
          qa: [
            ["Why did appending to a sub-slice change the original slice?", "The sub-slice shares the **same backing array** and still had capacity left, so `append` wrote into the parent's next slot instead of allocating. Fix it with a full slice expression `s[a:b:b]` or by cloning before appending."],
            ["A function appends to a slice parameter but the caller doesn't see the new element. Why?", "Slices are passed **by value**: the function gets its own copy of the header (pointer, len, cap). `append` updates the local header's len (or points it to a new array). The caller's header keeps the old len. Return the slice or pass `*[]T`."],
            ["How can slices cause memory leaks?", "Re-slicing a large array (for example a 10 MB file buffer) to keep a few bytes keeps the **entire array reachable**, so the GC cannot free it. Copy the small part into a new slice (`bytes.Clone`, `slices.Clone`) and drop the reference to the big one."]
          ],
          hood: {
            impl: "A slice value is a `runtime.slice` struct of three machine words; only the array is shared.",
            diagram: `orig := []int{1,2,3,4}          sub := orig[:2]
┌─────────────────────────┐     ┌─────────────────────────┐
│ ptr ──┐  len 4   cap 4  │     │ ptr ──┐  len 2   cap 4  │
└───────┼─────────────────┘     └───────┼─────────────────┘
        ▼                               │
      ┌────┬────┬────┬────┐             │
      │ 1  │ 2  │ 3  │ 4  │ ◄───────────┘
      └────┴────┴────┴────┘
append(sub, 99) → len 2 < cap 4 → writes index 2 → orig sees 99
orig[:2:2]      → cap 2         → append allocates a new array`,
            points: [
              "On a 64-bit machine the header is 24 bytes, so passing a slice is cheap regardless of its length.",
              "`append` calls `runtime.growslice` only when len would exceed cap; growth then rounds up to an allocator size class, which is why cap can be larger than the doubling rule predicts."
            ]
          }
        },
        {
          id: "maps", t: "Maps: nil maps, order & concurrency", level: "basic",
          tldr: "Maps are hash tables with comparable keys; read a nil map freely, never write to one, and never write from two goroutines.",
          points: [
            "Create with `make(map[K]V)` or a literal. Keys must be **comparable** (no slices, maps or functions as keys).",
            "`v, ok := m[k]` is the **comma-ok** idiom: a missing key returns the zero value and `ok == false`.",
            "A **nil map** behaves like an empty map for reads, `len` and `range`, but **assigning to it panics**.",
            "**Iteration order is random** on purpose. Sort the keys (`slices.Sorted(maps.Keys(m))`) for stable output. `fmt` prints maps sorted.",
            "Maps are **not safe for concurrent use**. A concurrent write is detected by the runtime and crashes with `fatal error: concurrent map writes`. Use a `sync.Mutex`/`RWMutex`, or `sync.Map` for append-mostly caches.",
            "A map value is a pointer to a runtime structure, so passing a map to a function lets it modify the caller's map. Map elements are not addressable: `&m[k]` does not compile."
          ],
          code: {
            src: `package main

import (
	"fmt"
	"maps"
	"slices"
)

func main() {
	var m map[string]int
	fmt.Println(m["x"], len(m)) // reading a nil map is fine
	func() {
		defer func() { fmt.Println("recovered:", recover()) }()
		m["x"] = 1 // writing panics
	}()

	ages := map[string]int{"bob": 31, "amy": 25, "cat": 40}
	v, ok := ages["dan"]
	fmt.Println(v, ok)
	delete(ages, "cat")
	fmt.Println(slices.Sorted(maps.Keys(ages)), ages)

	counts := map[rune]int{}
	for _, r := range "banana" {
		counts[r]++ // missing key starts at zero
	}
	fmt.Println(counts['a'], counts['n'], counts['z'])

	type point struct{ X, Y int } // structs are comparable keys
	seen := map[point]bool{{1, 2}: true}
	fmt.Println(seen[point{1, 2}], seen[point{2, 1}])
}`,
            out: `0 0
recovered: assignment to entry in nil map
0 false
[amy bob] map[amy:25 bob:31]
3 2 0
true false`
          },
          tips: [
            "For a map of structs, `m[k].Field = 1` does not compile. Store pointers (`map[K]*T`) or read, modify and write back the struct.",
            "Use `map[K]struct{}` for a set; the empty struct takes zero bytes.",
            "Deleting during `range` is safe. Entries added during `range` may or may not be visited."
          ],
          qa: [
            ["What happens when you write to a nil map?", "It **panics** with \"assignment to entry in nil map\". Reads, `len`, `delete` and `range` on a nil map are fine and act like an empty map. Initialise with `make` or a literal before writing."],
            ["Why is map iteration order random?", "The spec leaves the order undefined, and the runtime **deliberately randomises** the starting point so code cannot depend on it. Programs that relied on insertion order would break when the hash table grows. Sort the keys when order matters."],
            ["Is a Go map safe for concurrent use? What are the options?", "**No.** Concurrent writes, or a write with concurrent reads, are a data race and the runtime may crash with `concurrent map writes`. Options: guard it with a `sync.Mutex` or `sync.RWMutex` (most common), shard it into several locked maps for high contention, or use **`sync.Map`**, which is optimised for keys written once and read many times or for goroutines working on disjoint keys."]
          ]
        }
      ]
    },
    {
      g: "Types, methods & interfaces",
      items: [
        {
          id: "structs-embedding", t: "Structs & embedding", level: "basic",
          tldr: "Structs group fields; embedding promotes an inner type's fields and methods, which is composition, not inheritance.",
          points: [
            "A struct is a value type: assignment copies every field. Structs are **comparable** with `==` when all fields are comparable.",
            "Field names starting with an upper-case letter are **exported** (visible outside the package); lower-case ones are private to the package.",
            "**Embedding** a type (a field with no name) promotes its fields and methods, so `d.Name` works instead of `d.Animal.Name`.",
            "The outer type can **shadow** a promoted method. But the inner type's methods still see only the inner type: there is **no virtual dispatch**.",
            "Embedding an interface in a struct, or an interface in an interface (`io.ReadWriter`), is common for composing behaviour.",
            "Go has no constructors; the convention is a `NewThing(...) *Thing` function. Struct tags (for JSON, DB) are read through reflection."
          ],
          code: {
            src: `package main

import "fmt"

type Animal struct{ Name string }

func (a Animal) Speak() string    { return a.Name + " makes a sound" }
func (a Animal) Describe() string { return "Describe: " + a.Speak() }

type Dog struct {
	Animal // embedded: fields and methods are promoted
	Breed  string
}

func (d Dog) Speak() string { return d.Name + " barks" } // shadows Animal.Speak

func main() {
	d := Dog{Animal{"Rex"}, "lab"}
	fmt.Println(d.Speak())
	fmt.Println(d.Animal.Speak())
	fmt.Println(d.Describe()) // Animal.Describe calls Animal.Speak, not Dog.Speak
	fmt.Printf("%+v\\n", d)

	p := struct{ X, Y int }{1, 2}
	q := struct{ X, Y int }{1, 2}
	fmt.Println(p == q)

	ptr := &Dog{Breed: "pug"}
	ptr.Name = "Bo" // auto-dereference: same as (*ptr).Animal.Name
	fmt.Println(ptr.Speak())
}`,
            out: `Rex barks
Rex makes a sound
Describe: Rex makes a sound
{Animal:{Name:Rex} Breed:lab}
true
Bo barks`
          },
          tips: [
            "If two embedded types promote the same name at the same depth, using it is a compile error (ambiguous selector).",
            "Embedding `sync.Mutex` exposes `Lock`/`Unlock` as part of your type's public API. Prefer a named field `mu sync.Mutex`."
          ],
          qa: [
            ["Does Go support inheritance?", "No. Go uses **composition**. Embedding promotes fields and methods so it looks like inheritance, but the embedded value is just a field. There is no subtype relationship (`Dog` is not an `Animal`) and no virtual dispatch; polymorphism comes from **interfaces**."],
            ["What is the difference between embedding and a named field?", "With a **named field** (`a Animal`) you must write `d.a.Speak()`, and nothing is promoted. With **embedding** the inner type's fields and methods are promoted to the outer type and count toward its method set, so the outer type can satisfy interfaces through them."],
            ["Can you compare two structs?", "Yes, with `==`, if **every field is comparable**. Structs with slice, map or function fields do not compile with `==`; use `reflect.DeepEqual` or a custom `Equal` method (or `cmp` packages in tests)."]
          ]
        },
        {
          id: "methods-receivers", t: "Methods: pointer vs value receivers", level: "mid",
          tldr: "Use a pointer receiver when the method mutates or the struct is large; value receivers work on a copy.",
          points: [
            "A method is a function with a **receiver**. You can define methods on any named type in your package (`type Celsius float64`), not only structs.",
            "**Value receiver** `(c Counter)`: gets a copy, so changes are lost. **Pointer receiver** `(c *Counter)`: can mutate and avoids copying.",
            "Go auto-adjusts calls: `v.PtrMethod()` becomes `(&v).PtrMethod()` if `v` is addressable, and `p.ValMethod()` becomes `(*p).ValMethod()`.",
            "**Method sets** decide interface satisfaction: type `T` has only value-receiver methods; `*T` has both. So if a method has a pointer receiver, only `*T` satisfies the interface.",
            "Rule of thumb: if any method needs a pointer receiver, use pointer receivers for **all** methods of that type for consistency. Never copy types holding a `sync.Mutex`."
          ],
          table: {
            title: "Which receiver?",
            head: ["Situation", "Receiver", "Why"],
            rows: [
              ["Method mutates the receiver", "Pointer", "A value receiver changes a copy"],
              ["Struct is large", "Pointer", "Avoids copying on every call"],
              ["Contains `sync.Mutex` or similar", "Pointer", "Copying a lock breaks it"],
              ["Small immutable value (Point, time.Time)", "Value", "Cheap, safe to share, no nil receiver"],
              ["Map, func or chan types", "Value", "They are already reference-like"]
            ]
          },
          code: {
            src: `package main

import "fmt"

type Counter struct{ n int }

func (c Counter) IncVal()  { c.n++ } // works on a copy
func (c *Counter) IncPtr() { c.n++ }

type Incer interface{ IncPtr() }

type Celsius float64

func (c Celsius) F() float64 { return float64(c)*9/5 + 32 }

func main() {
	var c Counter
	c.IncVal()
	c.IncPtr() // Go takes &c automatically
	c.IncPtr()
	fmt.Println(c.n)

	var i Incer = &c // Counter (no &) would not compile: IncPtr is on *Counter
	i.IncPtr()
	fmt.Println(c.n)

	f := c.IncPtr // method value: bound to &c
	f()
	(*Counter).IncPtr(&c) // method expression: receiver is the first argument
	fmt.Println(c.n)

	fmt.Println(Celsius(100).F())
}`,
            out: `2
3
5
212`
          },
          tips: [
            "A pointer-receiver method can be called on a **nil pointer**. That is legal and sometimes useful, but dereferencing a field inside it panics.",
            "Map elements and return values are not addressable, so `m[k].PtrMethod()` and `getT().PtrMethod()` do not compile."
          ],
          qa: [
            ["When would you use a pointer receiver vs a value receiver?", "Use a **pointer receiver** when the method must modify the receiver, when the struct is large, or when it contains a mutex or other non-copyable state. Use a **value receiver** for small immutable types where copying is cheap. Keep one style per type."],
            ["Why does `var s Shape = MyType{}` fail when the method has a pointer receiver?", "Because of **method sets**. Methods with pointer receivers belong only to `*MyType`'s method set, so `MyType` does not implement the interface. Go cannot take the address automatically because a value stored in an interface is not addressable. Assign `&MyType{}` instead."],
            ["What is a method value vs a method expression?", "A **method value** `f := c.IncPtr` binds the receiver now and gives a `func()`. A **method expression** `(*Counter).IncPtr` gives a plain function whose first parameter is the receiver: `func(*Counter)`."]
          ]
        },
        {
          id: "interfaces", t: "Interfaces, any, type switches & the nil trap", level: "mid",
          tldr: "Interfaces are satisfied implicitly; an interface holding a typed nil pointer is not nil.",
          points: [
            "An interface is a set of method signatures. A type satisfies it **implicitly** by having those methods; there is no `implements` keyword.",
            "Keep interfaces **small** and define them where they are **used** (consumer side). \"Accept interfaces, return structs.\"",
            "`any` is an alias for `interface{}`, the empty interface that every type satisfies.",
            "A **type assertion** `v, ok := x.(T)` extracts the concrete value; without `ok` a wrong type panics. A **type switch** `switch v := x.(type)` branches on the dynamic type.",
            "An interface value is a pair **(type, value)**. It is `nil` only when **both** are nil. Storing a nil `*MyErr` makes the type non-nil, so `err != nil`.",
            "Compile-time check that a type implements an interface: `var _ Shape = (*Rect)(nil)`."
          ],
          code: {
            src: `package main

import (
	"fmt"
	"math"
)

type Shape interface{ Area() float64 }

type Rect struct{ W, H float64 }
type Circle struct{ R float64 }

func (r Rect) Area() float64   { return r.W * r.H }
func (c Circle) Area() float64 { return math.Pi * c.R * c.R }

var _ Shape = Rect{} // compile-time interface check

func describe(v any) string {
	switch x := v.(type) {
	case nil:
		return "nil"
	case int, int64:
		return fmt.Sprintf("integer %v", x)
	case string:
		return "string of length " + fmt.Sprint(len(x))
	case Shape:
		return fmt.Sprintf("shape with area %.2f", x.Area())
	default:
		return fmt.Sprintf("other %T", x)
	}
}

type MyErr struct{}

func (*MyErr) Error() string { return "boom" }

func check(fail bool) error {
	var p *MyErr // nil pointer
	if fail {
		p = &MyErr{}
	}
	return p // BUG: wraps a typed nil into a non-nil interface
}

func main() {
	for _, v := range []any{42, "hi", Rect{2, 3}, Circle{1}, nil, 3.5} {
		fmt.Println(describe(v))
	}

	var s Shape = Rect{2, 3}
	if r, ok := s.(Rect); ok {
		fmt.Println("rect width", r.W)
	}
	_, ok := s.(Circle)
	fmt.Println("is circle:", ok)

	err := check(false)
	fmt.Println(err == nil, err == (*MyErr)(nil))
}`,
            out: `integer 42
string of length 2
shape with area 6.00
shape with area 3.14
nil
other float64
rect width 2
is circle: false
false true`
          },
          tips: [
            "Fix for the nil trap: return a literal `nil` on the success path (`if !fail { return nil }`), never a typed nil variable.",
            "Interfaces with many methods are hard to mock and implement. The standard library's best ones have one method: `io.Reader`, `io.Writer`, `fmt.Stringer`, `error`."
          ],
          qa: [
            ["How does Go know a type implements an interface?", "By **structural typing**: if the type's method set contains every method of the interface, it implements it, checked at compile time when you assign it. There is no declaration. This lets you define an interface later, in the consuming package, for types you do not own."],
            ["Why can an error be non-nil even though the pointer inside it is nil?", "An interface value holds a **dynamic type and a dynamic value**. Returning a nil `*MyErr` as `error` sets the type to `*MyErr` and the value to nil. Since the type part is set, the interface is not nil, and `err != nil` is true. Return an untyped `nil` explicitly on success."],
            ["Difference between a type assertion and a type switch?", "A **type assertion** `x.(T)` checks for one type; use the `v, ok` form to avoid a panic. A **type switch** `switch v := x.(type)` checks several types in order, and inside each case `v` has that case's type. Both work only on interface values."],
            ["What does \"accept interfaces, return structs\" mean?", "Functions should take the **smallest interface** they need (for example `io.Reader`), so callers can pass files, buffers or test fakes. They should return **concrete types**, so callers get all methods and fields and can define their own interfaces as needed."]
          ],
          hood: {
            impl: "Non-empty interfaces are an `iface` (itab pointer + data pointer); `any` is an `eface` (type pointer + data pointer).",
            diagram: `var err error = (*MyErr)(nil)

 err (iface, 2 words)
┌──────────────┬──────────────┐
│ tab ──────┐  │ data = nil   │
└───────────┼──┴──────────────┘
            ▼
   ┌──────────────────────────┐
   │ itab                     │
   │  inter: error            │
   │  _type: *MyErr           │   tab != nil → err != nil
   │  fun[0]: (*MyErr).Error  │
   └──────────────────────────┘
var err error  →  tab = nil, data = nil  →  err == nil`,
            points: [
              "The **itab** caches the method table for one (interface, concrete type) pair, so a method call through an interface is one indirect call.",
              "Storing a non-pointer value in an interface usually copies it to the heap, which is one reason interface-heavy hot paths allocate more."
            ]
          }
        },
        {
          id: "generics", t: "Generics: type parameters & constraints", level: "mid",
          tldr: "Since Go 1.18, functions and types can take type parameters constrained by interfaces.",
          points: [
            "Syntax: `func Map[T, U any](xs []T, f func(T) U) []U`. Type arguments are usually **inferred** from the arguments.",
            "A **constraint** is an interface. It can list methods and/or a **type set**: `interface{ ~int | ~float64 }`. `~int` also accepts types whose underlying type is `int`.",
            "Built-in constraints: `any`, `comparable` (supports `==`, needed for map keys) and `cmp.Ordered` (supports `<`).",
            "Generic types: `type Stack[T any] struct{ items []T }`. Methods use the type's parameters but **cannot declare new type parameters** of their own.",
            "Use `var zero T` to return a zero value of a type parameter.",
            "Go 1.26 lets a generic type refer to itself in its own constraint, e.g. `type Adder[A Adder[A]] interface{ Add(A) A }`."
          ],
          table: {
            title: "Generics vs interfaces vs any",
            head: ["Tool", "Good for", "Cost"],
            rows: [
              ["Interface (`io.Reader`)", "Different types with the same **behaviour**", "Dynamic dispatch; values may escape to heap"],
              ["Generics (`[T cmp.Ordered]`)", "Same **algorithm** over many types: containers, `Map`, `Max`", "More complex signatures"],
              ["`any` + type switch", "Truly unknown types (decoding, logging)", "No compile-time safety, assertions needed"]
            ]
          },
          code: {
            src: `package main

import (
	"cmp"
	"fmt"
	"strings"
)

type Number interface {
	~int | ~int64 | ~float64
}

func Sum[T Number](xs []T) T {
	var total T
	for _, x := range xs {
		total += x
	}
	return total
}

func Map[T, U any](xs []T, f func(T) U) []U {
	out := make([]U, 0, len(xs))
	for _, x := range xs {
		out = append(out, f(x))
	}
	return out
}

func MaxOf[T cmp.Ordered](a, b T) T {
	if a > b {
		return a
	}
	return b
}

type Stack[T any] struct{ items []T }

func (s *Stack[T]) Push(v T) { s.items = append(s.items, v) }
func (s *Stack[T]) Pop() (T, bool) {
	var zero T
	if len(s.items) == 0 {
		return zero, false
	}
	v := s.items[len(s.items)-1]
	s.items = s.items[:len(s.items)-1]
	return v, true
}

type MyInt int // ~int lets this type in

func main() {
	fmt.Println(Sum([]int{1, 2, 3}), Sum([]float64{1.5, 2.5}), Sum([]MyInt{4, 5}))
	fmt.Println(Map([]int{1, 2, 3}, func(n int) string { return strings.Repeat("*", n) }))
	fmt.Println(MaxOf("go", "rust"), MaxOf(3, 7))

	var s Stack[string]
	s.Push("a")
	s.Push("b")
	v1, _ := s.Pop()
	v2, _ := s.Pop()
	v3, ok := s.Pop()
	fmt.Printf("%s %s %q %v\\n", v1, v2, v3, ok)
}`,
            out: `6 4 9
[* ** ***]
rust 7
b a "" false`
          },
          tips: [
            "Don't reach for generics first. Start with concrete code and generalise when you have two or three real copies of the same algorithm.",
            "Interfaces with type sets (`~int | ~float64`) can only be used as constraints, not as normal variable types."
          ],
          qa: [
            ["What does the `~` mean in a constraint?", "`~T` means **any type whose underlying type is T**. `~int` accepts `int` and also named types like `type MyInt int`. Without the tilde only exactly `int` matches."],
            ["Difference between `any` and `comparable`?", "`any` allows every type but only lets you do things every type supports (assign, pass, store). **`comparable`** limits to types that support `==` and `!=`, which you need for map keys or equality checks. Use `cmp.Ordered` when you also need `<`."],
            ["When would you choose generics over an interface?", "Use **generics** when the code is the same algorithm for many types and you want type safety without boxing: containers, `Map/Filter`, `Max`. Use an **interface** when types share behaviour but implement it differently (`Write`, `Area`). If a type parameter is only used to call methods, a plain interface is usually simpler."]
          ]
        }
      ]
    },
    {
      g: "Errors & control flow",
      items: [
        {
          id: "errors", t: "Errors: values, wrapping, Is & As", level: "basic",
          tldr: "Errors are ordinary values returned last; wrap them with `%w` and inspect the chain with `errors.Is` and `errors.As`.",
          points: [
            "`error` is a one-method interface: `Error() string`. Functions return it as the **last** value, and callers check `if err != nil` right away.",
            "**Sentinel errors** are package-level values like `io.EOF` or `var ErrNotFound = errors.New(\"not found\")`. **Custom error types** carry extra fields.",
            "`fmt.Errorf(\"load config: %w\", err)` **wraps** the error, adding context while keeping the original. `%v` formats the text only and breaks the chain.",
            "`errors.Is(err, ErrNotFound)` walks the chain comparing values. `errors.As(err, &target)` finds the first error of a type. Go 1.26 adds generic `errors.AsType[*T](err)`.",
            "`errors.Join(e1, e2)` (and multiple `%w` in one `Errorf`) builds an error tree; `Is`/`As` search all branches.",
            "Handle an error **once**: either log it or return it with context, not both."
          ],
          table: {
            title: "Inspecting errors",
            head: ["Need", "Use", "Not"],
            rows: [
              ["Is it this specific error value?", "`errors.Is(err, ErrX)`", "`err == ErrX` (fails once wrapped)"],
              ["Is it this error type, and get its fields?", "`errors.As(err, &t)` / `errors.AsType[T](err)`", "`err.(*T)` (only checks the outer error)"],
              ["Add context", "`fmt.Errorf(\"ctx: %w\", err)`", "`fmt.Errorf(\"ctx: %v\", err)` (loses the chain)"],
              ["Combine several errors", "`errors.Join(a, b)`", "String concatenation"]
            ]
          },
          code: {
            src: `package main

import (
	"errors"
	"fmt"
	"io"
)

var ErrNotFound = errors.New("not found")

type ValidationError struct{ Field string }

func (e *ValidationError) Error() string { return "invalid " + e.Field }

func find(id int) error {
	if id == 0 {
		return fmt.Errorf("find user %d: %w", id, ErrNotFound)
	}
	if id < 0 {
		return fmt.Errorf("load: %w", &ValidationError{Field: "id"})
	}
	return nil
}

func main() {
	err := find(0)
	fmt.Println(err)
	fmt.Println(errors.Is(err, ErrNotFound), err == ErrNotFound)

	err = find(-1)
	var ve *ValidationError
	if errors.As(err, &ve) {
		fmt.Println("As:", ve.Field)
	}
	if v, ok := errors.AsType[*ValidationError](err); ok { // Go 1.26+
		fmt.Println("AsType:", v.Field)
	}

	flat := fmt.Errorf("x: %v", ErrNotFound) // %v does not wrap
	fmt.Println(errors.Is(flat, ErrNotFound))

	joined := errors.Join(ErrNotFound, io.EOF)
	fmt.Println(errors.Is(joined, io.EOF), find(7) == nil)
}`,
            out: `find user 0: not found
true false
As: id
AsType: id
false
true true`
          },
          tips: [
            "Error strings should be lower-case and without trailing punctuation, because they get wrapped into longer messages.",
            "Wrapping makes the inner error part of your API. Use `%v` on purpose when you don't want callers to depend on an implementation detail."
          ],
          qa: [
            ["Why does Go use error values instead of exceptions?", "It makes failure **explicit in the control flow**: you can see every place an error can happen and must decide what to do. There is no hidden jump up the stack. The cost is more `if err != nil` code, which the community accepts for clarity."],
            ["Difference between `errors.Is` and `errors.As`?", "**`errors.Is`** answers \"is this error, or anything it wraps, equal to this value?\" and is used for sentinels like `io.EOF`. **`errors.As`** answers \"is there an error of this **type** in the chain?\" and assigns it to your target so you can read its fields. Go 1.26 adds the generic `errors.AsType`."],
            ["What is the difference between `%w` and `%v` in `fmt.Errorf`?", "**`%w`** wraps: the result has an `Unwrap` method so `errors.Is/As` can reach the original. **`%v`** only copies the message text, so the original error is no longer reachable. Both produce the same string."]
          ]
        },
        {
          id: "defer-panic", t: "defer, panic & recover", level: "mid",
          tldr: "Deferred calls run LIFO when the function returns, with arguments evaluated at the defer line; `recover` in a defer stops a panic.",
          points: [
            "`defer f(x)` schedules `f` to run when the surrounding **function** returns (not the block), including during a panic.",
            "Multiple defers run in **LIFO** order (a stack).",
            "**Arguments are evaluated immediately** when `defer` executes. A deferred closure, instead, reads variables when it runs.",
            "Deferred closures can modify **named return values**, which is how you set `err` after a recover or add cleanup errors.",
            "`panic` unwinds the stack running defers. `recover()` returns the panic value only when called **directly in a deferred function**; elsewhere it returns nil.",
            "Use panic for programmer bugs and impossible states. A panic in a goroutine that is not recovered **crashes the whole program**; one goroutine cannot recover another's panic."
          ],
          code: {
            src: `package main

import "fmt"

func order() {
	for i := range 3 {
		defer fmt.Print(i, " ")
	}
	fmt.Print("body ")
}

func args() {
	x := 1
	defer fmt.Println("deferred arg x =", x)            // x evaluated now
	defer func() { fmt.Println("closure sees x =", x) }() // reads x later
	x = 2
}

func named() (n int) {
	defer func() { n *= 10 }() // can change the named result
	return 5
}

func safeDiv(a, b int) (q int, err error) {
	defer func() {
		if r := recover(); r != nil {
			err = fmt.Errorf("recovered: %v", r)
		}
	}()
	return a / b, nil
}

func main() {
	order()
	fmt.Println()
	args()
	fmt.Println(named())
	fmt.Println(safeDiv(10, 2))
	fmt.Println(safeDiv(1, 0))
}`,
            out: `body 2 1 0 
closure sees x = 2
deferred arg x = 1
50
5 <nil>
0 recovered: runtime error: integer divide by zero`
          },
          tips: [
            "Don't `defer` inside a long loop (e.g. closing files). Defers pile up until the function returns. Move the body into a helper function.",
            "`defer f.Close()` ignores the close error. For writes, check it: `defer func() { err = errors.Join(err, f.Close()) }()`.",
            "`os.Exit` and `log.Fatal` skip deferred calls."
          ],
          qa: [
            ["In what order do deferred calls run, and when are their arguments evaluated?", "They run in **LIFO** order when the function returns. Arguments (and the receiver) are **evaluated when the `defer` statement runs**, not later. Use a closure if you want the value at return time."],
            ["How do `panic` and `recover` work?", "`panic` stops normal execution and unwinds the goroutine's stack, running deferred calls. If a deferred function calls **`recover()`**, the panic stops and recover returns the panic value; the function then returns normally (named results can be set). If nothing recovers, the program crashes with a stack trace."],
            ["When is it OK to use panic?", "For **unrecoverable programmer errors**: impossible states, broken invariants, failed `Must` helpers during init (`regexp.MustCompile`). Libraries should return errors instead. HTTP servers recover per request so one bad handler does not kill the process."]
          ]
        }
      ]
    },
    {
      g: "Concurrency",
      items: [
        {
          id: "goroutines-gmp", t: "Goroutines & the GMP scheduler", level: "adv",
          tldr: "Goroutines are cheap user-space threads multiplexed onto OS threads by the runtime's G-M-P scheduler.",
          points: [
            "`go f()` starts a goroutine. It starts with a small stack (a few KB) that **grows and shrinks** as needed, so a program can run hundreds of thousands of them.",
            "When `main` returns the program exits and **all goroutines are killed**. Wait for them with `sync.WaitGroup`, channels or `errgroup`.",
            "**G** = goroutine, **M** = OS thread, **P** = processor (a scheduling context with a local run queue). An M must hold a P to run Go code. There are `GOMAXPROCS` Ps.",
            "**Work stealing**: an idle P takes half of another P's run queue, or checks the global queue and the network poller.",
            "Blocking syscalls hand the P to another M; network I/O parks the G on the **netpoller** (epoll/kqueue) instead of blocking a thread.",
            "Scheduling is **preemptive**: since Go 1.14 long-running loops are interrupted with signals (asynchronous preemption). Go 1.25 made `GOMAXPROCS` respect container CPU limits on Linux.",
            "Go 1.25 added `wg.Go(f)`, which does `Add(1)`, starts the goroutine and calls `Done` for you."
          ],
          table: {
            title: "Goroutine vs OS thread",
            head: ["", "Goroutine", "OS thread"],
            rows: [
              ["Initial stack", "A few KB, growable", "Fixed, often 1–8 MB"],
              ["Created and scheduled by", "Go runtime (user space)", "Kernel"],
              ["Context switch", "Cheap: a few registers, no syscall", "Expensive: kernel mode switch"],
              ["Identity", "No public ID (by design)", "Has a thread ID"],
              ["Typical count", "10^5 – 10^6", "10^3 – 10^4"]
            ]
          },
          code: {
            src: `package main

import (
	"fmt"
	"sync"
	"sync/atomic"
)

func main() {
	var wg sync.WaitGroup
	results := make([]int, 5)
	for i := range 5 {
		wg.Add(1) // Add before starting the goroutine
		go func() {
			defer wg.Done()
			results[i] = i * i // each goroutine owns one index: no race
		}()
	}
	wg.Wait()
	fmt.Println(results)

	var wg2 sync.WaitGroup
	var total atomic.Int64
	for i := 1; i <= 100; i++ {
		wg2.Go(func() { total.Add(int64(i)) }) // Go 1.25+
	}
	wg2.Wait()
	fmt.Println(total.Load())
}`,
            out: `[0 1 4 9 16]
5050`
          },
          tips: [
            "Call `wg.Add` **before** `go`, not inside the goroutine, or `Wait` may return before the goroutine has registered.",
            "Every goroutine you start needs a clear way to **stop** (context, closed channel). Leaked goroutines hold memory forever; Go 1.26 adds an experimental `goroutineleak` profile."
          ],
          qa: [
            ["What is a goroutine and how is it different from a thread?", "A **goroutine** is a function running concurrently, managed by the Go runtime rather than the OS. It starts with a tiny growable stack, is created and switched in user space, and is multiplexed onto a small number of OS threads. So it is far cheaper than a thread in memory and switching cost."],
            ["Explain the GMP model.", "**G** is a goroutine, **M** is an OS thread and **P** is a logical processor holding a local run queue. An M runs Gs only while holding a P, and there are `GOMAXPROCS` Ps, so that bounds parallelism. Idle Ps steal work from others; blocked syscalls release the P so another M can continue; network waits park the G on the netpoller."],
            ["What does GOMAXPROCS control?", "The number of **Ps**, i.e. how many goroutines can execute Go code **in parallel**. It defaults to the number of CPUs; from Go 1.25 on Linux it also respects the container's CPU limit. It does not limit the number of goroutines or threads blocked in syscalls."],
            ["What happens to running goroutines when main returns?", "They are **terminated immediately** with no cleanup and no deferred calls. That is why you wait with a WaitGroup or channel, and use context to tell workers to stop before shutting down."]
          ],
          hood: {
            impl: "The scheduler lives in `runtime/proc.go`; each P owns a 256-slot local run queue plus a `runnext` slot.",
            diagram: `            Global run queue  [G][G]
                     │ (checked periodically)
   ┌─────────────────┴─────────────────────┐
┌──┴───────────────┐         ┌─────────────┴────┐
│ P0  local: G G G │ ◄─steal─│ P1  local: empty │
└──┬───────────────┘         └──┬───────────────┘
   │ runs                       │ runs
┌──┴──┐                      ┌──┴──┐       ┌────────────────┐
│ M0  │ (OS thread)          │ M1  │       │ M2 blocked in  │
└─────┘                      └─────┘       │ syscall; its P │
                                           │ was handed off │
                                           └────────────────┘
   netpoller (epoll/kqueue) wakes Gs waiting on sockets`,
            points: [
              "A newly created G goes to the current P's `runnext`, so a producer/consumer pair tends to run back to back on the same P with warm caches.",
              "The **sysmon** background thread retakes Ps from long syscalls and triggers preemption of Gs that ran longer than about 10 ms."
            ]
          }
        },
        {
          id: "channels-select", t: "Channels, select & timeouts", level: "mid",
          tldr: "Channels pass values between goroutines and synchronise them; `select` waits on several channel operations at once.",
          points: [
            "**Unbuffered** `make(chan T)`: a send blocks until a receiver takes it, a hand-off that synchronises both sides. **Buffered** `make(chan T, n)`: sends block only when the buffer is full.",
            "Only the **sender closes** a channel, to say \"no more values\". Receiving from a closed channel returns the zero value immediately; use `v, ok := <-ch` to detect it. `for v := range ch` stops at close.",
            "Send on a closed channel **panics**; closing twice **panics**. Send or receive on a **nil channel blocks forever**.",
            "Directional types `chan<- T` (send-only) and `<-chan T` (receive-only) document intent and are checked by the compiler.",
            "`select` blocks until one case can proceed and picks **randomly** if several are ready. A `default` case makes it non-blocking.",
            "Timeouts: `case <-time.After(d)` or a context's `Done()`. Setting a channel variable to **nil** disables its case in a select."
          ],
          table: {
            title: "Channel operations by state",
            head: ["Operation", "nil channel", "Open channel", "Closed channel"],
            rows: [
              ["Send `ch <- v`", "Blocks forever", "Blocks until received / buffer space", "**Panic**"],
              ["Receive `<-ch`", "Blocks forever", "Blocks until a value arrives", "Zero value, `ok == false`"],
              ["`close(ch)`", "**Panic**", "Succeeds", "**Panic**"],
              ["`len` / `cap`", "0 / 0", "Buffered count / size", "Remaining buffered / size"]
            ]
          },
          code: [
            {
              title: "Unbuffered, buffered, close and range",
              src: `package main

import "fmt"

func main() {
	ch := make(chan int) // unbuffered
	go func() {
		defer close(ch) // sender closes
		for i := range 3 {
			ch <- i * 10
		}
	}()
	for v := range ch { // ends when ch is closed and drained
		fmt.Print(v, " ")
	}
	fmt.Println()

	v, ok := <-ch // closed: zero value, ok=false
	fmt.Println(v, ok)

	buf := make(chan string, 2)
	buf <- "a"
	buf <- "b" // no receiver needed: buffer has room
	fmt.Println(len(buf), cap(buf))
	select {
	case buf <- "c":
		fmt.Println("sent")
	default: // non-blocking send
		fmt.Println("buffer full, skipped")
	}
}`,
              out: `0 10 20 
0 false
2 2
buffer full, skipped`
            },
            {
              title: "Timeouts and nil channels in select",
              src: `package main

import (
	"fmt"
	"time"
)

func gen(nums ...int) <-chan int {
	out := make(chan int)
	go func() {
		defer close(out)
		for _, n := range nums {
			out <- n
		}
	}()
	return out
}

func main() {
	slow := make(chan string, 1) // buffered so the sender never leaks
	go func() {
		time.Sleep(200 * time.Millisecond)
		slow <- "done"
	}()
	select {
	case r := <-slow:
		fmt.Println(r)
	case <-time.After(50 * time.Millisecond):
		fmt.Println("timeout")
	}

	a, b := gen(1, 2), gen(10, 20)
	sum := 0
	for a != nil || b != nil {
		select {
		case v, ok := <-a:
			if !ok {
				a = nil // a nil channel is never ready: disables this case
				continue
			}
			sum += v
		case v, ok := <-b:
			if !ok {
				b = nil
				continue
			}
			sum += v
		}
	}
	fmt.Println("sum", sum)
}`,
              out: `timeout
sum 33`
            }
          ],
          tips: [
            "In a timeout pattern, make the result channel **buffered (1)** so the worker can still send after the caller gave up; otherwise the worker goroutine leaks.",
            "Don't close a channel from the receiver side or when several senders exist. Use a `sync.WaitGroup` plus one closer goroutine, or a separate done channel.",
            "`time.After` in a hot loop creates a timer per iteration; reuse a `time.Timer` or use a context deadline."
          ],
          qa: [
            ["Difference between buffered and unbuffered channels?", "An **unbuffered** channel has no storage: a send waits until a receiver takes the value, so it is a synchronisation point. A **buffered** channel has a queue of size n: sends only block when it is full and receives only block when it is empty. Buffers decouple timing but are not a fix for a design that deadlocks."],
            ["What happens when you send to or close a closed channel? And with a nil channel?", "Sending on a closed channel **panics**, and so does closing it again or closing a nil channel. Receiving from a closed channel returns the zero value with `ok == false`. Sending to or receiving from a **nil channel blocks forever**, which is useful in `select` to turn off a case."],
            ["How does `select` choose between ready cases?", "If several cases are ready it picks one **uniformly at random**, to avoid starvation. If none is ready it blocks, unless there is a `default`, which runs immediately. An empty `select {}` blocks forever."],
            ["Who should close a channel and why?", "The **sender** (owner) closes it, because only the sender knows when no more values will come, and sending after close panics. Receivers never close. With multiple senders, wait for all of them (WaitGroup) and close from one coordinating goroutine. Closing is optional; it is only needed to signal receivers such as `range`."]
          ],
          hood: {
            impl: "`make(chan T, n)` allocates a `runtime.hchan`: a lock, a circular buffer and two queues of waiting goroutines.",
            diagram: `hchan (make(chan int, 4))
┌──────────────────────────────────────────┐
│ lock          mutex guarding everything  │
│ buf  ──► ┌────┬────┬────┬────┐           │
│          │ 10 │ 20 │    │    │ ring      │
│          └────┴────┴────┴────┘           │
│ qcount 2   dataqsiz 4   closed 0         │
│ sendx 2    recvx 0                       │
│ sendq ──► [sudog G7]  (blocked senders)  │
│ recvq ──► []          (blocked receivers)│
└──────────────────────────────────────────┘`,
            points: [
              "If a receiver is already waiting, a send **copies the value directly** onto the receiver's stack and wakes it, skipping the buffer.",
              "A blocked goroutine is wrapped in a `sudog`, queued, and parked with `gopark`; the scheduler runs something else until `goready` wakes it."
            ]
          }
        },
        {
          id: "sync-primitives", t: "sync: WaitGroup, Mutex, RWMutex, Once & atomics", level: "mid",
          tldr: "Use the `sync` package to protect shared memory when channels are not the natural fit.",
          points: [
            "\"Don't communicate by sharing memory; share memory by communicating.\" Still, a **mutex** is often simpler for guarding a map or counter.",
            "`sync.WaitGroup`: `Add(n)` before starting, `Done()` in each goroutine, `Wait()` to block. Go 1.25's `wg.Go(f)` wraps all three.",
            "`sync.Mutex`: `Lock`/`Unlock`, usually `mu.Lock(); defer mu.Unlock()`. **Not reentrant**: locking twice in the same goroutine deadlocks.",
            "`sync.RWMutex`: many readers (`RLock`) or one writer (`Lock`). Worth it only when reads heavily dominate and critical sections are not tiny.",
            "`sync.Once` runs initialisation exactly once, even with concurrent callers. `sync.OnceValue`/`OnceValues` (Go 1.21) return the cached result.",
            "`sync/atomic` types (`atomic.Int64`, `atomic.Bool`, `atomic.Pointer[T]`) give lock-free counters and flags. `sync.Pool` reuses temporary objects to cut GC pressure."
          ],
          table: {
            title: "Channel or mutex?",
            head: ["Situation", "Prefer", "Why"],
            rows: [
              ["Passing ownership of data / work items", "Channel", "Clear hand-off between stages"],
              ["Protecting a shared map, cache or struct", "Mutex / RWMutex", "Simpler and faster than a manager goroutine"],
              ["Simple counter or flag", "`sync/atomic`", "No lock, no contention overhead"],
              ["Signalling done / cancel to many goroutines", "Close a channel or `context`", "Close broadcasts to all receivers"],
              ["One-time lazy init", "`sync.Once` / `OnceValue`", "Thread-safe and runs exactly once"]
            ]
          },
          code: {
            src: `package main

import (
	"fmt"
	"sync"
)

type SafeCounter struct {
	mu sync.Mutex
	m  map[string]int
}

func (c *SafeCounter) Inc(key string) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.m[key]++
}

type Cache struct {
	mu   sync.RWMutex
	data map[string]string
}

func (c *Cache) Get(k string) (string, bool) {
	c.mu.RLock() // many readers at once
	defer c.mu.RUnlock()
	v, ok := c.data[k]
	return v, ok
}

func (c *Cache) Set(k, v string) {
	c.mu.Lock() // exclusive writer
	defer c.mu.Unlock()
	c.data[k] = v
}

func main() {
	c := SafeCounter{m: map[string]int{}}
	var wg sync.WaitGroup
	for range 1000 {
		wg.Go(func() { c.Inc("hits") })
	}
	wg.Wait()
	fmt.Println(c.m["hits"])

	cache := Cache{data: map[string]string{}}
	cache.Set("lang", "go")
	fmt.Println(cache.Get("lang"))

	var once sync.Once
	for range 3 {
		once.Do(func() { fmt.Println("init runs once") })
	}

	loadConfig := sync.OnceValue(func() string {
		fmt.Println("loading config")
		return "cfg-v1"
	})
	fmt.Println(loadConfig(), loadConfig())
}`,
            out: `1000
go true
init runs once
loading config
cfg-v1 cfg-v1`
          },
          tips: [
            "Never copy a value containing a `Mutex` or `WaitGroup` after first use; pass pointers. `go vet` (copylocks) catches many cases.",
            "Keep critical sections short and never hold a lock while doing I/O or sending on a channel.",
            "Lock ordering: if code takes two locks, always take them in the same order to avoid deadlock."
          ],
          qa: [
            ["Mutex vs RWMutex?", "A **Mutex** allows one holder at a time. An **RWMutex** allows many concurrent readers or one writer. RWMutex helps for read-heavy data with non-trivial read sections; for short sections or balanced read/write it can be slower because of its extra bookkeeping."],
            ["Is `sync.Mutex` reentrant?", "**No.** If a goroutine that holds the lock calls `Lock` again, it deadlocks. Go deliberately has no recursive mutex; restructure so the inner function expects the lock to already be held (often named `xxxLocked`)."],
            ["When would you use `sync.Once`?", "For **lazy, thread-safe initialisation** that must happen exactly once: opening a shared client, loading config, building a lookup table. All concurrent callers block until the first call finishes. If the function panics, Once still counts it as done. `sync.OnceValue` also caches the return value."],
            ["When would you choose atomics over a mutex?", "For a **single word** of state: counters, flags, or swapping a pointer to an immutable config (`atomic.Pointer[T]`). Atomics avoid locking but can't protect invariants that span several fields; use a mutex for that."]
          ]
        },
        {
          id: "worker-pools", t: "Worker pools, pipelines, fan-out & fan-in", level: "adv",
          tldr: "Bound concurrency with a fixed set of workers reading from a jobs channel, and merge results back into one channel.",
          points: [
            "**Worker pool**: N goroutines `range` over a `jobs` channel and send to `results`. It caps concurrency (CPU, DB connections, API rate limits).",
            "**Fan-out**: several goroutines read from the same channel to share work. **Fan-in**: merge several channels into one.",
            "**Pipeline**: stages connected by channels (`gen → square → sum`). Each stage closes its output when its input is done.",
            "Close `results` only after **all** workers finish: one goroutine does `wg.Wait(); close(results)`.",
            "A buffered channel used as a **semaphore** (`sem := make(chan struct{}, N)`) is a simpler way to cap concurrent goroutines.",
            "In production, `golang.org/x/sync/errgroup` adds error propagation, context cancellation and `SetLimit(n)` on top of this pattern."
          ],
          code: [
            {
              title: "Worker pool",
              src: `package main

import (
	"fmt"
	"slices"
	"sync"
)

func worker(jobs <-chan int, results chan<- int, wg *sync.WaitGroup) {
	defer wg.Done()
	for j := range jobs { // stops when jobs is closed
		results <- j * j
	}
}

func main() {
	jobs := make(chan int, 9)
	results := make(chan int, 9)
	var wg sync.WaitGroup
	for range 3 { // 3 workers = max 3 jobs in parallel
		wg.Add(1)
		go worker(jobs, results, &wg)
	}
	for j := 1; j <= 9; j++ {
		jobs <- j
	}
	close(jobs)

	go func() {
		wg.Wait()
		close(results) // only after every worker is done
	}()

	var out []int
	for r := range results {
		out = append(out, r)
	}
	slices.Sort(out) // completion order is not deterministic
	fmt.Println(out)
}`,
              out: `[1 4 9 16 25 36 49 64 81]`
            },
            {
              title: "Pipeline with fan-out and fan-in",
              src: `package main

import (
	"fmt"
	"sync"
)

func gen(n int) <-chan int {
	out := make(chan int)
	go func() {
		defer close(out)
		for i := 1; i <= n; i++ {
			out <- i
		}
	}()
	return out
}

func square(in <-chan int) <-chan int {
	out := make(chan int)
	go func() {
		defer close(out)
		for v := range in {
			out <- v * v
		}
	}()
	return out
}

func merge[T any](chans ...<-chan T) <-chan T {
	out := make(chan T)
	var wg sync.WaitGroup
	for _, c := range chans {
		wg.Go(func() {
			for v := range c {
				out <- v
			}
		})
	}
	go func() { wg.Wait(); close(out) }()
	return out
}

func main() {
	src := gen(10)
	// fan-out: three squarers share one input channel
	sq1, sq2, sq3 := square(src), square(src), square(src)
	total := 0
	for v := range merge(sq1, sq2, sq3) { // fan-in
		total += v
	}
	fmt.Println("sum of squares 1..10 =", total)
}`,
              out: `sum of squares 1..10 = 385`
            }
          ],
          tips: [
            "If a consumer may stop early, every stage needs a way to quit (a `done` channel or context), or upstream goroutines block forever on send.",
            "Results from a pool arrive in **completion order**. Send an index with each job if you need to restore input order."
          ],
          qa: [
            ["How would you implement a worker pool in Go?", "Create a buffered `jobs` channel and a `results` channel. Start **N workers** that `range` over jobs and send results, each calling `wg.Done` at the end. The producer sends jobs then **closes jobs**. A separate goroutine waits on the WaitGroup and **closes results**, so the consumer's `range results` ends cleanly."],
            ["How do you limit the number of concurrent HTTP calls to 10?", "Use a worker pool with 10 workers, or a **semaphore**: `sem := make(chan struct{}, 10)`; acquire with `sem <- struct{}{}` before the call and release with `<-sem` after. With `errgroup`, `g.SetLimit(10)` does the same and also cancels on the first error."],
            ["Scenario: a pipeline hangs when the consumer returns early on error. Why and how do you fix it?", "Upstream stages are blocked on **sends that nobody receives**, so they leak. Pass a `context` (or done channel) to every stage and use `select { case out <- v: case <-ctx.Done(): return }`. Cancel the context when the consumer stops."]
          ]
        },
        {
          id: "context", t: "context: cancellation, deadlines & values", level: "adv",
          tldr: "A `context.Context` carries cancellation, deadlines and request-scoped values across API boundaries and goroutines.",
          points: [
            "Pass it as the **first parameter**, named `ctx`. Never store it in a struct or pass nil (use `context.Background()` or `context.TODO()`).",
            "`WithCancel`, `WithTimeout`, `WithDeadline` return a child context and a `cancel` func. **Always `defer cancel()`** to release timers and children.",
            "Cancelling a parent cancels **all its children**, so one cancelled HTTP request stops every DB query and RPC beneath it.",
            "Long-running code checks `<-ctx.Done()` in a `select`, or `ctx.Err()` in loops. `Err()` returns `context.Canceled` or `context.DeadlineExceeded`.",
            "`WithCancelCause` / `context.Cause` (1.20) record **why** it was cancelled. `AfterFunc` (1.21) runs a callback on cancellation; `WithoutCancel` (1.21) detaches from the parent.",
            "`WithValue` is only for **request-scoped data** (trace ID, auth info), with an unexported key type. Never use it for optional function parameters."
          ],
          code: {
            src: `package main

import (
	"context"
	"errors"
	"fmt"
	"time"
)

func work(ctx context.Context, d time.Duration) error {
	select {
	case <-time.After(d): // pretend work
		return nil
	case <-ctx.Done():
		return ctx.Err()
	}
}

type ctxKey struct{} // unexported key type avoids collisions

func main() {
	ctx, cancel := context.WithTimeout(context.Background(), 50*time.Millisecond)
	defer cancel()
	fmt.Println(work(ctx, 10*time.Millisecond))
	err := work(ctx, 200*time.Millisecond)
	fmt.Println(err, errors.Is(err, context.DeadlineExceeded))

	parent, cancelParent := context.WithCancel(context.Background())
	child, cancelChild := context.WithTimeout(parent, time.Hour)
	defer cancelChild()
	cancelParent() // cancelling a parent cancels all children
	<-child.Done()
	fmt.Println(child.Err())

	cctx, cancelCause := context.WithCancelCause(context.Background())
	cancelCause(errors.New("shutting down"))
	fmt.Println(cctx.Err(), "|", context.Cause(cctx))

	vctx := context.WithValue(context.Background(), ctxKey{}, "req-42")
	fmt.Println(vctx.Value(ctxKey{}))
}`,
            out: `<nil>
context deadline exceeded true
context canceled
context canceled | shutting down
req-42`
          },
          tips: [
            "Forgetting `cancel()` leaks the context's timer and goroutine until the parent ends. `go vet` (lostcancel) warns about it.",
            "Context only **signals** cancellation. Your code must check it and return; it cannot kill a goroutine."
          ],
          qa: [
            ["What is `context.Context` used for?", "It carries **cancellation signals, deadlines and request-scoped values** down a call chain. In a server, each request gets a context; when the client disconnects or the timeout hits, everything started for that request (queries, RPCs, goroutines) sees `ctx.Done()` close and stops."],
            ["Why must you always call the cancel function?", "`WithCancel/WithTimeout` register the child with its parent and may start a timer. Calling **cancel** removes it and frees those resources immediately; otherwise they live until the parent is cancelled or the deadline passes, which is a leak in long-lived parents. `defer cancel()` right after creation is the idiom."],
            ["Difference between `context.Background()` and `context.TODO()`?", "Both are empty, never-cancelled root contexts. **`Background`** is for main, init, tests and top-level requests. **`TODO`** marks places where a proper context should be passed but the code is not wired up yet; it signals intent to readers and linters."],
            ["What should and shouldn't go into context values?", "Only **request-scoped metadata** that crosses API boundaries: trace/request IDs, authenticated user, deadlines from upstream. Not dependencies, config or optional parameters; those belong in function arguments or struct fields. Use an unexported key type to avoid collisions."]
          ]
        },
        {
          id: "races-loopvar", t: "Data races, race detector & loop variables", level: "adv",
          tldr: "A data race is unsynchronised concurrent access with at least one write; detect it with `-race`. Go 1.22 made loop variables per-iteration.",
          points: [
            "A **data race**: two goroutines access the same memory at the same time, at least one writes, and there is no happens-before ordering. The result is **undefined**, not just a wrong count.",
            "The **race detector** (`go test -race`, `go run -race`, `go build -race`) instruments memory accesses and reports races that **actually happen** during the run. It adds roughly 5–10x CPU and memory overhead.",
            "Fix races with a mutex, atomics, or by giving ownership to one goroutine and communicating with channels.",
            "A **race condition** is broader: a logic bug that depends on timing (check-then-act), which can exist even without a data race.",
            "**Go 1.22 loop variables**: each iteration of a `for` loop now has its **own copy** of the variable, so closures and goroutines capture the expected value. It applies when the module's `go` line is 1.22 or later.",
            "Before 1.22, `for i := ...` had one shared variable, so `go func(){ use(i) }()` often saw the last value; the old fix was `i := i`."
          ],
          code: [
            {
              title: "Per-iteration loop variables (Go 1.22+)",
              src: `package main

import "fmt"

func main() {
	var prints []func()
	for i := 0; i < 3; i++ {
		prints = append(prints, func() { fmt.Print(i, " ") })
	}
	for _, f := range prints {
		f() // Go 1.22+: 0 1 2   (before 1.22: 3 3 3)
	}
	fmt.Println()

	var ptrs []*int
	for _, v := range []int{10, 20, 30} {
		ptrs = append(ptrs, &v) // each iteration has its own v now
	}
	fmt.Println(*ptrs[0], *ptrs[1], *ptrs[2])
}`,
              out: `0 1 2 
10 20 30`
            },
            {
              title: "A racy counter (run with -race)",
              src: `package main

import (
	"fmt"
	"sync"
)

func main() {
	count := 0
	var wg sync.WaitGroup
	for range 1000 {
		wg.Go(func() {
			count++ // read-modify-write from many goroutines: DATA RACE
		})
	}
	wg.Wait()
	fmt.Println(count) // anything up to 1000

	// go run -race main.go  →  "WARNING: DATA RACE ... Write at ... by goroutine N"
	// Fix: atomic.Int64 / sync.Mutex around count++
}`
            }
          ],
          tips: [
            "The race detector only finds races on code paths your tests execute. Run the test suite with `-race` in CI, with realistic concurrency.",
            "\"Benign\" races do not exist in Go. The compiler may reorder or cache unsynchronised accesses, so even a racing bool flag is a bug."
          ],
          qa: [
            ["What is a data race and how do you detect it?", "A **data race** is concurrent access to the same variable from two goroutines, at least one of them a write, without synchronisation. Detect it with the **race detector**: `go test -race ./...`. It reports the two conflicting accesses with stack traces. It only sees races that occur during that run."],
            ["Data race vs race condition?", "A **data race** is a memory-level bug: unsynchronised conflicting access. A **race condition** is a logic bug where the outcome depends on timing, like two goroutines both checking a balance and then both withdrawing. Each lock-protected step can be race-free while the overall check-then-act still has a race condition."],
            ["What changed about loop variables in Go 1.22?", "Before 1.22, a `for` loop declared the variable **once** and reused it, so closures and goroutines captured the same variable and often saw the final value. Since 1.22 every iteration gets a **fresh variable**, so `go func(){ fmt.Println(i) }()` sees that iteration's `i`. The new behaviour is enabled per module by `go 1.22` or later in go.mod."],
            ["Is `count++` atomic in Go?", "No. It is a **read, add, write** sequence. Two goroutines can read the same value and both write back value+1, losing an increment. Use `atomic.Int64.Add` or a mutex."]
          ]
        }
      ]
    },
    {
      g: "Runtime, tooling & web",
      items: [
        {
          id: "memory-gc", t: "Memory, escape analysis & garbage collection", level: "adv",
          tldr: "The compiler decides stack vs heap with escape analysis; heap objects are freed by a concurrent mark-and-sweep GC.",
          points: [
            "**Escape analysis** runs at compile time. A value stays on the goroutine's **stack** if the compiler can prove it does not outlive the function; otherwise it is **moved to the heap**.",
            "Common reasons to escape: returning a pointer to a local, storing it in an interface or a long-lived structure, capturing it in a closure that outlives the call, or a size unknown at compile time.",
            "See decisions with `go build -gcflags=-m`. Stack allocation is nearly free; heap allocation costs allocator time and later GC work.",
            "The GC is a **concurrent, tri-colour, mark-and-sweep, non-moving** collector with short stop-the-world phases. Go 1.26 enables the **Green Tea** GC by default, which scans small objects with better memory locality.",
            "Tune with **`GOGC`** (default 100: next GC when the heap grows 100% over the live heap) and **`GOMEMLIMIT`** (a soft total memory limit, useful in containers).",
            "Reduce GC pressure: fewer allocations, pre-sized slices and maps, `sync.Pool` for hot temporary buffers, values instead of pointers in big slices."
          ],
          table: {
            title: "Stack vs heap",
            head: ["", "Stack", "Heap"],
            rows: [
              ["Decided by", "Compiler (does not escape)", "Compiler (escapes)"],
              ["Allocation cost", "Move the stack pointer", "Allocator call"],
              ["Freed", "When the function returns", "By the garbage collector"],
              ["Scope", "One goroutine", "Shared, any goroutine"],
              ["Visible in profiles", "No", "Yes: `-benchmem`, `pprof` allocs"]
            ]
          },
          code: [
            {
              title: "Measuring allocations",
              src: `package main

import (
	"fmt"
	"testing"
)

type point struct{ x, y int }

var sink *point

//go:noinline
func newPoint() *point {
	p := point{1, 2}
	return &p // p outlives the call: moved to heap
}

//go:noinline
func sumLocal() int {
	arr := [4]int{1, 2, 3, 4} // never leaves the function: stays on stack
	return arr[0] + arr[1] + arr[2] + arr[3]
}

func main() {
	heap := testing.AllocsPerRun(100, func() { sink = newPoint() })
	stack := testing.AllocsPerRun(100, func() { _ = sumLocal() })
	fmt.Println("allocs per call:", heap, stack)
}`,
              out: `allocs per call: 1 0`
            },
            {
              title: "Escape analysis output for the snippet above",
              lang: "text",
              src: `$ go build -gcflags=-m main.go
./main.go:14:2: moved to heap: p                  # newPoint returns &p
./main.go:25:36: func literal does not escape
./main.go:27:13: ... argument does not escape
./main.go:27:34: heap escapes to heap             # float64 boxed into ...any
./main.go:27:40: stack escapes to heap            # same for fmt.Println args
(arr in sumLocal is not listed: it stays on the stack)`
            }
          ],
          tips: [
            "Go has pointers but **no pointer arithmetic** (outside `unsafe`), and returning a pointer to a local variable is perfectly safe.",
            "Measure before optimising: `go test -bench . -benchmem` and `pprof` show where allocations really come from."
          ],
          qa: [
            ["What is escape analysis?", "A compile-time analysis that decides whether a variable can live on the **stack** or must be allocated on the **heap**. If the compiler can't prove the value is unused after the function returns (returned pointer, stored in an interface or global, captured by a long-lived closure), it escapes to the heap. Check with `-gcflags=-m`."],
            ["How does Go's garbage collector work?", "It is a **concurrent tri-colour mark-and-sweep** collector. Starting from roots (stacks, globals) it marks reachable objects grey then black while the program keeps running, using a **write barrier** to track pointer changes during marking. Unmarked (white) objects are swept and reused. It does not move objects. Pauses are typically well under a millisecond; Go 1.26's Green Tea GC improves marking of small objects."],
            ["What do GOGC and GOMEMLIMIT do?", "**GOGC** sets how much the heap may grow relative to the live heap before the next cycle (100 = double). Higher means fewer GCs and more memory. **GOMEMLIMIT** is a soft cap on total Go memory; as usage nears it the GC runs more often. In containers, set GOMEMLIMIT a bit below the limit to avoid OOM kills."],
            ["How would you reduce allocations in a hot path?", "Profile first. Then pre-size slices and maps, avoid converting to `any` or `interface` in tight loops, reuse buffers with `sync.Pool`, prefer `strings.Builder` and `strconv` over `fmt.Sprintf`, and return values instead of pointers for small structs so they stay on the stack."]
          ],
          hood: {
            impl: "Tri-colour marking runs concurrently with your code; the write barrier keeps it correct while pointers change.",
            diagram: `  roots (stacks, globals)
          │
          ▼
  ┌────────────┐  reached  ┌────────────┐  scanned  ┌────────────┐
  │   WHITE    │ ────────► │    GREY    │ ────────► │   BLACK    │
  │ not seen   │           │ seen, kids │           │ seen, kids │
  │ (garbage   │           │ not yet    │           │ done       │
  │  at end)   │           │ scanned    │           │            │
  └────────────┘           └────────────┘           └────────────┘
  Phases: STW setup → concurrent mark (+write barrier) → STW
          mark termination → concurrent sweep`,
            points: [
              "Goroutines that allocate fast are asked to do **mark assist** work, so allocation pace cannot outrun the collector.",
              "Because the GC is non-moving, Go uses size-class spans (like tcmalloc) to limit fragmentation instead of compaction."
            ]
          }
        },
        {
          id: "modules-testing", t: "Packages, modules, testing & benchmarks", level: "basic",
          tldr: "Code lives in packages inside a module defined by `go.mod`; tests are `_test.go` files run by `go test`.",
          points: [
            "A **package** is a directory of files with the same `package` name. Upper-case identifiers are **exported**. Import cycles are compile errors. `internal/` packages can only be imported by code under the parent of `internal`.",
            "A **module** is a tree of packages with a `go.mod` (module path, `go` version, `require`s) and `go.sum` (checksums). Dependencies use **Minimal Version Selection**: the minimum version satisfying all requirements.",
            "Key commands: `go mod init`, `go get pkg@v1.2.3`, `go mod tidy`, `go build`, `go vet`, `go test ./...`. Major versions v2+ change the import path (`/v2`).",
            "`init()` functions run once per package after variables are initialised, before `main`. Keep them minimal.",
            "Tests: `func TestXxx(t *testing.T)` in `_test.go` files. **Table-driven tests** with `t.Run` subtests are the idiom. `t.Parallel()` runs subtests concurrently.",
            "Benchmarks: `func BenchmarkXxx(b *testing.B)` with `for b.Loop()` (Go 1.24+). Fuzzing: `func FuzzXxx(f *testing.F)`. Examples: `func ExampleXxx()` with an `// Output:` comment are verified by `go test`."
          ],
          code: [
            {
              title: "Table-driven test, benchmark and fuzz test (reverse_test.go)",
              src: `package strutil

import "testing"

func TestReverse(t *testing.T) {
	tests := []struct {
		name, in, want string
	}{
		{"empty", "", ""},
		{"ascii", "abc", "cba"},
		{"unicode", "héllo", "olléh"},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel() // safe: tc is per-iteration since Go 1.22
			if got := Reverse(tc.in); got != tc.want {
				t.Errorf("Reverse(%q) = %q, want %q", tc.in, got, tc.want)
			}
		})
	}
}

func BenchmarkReverse(b *testing.B) {
	for b.Loop() { // Go 1.24+: setup above the loop is not timed
		Reverse("hello, world")
	}
}

func FuzzReverse(f *testing.F) {
	f.Add("hello")
	f.Fuzz(func(t *testing.T, s string) {
		if Reverse(Reverse(s)) != s {
			t.Errorf("double reverse changed %q", s)
		}
	})
}`
            },
            {
              title: "Everyday commands",
              lang: "bash",
              src: `go mod init github.com/acme/shop      # creates go.mod
go get github.com/google/uuid@v1.6.0  # add or upgrade a dependency
go mod tidy                           # add missing / drop unused requirements
go vet ./...                          # static checks (copylocks, printf, lostcancel)
go test ./... -race -cover            # all tests with race detector + coverage
go test -run TestReverse/unicode -v   # one subtest
go test -bench . -benchmem            # benchmarks with allocations
go test -fuzz FuzzReverse -fuzztime 30s`
            }
          ],
          tips: [
            "Use **interfaces at the consumer** to make code testable: depend on a small `Store` interface and pass a fake in tests.",
            "`net/http/httptest` gives an in-memory `ResponseRecorder` and a real test `Server` for handler tests."
          ],
          qa: [
            ["What is the difference between a package and a module?", "A **package** is one directory of Go files compiled together, the unit of import and visibility. A **module** is a versioned collection of packages defined by `go.mod`, the unit of dependency management and release."],
            ["What are table-driven tests?", "A test that defines a **slice of cases** (inputs and expected outputs) and loops over them, usually running each in `t.Run(name, ...)` as a subtest. Adding a case is one line, failures show which case broke, and you can run a single case with `-run`."],
            ["How does Go choose dependency versions?", "**Minimal Version Selection**: for each module, Go picks the **highest of the minimum versions** that any requirement asks for, not the newest available. Builds are reproducible without a lock file solver; `go.sum` records checksums to detect tampering."],
            ["How do you write and read a benchmark?", "Write `func BenchmarkX(b *testing.B)` with the work inside `for b.Loop()` and run `go test -bench . -benchmem`. The output shows **ns/op**, **B/op** and **allocs/op**. Compare runs with `benchstat` rather than single numbers."]
          ]
        },
        {
          id: "http-server", t: "net/http servers & Go 1.22 routing", level: "mid",
          tldr: "The standard library ships a production-grade HTTP server; since Go 1.22 `ServeMux` matches methods and path wildcards.",
          points: [
            "A handler is anything with `ServeHTTP(http.ResponseWriter, *http.Request)`; `http.HandlerFunc` adapts a plain function. **Each request runs in its own goroutine**, so shared state needs locking.",
            "**Go 1.22 patterns**: `\"GET /users/{id}\"` (method + wildcard), `r.PathValue(\"id\")`, `{path...}` for the rest of the path, and `{$}` to match only the exact path.",
            "**Most specific pattern wins**, independent of registration order. Two overlapping patterns where neither is more specific cause a **panic** at registration. A wrong method gets **405** with an `Allow` header.",
            "`GET` patterns also match `HEAD`. A pattern ending in `/` (like `/static/`) still matches everything below it.",
            "**Middleware** is a function `func(http.Handler) http.Handler` that wraps a handler for logging, auth, recovery or timeouts.",
            "Production setup: set `ReadHeaderTimeout`/`ReadTimeout`/`WriteTimeout`/`IdleTimeout` on `http.Server` (the defaults have none) and use `srv.Shutdown(ctx)` for graceful shutdown. `r.Context()` is cancelled when the client goes away."
          ],
          code: [
            {
              title: "Go 1.22 routing (tested with httptest)",
              src: `package main

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
)

func main() {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /users/{id}", func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprintf(w, "user %s", r.PathValue("id"))
	})
	mux.HandleFunc("GET /users/me", func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprint(w, "current user") // more specific than /users/{id}
	})
	mux.HandleFunc("POST /users", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusCreated)
		fmt.Fprint(w, "created")
	})
	mux.HandleFunc("GET /files/{path...}", func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprint(w, "file ", r.PathValue("path"))
	})
	mux.HandleFunc("GET /{$}", func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprint(w, "home")
	})

	reqs := [][2]string{
		{"GET", "/users/42"}, {"GET", "/users/me"}, {"POST", "/users"},
		{"DELETE", "/users/42"}, {"GET", "/files/a/b.txt"}, {"GET", "/"}, {"GET", "/nope"},
	}
	for _, rq := range reqs {
		rec := httptest.NewRecorder()
		mux.ServeHTTP(rec, httptest.NewRequest(rq[0], rq[1], nil))
		fmt.Printf("%-6s %-14s %d %s\\n", rq[0], rq[1], rec.Code, strings.TrimSpace(rec.Body.String()))
	}
}`,
              out: `GET    /users/42      200 user 42
GET    /users/me      200 current user
POST   /users         201 created
DELETE /users/42      405 Method Not Allowed
GET    /files/a/b.txt 200 file a/b.txt
GET    /              200 home
GET    /nope          404 404 page not found`
            },
            {
              title: "Middleware, timeouts and graceful shutdown",
              src: `package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"
)

func logging(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		next.ServeHTTP(w, r)
		log.Printf("%s %s %v", r.Method, r.URL.Path, time.Since(start))
	})
}

func main() {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		w.Write([]byte("ok"))
	})

	srv := &http.Server{
		Addr:              ":8080",
		Handler:           logging(mux),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      10 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	go func() {
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatal(err)
		}
	}()

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	<-ctx.Done() // wait for Ctrl+C / SIGTERM

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil { // stop accepting, drain in-flight requests
		log.Printf("forced shutdown: %v", err)
	}
}`
            }
          ],
          tips: [
            "`http.ListenAndServe(addr, nil)` uses `DefaultServeMux` and **no timeouts**, which lets slow clients hold connections open. Build your own `http.Server` in production.",
            "Always close `resp.Body` on the client side and reuse one `http.Client` (it pools connections); its default has **no timeout** either.",
            "Calling `w.WriteHeader` after writing the body has no effect: the first `Write` already sent a 200."
          ],
          qa: [
            ["What changed in `net/http` routing in Go 1.22?", "`ServeMux` patterns can include an **HTTP method** and **wildcards**: `GET /posts/{id}`, read via `r.PathValue(\"id\")`, plus `{name...}` for the remaining path and `{$}` for an exact match. Precedence is **most specific wins**, and a method mismatch returns 405 automatically. Many services no longer need a third-party router."],
            ["How does the Go HTTP server handle concurrency?", "The server accepts connections in a loop and serves **each connection in its own goroutine**, so handlers run concurrently. Any shared state (maps, counters, caches) must be protected, and long work should respect `r.Context()` so it stops when the client disconnects."],
            ["How do you gracefully shut down an HTTP server?", "Run `ListenAndServe` in a goroutine, wait for SIGINT/SIGTERM (`signal.NotifyContext`), then call **`srv.Shutdown(ctx)`** with a timeout. It stops accepting new connections, closes idle ones and waits for in-flight requests to finish. `ListenAndServe` then returns `http.ErrServerClosed`, which is not a real error."],
            ["How do you write middleware in Go?", "A function that takes an `http.Handler` and returns a new one wrapping it: `func(next http.Handler) http.Handler`. Inside, do work before and/or after `next.ServeHTTP(w, r)`. Chain them by nesting: `logging(auth(mux))`. Use `r.WithContext` to pass values downstream."]
          ]
        }
      ]
    }
  ]
});
