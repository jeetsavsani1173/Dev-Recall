/* Dev Recall — Python for Data (NumPy, Pandas) interview cheat sheet.
   Sources consulted: numpy.org docs (ndarray, broadcasting, indexing, copies and views, random Generator),
   pandas.pydata.org docs (user guide, "What's new in 3.0.0", Copy-on-Write migration guide),
   docs.pola.rs (Polars user guide), and common question lists (GeeksforGeeks, InterviewBit,
   roadmap.sh, StrataScratch-style pandas tasks). Written in our own words. NumPy and pandas
   snippets are illustrative (shown without `out`); every snippet with `out` is pure standard-library
   Python and is executed by tools/check.mjs. */
DR.register({
  id: "python-data",
  module: "ai",
  title: "Python for Data (NumPy, Pandas)",
  sub: "ndarrays, broadcasting, vectorisation, DataFrames, groupby, joins and cleaning",
  lang: "py",
  intro: "Data, ML and analytics interviews use NumPy and pandas as the shared language. Interviewers check that you **think in whole arrays, not loops**: shapes, axes and broadcasting in NumPy, then indexing, missing data, `groupby`, joins and reshaping in pandas. Senior rounds add memory, copy semantics (pandas 3.0 Copy-on-Write) and when to reach for Polars. Library snippets are illustrative; the standard-library snippets show the same ideas from scratch and are executed. Read the 15-minute list, then quiz yourself.",
  quick: [
    "NumPy is fast because an `ndarray` is **one contiguous typed buffer** and loops run in compiled C (**vectorisation**). A Python list is an array of pointers to boxed objects.",
    "An array is a buffer plus metadata: `dtype`, `shape`, `strides` (bytes to step per axis) and `ndim`. `reshape`, `.T` and basic slices only change metadata, so they are **views**.",
    "**Basic slicing** (`a[1:5]`, `a[:, 0]`) returns a view. **Fancy** (`a[[0, 2]]`) and **boolean** (`a[a > 0]`) indexing always return a **copy**. Check with `np.shares_memory`.",
    "`ravel()` returns a view when it can; `flatten()` always copies. `reshape(-1, 3)` lets NumPy infer one dimension.",
    "**Broadcasting**: align shapes from the right; two dims are compatible if equal or one of them is 1. `(3, 1) + (4,)` gives `(3, 4)`.",
    "`axis=0` collapses rows (one result per column); `axis=1` collapses columns (one result per row). Use `keepdims=True` to keep the result broadcastable.",
    "Use `rng = np.random.default_rng(seed)` (the `Generator` API), not the legacy global `np.random.seed`.",
    "`*` is element-wise; `@` / `np.matmul` is matrix product. `np.dot` equals `@` for 2-D but differs for N-D and allows scalars.",
    "A **Series** is a 1-D labelled array; a **DataFrame** is a dict of Series sharing one **index**. Arithmetic **aligns on labels**, not position.",
    "`loc` is label-based and its slices **include the end**; `iloc` is position-based and excludes the end. Combine filters with `&`, `|`, `~` and parentheses.",
    "`isna` / `fillna` / `dropna` / `ffill`. `NaN != NaN`. An int column with a missing value becomes `float64` unless you use nullable `Int64`.",
    "Prefer **vectorised** ops > `Series.map` (lookups) > `apply` (row-wise Python loop, slow). `np.where` / `np.select` replace most row-wise `if` logic.",
    "`groupby` is **split-apply-combine**: `agg` reduces each group to one row, `transform` returns a same-length result, `filter` drops whole groups.",
    "`merge` joins on columns (`how` = inner, left, right, outer, cross); `join` joins on the index; `concat` stacks. Use `validate=` and `indicator=True` to catch bad keys.",
    "pandas 3.0 (January 2026): **Copy-on-Write** is always on, `SettingWithCopyWarning` is gone, chained assignment never works, and strings default to the new `str` dtype.",
    "Memory: load only needed `usecols`, set `dtype`s, use `category` for low-cardinality text, read big CSVs with `chunksize`, store as **Parquet** (columnar, typed, compressed)."
  ],
  groups: [
    {
      g: "NumPy foundations",
      items: [
        {
          id: "why-numpy", t: "Why NumPy: contiguous memory & vectorisation", level: "basic",
          tldr: "A typed, contiguous buffer plus loops in C makes NumPy 10–100× faster than Python loops for numeric work.",
          points: [
            "A Python `list` stores **pointers** to separate heap objects. Each `int` is a full object (about 28 bytes) with a type pointer and refcount.",
            "An `ndarray` stores raw values of **one dtype** side by side in one block. `int64` uses exactly 8 bytes per value, and CPU caches and SIMD work well on it.",
            "**Vectorisation** means expressing work as whole-array operations (`a * 2 + b`). The loop still exists, but it runs in compiled C, with no per-element type checks or interpreter overhead.",
            "Each operation creates a temporary array, so long expressions use extra memory. Use in-place ops (`a *= 2`) or `out=` when memory matters.",
            "NumPy is the base layer for pandas, scikit-learn, SciPy and most ML libraries. They all speak the **array protocol** and share buffers without copying."
          ],
          table: {
            title: "Python list vs NumPy ndarray",
            head: ["", "list", "ndarray"],
            rows: [
              ["Element types", "Any mix of objects", "One fixed `dtype`"],
              ["Memory layout", "Array of pointers to boxed objects", "One contiguous typed buffer"],
              ["`x * 2`", "Repeats the list", "Multiplies every element"],
              ["Size", "Grows with `append` (amortised)", "Fixed; `np.append` copies everything"],
              ["Speed for maths", "Interpreter loop per element", "Compiled loop, often SIMD"]
            ]
          },
          code: [
            {
              title: "Contiguous typed memory with the stdlib array module",
              src: `import array, sys

nums = [1, 2, 3, 4]
packed = array.array('q', nums)          # one contiguous block of int64
print(packed.itemsize, len(packed) * packed.itemsize)
print(sys.getsizeof(1), "bytes for one boxed Python int")
mv = memoryview(packed)
print(mv.format, mv.shape, mv.strides, mv.contiguous)`,
              out: `8 32
28 bytes for one boxed Python int
q (4,) (8,) True`
            },
            {
              title: "Loop vs vectorised (NumPy, illustrative)",
              src: `import numpy as np

xs = list(range(1_000_000))
slow = [x * 2 + 1 for x in xs]      # interpreter loop, boxed ints

a = np.arange(1_000_000)
fast = a * 2 + 1                    # one C loop per operator

a *= 2                              # in place: no new array
np.multiply(a, 3, out=a)            # ufunc writing into an existing buffer`
            }
          ],
          tips: [
            "`np.append`, `np.insert` and `np.concatenate` inside a loop are O(n²). Collect items in a Python list and convert once at the end.",
            "Vectorised code is not free: `(a > 0) & (a < 10)` builds two temporary boolean arrays. That is fine for millions of rows but matters for billions."
          ],
          qa: [
            ["Why is NumPy faster than a Python list?", "Three reasons. **Contiguous memory**: values of one dtype sit side by side, which is cache-friendly and allows SIMD. **No boxing**: an int64 is 8 raw bytes, not a 28-byte object. **Compiled loops**: `a + b` runs one C loop with no per-element type dispatch.\nThe interpreter cost is paid once per operation instead of once per element."],
            ["What does “vectorisation” mean in NumPy?", "Writing operations on **whole arrays** instead of explicit Python loops, for example `prices * qty` instead of a `for` loop. The loop still happens, but inside optimised C code (ufuncs).\nIt is different from CPU SIMD vectorisation, though NumPy often uses SIMD internally too."],
            ["When would a Python list still be the better choice?", "When the data is **heterogeneous**, small, or grows one item at a time. Appending to a list is amortised O(1); growing an ndarray copies it every time.\nA common pattern is to build a list, then call `np.array(list)` once."]
          ],
          hood: {
            impl: "A list holds pointers to boxed objects scattered on the heap; an ndarray holds raw values in one buffer described by a small header.",
            diagram: `Python list [1, 2, 3]
┌──────┬──────┬──────┐
│ ptr  │ ptr  │ ptr  │     each → PyLong object (refcnt, type, value)
└──┬───┴──┬───┴──┬───┘     scattered on the heap, ~28 bytes each
   ▼      ▼      ▼
 [obj]  [obj]  [obj]

ndarray int64 [1, 2, 3]
header: dtype=int64 shape=(3,) strides=(8,) data=──┐
                                                   ▼
                         ┌────────┬────────┬────────┐
                         │   1    │   2    │   3    │ 24 bytes
                         └────────┴────────┴────────┘`,
            points: [
              "A ufunc like `np.add` looks at the dtypes once, picks a typed C inner loop, and runs it over the buffers.",
              "Because the header and buffer are separate, many arrays (views) can share one buffer with different shapes and strides."
            ]
          }
        },
        {
          id: "ndarray", t: "ndarray anatomy & creation functions", level: "basic",
          tldr: "An ndarray is a data buffer plus `dtype`, `shape`, `strides` and `ndim`. Creation functions build arrays without Python loops.",
          points: [
            "`shape` is a tuple of sizes per axis; `ndim` is `len(shape)`; `size` is the element count; `nbytes = size * itemsize`.",
            "`strides` is the number of **bytes** to move to reach the next element along each axis. A C-ordered `(3, 4)` int64 array has strides `(32, 8)`.",
            "`dtype` is fixed for the whole array. Mixing types upcasts: `np.array([1, 2.5])` is `float64`; adding a string gives a Unicode dtype.",
            "Default memory order is **C (row-major)**: the last axis changes fastest. Fortran order (`order='F'`) makes the first axis fastest.",
            "`np.empty` does not initialise memory, so it contains garbage. Use it only when you will overwrite every value."
          ],
          table: {
            title: "Creation functions",
            head: ["Function", "Example", "Result"],
            rows: [
              ["`np.array`", "`np.array([[1, 2], [3, 4]])`", "From nested lists; dtype inferred"],
              ["`np.zeros / ones / full`", "`np.full((2, 2), 7)`", "Filled with a constant"],
              ["`np.arange`", "`np.arange(0, 10, 2)`", "`[0 2 4 6 8]`, end excluded"],
              ["`np.linspace`", "`np.linspace(0, 1, 5)`", "5 evenly spaced points, end included"],
              ["`np.eye / identity`", "`np.eye(3)`", "Identity matrix"],
              ["`*_like`", "`np.zeros_like(a)`", "Same shape and dtype as `a`"]
            ]
          },
          code: [
            {
              title: "Attributes (NumPy, illustrative)",
              src: `import numpy as np

a = np.arange(12, dtype=np.int64).reshape(3, 4)
print(a.shape, a.ndim, a.size)     # (3, 4) 2 12
print(a.dtype, a.itemsize)         # int64 8
print(a.strides, a.nbytes)         # (32, 8) 96
print(a.T.strides)                 # (8, 32): transpose swaps strides, no copy

np.linspace(0, 1, 5)               # [0.   0.25 0.5  0.75 1.  ]
np.arange(0, 1, 0.25)              # [0.   0.25 0.5  0.75]
np.array([1, 2.5]).dtype           # float64 (upcast)
a.astype(np.float32)               # astype always returns a new array`
            },
            {
              title: "How strides turn an index into a byte offset (stdlib)",
              src: `def c_strides(shape, itemsize):
    strides, step = [], itemsize
    for dim in reversed(shape):
        strides.append(step)
        step *= dim
    return tuple(reversed(strides))

def offset(index, strides):
    return sum(i * s for i, s in zip(index, strides))

st = c_strides((3, 4), 8)            # like np.arange(12).reshape(3, 4)
print("strides:", st)
print("byte offset of [2, 1]:", offset((2, 1), st))
print("transpose strides:", st[::-1])  # .T just swaps strides, no copy`,
              out: `strides: (32, 8)
byte offset of [2, 1]: 72
transpose strides: (8, 32)`
            }
          ],
          tips: [
            "`np.arange` with float steps can give an unexpected count because of rounding. Use `np.linspace` when you need an exact number of points.",
            "Integer dtypes overflow silently in array maths (`np.int8(127) + np.int8(1)` wraps). Choose a wide enough dtype."
          ],
          qa: [
            ["What are `shape`, `ndim`, `dtype` and `strides`?", "`shape` gives the size of each axis, `ndim` the number of axes, `dtype` the type of every element, and **`strides`** the bytes to jump to move one step along each axis.\nTogether they tell NumPy how to read a flat buffer as an N-dimensional array."],
            ["Why do strides matter?", "They make **views cheap**. Transpose, slicing with steps and `reshape` usually only change shape and strides, never data.\nThey also explain performance: iterating along the axis with the smallest stride is cache-friendly, so summing along the last axis of a C-ordered array is fastest."],
            ["Difference between `np.arange` and `np.linspace`?", "`arange(start, stop, step)` uses a **step** and excludes `stop`. `linspace(start, stop, num)` uses a **count** and includes `stop` by default.\nFor floats prefer `linspace`, because floating-point steps can produce one extra or missing element."]
          ],
          hood: {
            impl: "Element `[i, j]` lives at byte `data + i*strides[0] + j*strides[1]`; views reuse `data` with new shape and strides.",
            diagram: `a = np.arange(12).reshape(3, 4)   int64, strides (32, 8)

buffer: │ 0│ 1│ 2│ 3│ 4│ 5│ 6│ 7│ 8│ 9│10│11│
          └─── row 0 ──┘└─── row 1 ──┘└─── row 2 ──┘
a[2, 1] → 2*32 + 1*8 = byte 72 → value 9

a.T     → same buffer, shape (4, 3), strides (8, 32)
a[:, ::2] → same buffer, shape (3, 2), strides (32, 16)`,
            points: [
              "An array whose strides match the C layout is **C-contiguous**; `a.flags` shows this.",
              "Operations that need contiguous data (like `ravel` on a transposed array) must copy."
            ]
          }
        },
        {
          id: "indexing", t: "Indexing & slicing: views vs copies, boolean & fancy", level: "basic",
          tldr: "Basic slices are views that share memory. Boolean masks and integer-array (fancy) indexing always make copies.",
          points: [
            "**Basic indexing** uses integers, slices, `...` and `np.newaxis`. The result is a **view**, so writing to it changes the original.",
            "**Boolean indexing** (`a[a > 5]`) picks elements where the mask is `True` and returns a flattened **copy**.",
            "**Fancy indexing** (`a[[0, 2, 2]]`) picks by integer arrays, allows repeats and reorders, and returns a **copy**.",
            "Assignment through any index **writes into the original**: `a[a < 0] = 0` modifies `a` in place, even though reading `a[a < 0]` gives a copy.",
            "Multi-dimensional: `m[1]` is a row, `m[:, 1]` is a column, and `m[[0, 2], [1, 3]]` picks the **pairs** `(0, 1)` and `(2, 3)`, not a sub-grid. Use `np.ix_` for a grid.",
            "Use `np.shares_memory(a, b)` or check `b.base is a` to confirm whether something is a view."
          ],
          table: {
            title: "View or copy?",
            head: ["Operation", "Returns", "Note"],
            rows: [
              ["`a[2:5]`, `a[::2]`, `a[:, 0]`", "View", "Basic slicing"],
              ["`a.reshape(...)`, `a.T`", "View (usually)", "Copy only if layout forces it"],
              ["`a[[1, 3]]`", "Copy", "Fancy indexing"],
              ["`a[a > 0]`", "Copy", "Boolean mask"],
              ["`a.copy()`, `a.flatten()`", "Copy", "Always"]
            ]
          },
          code: {
            src: `import numpy as np

a = np.arange(10)
s = a[2:5]                 # view
s[0] = 99
print(a[2])                # 99: the original changed
print(np.shares_memory(a, s))       # True

f = a[[1, 3]]              # fancy: copy
f[0] = -1                  # a is unchanged
evens = a[a % 2 == 0]      # boolean: copy
a[a > 5] = 0               # masked assignment writes into a

m = np.arange(12).reshape(3, 4)
m[:, 1]                    # column: [1 5 9]
m[[0, 2], [1, 3]]          # pairs (0,1) and (2,3): [ 1 11]
m[np.ix_([0, 2], [1, 3])]  # 2x2 grid: [[ 1  3] [ 9 11]]
m[(m > 2) & (m < 6)]       # [3 4 5]; use & | ~ with parentheses`
          },
          tips: [
            "Use `&`, `|`, `~` with parentheses for masks. `and` / `or` raise “The truth value of an array is ambiguous”.",
            "A small view can keep a huge buffer alive. If you keep `big[:10]` for a long time, call `.copy()` so the big array can be freed."
          ],
          qa: [
            ["Difference between a view and a copy in NumPy?", "A **view** is a new array object that shares the same data buffer, with its own shape and strides. Changing it changes the original. A **copy** owns new memory.\nBasic slices, `reshape` and `.T` give views; fancy indexing, boolean masks, `flatten` and `.copy()` give copies."],
            ["Why does `a[a > 0] = 0` change `a` when `a[a > 0]` returns a copy?", "Because indexing on the **left side of `=`** calls `__setitem__`, which writes straight into the original buffer. Only reading (`__getitem__`) with a mask builds a new array.\nThe trap is chaining: `a[a > 0][0] = 5` writes into a temporary copy and is lost."],
            ["What is fancy indexing?", "Indexing with **integer arrays or lists**, like `a[[4, 0, 4]]`. It can reorder and repeat elements and always returns a copy.\nWith several index arrays, they are broadcast together and matched element-wise, so `m[[0, 2], [1, 3]]` returns two elements, not a 2×2 block."]
          ]
        },
        {
          id: "reshape", t: "reshape, ravel, flatten & new axes", level: "mid",
          tldr: "Reshaping changes how a buffer is viewed. It is free when the memory layout allows it and copies otherwise.",
          points: [
            "`reshape(new_shape)` needs the same total size. Use `-1` for one dimension to let NumPy infer it: `a.reshape(-1, 3)`.",
            "`ravel()` returns a flat **view** when the array is contiguous, otherwise a copy. `flatten()` **always copies**.",
            "`a[:, np.newaxis]` (or `a[:, None]`) turns shape `(n,)` into `(n, 1)`. `np.expand_dims` and `squeeze` add and remove size-1 axes.",
            "`transpose` / `.T` reverses axes; `swapaxes` and `moveaxis` move specific axes. These are views.",
            "Stacking: `np.vstack`, `np.hstack`, `np.stack` (adds a new axis) and `np.concatenate(axis=...)` all copy into a new array."
          ],
          code: {
            src: `import numpy as np

a = np.arange(6)
r = a.reshape(2, -1)        # shape (2, 3), view of a
r.ravel()                   # view: [0 1 2 3 4 5]
r.flatten()                 # copy: [0 1 2 3 4 5]
r.T.ravel()                 # copy, because r.T is not C-contiguous: [0 3 1 4 2 5]

col = a[:, np.newaxis]      # shape (6, 1)
row = a[np.newaxis, :]      # shape (1, 6)
np.squeeze(col).shape       # (6,)

np.stack([a, a]).shape          # (2, 6): new axis
np.concatenate([a, a]).shape    # (12,): joins along an existing axis`
          },
          tips: [
            "A 1-D array of shape `(n,)` is neither a row nor a column. Many bugs come from mixing `(n,)` with `(n, 1)`; print `.shape` often.",
            "`a.resize(...)` changes `a` in place and can pad with zeros; `np.resize` repeats data. Neither is the same as `reshape`."
          ],
          qa: [
            ["Difference between `ravel()` and `flatten()`?", "Both return a 1-D array. **`ravel` returns a view** when it can (contiguous data), so it is cheaper but writes may affect the original. **`flatten` always returns a copy**.\nUse `flatten` when you need an independent array; use `ravel` for read-only work."],
            ["What does `-1` mean in `reshape`?", "It means “**infer this dimension**” from the total size and the other dimensions. `np.arange(12).reshape(3, -1)` becomes `(3, 4)`. Only one `-1` is allowed."],
            ["How do you turn a 1-D array into a column vector?", "Add an axis: `a[:, None]`, `a[:, np.newaxis]`, `a.reshape(-1, 1)` or `np.expand_dims(a, 1)`. All give shape `(n, 1)` as a **view**.\nYou need this to broadcast a per-row value against a 2-D array."]
          ]
        }
      ]
    },
    {
      g: "NumPy computation",
      items: [
        {
          id: "broadcasting", t: "Broadcasting rules", level: "mid",
          tldr: "Broadcasting lets arrays of different shapes combine by virtually stretching size-1 axes, without copying data.",
          points: [
            "**Rule 1**: line the shapes up from the **right**; pad the shorter shape with 1s on the left.",
            "**Rule 2**: two dimensions are compatible if they are **equal** or one of them is **1**. Otherwise NumPy raises `ValueError: operands could not be broadcast together`.",
            "**Rule 3**: the result size on each axis is the larger of the two. A size-1 axis is repeated using **stride 0**, so no memory is copied.",
            "Typical uses: subtract column means `X - X.mean(axis=0)`, scale rows with `X / X.sum(axis=1, keepdims=True)`, and build outer products and pairwise distances.",
            "Pairwise trick: `P[:, None, :] - P[None, :, :]` turns `(n, d)` into `(n, n, d)`. It is quick, but memory grows as n², so chunk it for large n."
          ],
          table: {
            title: "Shape examples",
            head: ["A", "B", "Result"],
            rows: [
              ["`(5, 3)`", "`(3,)`", "`(5, 3)`"],
              ["`(3, 1)`", "`(4,)`", "`(3, 4)`"],
              ["`(8, 1, 6, 1)`", "`(7, 1, 5)`", "`(8, 7, 6, 5)`"],
              ["`(5, 3)`", "`(5,)`", "Error: 3 vs 5"],
              ["`(5, 3)`", "`(5, 1)`", "`(5, 3)`"]
            ]
          },
          code: [
            {
              title: "The rules, implemented in pure Python",
              src: `def broadcast_shape(*shapes):
    ndim = max(len(s) for s in shapes)
    padded = [(1,) * (ndim - len(s)) + tuple(s) for s in shapes]
    out = []
    for dims in zip(*padded):
        sizes = {d for d in dims if d != 1}
        if len(sizes) > 1:
            raise ValueError(f"cannot broadcast {shapes}")
        out.append(sizes.pop() if sizes else 1)
    return tuple(out)

print(broadcast_shape((3, 1), (4,)))
print(broadcast_shape((8, 1, 6, 1), (7, 1, 5)))
print(broadcast_shape((5, 3), (3,)))
try:
    broadcast_shape((5, 3), (5,))
except ValueError as e:
    print(e)`,
              out: `(3, 4)
(8, 7, 6, 5)
(5, 3)
cannot broadcast ((5, 3), (5,))`
            },
            {
              title: "Everyday broadcasting (NumPy, illustrative)",
              src: `import numpy as np

X = np.random.default_rng(0).normal(size=(100, 3))
Z = (X - X.mean(axis=0)) / X.std(axis=0)        # standardise each column
P = X / X.sum(axis=1, keepdims=True)            # (100,3) / (100,1): per-row scale

x = np.array([[1], [2], [3]])                   # (3, 1)
y = np.array([10, 20, 30, 40])                  # (4,)
(x + y).shape                                   # (3, 4)

pts = X[:5]
d = np.sqrt(((pts[:, None, :] - pts[None, :, :]) ** 2).sum(axis=-1))  # (5, 5)`
            }
          ],
          tips: [
            "To subtract a per-row value from a `(n, m)` array, the vector must be `(n, 1)`, not `(n,)`. `(n,)` lines up with the **last** axis.",
            "`np.broadcast_to` returns a read-only view; call `.copy()` if you need to write to it."
          ],
          qa: [
            ["Explain NumPy broadcasting rules.", "Compare shapes **right to left**. Each pair of dimensions must be **equal or 1**; missing leading dimensions count as 1. The result takes the larger size on each axis.\nA size-1 axis is virtually repeated with stride 0, so nothing is copied. If any pair conflicts, NumPy raises a ValueError."],
            ["Why does `X - X.mean(axis=1)` fail for a `(100, 3)` array, and how do you fix it?", "The row means have shape `(100,)`, which aligns with the **last** axis (size 3), so 100 vs 3 fails. Use `X.mean(axis=1, keepdims=True)` to get `(100, 1)`, or `[:, None]`.\nColumn means (`axis=0`, shape `(3,)`) work without changes because they line up with the last axis."],
            ["What is the memory risk of broadcasting?", "Broadcasting the inputs is free, but the **result is fully materialised**. Pairwise distances on 100,000 points produce a 100,000 × 100,000 matrix (80 GB as float64).\nProcess in **chunks**, use `scipy.spatial` or a KD-tree, or use the identity ‖a−b‖² = ‖a‖² + ‖b‖² − 2a·b with a matrix product."]
          ],
          hood: {
            impl: "Broadcasting creates a view whose stretched axes have **stride 0**, so the same memory is read again for every index on that axis.",
            diagram: `x shape (3,1)      y shape (4,)  → (1,4)       result (3,4)
┌───┐              ┌────┬────┬────┬────┐
│ 1 │ ─ ─ ─ ─ ►    │ 10 │ 20 │ 30 │ 40 │       11 21 31 41
│ 2 │  stretched   └────┴────┴────┴────┘       12 22 32 42
│ 3 │  along axis 1      stretched along       13 23 33 43
└───┘  (stride 0)        axis 0 (stride 0)`,
            points: [
              "`np.broadcast_to(y, (3, 4)).strides` is `(0, 8)`: row steps cost zero bytes.",
              "The ufunc loop walks both inputs with these strides and writes into a newly allocated `(3, 4)` output."
            ]
          }
        },
        {
          id: "ufuncs-axis", t: "ufuncs, aggregations & axis", level: "basic",
          tldr: "Universal functions apply element-wise in C; reductions like `sum` and `mean` collapse the axis you name.",
          points: [
            "A **ufunc** (`np.add`, `np.exp`, `np.maximum`, comparison operators) works element-wise, broadcasts, and supports `out=`, `where=` and `dtype=`.",
            "Ufuncs have methods: `np.add.reduce` (sum), `np.add.accumulate` (cumsum), `np.multiply.outer`, and `np.add.at` for unbuffered repeated-index updates.",
            "**`axis=0`** reduces down the rows and gives one value per column. **`axis=1`** reduces across columns and gives one value per row. `axis=None` reduces everything.",
            "`keepdims=True` keeps the reduced axis as size 1, so the result broadcasts back against the input.",
            "NaN spreads through `sum` and `mean`. Use `np.nansum`, `np.nanmean` and friends, or mask first.",
            "`np.where(cond, a, b)` is a vectorised if/else; `np.argmax` / `np.argsort` return indices, not values."
          ],
          table: {
            title: "Which axis?",
            head: ["Call on shape (2, 3)", "Result shape", "Meaning"],
            rows: [
              ["`m.sum()`", "scalar", "Everything"],
              ["`m.sum(axis=0)`", "`(3,)`", "Per column"],
              ["`m.sum(axis=1)`", "`(2,)`", "Per row"],
              ["`m.sum(axis=1, keepdims=True)`", "`(2, 1)`", "Per row, still 2-D"]
            ]
          },
          code: {
            src: `import numpy as np

m = np.array([[1, 2, 3],
              [4, 5, 6]])
m.sum()                     # 21
m.sum(axis=0)               # [5 7 9]    per column
m.sum(axis=1)               # [ 6 15]    per row
m.max(axis=1, keepdims=True).shape      # (2, 1)
m.argmax()                  # 5 (index in the flattened array)
np.cumsum([1, 2, 3])        # [1 3 6]
np.where(m > 2, m, 0)       # [[0 0 3] [4 5 6]]
np.nansum([1, np.nan, 2])   # 3.0

counts = np.zeros(3, dtype=int)
np.add.at(counts, [0, 0, 2], 1)          # [2 0 1]; counts[[0,0,2]] += 1 gives [1 0 1]`
          },
          tips: [
            "`counts[idx] += 1` with repeated indices adds only once per unique index (buffered). Use `np.add.at` or `np.bincount`.",
            "Python's built-in `sum(arr)` and `max(arr)` loop in Python. Use `arr.sum()` / `np.max(arr)`."
          ],
          qa: [
            ["What is a ufunc?", "A **universal function** is a NumPy function that runs element-wise over arrays in compiled code, with broadcasting, type casting and options like `out=` and `where=`.\nExamples: `np.add`, `np.sqrt`, `np.maximum` and the comparison operators. You can write your own with `np.frompyfunc` or Numba, but those are slower or need extra tools."],
            ["What does `axis=0` mean for a 2-D array?", "It is the axis that **disappears**. `axis=0` runs down the rows, so you get one result per column. `axis=1` runs across columns, so you get one result per row.\nThe same idea applies to pandas: `df.mean()` (axis=0) gives one value per column."],
            ["Difference between `np.max` and `np.maximum`?", "`np.max(a)` is a **reduction** over one array that returns its largest value (optionally per axis). `np.maximum(a, b)` is an **element-wise ufunc** that compares two arrays and keeps the larger value at each position."]
          ]
        },
        {
          id: "random-linalg", t: "Random numbers, seeds & linear algebra", level: "mid",
          tldr: "Use a seeded `Generator` for reproducible randomness, and `@` for matrix products. `*` is element-wise.",
          points: [
            "Modern API: `rng = np.random.default_rng(42)`, then `rng.integers`, `rng.random`, `rng.normal`, `rng.choice`, `rng.permutation`, `rng.shuffle`. The default bit generator is **PCG64**.",
            "The legacy `np.random.seed` / `np.random.rand` use one **global** state. It is shared by every library and not thread-safe to reason about. Pass a `Generator` around instead.",
            "For parallel work, derive independent streams with `rng.spawn(n)` or `np.random.SeedSequence(seed).spawn(n)`, not seeds like `seed + i`.",
            "`A * B` is **element-wise**; `A @ B` (`np.matmul`) is the **matrix product**. For 2-D arrays `np.dot(A, B)` is the same as `A @ B`.",
            "`matmul` treats N-D inputs as **stacks of matrices** and does not accept scalars; `dot` does a sum-product over the last axis of `a` and the second-to-last of `b`, and accepts scalars.",
            "`np.linalg`: `inv`, `solve`, `det`, `eig`, `svd`, `norm`, `lstsq`. Prefer `solve(A, b)` to `inv(A) @ b`: it is faster and more numerically stable."
          ],
          table: {
            head: ["Operation", "Meaning", "2-D result for A=[[1,2],[3,4]], B=[[5,6],[7,8]]"],
            rows: [
              ["`A * B`", "Element-wise product", "`[[5, 12], [21, 32]]`"],
              ["`A @ B`", "Matrix product", "`[[19, 22], [43, 50]]`"],
              ["`np.dot(A, B)`", "Same as `@` for 2-D", "`[[19, 22], [43, 50]]`"],
              ["`A @ [1, 2]`", "Matrix-vector", "`[5, 11]`"]
            ]
          },
          code: {
            src: `import numpy as np

rng = np.random.default_rng(42)          # reproducible, independent stream
rng.integers(0, 10, size=3)              # ints in [0, 10)
rng.normal(loc=0, scale=1, size=(2, 2))
rng.choice(100, size=5, replace=False)   # sample without replacement
idx = rng.permutation(10)                # shuffled indices for a train/test split

A = np.array([[1, 2], [3, 4]])
B = np.array([[5, 6], [7, 8]])
A * B                    # [[ 5 12] [21 32]]
A @ B                    # [[19 22] [43 50]]
v = np.array([1, 2])
A @ v                    # [ 5 11]
v @ v                    # 5 (inner product)
x = np.linalg.solve(A, np.array([5, 11]))   # [1. 2.]`
          },
          tips: [
            "Setting a seed makes results reproducible only for the same NumPy version and the same order of calls.",
            "Floating-point linear algebra is approximate. `np.linalg.det(A)` here is about `-2.0`, not exactly `-2`. Compare with `np.allclose`."
          ],
          qa: [
            ["How do you make NumPy randomness reproducible?", "Create one **seeded Generator**, `rng = np.random.default_rng(seed)`, and pass it to every function that needs randomness. Avoid the global `np.random.seed`, because any library call can change the shared state.\nFor parallel workers, use `rng.spawn(n)` so streams are independent."],
            ["Difference between `np.dot`, `np.matmul` (`@`) and `*`?", "`*` is **element-wise**. `@`/`matmul` is the **matrix product** and treats higher-dimensional arrays as stacks of matrices; it rejects scalars. `dot` matches `@` for 1-D and 2-D but uses a different sum-product rule for N-D and allows scalars.\nUse `@` for readable linear algebra."],
            ["Why prefer `np.linalg.solve(A, b)` over `np.linalg.inv(A) @ b`?", "`solve` uses an LU factorisation directly, so it does **less work** and is **more numerically stable**. Computing the explicit inverse adds rounding error and cost.\nFor non-square or noisy systems use `np.linalg.lstsq`."]
          ]
        }
      ]
    },
    {
      g: "pandas core",
      items: [
        {
          id: "series-dataframe", t: "Series vs DataFrame & the index", level: "basic",
          tldr: "A Series is a labelled 1-D array; a DataFrame is a table of Series that share one index. Operations align on labels.",
          points: [
            "A **Series** = values (a NumPy or Arrow array) + an **index** + a `name`. A **DataFrame** = columns of possibly different dtypes + a row index + column labels.",
            "`df['col']` returns a Series; `df[['col']]` returns a one-column DataFrame.",
            "The **index** gives labels for fast lookup and **automatic alignment**: `s1 + s2` matches labels, and labels missing on either side give `NaN`.",
            "Index labels do not have to be unique, but duplicates make `loc` return several rows and can break `reindex` and joins.",
            "`set_index('id')` moves a column into the index; `reset_index()` moves it back. A **MultiIndex** gives hierarchical labels (often from `groupby` on several keys).",
            "Exploration: `head`, `info` (dtypes and non-null counts), `describe`, `shape`, `dtypes`, `value_counts`, `nunique`."
          ],
          table: {
            title: "Series vs DataFrame",
            head: ["", "Series", "DataFrame"],
            rows: [
              ["Dimensions", "1-D", "2-D"],
              ["dtype", "One", "One per column"],
              ["Labels", "Index", "Index + columns"],
              ["`len(x)`", "Number of elements", "Number of rows"],
              ["Typical source", "`df['col']`, `groupby(...).sum()`", "`read_csv`, `pd.DataFrame(dict)`"]
            ]
          },
          code: {
            src: `import pandas as pd

s = pd.Series([10, 20, 30], index=["a", "b", "c"], name="score")
s["b"]                  # 20
s.to_numpy()            # array([10, 20, 30])

df = pd.DataFrame({
    "name": ["Ann", "Bob", "Cid"],
    "age":  [28, 35, 42],
    "city": ["NY", "LA", "NY"],
})
df.shape                # (3, 3)
df["age"]               # Series
df[["age"]]             # DataFrame with one column
df["city"].value_counts()   # NY 2, LA 1

s1 = pd.Series([1, 2], index=["a", "b"])
s2 = pd.Series([10, 20], index=["b", "c"])
s1 + s2                 # a NaN, b 12.0, c NaN  (aligned on labels)
s1.add(s2, fill_value=0)    # a 1.0, b 12.0, c 20.0`
          },
          tips: [
            "Alignment surprises people when two Series have different indexes after filtering. Use `.to_numpy()` or `reset_index(drop=True)` only if you really want positional maths.",
            "`df.col` attribute access fails for names with spaces or that clash with methods (`df.count`). Prefer `df['col']`."
          ],
          qa: [
            ["Difference between a Series and a DataFrame?", "A **Series** is a one-dimensional labelled array with a single dtype. A **DataFrame** is a two-dimensional table: a collection of Series (columns) that share the same row index, and each column can have its own dtype.\nSelecting one column of a DataFrame gives a Series."],
            ["What is the index for, and what is index alignment?", "The **index** labels rows. It gives fast label lookup, and pandas uses it to **align** data: when you add two Series or assign a Series to a column, values are matched by label, not by position.\nLabels present on only one side become NaN, which is a common source of unexpected missing values."],
            ["What is a MultiIndex?", "A **hierarchical index** with several levels, for example (region, year). It comes from `groupby` on multiple keys or `set_index([...])`.\nSelect with tuples in `loc`, `xs`, or `pd.IndexSlice`; flatten it with `reset_index()` or move a level into columns with `unstack()`."]
          ]
        },
        {
          id: "loc-iloc", t: "loc vs iloc, selection & filtering", level: "basic",
          tldr: "`loc` selects by label and includes the slice end; `iloc` selects by integer position and excludes it.",
          points: [
            "`df.loc[rows, cols]` uses **labels** and boolean masks. Label slices are **inclusive**: `df.loc['a':'c']` includes `'c'`.",
            "`df.iloc[rows, cols]` uses **positions** like Python lists. `df.iloc[0:2]` returns rows 0 and 1.",
            "`df.at[label, col]` and `df.iat[i, j]` are fast scalar accessors.",
            "Filter with boolean masks: `df[(df.age > 30) & (df.city == 'NY')]`. Each condition needs **parentheses** and you must use `&`, `|`, `~`.",
            "Helpers: `isin`, `between` (inclusive on both ends by default), `str.contains`, `query('age > 30 and city == \"NY\"')`.",
            "To set values on filtered rows, do it in **one `loc` call**: `df.loc[df.age > 30, 'senior'] = True`."
          ],
          table: {
            head: ["", "loc", "iloc"],
            rows: [
              ["Selects by", "Index labels / boolean mask", "Integer positions"],
              ["Slice end", "Included", "Excluded"],
              ["`[-1]`", "Looks for the label -1", "Last row"],
              ["Boolean mask", "Series or array", "Array only (not a Series)"],
              ["Missing key", "`KeyError`", "`IndexError`"]
            ]
          },
          code: {
            src: `import pandas as pd

df = pd.DataFrame({"x": [5, 6, 7, 8]}, index=[10, 20, 30, 40])
df.loc[10:30]           # labels 10, 20, 30 -> 3 rows (end included)
df.iloc[0:2]            # positions 0, 1    -> 2 rows (end excluded)
df.loc[20, "x"]         # 6
df.iloc[-1, 0]          # 8

people = pd.DataFrame({"name": ["Ann", "Bob", "Cid"],
                       "age": [28, 35, 42], "city": ["NY", "LA", "NY"]})
people[(people.age > 30) & (people.city == "NY")]      # Cid
people.loc[people.age > 30, ["name", "city"]]           # Bob, Cid
people.query("age > 30 and city == 'NY'")
people[people.city.isin(["NY", "SF"])]
people[people.age.between(30, 40)]                      # Bob
people.loc[people.age > 30, "senior"] = True            # other rows get NaN`
          },
          tips: [
            "With an integer index, `s[0]` is ambiguous. Be explicit with `loc` or `iloc`.",
            "`df[0:2]` slices rows by position but `df['a']` selects a column. This dual meaning of `[]` is why `loc`/`iloc` are preferred in production code."
          ],
          qa: [
            ["Difference between `loc` and `iloc`?", "**`loc` is label-based**: it uses index labels and boolean masks, and slices include the end label. **`iloc` is position-based**: it uses integers like a Python list, and slices exclude the end.\nIf the index is 0..n-1 they look the same until you sort or filter, and then they differ."],
            ["Why do you need `&` and parentheses instead of `and` when filtering?", "`and` asks Python for a **single truth value** of a whole Series, which is ambiguous, so pandas raises an error. `&`, `|`, `~` are **element-wise** operators.\nThey bind more tightly than `>` and `==`, so each comparison must be wrapped in parentheses."],
            ["How do you update a column only for rows that match a condition?", "Use a **single `loc` with a mask and a column**: `df.loc[df.score < 0, 'score'] = 0`. Or build a new column with `np.where(cond, a, b)` or `Series.where/mask`.\nAvoid chaining like `df[df.score < 0]['score'] = 0`: it writes into a temporary object and has no effect."]
          ]
        },
        {
          id: "missing-data", t: "Missing data: isna, fillna, dropna", level: "basic",
          tldr: "Detect with `isna`, then either drop, fill or impute, and watch how missing values change dtypes.",
          points: [
            "pandas uses `NaN` for floats, `NaT` for datetimes, `None`/`NaN` for object and string columns, and `pd.NA` for nullable extension dtypes (`Int64`, `boolean`, `string`).",
            "`NaN != NaN`, so never test with `==`. Use `isna()` / `notna()`; `df.isna().sum()` counts missing values per column.",
            "`dropna()` drops rows with any missing value; use `subset=[...]`, `how='all'` or `thresh=n` to control it.",
            "`fillna(value)` accepts a scalar or a dict per column. `ffill()` / `bfill()` carry values forward or back; `interpolate()` fills numerically.",
            "An integer column with a missing value becomes **`float64`** by default. Use the nullable `Int64` dtype to keep integers.",
            "Aggregations **skip NaN** by default (`skipna=True`), so `mean` divides by the count of non-missing values."
          ],
          code: {
            src: `import pandas as pd

df = pd.DataFrame({"a": [1, None, 3], "b": [None, "x", "y"]})
df.isna().sum()                 # a 1, b 1
df.dropna()                     # only the row with index 2
df.dropna(subset=["a"])         # rows 0 and 2
df.fillna({"a": df["a"].mean(), "b": "unknown"})   # a: 1.0, 2.0, 3.0

pd.Series([1, None]).dtype                 # float64
pd.Series([1, None], dtype="Int64")        # 1, <NA>  (stays integer)

temps = pd.Series([21.0, None, None, 23.5])
temps.ffill()                   # 21.0 21.0 21.0 23.5
temps.interpolate()             # 21.0 21.83 22.67 23.5 (linear, rounded here)

# fill within each group, not across groups
# df["price"] = df.groupby("sku")["price"].ffill()`
          },
          tips: [
            "`fillna(method='ffill')` was deprecated in pandas 2.1 and removed in 3.0. Use `.ffill()` / `.bfill()`.",
            "Before filling, ask why data is missing. Filling with the mean can hide a broken pipeline and shrinks variance. Adding an `is_missing` flag column often helps models."
          ],
          qa: [
            ["How do you handle missing values in pandas?", "First **measure** them: `df.isna().sum()` and `df.isna().mean()`. Then decide per column: **drop** rows or columns (`dropna`) when missing data is rare or useless, **fill** with a constant, mean, median or mode (`fillna`), **carry** values in time series (`ffill`), or **interpolate**.\nFor ML, fit the imputer on training data only, and consider a missing-indicator column."],
            ["Difference between `NaN`, `None` and `pd.NA`?", "**`NaN`** is a float value from IEEE-754; it forces numeric columns to float. **`None`** is Python's null and appears in object columns. **`pd.NA`** is pandas' missing marker for nullable dtypes like `Int64`, `boolean` and `string`, and it uses three-valued logic.\n`isna()` detects all of them."],
            ["Why did my integer column turn into float?", "A missing value was introduced (from a CSV, a left join or a reindex). NumPy int arrays cannot hold NaN, so pandas **upcasts to float64**.\nFix it with the nullable dtype: `astype('Int64')`, or `dtype={'col': 'Int64'}` in `read_csv`."]
          ]
        },
        {
          id: "dtypes", t: "dtypes, categoricals & string ops", level: "mid",
          tldr: "The right dtype saves memory and prevents bugs. Use `category` for repeated labels and the `.str` accessor for vectorised text work.",
          points: [
            "Common dtypes: `int64`, `float64`, `bool`, `datetime64`, `timedelta64`, `category`, `object`, the nullable `Int64`/`boolean`, and Arrow-backed types.",
            "pandas 3.0 infers text columns as the new **`str` dtype** (Arrow-backed when `pyarrow` is installed, else NumPy object). Code that checks `dtype == object` needs updating.",
            "Convert with `astype`, `pd.to_numeric(errors='coerce')` (bad values become NaN), `pd.to_datetime` and `convert_dtypes()`.",
            "**`category`** stores each distinct value once plus small integer codes. It is great for low-cardinality text (country, status) and speeds up `groupby` and sorting.",
            "Ordered categoricals (`pd.CategoricalDtype([...], ordered=True)`) support comparisons and sort in business order, like low < mid < high.",
            "The **`.str` accessor** vectorises string methods: `lower`, `strip`, `contains`, `replace`, `split(expand=True)`, `extract` (regex groups), `len`, `startswith`."
          ],
          code: {
            src: `import pandas as pd

df = pd.DataFrame({"city": ["NY", "LA", "NY", "NY"], "amount": ["10", "x", "30", "5"]})
df["amount"] = pd.to_numeric(df["amount"], errors="coerce")   # "x" -> NaN
df["city"] = df["city"].astype("category")
df["city"].cat.categories        # Index(['LA', 'NY'], ...)
df["city"].cat.codes             # 1, 0, 1, 1

size = pd.CategoricalDtype(["low", "mid", "high"], ordered=True)
s = pd.Series(["mid", "low", "high"], dtype=size)
s.sort_values()                  # low, mid, high
s > "low"                        # True, False, True (order-aware)

emails = pd.Series(["  Ann@X.com", "bob@y.org ", None])
emails.str.strip().str.lower()               # ann@x.com, bob@y.org, NaN
emails.str.contains("@x", case=False, na=False)   # True, False, False
emails.str.strip().str.extract(r"@(\\w+)\\.")      # domain: X, y, NaN
pd.Series(["2026-01", "2025-12"]).str.split("-", expand=True)   # two columns`
          },
          tips: [
            "Converting a **high-cardinality** column (user ids) to `category` can use more memory, not less.",
            "`str.contains` treats the pattern as a **regex** by default. Pass `regex=False` for literal text like `'.'` or `'+'`."
          ],
          qa: [
            ["When would you use the `category` dtype?", "For columns with **few distinct values repeated many times**: country, status, product type. pandas stores the unique values once and an integer code per row, which can cut memory by 10× or more and speed up `groupby`, sorting and joins.\nUse ordered categoricals for business ordering. Avoid it for nearly unique columns."],
            ["What changed for strings in pandas 3.0?", "Text columns are now inferred as a dedicated **`str` dtype** instead of `object`. It only holds strings or missing values (NaN), and it uses PyArrow when installed, which is faster and smaller.\nCode that checks `dtype == object` or stores non-strings in a text column needs updating."],
            ["How do you clean a numeric column that contains junk text?", "Use **`pd.to_numeric(col, errors='coerce')`** so bad values become NaN, then inspect them (`df[col.isna() & raw.notna()]`) before filling or dropping.\nOften you strip symbols first: `col.str.replace(',', '', regex=False)`."]
          ]
        },
        {
          id: "apply-map", t: "Vectorised ops vs apply vs map", level: "mid",
          tldr: "Vectorised column maths is fastest; `map` is for lookups; `apply` is a Python loop and should be the last resort.",
          points: [
            "**Vectorised**: `df.price * df.qty`, `np.log(df.x)`, `.str` and `.dt` methods. They run in C over whole columns.",
            "**`Series.map`** maps each value through a dict, Series or function. It is ideal for recoding; unmapped keys become NaN.",
            "**`Series.apply(func)`** calls a Python function per element. **`DataFrame.apply(func, axis=1)`** calls it per row and builds a Series for each row, which is very slow.",
            "**`DataFrame.map(func)`** is element-wise over every cell. It replaced `applymap`, which pandas 3.0 removed.",
            "Replace row-wise `if/else` with `np.where`, `np.select`, `Series.where/mask`, `pd.cut` (bins) or `clip`.",
            "Rough speed order: vectorised ≫ `map` with dict > `apply` per element > `apply(axis=1)` > `iterrows`."
          ],
          table: {
            head: ["Tool", "Works on", "Use for"],
            rows: [
              ["Vectorised ops", "Whole columns", "Maths, comparisons, `.str`, `.dt`"],
              ["`Series.map`", "Each value of a Series", "Dict or Series lookups, simple functions"],
              ["`Series.apply`", "Each value", "Complex Python logic per value"],
              ["`DataFrame.apply`", "Each column (or row with `axis=1`)", "Column-wise reductions; row logic as last resort"],
              ["`DataFrame.map`", "Each cell", "Formatting every cell"]
            ]
          },
          code: {
            src: `import numpy as np
import pandas as pd

df = pd.DataFrame({"price": [10.0, 25.0, 40.0], "qty": [3, 1, 0],
                   "city": ["NY", "LA", "SF"]})

df["total"] = df["price"] * df["qty"]                      # vectorised
df["band"] = np.where(df["total"] >= 25, "big", "small")
df["tier"] = np.select([df.price < 20, df.price < 30], ["low", "mid"], default="high")
df["region"] = df["city"].map({"NY": "east", "LA": "west"})   # SF -> NaN
df["bucket"] = pd.cut(df["price"], bins=[0, 20, 30, 100], labels=["a", "b", "c"])

# slow: Python function called once per row
df["total_slow"] = df.apply(lambda r: r["price"] * r["qty"], axis=1)`
          },
          tips: [
            "`iterrows` returns each row as a Series (losing dtypes) and is the slowest option. `itertuples` is faster if you really must loop.",
            "If a loop is unavoidable, work on NumPy arrays (`df[col].to_numpy()`) or compile it with Numba."
          ],
          qa: [
            ["Difference between `map`, `apply` and `DataFrame.map` (formerly `applymap`)?", "**`Series.map`** transforms each value of a Series using a dict, Series or function, and is the right tool for lookups. **`apply`** calls a function on each Series value, or on each column or row of a DataFrame. **`DataFrame.map`** applies a function to every cell; `applymap` was its old name and was removed in pandas 3.0."],
            ["Why is `df.apply(f, axis=1)` slow and what do you use instead?", "It runs a **Python function per row** and builds a Series object for each row, so you pay interpreter overhead millions of times.\nRewrite it with **column operations**: arithmetic, `np.where`/`np.select`, `.str`/`.dt` accessors, `map` with a dict, or a merge with a lookup table. This is usually 10–100× faster."],
            ["You need tiered discounts based on amount. How do you do it without a loop?", "Use **`np.select`** with a list of conditions and choices plus a default, or **`pd.cut`** with bin edges and labels. Both evaluate whole columns at once.\nFor a lookup from a table, `merge` or `merge_asof` on the threshold column also works."]
          ]
        }
      ]
    },
    {
      g: "Grouping, joining & reshaping",
      items: [
        {
          id: "groupby", t: "groupby: split-apply-combine, agg & transform", level: "mid",
          tldr: "Split rows by keys, apply a function to each group, and combine the results. Choose `agg`, `transform` or `filter` by the output shape you need.",
          points: [
            "**Split** rows into groups by one or more keys, **apply** a function to each group, **combine** the results into a new object.",
            "**`agg`** reduces each group to one row. Use **named aggregation**: `agg(total=('pts', 'sum'), n=('pts', 'size'))`.",
            "**`transform`** returns a result **the same length as the input**, aligned to the original rows. Use it for share-of-group, group-mean imputation and z-scores within a group.",
            "**`filter`** keeps or drops whole groups (`lambda g: len(g) > 2`). **`apply`** is the flexible, slow fallback.",
            "Group keys become the index; pass `as_index=False` or call `reset_index()` to keep them as columns. `size()` counts rows including NaN; `count()` counts non-null values.",
            "Built-in names (`'sum'`, `'mean'`, `'max'`) use fast Cython paths. Python lambdas are much slower. NaN keys are dropped unless `dropna=False`."
          ],
          table: {
            head: ["Method", "Output length", "Example use"],
            rows: [
              ["`agg` / `sum()`", "One row per group", "Revenue per region"],
              ["`transform`", "Same as input", "Each sale as a % of its region"],
              ["`filter`", "Subset of input rows", "Keep customers with 3+ orders"],
              ["`cumsum` / `rank` / `shift`", "Same as input", "Running totals, rank within group, previous value"],
              ["`apply`", "Anything", "Complex logic (slow)"]
            ]
          },
          code: [
            {
              title: "pandas groupby (illustrative)",
              src: `import pandas as pd

df = pd.DataFrame({"team": ["a", "a", "b", "b", "b"],
                   "pts":  [10, 30, 5, 15, 10]})

df.groupby("team")["pts"].sum()          # a 40, b 30
df.groupby("team", as_index=False).agg(
    total=("pts", "sum"), avg=("pts", "mean"), n=("pts", "size"))
#   team  total   avg  n
#      a     40  20.0  2
#      b     30  10.0  3

df["share"] = df["pts"] / df.groupby("team")["pts"].transform("sum")
df["rank_in_team"] = df.groupby("team")["pts"].rank(ascending=False, method="dense")
df["running"] = df.groupby("team")["pts"].cumsum()
df.groupby("team").filter(lambda g: g["pts"].sum() > 35)   # only team a rows`
            },
            {
              title: "Split-apply-combine by hand (stdlib)",
              src: `from collections import defaultdict

rows = [("north", 10), ("south", 5), ("north", 30), ("south", 15), ("east", 7)]

groups = defaultdict(list)                       # split
for key, val in rows:
    groups[key].append(val)

agg = {k: sum(v) / len(v) for k, v in groups.items()}   # apply + combine
print("agg:", dict(sorted(agg.items())))

transform = [round(val / sum(groups[key]), 2) for key, val in rows]
print("transform:", transform)                  # same length as input`,
              out: `agg: {'east': 7.0, 'north': 20.0, 'south': 10.0}
transform: [0.25, 0.25, 0.75, 0.75, 1.0]`
            }
          ],
          tips: [
            "When grouping by a categorical column, pass `observed=True` explicitly so unused categories do not create empty groups.",
            "`groupby(...).apply` that returns a DataFrame per group can be 100× slower than an equivalent `transform` or `agg` with built-in names."
          ],
          qa: [
            ["Explain split-apply-combine.", "It is the model behind `groupby`. **Split** the data into groups by key, **apply** a function to each group independently (aggregate, transform or filter), then **combine** the pieces into one result.\nSQL's `GROUP BY` covers only the aggregate case; pandas adds same-shape transforms and group filters."],
            ["Difference between `agg` and `transform`?", "**`agg` reduces** each group to one value per column, so the result has one row per group and the keys as index. **`transform` broadcasts** the group result back to every original row, keeping the input's length and index.\nUse transform to add a group statistic as a new column without a merge."],
            ["Difference between `size()` and `count()` in groupby?", "**`size()`** counts all rows in each group, including NaN, and returns a Series. **`count()`** counts **non-null** values per column, so it can differ per column."],
            ["How do you fill missing values with the group mean?", "`df['x'] = df['x'].fillna(df.groupby('g')['x'].transform('mean'))`. **`transform`** gives a same-length Series of group means aligned to each row, which `fillna` then uses."]
          ],
          hood: {
            impl: "pandas factorises the keys into integer group codes once, then runs a Cython loop that updates one accumulator per code.",
            diagram: `rows         codes            per-group accumulators       result
team pts     (factorize)      ┌───────────────────┐
 a   10  ──►   0  ───────────►│ g0: sum=40, n=2   │──►  a  40
 a   30  ──►   0  ───────────►│                   │
 b    5  ──►   1  ───────────►│ g1: sum=30, n=3   │──►  b  30
 b   15  ──►   1  ───────────►│                   │
 b   10  ──►   1  ───────────►└───────────────────┘
   SPLIT              APPLY (one pass, C speed)         COMBINE`,
            points: [
              "Built-in aggregations never build per-group DataFrames; that is why `'sum'` is much faster than `lambda g: g.sum()`.",
              "`transform('sum')` reuses the same codes to scatter each group's result back to its rows: `result[codes]`."
            ]
          }
        },
        {
          id: "merge-concat", t: "merge, join & concat", level: "mid",
          tldr: "`merge` is a SQL-style join on columns, `join` is a merge on the index, and `concat` stacks objects along an axis.",
          points: [
            "`pd.merge(left, right, on='key', how=...)`: `inner` (matches only, the default), `left`, `right`, `outer` (all keys) and `cross` (Cartesian product).",
            "Use `left_on` / `right_on` for different column names and `suffixes=('_l', '_r')` for clashing columns.",
            "**Duplicate keys multiply rows**: a key appearing 2 times on the left and 3 on the right gives 6 rows. Guard with `validate='one_to_one'` or `'many_to_one'`.",
            "`indicator=True` adds a `_merge` column (`left_only`, `right_only`, `both`). That is the standard way to write an **anti-join**.",
            "`df.join(other)` joins on the **index** (left join by default). `pd.concat([a, b])` stacks rows; `axis=1` aligns side by side on the index; `ignore_index=True` renumbers rows.",
            "`pd.merge_asof` joins on the **nearest** key (for example, the latest price at or before each trade time); both sides must be sorted on that key."
          ],
          table: {
            title: "Join types",
            head: ["how", "Keeps", "Unmatched side"],
            rows: [
              ["`inner`", "Keys in both", "Dropped"],
              ["`left`", "All left keys", "Right columns become NaN"],
              ["`right`", "All right keys", "Left columns become NaN"],
              ["`outer`", "Union of keys", "NaN on the missing side"],
              ["`cross`", "Every pair of rows", "Not applicable (no key)"]
            ]
          },
          code: [
            {
              title: "pandas joins (illustrative)",
              src: `import pandas as pd

customers = pd.DataFrame({"cust_id": [1, 2, 3], "name": ["Ann", "Bob", "Cid"]})
orders = pd.DataFrame({"order_id": [10, 11, 12], "cust_id": [1, 1, 4],
                       "amount": [50, 20, 70]})

pd.merge(orders, customers, on="cust_id", how="left",
         validate="many_to_one")          # order 12 gets name NaN

m = customers.merge(orders, on="cust_id", how="left", indicator=True)
never_ordered = m.loc[m["_merge"] == "left_only", ["cust_id", "name"]]   # Bob, Cid

pd.concat([orders, orders], ignore_index=True)      # 6 rows, index 0..5
orders.join(customers.set_index("cust_id"), on="cust_id")   # column -> other's index`
            },
            {
              title: "What each join type keeps (stdlib)",
              src: `left = [(1, "Ann"), (2, "Bob"), (3, "Cid")]
right = [(1, "NY"), (3, "LA"), (3, "SF"), (4, "TX")]

def join(how):
    r = {}
    for k, v in right:
        r.setdefault(k, []).append(v)
    out, seen = [], set()
    for k, name in left:
        if k in r:
            out += [(k, name, city) for city in r[k]]
            seen.add(k)
        elif how in ("left", "outer"):
            out.append((k, name, None))
    if how in ("right", "outer"):
        out += [(k, None, c) for k, c in right if k not in seen]
    return out

for how in ("inner", "left", "outer"):
    print(how, len(join(how)), join(how))`,
              out: `inner 3 [(1, 'Ann', 'NY'), (3, 'Cid', 'LA'), (3, 'Cid', 'SF')]
left 4 [(1, 'Ann', 'NY'), (2, 'Bob', None), (3, 'Cid', 'LA'), (3, 'Cid', 'SF')]
outer 5 [(1, 'Ann', 'NY'), (2, 'Bob', None), (3, 'Cid', 'LA'), (3, 'Cid', 'SF'), (4, None, 'TX')]`
            }
          ],
          tips: [
            "After a merge, compare row counts with the input. A sudden increase means duplicate keys on the side you assumed unique.",
            "Key dtypes must match: joining `int64` ids with string ids raises an error or silently finds no matches. Normalise first."
          ],
          qa: [
            ["Difference between `merge`, `join` and `concat`?", "**`merge`** is a SQL-style join on one or more **columns**, with any join type. **`join`** is a convenience method that joins on the **index** (left join by default). **`concat`** does not match keys; it **stacks** objects vertically (rows) or horizontally (`axis=1`, aligned on index)."],
            ["Explain inner, left, right and outer joins.", "**Inner** keeps only keys found on both sides. **Left** keeps every left row and fills missing right columns with NaN; **right** is the mirror. **Outer** keeps the union of keys, filling gaps on both sides.\nIn every type, duplicate keys on both sides produce a Cartesian product of the matching rows."],
            ["My row count went up after a left join. Why, and how do you prevent it?", "The right table has **duplicate keys**, so each left row matches several right rows. Check with `right['key'].duplicated().any()`.\nPrevent it with `validate='many_to_one'` (raises on violation), and dedupe or aggregate the right side before joining."],
            ["How do you do an anti-join in pandas?", "Left-merge with **`indicator=True`** and keep rows where `_merge == 'left_only'`. For a single key column, `left[~left['key'].isin(right['key'])]` is simpler and faster."]
          ]
        },
        {
          id: "reshape-sort", t: "pivot, pivot_table, melt, sorting & ranking", level: "mid",
          tldr: "`pivot` and `pivot_table` go long to wide, `melt` goes wide to long, and `sort_values` / `rank` / `nlargest` order the data.",
          points: [
            "**`pivot(index, columns, values)`** only reshapes; it **raises an error on duplicate** index/column pairs.",
            "**`pivot_table`** reshapes **and aggregates** duplicates (`aggfunc='mean'` by default), with `fill_value` and `margins=True` for totals.",
            "**`melt(id_vars, value_vars, var_name, value_name)`** turns columns into rows (wide to long), which is the tidy format for plotting and groupby.",
            "`stack` / `unstack` move a level between the columns and the index. `pd.crosstab(a, b)` builds a frequency table.",
            "`sort_values(['team', 'pts'], ascending=[True, False])` sorts by several keys. `sort_index` sorts by labels. `nlargest(n, 'col')` is faster than a full sort for top-N.",
            "`rank(method=...)`: `average` (default), `min` (SQL RANK), `dense` (SQL DENSE_RANK), `first` (ROW_NUMBER by order of appearance), `max`."
          ],
          table: {
            title: "rank methods for scores [90, 80, 90, 70] (descending)",
            head: ["method", "Ranks", "SQL equivalent"],
            rows: [
              ["`average`", "1.5, 3, 1.5, 4", "None"],
              ["`min`", "1, 3, 1, 4", "RANK()"],
              ["`dense`", "1, 2, 1, 3", "DENSE_RANK()"],
              ["`first`", "1, 3, 2, 4", "ROW_NUMBER()"]
            ]
          },
          code: {
            src: `import pandas as pd

long = pd.DataFrame({
    "date": ["d1", "d1", "d2", "d2", "d2"],
    "city": ["NY", "LA", "NY", "LA", "LA"],
    "temp": [10, 20, 12, 22, 24],
})
# long.pivot(index="date", columns="city", values="temp")  -> ValueError: d2/LA duplicated
wide = long.pivot_table(index="date", columns="city", values="temp", aggfunc="mean")
#   city   LA  NY
#   date
#   d1   20.0  10.0
#   d2   23.0  12.0

back = wide.reset_index().melt(id_vars="date", var_name="city", value_name="temp")

long.sort_values(["city", "temp"], ascending=[True, False])
long.nlargest(2, "temp")                                 # 24 and 22
long["rank"] = long.groupby("city")["temp"].rank(method="dense", ascending=False)
pd.crosstab(long["date"], long["city"])                  # counts per date/city`
          },
          tips: [
            "`sort_values` on one column is not stable by default (quicksort). Pass `kind='stable'` when the order of ties matters.",
            "After `pivot_table`, the columns may be a MultiIndex. Flatten with `df.columns = ['_'.join(map(str, c)) for c in df.columns]` when needed."
          ],
          qa: [
            ["Difference between `pivot` and `pivot_table`?", "**`pivot`** is a pure reshape and fails if any index/column pair appears more than once. **`pivot_table`** aggregates duplicates with `aggfunc` (mean by default), and supports `fill_value` and `margins`.\nUse `pivot_table` on raw transactional data."],
            ["What does `melt` do and when do you need it?", "It **unpivots** wide data into long format: some columns stay as identifiers and the rest become (variable, value) pairs.\nYou need it when each month or metric is its own column but you want to `groupby`, plot or store it in tidy form."],
            ["How do you reproduce SQL `RANK` and `DENSE_RANK` in pandas?", "Use **`rank(method='min')`** for RANK and **`rank(method='dense')`** for DENSE_RANK, with `ascending=False` for “highest first”. Per group: `df.groupby('g')['x'].rank(method='dense', ascending=False)`.\nFor ROW_NUMBER, use `method='first'` or `groupby().cumcount() + 1` after sorting."]
          ]
        },
        {
          id: "datetime", t: "Datetime, resample & rolling windows", level: "mid",
          tldr: "Parse to `datetime64`, put time in the index, then use `resample` for calendar buckets and `rolling` for moving windows.",
          points: [
            "`pd.to_datetime(col, format=..., errors='coerce')` parses strings; an explicit `format` is faster and avoids day/month guessing.",
            "The **`.dt` accessor**: `year`, `month`, `day_name()`, `floor('h')`, `tz_localize('UTC')`, `tz_convert('Asia/Kolkata')`.",
            "**`resample(rule)`** is a time-based groupby on a DatetimeIndex: `'D'`, `'W'`, `'ME'` (month end), `'QE'`, `'YE'`, `'h'`, `'min'`. pandas 3.0 removed the old `'M'`, `'Q'`, `'Y'` aliases.",
            "**`rolling(window)`** is a moving window: a count (`rolling(7)`) or a time span (`rolling('7D')`, which handles gaps). `min_periods` controls when output starts.",
            "`expanding()` is a cumulative window; `ewm(span=...)` is an exponentially weighted mean. `shift`, `diff` and `pct_change` compare with earlier rows.",
            "pandas 3.0 infers the datetime **resolution** (for example `datetime64[us]` when parsing strings) instead of always using nanoseconds."
          ],
          table: {
            head: ["Tool", "Output rows", "Question it answers"],
            rows: [
              ["`resample('D').sum()`", "One per day bucket", "Daily revenue"],
              ["`rolling(7).mean()`", "Same as input", "7-row moving average"],
              ["`rolling('7D').mean()`", "Same as input", "Mean over the last 7 calendar days"],
              ["`expanding().max()`", "Same as input", "Highest value so far"],
              ["`shift(1)` / `pct_change()`", "Same as input", "Previous value / growth rate"]
            ]
          },
          code: {
            src: `import pandas as pd

df = pd.DataFrame({
    "ts": ["2026-01-01 09:00", "2026-01-01 17:30", "2026-01-02 10:00", "2026-01-05 08:00"],
    "amount": [100, 50, 80, 40],
})
df["ts"] = pd.to_datetime(df["ts"], format="%Y-%m-%d %H:%M")
df["weekday"] = df["ts"].dt.day_name()          # Thursday, Thursday, Friday, Monday

s = df.set_index("ts")["amount"]
s.resample("D").sum()          # Jan 1: 150, Jan 2: 80, Jan 3: 0, Jan 4: 0, Jan 5: 40
s.resample("ME").sum()         # 2026-01-31: 270
s.rolling(2).mean()            # NaN, 75.0, 65.0, 60.0
s.rolling("2D").sum()          # time-based window, handles gaps
s.pct_change()                 # growth vs previous row
pd.date_range("2026-01-01", periods=3, freq="D")`
          },
          tips: [
            "`resample` needs a DatetimeIndex (or `on='ts'`). Sort by time before `rolling` and `shift`, or results are meaningless.",
            "Mixing naive and timezone-aware timestamps raises errors. Store in UTC and convert only for display."
          ],
          qa: [
            ["Difference between `resample` and `rolling`?", "**`resample`** changes the frequency: it groups rows into calendar buckets (day, week, month) and returns one row per bucket. **`rolling`** keeps the original rows and computes a statistic over a sliding window ending at each row.\nUse resample for “revenue per month”, rolling for “7-day moving average”."],
            ["How do you compute a 7-day rolling average when some days have no data?", "Either `resample('D').sum()` first to fill missing days (with 0 or NaN), then `rolling(7).mean()`, or use a **time-based window** `rolling('7D')` on a sorted DatetimeIndex, which looks back 7 calendar days regardless of gaps.\nThe two answer slightly different questions, so say which one the business wants."],
            ["How do you compute month-over-month growth?", "Aggregate to months with **`resample('ME').sum()`** (or `groupby(df.ts.dt.to_period('M'))`), then call **`pct_change()`**, which is `(x / x.shift(1)) - 1`. For growth per product, do it inside `groupby('product')`."]
          ]
        }
      ]
    },
    {
      g: "Performance & production",
      items: [
        {
          id: "io-memory", t: "CSV/Parquet I/O, memory optimisation & chunking", level: "adv",
          tldr: "Read only what you need with the right dtypes, use Parquet for storage, and stream big files in chunks.",
          points: [
            "`read_csv` options that matter: `usecols`, `dtype`, `parse_dates`, `nrows`, `chunksize`, `na_values`, and `engine='pyarrow'` for faster parsing.",
            "**Parquet** is columnar, typed, compressed (snappy by default) and supports column selection and filter pushdown. It needs `pyarrow` (or `fastparquet`).",
            "`df.memory_usage(deep=True)` shows the true size, including string contents. Text columns are usually the biggest cost.",
            "Shrink memory by **downcasting** (`pd.to_numeric(col, downcast='integer')`), `category` for repeated strings, Arrow-backed strings, and dropping unused columns early.",
            "**Chunking**: `for chunk in pd.read_csv(path, chunksize=100_000)` processes a file larger than RAM; aggregate each chunk and combine the partial results.",
            "Beyond one machine's memory, consider DuckDB, Polars (lazy and streaming), Dask or Spark rather than pushing pandas further."
          ],
          table: {
            title: "CSV vs Parquet",
            head: ["", "CSV", "Parquet"],
            rows: [
              ["Layout", "Row-based text", "Columnar binary"],
              ["Types", "Re-inferred on every read", "Stored in the schema"],
              ["Size", "Large", "Much smaller (compressed per column)"],
              ["Read one column", "Must parse every row", "Reads only that column"],
              ["Human-readable", "Yes", "No"]
            ]
          },
          code: [
            {
              title: "pandas I/O and memory (illustrative)",
              src: `import pandas as pd

df = pd.read_csv(
    "sales.csv",
    usecols=["id", "ts", "region", "amount"],
    dtype={"id": "int32", "region": "category", "amount": "float32"},
    parse_dates=["ts"],
)
df.memory_usage(deep=True).sum()

df.to_parquet("sales.parquet", index=False)              # needs pyarrow
pd.read_parquet("sales.parquet", columns=["region", "amount"])

totals = None
for chunk in pd.read_csv("huge.csv", usecols=["region", "amount"], chunksize=500_000):
    part = chunk.groupby("region")["amount"].sum()
    totals = part if totals is None else totals.add(part, fill_value=0)`
            },
            {
              title: "Chunked aggregation from scratch (stdlib)",
              src: `import csv, io

data = "id,amount\\n" + "\\n".join(f"{i},{i * 10}" for i in range(1, 8))

def chunks(f, size):
    reader = csv.DictReader(f)
    batch = []
    for row in reader:
        batch.append(row)
        if len(batch) == size:
            yield batch
            batch = []
    if batch:
        yield batch

total = 0
for n, batch in enumerate(chunks(io.StringIO(data), 3), 1):
    part = sum(int(r["amount"]) for r in batch)
    total += part
    print(f"chunk {n}: rows={len(batch)} sum={part}")
print("total", total)`,
              out: `chunk 1: rows=3 sum=60
chunk 2: rows=3 sum=150
chunk 3: rows=1 sum=70
total 280`
            }
          ],
          tips: [
            "Chunked processing only works for **combinable** results (sum, count, min, max). A mean needs sum and count per chunk; a median needs a different approach.",
            "Write `index=False` to CSV unless the index carries meaning, or you get an `Unnamed: 0` column on the next read."
          ],
          qa: [
            ["A 10 GB CSV does not fit in memory. What do you do?", "First **read less**: only needed columns (`usecols`) and compact `dtype`s, often a 3–10× saving. Then **stream** with `chunksize` and combine partial aggregates. Convert once to **Parquet** so later reads are fast and selective.\nIf it still does not fit, use an out-of-core engine: DuckDB, Polars lazy/streaming, Dask or Spark."],
            ["Why is Parquet preferred over CSV for analytics?", "Parquet is **columnar** (read only the columns you need), **typed** (no re-inference, dates stay dates), **compressed** per column, and stores statistics that allow **row-group skipping** with filters.\nCSV is still useful for small human-readable exchange."],
            ["How do you reduce a DataFrame's memory usage?", "Measure with `memory_usage(deep=True)`. Then **downcast** numbers (`int64` to `int32` or `int8`, `float64` to `float32` when precision allows), convert repeated strings to **`category`**, use Arrow-backed strings, parse dates, and drop unused columns as early as possible."]
          ]
        },
        {
          id: "copy-on-write", t: "SettingWithCopyWarning & Copy-on-Write (pandas 3.0)", level: "adv",
          tldr: "In pandas 3.0 every derived object behaves like a copy. Chained assignment never works, and the old warning is gone.",
          points: [
            "Before 3.0, whether `df[mask]` or `df['col']` returned a **view or a copy** depended on internals. Writing to it might or might not change `df`, so pandas raised **`SettingWithCopyWarning`**.",
            "**Copy-on-Write (CoW)** is the only mode in pandas 3.0 (released January 2026): any indexing result or method output **behaves as a copy**. To change a DataFrame you must modify that DataFrame directly.",
            "**Chained assignment** like `df['a'][0] = 1` or `df[df.x > 0]['y'] = 1` **never** updates `df` in 3.0. Use `df.loc[0, 'a'] = 1` or `df.loc[df.x > 0, 'y'] = 1`.",
            "`SettingWithCopyWarning` was removed, and defensive `.copy()` calls are no longer needed to silence it.",
            "Under the hood pandas still shares memory lazily; the real copy happens only when one side is written (**copy on write**). This makes many methods faster.",
            "Arrays from `to_numpy()` / `.values` may be **read-only** views under CoW; call `.copy()` before writing to them. The `mode.copy_on_write` option no longer has any effect."
          ],
          table: {
            head: ["Code", "pandas < 3.0", "pandas 3.0 (CoW)"],
            rows: [
              ["`df['a'][0] = 1`", "Often works, may warn", "Never changes `df`"],
              ["`sub = df[df.x > 0]; sub['y'] = 1`", "SettingWithCopyWarning", "Fine; only `sub` changes"],
              ["`s = df['a']; s.iloc[0] = 9`", "Changes `df` (view)", "Only `s` changes"],
              ["`df.loc[mask, 'y'] = 1`", "Works", "Works (the correct way)"]
            ]
          },
          code: {
            src: `import pandas as pd

df = pd.DataFrame({"x": [1, -2, 3], "y": [0, 0, 0]})

# Wrong in every version (and a silent no-op in pandas 3.0):
# df[df["x"] > 0]["y"] = 1

df.loc[df["x"] > 0, "y"] = 1          # right: one indexing call on df itself

col = df["x"]                         # behaves as a copy under CoW
col.iloc[0] = 100                     # df["x"] still starts with 1

positives = df[df["x"] > 0]           # independent object, no warning
positives["z"] = positives["x"] * 2   # does not touch df

arr = df["x"].to_numpy()              # may be read-only; arr.copy() before writing`
          },
          tips: [
            "Before upgrading, run on pandas 2.3 with warnings enabled; it flags most code whose behaviour changes under CoW.",
            "Method chaining (`df.assign(...).query(...).rename(...)`) fits CoW well: each step returns a new object without copying data up front."
          ],
          qa: [
            ["What is `SettingWithCopyWarning` and why did it happen?", "It was pandas warning that you were **setting values on an object that might be a copy** of a slice, usually through chained indexing like `df[mask]['col'] = v`. Because view vs copy depended on internals, the assignment might silently not reach `df`.\nThe fix was a single `df.loc[mask, 'col'] = v`."],
            ["What is Copy-on-Write in pandas 3.0?", "**Copy-on-Write** means every object derived from another (a column, a filtered subset, a method result) **behaves as an independent copy**. Internally pandas shares memory until one side is modified, then copies only then.\nIt is always on in 3.0: the rules are predictable, `SettingWithCopyWarning` is gone, and many operations avoid needless copies."],
            ["What breaks when moving from pandas 2.x to 3.0?", "Mainly: **chained assignment** stops working, code that relied on a Series being a view of its DataFrame, `to_numpy()` arrays may be read-only, text columns become the new **`str` dtype** instead of `object`, offset aliases like `'M'` become `'ME'`, and long-deprecated APIs such as `applymap` and `fillna(method=...)` are removed.\nThe recommended path is to fix all warnings on 2.3 first."]
          ],
          hood: {
            impl: "Derived objects keep a reference to the shared block plus a reference tracker; a write checks whether the block is shared and copies it first if so.",
            diagram: `col = df["x"]
                  ┌──────────────────┐
 df ─────────────►│ block x: [1 -2 3]│◄──────────── col
                  └──────────────────┘   (shared, no copy yet)

col.iloc[0] = 100      write detected, block is shared
                  ┌──────────────────┐   ┌────────────────────┐
 df ─────────────►│ block x: [1 -2 3]│   │ copy: [100 -2 3]   │◄── col
                  └──────────────────┘   └────────────────────┘`,
            points: [
              "Reading never copies, so `df.rename(...)`, `df.reset_index()` and column selection are cheap.",
              "If nothing else references the block (for example, the original was deleted), the write happens in place with no copy."
            ]
          }
        },
        {
          id: "pandas-vs-polars", t: "pandas vs Polars", level: "adv",
          tldr: "Polars is a Rust, Arrow-based, multi-threaded DataFrame library with a lazy query optimiser; pandas has the broadest ecosystem.",
          points: [
            "**Polars** is written in Rust on Apache Arrow memory. It uses all CPU cores by default and has **no row index**.",
            "Its **expression API** (`pl.col('x').sum()`) lets the engine plan and parallelise work. Lazy mode (`scan_parquet`, `.lazy()` ... `.collect()`) adds **query optimisation**: predicate and projection pushdown, and common sub-plan elimination.",
            "Polars has a **streaming engine** for data larger than memory, and strict schemas; it distinguishes `null` (missing) from `NaN` (a float value).",
            "**pandas** wins on ecosystem and familiarity: scikit-learn, statsmodels, plotting, many tutorials, and the index model for time series and alignment.",
            "pandas 3.0 narrows some gaps with Arrow-backed strings, Copy-on-Write and the new `pd.col()` expressions, but execution is still mostly single-threaded and eager.",
            "Interoperability is cheap through Arrow: `pl.from_pandas(df)` and `pl_df.to_pandas()`."
          ],
          table: {
            head: ["", "pandas", "Polars"],
            rows: [
              ["Core", "Python + C/Cython on NumPy (Arrow optional)", "Rust on Arrow"],
              ["Parallelism", "Mostly single-threaded", "Multi-threaded by default"],
              ["Execution", "Eager", "Eager or lazy with an optimiser"],
              ["Row index", "Yes (labels, alignment)", "No (plain row numbers)"],
              ["Missing values", "NaN / NA (dtype-dependent)", "`null` separate from `NaN`"],
              ["Larger than RAM", "Manual chunking", "Streaming engine"],
              ["Ecosystem", "Very large", "Growing quickly"]
            ]
          },
          code: {
            src: `import polars as pl

result = (
    pl.scan_parquet("sales.parquet")               # lazy: nothing is read yet
      .filter(pl.col("amount") > 0)                 # pushed down into the scan
      .group_by("region")
      .agg(pl.col("amount").sum().alias("total"),
           pl.len().alias("n"))
      .sort("total", descending=True)
      .collect()                                    # optimise, then run in parallel
)

# pandas equivalent (eager)
# df = pd.read_parquet("sales.parquet", columns=["region", "amount"])
# df[df.amount > 0].groupby("region")["amount"].agg(total="sum", n="size")`
          },
          tips: [
            "Do not claim Polars is always faster. For small data or code dominated by Python UDFs, the difference is small.",
            "Polars expressions inside `with_columns` run in parallel, and `map_elements` (a Python UDF) loses most of the speed, just like `apply` in pandas."
          ],
          qa: [
            ["When would you choose Polars over pandas?", "When data is **large** (millions to billions of rows) and the work is joins, groupbys and filters on one machine, Polars' **multi-threading** and **lazy optimiser** often give large speedups and lower memory. It also suits pipelines that read Parquet selectively.\nStay with pandas when you rely on its ecosystem, the index, or the team's existing code."],
            ["What does lazy evaluation give you in Polars?", "The whole query is built as a **plan** first. Before running it, Polars can push filters and column selection into the file scan, reorder or merge steps, and run independent parts in parallel.\nThat means it reads less data and does less work than executing step by step."],
            ["Name three behavioural differences that bite people when switching from pandas to Polars.", "There is **no index**, so no alignment and no `loc`. Missing values are **`null`, separate from NaN**. And column work is written as **expressions** inside `select`, `with_columns`, `filter` and `agg`, not as `df['x'] = ...` mutation.\nAlso, `group_by` output order is not guaranteed unless you pass `maintain_order=True`."]
          ]
        },
        {
          id: "interview-tasks", t: "Common interview tasks", level: "adv",
          tldr: "Top-N per group, dedupe, forward fill, percent of total and ranking come up again and again. Know the one-line pandas idiom for each.",
          points: [
            "**Top-N per group**: `df.sort_values('amt', ascending=False).groupby('g').head(n)`, or `nlargest` per group. Use `rank` to handle ties explicitly.",
            "**Dedupe**: `drop_duplicates(subset=['user'], keep='last')`. For “latest record per user”, sort by time first; `duplicated()` gives a mask to inspect.",
            "**Forward fill per group**: `df.groupby('id')['price'].ffill()`, so values do not leak between entities.",
            "**Percent of total**: `x / x.sum()` overall, `x / df.groupby('g')['x'].transform('sum')` per group.",
            "**Second highest / Nth value**: `s.drop_duplicates().nlargest(2).iloc[-1]`, or a dense rank equal to 2.",
            "Also common: first purchase per user (`groupby().min()` / `idxmin`), sessionisation (`ts.diff() > gap` then `cumsum`), cumulative totals (`groupby().cumsum()`), and year-over-year growth (`pct_change`)."
          ],
          code: [
            {
              title: "pandas idioms (illustrative)",
              src: `import pandas as pd

df = pd.DataFrame({
    "user": ["u1", "u2", "u1", "u3", "u2"],
    "ts":   pd.to_datetime(["2026-01-01", "2026-01-01", "2026-01-03",
                            "2026-01-02", "2026-01-05"]),
    "amt":  [5, 9, 8, 2, 6],
})

top2 = df.sort_values("amt", ascending=False).groupby("user").head(2)
latest = df.sort_values("ts").drop_duplicates("user", keep="last")   # u3:2, u1:8, u2:6
first_buy = df.loc[df.groupby("user")["ts"].idxmin()]
df["pct_of_user"] = df["amt"] / df.groupby("user")["amt"].transform("sum")
second_highest = df["amt"].drop_duplicates().nlargest(2).iloc[-1]     # 8

# sessionise: new session when the gap to the previous event > 1 day
df = df.sort_values(["user", "ts"])
gap = df.groupby("user")["ts"].diff() > pd.Timedelta("1D")
df["session"] = gap.groupby(df["user"]).cumsum()`
            },
            {
              title: "The same ideas in plain Python (stdlib)",
              src: `import heapq

sales = [("A", "x", 5), ("B", "y", 9), ("A", "z", 8), ("B", "w", 2), ("A", "q", 6)]

# top-2 per group (like sort_values + groupby().head(2))
by_group = {}
for g, item, amt in sales:
    by_group.setdefault(g, []).append((amt, item))
print({g: heapq.nlargest(2, v) for g, v in sorted(by_group.items())})

# dedupe keeping last occurrence (like drop_duplicates(keep="last"))
events = [("u1", 1), ("u2", 1), ("u1", 2), ("u3", 1), ("u2", 3)]
print(sorted({user: ts for user, ts in events}.items()))

# forward fill (like ffill)
temps = [21.0, None, None, 23.5, None]
last, filled = None, []
for t in temps:
    last = t if t is not None else last
    filled.append(last)
print(filled)

# rank with ties, method="dense"
scores = [90, 80, 90, 70]
dense = {s: i + 1 for i, s in enumerate(sorted(set(scores), reverse=True))}
print([dense[s] for s in scores])`,
              out: `{'A': [(8, 'z'), (6, 'q')], 'B': [(9, 'y'), (2, 'w')]}
[('u1', 2), ('u2', 3), ('u3', 1)]
[21.0, 21.0, 21.0, 23.5, 23.5]
[1, 2, 1, 3]`
            }
          ],
          tips: [
            "State your tie-breaking rule out loud for top-N questions: `head(n)` cuts ties arbitrarily, `rank(method='min') <= n` keeps all tied rows.",
            "Always mention sorting before `drop_duplicates(keep='last')`, `ffill` and `diff`; their results depend on row order."
          ],
          qa: [
            ["How do you get the top 3 products by revenue in each category?", "Sort by revenue descending, then **`groupby('category').head(3)`**. If ties should all be kept, compute `rank(method='min', ascending=False)` per group and filter `<= 3`.\nFor very large data, `groupby().nlargest(3)` avoids sorting the whole frame."],
            ["How do you keep only the latest record per customer?", "`df.sort_values('updated_at').drop_duplicates('customer_id', keep='last')`. An alternative is **`df.loc[df.groupby('customer_id')['updated_at'].idxmax()]`**, which does not need a full sort and makes the intent explicit."],
            ["How do you forward-fill sensor readings without leaking values across sensors?", "Sort by sensor and time, then use **`df.groupby('sensor')['value'].ffill()`**. A plain `ffill()` would carry the last reading of one sensor into the first rows of the next.\nAdd `limit=` if long gaps should stay missing."],
            ["How would you split user events into sessions with a 30-minute inactivity gap?", "Sort by user and timestamp, compute the gap with **`groupby('user')['ts'].diff()`**, flag `gap > 30 min` (the first event per user is NaT, so it starts session 0), then **`cumsum()`** the flags per user to get a session number.\nAggregate per (user, session) for duration and event counts."]
          ]
        }
      ]
    }
  ]
});
