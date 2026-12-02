/* Dev Recall — Python interview cheat sheet.
   Sources consulted: docs.python.org (Language Reference, Data Model, Library Reference,
   "What's New" for 3.10–3.15, Design FAQ, asyncio and typing docs), the PEPs they link
   (PEP 634, 654, 695, 703, 750, 779, 810), the Python Wiki TimeComplexity page, and common
   question lists (GeeksforGeeks, InterviewBit, roadmap.sh). Written in our own words. Every
   snippet with `out` is executed by tools/check.mjs and must print exactly that output. */
DR.register({
  id: "python",
  module: "backend",
  title: "Python",
  sub: "Data model, functions, generators, OOP, GIL, asyncio and output puzzles",
  lang: "py",
  intro: "Python interviews test whether you understand **how the language really works**, not just its syntax: names vs objects, mutability, scope and closures, decorators, generators, the object model and MRO, and why the GIL matters for concurrency. Expect a few \"what does this print?\" puzzles too. Read the 15-minute revision first, run through the sections from basics to advanced, then switch to **Quiz** mode and answer out loud. Runnable snippets are verified on Python 3.9; newer syntax (3.10+) is shown without output.",
  quick: [
    "Everything is an **object** with an identity (`id`), a type and a value. Variables are **names bound to objects**; the type lives on the object, not the name (dynamic + strong typing).",
    "`==` compares **values** (`__eq__`); `is` compares **identity**. Use `is` only for singletons: `x is None`. CPython caches small ints **-5..256**, so `is` on ints is unreliable.",
    "Immutable: `int float bool str tuple frozenset bytes None`. Mutable: `list dict set bytearray` and most user objects. A tuple holding a list is still mutable inside.",
    "Python passes **object references by value** (\"call by sharing\"): mutating an argument is visible to the caller, rebinding it is not.",
    "`list` index/append O(1), `insert(0)`/`pop(0)`/`in` O(n). `dict`/`set` lookup, insert and `in` are **O(1) average** (hash tables). Use `deque` for queues.",
    "Dicts keep **insertion order** (guaranteed since 3.7). Keys must be **hashable**; equal objects must have equal hashes (`1`, `1.0`, `True` are the same key).",
    "`copy.copy` / `list.copy()` / slicing make **shallow** copies (inner objects shared). `copy.deepcopy` copies recursively and handles cycles.",
    "**Mutable default arguments** are evaluated once, at `def` time, and shared across calls. Use `None` as the default and create the object inside.",
    "Name lookup is **LEGB**: Local → Enclosing → Global → Built-in. Assigning makes a name local unless declared `global`/`nonlocal`. Closures bind **late** (by variable, not value).",
    "A **decorator** is a callable that takes a function and returns a replacement. Decorators with arguments are factories (three levels). Always use `functools.wraps`.",
    "**Generators** (`yield`) are lazy iterators that keep their frame between calls. Iterator protocol: `__iter__` returns the iterator, `__next__` returns items and raises `StopIteration`.",
    "`with` calls `__enter__`/`__exit__`; `__exit__` always runs, and returning `True` from it swallows the exception. `@contextlib.contextmanager` builds one from a generator.",
    "`@classmethod` gets `cls` (alternative constructors), `@staticmethod` gets nothing (namespaced helper), `@property` makes a computed/validated attribute.",
    "MRO uses **C3 linearization** (`Cls.__mro__`). `super()` calls the **next class in the MRO**, not necessarily the parent — this enables cooperative multiple inheritance.",
    "The **GIL** lets only one thread run Python bytecode at a time: threads help with I/O, not CPU. Use `multiprocessing` for CPU work and `asyncio` for many concurrent I/O tasks. 3.13 added an experimental **free-threaded** build; 3.14 made it officially supported (still optional).",
    "CPython frees objects by **reference counting** (immediately at zero) plus a **cyclic garbage collector** for reference cycles. Type hints are **not enforced** at runtime."
  ],
  groups: [
    {
      g: "Data model & built-in types",
      items: [
        {
          id: "objects-names", t: "Objects, names, dynamic typing & is vs ==", level: "basic",
          tldr: "Every value is an object; variables are just names (labels) pointing at objects.",
          points: [
            "Every object has an **identity** (`id()`, its address in CPython), a **type** (`type()`) and a **value**. Identity and type never change after creation.",
            "**Dynamic typing**: a name can be rebound to an object of any type. **Strong typing**: Python will not silently convert `'1' + 1`; it raises `TypeError`.",
            "Functions, classes, modules and even types are objects: you can pass them around, store them in dicts and add attributes. `type(int)` is `type`.",
            "Assignment never copies. `b = a` binds a second name to the same object.",
            "`==` calls `__eq__` (value equality). `is` checks identity (same object). `x is None` is the idiomatic None check because `None` is a singleton.",
            "CPython caches ints from **-5 to 256** and interns many identifier-like strings, so `is` may look like it works on small values. It is an implementation detail; never rely on it."
          ],
          code: {
            src: `x = 42
print(type(x), type(type(x)))
print(isinstance(len, object), isinstance(int, object))
x = "now a str"            # the name is rebound; the type belongs to the object
print(type(x).__name__)

a = [1, 2]
b = a                      # second name, same object
b.append(3)
print(a, a is b, id(a) == id(b))

n = int("257"); m = int("257")
print(n == m, n is m)      # equal values, two different objects
s = int("100"); t = int("100")
print(s is t)              # -5..256 come from a cache in CPython

try:
    "1" + 1
except TypeError as e:
    print("TypeError:", e)`,
            out: `<class 'int'> <class 'type'>
True True
str
[1, 2, 3] True True
True False
True
TypeError: can only concatenate str (not "int") to str`
          },
          tips: [
            "Literal `257 is 257` in one file may print `True` because the compiler reuses equal constants in the same code object. That is why the demo builds ints with `int(\"257\")`. Python 3.8+ also warns (`SyntaxWarning`) when you use `is` with a literal.",
            "Use `isinstance(x, T)` rather than `type(x) == T` so subclasses are accepted."
          ],
          qa: [
            ["Is Python statically or dynamically typed? Strongly or weakly?", "**Dynamically** typed: types are checked at runtime and a name can point to any type over its life. **Strongly** typed: the interpreter does not silently coerce unrelated types, so `'1' + 1` raises `TypeError` instead of guessing.\nType hints add optional static checking through tools like mypy or pyright, but the interpreter ignores them."],
            ["Difference between `is` and `==`?", "`==` checks **value equality** by calling `__eq__`. `is` checks **identity**: are both names bound to the very same object (same `id`).\nUse `is` for singletons (`None`, `True`, `False`, sentinel objects) and `==` for everything else."],
            ["Why does `a is b` return True for 100 but False for 1000?", "CPython keeps a **small integer cache** for -5..256, so every 100 is the same object. Larger ints are created fresh, so two 1000s are usually different objects.\nIt is an optimisation detail of CPython, not a language rule, so code must never depend on it."],
            ["What does \"everything is an object\" mean in practice?", "Numbers, strings, functions, classes and modules are all **objects** with a type, attributes and an identity. So functions are first-class: you can pass them as arguments, return them (closures, decorators) and store them in data structures. Classes are objects too; their type is `type` (the default **metaclass**)."]
          ],
          hood: {
            impl: "In CPython every object starts with a `PyObject` header: a reference count and a pointer to its type. Names in a namespace are just dict entries pointing at these objects.",
            diagram: `  namespace (a dict)            heap
 ┌───────────────┐       ┌─────────────────────────────┐
 │ 'a' ──────────┼──────►│ PyListObject                │
 │ 'b' ──────────┼──────►│  ob_refcnt = 2              │
 │ 'x' ────────┐ │       │  ob_type  ──► <class list>  │
 └─────────────┼─┘       │  ob_item  ──► [ ptr, ptr ]  │
               │         └─────────────────────────────┘
               │         ┌─────────────────────────────┐
               └────────►│ PyLongObject 42 (cached)    │
                         └─────────────────────────────┘`,
            points: [
              "`id(obj)` in CPython is the memory address of this header, which is why it is unique only among objects that are alive at the same time.",
              "Assignment adds one pointer and increments `ob_refcnt`; nothing is copied.",
              "Since 3.12 (PEP 683), some objects such as `None` and small ints are **immortal**: their refcount is never changed, which helps multi-core and free-threaded builds."
            ]
          }
        },
        {
          id: "mutability-copy", t: "Mutable vs immutable & shallow vs deep copy", level: "basic",
          tldr: "Immutable objects can't change in place; mutable ones can, and every name sharing them sees the change.",
          points: [
            "**Immutable**: `int`, `float`, `bool`, `str`, `bytes`, `tuple`, `frozenset`, `None`. Operations return **new objects**.",
            "**Mutable**: `list`, `dict`, `set`, `bytearray`, most class instances. Methods like `append` change the object in place and return `None`.",
            "Immutability is **shallow**: a tuple of lists cannot get new slots, but the lists inside can change. Such a tuple is also not hashable.",
            "**Call by sharing**: functions receive references. Mutating a parameter is visible to the caller; rebinding the parameter is local.",
            "`+=` is in-place for mutable types (`list.__iadd__`) but creates a new object for immutable ones. Other names pointing at the list see the change.",
            "**Shallow copy** (`lst.copy()`, `lst[:]`, `list(lst)`, `dict(d)`, `copy.copy`) makes a new outer container that shares the inner objects. **Deep copy** (`copy.deepcopy`) copies recursively and uses a memo dict so cycles work."
          ],
          table: {
            title: "Copying options",
            head: ["Technique", "New outer object?", "Inner objects", "Use when"],
            rows: [
              ["`b = a`", "No", "Shared", "You want an alias"],
              ["`a.copy()`, `a[:]`, `list(a)`, `copy.copy(a)`", "Yes", "Shared", "Flat data or you won't mutate the inner items"],
              ["`copy.deepcopy(a)`", "Yes", "Copied recursively", "Nested mutable data you must isolate"],
              ["Custom `__copy__` / `__deepcopy__`", "Yes", "You decide", "Objects holding resources, caches or huge buffers"]
            ]
          },
          code: {
            src: `import copy

t = (1, [2, 3])
t[1].append(4)                 # the tuple can't change, the list inside can
print(t)

s = "abc"
print(s.upper(), s)            # new string returned, original untouched

original = [[1, 2], [3, 4]]
alias = original
shallow = original.copy()
deep = copy.deepcopy(original)
original[0].append(99)
original.append([5])
print(alias)
print(shallow)
print(deep)

a = [1]; b = a; a += [2]       # in place: b sees it
x = (1,); y = x; x += (2,)     # new tuple: y does not
print(b, y)

def extend(lst):
    lst.append("x")            # caller sees this
    lst = ["new"]              # rebinding the local name only
data = []
extend(data)
print(data)`,
            out: `(1, [2, 3, 4])
ABC abc
[[1, 2, 99], [3, 4], [5]]
[[1, 2, 99], [3, 4]]
[[1, 2], [3, 4]]
[1, 2] (1,)
['x']`
          },
          tips: [
            "`t = (1, [2]); t[1] += [3]` raises `TypeError` **and** still changes the list: the in-place add succeeds, then the tuple item assignment fails.",
            "Methods that mutate return `None`: `lst = lst.sort()` loses your list. Use `sorted(lst)` when you need a new list."
          ],
          qa: [
            ["Which built-in types are mutable and which are immutable?", "**Immutable**: numbers (`int`, `float`, `complex`, `bool`), `str`, `bytes`, `tuple`, `frozenset`, `None`. **Mutable**: `list`, `dict`, `set`, `bytearray`, and normal class instances.\nImmutable objects are safe to share and can be dict keys (if everything inside is hashable too)."],
            ["Is Python pass-by-value or pass-by-reference?", "Neither exactly; it is **call by sharing** (pass object reference by value). The function gets a new name bound to the same object. Mutating it (`lst.append`) affects the caller; rebinding (`lst = []`) does not.\nFor immutable arguments this looks like pass-by-value because you can't mutate them."],
            ["Difference between shallow and deep copy?", "A **shallow copy** creates a new container but fills it with references to the same inner objects, so nested changes leak between copies. A **deep copy** (`copy.deepcopy`) recursively copies the inner objects too, using a memo dict to handle shared references and cycles.\nDeep copy is slower and can copy things you didn't intend (big caches), so use it only for nested mutable data."],
          ]
        },
        {
          id: "collections", t: "list, tuple, set, dict & time complexity", level: "basic",
          tldr: "Pick the container by the operation you do most: index → list, membership/lookup → set/dict, both ends → deque.",
          points: [
            "**list**: dynamic array of references. Fast index and append at the end; inserting or deleting at the front shifts every element.",
            "**tuple**: immutable sequence. Slightly smaller and faster to create, hashable when its items are, used for fixed records and dict keys.",
            "**set / frozenset**: hash table of unique, hashable items. O(1) average membership; supports `| & - ^` set algebra. No order.",
            "**dict**: hash table from hashable keys to values. Keeps insertion order (3.7+). `d.get(k, default)`, `setdefault`, and `|` merge (3.9+).",
            "`collections`: `deque` (O(1) both ends), `Counter` (multiset), `defaultdict` (auto-create missing values), `OrderedDict` (`move_to_end`, order-aware equality), `namedtuple`. `heapq` gives a min-heap on a list.",
            "Strings are immutable: building with `+=` in a loop can be O(n²). Collect pieces in a list and `''.join(parts)`."
          ],
          table: {
            title: "Average time complexity (CPython)",
            head: ["Operation", "list", "dict / set", "Note"],
            rows: [
              ["Get by index / key", "O(1)", "O(1)", "Dict worst case O(n) with many hash collisions"],
              ["`x in c`", "O(n)", "O(1)", "Convert a list to a set for repeated lookups"],
              ["Append / add", "O(1) amortized", "O(1)", "Lists over-allocate; dicts resize at ~2/3 full"],
              ["Insert / pop at front", "O(n)", "n/a", "Use `collections.deque`: O(1)"],
              ["`pop()` from end", "O(1)", "`popitem()` O(1)", "`dict.popitem()` is LIFO"],
              ["Delete by value / key", "O(n)", "O(1)", "`list.remove` scans and shifts"],
              ["Sort", "O(n log n)", "n/a", "Timsort, stable; `sorted()` works on any iterable"],
              ["Slice `a[i:j]`", "O(k)", "n/a", "Creates a new list of k items"]
            ]
          },
          code: {
            src: `from collections import Counter, defaultdict, deque

nums = [3, 1, 3, 2, 1, 3]
print(Counter(nums).most_common(2))
print(sorted(set(nums)), 3 in set(nums))

groups = defaultdict(list)
for word in ["apple", "avocado", "banana"]:
    groups[word[0]].append(word)
print(dict(groups))

q = deque([1, 2, 3])
q.appendleft(0); q.pop()
print(q)

d = {"b": 1, "a": 2}
d["c"] = 3
print(list(d), d.get("z", 0), d | {"a": 9})
print({1: "int", 1.0: "float", True: "bool"})
try:
    {[1, 2]: "x"}
except TypeError as e:
    print("TypeError:", e)`,
            out: `[(3, 3), (1, 2)]
[1, 2, 3] True
{'a': ['apple', 'avocado'], 'b': ['banana']}
deque([0, 1, 2])
['b', 'a', 'c'] 0 {'b': 1, 'a': 9, 'c': 3}
{1: 'bool'}
TypeError: unhashable type: 'list'`
          },
          tips: [
            "`{}` is an empty **dict**; an empty set is `set()`.",
            "Don't mutate a dict or set while iterating over it: you get `RuntimeError: dictionary changed size during iteration`. Iterate over `list(d)` instead."
          ],
          qa: [
            ["Difference between a list and a tuple?", "A **list** is mutable and meant for a variable number of similar items. A **tuple** is immutable and meant for fixed-size records (like a row or coordinates).\nTuples are hashable if their contents are, so they can be dict keys or set members. They use slightly less memory and CPython can cache constant tuples."],
            ["Why is `x in some_set` faster than `x in some_list`?", "A set is a **hash table**: Python hashes `x`, jumps to the slot and compares only a few candidates, which is O(1) on average. A list has no index by value, so it compares items one by one, O(n)."],
            ["How would you implement a queue or a LRU cache in Python?", "Queue: `collections.deque` with `append` and `popleft` (both O(1)); `queue.Queue` if threads share it; `asyncio.Queue` for coroutines.\nLRU: `functools.lru_cache` for function results, or an `OrderedDict` where `get` calls `move_to_end(key)` and `put` calls `popitem(last=False)` when over capacity."],
          ],
          hood: {
            impl: "Since 3.6 a CPython dict is a **compact dict**: a small sparse index table plus a dense, insertion-ordered entries array. Sets use a plain open-addressing table without the ordered array.",
            diagram: `d = {'b': 1, 'a': 2, 'c': 3}

 indices (sparse, 8 slots)        entries (dense, in insertion order)
 ┌───┬───┬───┬───┬───┬───┬───┬───┐  ┌───┬──────────┬─────┬───────┐
 │ - │ 2 │ - │ 0 │ - │ - │ 1 │ - │  │ # │ hash     │ key │ value │
 └───┴─┬─┴───┴─┬─┴───┴───┴─┬─┴───┘  ├───┼──────────┼─────┼───────┤
       │       └───────────┼──────► │ 0 │ h('b')   │ 'b' │ 1     │
       │                   └──────► │ 1 │ h('a')   │ 'a' │ 2     │
       └──────────────────────────► │ 2 │ h('c')   │ 'c' │ 3     │
                                    └───┴──────────┴─────┴───────┘
 slot = hash & (size - 1); on collision probe with a perturbed sequence`,
            points: [
              "Lookup: hash the key, find a slot in `indices`, follow it to `entries`, then compare **hash first, then `==`**. That is why `__hash__` and `__eq__` must agree.",
              "Collisions use **open addressing** (probe other slots), not linked lists. The table grows when about 2/3 full, so inserts are amortized O(1).",
              "Iteration walks the dense entries array, which is why order is insertion order and iteration is fast.",
              "String hashes are randomized per process (`PYTHONHASHSEED`) to stop hash-flooding attacks, so never persist `hash()` values."
            ]
          }
        }
      ]
    },
    {
      g: "Functions, scope & decorators",
      items: [
        {
          id: "args-defaults", t: "Arguments: *args, **kwargs & the mutable default trap", level: "basic",
          tldr: "Parameters go: positional-only `/`, normal, `*args`, keyword-only, `**kwargs` — and defaults are evaluated once.",
          points: [
            "Order in a signature: `def f(pos_only, /, normal, *args, kw_only, **kwargs)`. A bare `*` forces the following parameters to be keyword-only.",
            "`*args` collects extra positional arguments into a **tuple**; `**kwargs` collects extra keyword arguments into a **dict**.",
            "At the call site, `*iterable` unpacks into positional arguments and `**mapping` into keyword arguments.",
            "Positional-only parameters (`/`, 3.8+) let you rename them later without breaking callers; many built-ins like `len(obj, /)` use them.",
            "**Default values are evaluated once, when `def` runs**, and stored in `func.__defaults__`. A mutable default (`[]`, `{}`) is therefore shared between calls.",
            "Fix: default to `None` (or a private sentinel object) and create the new object inside the function."
          ],
          code: {
            src: `def f(a, b=2, *args, c, d=4, **kwargs):
    print(a, b, args, c, d, kwargs)

f(1, c=3)
f(1, 5, 6, 7, c=8, e=9)

def pos_only(x, y, /, z):
    return x + y + z
print(pos_only(1, 2, z=3))

nums = [1, 2, 3]
opts = {"sep": "-"}
print(*nums, **opts)

def append_bad(item, bucket=[]):
    bucket.append(item)
    return bucket

def append_good(item, bucket=None):
    if bucket is None:
        bucket = []
    bucket.append(item)
    return bucket

print(append_bad(1), append_bad(2))
print(append_good(1), append_good(2))
print(append_bad.__defaults__)`,
            out: `1 2 () 3 4 {}
1 5 (6, 7) 8 4 {'e': 9}
6
1-2-3
[1, 2] [1, 2]
[1] [2]
([1, 2],)`
          },
          tips: [
            "The same trap hits `def log(ts=datetime.now())`: the timestamp is frozen at import time.",
            "When `None` is a valid value, use a sentinel: `_MISSING = object()` and test `if arg is _MISSING`."
          ],
          qa: [
            ["What are `*args` and `**kwargs`?", "`*args` gathers any extra **positional** arguments into a tuple, and `**kwargs` gathers extra **keyword** arguments into a dict. The names are convention; the stars matter.\nThey are used for flexible APIs and, very often, in decorators and wrappers that forward all arguments: `func(*args, **kwargs)`."],
            ["Explain the mutable default argument problem.", "Defaults are evaluated **once, at function definition time**. A default `[]` is one list object stored on the function, so every call that doesn't pass the argument appends to the same list and the data leaks between calls.\nThe fix is `def f(x=None): if x is None: x = []`."],
            ["What do `/` and a bare `*` mean in a signature?", "Parameters before `/` are **positional-only**: callers can't pass them by name. Parameters after `*` (or after `*args`) are **keyword-only**: callers must name them, e.g. `sorted(items, key=..., reverse=True)`.\nTogether they let library authors control their public API."]
          ]
        },
        {
          id: "scope-closures", t: "LEGB scope, closures, global & nonlocal", level: "mid",
          tldr: "Names resolve Local → Enclosing → Global → Built-in, decided at compile time by where you assign.",
          points: [
            "**LEGB**: a name is searched in the Local function scope, then Enclosing function scopes, then the module's Global scope, then `builtins`.",
            "Scope is decided **at compile time**: if a function assigns to a name anywhere in its body, that name is local everywhere in the function. Reading it before the assignment raises `UnboundLocalError`.",
            "`global name` rebinds a module-level name; `nonlocal name` rebinds a name in the nearest enclosing function. Neither is needed just to **mutate** an object.",
            "A **closure** is an inner function that remembers variables from its enclosing scope, stored in **cells** (`fn.__closure__`). Each call of the outer function creates fresh cells.",
            "Closures bind **late**: they look up the variable when called, not when created. Lambdas built in a loop all see the loop variable's final value.",
            "Classes do not create an enclosing scope for their methods: inside a method, use `self.x` or `ClassName.x`, not bare `x`."
          ],
          code: {
            src: `x = "global"

def outer():
    x = "enclosing"
    def inner():
        print(x)                # L (miss) -> E (found)
    inner()
outer()

def make_counter():
    count = 0
    def inc():
        nonlocal count
        count += 1
        return count
    return inc

c1, c2 = make_counter(), make_counter()
print(c1(), c1(), c2())
print(c1.__closure__[0].cell_contents)

total = 10
def oops():
    total += 1                  # assignment makes 'total' local
try:
    oops()
except UnboundLocalError:
    print("UnboundLocalError")

fns = [lambda: i for i in range(3)]
print([f() for f in fns])       # late binding: all see i == 2
fns = [lambda i=i: i for i in range(3)]
print([f() for f in fns])       # default arg captures the value now`,
            out: `enclosing
1 2 1
2
UnboundLocalError
[2, 2, 2]
[0, 1, 2]`
          },
          tips: [
            "Comprehensions have their own scope in Python 3, so the loop variable does not leak. A plain `for` loop variable **does** stay defined after the loop.",
            "Heavy use of `global` is a design smell; pass values in and return results, or keep state in an object."
          ],
          qa: [
            ["What is the LEGB rule?", "It is the order Python uses to resolve a name: **Local**, **Enclosing** (outer functions), **Global** (module) and **Built-in**. The first match wins; if nothing matches you get `NameError`.\nAssignment decides scope: assigning inside a function makes the name local unless you declare it `global` or `nonlocal`."],
            ["Difference between `global` and `nonlocal`?", "`global x` makes assignments to `x` target the **module** namespace. `nonlocal x` targets the nearest **enclosing function** scope and is how closures update captured counters or flags.\nYou only need them to **rebind** the name; calling `lst.append()` on an outer list needs neither."],
            ["What is a closure and where is it used?", "A **closure** is a function that keeps access to variables of the scope where it was defined, even after that scope has returned. Python stores those variables in cell objects in `__closure__`.\nUses: decorators, factory functions, callbacks with configuration, and lightweight private state (counters, memo caches)."],
            ["Why does `[lambda: i for i in range(3)]` return 2, 2, 2?", "Closures are **late binding**: each lambda refers to the variable `i`, not its value at creation time. When they run, the loop has finished and `i` is 2.\nFix it by binding the current value: `lambda i=i: i` or `functools.partial`."]
          ]
        },
        {
          id: "decorators", t: "Decorators (with arguments, functools.wraps)", level: "mid",
          tldr: "`@deco` above `def f` is just `f = deco(f)`: a function that wraps another to add behaviour.",
          points: [
            "`@deco` is syntactic sugar for `f = deco(f)`. The decorator runs **once, at definition time**; the wrapper runs on every call.",
            "A typical wrapper takes `*args, **kwargs`, does something before/after, calls the original and returns its result.",
            "**Decorator with arguments** = a factory: `@retry(times=3)` calls `retry(times=3)`, which returns the real decorator. That gives three nested levels.",
            "`functools.wraps(func)` copies `__name__`, `__doc__`, `__module__`, `__qualname__`, `__dict__` and sets `__wrapped__`. Without it, logs, docs and introspection show `wrapper`.",
            "Stacked decorators apply **bottom-up** (the one nearest `def` wraps first) and run **top-down** at call time.",
            "Built-in decorators you should know: `@property`, `@classmethod`, `@staticmethod`, `@functools.lru_cache` / `@functools.cache` (3.9), `@dataclass`, `@contextmanager`, `@functools.singledispatch`."
          ],
          code: [
            {
              title: "Plain, parameterised and stacked decorators",
              src: `import functools

def log_calls(func):
    @functools.wraps(func)
    def wrapper(*args, **kwargs):
        print(f"-> {func.__name__}{args}")
        result = func(*args, **kwargs)
        print(f"<- {result}")
        return result
    return wrapper

def repeat(times):                    # factory: takes the arguments
    def decorator(func):              # the real decorator
        @functools.wraps(func)
        def wrapper(*args, **kwargs):
            return [func(*args, **kwargs) for _ in range(times)]
        return wrapper
    return decorator

@log_calls
def add(a, b):
    """Add two numbers."""
    return a + b

@repeat(times=3)
def ping():
    return "pong"

add(2, 3)
print(add.__name__, "|", add.__doc__)
print(ping())
print(add.__wrapped__(1, 1))          # original, undecorated

def bold(f): return lambda: "<b>" + f() + "</b>"
def italic(f): return lambda: "<i>" + f() + "</i>"

@bold
@italic                               # applied first
def hi(): return "hi"
print(hi())`,
              out: `-> add(2, 3)
<- 5
add | Add two numbers.
['pong', 'pong', 'pong']
2
<b><i>hi</i></b>`
            },
            {
              title: "Caching and a class-based decorator",
              src: `import functools

@functools.lru_cache(maxsize=None)
def fib(n):
    return n if n < 2 else fib(n - 1) + fib(n - 2)

print(fib(80), fib.cache_info().misses)

class CountCalls:
    def __init__(self, func):
        functools.update_wrapper(self, func)
        self.func = func
        self.calls = 0
    def __call__(self, *args, **kwargs):
        self.calls += 1
        return self.func(*args, **kwargs)

@CountCalls
def greet(name):
    return "hi " + name

greet("ana"); greet("bo")
print(greet.calls, greet.__name__)`,
              out: `23416728348467685 81
2 greet`
            }
          ],
          tips: [
            "`lru_cache` needs **hashable** arguments, and on methods it keeps `self` alive (a memory leak risk). Prefer `functools.cached_property` for per-instance caching.",
            "A decorator that forgets `return result` silently turns every call into `None`."
          ],
          qa: [
            ["What is a decorator and how does it work?", "A **decorator** is a callable that takes a function (or class) and returns a replacement, usually a wrapper that adds behaviour around the original call. `@deco` over `def f` means `f = deco(f)`.\nIt works because functions are first-class objects and closures let the wrapper remember the original function."],
            ["How do you write a decorator that takes arguments?", "Add one more level: an outer **factory** takes the arguments and returns the actual decorator, which takes the function and returns the wrapper. `@retry(3)` first calls `retry(3)`, then applies the result to the function."],
            ["Why use `functools.wraps`?", "Without it, the decorated function's `__name__`, `__doc__` and signature become the wrapper's. That breaks logging, debugging, documentation tools and frameworks that look up functions by name. `wraps` copies the metadata and adds `__wrapped__`, so `inspect.signature` and tests can reach the original."],
            ["In which order do stacked decorators run?", "They are **applied bottom-up**: `@a @b def f` becomes `a(b(f))`. At call time the outer wrapper (`a`) runs first and calls into `b`'s wrapper, which calls `f`.\nSo put an auth check above a caching decorator if unauthorised calls must never reach the cache."],
          ]
        },
        {
          id: "iterators-generators", t: "Iterators, generators, yield & comprehensions", level: "mid",
          tldr: "An iterator hands out items one at a time; a generator is the easy way to write one, and comprehensions are the concise way to build collections.",
          points: [
            "**Iterable**: has `__iter__` returning an iterator (list, dict, str, file). **Iterator**: has `__next__` and `__iter__` returning itself; raises `StopIteration` when done. `for` calls `iter()` then `next()` until `StopIteration`.",
            "Iterators are **single-use**; iterables can usually be iterated many times because each `iter()` gives a fresh iterator.",
            "A function containing `yield` is a **generator function**. Calling it returns a generator object; the body runs only on `next()` and pauses at each `yield`, keeping local state.",
            "`yield from sub` delegates to a sub-iterator (and forwards `send`/`throw`). `gen.send(v)` resumes the generator and makes `yield` evaluate to `v`.",
            "Comprehensions: list `[...]`, set `{...}`, dict `{k: v ...}`, and generator expressions `(...)`. Generator expressions are **lazy** and use constant memory.",
            "`itertools` gives lazy building blocks: `chain`, `islice`, `groupby`, `count`, `cycle`, `product`, `accumulate`, `tee`."
          ],
          code: [
            {
              title: "Iterator protocol and generators",
              src: `class Countdown:
    def __init__(self, start):
        self.current = start
    def __iter__(self):
        return self
    def __next__(self):
        if self.current <= 0:
            raise StopIteration
        self.current -= 1
        return self.current + 1

print(list(Countdown(3)))

def countdown(n):
    while n > 0:
        yield n
        n -= 1

gen = countdown(2)
print(next(gen), next(gen), next(gen, "done"))

it = iter([1, 2, 3])
print(list(it), list(it))       # iterators are single-use

def chain(*iterables):
    for sub in iterables:
        yield from sub
print(list(chain("ab", [1, 2])))

def averager():
    total = count = 0
    avg = None
    while True:
        value = yield avg
        total += value
        count += 1
        avg = total / count

acc = averager()
next(acc)                       # prime: run to the first yield
print(acc.send(10), acc.send(20))`,
              out: `[3, 2, 1]
2 1 done
[1, 2, 3] []
['a', 'b', 1, 2]
10.0 15.0`
            },
            {
              title: "Comprehensions vs generator expressions",
              src: `import sys

squares = [n * n for n in range(6) if n % 2 == 0]
pairs = [(x, y) for x in "ab" for y in (1, 2)]
index = {word: len(word) for word in ["hi", "hello"]}
unique = {c.lower() for c in "AaBb"}
print(squares, pairs)
print(index, sorted(unique))

lazy = (n * n for n in range(1_000_000))
eager = [n * n for n in range(1_000_000)]
print(sys.getsizeof(lazy) < 1000, sys.getsizeof(eager) > 1_000_000)
print(sum(n * n for n in range(4)))

matrix = [[1, 2, 3], [4, 5, 6]]
print([list(row) for row in zip(*matrix)])
print([x for row in matrix for x in row])`,
              out: `[0, 4, 16] [('a', 1), ('a', 2), ('b', 1), ('b', 2)]
{'hi': 2, 'hello': 5} ['a', 'b']
True True
14
[[1, 4], [2, 5], [3, 6]]
[1, 2, 3, 4, 5, 6]`
            }
          ],
          table: {
            head: ["", "List comprehension", "Generator expression"],
            rows: [
              ["Syntax", "`[f(x) for x in xs]`", "`(f(x) for x in xs)`"],
              ["Evaluation", "Eager: builds everything now", "Lazy: one item per `next()`"],
              ["Memory", "O(n)", "O(1)"],
              ["Reusable", "Yes, iterate many times", "No, single pass"],
              ["Best for", "Small results you index or reuse", "Big/infinite streams, `sum`, `any`, pipelines"]
            ]
          },
          tips: [
            "Don't use a list comprehension only for side effects (`[print(x) for x in xs]`); write a normal loop.",
            "`return value` inside a generator ends it and puts the value on `StopIteration.value` (that's what `yield from` returns)."
          ],
          qa: [
            ["Difference between an iterable and an iterator?", "An **iterable** can produce an iterator via `__iter__` (lists, dicts, strings, files). An **iterator** is the object that actually walks the data: it has `__next__` and returns itself from `__iter__`.\nYou can loop over a list many times, but an iterator is exhausted after one pass."],
            ["What is a generator and why use one?", "A **generator** is a function that uses `yield`. Calling it returns an iterator whose body runs lazily, pausing at each `yield` and keeping its local state.\nBenefits: **constant memory** for big or infinite sequences (reading a huge file line by line), simple pipelines, and cleaner code than writing a class with `__next__`."],
            ["What does `yield from` do?", "It **delegates** to another iterable or generator: it yields every item from it, passes `send()` and `throw()` through, and evaluates to the sub-generator's return value. It replaces a manual `for x in sub: yield x` loop and was the basis of the old coroutine style before `async`/`await`."],
            ["How do you process a 50 GB log file in Python?", "Stream it: iterate the file object line by line (`for line in f`) and chain **generators** (parse → filter → aggregate) so only one line is in memory at a time. Use `itertools.islice` for batches, and `collections.Counter` or a dict for aggregates. For CPU-heavy parsing, split the file into byte ranges and use `multiprocessing`."]
          ]
        }
      ]
    },
    {
      g: "Errors & resources",
      items: [
        {
          id: "exceptions", t: "Exceptions: try/except/else/finally, custom errors, chaining", level: "basic",
          tldr: "Catch specific exceptions, put the happy path in `else`, cleanup in `finally`, and chain with `raise ... from`.",
          points: [
            "`try` → `except` (handles matching errors, first match wins) → `else` (runs only if no exception) → `finally` (always runs, even on `return` or `break`).",
            "Hierarchy: `BaseException` → `Exception` → most errors. `KeyboardInterrupt`, `SystemExit` and `GeneratorExit` inherit from `BaseException` directly, so `except Exception` does not catch them.",
            "Custom exceptions subclass `Exception` (often a base `AppError` for your package). Add fields for context.",
            "`raise NewError(...) from err` sets `__cause__` (explicit chain). Raising inside an `except` without `from` sets `__context__` (implicit). `from None` hides the chain.",
            "**EAFP** (\"easier to ask forgiveness than permission\": try and catch) is the Pythonic style; **LBYL** (check first) can race with other threads or processes.",
            "3.11 added **exception groups** and `except*` for raising/handling several errors at once (used by `asyncio.TaskGroup`), plus `err.add_note()`."
          ],
          code: [
            {
              title: "Flow, custom errors and chaining",
              src: `class InsufficientFunds(Exception):
    def __init__(self, needed):
        super().__init__(f"need {needed} more")
        self.needed = needed

def withdraw(balance, amount):
    if amount > balance:
        raise InsufficientFunds(amount - balance)
    return balance - amount

for amt in (30, 80):
    try:
        left = withdraw(50, amt)
    except InsufficientFunds as e:
        print("error:", e, e.needed)
    else:
        print("ok, left", left)
    finally:
        print("audit", amt)

def load(cfg):
    try:
        return int(cfg["port"])
    except (KeyError, ValueError) as e:
        raise RuntimeError("bad config") from e

try:
    load({"port": "abc"})
except RuntimeError as e:
    print(e, "<-", type(e.__cause__).__name__)

def f():
    try:
        return "try"
    finally:
        print("finally runs first")
print(f())
print(issubclass(KeyError, LookupError), issubclass(KeyboardInterrupt, Exception))`,
              out: `ok, left 20
audit 30
error: need 30 more 30
audit 80
bad config <- ValueError
finally runs first
try
True False`
            },
            {
              title: "Exception groups (Python 3.11+)",
              src: `def validate(user):
    errors = []
    if not user.get("email"):
        errors.append(ValueError("email missing"))
    if user.get("age", 0) < 0:
        errors.append(ValueError("age negative"))
    if errors:
        raise ExceptionGroup("invalid user", errors)

try:
    validate({"age": -1})
except* ValueError as group:          # handles every ValueError in the group
    for err in group.exceptions:
        print("bad:", err)`
            }
          ],
          tips: [
            "Never write a bare `except:` — it also catches `KeyboardInterrupt` and `SystemExit`. Catch the narrowest type you can handle.",
            "Use `raise` (no argument) inside `except` to re-raise and keep the original traceback; log with `logger.exception(...)` to include it."
          ],
          qa: [
            ["What is the purpose of `else` and `finally` in try statements?", "`else` runs **only when no exception was raised** in `try`. Putting follow-up code there keeps the `try` block small, so you don't accidentally catch errors from it.\n`finally` runs **no matter what** (success, exception, `return`, `break`) and is for cleanup like closing files or releasing locks."],
            ["Difference between `Exception` and `BaseException`?", "`BaseException` is the root. `Exception` is the base for normal errors your code should handle. `KeyboardInterrupt`, `SystemExit` and `GeneratorExit` derive from `BaseException` only, so `except Exception` lets Ctrl-C and `sys.exit()` work. A bare `except:` catches them too, which is why it is discouraged."],
            ["What does `raise ... from ...` do?", "It **chains** exceptions: the new exception's `__cause__` points to the original, and the traceback shows \"The above exception was the direct cause of...\". Use it when translating low-level errors (KeyError) into domain errors (ConfigError) without losing the root cause. `from None` suppresses the chain."],
            ["EAFP vs LBYL?", "**EAFP**: just do it and catch the exception (`try: v = d[k] except KeyError`). **LBYL**: check first (`if k in d`). EAFP is idiomatic in Python, often faster when failures are rare, and avoids race conditions such as a file being deleted between `os.path.exists` and `open`."]
          ]
        },
        {
          id: "context-managers", t: "Context managers & the with statement", level: "mid",
          tldr: "`with` guarantees setup and teardown: `__enter__` on the way in, `__exit__` on the way out, even on errors.",
          points: [
            "`with expr as x:` calls `expr.__enter__()` and binds its return value to `x`. On exit it calls `__exit__(exc_type, exc, tb)` — with `None`s if no exception.",
            "If `__exit__` returns a **truthy** value, the exception is **suppressed**. Return `False`/`None` to let it propagate.",
            "`@contextlib.contextmanager` turns a generator into a context manager: code before `yield` is setup, after it is teardown. Wrap the `yield` in `try/finally` so teardown runs on errors.",
            "Common ones: files, `threading.Lock`, DB connections/transactions, `decimal.localcontext`, `unittest.mock.patch`, `tempfile.TemporaryDirectory`.",
            "`contextlib` also has `suppress`, `closing`, `nullcontext`, `redirect_stdout`, `ExitStack` (dynamic number of managers) and async versions (`asynccontextmanager`, `async with`).",
            "Multiple managers: `with a() as x, b() as y:`. Parenthesised multi-line form is official from 3.10."
          ],
          code: {
            src: `from contextlib import contextmanager, suppress

class Resource:
    def __init__(self, name):
        self.name = name
    def __enter__(self):
        print("open", self.name)
        return self
    def __exit__(self, exc_type, exc, tb):
        print("close", self.name, "error:", exc_type.__name__ if exc_type else None)
        return False              # don't swallow the exception

with Resource("db") as r:
    print("using", r.name)

try:
    with Resource("file"):
        raise ValueError("boom")
except ValueError as e:
    print("caught", e)

@contextmanager
def tag(name):
    print(f"<{name}>")
    try:
        yield name
    finally:
        print(f"</{name}>")

with tag("p") as t, tag("b"):
    print("text in", t)

with suppress(FileNotFoundError):
    open("/no/such/file")
print("still running")`,
            out: `open db
using db
close db error: None
open file
close file error: ValueError
caught boom
<p>
<b>
text in p
</b>
</p>
still running`
          },
          tips: [
            "Without `try/finally` around `yield`, an exception inside the `with` body skips your teardown code.",
            "Open files with `with open(path, encoding='utf-8') as f:`; relying on garbage collection to close them is not guaranteed on other interpreters like PyPy."
          ],
          qa: [
            ["What is a context manager?", "An object that defines **setup and teardown** around a block via `__enter__` and `__exit__`. The `with` statement guarantees `__exit__` runs even if the block raises, so resources (files, locks, connections, transactions) are always released."],
            ["How can a context manager suppress an exception?", "By returning a **truthy value from `__exit__`**. Python then treats the exception as handled and continues after the `with` block. `contextlib.suppress(SomeError)` is the ready-made version. Most managers return `False` so errors propagate."],
            ["How would you write a timing context manager?", "Use `@contextmanager`: record `time.perf_counter()` before `yield`, and in a `finally` after it compute and log the elapsed time. Or write a class whose `__enter__` stores the start time and returns `self`, and whose `__exit__` stores `self.elapsed`. The class version lets the caller read the result after the block."]
          ]
        }
      ]
    },
    {
      g: "Object-oriented Python",
      items: [
        {
          id: "classes", t: "Classes, attributes, @classmethod, @staticmethod & @property", level: "basic",
          tldr: "Instance methods get `self`, class methods get `cls`, static methods get nothing, and properties look like attributes but run code.",
          points: [
            "`__init__` **initialises** an already-created object; `__new__` actually **creates** it (needed for immutable subclasses and singletons).",
            "**Class attributes** live on the class and are shared; **instance attributes** live in `obj.__dict__`. Lookup checks the instance first, then the class (and its MRO).",
            "Assigning `obj.attr = v` always writes to the instance, so it **shadows** the class attribute rather than changing it. A mutable class attribute (`items = []`) is shared by all instances — a classic bug.",
            "`@classmethod` receives the class: perfect for **alternative constructors** (`from_json`) that also work for subclasses. `@staticmethod` is a plain function grouped in the class.",
            "`@property` gives getter/setter/deleter logic behind attribute syntax, so you can add validation later without changing callers.",
            "Privacy is by convention: `_name` means internal. `__name` triggers **name mangling** to `_ClassName__name` to avoid clashes in subclasses; it isn't real security."
          ],
          table: {
            head: ["Kind", "First argument", "Can access", "Typical use"],
            rows: [
              ["Instance method", "`self`", "Instance and class state", "Normal behaviour"],
              ["`@classmethod`", "`cls`", "Class state; can create instances", "Factories, counters, subclass-aware constructors"],
              ["`@staticmethod`", "none", "Only its arguments", "Helper that belongs with the class logically"],
              ["`@property`", "`self`", "Instance state", "Computed or validated attributes"]
            ]
          },
          code: {
            src: `class Account:
    bank = "PyBank"                  # class attribute: shared
    _count = 0

    def __init__(self, owner, balance=0):
        self.owner = owner           # instance attributes
        self._balance = balance
        Account._count += 1

    @property
    def balance(self):
        return self._balance

    @balance.setter
    def balance(self, value):
        if value < 0:
            raise ValueError("negative balance")
        self._balance = value

    @classmethod
    def from_csv(cls, line):
        owner, amount = line.split(",")
        return cls(owner, int(amount))

    @classmethod
    def count(cls):
        return cls._count

    @staticmethod
    def is_valid_owner(name):
        return name.isalpha()

a = Account("ana", 10)
b = Account.from_csv("bob,25")
b.balance = 40
print(a.balance, b.balance, Account.count())
print(Account.is_valid_owner("bob1"))
try:
    a.balance = -5
except ValueError as e:
    print(e)

a.bank = "Mine"                      # instance attr shadows the class attr
print(a.bank, b.bank, Account.bank)
print(a.__dict__)`,
            out: `10 40 2
False
negative balance
Mine PyBank PyBank
{'owner': 'ana', '_balance': 10, 'bank': 'Mine'}`
          },
          tips: [
            "Inside a property getter, return `self._x`, not `self.x` — the latter calls the property again and recurses forever.",
            "Use `functools.cached_property` for expensive values computed once per instance."
          ],
          qa: [
            ["Difference between `@classmethod` and `@staticmethod`?", "A **classmethod** receives the class (`cls`) as its first argument, so it can read class state and create instances; called on a subclass, `cls` is that subclass. A **staticmethod** receives no implicit argument; it is just a function placed in the class namespace.\nUse classmethods for alternative constructors, staticmethods for related helpers."],
            ["Difference between `__new__` and `__init__`?", "`__new__` is a static method that **creates and returns** the instance; `__init__` **initialises** the instance after it exists and must return `None`.\nYou override `__new__` when subclassing immutable types (`int`, `str`, `tuple`), implementing singletons or caching instances, or in metaclasses."],
            ["Does Python have private members?", "Not enforced ones. `_x` is a convention meaning \"internal, don't touch\". `__x` is **name-mangled** to `_Class__x`, which avoids accidental overrides in subclasses but can still be accessed. Python relies on \"we are all consenting adults\"."]
          ]
        },
        {
          id: "dunder", t: "Dunder methods & the data model", level: "mid",
          tldr: "Special `__methods__` let your objects plug into built-in syntax: printing, comparison, arithmetic, `len`, `in`, iteration and calls.",
          points: [
            "`__repr__` is the unambiguous developer view (used by the REPL and containers); `__str__` is the friendly view used by `print` and `str()`. If only `__repr__` exists, `str()` falls back to it.",
            "`__eq__` and `__hash__` go together: defining `__eq__` sets `__hash__` to `None` (unhashable) unless you define it. Equal objects must have equal hashes; hash only immutable fields.",
            "Return `NotImplemented` (not `False`) from binary methods for unknown types so Python can try the reflected method (`__radd__`, the other side's `__eq__`).",
            "Container protocol: `__len__`, `__getitem__`, `__setitem__`, `__contains__`, `__iter__`. `__bool__` (or `__len__`) controls truthiness.",
            "`__call__` makes instances callable; `__enter__`/`__exit__` make context managers; `__getattr__` runs only for **missing** attributes while `__getattribute__` runs for **all**.",
            "`functools.total_ordering` fills in the remaining comparisons from `__eq__` plus one of `__lt__`/`__le__`/`__gt__`/`__ge__`."
          ],
          code: {
            src: `import functools

@functools.total_ordering
class Money:
    def __init__(self, amount, cur="USD"):
        self.amount, self.cur = amount, cur
    def __repr__(self):
        return f"Money({self.amount!r}, {self.cur!r})"
    def __str__(self):
        return f"{self.amount} {self.cur}"
    def __eq__(self, other):
        if not isinstance(other, Money):
            return NotImplemented
        return (self.amount, self.cur) == (other.amount, other.cur)
    def __hash__(self):
        return hash((self.amount, self.cur))
    def __lt__(self, other):
        return self.amount < other.amount
    def __add__(self, other):
        return Money(self.amount + other.amount, self.cur)
    def __radd__(self, other):           # lets sum() start from 0
        return self if other == 0 else self + other
    def __bool__(self):
        return self.amount != 0

class Basket:
    def __init__(self, *items): self.items = list(items)
    def __len__(self): return len(self.items)
    def __getitem__(self, i): return self.items[i]
    def __contains__(self, x): return x in self.items
    def __call__(self): return sum(self.items)

m = Money(5)
print(m, repr(m), [m])
print(m == Money(5), m >= Money(3), len({m, Money(5)}))
b = Basket(Money(1), Money(2))
print(len(b), b[0], Money(2) in b, b())
print(bool(Money(0)), [str(x) for x in b])   # iteration falls back to __getitem__`,
            out: `5 USD Money(5, 'USD') [Money(5, 'USD')]
True True 1
2 1 USD True 3 USD
False ['1 USD', '2 USD']`
          },
          tips: [
            "Containers print their items with `repr`, which is why `[m]` shows `Money(5, 'USD')` and not `5 USD`.",
            "A mutable object used as a dict key, then mutated, becomes \"lost\" in the dict because its hash changed."
          ],
          qa: [
            ["Difference between `__str__` and `__repr__`?", "`__repr__` should be **unambiguous**, ideally valid code that recreates the object; it's used in the REPL, logs, debuggers and inside containers. `__str__` is the **readable** form for end users, used by `print()` and f-strings.\nAlways implement `__repr__`; add `__str__` only when you need a different user-facing form."],
            ["If you override `__eq__`, what else must you think about?", "**`__hash__`**. Defining `__eq__` alone makes instances unhashable (Python sets `__hash__ = None`), so they can't go in sets or be dict keys. If the object is immutable, define `__hash__` from the same fields used in `__eq__`; if it's mutable, leave it unhashable."],
            ["Difference between `__getattr__` and `__getattribute__`?", "`__getattribute__` is called for **every** attribute access and is easy to break (use `super().__getattribute__` inside it to avoid recursion). `__getattr__` is called **only when normal lookup fails**, which makes it the safe hook for proxies, lazy attributes and delegation."]
          ]
        },
        {
          id: "inheritance-mro", t: "Inheritance, MRO, super() & abstract classes", level: "adv",
          tldr: "Python supports multiple inheritance; C3 linearization gives one consistent lookup order and `super()` follows it.",
          points: [
            "Attribute lookup walks the **Method Resolution Order**: `Cls.__mro__` / `Cls.mro()`. Every class ultimately ends in `object`.",
            "The MRO is computed with **C3 linearization**: children come before parents, and the left-to-right order of bases is kept. If no such order exists, class creation fails with `TypeError`.",
            "`super()` returns a proxy for the **next class after the current one in the MRO of `type(self)`**, not simply the parent. In a diamond, `A`'s `super()` may call `B`.",
            "**Cooperative** multiple inheritance: every class in the chain calls `super().method(**kwargs)` so each one runs exactly once.",
            "**Mixins** are small classes adding one capability (`JsonMixin`, `LoggingMixin`); list them before the main base.",
            "`abc.ABC` + `@abstractmethod` creates an abstract base class: you can't instantiate it until all abstract methods are overridden. For structural (duck) typing without inheritance, use `typing.Protocol`."
          ],
          code: {
            src: `from abc import ABC, abstractmethod

class Base:
    def hello(self):
        return ["Base"]

class A(Base):
    def hello(self):
        return ["A"] + super().hello()

class B(Base):
    def hello(self):
        return ["B"] + super().hello()

class C(A, B):
    def hello(self):
        return ["C"] + super().hello()

print([k.__name__ for k in C.__mro__])
print(C().hello())                    # A's super() goes to B, not Base

class Shape(ABC):
    @abstractmethod
    def area(self): ...
    def describe(self):
        return f"{type(self).__name__} with area {self.area()}"

class Square(Shape):
    def __init__(self, side): self.side = side
    def area(self): return self.side ** 2

print(Square(3).describe())
try:
    Shape()
except TypeError as e:
    print("TypeError:", e)
print(isinstance(Square(1), Shape), issubclass(bool, int))

try:
    class Bad(A, Base, B): pass       # Base before B breaks C3
except TypeError as e:
    print("TypeError:", e)`,
            out: `['C', 'A', 'B', 'Base', 'object']
['C', 'A', 'B', 'Base']
Square with area 9
TypeError: Can't instantiate abstract class Shape with abstract method area
True True
TypeError: Cannot create a consistent method resolution
order (MRO) for bases Base, B`
          },
          tips: [
            "In Python 3, `super()` with no arguments works inside methods thanks to the compiler-provided `__class__` cell; `super(C, self)` is the old form.",
            "Prefer **composition** over deep inheritance trees; use inheritance for true \"is-a\" relationships and mixins for small shared behaviour."
          ],
          qa: [
            ["What is MRO and how is it computed?", "The **Method Resolution Order** is the list of classes Python searches for an attribute. Python 3 computes it with **C3 linearization**: it merges the parents' MROs so that a class always appears before its parents and the order of bases in the class statement is respected. Inspect it with `Cls.__mro__`."],
            ["How does `super()` work with multiple inheritance?", "`super()` finds the class **after the current one in the instance's MRO** and delegates to it. In a diamond `C(A, B)` with both inheriting `Base`, `A.hello`'s `super()` calls `B.hello`, and only then `Base`. That makes each method run once — as long as every class cooperates by calling `super()`."],
            ["Abstract base class vs Protocol?", "An **ABC** (`abc.ABC` + `@abstractmethod`) is **nominal**: classes must inherit from it, and instantiation fails if abstract methods are missing. A **`typing.Protocol`** is **structural**: any class with matching methods satisfies it for the type checker, with no inheritance — Python's formal duck typing.\nUse ABCs when you want runtime enforcement and shared code; Protocols for loose coupling."],
            ["When would class creation fail because of the MRO?", "When the requested base order is inconsistent, e.g. `class Bad(A, Base, B)` where `A` and `B` both inherit `Base`: `Base` must come after `B` (it's B's parent) but you listed it before `B`. C3 can't satisfy both rules, so Python raises `TypeError: Cannot create a consistent method resolution order`."]
          ],
          hood: {
            impl: "C3 builds `L(C) = C + merge(L(A), L(B), [A, B])`: repeatedly take the first head that does not appear in the tail of any other list.",
            diagram: `              object
                ▲
              Base
             ▲    ▲
             │    │
             A    B
             ▲    ▲
             └─C──┘        class C(A, B)

L(A) = [A, Base, object]      L(B) = [B, Base, object]
L(C) = C + merge([A, Base, object], [B, Base, object], [A, B])
     = C, A        (A is not in any tail)
     = C, A, B     (Base is in the tail of [B, Base, ...], skip it)
     = C, A, B, Base, object`,
            points: [
              "The result is stored in `C.__mro__` once, at class creation, so lookups don't recompute it.",
              "CPython also caches method lookups per type (a type attribute cache), invalidated when a class in the MRO changes.",
              "`super()` is really `super(C, self)`: it searches `type(self).__mro__` starting **after** `C`."
            ]
          }
        },
        {
          id: "dataclasses-slots", t: "dataclasses, NamedTuple, Enum & __slots__", level: "mid",
          tldr: "Let the standard library write boilerplate: `@dataclass` for records, `NamedTuple` for immutable tuples, `Enum` for constants, `__slots__` for memory.",
          points: [
            "`@dataclass` generates `__init__`, `__repr__` and `__eq__` from type-annotated fields. Options: `order=True` (comparisons), `frozen=True` (immutable + hashable). 3.10 added `slots=True` and `kw_only=True`.",
            "Mutable defaults must use `field(default_factory=list)`; a plain `= []` raises `ValueError` at class creation (dataclasses protect you from the shared-default bug).",
            "`__post_init__` runs after the generated `__init__` for validation or derived fields. `dataclasses.asdict`/`replace` help with conversion and copies.",
            "`typing.NamedTuple` is an immutable tuple subclass with named fields: lightweight, hashable, unpackable.",
            "`Enum` gives named, unique, comparable-by-identity constants; members are singletons (`Color.RED is Color['RED']`). Use `IntEnum`/`StrEnum` (3.11) when they must act like ints/strings.",
            "`__slots__ = ('x', 'y')` replaces the per-instance `__dict__` with fixed slots: **less memory and slightly faster attribute access**, but no new attributes at runtime and no `__dict__` unless listed."
          ],
          table: {
            head: ["", "`@dataclass`", "`NamedTuple`", "dict", "class with `__slots__`"],
            rows: [
              ["Mutable", "Yes (or `frozen=True`)", "No", "Yes", "Yes"],
              ["Hashable", "If `frozen=True` (or `eq=False`)", "Yes", "No", "By identity"],
              ["Memory", "Has `__dict__` (slots opt-in)", "Small (tuple)", "Large", "Small"],
              ["Typed fields / IDE help", "Yes", "Yes", "Only via `TypedDict`", "Manual"],
              ["Validation", "Manual in `__post_init__`", "No", "No", "Manual"]
            ]
          },
          code: {
            src: `from dataclasses import dataclass, field, asdict
from typing import List, NamedTuple
from enum import Enum

@dataclass(order=True)
class Task:
    priority: int
    name: str = field(compare=False)
    tags: List[str] = field(default_factory=list, compare=False)

t1 = Task(2, "deploy")
t2 = Task(1, "test", ["ci"])
print(t1)
print(sorted([t1, t2])[0].name, t1 == Task(2, "other"))
print(asdict(t2))

@dataclass(frozen=True)
class Point:
    x: int
    y: int

p = Point(1, 2)
try:
    p.x = 5
except Exception as e:
    print(type(e).__name__)
print(hash(p) == hash(Point(1, 2)))

class Pair(NamedTuple):
    a: int
    b: int
print(Pair(1, 2)._replace(b=9), Pair(1, 2)[0])

class Color(Enum):
    RED = 1
    GREEN = 2
print(Color.RED, Color(2).name, Color.RED is Color["RED"])

class Slotted:
    __slots__ = ("x", "y")
    def __init__(self):
        self.x, self.y = 1, 2

s = Slotted()
try:
    s.z = 3
except AttributeError:
    print("AttributeError")
print(hasattr(s, "__dict__"))`,
            out: `Task(priority=2, name='deploy', tags=[])
test True
{'priority': 1, 'name': 'test', 'tags': ['ci']}
FrozenInstanceError
True
Pair(a=1, b=9) 1
Color.RED GREEN True
AttributeError
False`
          },
          tips: [
            "`frozen=True` is shallow: a frozen dataclass holding a list can still have that list mutated.",
            "For validation and parsing of external data (JSON, env vars), teams usually reach for **Pydantic** rather than plain dataclasses."
          ],
          qa: [
            ["What does `@dataclass` generate and when would you use it?", "From annotated class fields it generates **`__init__`, `__repr__` and `__eq__`**, and optionally ordering methods, `__hash__` (with `frozen=True`) and `__slots__` (3.10+). Use it for classes that mainly hold data — DTOs, config objects, value objects — to remove boilerplate and bugs."],
            ["What are `__slots__` and their trade-offs?", "`__slots__` declares a fixed set of attributes, so instances store them in a compact array instead of a per-instance `__dict__`. You save significant memory when creating millions of objects and get slightly faster access.\nTrade-offs: you can't add new attributes, multiple inheritance with non-empty slots in several bases fails, and some tools expect `__dict__`."],
            ["dataclass vs NamedTuple vs Pydantic model?", "**NamedTuple**: immutable, a real tuple (index, unpack), very light. **dataclass**: a normal class, mutable by default, extensible with methods, no runtime type validation. **Pydantic**: third-party, validates and converts input at runtime and serialises to JSON — best at API boundaries."]
          ]
        }
      ]
    },
    {
      g: "Concurrency & runtime internals",
      items: [
        {
          id: "gil-concurrency", t: "GIL: threading vs multiprocessing vs asyncio", level: "adv",
          tldr: "The GIL lets one thread run Python bytecode at a time: threads for I/O, processes for CPU, asyncio for huge numbers of I/O waits.",
          points: [
            "The **Global Interpreter Lock** is a mutex in (standard) CPython that only one thread can hold while executing bytecode. It keeps reference counting and interpreter internals simple and fast for single-threaded code.",
            "Threads release the GIL during **blocking I/O** and inside many C extensions (NumPy, hashlib, zlib), so threads still speed up I/O-bound work. CPU-bound pure-Python threads take turns (switch interval ~5 ms) and don't run in parallel.",
            "The GIL does **not** make your code thread-safe: `counter += 1` is several bytecodes, so updates can be lost. Use `Lock`, `queue.Queue` or other synchronisation.",
            "**multiprocessing** / `ProcessPoolExecutor`: separate processes, each with its own interpreter and GIL → true CPU parallelism. Costs: process start-up, pickling arguments and results, more memory.",
            "**asyncio**: one thread, an event loop and cooperative coroutines. Scales to thousands of concurrent sockets with low overhead, but any blocking call freezes everything.",
            "**Free-threaded CPython** (PEP 703): experimental build in 3.13 (`python3.13t`), officially supported but still optional in 3.14 (PEP 779). It removes the GIL so threads run in parallel, at some single-threaded cost and with C-extension compatibility work. Other interpreters: PyPy and older Jython/IronPython differ."
          ],
          table: {
            title: "Choosing a concurrency model",
            head: ["", "threading", "multiprocessing", "asyncio"],
            rows: [
              ["Parallel CPU work", "No (GIL), yes on free-threaded build", "Yes", "No"],
              ["Best for", "Blocking I/O, existing sync libraries", "CPU-bound work", "Many concurrent network I/O tasks"],
              ["Memory / start cost", "Low", "High (process per worker)", "Very low (coroutine per task)"],
              ["Shared state", "Shared memory → needs locks", "Isolated → pipes, queues, shared memory", "Shared, but switches only at `await`"],
              ["Scheduling", "Pre-emptive (OS)", "Pre-emptive (OS)", "Cooperative (`await`)"],
              ["High-level API", "`ThreadPoolExecutor`", "`ProcessPoolExecutor`, `Pool`", "`gather`, `create_task`, `TaskGroup`"]
            ]
          },
          code: {
            src: `import threading
from concurrent.futures import ThreadPoolExecutor, ProcessPoolExecutor

counter = 0
lock = threading.Lock()

def work(n):
    global counter
    for _ in range(n):
        with lock:              # += is read-modify-write, not atomic
            counter += 1

def cpu_task(n):
    return sum(i * i for i in range(n))

if __name__ == "__main__":      # required: child processes re-import this file
    threads = [threading.Thread(target=work, args=(10_000,)) for _ in range(4)]
    for t in threads: t.start()
    for t in threads: t.join()
    print(counter)

    with ThreadPoolExecutor(max_workers=4) as pool:     # I/O-bound
        print(list(pool.map(len, ["a", "bb", "ccc"])))
    with ProcessPoolExecutor(max_workers=2) as pool:    # CPU-bound
        print(list(pool.map(cpu_task, [10, 100])))`,
            out: `40000
[1, 2, 3]
[285, 328350]`
          },
          tips: [
            "On macOS and Windows, `multiprocessing` uses the **spawn** start method, so forgetting the `if __name__ == '__main__'` guard causes recursive process creation errors. Since 3.14 the Linux default also moved away from `fork` (to `forkserver`).",
            "For CPU-heavy numeric work, vectorised NumPy often beats any amount of Python-level parallelism because it runs in C and releases the GIL."
          ],
          qa: [
            ["What is the GIL and why does CPython have it?", "The **Global Interpreter Lock** is a mutex that allows only one thread at a time to execute Python bytecode in a CPython process. It exists because CPython's memory management uses **reference counting**, which isn't thread-safe; one big lock made the interpreter and C extensions simple and single-threaded code fast.\nThe cost is no parallel CPU execution of Python code across threads."],
            ["If there's a GIL, why use threads at all?", "Because most real programs wait on **I/O** — network, disk, databases. Blocking I/O calls release the GIL, so while one thread waits, others run. Threads therefore give real speedups for I/O-bound work and let you use ordinary blocking libraries. Many C extensions also release the GIL during heavy computation."],
            ["Threading vs multiprocessing vs asyncio — how do you choose?", "**CPU-bound** → multiprocessing (or a free-threaded build, or native code). **I/O-bound with blocking libraries or modest concurrency** → threads. **I/O-bound with thousands of connections** and async-capable libraries → asyncio.\nYou can mix them: asyncio with `asyncio.to_thread` for a blocking call, or `run_in_executor` with a process pool for CPU work."],
            ["Does the GIL make Python code thread-safe?", "No. The GIL protects the interpreter's internals, not your logic. A thread can be switched out between the bytecodes of `x += 1` or between a check and an update, so you still need **locks**, queues or atomic designs. Single operations on built-ins like `list.append` happen to be atomic in CPython, but don't build on that."],
          ],
          hood: {
            impl: "A thread must hold the GIL to run bytecode. A waiting thread sets an eval-breaker flag after the switch interval (`sys.getswitchinterval()`, 5 ms), forcing the running thread to drop the GIL at a safe point.",
            diagram: `time ───────────────────────────────────────────────────────►
                 CPU-bound threads (no parallelism)
T1  ████████░░░░░░░░████████░░░░░░░░████████
T2  ░░░░░░░░████████░░░░░░░░████████░░░░░░░░
         ▲ switch interval: T1 drops the GIL, T2 takes it

                 I/O-bound threads (GIL released while waiting)
T1  ██┄┄┄┄┄┄┄┄┄┄┄┄┄██┄┄┄┄┄┄┄┄┄┄┄┄┄┄██
T2    ██┄┄┄┄┄┄┄┄┄┄┄┄┄██┄┄┄┄┄┄┄┄┄┄┄┄┄██
T3      ██┄┄┄┄┄┄┄┄┄┄┄┄┄██┄┄┄┄┄┄┄┄┄┄┄┄██
█ running Python (holds GIL)  ┄ waiting on socket/disk  ░ waiting for GIL`,
            points: [
              "Blocking calls such as `socket.recv`, `time.sleep` and file reads are wrapped in `Py_BEGIN_ALLOW_THREADS`/`Py_END_ALLOW_THREADS`, which release and reacquire the GIL.",
              "3.12 added a **per-interpreter GIL** (PEP 684), and 3.14 exposes subinterpreters in the stdlib (`concurrent.interpreters`, PEP 734): another route to parallelism inside one process.",
              "The free-threaded build replaces the GIL with fine-grained locking plus biased and deferred reference counting."
            ]
          }
        },
        {
          id: "asyncio", t: "asyncio basics: coroutines, tasks & the event loop", level: "adv",
          tldr: "`async def` makes a coroutine, `await` yields control to the event loop, and tasks run coroutines concurrently on one thread.",
          points: [
            "`async def f()` returns a **coroutine object** when called; nothing runs until it is awaited or scheduled. `asyncio.run(main())` creates the event loop, runs `main` and closes the loop.",
            "`await x` suspends the current coroutine until `x` (a coroutine, Task or Future) completes, letting the loop run other ready tasks.",
            "`asyncio.create_task(coro)` schedules a coroutine to run **concurrently** and returns a Task. Keep a reference to it — the loop holds only weak references, so a forgotten task can be garbage-collected.",
            "`asyncio.gather(*aws)` runs awaitables concurrently and returns results in order. 3.11's `asyncio.TaskGroup` (`async with`) is the structured, safer alternative: if one task fails, the rest are cancelled.",
            "Timeouts: `asyncio.wait_for(aw, timeout)` or `async with asyncio.timeout(s)` (3.11+). Cancellation raises `CancelledError` inside the task — don't swallow it.",
            "Never call blocking code (`time.sleep`, `requests.get`, heavy CPU) inside a coroutine. Use async libraries (`httpx`, `aiohttp`, `asyncpg`) or offload with `await asyncio.to_thread(func)` (3.9+)."
          ],
          code: [
            {
              title: "gather, tasks, timeouts and a semaphore",
              src: `import asyncio
import time

async def fetch(name, delay):
    await asyncio.sleep(delay)          # gives control back to the loop
    return f"{name} done"

async def main():
    start = time.perf_counter()
    results = await asyncio.gather(fetch("a", 0.2), fetch("b", 0.1))
    print(results, round(time.perf_counter() - start, 1))   # ~0.2, not 0.3

    task = asyncio.create_task(fetch("bg", 0.05))
    print("task started, doing other work")
    print(await task)

    try:
        await asyncio.wait_for(fetch("slow", 1), timeout=0.1)
    except asyncio.TimeoutError:
        print("timed out")

    sem = asyncio.Semaphore(2)          # at most 2 at a time
    async def limited(i):
        async with sem:
            await asyncio.sleep(0.01)
            return i
    print(await asyncio.gather(*(limited(i) for i in range(5))))

asyncio.run(main())`,
              out: `['a done', 'b done'] 0.2
task started, doing other work
bg done
timed out
[0, 1, 2, 3, 4]`
            },
            {
              title: "Structured concurrency (Python 3.11+)",
              src: `import asyncio

async def fetch_user(uid: int) -> dict:
    await asyncio.sleep(0.1)
    return {"id": uid}

async def main() -> None:
    async with asyncio.timeout(2):                 # whole block must finish in 2s
        async with asyncio.TaskGroup() as tg:      # cancels siblings on failure
            tasks = [tg.create_task(fetch_user(i)) for i in range(3)]
    print([t.result() for t in tasks])

    blocking = await asyncio.to_thread(sum, range(10_000_000))  # off the loop
    print(blocking)

asyncio.run(main())`
            }
          ],
          tips: [
            "A coroutine you call but never `await` does nothing and triggers \"coroutine was never awaited\" warnings.",
            "asyncio gives **concurrency, not parallelism**: one CPU-heavy coroutine blocks every other task."
          ],
          qa: [
            ["How does asyncio achieve concurrency on a single thread?", "An **event loop** keeps a queue of ready callbacks and uses the OS selector (epoll/kqueue) to watch sockets. Each coroutine runs until it hits an `await` on something not ready; it then **suspends** and the loop runs another ready task. When the I/O completes, the loop resumes the waiting coroutine. Switching only at `await` is called **cooperative multitasking**."],
            ["Difference between a coroutine, a Task and a Future?", "A **coroutine** is the object returned by calling an `async def` function — a paused computation. A **Future** is a low-level placeholder for a result that will be set later. A **Task** is a Future that wraps and drives a coroutine on the event loop; `create_task` schedules it to run concurrently."],
            ["`asyncio.gather` vs `TaskGroup`?", "`gather` runs awaitables concurrently and returns results in order; by default if one fails the exception propagates but the **others keep running** (unless you cancel them). **`TaskGroup`** (3.11+) is structured concurrency: on the first failure it cancels the remaining tasks and raises an `ExceptionGroup`, and the `async with` block doesn't exit until all tasks finish."],
            ["What happens if you call `time.sleep(1)` inside a coroutine?", "It **blocks the whole event loop** for a second: no other task, timer or socket is serviced. Use `await asyncio.sleep(1)`. For unavoidable blocking calls, use `await asyncio.to_thread(fn)` or `loop.run_in_executor`."]
          ]
        },
        {
          id: "memory", t: "Memory management: reference counting & garbage collection", level: "adv",
          tldr: "CPython frees most objects instantly via reference counting; a cyclic GC cleans up reference cycles that refcounting can't.",
          points: [
            "Each object has a **reference count**. It goes up on assignment, being put in a container or passed as an argument, and down when references go away. At **zero** the object is freed immediately (deterministic).",
            "Reference counting can't free **cycles** (`a.other = b; b.other = a`). The **cyclic garbage collector** (`gc` module) periodically finds groups of container objects reachable only from each other and frees them.",
            "The GC is **generational**: new objects are scanned often, survivors less often, based on allocation thresholds. 3.14 made collection incremental to shorten pauses. `gc.collect()` forces a full run; `gc.disable()` turns off only the cycle collector.",
            "`weakref.ref` / `WeakValueDictionary` refer to an object **without** increasing its refcount — good for caches and observer lists.",
            "Small objects come from **pymalloc** (arenas → pools → blocks), so freed memory is often reused by Python rather than returned to the OS; process RSS may not shrink.",
            "Leak hunting: `tracemalloc` (snapshot diff), `gc.get_referrers`, `objgraph`; usual culprits are growing global caches, unbounded `lru_cache`, and listeners/closures holding big objects."
          ],
          code: {
            src: `import sys, gc, weakref

a = []
print(sys.getrefcount(a))       # includes the temporary argument reference
b = a
print(sys.getrefcount(a))
del b
print(sys.getrefcount(a))

class Node:
    def __init__(self, name):
        self.name, self.other = name, None
    def __del__(self):
        print("freed", self.name)

x = Node("x")
del x                           # refcount hits 0: freed right away
print("after del x")

p, q = Node("p"), Node("q")
p.other, q.other = q, p         # reference cycle
del p, q
print("cycle still alive")
print(gc.collect() >= 2)

class Cache: pass
obj = Cache()
ref = weakref.ref(obj)
print(ref() is obj)
del obj
print(ref())`,
            out: `2
3
2
freed x
after del x
cycle still alive
freed p
freed q
True
True
None`
          },
          tips: [
            "`del x` deletes a **name**, not the object; the object dies only when its last reference goes.",
            "Don't rely on `__del__` for cleanup (timing differs across interpreters and it may not run at shutdown); use context managers or `weakref.finalize`."
          ],
          qa: [
            ["How does Python manage memory?", "CPython uses **reference counting** as the main mechanism: every object tracks how many references point to it and is freed the moment that count reaches zero. A **generational cyclic garbage collector** complements it by detecting and freeing reference cycles. Underneath, the **pymalloc** allocator serves small objects from pools to keep allocation fast."],
            ["Why does Python need a garbage collector if it has reference counting?", "Because reference counting can't reclaim **cycles**: two objects pointing at each other keep each other's count above zero even when nothing else can reach them. The cyclic GC traverses container objects, subtracts internal references, and frees groups that are unreachable from outside."],
            ["How would you find a memory leak in a long-running Python service?", "Measure first: watch RSS over time, then use **`tracemalloc`** to take snapshots and diff them to see which lines allocate the growing memory. Check unbounded caches and global lists, `lru_cache` on methods, objects captured by closures or registered callbacks, and C extensions. `gc.get_referrers()` or `objgraph` show what keeps an object alive."]
          ],
          hood: {
            impl: "Refcounting handles the common case instantly; the cyclic collector only tracks **container** objects (lists, dicts, instances) and finds cycles by subtracting internal references.",
            diagram: `  Reference counting                    Cyclic GC (refcount can't help)
 ┌──────────┐      ┌──────────┐        ┌──────────┐  other  ┌──────────┐
 │ name 'a' │─────►│ list     │        │ Node p   │────────►│ Node q   │
 └──────────┘      │ refcnt=1 │        │ refcnt=1 │◄────────│ refcnt=1 │
   del a ──► refcnt 0 ──► freed now    └──────────┘  other  └──────────┘
                                         no outside refs: GC subtracts the
                                         internal refs → 0 → both freed

 Generations (classic):  gen0 (new, scanned often) → gen1 → gen2 (old, rare)`,
            points: [
              "The GC runs when allocations minus deallocations exceed a threshold (`gc.get_threshold()`); exact numbers vary by version.",
              "Objects with `__del__` in cycles are collectable since 3.4 (PEP 442); before that they ended up in `gc.garbage`.",
              "Immortal objects (3.12+) skip refcount updates entirely, which matters for free-threading and sharing memory across processes."
            ]
          }
        }
      ]
    },
    {
      g: "Typing, tooling, versions & puzzles",
      items: [
        {
          id: "typing", t: "Type hints & the typing module", level: "mid",
          tldr: "Hints document intent and power static checkers and IDEs; the interpreter doesn't enforce them.",
          points: [
            "Annotations (`def f(x: int) -> str`) are stored in `__annotations__` and **ignored at runtime**. Tools like **mypy** and **pyright** check them; frameworks like FastAPI and Pydantic read them to validate data.",
            "Since 3.9, use built-in generics: `list[int]`, `dict[str, int]`, `tuple[int, ...]`. Since 3.10, write unions as `int | None` instead of `Optional[int]` / `Union[int, None]`.",
            "Key tools: `Optional`, `Union`, `Any`, `Callable[[int], str]`, `Literal['r', 'w']`, `Final`, `ClassVar`, `TypedDict` (typed dict shapes), `Protocol` (structural typing), `TypeVar`/`Generic` for generics.",
            "3.12 added **PEP 695** syntax: `def first[T](xs: list[T]) -> T` and `type Vector = list[float]`. `typing.Self` (3.11) types fluent methods and alternative constructors.",
            "Forward references: quote the name (`'Node'`) or `from __future__ import annotations`. 3.14 evaluates annotations **lazily** by default (PEP 649/749), so forward references just work.",
            "Gradual typing: start at boundaries (public functions), run the checker in CI, and avoid overusing `Any`, which switches checking off."
          ],
          table: {
            title: "Older vs modern spelling",
            head: ["Meaning", "Pre-3.9/3.10 style", "Modern style"],
            rows: [
              ["List of ints", "`List[int]`", "`list[int]` (3.9+)"],
              ["Optional value", "`Optional[str]`", "`str | None` (3.10+)"],
              ["Either type", "`Union[int, str]`", "`int | str` (3.10+)"],
              ["Generic function", "`T = TypeVar('T')` + `def f(x: T) -> T`", "`def f[T](x: T) -> T` (3.12+)"],
              ["Type alias", "`Vec: TypeAlias = list[float]`", "`type Vec = list[float]` (3.12+)"]
            ]
          },
          code: [
            {
              title: "Generics, Protocol, TypedDict, Literal (runs on 3.9)",
              src: `from typing import Generic, List, Literal, Optional, Protocol, TypedDict, TypeVar

T = TypeVar("T")

class Stack(Generic[T]):
    def __init__(self) -> None:
        self._items: List[T] = []
    def push(self, item: T) -> None:
        self._items.append(item)
    def pop(self) -> T:
        return self._items.pop()

class SupportsClose(Protocol):
    def close(self) -> None: ...

class File:                                 # no inheritance needed
    def close(self) -> None:
        print("closed")

def shutdown(resource: SupportsClose) -> None:
    resource.close()

class User(TypedDict):
    id: int
    name: str

def find(users: List[User], uid: int) -> Optional[User]:
    return next((u for u in users if u["id"] == uid), None)

def open_mode(m: Literal["r", "w"]) -> str:
    return m

s: Stack[int] = Stack()
s.push(1)
s.push("two")                               # a checker flags this; Python doesn't
print(s.pop(), s.pop())
shutdown(File())
print(find([{"id": 1, "name": "ana"}], 1))
print(find.__annotations__["uid"], open_mode("x"))`,
              out: `two 1
closed
{'id': 1, 'name': 'ana'}
<class 'int'> x`
            },
            {
              title: "Modern syntax (3.10–3.12+)",
              src: `from typing import Self

type Json = dict[str, "Json"] | list["Json"] | str | int | float | bool | None

def first[T](items: list[T]) -> T | None:
    return items[0] if items else None

class Builder:
    def __init__(self) -> None:
        self.parts: list[str] = []
    def add(self, part: str) -> Self:
        self.parts.append(part)
        return self

class Box[T]:
    def __init__(self, value: T) -> None:
        self.value = value`
            }
          ],
          tips: [
            "On 3.9, `int | None` in an annotation raises `TypeError` at definition time unless you add `from __future__ import annotations`.",
            "`isinstance` doesn't work with most generic aliases (`isinstance(x, list[int])` fails); Protocols need `@runtime_checkable` for `isinstance`."
          ],
          qa: [
            ["Are type hints enforced at runtime?", "No. CPython stores them in `__annotations__` but **never checks** them; `def f(x: int)` happily accepts a string. Enforcement comes from **static checkers** (mypy, pyright) in the editor and CI, or from libraries that read hints at runtime (Pydantic, FastAPI, typeguard)."],
            ["Difference between `Protocol` and an abstract base class?", "A **Protocol** describes a shape: any class with matching methods/attributes is compatible, with no inheritance (**structural typing**, checked statically). An **ABC** requires explicit subclassing (**nominal typing**) and enforces abstract methods at instantiation. Protocols are great for decoupling, e.g. accepting \"anything with `.read()`\"."],
            ["`Optional[int]` — does it mean the argument is optional?", "No. `Optional[int]` just means **`int | None`** — the value may be None. Whether the argument can be omitted depends on having a **default value**. `def f(x: Optional[int])` still requires `x`."]
          ]
        },
        {
          id: "modules-packaging", t: "Modules, packages, venv & pip", level: "basic",
          tldr: "A module is a `.py` file, a package is a directory of modules, and each project gets its own virtual environment.",
          points: [
            "A **module** is a `.py` file; importing it runs its top-level code **once** and caches it in `sys.modules`. Later imports reuse the cached module.",
            "A **package** is a directory of modules, usually with `__init__.py` (runs on import, defines the package API). Without it you get a **namespace package**.",
            "`if __name__ == '__main__':` runs code only when the file is executed directly, not when imported. `python -m pkg.mod` runs a module as a script with correct package imports.",
            "Import search order: `sys.path` = script's directory (or cwd), `PYTHONPATH`, the standard library, then `site-packages`. Shadowing a stdlib name (your own `random.py`) is a common bug.",
            "**Virtual environments** (`python -m venv .venv`) isolate each project's interpreter and packages. `pip install` puts packages into the active environment's `site-packages`.",
            "Modern projects declare metadata and dependencies in **`pyproject.toml`**, pin with lock files (`requirements.txt` via pip-tools, Poetry, or **uv**), and run tools like `ruff` (lint/format), `mypy`/`pyright`, and `pytest`."
          ],
          code: [
            {
              title: "The main guard",
              src: `import sys
import math as m

print(__name__)
print(m.sqrt(16), "math" in sys.modules)

def main():
    print("running as a script")

if __name__ == "__main__":
    main()`,
              out: `__main__
4.0 True
running as a script`
            },
            {
              title: "Project setup from the shell",
              lang: "bash",
              src: `python3 -m venv .venv                  # create an isolated environment
source .venv/bin/activate              # Windows: .venv\\Scripts\\activate
python -m pip install --upgrade pip
python -m pip install "requests>=2.32,<3"
python -m pip freeze > requirements.txt
python -m pip install -r requirements.txt
python -m pip install -e .             # editable install of the project (needs pyproject.toml)

# the same with uv (a fast Rust-based installer and project manager)
uv venv && uv pip install requests
uv add requests && uv run pytest`
            }
          ],
          tips: [
            "Circular imports (`a` imports `b`, `b` imports `a`) give half-initialised modules and `ImportError`/`AttributeError`. Move shared code to a third module or import inside the function.",
            "Always run `python -m pip` so pip matches the interpreter you mean; don't `sudo pip install` into the system Python."
          ],
          qa: [
            ["Difference between a module and a package?", "A **module** is a single `.py` file (or compiled extension). A **package** is a directory that groups modules, normally containing an `__init__.py` that runs when the package is imported. Packages give you dotted names like `app.models.user`."],
            ["What does `if __name__ == '__main__'` do?", "Every module has a `__name__`. When a file is **run directly**, Python sets it to `'__main__'`; when **imported**, it's the module's name. The guard lets a file act as both a reusable module and a script, and is required for `multiprocessing` on spawn platforms."],
            ["Why use a virtual environment?", "To give each project its own **isolated set of packages and versions**, so project A's Django 4 doesn't conflict with project B's Django 5, and so you never modify the system Python. It also makes dependencies reproducible via a lock/requirements file."],
          ]
        },
        {
          id: "new-versions", t: "What's new: Python 3.10 → 3.15", level: "adv",
          tldr: "Know the headline feature of each recent release; interviewers use them to see if you keep up.",
          points: [
            "**3.10**: structural pattern matching (`match`/`case`), `X | Y` union types, parenthesised context managers, `zip(strict=True)`, much better error messages.",
            "**3.11**: **Faster CPython** — 10–60% faster than 3.10 (about 1.25× on average) via the specialising adaptive interpreter; exception groups + `except*`; `asyncio.TaskGroup`; `tomllib`; `typing.Self`; fine-grained error locations.",
            "**3.12**: PEP 695 generics syntax and `type` aliases; f-strings formalised (PEP 701: reuse quotes, multi-line, comments); per-interpreter GIL; `@typing.override`; inlined comprehensions; `distutils` removed.",
            "**3.13**: new interactive REPL (colours, multi-line editing); **experimental free-threaded build** (no GIL, PEP 703); experimental JIT (PEP 744); dead batteries removed (`cgi`, `telnetlib`...; PEP 594); defined `locals()` semantics (PEP 667).",
            "**3.14** (Oct 2025): deferred evaluation of annotations (PEP 649/749); **template strings** `t'...'` (PEP 750); subinterpreters in the stdlib (PEP 734); `except A, B:` without brackets (PEP 758); free-threaded build **officially supported** (PEP 779); `compression.zstd`; `return`/`break` in `finally` now warn (PEP 765).",
            "**3.15** (Oct 2026): explicit **lazy imports** (`lazy import json`, PEP 810), `frozendict` built-in, UTF-8 as the default encoding (PEP 686), unpacking in comprehensions (PEP 798), a sampling profiler. 3.9 reached end-of-life in October 2025."
          ],
          table: {
            head: ["Version", "Must-know feature", "Example"],
            rows: [
              ["3.10", "Pattern matching", "`match cmd: case ['go', d]: ...`"],
              ["3.11", "Speed + exception groups", "`except* ValueError as eg:`"],
              ["3.12", "Type parameter syntax", "`def first[T](xs: list[T]) -> T`"],
              ["3.13", "Free-threaded build (experimental)", "`python3.13t`, `sys._is_gil_enabled()`"],
              ["3.14", "Template strings, lazy annotations", "`t'Hello {name}'` → `Template`"],
              ["3.15", "Lazy imports", "`lazy import pandas`"]
            ]
          },
          code: [
            {
              title: "Structural pattern matching (3.10+)",
              src: `def handle(event: dict) -> str:
    match event:
        case {"type": "click", "pos": (x, y)}:
            return f"click at {x},{y}"
        case {"type": "key", "key": "q" | "Q"}:
            return "quit"
        case {"type": "key", "key": str(k)} if len(k) == 1:
            return f"key {k}"
        case _:
            return "unknown"

print(handle({"type": "click", "pos": (3, 4)}))   # click at 3,4
print(handle({"type": "key", "key": "Q"}))         # quit`
            },
            {
              title: "3.12 f-strings, 3.14 t-strings and bracketless except",
              src: `names = ["ana", "bo"]
print(f"users: {", ".join(names)}")          # 3.12+: same quotes inside

from string.templatelib import Template      # 3.14+
name = "<script>"
tmpl = t"Hello {name}"                        # a Template, not a str
print(type(tmpl) is Template, tmpl.values)    # True ('<script>',)

try:
    int("x")
except ValueError, TypeError:                 # 3.14+: no parentheses needed
    print("bad input")`
            }
          ],
          tips: [
            "`match` is not a C-style switch: bare names in `case` **capture** values (`case x:` matches anything). Compare against constants with dotted names (`Color.RED`) or literals.",
            "Free-threading is a **separate build** (`python3.13t`/`python3.14t`); the default `python3` still has the GIL."
          ],
          qa: [
            ["What is structural pattern matching and how is it different from a switch?", "`match`/`case` (3.10) matches the **shape** of data, not just equality: sequences, mappings, class patterns (`Point(x=0)`), alternatives (`|`), guards (`if`), and it **binds** parts to variables. A C-style switch only compares a value to constants. Watch out: a bare name in a case pattern captures instead of comparing."],
            ["Why was Python 3.11 so much faster?", "The **Faster CPython** project added a **specialising adaptive interpreter** (PEP 659): hot bytecodes are rewritten into type-specialised versions (e.g. int add, attribute load with cached offset). It also made frames cheaper and function calls inline in C, and sped up startup. The result was roughly 25% average speedup over 3.10."],
            ["What are t-strings in Python 3.14?", "**Template strings** (`t'...'`, PEP 750) look like f-strings but evaluate to a `string.templatelib.Template` object holding the static parts and interpolated values **separately**, instead of a finished `str`. Libraries can then escape values safely — HTML, SQL, shell commands — before combining them."],
          ]
        },
        {
          id: "puzzles", t: "Common output puzzles", level: "mid",
          tldr: "Most \"what does this print?\" questions test aliasing, late binding, scope, defaults, `finally`, or hashing equality.",
          points: [
            "`[[0] * 3] * 3` repeats the **same inner list** three times; use a comprehension to make independent rows.",
            "Removing items from a list while iterating it skips elements, because the index keeps moving forward while items shift left.",
            "`round()` uses **banker's rounding** (half to even): `round(2.5) == 2`. `//` floors toward negative infinity: `7 // -2 == -4`; `%` takes the sign of the divisor.",
            "Comparisons chain: `a < b < c` means `a < b and b < c`, so `False == False in [False]` is `True`.",
            "A `return` in `finally` overrides the `try`'s return and swallows exceptions (3.14 emits a `SyntaxWarning`).",
            "Functions look up globals when they **run**, not when defined. `(1)` is just `1`; a one-item tuple needs a comma: `(1,)`."
          ],
          code: [
            {
              title: "Aliasing and iteration",
              src: `a = [[0] * 3] * 3
a[0][0] = 1
print(a)
b = [[0] * 3 for _ in range(3)]
b[0][0] = 1
print(b)

nums = [2, 4, 6, 7]
for n in nums:
    if n % 2 == 0:
        nums.remove(n)          # skips the element after each removal
print(nums)
print([n for n in [2, 4, 6, 7] if n % 2])   # safe: build a new list`,
              out: `[[1, 0, 0], [1, 0, 0], [1, 0, 0]]
[[1, 0, 0], [0, 0, 0], [0, 0, 0]]
[4, 7]
[7]`
            },
            {
              title: "Numbers, truthiness and chaining",
              src: `print(0.1 + 0.2 == 0.3, round(2.5), round(3.5), 7 // -2, -7 % 3)
print(True + True, "ab" * 2, [1] * 0)
print(bool("False"), bool(""), bool([0]))
print(1 < 3 > 2, False == False in [False], [] is [], [] == [])`,
              out: `False 2 4 -4 2
2 abab []
True False True
True True False True`
            },
            {
              title: "Scope, tuples, keys and finally",
              src: `x = 10
def f(): return x
x = 20
print(f())                      # global looked up at call time

t = (1)
print(type(t).__name__, type((1,)).__name__)

d = {}
d[1] = "a"; d[1.0] = "b"; d[True] = "c"
print(d)

for i in range(3): pass
print(i, "abc"[::-1], repr("abc"[5:]))

def g():
    try:
        return 1
    finally:
        return 2
print(g())

print(sorted([3, 1, 2]).reverse(), list(reversed([1, 2, 3])))`,
              out: `20
int tuple
{1: 'c'}
2 cba ''
2
None [3, 2, 1]`
            }
          ],
          tips: [
            "Slicing never raises `IndexError` (`'abc'[5:]` is `''`), but indexing does (`'abc'[5]`).",
            "When you meet a puzzle, trace names → objects on paper; most answers fall out of \"which object does this name point to right now?\""
          ],
          qa: [
            ["What does `[[0] * 3] * 3` produce and what's the bug?", "It looks like a 3×3 grid, but the outer `* 3` copies the **reference** to one inner list three times. Changing `a[0][0]` changes every row. Build rows independently: `[[0] * 3 for _ in range(3)]`."],
            ["Why does `round(2.5)` return 2?", "Python 3 uses **round half to even** (banker's rounding) to avoid bias when summing many rounded values: 0.5, 2.5 and 4.5 go down; 1.5 and 3.5 go up. Also, many decimals like 2.675 aren't exact in binary, so `round(2.675, 2)` gives 2.67. Use `decimal.Decimal` with `ROUND_HALF_UP` for money."],
            ["What does a function with `return` in both `try` and `finally` return?", "The **`finally` value wins**, because `finally` runs after the `try`'s return value is computed and its own `return` replaces it. It also silently discards any in-flight exception, which is why it's considered a bug and warns since 3.14."],
          ]
        }
      ]
    }
  ]
});
