/* Dev Recall — C# & ASP.NET Core interview cheat sheet.
   Sources consulted: Microsoft Learn (C# language reference, "What's new in C# 14/15", .NET runtime
   and GC docs, ASP.NET Core fundamentals for .NET 10, EF Core docs), the .NET support policy page,
   and common question lists (GeeksforGeeks, InterviewBit, roadmap.sh). Written in our own words.
   There is no C# runner here, so every snippet is illustrative (no `out`) but written to compile. */
DR.register({
  id: "dotnet",
  module: "backend",
  title: "C# & ASP.NET Core",
  sub: "CLR, type system, LINQ, async/await, DI, middleware and EF Core",
  lang: "cs",
  intro: "C# interviews usually start with the **runtime and type system**: value vs reference types, boxing, records, the GC and `IDisposable`. Then they move to LINQ and `async`/`await`, and finish with **ASP.NET Core**: the middleware pipeline, DI lifetimes, configuration, auth and EF Core performance. Read the 15-minute revision first, then switch to **Quiz** mode and answer out loud. Version facts match **.NET 10 (LTS, C# 14)** and **.NET 11 (STS, C# 15)**.",
  quick: [
    "**.NET** (formerly .NET Core) is cross-platform, open source and ships yearly each November. Even versions are **LTS** (3 years), odd ones are **STS** (2 years). .NET 10 is the current LTS. **.NET Framework 4.8.x** is Windows-only and in maintenance.",
    "C# compiles to **IL**. The **CLR** loads it and the **JIT** turns it into machine code at runtime (tiered: quick code first, optimized later). **Native AOT** compiles ahead of time instead.",
    "**Value types** (`struct`, `enum`, `int`, `bool`) hold their data and are copied on assignment. **Reference types** (`class`, `string`, arrays, delegates) hold a reference to a heap object.",
    "**Boxing** copies a value type into a new heap object when it is treated as `object` or an interface. **Unboxing** casts it back and copies again. Generics avoid it.",
    "`record` gives **value-based equality**, a readable `ToString` and `with` copies. `record class` is a reference type; `record struct` is a value type.",
    "`string` is **immutable**: every change makes a new string. Build strings in loops with `StringBuilder`.",
    "`ref` = pass by reference, must be initialized first. `out` = method must assign it. `in` = read-only reference. All three pass the variable, not a copy.",
    "**Nullable reference types** (`string?`) are compile-time warnings only. `Nullable<T>` (`int?`) is a real runtime wrapper for value types.",
    "`Func<>` returns a value, `Action<>` returns `void`. An `event` is a delegate that outsiders can only `+=` / `-=`, not invoke or overwrite.",
    "LINQ is **deferred**: nothing runs until you enumerate. `IEnumerable<T>` runs in memory with delegates; `IQueryable<T>` builds an **expression tree** that a provider (EF Core) turns into SQL.",
    "`await` frees the thread while waiting. Never block on async code with `.Result` / `.Wait()`. Use `ConfigureAwait(false)` in library code. Avoid `async void` except event handlers.",
    "GC is **generational** (Gen 0, 1, 2) plus the **LOH** for objects of 85,000 bytes or more. The GC frees memory only; release files, sockets and connections with `IDisposable` + `using`.",
    "Use `throw;` to rethrow. `throw ex;` resets the stack trace. Catch specific exceptions and use `when` filters.",
    "Middleware runs **in registration order** on the way in and in reverse on the way out. `UseAuthentication` must come before `UseAuthorization`.",
    "DI lifetimes: **Singleton** (one per app), **Scoped** (one per request), **Transient** (new every time). Never inject a scoped service into a singleton (**captive dependency**).",
    "EF Core: `DbContext` is scoped and not thread-safe. Use `AsNoTracking()` for read-only queries, `Include` to avoid **N+1**, and project with `Select` to fetch only needed columns."
  ],
  groups: [
    {
      g: "Platform & type system",
      items: [
        {
          id: "platform-runtime", t: ".NET platform, CLR, IL & JIT", level: "basic",
          tldr: "C# compiles to IL, and the CLR runs it with a JIT compiler, a garbage collector and a common type system.",
          points: [
            "**.NET** (5 and later, formerly .NET Core) is cross-platform and open source. **.NET Framework** (last version 4.8.1) is Windows-only and gets only security fixes. New work targets .NET.",
            "Release rhythm: a major version every November. **LTS** (even numbers) gets 3 years of support, **STS** (odd numbers) gets 2 years. .NET 10 (Nov 2025) is LTS; .NET 11 (Nov 2026) is STS.",
            "**CLR** (Common Language Runtime) loads assemblies, verifies and JIT-compiles IL, manages memory with the GC, handles exceptions, threads and type safety.",
            "**IL / CIL** is the CPU-independent bytecode stored in `.dll` files, together with **metadata** that describes every type and member.",
            "**CTS** (Common Type System) defines how types work across all .NET languages. **CLS** (Common Language Specification) is the smaller subset a library should expose so every .NET language can use it.",
            "**JIT** compiles each method on its first call. **Tiered compilation** first produces fast-to-make code, then recompiles hot methods with full optimization, guided by **Dynamic PGO** (on by default since .NET 8).",
            "**ReadyToRun** ships precompiled code to speed startup but keeps IL. **Native AOT** produces a single native binary with no JIT: fast startup and small memory, but limited reflection and no runtime code generation."
          ],
          table: {
            title: ".NET vs .NET Framework",
            head: ["", ".NET (5+)", ".NET Framework 4.x"],
            rows: [
              ["Platforms", "Windows, Linux, macOS", "Windows only"],
              ["Status", "Active, yearly releases", "Maintenance only (4.8.1)"],
              ["Web stack", "ASP.NET Core (Kestrel)", "ASP.NET MVC / Web API / WebForms (IIS)"],
              ["Deployment", "Side-by-side, self-contained, Native AOT", "Machine-wide install"],
              ["Open source", "Yes", "Reference source only"]
            ]
          },
          tips: [
            "**.NET Standard** was a shared API contract for libraries that must run on both .NET Framework and .NET. New libraries just target `net8.0`/`net10.0` unless they still need Framework support (`netstandard2.0`).",
            "Native AOT breaks code that relies on unbounded reflection or `Reflection.Emit`. Many libraries use **source generators** instead (System.Text.Json, logging, regex)."
          ],
          qa: [
            ["Difference between .NET and .NET Framework?", "**.NET Framework** is the original Windows-only runtime; 4.8.1 is the last version and only gets fixes. **.NET** (Core, then 5+) is the cross-platform, open-source rewrite with better performance, side-by-side installs and ASP.NET Core.\nFor new projects you use .NET; Framework remains for legacy apps like WebForms or WCF servers."],
            ["Explain CLR, CTS, CLS and IL.", "The **CLR** is the runtime: JIT, GC, type safety, exceptions and threads. **IL** is the bytecode every .NET language compiles to. The **CTS** defines the shared type rules so a C# class and an F# type look the same to the runtime. The **CLS** is a subset of those rules (for example, no unsigned types in public APIs) that guarantees a library is usable from any .NET language."],
            ["What is JIT compilation and what is tiered compilation?", "The **JIT** turns IL into native code the first time a method runs, so it can optimize for the actual CPU. **Tiered compilation** compiles quickly at tier 0 for fast startup, counts calls, then recompiles hot methods at tier 1 with full optimizations and profile data (**Dynamic PGO**)."]
          ],
          hood: {
            impl: "Source is compiled once to IL; the runtime compiles each method to native code on demand and can recompile it later with better optimizations.",
            diagram: `┌──────────┐  Roslyn   ┌──────────────────┐
│  C# code │ ────────► │ IL + metadata    │  (.dll)
└──────────┘           └────────┬─────────┘
                                │ CLR loads assembly
                                ▼
                  ┌────────────────────────────┐
                  │ First call → JIT tier 0    │  fast to compile
                  │ Hot method → JIT tier 1    │  optimized + PGO
                  └────────────┬───────────────┘
                               ▼
                       native machine code
   GC · type safety · exceptions · thread pool`,
            points: [
              "Every method starts with a stub. The first call goes to the JIT, which compiles it and patches the stub so later calls jump straight to native code.",
              "**On-stack replacement (OSR)** lets a long-running loop in a tier-0 method switch to optimized code without waiting for the next call."
            ]
          }
        },
        {
          id: "value-reference", t: "Value vs reference types, boxing & ref/out/in", level: "basic",
          tldr: "Value types copy their data; reference types copy a pointer. Boxing wraps a value in a heap object; ref/out/in pass the variable itself.",
          points: [
            "**Value types**: `int`, `double`, `bool`, `char`, `decimal`, `DateTime`, `enum`, any `struct`. A variable holds the data, so assignment copies it.",
            "**Reference types**: `class`, `string`, arrays, delegates, `object`, interfaces. A variable holds a reference; two variables can point to the same object.",
            "Stack vs heap is an implementation detail: value-type **locals** usually live on the stack, but a value type that is a field of a class lives **inside that object on the heap**. Reference-type objects always live on the heap.",
            "**Boxing** happens when a value type is converted to `object` or an interface it implements: a new heap object is allocated and the value is copied in. **Unboxing** is an explicit cast back to the exact type.",
            "By default C# passes arguments **by value** (for reference types, the reference is copied). `ref`, `out` and `in` pass a reference to the caller's variable.",
            "`ref`: caller must initialize, method may read and write. `out`: method must assign before returning (used by `TryParse`). `in`: read-only reference, useful for large structs. `params` accepts a variable number of arguments."
          ],
          table: {
            head: ["Modifier", "Must be set before call?", "Method must assign?", "Method can write?"],
            rows: [
              ["(none)", "Yes", "No", "Only its local copy"],
              ["`ref`", "Yes", "No", "Yes, caller sees it"],
              ["`out`", "No", "Yes", "Yes, caller sees it"],
              ["`in`", "Yes", "No", "No (read-only)"]
            ]
          },
          code: [
            {
              title: "Copy semantics and boxing",
              src: `var p1 = new Point { X = 1 };
var p2 = p1;          // copies the data
p2.X = 99;
Console.WriteLine(p1.X);   // 1

var b1 = new Box { X = 1 };
var b2 = b1;          // copies the reference
b2.X = 99;
Console.WriteLine(b1.X);   // 99

int n = 42;
object o = n;         // boxing: heap allocation + copy
int back = (int)o;    // unboxing: type check + copy
// long bad = (long)o; // InvalidCastException: must unbox to the exact type

struct Point { public int X; }
class Box { public int X; }`
            },
            {
              title: "ref, out and in",
              src: `static void Double(ref int x) => x *= 2;
static bool TryHalf(int x, out int half)
{
    half = x / 2;            // out must be assigned on every path
    return x % 2 == 0;
}
static double Length(in Vector3 v) => Math.Sqrt(v.X * v.X + v.Y * v.Y + v.Z * v.Z);

int a = 5;
Double(ref a);               // a == 10
if (TryHalf(a, out var h))   // h == 5
    Console.WriteLine(h);
if (int.TryParse("123", out int parsed))
    Console.WriteLine(parsed + 1);

readonly record struct Vector3(double X, double Y, double Z);`
            }
          ],
          tips: [
            "Boxing hides in old APIs: `ArrayList`, `Hashtable`, `string.Format(\"{0}\", 5)` overloads taking `object`, and calling an interface method on a struct through the interface. Prefer `List<int>` and generics.",
            "Mutating a boxed struct changes the box, not the original. Mutable structs cause bugs; make structs `readonly`.",
            "`async` methods and iterators cannot have `ref`, `out` or `in` parameters. Return a tuple or a result type instead."
          ],
          qa: [
            ["Difference between value types and reference types?", "A **value type** variable contains the data itself, so assignment and parameter passing copy it, and it cannot be null unless it is `Nullable<T>`. A **reference type** variable contains a reference to an object on the heap, so copies share the same object.\nValue types derive from `System.ValueType`; examples are `int`, `struct` and `enum`. Reference types include `class`, `string`, arrays and delegates."],
            ["Are value types always stored on the stack?", "No, that is a common myth. **Local** value-type variables usually live on the stack (or in registers). But a value-type **field of a class**, an element of an array, a boxed value or a variable captured by a lambda or `async` method lives on the heap. Where data lives depends on its container, not its type."],
            ["What are boxing and unboxing, and why do they matter?", "**Boxing** converts a value type to `object` or an interface by allocating a heap object and copying the value. **Unboxing** casts back to the exact value type and copies it out.\nThey matter for performance: each box is an allocation and more GC work. In hot loops they show up clearly. Generics (`List<int>`) removed most boxing."],
            ["Difference between `ref` and `out`?", "Both pass the variable by reference. With **`ref`** the caller must initialize it and the method may read it. With **`out`** the caller need not initialize it, but the method **must assign** it before returning. `out` is used for extra return values, like `TryParse`; `ref` is for modifying an existing value."]
          ],
          hood: {
            impl: "A class instance is one heap block with a header and a method-table pointer; struct fields are stored inline in whatever contains them.",
            diagram: `Stack (locals of Main)            Managed heap
┌──────────────────────┐
│ p1  Point { X = 1 }  │          ┌──────────────────────────┐
│ p2  Point { X = 99 } │   ┌─────►│ Box: header | MT* | 99   │
│ b1  ref ─────────────┼───┤      └──────────────────────────┘
│ b2  ref ─────────────┼───┘      ┌──────────────────────────┐
│ o   ref ─────────────┼─────────►│ Int32: header | MT* | 42 │
└──────────────────────┘          └──────────────────────────┘`,
            points: [
              "Every heap object carries an **object header** (used for locking and hash codes) and a **MethodTable pointer** (its type). A boxed `int` therefore costs 24 bytes on 64-bit, not 4.",
              "Unboxing checks that the MethodTable matches the exact target type, which is why `(long)(object)42` throws."
            ]
          }
        },
        {
          id: "struct-class-record", t: "struct vs class vs record", level: "basic",
          tldr: "Use a class for identity and behaviour, a small readonly struct for tiny values, and a record for immutable data with value equality.",
          points: [
            "**class**: reference type, reference equality by default, supports inheritance. The default choice for most types.",
            "**struct**: value type, copied on assignment, no inheritance (can implement interfaces). Good for small (around 16 bytes or less), immutable values like `Point` or `Money`.",
            "**record** (C# 9) is a class with compiler-generated **value equality**, `ToString`, deconstruction and `with` expressions. `record struct` (C# 10) does the same for value types.",
            "**Positional records** like `record Person(string Name, int Age)` create a primary constructor and `init`-only properties (for `record class` and `readonly record struct`).",
            "A `with` expression makes a **shallow copy** with some properties changed. Nested reference objects are shared, not cloned.",
            "C# 12 added **primary constructors** for all classes and structs. Unlike records, these parameters do not become public properties."
          ],
          table: {
            head: ["", "class", "struct", "record (class)"],
            rows: [
              ["Kind", "Reference", "Value", "Reference"],
              ["Equality", "Reference", "Field-by-field (slow reflection default)", "Value, generated"],
              ["Inheritance", "Yes", "No", "Only from other records"],
              ["Mutability default", "Mutable", "Mutable (prefer `readonly`)", "Immutable (positional)"],
              ["Null", "Can be null", "Cannot (unless `T?`)", "Can be null"],
              ["Typical use", "Services, entities", "Small numeric values", "DTOs, messages, value objects"]
            ]
          },
          code: {
            src: `var a = new Person("Ann", 30);
var b = new Person("Ann", 30);
Console.WriteLine(a == b);            // True  (value equality)
Console.WriteLine(ReferenceEquals(a, b)); // False
Console.WriteLine(a);                 // Person { Name = Ann, Age = 30 }

var older = a with { Age = 31 };      // non-destructive copy
var (name, age) = older;              // deconstruction

public record Person(string Name, int Age);
public readonly record struct Money(decimal Amount, string Currency);

// C# 12 primary constructor on a normal class: parameters are captured, not public
public class OrderService(IOrderRepository repo, ILogger<OrderService> log)
{
    public Task<Order?> Get(int id) => repo.FindAsync(id);
}`
          },
          tips: [
            "Default struct `Equals` uses reflection when fields contain references. Override `Equals`/`GetHashCode` or use `record struct` for fast equality.",
            "Do not use records as EF Core entities that need change tracking by identity; value equality confuses tracking. Records fit DTOs and value objects."
          ],
          qa: [
            ["Difference between struct and class?", "A **struct** is a value type: copied on assignment, cannot be null, cannot inherit, and usually lives inline in its container. A **class** is a reference type with reference equality, inheritance and heap allocation.\nUse a struct only for small, immutable values where avoiding allocations helps; otherwise use a class."],
            ["What does a record give you over a class?", "The compiler generates **value-based equality** (`Equals`, `GetHashCode`, `==`), a readable `ToString`, a `Deconstruct` method for positional records, and support for `with` expressions. It is ideal for immutable data such as DTOs and domain value objects."],
            ["Is a record immutable?", "**Positional** properties are `init`-only, so they are immutable after construction. But you can still declare mutable properties in a record, and `with` copies are **shallow**, so a `List<T>` inside is shared. Records encourage immutability; they do not enforce deep immutability."],
            ["Record class vs record struct?", "`record` / `record class` is a reference type, can inherit from other records, and its positional properties are `init`-only. `record struct` is a value type; its positional properties are **mutable** unless you write `readonly record struct`."]
          ]
        },
        {
          id: "strings", t: "Strings, immutability & StringBuilder", level: "basic",
          tldr: "Strings never change; every edit creates a new one. Use StringBuilder for many appends and ordinal comparisons for identifiers.",
          points: [
            "`string` is a reference type with **value semantics**: `==` and `Equals` compare characters, not references.",
            "Strings are **immutable**. `Replace`, `ToUpper` and `+` return new strings. This makes them thread-safe and safe as dictionary keys.",
            "Concatenating in a loop is O(n²) because each step copies everything so far. **`StringBuilder`** keeps a growable buffer and builds once at `ToString()`.",
            "For a few pieces, `+`, interpolation `$\"...\"`, `string.Concat` or `string.Join` are fine and often faster than a `StringBuilder`.",
            "The runtime **interns** string literals: identical literals share one instance. Strings built at runtime are not interned unless you call `string.Intern`.",
            "Comparisons: use `StringComparison.Ordinal` / `OrdinalIgnoreCase` for keys, paths and protocol values; culture-aware comparison only for text shown to users."
          ],
          code: {
            src: `// Bad: creates 10,000 intermediate strings
string s = "";
for (int i = 0; i < 10_000; i++) s += i;

// Good: one buffer, one final string
var sb = new StringBuilder(capacity: 50_000);
for (int i = 0; i < 10_000; i++) sb.Append(i).Append(',');
string csv = sb.ToString().TrimEnd(',');

string a = "hello";
string b = new string("hello".ToCharArray());
Console.WriteLine(a == b);                    // True  (compares text)
Console.WriteLine(ReferenceEquals(a, b));     // False (different objects)

bool same = string.Equals("FILE.txt", "file.TXT", StringComparison.OrdinalIgnoreCase);
string name = "Ann";
string msg = $"Hi {name}, today is {DateTime.Today:yyyy-MM-dd}";`
          },
          tips: [
            "`ToLower()` for comparison allocates and can break in some cultures (the Turkish 'i' problem). Use `OrdinalIgnoreCase` instead.",
            "`string.Empty` and `\"\"` are the same interned instance. Check input with `string.IsNullOrWhiteSpace`."
          ],
          qa: [
            ["Why are strings immutable in .NET?", "**Immutability** makes strings safe to share between threads and to use as hash keys, allows interning of literals, and avoids defensive copies. The cost is that every modification allocates a new string, which is why `StringBuilder` exists."],
            ["When should you use StringBuilder?", "When you build a string in a **loop or many steps** where the number of pieces is not small or known. It appends into a resizable buffer instead of copying the whole string each time. For two or three pieces, plain concatenation or interpolation is simpler and just as fast."],
            ["Difference between `==` and `Equals` for strings?", "For `string` both compare **content**, because `string` overloads `==`. The difference appears when the static type is `object`: `(object)a == (object)b` compares references, while `a.Equals(b)` still compares content. `string.Equals(a, b, comparison)` also lets you choose ordinal or case-insensitive rules."]
          ]
        },
        {
          id: "nullable", t: "Nullable value types & nullable reference types", level: "mid",
          tldr: "`int?` is a runtime wrapper; `string?` is a compile-time annotation that makes the compiler warn about possible nulls.",
          points: [
            "**`Nullable<T>`** (`int?`) wraps a value type with `HasValue` and `Value`. `GetValueOrDefault()` avoids exceptions.",
            "**Nullable reference types (NRT)**, enabled with `<Nullable>enable</Nullable>` (on in new templates), make `string` mean “never null” and `string?` mean “may be null”.",
            "NRT is **static analysis only**: no runtime checks, and the compiled type is still `string`. Public APIs should still validate with `ArgumentNullException.ThrowIfNull`.",
            "Operators: `?.` (null-conditional access), `??` (fallback), `??=` (assign if null), `!` (null-forgiving: “trust me”, silences the warning).",
            "C# 14 added **null-conditional assignment**: `customer?.Order = order;` assigns only if `customer` is not null.",
            "Attributes such as `[NotNullWhen(true)]`, `[MaybeNull]` and `[MemberNotNull]` teach the compiler about your own null checks."
          ],
          code: {
            src: `int? maybe = null;
int value = maybe ?? -1;                 // -1
Console.WriteLine(maybe.HasValue);       // False
Console.WriteLine(maybe.GetValueOrDefault()); // 0

#nullable enable
string? FindName(int id) => id == 1 ? "Ann" : null;

string? n = FindName(2);
int len = n?.Length ?? 0;                // safe
// int bad = n.Length;                   // warning CS8602: possible null dereference
n ??= "unknown";

static bool TryGet(int id, [NotNullWhen(true)] out string? name)
{
    name = id == 1 ? "Ann" : null;
    return name is not null;
}
if (TryGet(1, out var found))
    Console.WriteLine(found.Length);     // no warning: compiler knows it is not null`
          },
          tips: [
            "Overusing `!` hides real bugs. Fix the flow, add a null check or an attribute instead.",
            "EF Core uses NRT annotations: a non-nullable `string` property becomes a `NOT NULL` column."
          ],
          qa: [
            ["Difference between `int?` and `string?`?", "`int?` is **`Nullable<int>`**, a real struct with `HasValue` that exists at runtime. `string?` is an **annotation** for the compiler's nullable analysis; at runtime it is the same `string` type and nothing stops a null. One is a type, the other is a warning system."],
            ["What does the `!` operator do?", "It is the **null-forgiving operator**. It tells the compiler “this is not null here” and removes the warning. It has no runtime effect, so if you are wrong you still get a `NullReferenceException`."],
            ["How would you migrate a large codebase to nullable reference types?", "Enable it **file by file or project by project** with `#nullable enable` or the project setting, start with leaf libraries, fix warnings by adding `?` where null is valid and guards where it is not, and use attributes for helper methods. Treat nullable warnings as errors once a project is clean."]
          ]
        },
        {
          id: "gc-dispose", t: "Garbage collection, IDisposable & using", level: "adv",
          tldr: "The generational GC frees managed memory automatically; unmanaged resources must be released deterministically with Dispose.",
          points: [
            "The GC is **generational**: new objects go to **Gen 0**. Survivors are promoted to **Gen 1**, then **Gen 2**. Most objects die young, so Gen 0 collections are cheap and frequent.",
            "Objects of **85,000 bytes or more** go to the **Large Object Heap** (logically Gen 2). It is not compacted by default, so it can fragment. Pool big buffers with `ArrayPool<T>`.",
            "A collection **marks** reachable objects from roots (stack variables, statics, GC handles), **sweeps** the rest, and **compacts** to remove gaps. Threads pause during parts of this.",
            "**Workstation GC** suits desktop apps; **Server GC** (default for ASP.NET Core) uses one heap per core for throughput. Background GC runs Gen 2 work concurrently.",
            "**`IDisposable.Dispose()`** releases unmanaged or expensive resources (files, sockets, DB connections) now. `using` calls it automatically, even when an exception is thrown.",
            "A **finalizer** (`~Type()`) is a safety net for unmanaged handles. It delays collection by at least one GC cycle. Prefer `SafeHandle`; call `GC.SuppressFinalize(this)` in `Dispose`.",
            "`IAsyncDisposable` with `await using` disposes asynchronously (for example, flushing a stream or closing a DB connection)."
          ],
          code: {
            src: `// using declaration: disposed at the end of the enclosing scope
using var file = File.OpenRead("data.bin");

// using statement: disposed at the end of the block
using (var reader = new StreamReader(file))
{
    Console.WriteLine(reader.ReadLine());
}

await using var conn = new SqlConnection(connectionString);
await conn.OpenAsync();

// Simple dispose pattern for a class that owns other disposables
public sealed class ReportWriter : IDisposable
{
    private readonly StreamWriter _writer = new("report.txt");
    private bool _disposed;

    public void Write(string line)
    {
        ObjectDisposedException.ThrowIf(_disposed, this);
        _writer.WriteLine(line);
    }

    public void Dispose()
    {
        if (_disposed) return;
        _writer.Dispose();
        _disposed = true;
    }
}`
          },
          tips: [
            "Calling `GC.Collect()` in production code is almost always wrong; it promotes objects and hurts throughput.",
            "Classic **managed memory leaks**: static collections that grow, event handlers that are never removed, caches without limits, and timers that keep objects alive.",
            "Do not create a new `HttpClient` per request and dispose it; that can exhaust sockets. Use `IHttpClientFactory` or one long-lived instance."
          ],
          qa: [
            ["How does garbage collection work in .NET?", "The GC is a **tracing, generational, compacting** collector. When Gen 0 fills up, it finds all objects reachable from roots, keeps them, promotes survivors to the next generation and compacts memory. Gen 1 and Gen 2 are collected less often. Because most objects are short-lived, this keeps collections cheap."],
            ["Difference between Dispose and Finalize?", "**Dispose** is called explicitly (or by `using`) to release resources **deterministically**, right now. A **finalizer** is called by the GC at some unknown time after the object becomes unreachable, on a finalizer thread. Finalizers are a fallback for unmanaged handles only; good code calls `Dispose` and suppresses finalization."],
            ["If .NET has a GC, why do we need IDisposable?", "The GC only manages **memory**. It does not know that an object holds a file handle, socket or DB connection, and it may not run for a long time. `IDisposable` lets you release those scarce resources as soon as you are done, instead of waiting for a collection."]
          ],
          hood: {
            impl: "Allocation is a pointer bump in Gen 0; collections promote survivors and compact, so older generations are scanned rarely.",
            diagram: `new object()
     │
     ▼
┌──────────┐ survives ┌──────────┐ survives ┌──────────────────┐
│  Gen 0   │ ───────► │  Gen 1   │ ───────► │      Gen 2       │
│ small,   │          │ buffer   │          │ long-lived data  │
│ frequent │          │          │          │ full GC, rare    │
└──────────┘          └──────────┘          └──────────────────┘
┌───────────────────────────────┐  ┌───────────────────────────┐
│ LOH: objects ≥ 85,000 bytes   │  │ POH: pinned objects (.NET │
│ collected with Gen 2          │  │ 5+), never moved          │
└───────────────────────────────┘  └───────────────────────────┘`,
            points: [
              "The runtime tracks old-to-young references with a **card table**, so a Gen 0 collection does not scan all of Gen 2.",
              "Since .NET 7, the GC uses **regions** instead of large fixed segments, which makes memory easier to return to the OS."
            ]
          }
        }
      ]
    },
    {
      g: "Core C# language",
      items: [
        {
          id: "oop-interfaces", t: "Properties, interfaces vs abstract classes", level: "basic",
          tldr: "Properties wrap fields with accessors; interfaces define contracts, abstract classes share code and state.",
          points: [
            "A **property** is a pair of `get`/`set` (or `init`) methods that looks like a field. Auto-properties generate the backing field for you.",
            "`init` (C# 9) allows setting only during object creation. `required` (C# 11) forces callers to set the member in the object initializer.",
            "C# 14 added the **`field` keyword**: use the compiler's backing field inside an accessor without declaring your own field.",
            "An **interface** is a contract: a class can implement many. Since C# 8 interfaces can have **default method implementations**, and since C# 11 **static abstract** members (used by generic math).",
            "An **abstract class** can have fields, constructors, and abstract plus concrete members, but a class can inherit only **one** base class.",
            "`virtual` allows overriding, `override` replaces it, `sealed` stops further overriding, and `new` hides a base member (avoid; it breaks polymorphism)."
          ],
          table: {
            head: ["", "Interface", "Abstract class"],
            rows: [
              ["Multiple inheritance", "Yes, implement many", "No, single base class"],
              ["Fields / state", "No instance fields", "Yes"],
              ["Constructors", "No", "Yes"],
              ["Default code", "Yes (C# 8 default methods)", "Yes"],
              ["Access modifiers", "Public by default", "Any"],
              ["Use for", "Capability / contract (`IComparable`)", "Shared base with common code"]
            ]
          },
          code: {
            src: `var u = new User { Email = "a@b.com", Name = "  Ann " };
Console.WriteLine(u.Name);   // Ann

public class User
{
    public required string Email { get; init; }   // must be set, then read-only
    public DateTime CreatedAt { get; } = DateTime.UtcNow;

    // C# 14: 'field' refers to the generated backing field
    public string Name
    {
        get;
        set => field = value?.Trim() ?? throw new ArgumentNullException(nameof(value));
    }
}

public interface IShape
{
    double Area();
    string Describe() => $"Shape with area {Area():F2}";  // default implementation
}

public abstract class Shape : IShape
{
    protected Shape(string name) => Name = name;
    public string Name { get; }
    public abstract double Area();
}

public sealed class Circle(double r) : Shape("circle")
{
    public override double Area() => Math.PI * r * r;
}`
          },
          tips: [
            "Default interface methods are reachable only through the interface type: `((IShape)circle).Describe()`.",
            "Prefer composition and small interfaces (Interface Segregation) over deep inheritance trees."
          ],
          qa: [
            ["Difference between an interface and an abstract class?", "An **interface** is a pure contract a class can implement many times over; it holds no instance state. An **abstract class** is a partial implementation with fields, constructors and shared logic, but you can inherit only one.\nUse an interface for a capability that unrelated types share, and an abstract class when related types share real code and state."],
            ["Field vs property?", "A **field** is raw storage. A **property** exposes data through accessor methods, so you can add validation, make it read-only or `init`-only, compute values, or change the storage later without breaking callers. Public data should be properties; fields stay private."],
            ["What is the difference between `override` and `new`?", "`override` replaces a `virtual` method, so calls through a base reference run the derived code (**polymorphism**). `new` **hides** the base method: a call through a base-typed variable still runs the base version. Hiding is rarely what you want."]
          ]
        },
        {
          id: "delegates-events", t: "Delegates, events, Func/Action & lambdas", level: "mid",
          tldr: "A delegate is a type-safe reference to a method; events restrict a delegate so only the owner can raise it.",
          points: [
            "A **delegate** is a type that represents a method signature. An instance holds one or more methods (**multicast**) and calls them in order.",
            "Built-in generic delegates: `Func<T, TResult>` (returns a value), `Action<T>` (returns `void`), `Predicate<T>` (returns `bool`). Prefer them over custom delegate types.",
            "A **lambda** (`x => x * 2`) creates a delegate or, when assigned to `Expression<Func<...>>`, an **expression tree** that can be inspected (how EF Core builds SQL).",
            "Lambdas **capture variables**, not values. The captured variable moves to a compiler-generated class on the heap (a closure).",
            "An **event** wraps a delegate field: outside code can only `+=` and `-=`. Only the declaring class can raise it. Standard signature: `EventHandler<TEventArgs>`.",
            "`static` lambdas (C# 9) cannot capture anything, which avoids accidental allocations."
          ],
          code: {
            src: `Func<int, int, int> add = (a, b) => a + b;
Action<string> log = msg => Console.WriteLine(msg);
Predicate<int> isEven = n => n % 2 == 0;
log($"{add(2, 3)} {isEven(4)}");              // 5 True

// Closures capture the variable, not its value
var actions = new List<Action>();
for (int i = 0; i < 3; i++) actions.Add(() => Console.Write(i));
actions.ForEach(a => a());                    // 333  (one shared i)
foreach (var x in new[] { 0, 1, 2 }) actions.Add(() => Console.Write(x)); // new x each time

var order = new Order();
EventHandler<OrderPlacedEventArgs> handler = (s, e) => Console.WriteLine($"Placed {e.Id}");
order.Placed += handler;
order.Place();
order.Placed -= handler;                      // unsubscribe to avoid leaks

public class Order
{
    public event EventHandler<OrderPlacedEventArgs>? Placed;

    public void Place()
    {
        // ... business logic
        Placed?.Invoke(this, new OrderPlacedEventArgs(Id: 42));
    }
}
public record OrderPlacedEventArgs(int Id);`
          },
          tips: [
            "A multicast delegate that returns a value gives you only the **last** handler's result. If one handler throws, the rest are skipped.",
            "Long-lived publishers keep subscribers alive through the event. Always unsubscribe short-lived subscribers.",
            "Copy the event to a local or use `?.Invoke` so a handler removed on another thread does not cause a null call."
          ],
          qa: [
            ["What is a delegate?", "A **delegate** is a type-safe function pointer: an object that knows a method signature and holds one or more methods matching it. You can pass it around, store it and invoke it. `Func`, `Action`, callbacks, LINQ and events all rely on delegates."],
            ["Difference between a delegate and an event?", "An **event** is a delegate with restricted access. Outside the class you can only subscribe (`+=`) or unsubscribe (`-=`); you cannot invoke it or replace the whole list with `=`. That protects the publisher from other code raising or wiping its notifications."],
            ["What is a closure and what is the loop-capture trap?", "A **closure** is a lambda plus the variables it captured. The compiler moves captured locals into a hidden heap object shared by the lambda and the method. In a `for` loop there is one `i`, so lambdas run later all see its final value. `foreach` has created a fresh variable per iteration since C# 5; for `for`, copy to a local inside the loop."]
          ]
        },
        {
          id: "generics-extensions", t: "Generics, constraints & extension methods", level: "mid",
          tldr: "Generics give type-safe reusable code without boxing; constraints say what T can do; extension methods add methods to existing types.",
          points: [
            "Generics are **reified** in .NET: `List<int>` and `List<string>` are real distinct types at runtime. Value-type instantiations get specialized code, so no boxing.",
            "Constraints: `where T : class`, `struct`, `notnull`, `unmanaged`, `new()`, a base class, an interface, or `allows ref struct` (C# 13).",
            "**Variance** on interfaces and delegates: `out T` is **covariant** (`IEnumerable<string>` to `IEnumerable<object>`), `in T` is **contravariant** (`Action<object>` to `Action<string>`).",
            "**Extension methods** are static methods in a static class whose first parameter has `this`. They are resolved at compile time; instance methods win on name clashes.",
            "C# 14 **extension members** use an `extension (Type receiver) { ... }` block and also allow extension properties and static members. C# 15 adds extension indexers.",
            "LINQ is entirely extension methods on `IEnumerable<T>` and `IQueryable<T>`."
          ],
          code: {
            src: `IEnumerable<object> objs = new List<string> { "a" };   // covariance
Console.WriteLine(Algo.Max(3, 7));                       // 7
Console.WriteLine(Algo.Sum(new[] { 1.5, 2.5 }));         // 4
Console.WriteLine("Hello world".Truncate(5));            // Hello…
Console.WriteLine("   ".IsBlank);                         // True

public static class Algo
{
    public static T Max<T>(T a, T b) where T : IComparable<T>
        => a.CompareTo(b) >= 0 ? a : b;

    // Generic math (static abstract interface members, C# 11)
    public static T Sum<T>(IEnumerable<T> items) where T : INumber<T>
    {
        T total = T.Zero;
        foreach (var x in items) total += x;
        return total;
    }
}

public class Repository<TEntity> where TEntity : class, IEntity, new()
{
    public TEntity Create() => new TEntity();
}

public static class StringExtensions
{
    // classic extension method
    public static string Truncate(this string s, int max)
        => s.Length <= max ? s : s[..max] + "…";

    // C# 14 extension block: adds an extension property
    extension(string s)
    {
        public bool IsBlank => string.IsNullOrWhiteSpace(s);
    }
}`
          },
          tips: [
            "Extension methods can be called on a null receiver; check for null inside if needed.",
            "Arrays are covariant too (`object[] arr = new string[1]`), but writing a wrong type throws `ArrayTypeMismatchException` at runtime. Generic variance is safe because it is limited to `in`/`out` positions."
          ],
          qa: [
            ["What are generic constraints? Give examples.", "**Constraints** limit which types can be used for T so the method can rely on certain members. `where T : IComparable<T>` lets you call `CompareTo`; `new()` lets you write `new T()`; `class`/`struct` restrict to reference or value types; `unmanaged` allows pointer-friendly structs."],
            ["Explain covariance and contravariance.", "**Covariance** (`out T`) lets a more specific generic type be used where a more general one is expected: an `IEnumerable<string>` is an `IEnumerable<object>`, because T only comes out. **Contravariance** (`in T`) goes the other way: an `Action<object>` can be used as an `Action<string>`, because T only goes in."],
            ["How do extension methods work?", "They are ordinary **static methods**; the `this` modifier on the first parameter lets the compiler rewrite `s.Truncate(5)` into `StringExtensions.Truncate(s, 5)`. The namespace must be imported. They cannot access private members and they lose to an instance method with the same signature."]
          ]
        },
        {
          id: "linq", t: "LINQ: deferred execution, IEnumerable vs IQueryable", level: "mid",
          tldr: "Most LINQ operators build a pipeline that runs only when enumerated; IQueryable translates the pipeline into another language like SQL.",
          points: [
            "**Deferred execution**: `Where`, `Select`, `OrderBy`, `Skip` and friends return a query object. Work happens when you `foreach`, or call `ToList`, `Count`, `First`, `Sum`, etc.",
            "Each enumeration **re-runs** the query. Multiple enumeration of a database query means multiple round trips. Materialize once with `ToList()` when you need it twice.",
            "**Streaming** operators (`Where`, `Select`) yield items one by one. **Buffering** operators (`OrderBy`, `GroupBy`, `Reverse`) must read all input first.",
            "`IEnumerable<T>` runs in memory using **delegates**. `IQueryable<T>` holds an **expression tree** that a provider translates (EF Core to SQL), so filtering happens on the server.",
            "Calling `AsEnumerable()` or `ToList()` too early pulls the whole table into memory and filters there.",
            "Know the pairs: `First` (throws if empty) vs `FirstOrDefault`; `Single` (throws if not exactly one); `Any()` vs `Count() > 0`; `Select` vs `SelectMany` (flattens)."
          ],
          table: {
            head: ["", "IEnumerable<T>", "IQueryable<T>"],
            rows: [
              ["Namespace", "System.Collections.Generic", "System.Linq"],
              ["Lambdas become", "Compiled delegates", "Expression trees"],
              ["Executes", "In memory, in your process", "In the provider (database)"],
              ["Best for", "Objects already loaded", "Remote data (EF Core, OData)"],
              ["Risk", "Loading too much data", "Methods the provider cannot translate"]
            ]
          },
          code: {
            src: `var numbers = new List<int> { 1, 2, 3 };
var query = numbers.Where(n => n > 1).Select(n => n * 10);  // nothing runs yet
numbers.Add(4);
Console.WriteLine(string.Join(",", query));   // 20,30,40  (sees the added 4)

var snapshot = query.ToList();                // runs now, once

// Method syntax and query syntax are equivalent
var bigSpenders =
    from c in customers
    where c.Orders.Sum(o => o.Total) > 1000
    orderby c.Name
    select new { c.Name, Count = c.Orders.Count };

// IQueryable: filter and paging run in SQL
var page = await db.Products
    .Where(p => p.Price > 10)
    .OrderBy(p => p.Name)
    .Skip(20).Take(10)
    .Select(p => new { p.Id, p.Name })
    .ToListAsync();

// Anti-pattern: AsEnumerable() downloads every row, then filters in memory
var slow = db.Products.AsEnumerable().Where(p => p.Price > 10).ToList();

var all = new[] { new[] { 1, 2 }, new[] { 3 } }.SelectMany(x => x);  // 1,2,3`
          },
          tips: [
            "Returning `IQueryable` from a repository leaks query composition to callers; returning `IEnumerable` after `ToList` hides it. Choose deliberately.",
            "Exceptions inside a deferred query surface when it is enumerated, not where it was written. That surprises people in tests."
          ],
          qa: [
            ["What is deferred execution in LINQ?", "**Deferred execution** means a query is just a description until you enumerate it. `Where` and `Select` return an object that runs the pipeline on `foreach` or on an operator like `ToList`, `Count` or `First`. So the query sees the data as it is at enumeration time, and enumerating twice runs it twice."],
            ["Difference between IEnumerable and IQueryable?", "**`IEnumerable<T>`** executes LINQ in memory with compiled delegates. **`IQueryable<T>`** captures the query as an **expression tree** so a provider like EF Core can translate it to SQL and run it on the database. With IQueryable, filtering, sorting and paging happen on the server, which is much cheaper for large tables."],
            ["First vs FirstOrDefault vs Single?", "`First` returns the first match and throws if there is none. `FirstOrDefault` returns `default` (null for classes) if there is none. `Single` throws if there are zero **or more than one** matches, so use it when uniqueness is a rule you want enforced, such as lookup by primary key."]
          ]
        },
        {
          id: "exceptions", t: "Exceptions & error handling", level: "basic",
          tldr: "Throw for exceptional cases, catch only what you can handle, rethrow with `throw;`, and let a global handler turn the rest into ProblemDetails.",
          points: [
            "All exceptions derive from `System.Exception`. Common ones: `ArgumentNullException`, `InvalidOperationException`, `KeyNotFoundException`, `NotSupportedException`, `OperationCanceledException`.",
            "`finally` always runs after `try`/`catch` (except when the process dies, for example from a `StackOverflowException`).",
            "`throw;` rethrows and **keeps the original stack trace**. `throw ex;` resets it to the current line. To add context, wrap it: `throw new XException(\"msg\", ex)`.",
            "**Exception filters** (`catch (HttpRequestException e) when (e.StatusCode == HttpStatusCode.NotFound)`) decide before the stack unwinds and do not lose the trace.",
            "Order `catch` blocks from most specific to most general. Avoid empty `catch {}` and catching `Exception` except at app boundaries.",
            "Exceptions are expensive. Use `TryParse` / `TryGetValue` or result types for expected failures like invalid input."
          ],
          code: {
            src: `public async Task<Order> LoadAsync(int id, CancellationToken ct)
{
    ArgumentOutOfRangeException.ThrowIfNegativeOrZero(id);
    try
    {
        return await _http.GetFromJsonAsync<Order>($"orders/{id}", ct)
               ?? throw new OrderNotFoundException(id);
    }
    catch (HttpRequestException e) when (e.StatusCode == HttpStatusCode.NotFound)
    {
        throw new OrderNotFoundException(id, e);   // wrap with context
    }
    catch (Exception e)
    {
        _log.LogError(e, "Loading order {OrderId} failed", id);
        throw;                                     // keeps stack trace
    }
    finally
    {
        _metrics.RecordAttempt();
    }
}

public sealed class OrderNotFoundException(int id, Exception? inner = null)
    : Exception($"Order {id} was not found", inner);`
          },
          tips: [
            "In ASP.NET Core, handle unhandled exceptions centrally with `UseExceptionHandler` plus `AddProblemDetails()` or an `IExceptionHandler` (.NET 8+), not try/catch in every action.",
            "Cancellation surfaces as `OperationCanceledException`. Do not log it as an error when the client disconnected."
          ],
          qa: [
            ["Difference between `throw` and `throw ex`?", "`throw;` rethrows the **same exception with its original stack trace**, so you can still see where it really failed. `throw ex;` throws it again from the current line and **resets the stack trace**, which destroys debugging information. Always use `throw;` or wrap it in a new exception with the original as `InnerException`."],
            ["What are exception filters for?", "A `when` clause lets a `catch` handle an exception **only if a condition is true**. The filter runs before the stack unwinds, so if it returns false the exception keeps its full context for outer handlers and debuggers. It is cleaner than catching, checking and rethrowing."],
            ["How do you handle errors globally in an ASP.NET Core API?", "Register `AddProblemDetails()` and `UseExceptionHandler()` early in the pipeline, optionally with a custom **`IExceptionHandler`** that maps domain exceptions to status codes (404, 409, 422). Responses follow the RFC 9457 ProblemDetails format, and stack traces are shown only in Development."]
          ]
        },
        {
          id: "modern-csharp", t: "Pattern matching & modern C# (12–15)", level: "mid",
          tldr: "Patterns test shape and values in `is` and `switch` expressions; recent versions added collection expressions, primary constructors, `field`, extension members and unions.",
          points: [
            "Pattern kinds: **type** (`o is string s`), **constant** (`is null`), **relational** (`> 0`), **logical** (`and`, `or`, `not`), **property** (`{ Age: > 18 }`), **positional** (`(0, 0)`), **list** (`[1, .., 9]`, C# 11).",
            "A **switch expression** returns a value, and the compiler warns when it is not exhaustive.",
            "C# 12 (.NET 8): primary constructors for classes, **collection expressions** (`int[] a = [1, 2, 3];`, spread `..`), default lambda parameters, `alias any type`.",
            "C# 13 (.NET 9): `params` collections (`params ReadOnlySpan<T>`), the new `System.Threading.Lock` type, `\\e` escape, partial properties.",
            "C# 14 (.NET 10 LTS): **extension members**, the **`field`** keyword, null-conditional assignment (`a?.B = c`), `nameof` on unbound generics, more implicit `Span` conversions.",
            "C# 15 (.NET 11): **union types** (`public union Pet(Cat, Dog);`), **closed** class hierarchies for exhaustive switches, collection expression arguments (`[with(capacity: 10), ..items]`), labeled `break`/`continue`."
          ],
          code: {
            src: `static string Classify(object? o) => o switch
{
    null                          => "null",
    int n when n < 0              => "negative int",
    int and (0 or 1)              => "bit",
    string { Length: 0 }          => "empty string",
    string s                      => $"string of {s.Length}",
    Point(0, 0)                   => "origin",
    int[] and [var first, .., var last] => $"array {first}..{last}",
    _                             => "something else"
};

static decimal Discount(Customer c) => c switch
{
    { IsVip: true, Years: >= 5 } => 0.20m,
    { IsVip: true }              => 0.10m,
    { Years: > 2 and <= 5 }      => 0.05m,
    _                            => 0m
};

// C# 12 collection expressions with spread
int[] head = [1, 2];
List<int> all = [..head, 3, 4];

public record Point(int X, int Y);
public record Customer(bool IsVip, int Years);`
          },
          tips: [
            "`is not null` is preferred over `!= null` because it cannot be changed by an overloaded `!=` operator.",
            "Order matters in switch expressions: the first matching arm wins, and the compiler errors on arms that can never match."
          ],
          qa: [
            ["What is pattern matching in C#?", "**Pattern matching** tests a value against a shape and can extract parts in the same step. You use it in `is` expressions and `switch` statements or expressions: type checks with a new variable, property patterns, relational ranges, `and`/`or`/`not` and list patterns. It replaces long chains of casts and `if`s."],
            ["What are the latest C# and .NET versions?", "**.NET 10** (November 2025) is the current **LTS** with **C# 14**, which added extension members, the `field` keyword and null-conditional assignment. **.NET 11** (November 2026) is an STS release with **C# 15**, which adds union types and closed hierarchies. Production teams usually standardize on the LTS."],
            ["Name a few C# features from the last few versions you actually use.", "Records and `init` (C# 9), file-scoped namespaces and global usings (C# 10), `required` members and raw string literals (C# 11), primary constructors and collection expressions (C# 12), and the `field` keyword and extension blocks (C# 14). A good answer ties each to a real benefit, like less boilerplate or safer immutability."]
          ]
        }
      ]
    },
    {
      g: "Async & concurrency",
      items: [
        {
          id: "async-await", t: "async/await, Task, ConfigureAwait & deadlocks", level: "adv",
          tldr: "`await` releases the thread until the awaited work finishes, then resumes the rest of the method; blocking on async code can deadlock or starve the thread pool.",
          points: [
            "A **`Task`** represents an operation that will complete later; `Task<T>` also carries a result. `async` lets a method use `await`; it does not create a thread by itself.",
            "For **I/O-bound** work (HTTP, DB, files) `await` uses no thread while waiting. For **CPU-bound** work, use `Task.Run` to move it to the thread pool (in UI apps, not in ASP.NET request code).",
            "After `await`, the continuation resumes on the captured **SynchronizationContext** (UI thread, legacy ASP.NET) if there is one; otherwise on a thread-pool thread. ASP.NET Core has **no** SynchronizationContext.",
            "**`ConfigureAwait(false)`** says “do not resume on the captured context”. Use it in library code. It is unnecessary in ASP.NET Core app code but harmless.",
            "**Deadlock**: on a UI thread, `GetAsync().Result` blocks the thread while the continuation waits for that same thread. In ASP.NET Core, blocking causes **thread-pool starvation** instead.",
            "`async void` cannot be awaited and its exceptions crash the process; use it only for event handlers. Return `Task` otherwise.",
            "`ValueTask<T>` avoids an allocation when results are often synchronous, but must be awaited **only once**. Pass a **`CancellationToken`** through every async call."
          ],
          table: {
            head: ["Need", "Use", "Avoid"],
            rows: [
              ["Run several I/O calls in parallel", "`await Task.WhenAll(t1, t2)`", "Awaiting one by one in a loop"],
              ["First one wins / timeout", "`Task.WhenAny`, `WaitAsync(timeout)`", "`Thread.Sleep`"],
              ["Delay", "`await Task.Delay(ms, ct)`", "`Thread.Sleep` (blocks)"],
              ["Get a result in sync code", "Make the caller async", "`.Result`, `.Wait()`, `GetAwaiter().GetResult()`"],
              ["Stream results", "`IAsyncEnumerable<T>` + `await foreach`", "Building a huge list first"],
              ["Mutual exclusion across await", "`SemaphoreSlim.WaitAsync()`", "`lock` (cannot contain `await`)"]
            ]
          },
          code: {
            src: `public async Task<Dashboard> LoadAsync(int userId, CancellationToken ct)
{
    // start both, then await together: total time ≈ the slower call
    Task<User> userTask = _users.GetAsync(userId, ct);
    Task<IReadOnlyList<Order>> ordersTask = _orders.ForUserAsync(userId, ct);
    await Task.WhenAll(userTask, ordersTask);

    return new Dashboard(userTask.Result, ordersTask.Result); // safe: already completed
}

// Library code: don't capture the caller's context
public async Task<string> ReadConfigAsync(string path)
{
    using var reader = new StreamReader(path);
    return await reader.ReadToEndAsync().ConfigureAwait(false);
}

// Classic WinForms/WPF deadlock:
// private void Button_Click(object s, EventArgs e)
// {
//     var text = DownloadAsync().Result;   // UI thread blocks here...
// }                                        // ...continuation needs the UI thread

// Streaming with IAsyncEnumerable
public async IAsyncEnumerable<int> CountAsync([EnumeratorCancellation] CancellationToken ct = default)
{
    for (int i = 0; i < 3; i++)
    {
        await Task.Delay(100, ct);
        yield return i;
    }
}
// usage: await foreach (var n in CountAsync(ct)) Console.WriteLine(n);`
          },
          tips: [
            "Do not wrap I/O in `Task.Run` inside ASP.NET Core; it only moves work to another pool thread and adds overhead.",
            "Exceptions in a `Task` are stored and rethrown at `await`. With `Task.WhenAll`, `await` throws the first; the task's `.Exception` holds all of them.",
            "`Parallel.ForEachAsync` (.NET 6+) gives bounded concurrency for many async jobs."
          ],
          qa: [
            ["What actually happens at an `await`?", "If the task is already complete, the method just continues synchronously. Otherwise the compiler-generated **state machine** saves its state, registers the rest of the method as a **continuation** on the task, and returns to the caller. No thread waits. When the task completes, the continuation runs on the captured context or the thread pool."],
            ["Why can `.Result` deadlock?", "In an environment with a **single-threaded SynchronizationContext** (WinForms, WPF, old ASP.NET), `.Result` blocks that thread. The awaited method wants to resume on the same context, which is blocked, so neither side can progress. Fix it by going **async all the way**; `ConfigureAwait(false)` in the library is a second line of defence."],
            ["Is `ConfigureAwait(false)` needed in ASP.NET Core?", "Not for deadlocks, because ASP.NET Core has **no SynchronizationContext**; continuations already run on the thread pool. Library authors should still use it, because their code may be called from a UI app. In application code it is optional."],
            ["Difference between Task and Thread?", "A **Thread** is an OS-level worker you manage directly. A **Task** is a higher-level promise of a result: it may run on a pool thread, or represent I/O with no thread at all. Tasks support continuations, cancellation, composition (`WhenAll`) and `await`. You rarely create threads in modern .NET."]
          ],
          hood: {
            impl: "The compiler rewrites an async method into a struct state machine whose MoveNext runs until the next incomplete await, then returns.",
            diagram: `caller ──► LoadAsync() ──► MoveNext()  state = 0
                              │ run code up to 'await'
                              │ task done? ── yes ──► keep going
                              │      no
                              ▼
               save state = 1, register continuation
               return Task to caller (thread is free)
                              │
        I/O completes ─────── ▼
        continuation scheduled on SyncContext / thread pool
                              │
                         MoveNext()  state = 1 → rest of method
                              ▼
                 set result on Task → callers resume`,
            points: [
              "The state machine starts as a **struct** on the stack and is boxed to the heap only when the method actually suspends.",
              "Locals that live across an `await` become fields of the state machine, which is why `ref` locals and `Span<T>` cannot cross an `await`."
            ]
          }
        }
      ]
    },
    {
      g: "ASP.NET Core",
      items: [
        {
          id: "middleware", t: "Hosting & the middleware pipeline", level: "basic",
          tldr: "Each request flows through an ordered chain of middleware; each piece can act, call `next`, or short-circuit.",
          points: [
            "`WebApplication.CreateBuilder(args)` sets up the **host**: Kestrel web server, configuration, logging and the DI container. `builder.Build()` creates the app; `app.Run()` starts it.",
            "**Middleware** is a component with access to `HttpContext` and a `next` delegate. `app.Use(...)` adds one that can call `next`; `app.Run(...)` is terminal; `app.Map(\"/path\", ...)` branches.",
            "Order is everything: middleware runs **top to bottom** for the request and **bottom to top** for the response.",
            "Typical order: exception handler → HSTS → HTTPS redirection → static files → routing → CORS → **authentication → authorization** → custom middleware → endpoints.",
            "Short-circuiting: static files, CORS preflight and auth failures can return a response without calling `next`.",
            "Write class-based middleware with an `InvokeAsync(HttpContext ctx)` method. Constructor-injected services are effectively singletons; inject **scoped** services as `InvokeAsync` parameters."
          ],
          code: {
            src: `var builder = WebApplication.CreateBuilder(args);
builder.Services.AddProblemDetails();
builder.Services.AddAuthentication().AddJwtBearer();
builder.Services.AddAuthorization();

var app = builder.Build();

app.UseExceptionHandler();
app.UseHttpsRedirection();
app.UseAuthentication();
app.UseAuthorization();

// inline middleware
app.Use(async (ctx, next) =>
{
    var sw = Stopwatch.StartNew();
    await next(ctx);                                  // call the rest of the pipeline
    app.Logger.LogInformation("{Path} took {Ms} ms", ctx.Request.Path, sw.ElapsedMilliseconds);
});

app.UseMiddleware<CorrelationIdMiddleware>();
app.MapGet("/ping", () => "pong");
app.Run();

public sealed class CorrelationIdMiddleware(RequestDelegate next)
{
    public async Task InvokeAsync(HttpContext ctx, ILogger<CorrelationIdMiddleware> log)
    {
        var id = ctx.Request.Headers["X-Correlation-Id"].FirstOrDefault() ?? Guid.NewGuid().ToString();
        ctx.Response.Headers["X-Correlation-Id"] = id;
        using (log.BeginScope("CorrelationId:{CorrelationId}", id))
            await next(ctx);
    }
}`
          },
          tips: [
            "Do not write to the response after calling `next` if the response has already started; check `ctx.Response.HasStarted`.",
            "`UseAuthorization` placed before `UseAuthentication` means the user is always anonymous during authorization."
          ],
          qa: [
            ["What is middleware in ASP.NET Core?", "**Middleware** is software assembled into a pipeline to handle requests and responses. Each component gets the `HttpContext`, can do work before and after calling the next component, or can **short-circuit** by writing a response itself. Logging, auth, CORS, exception handling and routing are all middleware."],
            ["Difference between `Use`, `Run` and `Map`?", "`Use` adds middleware that may call `next`, so the pipeline continues. `Run` adds **terminal** middleware that never calls `next`. `Map` creates a **branch** of the pipeline for a path prefix. `MapGet`/`MapPost` are different: they define endpoints for routing."],
            ["Why does middleware order matter? Give an example.", "Requests pass through middleware in **registration order**, so each step only sees what earlier steps prepared. Authentication must run before authorization, otherwise `HttpContext.User` is empty. The exception handler must be first so it wraps everything after it. CORS must run before auth so preflight requests get answered."],
            ["Middleware vs filters?", "**Middleware** sees every request at the HTTP level and knows nothing about MVC actions. **Filters** run inside the MVC/endpoint layer, around a specific action, with access to model binding results, action arguments and the action result. Use middleware for cross-cutting HTTP concerns and filters for action-specific ones."]
          ],
          hood: {
            impl: "At startup, the middleware delegates are composed into one nested `RequestDelegate`; each wraps the next like layers of an onion.",
            diagram: `request ─►┌─────────────────────────────────────────────┐
          │ ExceptionHandler                            │
          │  ┌───────────────────────────────────────┐  │
          │  │ Routing (picks endpoint)              │  │
          │  │  ┌─────────────────────────────────┐  │  │
          │  │  │ Authentication (sets User)      │  │  │
          │  │  │  ┌───────────────────────────┐  │  │  │
          │  │  │  │ Authorization (policies)  │  │  │  │
          │  │  │  │  ┌─────────────────────┐  │  │  │  │
          │  │  │  │  │ Endpoint / action   │  │  │  │  │
          │  │  │  │  └─────────────────────┘  │  │  │  │
          │  │  │  └───────────────────────────┘  │  │  │
          │  │  └─────────────────────────────────┘  │  │
          │  └───────────────────────────────────────┘  │
response ◄└─────────────────────────────────────────────┘`,
            points: [
              "`UseRouting` matches the URL to an endpoint and stores it on `HttpContext`, so later middleware (auth, CORS) can read its metadata such as `[Authorize]`.",
              "`WebApplication` adds `UseRouting` and `UseEndpoints` automatically if you do not call them; endpoints run at the end of the pipeline."
            ]
          }
        },
        {
          id: "dependency-injection", t: "Dependency injection & service lifetimes", level: "adv",
          tldr: "The built-in container creates services as singleton, scoped (per request) or transient; a longer-lived service must never hold a shorter-lived one.",
          points: [
            "Register in `builder.Services`; consume through **constructor injection** (or parameters in minimal API handlers and `InvokeAsync`).",
            "**Singleton**: one instance for the app's life; must be thread-safe. **Scoped**: one per request (DI scope). **Transient**: a new instance every time it is resolved.",
            "**Captive dependency**: a singleton that takes a scoped service keeps it alive forever (for example, a `DbContext` shared across all requests). In Development, **scope validation** throws at startup or resolve time for this.",
            "To use scoped services from a singleton or `BackgroundService`, inject `IServiceScopeFactory` and create a scope per unit of work.",
            "The container **disposes** the `IDisposable` services it created at the end of their scope (or app shutdown for singletons).",
            "**Keyed services** (.NET 8): `AddKeyedSingleton<ICache, RedisCache>(\"redis\")` and `[FromKeyedServices(\"redis\")]` to pick an implementation by key."
          ],
          table: {
            head: ["Lifetime", "Instances", "Typical services", "Watch out for"],
            rows: [
              ["Singleton", "One per app", "Caches, config wrappers, `HttpClient` handlers", "Thread safety; capturing scoped services"],
              ["Scoped", "One per request", "`DbContext`, unit of work, current user", "Resolving from root provider"],
              ["Transient", "One per resolve", "Lightweight stateless helpers", "Disposable transients held until scope ends"]
            ]
          },
          code: {
            src: `builder.Services.AddSingleton<IClock, SystemClock>();
builder.Services.AddScoped<IOrderService, OrderService>();
builder.Services.AddTransient<IEmailBuilder, EmailBuilder>();
builder.Services.AddDbContext<AppDb>(o => o.UseNpgsql(cs));   // scoped by default
builder.Services.AddHttpClient<GitHubClient>();                // typed client via IHttpClientFactory
builder.Services.AddKeyedSingleton<IStorage, S3Storage>("s3");
builder.Services.AddHostedService<CleanupWorker>();

var app = builder.Build();
app.MapGet("/files/{id}", ([FromKeyedServices("s3")] IStorage storage, string id) => storage.Get(id));

// BAD: captive dependency, AppDb lives as long as the singleton
public class PriceCache(AppDb db) { /* registered as singleton */ }

// GOOD: create a scope per unit of work
public sealed class CleanupWorker(IServiceScopeFactory scopes) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        while (!ct.IsCancellationRequested)
        {
            using (var scope = scopes.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<AppDb>();
                await db.Sessions.Where(s => s.Expired).ExecuteDeleteAsync(ct);
            }
            await Task.Delay(TimeSpan.FromMinutes(5), ct);
        }
    }
}`
          },
          tips: [
            "Avoid the **service locator** pattern (`GetService` everywhere); it hides dependencies. Use it only at composition roots like the worker above.",
            "Turn on scope validation outside Development too: `builder.Host.UseDefaultServiceProvider(o => { o.ValidateScopes = true; o.ValidateOnBuild = true; });`.",
            "Registering the same interface twice: `GetService<T>` returns the **last** one, `GetServices<T>` returns all. `TryAdd*` registers only if missing."
          ],
          qa: [
            ["Explain singleton, scoped and transient.", "**Singleton**: created once and shared by every request, so it must be thread-safe. **Scoped**: one instance per DI scope, which in ASP.NET Core is one per HTTP request; `DbContext` is the classic example. **Transient**: a new instance each time it is requested, good for light stateless services."],
            ["What is a captive dependency and how do you fix it?", "It happens when a service depends on something with a **shorter lifetime**, such as a singleton taking a scoped `DbContext`. The scoped object gets captured and shared across requests and threads, leading to stale data and concurrency bugs. Fix it by changing the lifetimes, or by injecting `IServiceScopeFactory` and creating a scope when needed. Scope validation catches it in Development."],
            ["How do you use a DbContext inside a hosted service?", "A `BackgroundService` is a **singleton**, so you cannot inject a scoped `DbContext` directly. Inject `IServiceScopeFactory`, create a scope for each unit of work, resolve the context from `scope.ServiceProvider`, and dispose the scope afterwards. Alternatively use `IDbContextFactory<T>`."],
            ["Why use DI at all?", "**Dependency injection** decouples classes from concrete implementations, so you can swap them (for example, a fake in tests), centralize lifetimes and disposal, and keep constructors honest about what a class needs. It is how ASP.NET Core itself is built."]
          ]
        },
        {
          id: "apis-routing", t: "Minimal APIs vs controllers, routing, binding, validation & filters", level: "mid",
          tldr: "Both styles share routing and binding; minimal APIs are lighter, controllers add conventions and the MVC filter pipeline.",
          points: [
            "**Minimal APIs** map handlers directly (`app.MapGet(...)`), with groups via `MapGroup`. Less ceremony, faster startup, Native AOT friendly.",
            "**Controllers** (`[ApiController]` + `ControllerBase`) group actions in classes and give automatic 400 responses on invalid models, binding source inference and the full filter pipeline.",
            "**Routing** matches URL and HTTP method to an endpoint. Route templates support constraints: `{id:int}`, `{slug:alpha}`, optional `{page?}`, defaults.",
            "**Model binding** sources: route, query, header, body (JSON), form, and DI services. Attributes: `[FromRoute]`, `[FromQuery]`, `[FromBody]`, `[FromHeader]`, `[FromServices]`, `[AsParameters]`.",
            "**Validation**: DataAnnotations (`[Required]`, `[Range]`, `[EmailAddress]`) or FluentValidation. Controllers check `ModelState` automatically; minimal APIs get built-in validation in .NET 10 with `builder.Services.AddValidation()`.",
            "**Filters** (MVC) run in order: authorization → resource → model binding → action → exception → result. Minimal APIs use **endpoint filters** (`AddEndpointFilter`).",
            "Return types: `Results.Ok(...)` / `TypedResults.NotFound()` in minimal APIs; `ActionResult<T>` / `IActionResult` in controllers."
          ],
          table: {
            head: ["", "Minimal APIs", "Controllers"],
            rows: [
              ["Style", "Lambdas or static methods", "Classes with action methods"],
              ["Grouping", "`MapGroup(\"/api/orders\")`", "Controller class + `[Route]`"],
              ["Filters", "Endpoint filters", "Action, resource, result, exception filters"],
              ["Validation", "`AddValidation()` (.NET 10) or manual", "Automatic with `[ApiController]`"],
              ["Native AOT", "Supported", "Not supported"],
              ["Good for", "Microservices, small/medium APIs", "Large APIs, teams used to MVC conventions"]
            ]
          },
          code: [
            {
              title: "Minimal API with group, binding, validation and a filter",
              src: `builder.Services.AddValidation();   // .NET 10: validates DataAnnotations on minimal API params

var orders = app.MapGroup("/api/orders").RequireAuthorization();

orders.MapGet("/{id:int}", async Task<Results<Ok<OrderDto>, NotFound>> (int id, AppDb db) =>
    await db.Orders.AsNoTracking().Where(o => o.Id == id)
        .Select(o => new OrderDto(o.Id, o.Total)).FirstOrDefaultAsync() is { } dto
        ? TypedResults.Ok(dto)
        : TypedResults.NotFound());

orders.MapPost("/", async (CreateOrder cmd, AppDb db) =>
{
    var order = new Order { CustomerId = cmd.CustomerId, Total = cmd.Total };
    db.Orders.Add(order);
    await db.SaveChangesAsync();
    return TypedResults.Created($"/api/orders/{order.Id}", order.Id);
})
.AddEndpointFilter(async (ctx, next) =>
{
    var started = Stopwatch.GetTimestamp();
    var result = await next(ctx);
    Console.WriteLine($"took {Stopwatch.GetElapsedTime(started).TotalMilliseconds} ms");
    return result;
});

public record CreateOrder([Required] int CustomerId, [Range(0.01, 100_000)] decimal Total);
public record OrderDto(int Id, decimal Total);`
            },
            {
              title: "Controller equivalent",
              src: `[ApiController]
[Route("api/[controller]")]
public class OrdersController(AppDb db) : ControllerBase
{
    [HttpGet("{id:int}")]
    public async Task<ActionResult<OrderDto>> Get(int id, CancellationToken ct)
    {
        var dto = await db.Orders.AsNoTracking()
            .Where(o => o.Id == id)
            .Select(o => new OrderDto(o.Id, o.Total))
            .FirstOrDefaultAsync(ct);
        return dto is null ? NotFound() : Ok(dto);
    }

    [HttpPost]
    [ServiceFilter(typeof(AuditFilter))]
    public async Task<IActionResult> Create([FromBody] CreateOrder cmd)
    {
        // [ApiController] already returned 400 ValidationProblemDetails if cmd is invalid
        var order = new Order { CustomerId = cmd.CustomerId, Total = cmd.Total };
        db.Orders.Add(order);
        await db.SaveChangesAsync();
        return CreatedAtAction(nameof(Get), new { id = order.Id }, order.Id);
    }
}

public class AuditFilter(ILogger<AuditFilter> log) : IAsyncActionFilter
{
    public async Task OnActionExecutionAsync(ActionExecutingContext ctx, ActionExecutionDelegate next)
    {
        log.LogInformation("Calling {Action}", ctx.ActionDescriptor.DisplayName);
        var executed = await next();
        if (executed.Exception is null) log.LogInformation("Done");
    }
}`
            }
          ],
          tips: [
            "Never bind request bodies straight to EF entities (**over-posting**). Use input DTOs.",
            "Route constraints are for routing, not validation: `{id:int}` with `abc` gives 404, not 400.",
            "`[ServiceFilter]` resolves the filter from DI (register it); `[TypeFilter]` creates it with DI arguments without registration."
          ],
          qa: [
            ["Minimal APIs or controllers: which would you choose?", "Both are fully supported and share routing, binding, auth and OpenAPI. **Minimal APIs** have less ceremony, better performance and Native AOT support, so they suit microservices and new APIs. **Controllers** fit large APIs where teams want conventions, attribute-based filters and automatic model validation. Many teams now start with minimal APIs plus `MapGroup` for structure."],
            ["How does model binding decide where a parameter comes from?", "With `[ApiController]` or minimal APIs, **inference** rules apply: complex types come from the **body** (JSON), simple types that match a route parameter come from the **route**, other simple types from the **query string**, and registered services from **DI**. You override this with `[FromQuery]`, `[FromHeader]`, `[FromBody]` and similar attributes."],
            ["What filter types exist and in what order do they run?", "**Authorization** filters run first, then **resource** filters (good for caching), then model binding, then **action** filters around the action, then **result** filters around the result execution. **Exception** filters handle unhandled exceptions from actions. Minimal APIs have one kind: endpoint filters that wrap the handler."],
            ["How do you validate input in ASP.NET Core?", "Use **DataAnnotations** on DTOs or a library like FluentValidation. In controllers, `[ApiController]` checks `ModelState` and returns a **400 ValidationProblemDetails** automatically. In minimal APIs, .NET 10 adds `AddValidation()`; before that you used an endpoint filter or validated manually. Business rules still belong in the domain/service layer."]
          ]
        },
        {
          id: "config-logging", t: "Configuration, options pattern & logging", level: "mid",
          tldr: "Configuration merges many sources by priority; bind sections to typed options classes; log with structured message templates through ILogger<T>.",
          points: [
            "Default sources, **later wins**: `appsettings.json` → `appsettings.{Environment}.json` → user secrets (Development) → **environment variables** → **command-line args**.",
            "Keys are hierarchical with `:` (`Jwt:Issuer`). In environment variables use a double underscore: `Jwt__Issuer`. The environment comes from `ASPNETCORE_ENVIRONMENT` (or `DOTNET_ENVIRONMENT`).",
            "**Options pattern**: bind a section to a class with `services.AddOptions<T>().Bind(...)` or `Configure<T>(...)`, then inject `IOptions<T>`, `IOptionsSnapshot<T>` or `IOptionsMonitor<T>`.",
            "Validate options at startup with `.ValidateDataAnnotations().ValidateOnStart()` so bad config fails fast.",
            "Never put secrets in `appsettings.json`. Use user secrets locally and Key Vault / environment variables / a secret store in production.",
            "**Logging**: inject `ILogger<T>`. Use **message templates** (`\"Order {OrderId} paid\"`) not interpolation, so providers like Serilog or OpenTelemetry store `OrderId` as a field. Levels: Trace, Debug, Information, Warning, Error, Critical.",
            "For hot paths, the **`[LoggerMessage]`** source generator creates fast, allocation-free logging methods."
          ],
          table: {
            head: ["Interface", "Lifetime", "Picks up config changes?", "Use when"],
            rows: [
              ["`IOptions<T>`", "Singleton", "No, read once", "Settings that never change at runtime"],
              ["`IOptionsSnapshot<T>`", "Scoped", "Yes, per request", "Per-request fresh values; named options"],
              ["`IOptionsMonitor<T>`", "Singleton", "Yes, live + `OnChange`", "Singletons/background services needing reloads"]
            ]
          },
          code: {
            src: `// appsettings.json: { "Smtp": { "Host": "smtp.example.com", "Port": 587 } }
builder.Services.AddOptions<SmtpOptions>()
    .Bind(builder.Configuration.GetSection(SmtpOptions.Section))
    .ValidateDataAnnotations()
    .ValidateOnStart();
builder.Services.AddSingleton<EmailSender>();

// Bad: string interpolation loses structure and always allocates
// log.LogInformation($"Order {id} paid");
// Good:
// log.LogInformation("Order {OrderId} paid", id);

public sealed class SmtpOptions
{
    public const string Section = "Smtp";
    [Required] public string Host { get; set; } = "";
    [Range(1, 65535)] public int Port { get; set; }
}

public partial class EmailSender(IOptionsMonitor<SmtpOptions> options, ILogger<EmailSender> log)
{
    private readonly ILogger<EmailSender> _logger = log;   // field used by [LoggerMessage]

    public Task SendAsync(string to)
    {
        var smtp = options.CurrentValue;                     // latest values
        LogSending(to, smtp.Host);
        return Task.CompletedTask;
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "Sending mail to {To} via {Host}")]
    private partial void LogSending(string to, string host);
}`
          },
          tips: [
            "`IOptionsSnapshot` cannot be injected into a singleton (it is scoped). Use `IOptionsMonitor` there.",
            "Set log levels per category in config (`Logging:LogLevel:Microsoft.AspNetCore = Warning`) to cut noise without code changes."
          ],
          qa: [
            ["How does configuration precedence work?", "Configuration providers are added in order and **later providers override earlier ones** for the same key. By default: appsettings.json, then the environment-specific file, then user secrets in Development, then environment variables, then command-line arguments. So an environment variable `ConnectionStrings__Db` overrides the JSON value."],
            ["IOptions vs IOptionsSnapshot vs IOptionsMonitor?", "**`IOptions<T>`** is a singleton computed once; changes need a restart. **`IOptionsSnapshot<T>`** is scoped and recomputed for each request, so it sees reloaded files. **`IOptionsMonitor<T>`** is a singleton that always returns the current value and raises `OnChange`, which makes it the choice for singletons and background services."],
            ["Why use message templates instead of string interpolation in logs?", "With **structured logging**, the template and the values are stored separately, so you can search and aggregate by `OrderId` in tools like Seq, Elastic or Application Insights. Interpolation produces a flat string and also builds it even when that log level is disabled."]
          ]
        },
        {
          id: "auth", t: "Authentication & authorization (JWT, policies)", level: "adv",
          tldr: "Authentication works out who the caller is (sets `HttpContext.User`); authorization decides what they may do using roles, claims and policies.",
          points: [
            "**Authentication** reads credentials (cookie, JWT bearer token, API key) and builds a `ClaimsPrincipal`. **Authorization** checks that principal against requirements.",
            "**JWT bearer**: the client sends `Authorization: Bearer <token>`. The API validates the **signature**, issuer, audience and expiry, then maps claims to `User`. It is stateless; no server session.",
            "Status codes: **401 Unauthorized** = not authenticated (missing or invalid token). **403 Forbidden** = authenticated but not allowed.",
            "Apply rules with `[Authorize]`, `[Authorize(Roles = \"Admin\")]`, `[Authorize(Policy = \"...\")]`, `[AllowAnonymous]`, or `.RequireAuthorization(...)` on minimal API endpoints and groups.",
            "**Policy-based authorization**: a policy is a set of requirements (role, claim, custom `IAuthorizationRequirement` + handler). Use it for rules like “owns the resource” or “age ≥ 18”.",
            "Keep access tokens short-lived and use refresh tokens. Do not put secrets or personal data in a JWT payload; it is only Base64Url-encoded, not encrypted."
          ],
          code: {
            src: `builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(o =>
    {
        o.Authority = "https://login.example.com/";     // fetches signing keys (OIDC discovery)
        o.Audience = "orders-api";
        o.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromMinutes(1)
        };
    });

builder.Services.AddAuthorizationBuilder()
    .AddPolicy("AdminOnly", p => p.RequireRole("admin"))
    .AddPolicy("CanRefund", p => p.RequireClaim("permission", "orders:refund"))
    .AddPolicy("Adult", p => p.AddRequirements(new MinimumAgeRequirement(18)));
builder.Services.AddSingleton<IAuthorizationHandler, MinimumAgeHandler>();

app.UseAuthentication();
app.UseAuthorization();

app.MapPost("/orders/{id}/refund", (int id) => Results.NoContent())
   .RequireAuthorization("CanRefund");

public record MinimumAgeRequirement(int Age) : IAuthorizationRequirement;

public class MinimumAgeHandler : AuthorizationHandler<MinimumAgeRequirement>
{
    protected override Task HandleRequirementAsync(AuthorizationHandlerContext ctx, MinimumAgeRequirement req)
    {
        var dob = ctx.User.FindFirst("birthdate")?.Value;
        if (dob is not null && DateTime.Parse(dob).AddYears(req.Age) <= DateTime.UtcNow)
            ctx.Succeed(req);
        return Task.CompletedTask;
    }
}`
          },
          tips: [
            "Resource-based checks (does this user own order 42?) need the loaded resource: call `IAuthorizationService.AuthorizeAsync(User, order, \"Owner\")` inside the handler.",
            "Set a **fallback policy** (`options.FallbackPolicy = new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build()`) so new endpoints are secure by default."
          ],
          qa: [
            ["Difference between authentication and authorization?", "**Authentication** answers “who are you?”: it validates credentials and produces a `ClaimsPrincipal`. **Authorization** answers “are you allowed to do this?”: it evaluates roles, claims or policies against that principal. In the pipeline, authentication middleware must run first. Failing authentication gives 401; failing authorization gives 403."],
            ["How does JWT bearer authentication work in ASP.NET Core?", "The client gets a signed token from an identity provider and sends it in the `Authorization: Bearer` header. The **JwtBearer handler** validates the signature with the issuer's keys, checks issuer, audience and expiry, then turns the claims into `HttpContext.User`. No session is stored, so any server instance can validate the token."],
            ["How would you revoke a JWT before it expires?", "JWTs are **self-contained**, so you cannot un-issue them. Options: keep access tokens short-lived (minutes) and revoke the **refresh token**; keep a deny list of token IDs (`jti`) in a fast store such as Redis; or bump a security stamp claim that the API checks. Each adds some state back in exchange for control."]
          ]
        }
      ]
    },
    {
      g: "Data access & testing",
      items: [
        {
          id: "efcore", t: "EF Core: DbContext, tracking, migrations, loading & N+1", level: "adv",
          tldr: "EF Core maps LINQ to SQL through a scoped DbContext; performance comes from no-tracking reads, projections, eager loading and avoiding N+1 queries.",
          points: [
            "**`DbContext`** is a **unit of work**: it tracks loaded entities and saves all changes in one `SaveChanges` transaction. It is **not thread-safe** and is registered as **scoped**. `AddDbContextPool` reuses instances.",
            "**Tracking** queries (default) store a snapshot of each entity so changes are detected. **`AsNoTracking()`** skips that for read-only data: faster and less memory. `AsNoTrackingWithIdentityResolution()` still de-duplicates entities.",
            "**Migrations** version the schema from your model: `dotnet ef migrations add AddOrders`, `dotnet ef database update`, or generate an idempotent SQL script / migration bundle for production deployments.",
            "Loading related data: **eager** (`Include` / `ThenInclude`), **explicit** (`Entry(x).Collection(...).LoadAsync()`), **lazy** (proxies + `virtual` navigations, loads on first access).",
            "**N+1 problem**: one query for parents plus one query per parent for children, usually from lazy loading in a loop. Fix with `Include`, a projection with `Select`, or batching.",
            "Large `Include` graphs can cause a **cartesian explosion**; `AsSplitQuery()` runs one SQL query per collection instead.",
            "Bulk updates and deletes without loading entities: `ExecuteUpdateAsync` / `ExecuteDeleteAsync` (EF Core 7+). Raw SQL: `FromSql($\"...\")` with interpolation is parameterized and safe."
          ],
          table: {
            title: "Loading strategies",
            head: ["Strategy", "How", "Queries", "When to use"],
            rows: [
              ["Eager", "`Include(o => o.Items)`", "1 (or 1 per collection with split query)", "You know you need the related data"],
              ["Explicit", "`Entry(o).Collection(x => x.Items).LoadAsync()`", "1 extra, on demand", "Conditionally load for one entity"],
              ["Lazy", "`UseLazyLoadingProxies()` + `virtual` props", "1 per navigation access", "Rarely in web APIs; easy N+1"],
              ["Projection", "`Select(o => new Dto(...))`", "1, only needed columns", "Read models and API responses"]
            ]
          },
          code: {
            src: `// N+1: 1 query for customers + 1 per customer when Orders is lazy-loaded
foreach (var c in await db.Customers.ToListAsync())
    Console.WriteLine(c.Orders.Count);

// Fix 1: eager loading
var withOrders = await db.Customers.Include(c => c.Orders).AsNoTracking().ToListAsync();

// Fix 2 (best for APIs): projection, one query, only needed columns
var summary = await db.Customers
    .Select(c => new { c.Name, OrderCount = c.Orders.Count })
    .ToListAsync();

// Tracked update: change detection generates UPDATE for changed columns only
var order = await db.Orders.FindAsync(id);
order!.Status = OrderStatus.Shipped;
await db.SaveChangesAsync();

// Set-based update without loading entities
await db.Orders.Where(o => o.CreatedAt < cutoff)
    .ExecuteUpdateAsync(s => s.SetProperty(o => o.Status, OrderStatus.Archived));

public class AppDb(DbContextOptions<AppDb> options) : DbContext(options)
{
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<Customer> Customers => Set<Customer>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<Order>().Property(o => o.Total).HasPrecision(18, 2);
        b.Entity<Order>().HasIndex(o => o.CustomerId);
    }
}`
          },
          tips: [
            "The in-memory provider does not behave like a real database (no transactions, no relational SQL). Test against a real engine, for example with Testcontainers.",
            "Log generated SQL (`LogTo(Console.WriteLine)` or the `Microsoft.EntityFrameworkCore.Database.Command` category) when tuning.",
            "Handle concurrent edits with a concurrency token (`[Timestamp] byte[] RowVersion`) and catch `DbUpdateConcurrencyException`."
          ],
          qa: [
            ["What is the N+1 problem and how do you fix it in EF Core?", "**N+1** means one query to load N parent rows, then one more query per parent to load its children, often caused by lazy loading inside a loop. With 1,000 customers that is 1,001 round trips. Fix it with **eager loading** (`Include`), or better, a **projection** with `Select` that fetches everything in one query. Check the SQL log to confirm."],
            ["Tracking vs no-tracking queries?", "A **tracking** query registers each entity with the change tracker and keeps a snapshot, so `SaveChanges` can detect and save edits. **`AsNoTracking`** skips this, which is faster and uses less memory, but changes are not saved. Use no-tracking for read-only endpoints; you can make it the default with `UseQueryTrackingBehavior`."],
            ["Why is DbContext scoped and not singleton?", "A `DbContext` is a **unit of work** with a change tracker and a connection. It is **not thread-safe** and grows as it tracks entities. A singleton would be shared by concurrent requests, leaking data between them, growing forever and failing with concurrency errors. One context per request is the intended pattern."],
            ["How do you apply migrations in production?", "Avoid calling `Database.Migrate()` at app startup when several instances start together. Prefer generating an **idempotent SQL script** (`dotnet ef migrations script --idempotent`) or a **migration bundle** and running it as a separate CI/CD step, reviewed like any other change. Keep migrations backward compatible so old and new app versions can run during a rolling deploy."]
          ]
        },
        {
          id: "testing", t: "Testing: xUnit & WebApplicationFactory", level: "mid",
          tldr: "Unit-test classes with xUnit and fakes; integration-test the real pipeline in memory with WebApplicationFactory.",
          points: [
            "**xUnit**: `[Fact]` for a single test, `[Theory]` with `[InlineData]` / `[MemberData]` for data-driven tests. A **new test class instance** is created for each test, so use the constructor for setup and `IDisposable` for teardown.",
            "Share expensive setup with **fixtures**: `IClassFixture<T>` (per class) and collection fixtures (across classes). `IAsyncLifetime` gives async setup and teardown.",
            "Mock dependencies through interfaces with Moq or NSubstitute, or write simple fakes. Inject `TimeProvider` instead of calling `DateTime.UtcNow` so time is testable.",
            "**`WebApplicationFactory<Program>`** (package `Microsoft.AspNetCore.Mvc.Testing`) boots the real app on an in-memory **TestServer** and gives you an `HttpClient`. Middleware, DI, routing and filters all run.",
            "Override services with `WithWebHostBuilder(b => b.ConfigureTestServices(...))`, for example to swap the database or fake an external API.",
            "Top-level `Program` needs to be visible to the test project: older templates add `public partial class Program { }`; in .NET 10 a source generator makes it public for you."
          ],
          code: [
            {
              title: "Unit tests with xUnit",
              src: `public class PriceCalculatorTests
{
    private readonly PriceCalculator _sut = new(new FakeTaxRates());

    [Fact]
    public void Total_includes_tax()
    {
        var total = _sut.Total(net: 100m, country: "DE");
        Assert.Equal(119m, total);
    }

    [Theory]
    [InlineData(0, 0)]
    [InlineData(10, 11.9)]
    public void Total_for_various_amounts(decimal net, decimal expected)
        => Assert.Equal(expected, _sut.Total(net, "DE"));

    [Fact]
    public void Negative_amount_throws()
        => Assert.Throws<ArgumentOutOfRangeException>(() => _sut.Total(-1m, "DE"));
}`
            },
            {
              title: "Integration test with WebApplicationFactory",
              src: `public class OrdersApiTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    [Fact]
    public async Task Get_unknown_order_returns_404()
    {
        var client = factory.WithWebHostBuilder(b =>
        {
            b.UseEnvironment("Testing");
            b.ConfigureTestServices(services =>
            {
                services.RemoveAll<IPaymentGateway>();
                services.AddSingleton<IPaymentGateway, FakePaymentGateway>();
            });
        }).CreateClient();

        var response = await client.GetAsync("/api/orders/999");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }
}`
            }
          ],
          tips: [
            "Tests that need auth can register a fake authentication handler in `ConfigureTestServices` instead of minting real tokens.",
            "xUnit runs test classes in parallel by default; tests that share a database need isolation (a transaction per test, a fresh database, or a collection that disables parallelism)."
          ],
          qa: [
            ["Fact vs Theory in xUnit?", "A **`[Fact]`** is a test with no parameters that is always true for the given setup. A **`[Theory]`** is a parameterized test that runs once for each data row from `[InlineData]`, `[MemberData]` or `[ClassData]`. Use theories to cover many inputs without copy-pasting tests."],
            ["How do you integration-test an ASP.NET Core API?", "Use **`WebApplicationFactory<Program>`** to start the real app in memory with a TestServer, then call it with the `HttpClient` it creates. The whole pipeline runs: middleware, routing, DI, filters and serialization. Replace external dependencies in `ConfigureTestServices`, and use a real database in a container (Testcontainers) for realistic data tests."],
            ["How does xUnit handle setup and teardown compared to NUnit/MSTest?", "xUnit has no `[SetUp]`/`[TearDown]` attributes. It creates a **new class instance per test**, so the **constructor** is setup and `Dispose` (or `IAsyncLifetime.DisposeAsync`) is teardown. Shared context uses `IClassFixture<T>` or collection fixtures. This keeps tests isolated by default."]
          ]
        }
      ]
    }
  ]
});
