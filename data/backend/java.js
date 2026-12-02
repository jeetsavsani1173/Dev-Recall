/* Dev Recall — Core Java interview cheat sheet.
   Sources consulted: the Java Language Specification and JVM Specification (docs.oracle.com),
   OpenJDK JEP pages and the JDK 21 / JDK 25 release pages (openjdk.org), the java.util API docs,
   and common question lists (InterviewBit, GeeksforGeeks, roadmap.sh). Written in our own words.
   Every snippet with `out` is executed by tools/check.mjs and must print exactly that output. */
DR.register({
  id: "java",
  module: "backend",
  title: "Core Java",
  sub: "Language core, OOP, collections internals, Java 8–21 and the JVM",
  lang: "java",
  intro: "Core Java rounds check that you know **how the language and the JVM really behave**: pass-by-value, `==` vs `equals`, the String pool, the `equals`/`hashCode` contract, exceptions, generics, and how `HashMap` works inside. Senior rounds add modern Java (records, sealed types, pattern matching, Java 21) and JVM memory, GC and class loading. Read the 15-minute revision first, run through the output puzzles, then switch to **Quiz** mode and answer out loud.",
  quick: [
    "**JDK** = JRE + dev tools (`javac`, `jar`, `jshell`). **JRE** = JVM + class library. **JVM** runs bytecode, with an interpreter plus JIT (C1/C2).",
    "Java is **always pass-by-value**. For objects the value copied is the reference, so you can mutate the caller's object but never reassign it.",
    "`Integer` caches **-128 to 127**: `Integer a = 127, b = 127; a == b` is true, but for 128 it is false. Always compare wrappers with `equals`.",
    "Strings are **immutable** and literals live in the **String pool** (on the heap since Java 7). `new String(\"x\")` makes a new object. Use `StringBuilder` in loops.",
    "If you override `equals`, you **must** override `hashCode`. Equal objects must have equal hash codes, or hash-based collections break.",
    "Interfaces can have `default` and `static` methods (Java 8) and `private` methods (Java 9). Abstract classes can have state and constructors; interfaces cannot have instance fields.",
    "**Checked** exceptions (`IOException`) must be caught or declared; **unchecked** ones extend `RuntimeException`. try-with-resources closes in **reverse order** and keeps close errors as **suppressed**.",
    "A `return` in `finally` overrides the `try` return and swallows exceptions. `finally` does not run after `System.exit`.",
    "Generics are **erased** at runtime. **PECS**: Producer `extends`, Consumer `super`. `List<Integer>` is not a `List<Number>`.",
    "`HashMap`: array of buckets, index = `(n - 1) & (h ^ h >>> 16)`, load factor 0.75, a bucket becomes a **red-black tree** at 8 entries (if capacity ≥ 64).",
    "`ArrayList` = resizable array (O(1) get, grows 1.5x). `LinkedList` = doubly linked list; rarely faster in practice. Use `ArrayDeque` for stacks and queues.",
    "**Fail-fast** iterators (`ArrayList`, `HashMap`) throw `ConcurrentModificationException`; **fail-safe / weakly consistent** ones (`CopyOnWriteArrayList`, `ConcurrentHashMap`) do not.",
    "Streams are **lazy**, single-use and need a terminal operation. `Optional` is for return values, not fields or parameters.",
    "**Records** (16), **sealed** classes (17), pattern matching for `instanceof` (16) and `switch` (21), text blocks (15), `var` (10). Java 21 and Java 25 are the current LTS releases.",
    "JVM memory: **heap** (objects, GC-managed), **stack** per thread (frames, locals), **metaspace** (class metadata, native memory, replaced PermGen in Java 8). G1 is the default GC since Java 9; ZGC targets sub-millisecond pauses.",
    "Class loaders: **Bootstrap → Platform → Application**, with **parent delegation**. A class is identified by its name **plus** its loader."
  ],
  groups: [
    {
      g: "Platform & language basics",
      items: [
        {
          id: "jdk-jre-jvm", t: "JDK vs JRE vs JVM, bytecode & JIT", level: "basic",
          tldr: "You write `.java`, `javac` turns it into bytecode, and the JVM runs that bytecode on any OS.",
          points: [
            "**JVM**: a spec plus an implementation (HotSpot is the usual one) that loads, verifies and executes bytecode, and manages memory and threads.",
            "**JRE**: the JVM plus the standard class library. Since Java 11 Oracle no longer ships a separate JRE; you use the JDK or build a trimmed runtime with `jlink`.",
            "**JDK**: the JRE plus developer tools such as `javac`, `jar`, `javadoc`, `jshell`, `jcmd` and `jfr`.",
            "**Write once, run anywhere**: bytecode is platform-neutral. The JVM itself is platform-specific.",
            "HotSpot starts by **interpreting** bytecode, then the **JIT** compiles hot methods to native code (C1 quickly, C2 with heavy optimisation). This is called tiered compilation.",
            "`java Main.java` (Java 11+) compiles and runs a single source file in memory, which is handy for scripts and demos."
          ],
          table: {
            title: "What each one contains",
            head: ["Piece", "Contains", "Who needs it"],
            rows: [
              ["JVM", "Class loader, bytecode verifier, interpreter, JIT, GC", "Anything that runs Java"],
              ["JRE", "JVM + core libraries (`java.base`, `java.sql`, ...)", "Running apps (now usually a `jlink` image)"],
              ["JDK", "JRE + `javac`, `jar`, `jshell`, `jcmd`, `jfr`, ...", "Developers and build servers"]
            ]
          },
          tips: [
            "Java is both compiled (to bytecode) and interpreted/JIT-compiled (at runtime). Saying “Java is interpreted” is only half the story.",
            "The JVM is not Java-only: Kotlin, Scala and Groovy also compile to JVM bytecode."
          ],
          qa: [
            ["What is the difference between JDK, JRE and JVM?", "The **JVM** executes bytecode and handles memory, GC and threads. The **JRE** is the JVM plus the standard libraries, which is what you need to run an app. The **JDK** is the JRE plus tools like `javac`, `jar` and `jshell`, which is what you need to build one."],
            ["Why is Java platform independent?", "`javac` produces **bytecode**, not machine code. Any OS with a JVM can run the same `.class` files. The JVM is platform-specific, but the bytecode is not."],
            ["What is the JIT compiler?", "The **Just-In-Time** compiler watches which methods run often (hot spots) and compiles them to native machine code at runtime. It can optimise using real runtime data: inlining, escape analysis, removing unused branches. That is why Java gets faster after warm-up."]
          ],
          hood: {
            impl: "From source to running native code in HotSpot.",
            diagram: `Main.java ──javac──► Main.class (bytecode)
                          │
               ┌──────────▼───────────────────────────┐
               │ JVM                                  │
               │  Class loader → Verifier → Linker    │
               │            │                         │
               │      Interpreter ──hot method──► JIT │
               │            │            (C1 → C2)    │
               │            ▼                         │
               │  Runtime data: heap, stacks, meta    │
               │  Garbage collector                   │
               └──────────────────────────────────────┘`,
            points: [
              "The verifier checks bytecode is type-safe before it runs, so a bad class file cannot corrupt the JVM.",
              "If a JIT assumption becomes false (for example a new subclass is loaded), the JVM **deoptimises** back to the interpreter and may recompile later."
            ]
          }
        },
        {
          id: "pass-by-value", t: "Pass-by-value (always)", level: "basic",
          tldr: "Java copies every argument. For objects, the copy is a reference to the same object.",
          points: [
            "Primitives: the method gets a copy of the value. Changing it never affects the caller.",
            "Objects: the method gets a **copy of the reference**. Both point to the same object, so **mutations are visible** to the caller.",
            "**Reassigning** the parameter (`p = new X()`) only changes the local copy. The caller still sees the old object.",
            "That is why you cannot write a `swap(a, b)` method that swaps the caller's variables in Java.",
            "Immutable types (`String`, `Integer`) behave like values because you can't mutate them; any “change” creates a new object."
          ],
          code: {
            src: `public class Main {
    static void bump(int n) { n++; }
    static void reassign(StringBuilder sb) { sb = new StringBuilder("new"); }
    static void mutate(StringBuilder sb) { sb.append(" world"); }
    static void swap(Integer a, Integer b) { Integer t = a; a = b; b = t; }

    public static void main(String[] args) {
        int x = 5;
        bump(x);
        System.out.println(x);

        StringBuilder sb = new StringBuilder("hello");
        reassign(sb);                 // only the local copy changes
        System.out.println(sb);
        mutate(sb);                   // same object, so the caller sees it
        System.out.println(sb);

        Integer a = 1, b = 2;
        swap(a, b);
        System.out.println(a + " " + b);
    }
}`,
            out: `5
hello
hello world
1 2`
          },
          tips: [
            "Don't say “objects are passed by reference”. Say “references are passed by value”. Interviewers listen for that wording.",
            "To return several values, return a record or small object instead of trying to mutate parameters."
          ],
          qa: [
            ["Is Java pass-by-value or pass-by-reference?", "**Always pass-by-value**. For objects, the value that is copied is the reference. So a method can change the object's state, but if it assigns a new object to the parameter, the caller does not see that."],
            ["Can you write a method that swaps two Integer variables of the caller?", "No. The method only gets copies of the references, so swapping them inside the method changes nothing outside. You would swap elements inside an array or a holder object instead."],
            ["A method sets `list = null` on its parameter. What happens to the caller's list?", "Nothing. Only the local copy of the reference becomes null. If the method had called `list.clear()`, the caller's list would be empty, because that mutates the shared object."]
          ]
        },
        {
          id: "primitives-wrappers", t: "Primitives, wrappers, autoboxing & the Integer cache", level: "basic",
          tldr: "8 primitives hold raw values; wrapper classes box them as objects so they can live in collections and be null.",
          points: [
            "Primitives: `byte short int long float double char boolean`. They have defaults (0, false) as fields and cannot be null.",
            "Wrappers (`Integer`, `Long`, ...) are immutable objects. **Autoboxing** converts `int` → `Integer` via `Integer.valueOf`; **unboxing** calls `intValue()`.",
            "`Integer.valueOf` returns **cached** objects for **-128..127** (the JLS requires it). `Byte`, `Short`, `Long` and `Character` (0..127) cache too; `Float` and `Double` do not.",
            "Unboxing a `null` wrapper throws **NullPointerException**. This often hides in `map.get(key)` assigned to an `int`.",
            "Integer overflow wraps silently: `Integer.MAX_VALUE + 1` is `Integer.MIN_VALUE`. Use `Math.addExact` to get an exception instead.",
            "`float`/`double` are binary floating point. Use `BigDecimal` (built from a String) for money."
          ],
          table: {
            title: "Primitive types",
            head: ["Type", "Size", "Default", "Wrapper"],
            rows: [
              ["`byte`", "8 bit", "0", "`Byte`"],
              ["`short`", "16 bit", "0", "`Short`"],
              ["`int`", "32 bit", "0", "`Integer`"],
              ["`long`", "64 bit", "0L", "`Long`"],
              ["`float`", "32 bit", "0.0f", "`Float`"],
              ["`double`", "64 bit", "0.0d", "`Double`"],
              ["`char`", "16 bit (UTF-16 unit)", "'\\u0000'", "`Character`"],
              ["`boolean`", "JVM-dependent", "false", "`Boolean`"]
            ]
          },
          code: {
            src: `public class Main {
    public static void main(String[] args) {
        Integer a = 127, b = 127;
        Integer c = 128, d = 128;
        System.out.println(a == b);        // same cached object
        System.out.println(c == d);        // two different objects
        System.out.println(c.equals(d));
        System.out.println(Integer.valueOf(10) == Integer.valueOf(10));

        Long big = 127L;
        System.out.println(big.equals(127));   // Long vs Integer: false
        System.out.println(big == 127);        // unboxed to numbers: true

        Integer missing = null;
        try { int n = missing; } catch (NullPointerException e) { System.out.println("NPE on unboxing"); }

        System.out.println(Integer.MAX_VALUE + 1);
        System.out.println(0.1 + 0.2);
        System.out.println((int) 3.99 + " " + (char) ('a' + 1));
    }
}`,
            out: `true
false
true
true
false
true
NPE on unboxing
-2147483648
0.30000000000000004
3 b`
          },
          tips: [
            "The cache's upper bound can be raised with `-XX:AutoBoxCacheMax=<n>`, so code that relies on `==` for wrappers is fragile even inside the range.",
            "`new Integer(5)` is deprecated for removal. Use `Integer.valueOf(5)` or autoboxing.",
            "In a ternary, `cond ? 1 : nullInteger` unboxes the `Integer` and can throw NPE."
          ],
          qa: [
            ["Why is `Integer a = 127, b = 127; a == b` true but false for 128?", "Autoboxing calls `Integer.valueOf`, which returns objects from an **IntegerCache** for -128 to 127. Both variables point to the same cached object. 128 is outside the cache, so two different objects are created and `==` compares references.\nUse `equals` (or unbox) to compare values."],
            ["What is autoboxing and what can go wrong?", "**Autoboxing** is the automatic conversion between primitives and wrappers. Problems: NPE when unboxing null, `==` comparing references, hidden object creation in hot loops (e.g. `Long sum` in a loop), and `list.remove(1)` picking the index overload instead of the object."],
            ["Why use `BigDecimal` for money?", "`double` cannot represent most decimal fractions exactly, so `0.1 + 0.2` is not `0.3`. **BigDecimal** stores an exact decimal with a scale. Create it with `new BigDecimal(\"0.1\")` or `BigDecimal.valueOf(0.1)`, not `new BigDecimal(0.1)`, and compare with `compareTo`, because `equals` also checks the scale."]
          ]
        },
        {
          id: "strings", t: "String immutability, the String pool & StringBuilder", level: "basic",
          tldr: "Strings never change. Literals are shared through the pool. Build strings in loops with `StringBuilder`.",
          points: [
            "`String` is **final and immutable**. Methods like `concat`, `replace` and `toUpperCase` return a new String.",
            "Why immutable: safe to share and cache (the **pool**), thread-safe, safe as `HashMap` keys (hash is cached), and safe for security-sensitive values like class names and paths.",
            "**String literals** are interned in the **String pool**. Compile-time constant expressions (`\"ja\" + \"va\"`) are pooled too; strings built at runtime are not, unless you call `intern()`.",
            "`==` compares references; `equals` compares characters. Always use `equals` (or `\"lit\".equals(x)` to be null-safe).",
            "`StringBuilder` is mutable and not synchronized (fast). `StringBuffer` is the old synchronized version; you rarely need it.",
            "Since Java 9, **compact strings** store Latin-1 text as one byte per char, and `+` concatenation compiles to an `invokedynamic` call instead of a fixed `StringBuilder` chain."
          ],
          table: {
            title: "String vs StringBuilder vs StringBuffer",
            head: ["", "String", "StringBuilder", "StringBuffer"],
            rows: [
              ["Mutable", "No", "Yes", "Yes"],
              ["Thread-safe", "Yes (immutable)", "No", "Yes (synchronized)"],
              ["Speed for many appends", "Slow (new object each time)", "Fast", "Slower than Builder"],
              ["Use when", "Most values, map keys", "Building text in a loop", "Legacy code"]
            ]
          },
          code: {
            src: `public class Main {
    public static void main(String[] args) {
        String a = "java";
        String b = "java";
        String c = new String("java");
        String d = "ja" + "va";             // compile-time constant, pooled
        String part = "ja";
        String e = part + "va";             // built at runtime, not pooled
        System.out.println(a == b);
        System.out.println(a == c);
        System.out.println(a == d);
        System.out.println(a == e);
        System.out.println(a == e.intern());
        System.out.println(a.equals(c));

        String s = "hi";
        s.concat(" there");                 // result thrown away
        System.out.println(s);

        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 3; i++) sb.append(i).append(',');
        sb.setLength(sb.length() - 1);
        System.out.println(sb.reverse());
    }
}`,
            out: `true
false
true
false
true
true
hi
2,1,0`
          },
          tips: [
            "`new String(\"java\")` can create up to two objects: the pooled literal (if not already there) and a new heap object.",
            "If `part` were declared `final String part = \"ja\"`, then `part + \"va\"` would be a constant expression and `a == e` would be true.",
            "Store passwords in `char[]`, not `String`, so you can wipe them; a String stays in memory until GC."
          ],
          qa: [
            ["Why is String immutable in Java?", "Several reasons: the **String pool** can share one object safely; strings are **thread-safe** without locks; the **hash code is cached**, which makes them good `HashMap` keys; and values like file paths, URLs and class names cannot be changed after a security check."],
            ["How many objects does `String s = new String(\"hello\")` create?", "Up to **two**: the literal `\"hello\"` in the pool (only if it is not already there, created when the class is loaded) and a new String object on the heap that `s` points to."],
            ["What is the difference between `==` and `equals` for strings?", "`==` checks whether both references point to the **same object**. `equals` checks whether the **characters** are the same. Two equal strings built at runtime are usually different objects, so `==` gives false."],
            ["String vs StringBuilder vs StringBuffer?", "**String** is immutable. **StringBuilder** is mutable and unsynchronized, so it is the right choice for building strings in loops. **StringBuffer** is the same API but every method is synchronized; it is legacy and rarely needed because builders are usually local to one thread."]
          ],
          hood: {
            impl: "The String pool (`StringTable`) is a hash table inside the JVM that points to String objects on the heap.",
            diagram: `Stack (main)           Heap
┌────────────┐      ┌───────────────────────────────────┐
│ a, b, d ───┼─────►│ pool: "java"   (e.intern() too)   │
│ c ─────────┼─────►│ new String("java"): own object    │
│ e ─────────┼─────►│ "java" built at runtime, unpooled │
└────────────┘      └───────────────────────────────────┘`,
            points: [
              "Before Java 7 the pool lived in PermGen and could cause `OutOfMemoryError: PermGen space`. Now it is on the normal heap and its strings can be garbage-collected.",
              "A String holds a `byte[]` plus a `coder` flag (Latin-1 or UTF-16) and a cached `hash` field computed on first `hashCode()` call.",
              "G1 can deduplicate equal String backing arrays with `-XX:+UseStringDeduplication`."
            ]
          }
        },
        {
          id: "static-final-access", t: "static, final & access modifiers", level: "basic",
          tldr: "`static` belongs to the class, `final` means “cannot change”, and access modifiers control who can see a member.",
          points: [
            "**static** fields and methods belong to the class, not to instances. Static methods cannot use `this` and cannot be overridden (only **hidden**).",
            "Static initializer blocks run **once**, when the class is initialized. Instance initializer blocks run before the constructor body on every `new`.",
            "**final variable**: assigned once. A final reference cannot point elsewhere, but the **object can still change**.",
            "**final method**: cannot be overridden. **final class**: cannot be extended (`String`, `Integer`).",
            "`static final` primitives and Strings initialised with constants are **compile-time constants**; they are inlined into other classes, so changing them needs a recompile of the users.",
            "A **static nested class** has no link to an outer instance; an **inner class** (non-static) holds a hidden reference to the outer object, which can cause memory leaks."
          ],
          table: {
            title: "Access modifiers",
            head: ["Modifier", "Same class", "Same package", "Subclass (other package)", "Everyone"],
            rows: [
              ["`private`", "Yes", "No", "No", "No"],
              ["(default / package-private)", "Yes", "Yes", "No", "No"],
              ["`protected`", "Yes", "Yes", "Yes", "No"],
              ["`public`", "Yes", "Yes", "Yes", "Yes"]
            ]
          },
          code: {
            src: `import java.util.*;

public class Main {
    static int counter;
    static { System.out.println("static block"); counter = 10; }

    final int id;
    { System.out.println("instance block"); }

    Main() { id = ++counter; System.out.println("constructor id=" + id); }

    static final List<String> NAMES = new ArrayList<>();

    public static void main(String[] args) {
        System.out.println("main starts");
        new Main();
        new Main();
        NAMES.add("ok");              // final reference, mutable object
        System.out.println(NAMES + " " + counter);
    }
}`,
            out: `static block
main starts
instance block
constructor id=11
instance block
constructor id=12
[ok] 12`
          },
          tips: [
            "An overriding method cannot **reduce** visibility (a `public` method cannot become `protected`).",
            "Top-level classes can only be `public` or package-private.",
            "Calling a static method through an instance (`obj.staticMethod()`) compiles, but it uses the declared type, not the runtime type."
          ],
          qa: [
            ["Can you override a static method?", "No. A static method with the same signature in a subclass **hides** the parent one. Which one runs depends on the **compile-time type** of the reference, not the runtime object, so there is no polymorphism."],
            ["What is the order of initialization when you create an object?", "First, once per class: static fields and static blocks, in source order (parent class first). Then for each `new`: the parent constructor runs, then instance fields and instance blocks in source order, then the rest of the constructor body."],
            ["Does `final` make an object immutable?", "No. `final` only stops the **variable** from being reassigned. A `final List` can still have elements added. For immutability you need final fields, no setters, and defensive copies or unmodifiable collections."]
          ]
        }
      ]
    },
    {
      g: "OOP in Java",
      items: [
        {
          id: "oop-basics", t: "OOP pillars, overloading vs overriding", level: "basic",
          tldr: "Encapsulation, inheritance, polymorphism and abstraction. Overloading is chosen at compile time; overriding at runtime.",
          points: [
            "**Encapsulation**: private fields plus methods that keep the object valid. **Abstraction**: expose what an object does, hide how.",
            "**Inheritance**: `extends` one class (single inheritance of state), `implements` many interfaces. Prefer **composition** when it is not a true “is-a”.",
            "**Overloading**: same name, different parameter lists, in the same class. Resolved at **compile time** from the declared argument types.",
            "**Overriding**: subclass redefines an instance method with the same signature. Resolved at **runtime** (dynamic dispatch) from the actual object.",
            "Fields and static methods are **not** polymorphic; they use the reference's declared type.",
            "Overload resolution order: exact match → **widening** → **boxing** → varargs."
          ],
          table: {
            title: "Overloading vs overriding",
            head: ["", "Overloading", "Overriding"],
            rows: [
              ["Where", "Same class (or subclass)", "Subclass"],
              ["Signature", "Different parameters", "Same name and parameters"],
              ["Return type", "Anything", "Same or a subtype (covariant)"],
              ["Bound at", "Compile time (static)", "Runtime (dynamic dispatch)"],
              ["Exceptions", "Any", "Same, narrower or no checked exceptions"],
              ["static / private / final", "Can be overloaded", "Cannot be overridden"]
            ]
          },
          code: {
            src: `public class Main {
    static void print(Object o) { System.out.println("Object"); }
    static void print(String s) { System.out.println("String"); }
    static void print(long n) { System.out.println("long"); }
    static void print(Integer n) { System.out.println("Integer"); }

    public static void main(String[] args) {
        Animal a = new Dog();
        System.out.println(a.sound());   // overriding: runtime type
        System.out.println(a.name);      // fields: declared type
        System.out.println(Animal.kind() + " / " + Dog.kind());   // hiding
        print(5);                        // widening beats boxing
        print("hi");
        print((Object) "hi");            // overload picked at compile time
    }
}

class Animal {
    String name = "animal";
    static String kind() { return "Animal.kind"; }
    String sound() { return "..."; }
}

class Dog extends Animal {
    String name = "dog";
    static String kind() { return "Dog.kind"; }
    @Override String sound() { return "Woof"; }
}`,
            out: `Woof
animal
Animal.kind / Dog.kind
long
String
Object`
          },
          tips: [
            "Always add `@Override`. Without it, a typo in the signature silently creates an overload instead of an override.",
            "Don't call overridable methods from a constructor; the subclass version runs before the subclass fields are initialised."
          ],
          qa: [
            ["Difference between overloading and overriding?", "**Overloading** means same method name with different parameters; the compiler picks one using the declared argument types (static binding). **Overriding** means a subclass provides its own version of an inherited instance method with the same signature; the JVM picks it at runtime based on the actual object (dynamic dispatch)."],
            ["Why doesn't Java support multiple inheritance of classes?", "To avoid the **diamond problem** with state and constructors: if two parents both define a field or method, which one wins? Java allows multiple inheritance of **type** through interfaces, and for default methods it forces you to resolve conflicts explicitly."],
            ["Composition vs inheritance?", "**Inheritance** couples the child tightly to the parent's implementation and only fits a real “is-a” relationship. **Composition** (holding another object and delegating to it) is more flexible, easier to test and lets you change behaviour at runtime. The usual advice is “favour composition over inheritance”."]
          ]
        },
        {
          id: "abstract-vs-interface", t: "Abstract class vs interface (default, static, private methods)", level: "mid",
          tldr: "An abstract class shares state and code in a hierarchy; an interface defines a capability many unrelated classes can have.",
          points: [
            "**Abstract class**: can have constructors, instance fields, any access level, and both abstract and concrete methods. A class extends only one.",
            "**Interface**: fields are implicitly `public static final`; methods are `public abstract` unless marked `default`, `static` or `private`. A class can implement many.",
            "**default** methods (Java 8) let you add behaviour to an interface without breaking existing implementations, e.g. `Collection.stream()`.",
            "**static** interface methods are helpers called on the interface name (`List.of`, `Comparator.comparing`). They are not inherited by implementing classes.",
            "**private** interface methods (Java 9) share code between default methods without exposing it.",
            "If a class inherits the same default method from two interfaces, it **must override** it and can call `A.super.m()` to pick one. A method from a superclass always wins over an interface default."
          ],
          table: {
            head: ["Feature", "Abstract class", "Interface"],
            rows: [
              ["Instance fields / state", "Yes", "No (only constants)"],
              ["Constructors", "Yes", "No"],
              ["Multiple inheritance", "No (extend one)", "Yes (implement many)"],
              ["Method bodies", "Any", "`default`, `static`, `private` only"],
              ["Access modifiers", "Any", "Members are public (except private methods)"],
              ["Best for", "Shared base code in a family", "A role or contract (`Comparable`, `Runnable`)"]
            ]
          },
          code: {
            src: `public class Main {
    interface Greeter {
        String name();
        default String greet() { return prefix() + name(); }
        private String prefix() { return "Hello, "; }
        static Greeter of(String n) { return () -> n; }
    }
    interface Loud { default String greet() { return "HEY"; } }

    static class Robot implements Greeter, Loud {
        public String name() { return "R2"; }
        @Override public String greet() {          // must resolve the clash
            return Greeter.super.greet() + " / " + Loud.super.greet();
        }
    }

    static abstract class Shape {
        private final String label;
        Shape(String label) { this.label = label; }
        abstract double area();
        String describe() { return label + " area=" + area(); }   // template method
    }
    static class Square extends Shape {
        final double s;
        Square(double s) { super("square"); this.s = s; }
        double area() { return s * s; }
    }

    public static void main(String[] args) {
        System.out.println(Greeter.of("Asha").greet());
        System.out.println(new Robot().greet());
        System.out.println(new Square(3).describe());
    }
}`,
            out: `Hello, Asha
Hello, R2 / HEY
square area=9.0`
          },
          tips: [
            "An abstract class can have a constructor even though you can't instantiate it; subclasses call it with `super(...)`.",
            "A default method cannot override `equals`, `hashCode` or `toString` from `Object`; that is a compile error.",
            "Since Java 8, the gap is smaller, but interfaces still cannot hold per-instance state."
          ],
          qa: [
            ["When would you choose an abstract class over an interface?", "When related classes share **state or constructor logic**, or you want non-public helper methods and a fixed algorithm with hooks (template method). Choose an **interface** to describe a capability that unrelated classes can have, or when a class needs several such types."],
            ["Why were default methods added in Java 8?", "To **evolve interfaces** without breaking every implementation. Adding `stream()` or `forEach()` to `Collection` as abstract methods would have broken all existing collection classes. Default methods supply a body that implementations can override."],
            ["What happens if a class implements two interfaces with the same default method?", "It is a **compile error** until the class overrides the method. Inside the override you can call a specific one with `InterfaceName.super.method()`. If a superclass already has the method, the class version wins (“class wins” rule)."]
          ]
        },
        {
          id: "equals-hashcode", t: "equals() and hashCode() contract", level: "mid",
          tldr: "Equal objects must have equal hash codes. Break this and HashMap/HashSet lose your objects.",
          points: [
            "Default `Object.equals` is **identity** (`==`). Override it for value objects.",
            "`equals` must be **reflexive, symmetric, transitive, consistent**, and `x.equals(null)` must be false.",
            "**hashCode rule**: if `a.equals(b)` then `a.hashCode() == b.hashCode()`. The reverse is not required (collisions are allowed).",
            "Hash collections first find the **bucket** by `hashCode`, then check `equals`. Wrong `hashCode` means the search looks in the wrong bucket.",
            "Use the **same fields** in both methods, prefer immutable fields, and use `Objects.equals` / `Objects.hash` or let a **record** generate them.",
            "`instanceof` vs `getClass()` in equals: `getClass()` keeps symmetry with subclasses; `instanceof` is fine for final classes or records."
          ],
          code: {
            src: `import java.util.*;

public class Main {
    static class BadPoint {
        final int x, y;
        BadPoint(int x, int y) { this.x = x; this.y = y; }
        @Override public boolean equals(Object o) {
            return o instanceof BadPoint p && p.x == x && p.y == y;
        }   // hashCode NOT overridden
    }
    static final class Point {
        final int x, y;
        Point(int x, int y) { this.x = x; this.y = y; }
        @Override public boolean equals(Object o) {
            if (this == o) return true;
            if (!(o instanceof Point p)) return false;
            return x == p.x && y == p.y;
        }
        @Override public int hashCode() { return Objects.hash(x, y); }
    }
    record P(int x, int y) {}             // equals/hashCode/toString generated

    public static void main(String[] args) {
        Set<BadPoint> bad = new HashSet<>();
        bad.add(new BadPoint(1, 2));
        System.out.println(bad.contains(new BadPoint(1, 2)));

        Set<Point> good = new HashSet<>();
        good.add(new Point(1, 2));
        System.out.println(good.contains(new Point(1, 2)));

        System.out.println(new P(1, 2).equals(new P(1, 2)) + " " + new P(1, 2));
    }
}`,
            out: `false
true
true P[x=1, y=2]`
          },
          tips: [
            "Never use a mutable field in `hashCode` for objects stored in a `HashSet` or as `HashMap` keys. If it changes, the entry becomes unreachable.",
            "`equals(Point p)` (with a `Point` parameter) is an **overload**, not an override. Collections still call `equals(Object)`.",
            "Implement `compareTo` consistently with `equals`, or `TreeSet` and `HashSet` will disagree about duplicates."
          ],
          qa: [
            ["What is the contract between equals and hashCode?", "If two objects are **equal** by `equals`, they **must** return the same `hashCode`. Two objects with the same hashCode may or may not be equal. Also, hashCode must stay the same while the fields used by equals don't change."],
            ["What happens if you override equals but not hashCode?", "Two equal objects will usually get **different identity hash codes**, so `HashSet` and `HashMap` put them in different buckets. You get duplicates in a set and `contains`/`get` returning false/null for an “equal” key."],
            ["What happens if hashCode always returns the same constant?", "It is **legal** (the contract holds) but every entry lands in **one bucket**. Lookups degrade to O(n), or O(log n) once Java 8+ treeifies the bucket and the keys are Comparable."]
          ]
        }
      ]
    },
    {
      g: "Exceptions & generics",
      items: [
        {
          id: "exceptions", t: "Exceptions: checked vs unchecked, try-with-resources, finally quirks", level: "mid",
          tldr: "Checked exceptions are part of the method signature; unchecked ones are programming errors. Use try-with-resources for anything closeable.",
          points: [
            "Hierarchy: `Throwable` → `Error` (JVM problems like `OutOfMemoryError`, don't catch) and `Exception`. `RuntimeException` and its subclasses are **unchecked**; all other Exceptions are **checked**.",
            "**Checked** exceptions must be caught or declared with `throws`; the compiler enforces it. They model recoverable conditions (`IOException`, `SQLException`).",
            "**try-with-resources** (Java 7) closes every `AutoCloseable` automatically, in **reverse order**, even when the body throws. Close failures are attached as **suppressed** exceptions.",
            "`finally` always runs after try/catch, except on `System.exit`, a JVM crash or a killed thread. A `return` or `throw` in finally **replaces** the original result or exception.",
            "**Multi-catch** `catch (IOException | SQLException e)` and precise rethrow reduce boilerplate. Catch blocks must go from specific to general.",
            "Wrap low-level exceptions with a cause (`new ServiceException(\"msg\", e)`) so the stack trace is not lost."
          ],
          table: {
            head: ["", "Checked", "Unchecked"],
            rows: [
              ["Extends", "`Exception` (not Runtime)", "`RuntimeException` or `Error`"],
              ["Compiler forces handling", "Yes", "No"],
              ["Typical cause", "Outside world: I/O, network, DB", "Bugs: null, bad index, bad argument"],
              ["Examples", "`IOException`, `SQLException`, `InterruptedException`", "`NullPointerException`, `IllegalArgumentException`, `ArithmeticException`"]
            ]
          },
          code: {
            src: `public class Main {
    static class Res implements AutoCloseable {
        final String name;
        Res(String name) { this.name = name; System.out.println("open " + name); }
        @Override public void close() {
            System.out.println("close " + name);
            throw new IllegalStateException("close failed " + name);
        }
    }

    @SuppressWarnings("finally")
    static int quirk() {
        try { return 1; } finally { return 2; }   // finally wins
    }
    static int value() {
        int x = 1;
        try { return x; } finally { x = 99; }     // return value already saved
    }

    public static void main(String[] args) {
        try (Res a = new Res("A"); Res b = new Res("B")) {
            throw new RuntimeException("body failed");
        } catch (Exception e) {
            System.out.println("caught " + e.getMessage());
            for (Throwable s : e.getSuppressed()) System.out.println("suppressed " + s.getMessage());
        }
        System.out.println(quirk());
        System.out.println(value());
    }
}`,
            out: `open A
open B
close B
close A
caught body failed
suppressed close failed B
suppressed close failed A
2
1`
          },
          tips: [
            "Never write `catch (Exception e) {}`. At least log it, and restore the interrupt flag when you catch `InterruptedException`.",
            "Don't use exceptions for normal control flow; creating a stack trace is expensive.",
            "An overriding method may throw fewer or narrower checked exceptions, never broader ones."
          ],
          qa: [
            ["Difference between checked and unchecked exceptions?", "**Checked** exceptions extend `Exception` but not `RuntimeException`; the compiler forces you to catch or declare them. They represent recoverable external problems like I/O. **Unchecked** exceptions extend `RuntimeException` (or `Error`); they usually mean a bug, and handling is optional. Many modern frameworks like Spring prefer unchecked exceptions."],
            ["Difference between `final`, `finally` and `finalize`?", "`final` is a modifier: constant variable, non-overridable method, non-extendable class. `finally` is the block that always runs after try/catch. `finalize()` was a GC callback on `Object`; it is **deprecated for removal** (Java 18) because it is slow and unreliable. Use try-with-resources or `Cleaner` instead."],
            ["What does try-with-resources do if both the body and `close()` throw?", "The body's exception is the one that propagates. The exception from `close()` is not lost; it is added with `addSuppressed` and you can read it with `getSuppressed()`. Resources are closed in reverse order of opening."],
            ["When does a finally block not execute?", "When the JVM stops first: `System.exit()`, `Runtime.halt()`, a crash or kill signal, or the thread never leaves the try (infinite loop, deadlock). Daemon threads are also abandoned at JVM shutdown without running finally."]
          ]
        },
        {
          id: "generics", t: "Generics, type erasure & wildcards (PECS)", level: "adv",
          tldr: "Generics give compile-time type safety; at runtime the type arguments are erased.",
          points: [
            "Generics move `ClassCastException`s from runtime to compile time and remove manual casts.",
            "**Type erasure**: the compiler checks types, then replaces `T` with its bound (`Object` or e.g. `Comparable`) and inserts casts. `List<String>` and `List<Integer>` share one `Class` at runtime.",
            "Because of erasure you cannot do `new T()`, `new T[]`, `instanceof List<String>`, use primitives as type arguments, or overload `m(List<String>)` with `m(List<Integer>)`.",
            "Generics are **invariant**: `List<Integer>` is not a `List<Number>`. Arrays are **covariant** (`Integer[]` is an `Object[]`) and fail at runtime with `ArrayStoreException`.",
            "**PECS**: **P**roducer `extends`, **C**onsumer `super`. Read from `List<? extends Number>`; write to `List<? super Integer>`. `Collections.copy(List<? super T> dst, List<? extends T> src)` is the classic example.",
            "Bounded type parameter: `<T extends Comparable<? super T>>` means T can compare to itself or a supertype."
          ],
          table: {
            title: "Wildcards",
            head: ["Declaration", "Can read as", "Can add", "Use for"],
            rows: [
              ["`List<T>`", "T", "T", "Read and write"],
              ["`List<? extends Number>`", "Number", "Nothing (only null)", "Producer (you read)"],
              ["`List<? super Integer>`", "Object", "Integer", "Consumer (you write)"],
              ["`List<?>`", "Object", "Nothing (only null)", "Don't care about type"]
            ]
          },
          code: {
            src: `import java.util.*;

public class Main {
    static double sum(List<? extends Number> nums) {      // producer: extends
        double t = 0;
        for (Number n : nums) t += n.doubleValue();
        return t;
    }
    static void fill(List<? super Integer> sink) {         // consumer: super
        for (int i = 1; i <= 3; i++) sink.add(i);
    }
    static <T extends Comparable<T>> T max(List<T> xs) {
        T best = xs.get(0);
        for (T x : xs) if (x.compareTo(best) > 0) best = x;
        return best;
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public static void main(String[] args) {
        System.out.println(sum(List.of(1, 2, 3)) + " " + sum(List.of(1.5, 2.5)));

        List<Number> sink = new ArrayList<>();
        fill(sink);
        System.out.println(sink);
        System.out.println(max(List.of("pear", "apple", "zoo")));

        List<String> a = new ArrayList<>();
        List<Integer> b = new ArrayList<>();
        System.out.println(a.getClass() == b.getClass());   // erased

        List raw = a;                  // raw type bypasses the checks
        raw.add(42);
        try { String s = a.get(0); }
        catch (ClassCastException e) { System.out.println("heap pollution: CCE"); }
    }
}`,
            out: `6.0 4.0
[1, 2, 3]
zoo
true
heap pollution: CCE`
          },
          tips: [
            "Never use raw types in new code; they turn off generic checks and cause **heap pollution**.",
            "Type information is not fully gone: generic signatures of fields, methods and superclasses stay in the class file and are readable through reflection (that is how Jackson's `TypeReference` works).",
            "The compiler generates **bridge methods** so that overriding still works after erasure."
          ],
          qa: [
            ["What is type erasure?", "Generic type arguments exist only at **compile time**. After checking, the compiler replaces type parameters with their bounds, adds casts where needed and creates bridge methods. At runtime a `List<String>` is just a `List`. It was chosen for **backward compatibility** with pre-Java-5 code."],
            ["Explain PECS with an example.", "**Producer Extends, Consumer Super.** If a parameter only gives you values, use `? extends T`: `double sum(List<? extends Number>)` accepts lists of Integer or Double. If it only receives values, use `? super T`: `void fill(List<? super Integer>)` accepts `List<Integer>`, `List<Number>` or `List<Object>`."],
            ["Why can't you add an Integer to a `List<? extends Number>`?", "Because the actual list might be a `List<Double>`. The compiler only knows it is a list of **some** subtype of Number, so adding anything except null would be unsafe."],
            ["Why can't you create a generic array like `new T[10]`?", "Arrays check element types at runtime, but T is erased, so the JVM cannot know what array type to create. The usual workaround is `(T[]) new Object[n]` inside the class (with an unchecked warning) or passing a `Class<T>` / `IntFunction<T[]>`."]
          ]
        }
      ]
    },
    {
      g: "Collections",
      items: [
        {
          id: "collections-overview", t: "Collections hierarchy, ArrayList vs LinkedList", level: "basic",
          tldr: "`List` keeps order and duplicates, `Set` keeps unique items, `Map` maps keys to values, `Queue`/`Deque` handle FIFO/LIFO.",
          points: [
            "`Collection` → `List` (`ArrayList`, `LinkedList`), `Set` (`HashSet`, `LinkedHashSet`, `TreeSet`), `Queue`/`Deque` (`ArrayDeque`, `PriorityQueue`, `LinkedList`). `Map` is a **separate** hierarchy (`HashMap`, `LinkedHashMap`, `TreeMap`).",
            "**ArrayList**: backed by an array. O(1) random access, amortised O(1) append, O(n) insert/remove in the middle. Grows by about **1.5x**.",
            "**LinkedList**: doubly linked list. O(1) add/remove **at a known node**, O(n) `get(i)`. More memory per element and poor cache locality, so it is rarely faster in practice.",
            "`HashSet` is a `HashMap` with dummy values. `LinkedHashSet`/`LinkedHashMap` keep insertion order. `TreeSet`/`TreeMap` are red-black trees, sorted, O(log n).",
            "`ArrayDeque` is the recommended stack and queue (faster than `Stack` and `LinkedList`). `PriorityQueue` is a binary heap: `poll` returns the smallest item.",
            "`List.of`, `Set.of`, `Map.of` (Java 9) are **immutable** and reject nulls. `Arrays.asList` is fixed-size but allows `set`."
          ],
          table: {
            title: "ArrayList vs LinkedList",
            head: ["Operation", "ArrayList", "LinkedList"],
            rows: [
              ["`get(i)`", "O(1)", "O(n)"],
              ["Add at end", "Amortised O(1)", "O(1)"],
              ["Add/remove at start", "O(n) (shift)", "O(1)"],
              ["Add/remove in middle", "O(n) shift", "O(n) to find + O(1) to link"],
              ["Memory", "Compact array", "Node with 2 pointers per item"],
              ["Also implements", "`RandomAccess`", "`Deque`"]
            ]
          },
          code: {
            src: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        List<String> list = new ArrayList<>(List.of("b", "a", "c", "a"));
        Set<String> linked = new LinkedHashSet<>(list);
        Set<String> tree = new TreeSet<>(list);
        System.out.println(list + " " + linked + " " + tree);

        Map<String, Integer> counts = new TreeMap<>();
        for (String s : list) counts.merge(s, 1, Integer::sum);
        System.out.println(counts);

        Deque<Integer> stack = new ArrayDeque<>();
        stack.push(1); stack.push(2);
        Queue<Integer> pq = new PriorityQueue<>(List.of(5, 1, 3));
        System.out.println(stack.pop() + " " + pq.poll());

        List<Integer> nums = new ArrayList<>(List.of(10, 20, 30));
        nums.remove(1);                       // by index!
        nums.remove(Integer.valueOf(10));     // by object
        System.out.println(nums);

        try { List.of(1, 2).add(3); }
        catch (UnsupportedOperationException e) { System.out.println("List.of is immutable"); }
        List<Integer> view = Arrays.asList(1, 2);
        view.set(0, 9);                       // allowed; add() is not
        System.out.println(view);
    }
}`,
            out: `[b, a, c, a] [b, a, c] [a, b, c]
{a=2, b=1, c=1}
2 1
[30]
List.of is immutable
[9, 2]`
          },
          tips: [
            "If you know the size, pass it: `new ArrayList<>(n)` or `new HashMap<>(expected / 0.75 + 1)`. Java 19 added `HashMap.newHashMap(n)` for this.",
            "`Collections.unmodifiableList(list)` is a read-only **view**; changes to the original still show through. `List.copyOf` makes a real copy.",
            "`Vector`, `Stack` and `Hashtable` are legacy synchronized classes. Don't use them in new code."
          ],
          qa: [
            ["ArrayList vs LinkedList: which do you use and why?", "Almost always **ArrayList**. It has O(1) random access, a compact memory layout and good CPU cache use. **LinkedList** only wins when you insert or remove at the ends or through an iterator very often, and even then `ArrayDeque` is usually better."],
            ["Difference between HashSet, LinkedHashSet and TreeSet?", "**HashSet**: no order, O(1) operations, backed by HashMap. **LinkedHashSet**: keeps insertion order with a linked list through the entries. **TreeSet**: sorted (natural order or a Comparator), O(log n), backed by a red-black tree, and does not allow null with natural ordering."],
            ["How does `HashSet` ensure uniqueness?", "It stores elements as **keys** of an internal `HashMap` with a shared dummy value. `add` calls `map.put(e, PRESENT)` and returns true only if there was no previous value, so uniqueness depends on `hashCode` and `equals`."]
          ]
        },
        {
          id: "hashmap-internals", t: "HashMap internals: hashing, buckets, resize & treeification", level: "adv",
          tldr: "An array of buckets; the hash picks a bucket; collisions go into a list that becomes a red-black tree when it gets long.",
          points: [
            "`put(k, v)`: compute `h = k.hashCode()`, **spread** it with `h ^ (h >>> 16)`, then index = `(n - 1) & hash` (n is a power of two, so this is a fast modulo).",
            "Empty bucket: store a new node. Otherwise walk the bucket: same hash **and** `equals` → replace value; else append a new node.",
            "Default capacity **16**, load factor **0.75**. When size exceeds `capacity × loadFactor` (12), the table **doubles** and entries are redistributed.",
            "On resize each entry either stays at index `i` or moves to `i + oldCapacity`, decided by one extra hash bit. Java 8 keeps the relative order of nodes.",
            "**Treeification** (Java 8): a bucket with **8+** nodes becomes a red-black tree if the table has at least **64** buckets (otherwise the table resizes instead). It turns back into a list at **6**.",
            "One `null` key is allowed (always bucket 0). `HashMap` is not thread-safe; use `ConcurrentHashMap` for shared access."
          ],
          code: {
            src: `import java.util.*;

public class Main {
    static class Key {
        int id;
        Key(int id) { this.id = id; }
        @Override public boolean equals(Object o) { return o instanceof Key k && k.id == id; }
        @Override public int hashCode() { return id; }
    }
    static int spread(int h) { return h ^ (h >>> 16); }

    public static void main(String[] args) {
        int n = 16;
        for (String s : List.of("a", "Aa", "BB")) {
            int h = s.hashCode();
            System.out.println(s + " hash=" + h + " bucket=" + ((n - 1) & spread(h)));
        }

        Map<Key, String> map = new HashMap<>();
        Key k = new Key(1);
        map.put(k, "one");
        k.id = 2;                              // mutate the key after insert
        System.out.println(map.get(k) + " " + map.get(new Key(1)) + " " + map.size());

        Map<String, Integer> m = new HashMap<>();
        m.put(null, 0);
        System.out.println(m.get(null) + " " + m.put("x", 1) + " " + m.put("x", 2));
    }
}`,
            out: `a hash=97 bucket=1
Aa hash=2112 bucket=0
BB hash=2112 bucket=0
null null 1
0 null 1`
          },
          tips: [
            "`\"Aa\"` and `\"BB\"` have the same hashCode. Strings built from these blocks are a classic way to create many collisions.",
            "Iteration order of `HashMap` is not defined and can change after a resize. Use `LinkedHashMap` if order matters.",
            "In a tree bucket, ordering uses `compareTo` if keys are `Comparable`; otherwise it falls back to class name and identity hash tie-breaks."
          ],
          qa: [
            ["How does HashMap work internally?", "It keeps an **array of buckets**. `put` computes the key's `hashCode`, spreads the high bits into the low bits, and uses `(n - 1) & hash` as the index. If the bucket is empty it stores a node; if not, it walks the bucket and uses `equals` to find an existing key to replace, or appends a new node. When the size passes **capacity × 0.75**, the table doubles. Long buckets (8+) become **red-black trees** when capacity is at least 64."],
            ["What changed in HashMap in Java 8?", "**Treeification** of long buckets, so worst-case lookups are O(log n) instead of O(n) (this also defends against hash-flooding attacks). A simpler hash spread function. Resizing keeps node order and no longer reverses lists, which removed the infinite-loop bug that unsafe concurrent use could trigger in Java 7."],
            ["Why is the capacity always a power of two?", "So the index can be computed with a fast bit mask `(n - 1) & hash` instead of `%`, and so a resize can split each bucket into just two places (`i` or `i + oldCap`) by checking one bit. The hash spread step makes sure the high bits still influence the index."],
            ["What happens if you mutate a key after putting it in a HashMap?", "Its hashCode changes, so `get` looks in a **different bucket** and returns null. The old entry still sits in its original bucket, where `equals` no longer matches either. It becomes a leak you can only reach by iterating. That is why keys should be immutable."]
          ],
          hood: {
            impl: "`Node<K,V>[] table` plus `TreeNode` bins; each node stores hash, key, value and next.",
            diagram: `put("Aa", v)   hashCode=2112   spread=2112   idx=(16-1)&2112=0

table (capacity 16, threshold 12)
┌────┐
│ 0  │──► [h=2112 "Aa"] ──► [h=2112 "BB"]     (collision list)
├────┤
│ 1  │──► [h=97 "a"]
├────┤
│ 2  │    null
├────┤
│ .. │
├────┤
│ 7  │──► TreeNode bin (red-black tree)       8+ nodes & cap ≥ 64
├────┤
│ 15 │    null
└────┘
size > 12 ──► resize to 32: node stays at i or moves to i+16`,
            points: [
              "Constants in the JDK source: `DEFAULT_INITIAL_CAPACITY = 16`, `TREEIFY_THRESHOLD = 8`, `UNTREEIFY_THRESHOLD = 6`, `MIN_TREEIFY_CAPACITY = 64`.",
              "The table is created lazily on the first `put`, not in the constructor.",
              "`LinkedHashMap` extends HashMap and adds a doubly linked list through the entries. With `accessOrder = true` and `removeEldestEntry` it becomes a simple **LRU cache**."
            ]
          }
        },
        {
          id: "iterators-concurrent", t: "Fail-fast vs fail-safe iterators & ConcurrentHashMap", level: "adv",
          tldr: "Normal collections throw when modified during iteration; concurrent collections let you iterate a snapshot or a live, weakly consistent view.",
          points: [
            "**Fail-fast** iterators (`ArrayList`, `HashMap`, ...) check a `modCount`. If the collection changed structurally outside the iterator, the next `next()` throws `ConcurrentModificationException`. It is best-effort, not a guarantee.",
            "Safe ways to remove while iterating: `iterator.remove()`, `removeIf`, or collect and remove afterwards.",
            "**Fail-safe / weakly consistent** iterators never throw CME. `CopyOnWriteArrayList` iterates a **snapshot**; `ConcurrentHashMap` iterates the live table and may or may not see concurrent updates.",
            "**ConcurrentHashMap** (Java 8+): no global lock and no segments. Empty bucket inserts use **CAS**; other writes **lock only the bucket's first node**; reads are lock-free using volatile reads.",
            "CHM rejects `null` keys and values, because `get` returning null must clearly mean “absent” in concurrent code.",
            "Use atomic compound methods: `compute`, `merge`, `putIfAbsent`, `computeIfAbsent`. `if (!map.containsKey(k)) map.put(k, v)` is a race."
          ],
          table: {
            title: "Thread-safe map options",
            head: ["Option", "Locking", "Nulls", "Iterator"],
            rows: [
              ["`Hashtable`", "Whole map, every method", "No", "Fail-fast (legacy Enumeration is not)"],
              ["`Collections.synchronizedMap`", "Whole map", "Like the wrapped map", "Fail-fast; you must lock manually while iterating"],
              ["`ConcurrentHashMap`", "CAS + per-bucket lock", "No", "Weakly consistent"],
              ["`ConcurrentSkipListMap`", "Lock-free, sorted", "No", "Weakly consistent"]
            ]
          },
          code: {
            src: `import java.util.*;
import java.util.concurrent.*;

public class Main {
    public static void main(String[] args) {
        List<Integer> list = new ArrayList<>(List.of(1, 2, 3, 4));
        try {
            for (Integer n : list) if (n == 2) list.remove(n);
        } catch (ConcurrentModificationException e) {
            System.out.println("fail-fast: CME");
        }

        List<Integer> sneaky = new ArrayList<>(List.of(1, 2, 3, 4));
        for (Integer n : sneaky) if (n == 3) sneaky.remove(n);   // second-to-last
        System.out.println("no CME, 4 never visited: " + sneaky);

        List<Integer> safe = new ArrayList<>(List.of(1, 2, 3, 4));
        Iterator<Integer> it = safe.iterator();
        while (it.hasNext()) if (it.next() % 2 == 0) it.remove();
        System.out.println(safe);

        List<Integer> cow = new CopyOnWriteArrayList<>(List.of(1, 2, 3));
        for (Integer n : cow) cow.add(n * 10);                  // iterates a snapshot
        System.out.println(cow);

        ConcurrentHashMap<String, Integer> chm = new ConcurrentHashMap<>();
        for (String w : "a b a c a".split(" ")) chm.merge(w, 1, Integer::sum);
        System.out.println(new TreeMap<>(chm));
        try { chm.put("k", null); }
        catch (NullPointerException e) { System.out.println("CHM rejects null"); }
    }
}`,
            out: `fail-fast: CME
no CME, 4 never visited: [1, 2, 4]
[1, 3]
[1, 2, 3, 10, 20, 30]
{a=3, b=1, c=1}
CHM rejects null`
          },
          tips: [
            "CME is not only a threading problem; the single-threaded “remove inside for-each” bug is the most common cause.",
            "`CopyOnWriteArrayList` copies the whole array on every write. Use it only for read-mostly data such as listener lists.",
            "CHM `size()` is an estimate under concurrent updates; use `mappingCount()` for large maps. Deep threading topics live in the Java Multithreading page."
          ],
          qa: [
            ["Difference between fail-fast and fail-safe iterators?", "**Fail-fast** iterators detect structural changes made outside the iterator (via `modCount`) and throw `ConcurrentModificationException`; ArrayList and HashMap use them. **Fail-safe** (more precisely snapshot or weakly consistent) iterators work on a copy or tolerate concurrent changes and never throw CME; CopyOnWriteArrayList and ConcurrentHashMap use them."],
            ["How do you remove elements from a list while iterating?", "Use `Iterator.remove()`, or `list.removeIf(predicate)`, which is cleaner. Calling `list.remove()` inside a for-each loop causes CME (or, when removing the second-to-last element, silently skips the last one)."],
            ["How is ConcurrentHashMap thread-safe without locking the whole map?", "In Java 8+ it uses **CAS** to place a node into an empty bucket and a **synchronized block on the bucket's head node** for other updates, so different buckets are updated in parallel. Reads use volatile reads and don't lock at all. Resizing is done cooperatively by several threads. Java 7 used 16 segment locks instead."],
            ["Why doesn't ConcurrentHashMap allow null?", "In a concurrent map you can't call `containsKey` then `get` atomically. If `get` returned null, you could not tell “no mapping” from “mapped to null”. Banning null removes that ambiguity."]
          ]
        }
      ]
    },
    {
      g: "Modern Java (8 → 21)",
      items: [
        {
          id: "lambdas-functional", t: "Lambdas, functional interfaces, method refs & Comparator", level: "mid",
          tldr: "A lambda is a short implementation of an interface with one abstract method. `Comparator` is the one you will use most.",
          points: [
            "A **functional interface** has exactly **one abstract method** (default and static methods don't count). `@FunctionalInterface` makes the compiler check it.",
            "Core ones in `java.util.function`: `Function<T,R>`, `BiFunction`, `Consumer<T>`, `Supplier<T>`, `Predicate<T>`, `UnaryOperator<T>`, `BinaryOperator<T>`, plus primitive versions like `IntPredicate`.",
            "Lambdas can capture local variables only if they are **effectively final**. They have no own `this`; `this` means the enclosing instance.",
            "**Method references**: static (`Integer::parseInt`), bound instance (`str::length`), unbound instance (`String::toUpperCase`), constructor (`ArrayList::new`).",
            "**Comparable** (`compareTo`, in the class itself) defines the **natural order**. **Comparator** (`compare`, a separate object) defines any number of **custom orders**.",
            "Build comparators with `Comparator.comparing(...)`, `.thenComparing(...)`, `.reversed()`, `nullsFirst(...)`."
          ],
          table: {
            title: "Comparable vs Comparator",
            head: ["", "Comparable", "Comparator"],
            rows: [
              ["Package", "`java.lang`", "`java.util`"],
              ["Method", "`compareTo(T other)`", "`compare(T a, T b)`"],
              ["Where", "Inside the class being sorted", "Separate class or lambda"],
              ["How many orders", "One natural order", "As many as you like"],
              ["Used by", "`Collections.sort(list)`, `TreeMap` default", "`list.sort(cmp)`, `new TreeMap<>(cmp)`"]
            ]
          },
          code: {
            src: `import java.util.*;
import java.util.function.*;

public class Main {
    record Emp(String name, String dept, int salary) {}

    public static void main(String[] args) {
        Function<Integer, Integer> twice = x -> x * 2;
        Function<Integer, Integer> plus3 = x -> x + 3;
        System.out.println(twice.andThen(plus3).apply(5) + " " + twice.compose(plus3).apply(5));

        Predicate<String> empty = String::isEmpty;
        Supplier<List<String>> maker = ArrayList::new;
        BinaryOperator<Integer> add = Integer::sum;
        UnaryOperator<String> up = String::toUpperCase;
        System.out.println(empty.negate().test("") + " " + maker.get() + " "
            + add.apply(2, 3) + " " + up.apply("hi"));

        int base = 10;                         // effectively final
        IntUnaryOperator addBase = x -> x + base;
        System.out.println(addBase.applyAsInt(5));

        List<Emp> emps = new ArrayList<>(List.of(
            new Emp("Ravi", "eng", 90), new Emp("Asha", "eng", 120), new Emp("Meera", "hr", 90)));
        emps.sort(Comparator.comparingInt(Emp::salary).reversed().thenComparing(Emp::name));
        emps.forEach(e -> System.out.println(e.name() + " " + e.salary()));
    }
}`,
            out: `13 16
false [] 5 HI
15
Asha 120
Meera 90
Ravi 90`
          },
          tips: [
            "Don't write comparators as `a.x - b.x`; subtraction can overflow. Use `Integer.compare` or `Comparator.comparingInt`.",
            "`.reversed()` applies to the **whole chain built so far**, so place it carefully.",
            "Lambdas are not compiled into anonymous inner class files; they use `invokedynamic` and `LambdaMetafactory` at runtime."
          ],
          qa: [
            ["What is a functional interface? Give examples.", "An interface with **exactly one abstract method**, so a lambda or method reference can implement it. Examples: `Runnable`, `Callable`, `Comparator`, and `Function`, `Predicate`, `Supplier`, `Consumer` from `java.util.function`. `@FunctionalInterface` is optional but lets the compiler enforce the rule."],
            ["Difference between Comparable and Comparator?", "**Comparable** is implemented by the class itself (`compareTo`) and gives one **natural ordering**, e.g. String alphabetical order. **Comparator** is a separate strategy object (`compare`) so you can sort the same class in many ways, and also sort classes you can't modify."],
            ["Why must captured variables be effectively final?", "The lambda receives a **copy** of the local variable's value, because the lambda may run after the method returns (on another thread, for example). If the variable could change, the copy and the original would disagree. Requiring effectively final avoids that confusion and data races."],
            ["Lambda vs anonymous inner class?", "A lambda can only implement a functional interface, has no own `this` (it refers to the enclosing object), adds no new scope for variable names, and is linked at runtime via `invokedynamic`. An anonymous class can implement any interface or extend a class, can have state, has its own `this`, and produces a separate `.class` file."]
          ]
        },
        {
          id: "streams-optional", t: "Streams API & Optional", level: "mid",
          tldr: "A stream is a lazy pipeline: source → intermediate operations → one terminal operation.",
          points: [
            "**Intermediate** operations (`filter`, `map`, `flatMap`, `sorted`, `distinct`, `peek`) are **lazy** and return a new stream. Nothing runs until a **terminal** operation (`collect`, `forEach`, `reduce`, `count`, `findFirst`).",
            "Streams **don't modify** the source and can be consumed **only once**.",
            "Elements flow one at a time through the whole pipeline, and **short-circuit** ops (`findFirst`, `anyMatch`, `limit`) stop early.",
            "`Collectors`: `toList`, `toSet`, `toMap` (throws on duplicate keys unless you pass a merge function), `groupingBy`, `partitioningBy`, `joining`, `counting`.",
            "`map` is one-to-one; `flatMap` turns each element into a stream and flattens them. Java 16 added `stream.toList()` (unmodifiable).",
            "**Optional** is a return type for “maybe no result”. Use `map`, `filter`, `orElse`, `orElseGet`, `orElseThrow`, `ifPresent`. Don't use it for fields, parameters or collections."
          ],
          code: {
            src: `import java.util.*;
import java.util.stream.*;

public class Main {
    record Emp(String name, String dept, int salary) {}

    public static void main(String[] args) {
        List<Emp> emps = List.of(
            new Emp("Ravi", "eng", 90), new Emp("Asha", "eng", 120),
            new Emp("Meera", "hr", 70), new Emp("John", "hr", 85));

        System.out.println(emps.stream().filter(e -> e.salary() > 80)
            .map(Emp::name).sorted().collect(Collectors.joining(", ")));

        Map<String, Long> byDept = emps.stream().collect(
            Collectors.groupingBy(Emp::dept, TreeMap::new, Collectors.counting()));
        System.out.println(byDept);
        Map<Boolean, List<String>> split = emps.stream().collect(Collectors.partitioningBy(
            e -> e.salary() >= 90, Collectors.mapping(Emp::name, Collectors.toList())));
        System.out.println(split);

        System.out.println(IntStream.rangeClosed(1, 5).map(x -> x * x).sum());
        System.out.println(Stream.of(List.of(1, 2), List.of(3)).flatMap(List::stream).toList());

        Stream.of("a", "b", "c")
            .peek(s -> System.out.print("peek " + s + " | "))
            .filter(s -> s.equals("b"))
            .findFirst()                                  // stops after "b"
            .ifPresent(s -> System.out.println("found " + s));

        Optional<String> rich = emps.stream().filter(e -> e.salary() > 500).map(Emp::name).findFirst();
        System.out.println(rich.isPresent() + " " + rich.orElse("none") + " " + rich.map(String::length).orElse(0));

        Stream<String> once = Stream.of("x");
        once.count();
        try { once.count(); }
        catch (IllegalStateException e) { System.out.println("stream already used"); }
    }
}`,
            out: `Asha, John, Ravi
{eng=2, hr=2}
{false=[Meera, John], true=[Ravi, Asha]}
55
[1, 2, 3]
peek a | peek b | found b
false none 0
stream already used`
          },
          tips: [
            "`orElse(x)` **always** evaluates `x`; `orElseGet(() -> x)` only evaluates when empty. Matters when `x` is a DB call.",
            "Avoid side effects in `map`/`filter`. `peek` is for debugging only.",
            "`parallelStream()` uses the common ForkJoinPool. It helps only for large, CPU-bound, easily split work with no shared state."
          ],
          qa: [
            ["Difference between intermediate and terminal operations?", "**Intermediate** operations like `filter` and `map` return a new stream and are **lazy**; they only describe the pipeline. A **terminal** operation like `collect`, `forEach` or `reduce` starts the processing and produces a result or side effect. After it, the stream is consumed."],
            ["Difference between `map` and `flatMap`?", "`map` transforms each element into **exactly one** new element: `Stream<List<Integer>>` stays a stream of lists. `flatMap` maps each element to a **stream** and concatenates those streams, so `Stream<List<Integer>>` becomes `Stream<Integer>`."],
            ["How would you find the second highest salary with streams?", "`emps.stream().map(Emp::salary).distinct().sorted(Comparator.reverseOrder()).skip(1).findFirst()`. It returns an `Optional<Integer>`, which is empty if there is no second distinct salary."],
            ["Why shouldn't Optional be used as a field or parameter?", "It was designed as a **return type** to force callers to think about absence. As a field it adds memory overhead and is not Serializable; as a parameter it makes calls clumsy and the argument itself can still be null. Use overloads or nullable parameters with clear docs instead."]
          ]
        },
        {
          id: "immutability-records", t: "Immutable classes & records", level: "mid",
          tldr: "An immutable object's state never changes after construction. Records (Java 16) make immutable data carriers one line long.",
          points: [
            "Recipe: make the class `final`, all fields `private final`, no setters, initialise everything in the constructor, and **defensively copy** mutable inputs and outputs.",
            "Benefits: thread-safe without locks, safe to share and cache, safe as map keys, easier to reason about.",
            "A **record** `record Point(int x, int y) {}` generates private final fields, a canonical constructor, accessors `x()`/`y()`, and `equals`, `hashCode`, `toString`.",
            "Records are implicitly `final`, cannot extend another class (they extend `java.lang.Record`), but can implement interfaces and add methods and static members.",
            "Use a **compact constructor** for validation and normalisation. Records are only **shallowly** immutable: a `List` component must be copied (`List.copyOf`).",
            "Modifying an immutable object means returning a new one (`withX`, `plus`), like `String` and `LocalDate`."
          ],
          code: {
            src: `import java.util.*;

public class Main {
    record Money(long cents, String currency) {
        Money {                                       // compact constructor
            if (cents < 0) throw new IllegalArgumentException("negative");
            Objects.requireNonNull(currency);
        }
        Money plus(Money o) { return new Money(cents + o.cents, currency); }
    }
    record Team(String name, List<String> members) {
        Team { members = List.copyOf(members); }      // defensive copy
    }

    public static void main(String[] args) {
        Money a = new Money(500, "INR");
        Money b = a.plus(new Money(250, "INR"));
        System.out.println(a + " -> " + b);
        System.out.println(a.equals(new Money(500, "INR")) + " " + a.cents());

        List<String> src = new ArrayList<>(List.of("asha"));
        Team t = new Team("core", src);
        src.add("ravi");                              // does not leak in
        System.out.println(t.members());
        try { t.members().add("x"); }
        catch (UnsupportedOperationException e) { System.out.println("members are read-only"); }
        try { new Money(-1, "INR"); }
        catch (IllegalArgumentException e) { System.out.println("rejected: " + e.getMessage()); }
    }
}`,
            out: `Money[cents=500, currency=INR] -> Money[cents=750, currency=INR]
true 500
[asha]
members are read-only
rejected: negative`
          },
          tips: [
            "Records are a poor fit for JPA entities, which need a no-arg constructor, mutability and proxies. They are great for DTOs, value objects and map keys.",
            "`Collections.unmodifiableList(x)` is a view, so the original can still change underneath; `List.copyOf` is a true copy.",
            "Records can be generic and can be declared locally inside a method."
          ],
          qa: [
            ["How do you create an immutable class in Java?", "Declare the class **final**; make all fields **private final**; set them only in the constructor; provide no setters; **defensively copy** mutable arguments in the constructor and mutable fields in getters (or store unmodifiable copies); and return new instances for any “modification”."],
            ["What is a record and what does it generate?", "A **record** is a transparent, shallowly immutable data carrier. From the header it generates private final fields, a canonical constructor, accessor methods named after the components, and `equals`, `hashCode` and `toString` based on all components."],
            ["Can a record have extra fields, methods or inheritance?", "It can have **static** fields, static and instance methods, nested types and extra constructors that delegate to the canonical one. It **cannot** declare instance fields beyond its components and cannot extend a class, but it can implement interfaces."]
          ]
        },
        {
          id: "sealed-patterns", t: "Sealed classes & pattern matching (instanceof, switch, records)", level: "mid",
          tldr: "Sealed types close a hierarchy; pattern matching lets `switch` check every subtype safely without casts.",
          points: [
            "`sealed interface Shape permits Circle, Square` lists every allowed subtype (Java 17). Each subtype must be `final`, `sealed` or `non-sealed`.",
            "**Pattern matching for instanceof** (Java 16): `if (o instanceof String s && s.length() > 3)` tests, casts and binds in one step.",
            "**Switch expressions** (Java 14) use `->`, return a value, have no fall-through, and use `yield` in block bodies.",
            "**Pattern matching for switch** (Java 21) allows type patterns, `when` guards and `case null`. Over a sealed type the compiler checks **exhaustiveness**, so no `default` is needed.",
            "**Record patterns** (Java 21) destructure records inline: `case Rect(double w, double h) -> w * h`. They can be nested.",
            "Together these give algebraic data types: add a new subtype and every non-exhaustive switch fails to compile."
          ],
          code: {
            src: `public class Main {
    sealed interface Shape permits Circle, Square, Rect {}
    record Circle(double r) implements Shape {}
    record Square(double side) implements Shape {}
    record Rect(double w, double h) implements Shape {}

    static double area(Shape s) {
        return switch (s) {                        // exhaustive: no default
            case Circle c -> Math.PI * c.r() * c.r();
            case Square sq -> sq.side() * sq.side();
            case Rect(double w, double h) -> w * h;  // record pattern
        };
    }

    static String describe(Object o) {
        return switch (o) {
            case null -> "null!";
            case Integer i when i > 100 -> "big int " + i;
            case Integer i -> "int " + i;
            case String s -> "string of length " + s.length();
            default -> "other " + o.getClass().getSimpleName();
        };
    }

    public static void main(String[] args) {
        System.out.printf("%.2f %.1f %.1f%n", area(new Circle(1)), area(new Square(2)), area(new Rect(2, 3)));
        for (Object o : new Object[]{42, 500, "hey", 3.5, null}) System.out.println(describe(o));

        Object obj = "pattern";
        if (obj instanceof String str && str.length() > 3) System.out.println(str.toUpperCase());
    }
}`,
            out: `3.14 4.0 6.0
int 42
big int 500
string of length 3
other Double
null!
PATTERN`
          },
          tips: [
            "Order matters: a more specific case (`Integer i when i > 100`) must come before the general `Integer i`, or the compiler reports it as dominated.",
            "Without `case null`, a switch on a null reference still throws NPE, as before.",
            "Unnamed patterns `_` (e.g. `case Rect(var w, _)`) were preview in Java 21 and became final in Java 22."
          ],
          qa: [
            ["What are sealed classes and why use them?", "A **sealed** class or interface restricts which classes may extend or implement it with `permits`. It lets you model a **closed set** of variants (like `Payment = Card | Upi | Wallet`), keeps the hierarchy under your control, and lets the compiler check that a `switch` covers every case."],
            ["What does pattern matching for switch add over the old switch?", "Old switch only worked on primitives, enums and strings, and fell through by default. **Pattern switch** (Java 21) matches on **types and record structure**, supports `when` guards and `case null`, binds variables without casts, and is checked for exhaustiveness when used as an expression or over sealed types."],
            ["Switch statement vs switch expression?", "A **switch expression** returns a value (`int x = switch (d) { ... };`), must be exhaustive, and with `->` has no fall-through. Block bodies return with `yield`. A classic switch **statement** with `case X:` labels falls through unless you `break`."]
          ]
        },
        {
          id: "modern-syntax", t: "var, text blocks & what's new in Java 21 (and 25)", level: "basic",
          tldr: "Small syntax wins since Java 10, plus the Java 21 LTS headline features.",
          points: [
            "`var` (Java 10) infers the type of **local variables** from the initializer. It is still static typing. Not allowed for fields, method parameters or return types, and needs an initializer.",
            "**Text blocks** (Java 15): `\"\"\"` multi-line strings. The common leading indentation is stripped based on the least-indented line, including the closing delimiter.",
            "**Java 21 LTS** (Sept 2023): virtual threads, sequenced collections, record patterns, pattern matching for switch, generational ZGC (opt-in).",
            "**Sequenced collections** add `getFirst`, `getLast`, `addFirst`, `addLast`, `removeFirst`, `reversed` to lists, deques, `LinkedHashSet`, `LinkedHashMap` and sorted sets and maps.",
            "**Virtual threads** are cheap JVM-managed threads for blocking I/O code (`Executors.newVirtualThreadPerTaskExecutor()`). Details are on the Java Multithreading page.",
            "**Java 25 LTS** (Sept 2025) finalised compact source files with instance `main` methods, flexible constructor bodies (statements before `super(...)`), module import declarations and scoped values."
          ],
          table: {
            title: "Feature timeline (final releases)",
            head: ["Version", "Notable features"],
            rows: [
              ["8 (LTS)", "Lambdas, streams, `Optional`, default methods, `java.time`"],
              ["9", "Modules (JPMS), `List.of`, private interface methods, JShell"],
              ["10 / 11 (LTS)", "`var`; `HttpClient`, `String.isBlank/strip/lines`, run `java File.java`"],
              ["14–16", "Switch expressions, text blocks, records, pattern matching for `instanceof`"],
              ["17 (LTS)", "Sealed classes, strong encapsulation of JDK internals"],
              ["21 (LTS)", "Virtual threads, sequenced collections, record patterns, pattern switch"],
              ["25 (LTS)", "Compact source files, flexible constructor bodies, scoped values, compact object headers"]
            ]
          },
          code: {
            src: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        var names = new ArrayList<String>();        // inferred ArrayList<String>
        names.add("asha");
        for (var n : names) System.out.println(n.getClass().getSimpleName());

        String json = """
            {
              "name": "asha",
              "tags": ["java", "spring"]
            }
            """;
        System.out.print(json);

        String day = "FRI";
        int hours = switch (day) {
            case "SAT", "SUN" -> 0;
            case "FRI" -> { int h = 6; yield h; }
            default -> 8;
        };
        System.out.println(hours);

        List<Integer> seq = new ArrayList<>(List.of(1, 2, 3));   // Java 21
        System.out.println(seq.getFirst() + " " + seq.getLast() + " " + seq.reversed());
        LinkedHashMap<String, Integer> lhm = new LinkedHashMap<>();
        lhm.put("a", 1); lhm.put("b", 2);
        lhm.putFirst("z", 0);
        System.out.println(lhm + " " + lhm.firstEntry());
    }
}`,
            out: `String
{
  "name": "asha",
  "tags": ["java", "spring"]
}
6
1 3 [3, 2, 1]
{z=0, a=1, b=2} z=0`
          },
          tips: [
            "`var list = new ArrayList<>();` infers `ArrayList<Object>`. Give the type argument on the right side.",
            "Use `var` when the type is obvious from the right-hand side; avoid it when it hides an important type.",
            "String templates were a preview in Java 21–22 and were **withdrawn**. Don't mention them as a shipped feature."
          ],
          qa: [
            ["Is `var` dynamic typing?", "No. `var` is **local variable type inference**: the compiler fixes the type from the initializer at compile time, and it can never change. `var x = 1; x = \"s\";` does not compile."],
            ["What are the key features of Java 21?", "**Virtual threads** (cheap threads for blocking code), **sequenced collections** (`getFirst`, `getLast`, `reversed`), **record patterns** and **pattern matching for switch** (final), and **generational ZGC**. It is an LTS release, so many companies upgraded from 17 to 21."],
            ["Why do companies stay on LTS versions?", "**LTS** releases (8, 11, 17, 21, 25) get several years of security and bug-fix updates from vendors. Non-LTS releases are only supported for six months, until the next release comes out."]
          ]
        }
      ]
    },
    {
      g: "JVM internals",
      items: [
        {
          id: "jvm-memory-gc", t: "JVM memory (heap, stack, metaspace) & garbage collection", level: "adv",
          tldr: "Objects live on the GC-managed heap, method frames on per-thread stacks, and class metadata in native metaspace.",
          points: [
            "**Heap** (shared): all objects and arrays. Divided into **young** (eden + survivor spaces) and **old** generations. Sized with `-Xms` / `-Xmx`. Full → `OutOfMemoryError: Java heap space`.",
            "**Stack** (one per thread): a frame per method call with local variables, operand stack and return address. Primitives and references live here. Too deep → `StackOverflowError`. Sized with `-Xss`.",
            "**Metaspace** (Java 8+, native memory): class metadata. Replaced PermGen. Unbounded by default; cap with `-XX:MaxMetaspaceSize`. Class-loader leaks cause `OutOfMemoryError: Metaspace`.",
            "Others: PC register per thread, native method stacks, code cache (JIT output), direct buffers.",
            "**GC basics**: an object is garbage when it is **unreachable from GC roots** (thread stacks, static fields, JNI refs). Cycles are collected too. Most objects die young (**generational hypothesis**), so young GCs are frequent and cheap.",
            "**G1** (default since Java 9): region-based, collects regions with the most garbage first, aims for a pause target (`-XX:MaxGCPauseMillis`, default 200 ms). **ZGC**: concurrent, sub-millisecond pauses, huge heaps; generational since Java 21 and the only mode since Java 24."
          ],
          table: {
            title: "Garbage collectors in modern HotSpot",
            head: ["Collector", "Flag", "Good for", "Pauses"],
            rows: [
              ["Serial", "`-XX:+UseSerialGC`", "Small heaps, single CPU, containers with 1 core", "Stop-the-world, single thread"],
              ["Parallel", "`-XX:+UseParallelGC`", "Batch jobs, max throughput", "Stop-the-world, many threads"],
              ["G1 (default)", "`-XX:+UseG1GC`", "General server apps", "Short, target-based"],
              ["ZGC", "`-XX:+UseZGC`", "Large heaps, low latency", "Sub-millisecond, mostly concurrent"],
              ["Shenandoah", "`-XX:+UseShenandoahGC`", "Low latency (not in every JDK build)", "Very short, concurrent compaction"]
            ]
          },
          code: [
            {
              title: "StackOverflowError vs heap",
              src: `public class Main {
    static int depth = 0;
    static void recurse() { depth++; recurse(); }

    public static void main(String[] args) {
        try { recurse(); }
        catch (StackOverflowError e) { System.out.println("StackOverflowError, deep: " + (depth > 1000)); }

        int local = 42;                       // value lives in the stack frame
        int[] arr = new int[3];               // reference on stack, array on heap
        arr[0] = local;
        Runtime rt = Runtime.getRuntime();
        System.out.println(arr[0] + " " + (rt.maxMemory() >= rt.totalMemory()));
    }
}`,
              out: `StackOverflowError, deep: true
42 true`
            },
            {
              title: "Common JVM memory and GC flags",
              lang: "bash",
              src: `java -Xms512m -Xmx2g -Xss1m \\
     -XX:MaxMetaspaceSize=256m \\
     -XX:+UseG1GC -XX:MaxGCPauseMillis=100 \\
     -XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/var/log/app \\
     -Xlog:gc*:file=gc.log \\
     -jar app.jar

# Low-latency alternative (generational by default since JDK 23)
java -XX:+UseZGC -Xmx16g -jar app.jar

# Inspect a running JVM
jcmd <pid> GC.heap_info
jcmd <pid> GC.class_histogram`
            }
          ],
          tips: [
            "A **memory leak** in Java is an object that is still reachable but no longer needed: growing static maps, caches without eviction, unremoved listeners, `ThreadLocal` in thread pools.",
            "In containers the JVM respects cgroup limits; prefer `-XX:MaxRAMPercentage` over a hard-coded `-Xmx`.",
            "`System.gc()` is only a hint. Don't rely on it."
          ],
          qa: [
            ["What is stored on the heap vs the stack?", "The **heap** holds all objects and arrays and is shared by all threads; the GC manages it. Each thread's **stack** holds frames for method calls: local primitives, references to heap objects and return addresses. Stack memory is freed automatically when a method returns.\nWith escape analysis the JIT may avoid heap allocation for objects that never leave a method, but conceptually objects are on the heap."],
            ["Why was PermGen replaced by Metaspace?", "**PermGen** had a fixed maximum size inside the heap, and apps that loaded many classes (app servers, hot redeploys) hit `OutOfMemoryError: PermGen space`. **Metaspace** (Java 8) stores class metadata in native memory and grows as needed, and interned strings and static fields moved to the normal heap."],
            ["How does the GC decide an object is garbage?", "By **reachability**, not reference counting. Starting from **GC roots** (local variables in active frames, static fields, JNI references, active threads), the GC marks everything reachable. Anything not marked is garbage, even objects in reference cycles."],
            ["G1 vs ZGC: when would you choose each?", "**G1** is the default and a good balance of throughput and pause time for typical heaps. **ZGC** does almost all work concurrently, keeping pauses under a millisecond even with very large heaps, at the cost of some CPU and memory overhead. Choose ZGC for latency-sensitive services; stay on G1 otherwise. Use Parallel GC for batch jobs that only care about throughput."]
          ],
          hood: {
            impl: "Runtime data areas defined by the JVM spec, as laid out by HotSpot with a generational collector.",
            diagram: `┌──────────────────────── JVM process ─────────────────────────┐
│ HEAP (shared, GC-managed)                                    │
│ ┌──────────── Young ────────────┐ ┌──────── Old ───────────┐ │
│ │ Eden │ Survivor0 │ Survivor1  │ │ long-lived objects     │ │
│ └───────────────────────────────┘ └────────────────────────┘ │
│   new objects ─► Eden ─minor GC─► Survivor ─age─► Old        │
├──────────────────────────────────────────────────────────────┤
│ Thread 1 stack   Thread 2 stack   ...  (frames: locals, refs)│
│ PC registers, native method stacks                           │
├──────────────────────────────────────────────────────────────┤
│ Native memory: Metaspace (class metadata), Code cache (JIT), │
│ thread stacks, direct ByteBuffers                            │
└──────────────────────────────────────────────────────────────┘`,
            points: [
              "Threads allocate in a private **TLAB** (thread-local allocation buffer) inside Eden, so `new` is usually just a pointer bump.",
              "G1 does not have fixed young/old areas; it splits the heap into equal **regions** and labels each as eden, survivor, old or humongous.",
              "Objects that survive enough minor GCs (the tenuring threshold) are **promoted** to the old generation."
            ]
          }
        },
        {
          id: "classloading-reflection", t: "Class loading, reflection & serialization", level: "adv",
          tldr: "Class loaders find and define classes using parent-first delegation; reflection and serialization work on classes at runtime.",
          points: [
            "Built-in loaders: **Bootstrap** (core `java.base`, written in native code, shown as `null`), **Platform** (other JDK modules; was the Extension loader before Java 9), **Application/System** (your classpath).",
            "**Parent delegation**: a loader asks its parent first and only loads the class itself if the parent can't. This stops apps from replacing `java.lang.String`.",
            "Lifecycle: **Loading** → **Linking** (verify, prepare static fields with defaults, resolve symbols) → **Initialization** (run static initializers) — lazily, on first active use.",
            "A class is identified by its **name and its defining loader**. The same class loaded by two loaders gives two types, and casting between them throws `ClassCastException`.",
            "**Reflection** (`Class`, `Field`, `Method`, `Constructor`) inspects and calls members at runtime. Frameworks (Spring, Hibernate, Jackson, JUnit) rely on it. It is slower, skips compile-time checks, and since Java 17 cannot open JDK internals unless you use `--add-opens`.",
            "**Serialization**: a class implements `Serializable`; `transient` and `static` fields are skipped; declare `serialVersionUID`. Deserialization does not run the class's constructors and is a known **security risk**, so prefer JSON/Protobuf and use deserialization filters."
          ],
          code: {
            src: `import java.io.*;
import java.lang.reflect.*;

public class Main {
    static class User implements Serializable {
        private static final long serialVersionUID = 1L;
        private String name;
        private transient String password;
        User(String name, String password) { this.name = name; this.password = password; }
        private String secret() { return "hidden-" + name; }
    }

    public static void main(String[] args) throws Exception {
        System.out.println(String.class.getClassLoader());          // bootstrap
        ClassLoader app = ClassLoader.getSystemClassLoader();
        System.out.println(app.getName() + " -> parent " + app.getParent().getName());

        User u = new User("asha", "pw");
        Field f = User.class.getDeclaredField("name");
        f.setAccessible(true);
        f.set(u, "ravi");                                          // bypass private
        Method m = User.class.getDeclaredMethod("secret");
        m.setAccessible(true);
        System.out.println(m.invoke(u));

        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (ObjectOutputStream out = new ObjectOutputStream(bytes)) { out.writeObject(u); }
        try (ObjectInputStream in = new ObjectInputStream(new ByteArrayInputStream(bytes.toByteArray()))) {
            User copy = (User) in.readObject();
            System.out.println(copy.name + " " + copy.password + " " + (copy != u));
        }
    }
}`,
            out: `null
app -> parent platform
hidden-ravi
ravi null true`
          },
          tips: [
            "`Class.forName(\"X\")` loads **and initializes** the class; `loader.loadClass(\"X\")` only loads it.",
            "Accessing a `static final` compile-time constant does **not** trigger class initialization, because the value is inlined.",
            "For singletons, add `readResolve()` or use an `enum`, otherwise deserialization creates a second instance."
          ],
          qa: [
            ["Explain the class loader delegation model.", "When a class is requested, the application loader first **delegates to its parent** (platform), which delegates to bootstrap. Only if the parents can't find the class does the child load it. This keeps core classes trusted and loaded once. App servers and plugin systems sometimes use **child-first** loaders to isolate applications."],
            ["What triggers class initialization?", "The first **active use**: creating an instance, calling a static method, reading or writing a static field that is not a compile-time constant, initializing a subclass, or reflective calls like `Class.forName`. Static blocks then run once, in a thread-safe way, which is why the holder-class singleton idiom works."],
            ["What is `serialVersionUID` and what happens if you don't declare it?", "It is a version number checked during deserialization. If it differs from the one in the stream, you get `InvalidClassException`. If you don't declare it, the JVM computes one from the class structure, so harmless changes (adding a method) can break compatibility. Always declare it explicitly."],
            ["What are the downsides of reflection?", "It is **slower** than direct calls (though `MethodHandle` and JIT help), it bypasses compile-time type checks, it breaks encapsulation, and refactoring tools can't see it. Since Java 17, JDK internals are strongly encapsulated, so deep reflection into them fails without `--add-opens`."]
          ],
          hood: {
            impl: "Parent-first delegation between the three built-in loaders.",
            diagram: `            loadClass("com.app.Foo")
                       │
┌──────────────────────▼───────────────────────┐
│ Application (System) loader   -- classpath   │
└───────────┬──────────────────────▲───────────┘
   1. ask   │                      │ 4. not found above:
     parent ▼                      │    load from classpath
┌──────────────────────────────────┴───────────┐
│ Platform loader   -- java.sql, java.xml ...  │
└───────────┬──────────────────────▲───────────┘
   2. ask   ▼                      │ 3. not found
┌──────────────────────────────────┴───────────┐
│ Bootstrap loader (native) -- java.base       │
└──────────────────────────────────────────────┘`,
            points: [
              "Each loader caches the classes it has defined, so `findLoadedClass` is checked before delegation.",
              "Spring Boot's fat-jar launcher and Tomcat use custom loaders, which is why the same class can appear twice and cause confusing `ClassCastException`s.",
              "Unloading a class requires its loader to become unreachable; leaked loaders are the classic Metaspace leak in redeploy scenarios."
            ]
          }
        }
      ]
    }
  ]
});
