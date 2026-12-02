/* Dev Recall — OOP & SOLID interview cheat sheet.
   Sources consulted: Java Language Specification (SE 21, ch. 8–9), Oracle Java Tutorials (OOP concepts,
   interfaces, inheritance), Python docs (classes, MRO), Effective Java 3rd ed. ideas (items on builders,
   singletons, composition, equals/hashCode, immutability), the Gang of Four catalogue, refactoring.guru,
   Robert C. Martin's SOLID papers, and common question lists (GeeksforGeeks, InterviewBit, roadmap.sh).
   Written in our own words. Every snippet with `out` is executed by tools/check.mjs and must print
   exactly that output. */
DR.register({
  id: "oop",
  module: "cs",
  title: "OOP & SOLID",
  sub: "Four pillars, class design, SOLID, design patterns and LLD",
  lang: "java",
  intro: "OOP rounds check whether you can **model a problem with objects** and explain why one design is better than another. Expect definitions (pillars, overloading vs overriding, abstract class vs interface), then SOLID with a violation and its fix, then 'which pattern would you use here?', and finally a small low-level design like a parking lot. Code is in Java 21 unless marked. Read the 15-minute revision, then switch to **Quiz** mode and answer out loud.",
  quick: [
    "A **class** is a blueprint (fields + methods). An **object** is one instance of it in memory, with its own state and identity.",
    "Four pillars: **encapsulation** (hide state, expose behaviour), **abstraction** (show what, hide how), **inheritance** (reuse via is-a), **polymorphism** (one interface, many forms).",
    "**Overloading** = same name, different parameter list, chosen at **compile time**. **Overriding** = same signature in a subclass, chosen at **run time** from the actual object.",
    "Overriding rules: same signature, covariant return allowed, access cannot be narrowed, no new or broader checked exceptions. `static`, `private` and `final` methods are not overridden.",
    "**Abstract class**: shared state, constructors, single inheritance. **Interface**: a capability/contract, multiple implementation, `default`/`static`/`private` methods but no instance state.",
    "Java access: `private` (class) < package-private (package) < `protected` (package + subclasses) < `public` (everyone).",
    "`static` belongs to the class (one copy). Instance members belong to each object. Static methods have no `this` and are hidden, not overridden.",
    "Association = uses; **aggregation** = has-a, parts live on their own (◇); **composition** = owns, parts die with the whole (◆).",
    "**Favour composition over inheritance**: inheritance breaks encapsulation and ties you to the parent's internals. Use it only for a true, stable is-a.",
    "Diamond problem: Java bans multiple class inheritance; clashing interface defaults must be overridden (`A.super.m()`). Python uses the **C3 MRO**; C++ uses `virtual` inheritance.",
    "Aim for **low coupling, high cohesion**. **Law of Demeter**: talk only to your direct friends; avoid `a.getB().getC().do()`.",
    "SOLID: **S**ingle responsibility, **O**pen/closed, **L**iskov substitution, **I**nterface segregation, **D**ependency inversion.",
    "LSP classic: a mutable `Square extends Rectangle` breaks callers that set width and height separately. Fix with immutable shapes or no is-a link.",
    "Patterns: creational (Singleton, Factory Method, Abstract Factory, Builder, Prototype), structural (Adapter, Decorator, Facade, Proxy, Composite), behavioural (Strategy, Observer, Command, Template Method, State, Chain of Responsibility, Iterator).",
    "Best Java singleton: **enum** or the **holder idiom**. Double-checked locking needs a `volatile` field.",
    "Override `equals` ⇒ override `hashCode`. Never mutate a field used in `hashCode` while the object sits in a hash set or map key."
  ],
  groups: [
    {
      g: "OOP Foundations",
      items: [
        {
          id: "class-object", t: "Class vs object", level: "basic",
          tldr: "A class is the blueprint; an object is a live instance with its own state, behaviour and identity.",
          points: [
            "A **class** declares fields (state) and methods (behaviour). It takes no heap memory for instance data until you create objects.",
            "An **object** is created with `new`. It lives on the heap and has **state** (field values), **behaviour** (methods) and **identity** (its own address).",
            "A variable such as `Car c` holds a **reference** to an object, not the object itself. Two references can point to the same object.",
            "`==` on references compares **identity**. `equals()` compares **logical equality**, if the class overrides it.",
            "`static` fields belong to the class and are shared. Instance fields are copied into every object.",
            "OOP models a system as objects that send messages (call methods) to each other, instead of functions working on shared global data."
          ],
          code: {
            title: "Many objects, one class",
            src: `public class Main {
    public static void main(String[] args) {
        Car a = new Car("Tesla", 0);
        Car b = new Car("Tesla", 0);
        Car c = a;                       // second reference, same object
        a.accelerate(30);
        System.out.println(a + " " + b + " " + c);
        System.out.println((a == b) + " " + (a == c));
        System.out.println("cars created: " + Car.count);
    }
}

class Car {
    static int count = 0;            // one copy for the class
    private final String model;      // one copy per object
    private int speed;

    Car(String model, int speed) { this.model = model; this.speed = speed; count++; }
    void accelerate(int by) { speed += by; }
    @Override public String toString() { return model + "@" + speed; }
}`,
            out: `Tesla@30 Tesla@0 Tesla@30
false true
cars created: 2`
          },
          tips: [
            "Interviewers like 'how many objects are created?'. Count the `new` calls (plus hidden ones like string concatenation), not the variables.",
            "A class is not a type only. In Java an interface, enum and record also define types."
          ],
          qa: [
            ["What is the difference between a **class** and an **object**?", "A **class** is a template that says which fields and methods its instances will have. An **object** is one concrete instance of that class, created at run time with `new`, holding its own field values.\nOne class can have many objects. Each object has its own state and identity, but they share the method code."],
            ["What is **OOP** and why use it?", "**Object-oriented programming** organises code around objects that bundle data with the behaviour that works on that data. It helps with large codebases because you can hide details behind interfaces, reuse code, and swap implementations without touching callers.\nThe cost is extra structure. For small scripts or pure data transforms, plain functions are often simpler."],
            ["What are the **state, behaviour and identity** of an object?", "**State** is the current values of its fields. **Behaviour** is what its methods can do. **Identity** is what makes it distinct from another object with the same state; in Java that is the reference, which you compare with `==`."]
          ]
        },
        {
          id: "encapsulation-abstraction", t: "Encapsulation & abstraction", level: "basic",
          tldr: "Encapsulation hides an object's data behind methods that guard its rules; abstraction hides how something works behind a simple contract.",
          points: [
            "**Encapsulation**: make fields `private` and change them only through methods that check the rules (invariants). The object stays valid no matter who calls it.",
            "Do not leak mutable internals. Return copies or unmodifiable views (`List.copyOf`) instead of the real list.",
            "Getters and setters for every field is **not** real encapsulation. Prefer behaviour methods like `withdraw()` over `setBalance()`.",
            "**Abstraction**: expose only what a caller needs (`pay(amount)`) and hide the how (tokenising, retries, HTTP). Achieved with interfaces and abstract classes.",
            "Encapsulation is about **protecting data** (implementation level). Abstraction is about **simplifying the view** (design level). They work together.",
            "Benefits: callers cannot break invariants, you can change internals freely, and code is easier to test."
          ],
          table: {
            title: "Encapsulation vs abstraction",
            head: ["Aspect", "Encapsulation", "Abstraction"],
            rows: [
              ["Goal", "Protect data and invariants", "Hide complexity, show essentials"],
              ["Focus", "How data is accessed", "What an object does"],
              ["Java tools", "`private` fields, methods, immutability", "Interfaces, abstract classes"],
              ["Example", "`Account` with private `balance`", "`Payment` interface with `pay()`"]
            ]
          },
          code: [
            {
              title: "Encapsulation: the object guards its own rules",
              src: `import java.util.ArrayList;
import java.util.List;

public class Main {
    public static void main(String[] args) {
        Account acc = new Account("ACC-1");
        acc.deposit(100);
        try {
            acc.withdraw(500);
        } catch (IllegalStateException e) {
            System.out.println("blocked: " + e.getMessage());
        }
        acc.withdraw(40);
        System.out.println(acc.balance() + " " + acc.history());
        try {
            acc.history().add("hack");
        } catch (UnsupportedOperationException e) {
            System.out.println("history is read-only");
        }
    }
}

class Account {
    private final String id;
    private long balance;                                  // hidden state
    private final List<String> history = new ArrayList<>();

    Account(String id) { this.id = id; }

    void deposit(long amount) {
        if (amount <= 0) throw new IllegalArgumentException("amount must be > 0");
        balance += amount;
        history.add("+" + amount);
    }

    void withdraw(long amount) {
        if (amount > balance) throw new IllegalStateException("insufficient funds");
        balance -= amount;
        history.add("-" + amount);
    }

    long balance() { return balance; }
    List<String> history() { return List.copyOf(history); }   // no leaking internals
}`,
              out: `blocked: insufficient funds
60 [+100, -40]
history is read-only`
            },
            {
              title: "Abstraction: callers know WHAT, not HOW",
              src: `public class Main {
    public static void main(String[] args) {
        checkout(new CardPayment(), 250);
        checkout(new UpiPayment(), 99);
    }

    static void checkout(Payment p, int amount) {
        System.out.println(p.pay(amount));
    }
}

interface Payment { String pay(int amount); }

class CardPayment implements Payment {
    public String pay(int amount) { return "card charged " + amount + " via " + tokenize(); }
    private String tokenize() { return "tok_42"; }        // hidden detail
}

class UpiPayment implements Payment {
    public String pay(int amount) { return "UPI collect " + amount; }
}`,
              out: `card charged 250 via tok_42
UPI collect 99`
            }
          ],
          tips: [
            "Returning `this.list` from a getter lets callers mutate your state. Return `List.copyOf(list)` or `Collections.unmodifiableList(list)`.",
            "A public setter that accepts any value breaks encapsulation as much as a public field does."
          ],
          qa: [
            ["What is **encapsulation**?", "**Encapsulation** means bundling data with the methods that use it and hiding the data from outside code. Fields are `private`; changes go through methods that enforce the rules, like 'balance never goes negative'.\nThe payoff is that the object can never be put into an invalid state, and I can change its internals without breaking callers."],
            ["Difference between **encapsulation** and **abstraction**?", "**Abstraction** decides what to show: a simple contract like `pay(amount)` that hides the complexity behind it. **Encapsulation** decides how to protect: private fields and controlled access so nobody can corrupt the state.\nAbstraction is a design-level idea, usually done with interfaces. Encapsulation is an implementation-level idea, done with access modifiers."],
            ["Are getters and setters good encapsulation?", "Only partly. A getter/setter pair for every field just makes a public field with extra steps. **Real encapsulation** exposes behaviour (`deposit`, `withdraw`) and keeps the rules inside. Add setters only when a field can really change freely, and validate inside them."]
          ]
        },
        {
          id: "inheritance-constructors", t: "Inheritance, constructors, this & super", level: "basic",
          tldr: "A subclass reuses and extends a parent (is-a); constructors run parent-first, and `this`/`super` pick the current or parent version.",
          points: [
            "**Inheritance** (`extends`) gives a subclass the parent's non-private members. Java allows one parent class but many interfaces.",
            "Types: single, multilevel (A→B→C), hierarchical (one parent, many children). Multiple and hybrid inheritance of classes are not allowed in Java.",
            "A **constructor** has the class name and no return type. If you write none, Java adds a no-arg **default constructor**. Constructors are not inherited.",
            "`this(...)` calls another constructor in the same class; `super(...)` calls the parent constructor. Either must be the **first statement**. If you write neither, Java inserts `super()`.",
            "`this.x` means the current object's field. `super.method()` calls the parent's version of an overridden method.",
            "Order of creation: static blocks (parent then child, once per class load) → parent instance initialisers and constructor → child instance initialisers and constructor.",
            "`final class` cannot be extended; `final` method cannot be overridden. A `private` constructor stops outside creation (utility classes, singletons)."
          ],
          code: [
            {
              title: "Initialisation order and constructor chaining",
              src: `public class Main {
    public static void main(String[] args) {
        new Dog("Rex");
        System.out.println("---");
        new Dog();
    }
}

class Animal {
    static { System.out.println("1. Animal static block"); }
    { System.out.println("3. Animal instance block"); }
    protected final String name;

    Animal(String name) {
        this.name = name;
        System.out.println("4. Animal(" + name + ")");
    }
}

class Dog extends Animal {
    static { System.out.println("2. Dog static block"); }
    { System.out.println("5. Dog instance block"); }

    Dog(String name) {
        super(name);                       // must be the first statement
        System.out.println("6. Dog(" + name + ")");
    }

    Dog() {
        this("Unnamed");                   // chain to the other constructor
        System.out.println("7. Dog() done");
    }
}`,
              out: `1. Animal static block
2. Dog static block
3. Animal instance block
4. Animal(Rex)
5. Dog instance block
6. Dog(Rex)
---
3. Animal instance block
4. Animal(Unnamed)
5. Dog instance block
6. Dog(Unnamed)
7. Dog() done`
            },
            {
              title: "Trap: calling an overridable method from a constructor",
              src: `public class Main {
    public static void main(String[] args) {
        new Child();
    }
}

class Parent {
    Parent() { describe(); }                 // runs the CHILD's override
    void describe() { System.out.println("parent"); }
}

class Child extends Parent {
    private String label = "child";          // not assigned yet when Parent() runs
    private int count = 5;
    @Override void describe() { System.out.println(label + " " + count); }
}`,
              out: `null 0`
            }
          ],
          tips: [
            "If the parent has only a constructor with arguments, every child constructor must call `super(args)` explicitly or the code will not compile.",
            "Never call overridable methods from a constructor: the child's fields are still default values (`null`, `0`). Make such methods `private` or `final`."
          ],
          qa: [
            ["What is **inheritance** and what types does Java support?", "**Inheritance** lets a class reuse and extend another class through an is-a link (`Dog extends Animal`). Java supports single, multilevel and hierarchical inheritance of classes. It does **not** allow a class to extend two classes, but a class can implement many interfaces."],
            ["Difference between `this` and `super`?", "**`this`** refers to the current object: `this.x` for its field, `this(...)` to call another constructor of the same class. **`super`** refers to the parent part: `super.m()` calls the parent's version of a method, `super(...)` calls the parent constructor.\nBoth constructor calls must be the first line, so you cannot use both in one constructor."],
            ["In what order do static blocks, instance blocks and constructors run?", "When the class first loads: **static blocks**, parent before child, once. For each `new`: parent instance initialisers, then parent constructor body, then child field initialisers and instance blocks, then child constructor body. The parent is always fully built before the child part."]
          ]
        },
        {
          id: "polymorphism", t: "Polymorphism: overloading vs overriding", level: "basic",
          tldr: "Overloading is resolved by the compiler from argument types; overriding is resolved at run time from the real object's class.",
          points: [
            "**Compile-time (static) polymorphism** = method **overloading**: same name, different parameter lists. The compiler picks one using the **static (declared) types** of the arguments.",
            "Overload lookup goes in phases: exact or widening match first, then boxing/unboxing, then varargs. So `show(5)` prefers `show(long)` over `show(Integer)`.",
            "Return type alone cannot overload a method.",
            "**Runtime (dynamic) polymorphism** = method **overriding**: a subclass redefines an inherited instance method. The JVM picks the version from the **actual object** (dynamic dispatch).",
            "Fields are **not** polymorphic: `parentRef.field` reads the parent's field even if the child declares a field with the same name.",
            "`static` methods are **hidden**, not overridden: the call is bound to the declared type. `private` and `final` methods cannot be overridden either.",
            "Always use `@Override` so the compiler catches typos and wrong signatures."
          ],
          table: {
            title: "Overloading vs overriding rules (Java)",
            head: ["Rule", "Overloading", "Overriding"],
            rows: [
              ["Where", "Same class (or inherited)", "Subclass of the declaring type"],
              ["Signature", "Name same, parameters must differ", "Name and parameters must match"],
              ["Return type", "Anything", "Same or a subtype (covariant)"],
              ["Access", "Anything", "Same or wider, never narrower"],
              ["Checked exceptions", "Anything", "None new; same or narrower only"],
              ["static / private / final", "Can be overloaded", "Cannot be overridden"],
              ["Bound at", "Compile time (static type)", "Run time (object's class)"]
            ]
          },
          code: {
            title: "Which method runs?",
            src: `public class Main {
    static String show(Object o)  { return "Object"; }
    static String show(String s)  { return "String"; }
    static String show(Integer i) { return "Integer"; }
    static String show(long l)    { return "long"; }

    public static void main(String[] args) {
        // Overloading: picked at COMPILE time from the declared type
        Object o = "hello";
        System.out.println(show(o) + " " + show("hi") + " " + show(5));

        // Overriding: picked at RUN time from the actual object
        Shape s = new Circle(1);
        System.out.println(s.name() + " " + String.format("%.2f", s.area()));
        Shape[] shapes = { new Circle(2), new Square(3) };
        for (Shape sh : shapes)
            System.out.println(sh.name() + " -> " + String.format("%.2f", sh.area()));

        // Static methods are hidden, not overridden
        Shape t = new Square(1);
        System.out.println(t.kind() + " " + Square.kind());
    }
}

abstract class Shape {
    abstract double area();
    String name() { return "shape"; }
    static String kind() { return "Shape.kind"; }
}

class Circle extends Shape {
    private final double r;
    Circle(double r) { this.r = r; }
    @Override double area() { return Math.PI * r * r; }
    @Override String name() { return "circle"; }
}

class Square extends Shape {
    private final double side;
    Square(double side) { this.side = side; }
    @Override double area() { return side * side; }
    @Override String name() { return "square"; }
    static String kind() { return "Square.kind"; }   // hides Shape.kind()
}`,
            out: `Object String long
circle 3.14
circle -> 12.57
square -> 9.00
Shape.kind Square.kind`
          },
          tips: [
            "`show(null)` with `show(String)` and `show(Integer)` is a compile error (ambiguous). With `show(Object)` and `show(String)` it picks the most specific: `String`.",
            "Overloading with `List<String>` vs `List<Integer>` does not compile: both erase to `List`."
          ],
          qa: [
            ["What is **polymorphism**? Give both kinds.", "**Polymorphism** means one interface, many forms: the same call can run different code. **Compile-time** polymorphism is overloading, where the compiler picks a method from the argument types. **Runtime** polymorphism is overriding, where the JVM picks the method from the actual object, for example `shape.area()` running `Circle.area()`."],
            ["Difference between **overloading** and **overriding**?", "**Overloading**: same method name, different parameters, usually in the same class, chosen at compile time. Return type and access can be anything.\n**Overriding**: a subclass gives its own body for an inherited method with the same signature, chosen at run time. The return type must be the same or covariant, access cannot be narrower, and it cannot throw new or broader checked exceptions."],
            ["Can you override a **static** or **private** method?", "No. A static method with the same signature in a subclass **hides** the parent's; the call is bound to the declared type at compile time. A private method is not visible to the subclass, so a same-named method there is a brand-new method. Neither takes part in dynamic dispatch."],
            ["Why does `show(5)` pick `show(long)` and not `show(Integer)`?", "Java resolves overloads in **phases**. Phase 1 allows only exact matches and **primitive widening**, so `int → long` wins. Boxing (`int → Integer`) is tried only in phase 2, and varargs in phase 3. This keeps old pre-Java-5 code behaving the same."]
          ],
          hood: {
            impl: "javac fixes the method **signature** at compile time (overload choice); the JVM then uses a per-class **vtable** to find the override for the real object.",
            diagram: `  Shape s = new Circle(1);  s.area();
            │
            ▼  javac: invokevirtual Shape.area()  (fixes the signature)
  ┌──────────────┐       ┌──────────────────────────────┐
  │ Circle obj   │       │ Circle class: vtable         │
  │ header ──────┼──────►│ [0] area()   → Circle.area   │
  │ r = 1.0      │       │ [1] name()   → Circle.name   │
  └──────────────┘       │ [2] toString → Object        │
                         └──────────────────────────────┘
  JVM at run time: object's class → vtable[slot] → Circle.area`,
            points: [
              "Static, private and constructor calls use `invokestatic`/`invokespecial`: no lookup, bound at compile time.",
              "Interface calls use `invokeinterface` (itable search). The JIT removes most of this cost with **inline caches**: if only one or two receiver classes are seen, it calls or inlines them directly.",
              "Making a method `final` does not really speed it up today; the JIT already devirtualises monomorphic calls."
            ]
          }
        },
        {
          id: "access-static", t: "Access modifiers & static vs instance", level: "basic",
          tldr: "Access modifiers control who can see a member; `static` members belong to the class, instance members to each object.",
          points: [
            "Java has four access levels: `private`, package-private (no keyword), `protected`, `public`. Top-level classes can only be `public` or package-private.",
            "`protected` = same package **plus** subclasses in other packages (through inheritance).",
            "Rule of thumb: make everything as private as possible, widen only when needed.",
            "A **static field** has one copy per class. A **static method** has no `this`, so it cannot touch instance fields directly.",
            "A **static nested class** needs no outer object. An **inner class** (non-static) holds a hidden reference to its outer object, which can cause memory leaks.",
            "Static blocks run once when the class is initialised. Good for constants and lookup tables; bad for hidden global state."
          ],
          table: {
            title: "Java access modifiers",
            head: ["Modifier", "Same class", "Same package", "Subclass (other pkg)", "Everywhere"],
            rows: [
              ["`private`", "✓", "✗", "✗", "✗"],
              ["(package-private)", "✓", "✓", "✗", "✗"],
              ["`protected`", "✓", "✓", "✓", "✗"],
              ["`public`", "✓", "✓", "✓", "✓"]
            ]
          },
          code: {
            title: "Static vs instance, nested vs inner",
            src: `public class Main {
    public static void main(String[] args) {
        Counter a = new Counter(), b = new Counter();
        a.hit(); a.hit(); b.hit();
        System.out.println(a.mine + " " + b.mine + " " + Counter.total);
        System.out.println(MathUtil.square(7));

        Counter.Helper h = new Counter.Helper();   // no outer object needed
        Counter.Tracker t = a.new Tracker();       // bound to object 'a'
        System.out.println(h.hello() + " " + t.report());
    }
}

class Counter {
    static int total;      // shared by all objects
    int mine;              // one per object

    void hit() { mine++; total++; }
    static void reset() { total = 0; /* mine = 0; would not compile: no 'this' */ }

    static class Helper { String hello() { return "helper"; } }
    class Tracker { String report() { return "tracker sees " + mine; } }
}

final class MathUtil {
    private MathUtil() {}                        // no instances
    static int square(int x) { return x * x; }
}`,
            out: `2 1 3
49
helper tracker sees 2`
          },
          tips: [
            "Mutable `static` state is global state: hard to test and not thread-safe by default.",
            "Python and JS have no enforced `private` like Java: Python uses the `_name` convention (and `__name` name-mangling); JS has real `#private` fields; TypeScript `private` is compile-time only."
          ],
          qa: [
            ["Explain Java's **access modifiers**.", "`private`: only the same class. **Package-private** (no keyword): the same package. **`protected`**: the same package plus subclasses elsewhere. **`public`**: everyone. I start with `private` and open up only what callers truly need."],
            ["Difference between **static** and **instance** members?", "A **static** member belongs to the class: one copy, accessed as `Class.member`, no `this`. An **instance** member belongs to each object and can use `this`. Static methods cannot call instance methods directly because there is no object to call them on."],
            ["Static nested class vs inner class?", "A **static nested class** is just a class namespaced inside another; it needs no outer instance. An **inner class** keeps an implicit reference to the outer object, so it can read its fields but also keeps it alive. Prefer static nested unless you really need the outer object."]
          ]
        },
        {
          id: "abstract-vs-interface", t: "Abstract class vs interface", level: "basic",
          tldr: "Use an abstract class for a shared base with state; use an interface for a capability that unrelated classes can implement.",
          points: [
            "An **abstract class** cannot be instantiated. It can have fields, constructors, concrete and abstract methods, and any access level.",
            "An **interface** is a contract. Since Java 8 it can have `default` and `static` methods; since Java 9, `private` methods. Fields are implicitly `public static final`.",
            "A class `extends` one abstract class but `implements` many interfaces.",
            "Abstract class = is-a with shared code (`Bird` for `Sparrow`). Interface = can-do (`Flyer`, `Comparable`, `Runnable`).",
            "Prefer interfaces for public APIs: easier to mock, no lock-in to one hierarchy. Add a skeletal abstract class (like `AbstractList`) when implementations share a lot of code.",
            "Java 17+ `sealed` classes and interfaces limit which types may implement them, which is useful for closed domain hierarchies."
          ],
          table: {
            title: "Abstract class vs interface (Java 21)",
            head: ["Feature", "Abstract class", "Interface"],
            rows: [
              ["Instance fields / state", "Yes", "No (only constants)"],
              ["Constructors", "Yes", "No"],
              ["Method kinds", "Abstract + concrete, any access", "Abstract, `default`, `static`, `private`"],
              ["Multiple inheritance", "No (extend one)", "Yes (implement many)"],
              ["Relationship", "is-a, shared base", "can-do, capability"],
              ["Adding a method later", "Easy (add concrete method)", "Use `default` to keep old implementers compiling"]
            ]
          },
          code: {
            src: `public class Main {
    public static void main(String[] args) {
        Sparrow s = new Sparrow();
        s.describe();
        System.out.println(Flyer.maxAltitude() + " " + s.fly() + ", then " + s.land());
        Duck d = new Duck();
        System.out.println(d.swim() + ", " + d.fly());
    }
}

abstract class Bird {
    protected final String name;            // state and constructor allowed
    protected Bird(String name) { this.name = name; }
    abstract String sound();
    void describe() { System.out.println(name + " says " + sound()); }
}

interface Flyer {
    int MAX = 10_000;                       // implicitly public static final
    String fly();
    default String land() { return "landing"; }
    static int maxAltitude() { return MAX; }
}

interface Swimmer { String swim(); }

class Sparrow extends Bird implements Flyer {
    Sparrow() { super("sparrow"); }
    String sound() { return "chirp"; }
    public String fly() { return "flap flap"; }
}

class Duck implements Flyer, Swimmer {      // many interfaces, no shared base
    public String fly() { return "duck flies"; }
    public String swim() { return "duck paddles"; }
}`,
            out: `sparrow says chirp
10000 flap flap, then landing
duck paddles, duck flies`
          },
          tips: [
            "An abstract class may have zero abstract methods; it is abstract just to stop direct instantiation.",
            "Interface methods are implicitly `public`, so the implementing method must be `public` too (a common compile error)."
          ],
          qa: [
            ["**Abstract class** vs **interface**: when do you use each?", "I use an **interface** to describe a capability that many unrelated classes can have, like `Comparable` or `PaymentGateway`; a class can implement many. I use an **abstract class** when subclasses share real state and code and there is a clear is-a link; a class can extend only one.\nA common mix is an interface for the API plus an abstract base class with the shared code."],
            ["Why were **default methods** added to interfaces?", "To let library authors **evolve interfaces** without breaking every existing implementer. Java 8 needed `Collection.stream()` and `forEach` on existing interfaces, so `default` methods supply a body that old classes inherit."],
            ["Can an abstract class have a constructor? Can an interface?", "An **abstract class** can and usually does; subclasses call it with `super(...)` to set up shared fields. An **interface** cannot, because it has no instance state to initialise."]
          ]
        }
      ]
    },
    {
      g: "Relationships & Design Principles",
      items: [
        {
          id: "relationships", t: "Association, aggregation, composition (UML)", level: "basic",
          tldr: "Association = knows/uses; aggregation = has-a but parts live independently; composition = owns, parts die with the whole.",
          points: [
            "**Association**: a general link where one object uses or knows another (`Teacher` and `Student`). Can be one-way or two-way, with multiplicity (1, 0..1, *).",
            "**Aggregation**: a weak 'whole–part' or has-a. The part is created outside and can exist without the whole (`Department` has `Professor`s). UML: hollow diamond ◇ at the whole.",
            "**Composition**: a strong has-a. The whole creates and owns the parts; parts are not shared and die with it (`House` and `Room`, `Order` and `OrderLine`). UML: filled diamond ◆.",
            "**Inheritance** (generalisation) is is-a: solid line with a hollow triangle pointing at the parent. **Realisation** (implements) uses a dashed line.",
            "**Dependency**: a short-lived use, such as a method parameter or local variable. Dashed arrow.",
            "In code, aggregation vs composition is about **lifecycle and ownership**, not syntax: both are just fields."
          ],
          table: {
            head: ["Relationship", "Meaning", "Lifecycle", "UML", "Example"],
            rows: [
              ["Association", "uses / knows", "Independent", "solid line / arrow", "Teacher – Student"],
              ["Aggregation", "has-a (weak)", "Part outlives whole", "◇ at whole", "Team ◇– Player"],
              ["Composition", "owns (strong)", "Part dies with whole", "◆ at whole", "House ◆– Room"],
              ["Inheritance", "is-a", "n/a", "solid line, hollow ▷", "Dog → Animal"],
              ["Realisation", "implements", "n/a", "dashed line, hollow ▷", "Duck ⇢ Flyer"],
              ["Dependency", "temporarily uses", "Call only", "dashed arrow", "Order ⇢ Logger"]
            ]
          },
          code: {
            src: `import java.util.ArrayList;
import java.util.List;

public class Main {
    public static void main(String[] args) {
        // Aggregation: professors exist on their own
        Professor ana = new Professor("Ana");
        Department cs = new Department("CS");
        cs.add(ana);
        cs = null;                              // department gone
        System.out.println(ana.name() + " still exists");

        // Composition: the house creates and owns its rooms
        House h = new House(3);
        System.out.println("rooms: " + h.roomCount());

        // Association / dependency: uses a student only for this call
        System.out.println(ana.grade(new Student("Raj")));
    }
}

record Professor(String name) {
    String grade(Student s) { return name + " grades " + s.name(); }
}

record Student(String name) {}

class Department {
    private final String name;
    private final List<Professor> staff = new ArrayList<>();   // has-a, not owned
    Department(String name) { this.name = name; }
    void add(Professor p) { staff.add(p); }
}

class House {
    private final List<Room> rooms = new ArrayList<>();        // owned parts
    House(int n) { for (int i = 1; i <= n; i++) rooms.add(new Room(i)); }
    int roomCount() { return rooms.size(); }
    private record Room(int number) {}                          // invisible outside House
}`,
            out: `Ana still exists
rooms: 3
Ana grades Raj`
          },
          qa: [
            ["Difference between **aggregation** and **composition**?", "Both are has-a. In **aggregation** the part is created elsewhere, can be shared, and survives when the whole is destroyed: a team and its players. In **composition** the whole creates and owns the part exclusively, and the part's life ends with the whole: an order and its order lines.\nIn UML aggregation is a hollow diamond and composition a filled one."],
            ["What is **association**?", "**Association** is the most general link: one class knows about or uses another, like a doctor and a patient. Aggregation and composition are special kinds of association with a whole–part meaning. You also note direction and multiplicity, such as one doctor to many patients."],
            ["How would you show composition in Java code?", "The whole **creates the parts itself** (in its constructor or methods), keeps them `private`, never hands them out for others to keep, and often makes the part class a private nested type. Aggregation instead receives the parts from outside, for example through a constructor or an `add()` method."]
          ],
          hood: {
            impl: "UML class diagrams use line style and arrow-head shape to say how two classes are related.",
            diagram: `  Association   Teacher ───────────► Student     uses / knows
  Aggregation   Team    ◇──────────── Player      has, parts live on
  Composition   House   ◆──────────── Room        owns, parts die with it
  Inheritance   Dog     ────────────▷ Animal      is-a (extends)
  Realisation   Duck    - - - - - - ▷ Flyer       implements
  Dependency    Order   - - - - - - > Logger      uses briefly

  Multiplicity:  Library 1 ◆────── * Book     (one library, many books)`,
            points: [
              "Diamonds sit on the **whole** side; triangles point at the **parent/interface**.",
              "In interviews, draw only what helps: classes with key fields and methods, plus arrows with multiplicity."
            ]
          }
        },
        {
          id: "composition-over-inheritance", t: "Composition over inheritance", level: "mid",
          tldr: "Build behaviour by holding and delegating to other objects; inherit only for a true, stable is-a relationship.",
          points: [
            "Inheritance is **white-box reuse**: the child depends on the parent's internals, so parent changes can silently break it (the **fragile base class** problem).",
            "Composition is **black-box reuse**: you hold a reference to another object and call its public API. You can swap it at run time and test it with a fake.",
            "Deep hierarchies explode: `FlyingSwimmingRobotDuck`. With composition you combine small parts (`FlyBehaviour`, `SwimBehaviour`).",
            "Use inheritance when the child truly is-a parent everywhere (LSP holds), the parent is designed for extension, and you control both.",
            "Many patterns are composition in action: Strategy, Decorator, Proxy, State, Adapter.",
            "Kotlin's `by` delegation and Java records plus interfaces make composition cheap to write."
          ],
          table: {
            head: ["", "Inheritance", "Composition"],
            rows: [
              ["Relationship", "is-a", "has-a / uses"],
              ["Coupling", "Tight (to parent internals)", "Loose (to an interface)"],
              ["Change at run time", "No (fixed at compile time)", "Yes (swap the field)"],
              ["Reuse style", "White-box", "Black-box"],
              ["Risk", "Fragile base class, deep trees", "More small classes, forwarding code"]
            ]
          },
          code: {
            title: "Fragile base class: counting adds in a HashSet",
            src: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        CountingSetBad bad = new CountingSetBad();
        bad.addAll(List.of("a", "b", "c"));
        System.out.println("inheritance count = " + bad.added);

        CountingSet good = new CountingSet(new HashSet<>());
        good.addAll(List.of("a", "b", "c"));
        System.out.println("composition count = " + good.added + ", size " + good.size());
    }
}

// Inheritance: relies on HashSet internals (addAll calls add)
class CountingSetBad extends HashSet<String> {
    int added;
    @Override public boolean add(String s) { added++; return super.add(s); }
    @Override public boolean addAll(Collection<? extends String> c) {
        added += c.size();
        return super.addAll(c);         // internally calls our add() again!
    }
}

// Composition: wrap and forward, no dependency on internals
class CountingSet {
    private final Set<String> inner;
    int added;
    CountingSet(Set<String> inner) { this.inner = inner; }
    boolean add(String s) { added++; return inner.add(s); }
    boolean addAll(Collection<? extends String> c) { added += c.size(); return inner.addAll(c); }
    int size() { return inner.size(); }
}`,
            out: `inheritance count = 6
composition count = 3, size 3`
          },
          tips: [
            "'Is-a' in English is not enough. Ask: can the child be used **everywhere** the parent is, without surprises?",
            "If you only want to reuse a few methods, that is a has-a. Delegate instead of extending."
          ],
          qa: [
            ["Why **favour composition over inheritance**?", "Inheritance couples the child to the parent's implementation. If the parent changes how its methods call each other, the child can break, as in the `HashSet.addAll` counting bug. **Composition** depends only on a public interface, can be swapped at run time, and keeps classes small.\nI still use inheritance for true is-a hierarchies that are designed for extension."],
            ["What is the **fragile base class** problem?", "It is when a harmless-looking change in a base class breaks subclasses, because they depended on its internal behaviour, such as which methods call which. The subclass author cannot see or control those details. Composition and `final` classes avoid it."],
            ["When is inheritance the right choice?", "When there is a **real, stable is-a** relationship, the subclass honours the parent's contract (LSP), and the parent is designed and documented for extension, like `AbstractList` or a sealed hierarchy of domain types. Framework hooks such as Template Method also need it."]
          ]
        },
        {
          id: "diamond-problem", t: "Multiple inheritance & the diamond problem", level: "adv",
          tldr: "When two parents share a grandparent and both override a method, which one wins? Each language answers differently.",
          points: [
            "The **diamond problem**: `B` and `C` both extend `A` and override `m()`; `D` extends both. A call to `D.m()` is ambiguous, and in C++ `D` may even hold two copies of `A`'s fields.",
            "**Java** forbids multiple class inheritance. Interfaces can be multiple because they carry no instance state.",
            "Java default-method rules: (1) a **class method wins** over any interface default; (2) the **more specific interface** wins (sub-interface over super-interface); (3) otherwise it is a **compile error** and you must override, optionally calling `X.super.m()`.",
            "**C++** allows multiple inheritance. Use `virtual` base classes to share one copy of the grandparent, and qualify calls (`B::m()`) to resolve ambiguity.",
            "**Python** allows it and resolves calls with the **C3 linearisation** (MRO). `super()` follows the MRO, not just the direct parent, enabling cooperative mixins.",
            "C# is like Java (single class, multiple interfaces, default interface methods since C# 8). Go has no inheritance at all, only embedding and interfaces."
          ],
          code: [
            {
              title: "Java: resolving default-method conflicts",
              src: `public class Main {
    public static void main(String[] args) {
        System.out.println(new Duck().move());
        System.out.println(new C().hi() + " " + new D().hi());
    }
}

interface Walker  { default String move() { return "walk"; } }
interface Swimmer { default String move() { return "swim"; } }

// Without this override: "types Walker and Swimmer are incompatible"
class Duck implements Walker, Swimmer {
    @Override public String move() {
        return Walker.super.move() + " + " + Swimmer.super.move();
    }
}

interface A { default String hi() { return "A"; } }
interface B extends A { default String hi() { return "B"; } }
class Base { public String hi() { return "Base"; } }

class C implements A, B {}              // rule 2: more specific interface (B) wins
class D extends Base implements A {}    // rule 1: class wins over default`,
              out: `walk + swim
B Base`
            },
            {
              title: "Python: C3 method resolution order",
              lang: "py",
              src: `class Device:
    def start(self):
        return "Device"

class Scanner(Device):
    def start(self):
        return "Scanner > " + super().start()

class Printer(Device):
    def start(self):
        return "Printer > " + super().start()

class Copier(Scanner, Printer):
    def start(self):
        return "Copier > " + super().start()

print(Copier().start())
print([c.__name__ for c in Copier.__mro__])`,
              out: `Copier > Scanner > Printer > Device
['Copier', 'Scanner', 'Printer', 'Device', 'object']`
            }
          ],
          qa: [
            ["What is the **diamond problem** and how does Java avoid it?", "It happens when a class inherits from two classes that share a parent and both override the same method, so the call is ambiguous and the shared parent's state may be duplicated. **Java** avoids it by allowing only one parent class. For interfaces, which have no state, it applies clear rules: class wins, then the most specific interface, else the compiler forces you to override."],
            ["Two interfaces have the same default method. What happens?", "The class **does not compile** until it overrides the method. Inside the override you may pick one or combine them with `InterfaceName.super.method()`. If one interface extends the other, the more specific one wins automatically."],
            ["How does **Python** resolve multiple inheritance?", "With the **C3 MRO**: a single ordered list of classes that keeps each class before its parents and keeps the left-to-right order of bases. `super()` moves to the next class in that list, so in a diamond the shared base runs exactly once. You can inspect it with `Cls.__mro__`."]
          ],
          hood: {
            impl: "The diamond appears whenever two inheritance paths lead to the same ancestor.",
            diagram: `            ┌──────────┐
            │  Device  │   start()
            └────┬─────┘
         ┌───────┴───────┐
    ┌────┴────┐     ┌────┴────┐
    │ Scanner │     │ Printer │   both override start()
    └────┬────┘     └────┬────┘
         └───────┬───────┘
            ┌────┴─────┐
            │  Copier  │   Copier().start() → which one?
            └──────────┘
  C++   : two Device copies unless 'virtual' inheritance
  Java  : no multiple classes; clashing defaults = compile error
  Python: C3 MRO → Copier, Scanner, Printer, Device, object`,
            points: [
              "C3 merges the parents' MROs and keeps local order. If no order is consistent, Python raises `TypeError` when the class is defined.",
              "Mixins work well in Python because every class calls `super()` and the MRO chains them together."
            ]
          }
        },
        {
          id: "design-principles", t: "Coupling, cohesion, LoD, DRY/KISS/YAGNI", level: "mid",
          tldr: "Aim for classes that do one focused job (high cohesion) and know little about each other (low coupling).",
          points: [
            "**Cohesion**: how closely the parts of one class belong together. High cohesion = one focused purpose. `UserService` that also sends emails and builds PDFs has low cohesion.",
            "**Coupling**: how much one class depends on another's details. Low coupling = depend on small interfaces, not concrete classes or internals.",
            "**Law of Demeter** (principle of least knowledge): a method should call only its own object, its parameters, objects it creates, and its fields. Avoid `order.getCustomer().getWallet().debit()` train wrecks. **Tell, don't ask.**",
            "**DRY** (Don't Repeat Yourself): every piece of knowledge has one source of truth. It is about duplicated **knowledge**, not similar-looking code.",
            "**KISS** (Keep It Simple): pick the simplest design that works. **YAGNI** (You Aren't Gonna Need It): do not build for imagined future needs.",
            "These pull against each other: over-DRY creates wrong abstractions; strict YAGNI can skip a cheap extension point. Explain the trade-off."
          ],
          table: {
            head: ["Principle", "Smell when violated", "Typical fix"],
            rows: [
              ["High cohesion", "Class name has 'And', 'Manager', 'Util'", "Split by responsibility"],
              ["Low coupling", "One change ripples through many classes", "Depend on interfaces; inject"],
              ["Law of Demeter", "`a.getB().getC().doX()` chains", "Add a method on `a` (tell, don't ask)"],
              ["DRY", "Same rule fixed in 3 places", "Extract one function / constant"],
              ["KISS", "Patterns nobody needs", "Remove layers, inline"],
              ["YAGNI", "Config flags never used", "Delete; add when needed"]
            ]
          },
          code: {
            title: "Law of Demeter: tell, don't ask",
            src: `public class Main {
    public static void main(String[] args) {
        Customer c = new Customer(new Wallet(100));
        Paperboy boy = new Paperboy();
        System.out.println(boy.collectBad(c, 30));
        System.out.println(boy.collectGood(c, 30));
        System.out.println(c.pay(500));
    }
}

class Wallet {
    private int cash;
    Wallet(int cash) { this.cash = cash; }
    int cash() { return cash; }
    void take(int amt) { cash -= amt; }
}

class Customer {
    private final Wallet wallet;
    Customer(Wallet w) { this.wallet = w; }
    Wallet getWallet() { return wallet; }          // leaks an internal object

    String pay(int amt) {                          // the customer decides
        if (wallet.cash() < amt) return "declined " + amt;
        wallet.take(amt);
        return "paid " + amt + ", left " + wallet.cash();
    }
}

class Paperboy {
    // Violates LoD: reaches through the customer into the wallet
    String collectBad(Customer c, int amt) {
        c.getWallet().take(amt);
        return "grabbed " + amt + " from wallet, left " + c.getWallet().cash();
    }
    // Follows LoD: talks only to its direct friend
    String collectGood(Customer c, int amt) { return c.pay(amt); }
}`,
            out: `grabbed 30 from wallet, left 70
paid 30, left 40
declined 500`
          },
          tips: [
            "Fluent builders and streams (`list.stream().map(..).filter(..)`) are not LoD violations: each call returns the same kind of helper, not a stranger's internals.",
            "Duplicated code that changes for different reasons is not a DRY problem. Merging it creates coupling."
          ],
          qa: [
            ["What are **coupling** and **cohesion**? Which do you want?", "**Cohesion** is how strongly the things inside one module belong together; **coupling** is how much modules depend on each other. I want **high cohesion and low coupling**: each class has one clear job, and changes in one class rarely force changes in others."],
            ["What is the **Law of Demeter**?", "A method should only talk to its **immediate friends**: `this`, its fields, its parameters and objects it creates, not to objects returned by them. So instead of `customer.getWallet().take(30)` you call `customer.pay(30)`. It reduces coupling to other classes' internal structure."],
            ["Explain **DRY**, **KISS** and **YAGNI**.", "**DRY**: keep each piece of business knowledge in one place, so a rule change is one edit. **KISS**: prefer the simplest solution that works; complexity has a maintenance cost. **YAGNI**: do not build features or abstractions until a real need appears.\nThey balance each other: forcing DRY too early can create a wrong abstraction that is worse than a little duplication."]
          ]
        }
      ]
    },
    {
      g: "SOLID Principles",
      items: [
        {
          id: "srp-ocp", t: "SRP & Open/Closed", level: "mid",
          tldr: "SRP: a class should have one reason to change. OCP: add new behaviour by adding code, not by editing tested code.",
          points: [
            "**Single Responsibility Principle**: a module should be responsible to **one actor** (one reason to change). Tax rules, report layout and storage change for different people, so they belong in different classes.",
            "SRP does not mean 'one method per class'. It means one **cohesive** responsibility.",
            "**Open/Closed Principle**: software should be **open for extension, closed for modification**. New cases plug in through an abstraction instead of editing a growing `if/switch`.",
            "OCP tools: interfaces + polymorphism, Strategy, Decorator, plugins, a registry `Map<String, Handler>`.",
            "Apply OCP where change is **likely** (payment methods, discount rules). Do not abstract everything up front (YAGNI).",
            "Java 21 sealed types + exhaustive `switch` are a deliberate alternative: closed set of types, and the compiler flags every switch to update."
          ],
          code: [
            {
              title: "SRP: split by reason to change",
              src: `import java.util.List;

public class Main {
    public static void main(String[] args) {
        Invoice inv = new Invoice("INV-7", List.of(120, 80));
        // BEFORE: one class does maths + formatting + persistence
        System.out.println(new GodInvoice(inv).process());

        // AFTER: each class has one reason to change
        int total = new InvoiceCalculator().total(inv);
        String text = new InvoicePrinter().format(inv, total);
        new InvoiceRepository().save(text);
    }
}

record Invoice(String id, List<Integer> lines) {}

class GodInvoice {                       // changes for tax, layout AND storage
    private final Invoice inv;
    GodInvoice(Invoice inv) { this.inv = inv; }
    String process() {
        int total = inv.lines().stream().mapToInt(Integer::intValue).sum();
        total += total * 18 / 100;
        String text = inv.id() + " total=" + total;
        return "saved to db: " + text;
    }
}

class InvoiceCalculator {                // reason: tax / pricing rules
    int total(Invoice inv) {
        int sub = inv.lines().stream().mapToInt(Integer::intValue).sum();
        return sub + sub * 18 / 100;
    }
}

class InvoicePrinter {                   // reason: output format
    String format(Invoice inv, int total) { return inv.id() + " total=" + total; }
}

class InvoiceRepository {                // reason: storage technology
    void save(String text) { System.out.println("saved to db: " + text); }
}`,
              out: `saved to db: INV-7 total=236
saved to db: INV-7 total=236`
            },
            {
              title: "OCP: replace the growing switch with an abstraction",
              src: `import java.util.Map;

public class Main {
    public static void main(String[] args) {
        System.out.println(DiscountBad.apply("FESTIVE", 1000) + " " + DiscountBad.apply("VIP", 1000));

        Map<String, Discount> rules = Map.of(
            "FESTIVE", new PercentOff(10),
            "VIP", new PercentOff(20),
            "FLAT50", amount -> amount - 50        // new rule, no old code edited
        );
        for (String code : new String[] { "FESTIVE", "VIP", "FLAT50" })
            System.out.println(code + " -> " + rules.get(code).apply(1000));
    }
}

// BEFORE: every new discount means editing this method
class DiscountBad {
    static int apply(String code, int amount) {
        return switch (code) {
            case "FESTIVE" -> amount * 90 / 100;
            case "VIP" -> amount * 80 / 100;
            default -> amount;
        };
    }
}

// AFTER: open for extension through new implementations
interface Discount { int apply(int amount); }

record PercentOff(int pct) implements Discount {
    public int apply(int amount) { return amount * (100 - pct) / 100; }
}`,
              out: `900 800
FESTIVE -> 900
VIP -> 800
FLAT50 -> 950`
            }
          ],
          tips: [
            "A quick SRP test: describe the class in one sentence without 'and'.",
            "OCP is about protecting **stable, tested** code. It is fine to edit code to fix bugs."
          ],
          qa: [
            ["Explain the **Single Responsibility Principle** with an example.", "**SRP** says a class should have only one reason to change, meaning it serves one actor. An `Invoice` class that calculates tax, formats a PDF and saves to the database changes when finance, design or the DBA team change their minds. I split it into `InvoiceCalculator`, `InvoicePrinter` and `InvoiceRepository`, so each change touches one small class."],
            ["What is the **Open/Closed Principle**?", "Code should be **open for extension but closed for modification**. When a new case arrives, such as a new discount type, I add a new class implementing `Discount` instead of adding another branch to a big `switch` in tested code. Polymorphism, Strategy and plugin registries are the usual tools."],
            ["Does OCP mean you never modify a class?", "No. Bug fixes and refactoring are normal. OCP targets the **expected axes of change**: you design an extension point there so that adding a variant does not touch existing logic. Abstracting every possible axis would break YAGNI."]
          ]
        },
        {
          id: "lsp", t: "Liskov Substitution (square/rectangle)", level: "mid",
          tldr: "A subtype must be usable anywhere its parent is expected, without the caller noticing a change in behaviour.",
          points: [
            "**LSP** (Barbara Liskov): if `S` is a subtype of `T`, code written for `T` must keep working with an `S`. Subtyping is about **behaviour**, not only method signatures.",
            "Contract rules: a subtype may not **strengthen preconditions** (accept less), may not **weaken postconditions** (promise less), and must keep the parent's **invariants**.",
            "Classic violation: `Square extends Rectangle`. Setting width then height on a square gives an area the caller did not expect.",
            "Other smells: overrides that throw `UnsupportedOperationException`, `instanceof` checks on subtypes, empty overrides that do nothing.",
            "Fixes: model both as separate immutable types under a common `Shape`, use composition, or split the interface so each type only promises what it can do.",
            "Real JDK example: `Collections.unmodifiableList` returns a `List` whose `add` throws, a known compromise documented as an 'optional operation'."
          ],
          code: {
            title: "Square/Rectangle violation and fix",
            src: `public class Main {
    static void resizeAndCheck(Rectangle r) {
        r.setWidth(5);
        r.setHeight(4);
        System.out.println(r.getClass().getSimpleName() + " area=" + r.area()
            + (r.area() == 20 ? " ok" : " BROKEN (expected 20)"));
    }

    public static void main(String[] args) {
        resizeAndCheck(new Rectangle());
        resizeAndCheck(new Square());                 // not a safe substitute

        // Fix: immutable shapes, no misleading is-a between them
        Shape[] shapes = { new Rect(5, 4), new Sq(4) };
        for (Shape s : shapes) System.out.println(s + " area=" + s.area());
    }
}

class Rectangle {
    protected int w, h;
    void setWidth(int w)  { this.w = w; }
    void setHeight(int h) { this.h = h; }
    int area() { return w * h; }
}

class Square extends Rectangle {                      // true in maths, false in code
    @Override void setWidth(int w)  { this.w = w; this.h = w; }
    @Override void setHeight(int h) { this.w = h; this.h = h; }
}

sealed interface Shape permits Rect, Sq { int area(); }
record Rect(int w, int h) implements Shape { public int area() { return w * h; } }
record Sq(int side) implements Shape { public int area() { return side * side; } }`,
            out: `Rectangle area=20 ok
Square area=16 BROKEN (expected 20)
Rect[w=5, h=4] area=20
Sq[side=4] area=16`
          },
          tips: [
            "If a subclass override needs `throw new UnsupportedOperationException()`, the hierarchy is probably wrong (also an ISP smell).",
            "Immutability often removes LSP problems: an immutable square is a perfectly good immutable rectangle."
          ],
          qa: [
            ["What is the **Liskov Substitution Principle**?", "**LSP** says objects of a subclass must be replaceable for objects of the parent without breaking the program. The subclass must honour the parent's **behavioural contract**: accept at least the same inputs, give at least the same guarantees, and keep the same invariants."],
            ["Why does `Square extends Rectangle` violate LSP?", "A `Rectangle` promises that width and height can be set **independently**. A `Square` must keep them equal, so `setWidth(5); setHeight(4)` gives area 16 instead of 20. Code that worked with every rectangle now fails with a square, even though the method signatures match."],
            ["How do you fix the square/rectangle problem?", "Do not make `Square` a mutable `Rectangle`. Options: make both **immutable** value types implementing a common `Shape` with `area()`; or keep one `Rectangle` class with a `isSquare()` check; or create shapes through factories. The key is that no caller can rely on a promise a subtype cannot keep."]
          ]
        },
        {
          id: "isp-dip", t: "Interface Segregation & Dependency Inversion", level: "mid",
          tldr: "ISP: many small client-focused interfaces beat one fat one. DIP: high-level policy and low-level details both depend on abstractions.",
          points: [
            "**ISP**: no client should be forced to depend on methods it does not use. Split a fat `Machine { print; scan; fax }` into `Printer`, `Scanner`, `Fax`.",
            "Signs of a fat interface: implementers throwing `UnsupportedOperationException`, empty method bodies, clients recompiled for changes they don't care about.",
            "**DIP**: (1) high-level modules should not depend on low-level modules; both depend on **abstractions**. (2) abstractions should not depend on details.",
            "In practice the **high-level layer owns the interface** (`Notifier`), and the infrastructure (`EmailNotifier`) implements it. The dependency arrow now points toward the business logic.",
            "**Dependency injection** (constructor injection) is the usual way to apply DIP. Spring, Guice and Dagger automate the wiring, but plain constructors work too.",
            "DIP ≠ DI ≠ IoC: DIP is the design principle, DI is the technique of passing dependencies in, **Inversion of Control** is the broader idea of a framework calling your code."
          ],
          code: [
            {
              title: "ISP: split the fat interface",
              src: `public class Main {
    public static void main(String[] args) {
        Printer basic = new BasicPrinter();
        System.out.println(basic.print("report.pdf"));
        AllInOne office = new OfficeMachine();
        System.out.println(office.print("a.pdf") + " | " + office.scan("b.png") + " | " + office.fax("c.tif"));
        try { new OldPrinter().scan("x"); }
        catch (UnsupportedOperationException e) { System.out.println("fat interface: " + e.getMessage()); }
    }
}

// BEFORE: one fat interface forces dummy methods
interface Machine { String print(String d); String scan(String d); String fax(String d); }
class OldPrinter implements Machine {
    public String print(String d) { return "printed " + d; }
    public String scan(String d) { throw new UnsupportedOperationException("cannot scan"); }
    public String fax(String d)  { throw new UnsupportedOperationException("cannot fax"); }
}

// AFTER: small role interfaces; clients depend only on what they use
interface Printer { String print(String d); }
interface Scanner { String scan(String d); }
interface Fax     { String fax(String d); }
interface AllInOne extends Printer, Scanner, Fax {}

class BasicPrinter implements Printer { public String print(String d) { return "printed " + d; } }
class OfficeMachine implements AllInOne {
    public String print(String d) { return "printed " + d; }
    public String scan(String d)  { return "scanned " + d; }
    public String fax(String d)   { return "faxed " + d; }
}`,
              out: `printed report.pdf
printed a.pdf | scanned b.png | faxed c.tif
fat interface: cannot scan`
            },
            {
              title: "DIP: depend on an abstraction, inject the detail",
              src: `import java.util.ArrayList;
import java.util.List;

public class Main {
    public static void main(String[] args) {
        // Production wiring
        new OrderService(new EmailNotifier()).place("book");
        // Test wiring: swap the detail without touching OrderService
        FakeNotifier fake = new FakeNotifier();
        new OrderService(fake).place("pen");
        System.out.println("fake captured: " + fake.sent);
    }
}

// BEFORE: class OrderService { private final SmtpClient smtp = new SmtpClient(); ... }

// The high-level module owns the abstraction...
interface Notifier { void send(String msg); }

class OrderService {
    private final Notifier notifier;                              // abstraction
    OrderService(Notifier notifier) { this.notifier = notifier; } // injected
    void place(String item) { notifier.send("order placed: " + item); }
}

// ...and low-level details implement it
class EmailNotifier implements Notifier {
    public void send(String msg) { System.out.println("EMAIL " + msg); }
}

class FakeNotifier implements Notifier {
    final List<String> sent = new ArrayList<>();
    public void send(String msg) { sent.add(msg); }
}`,
              out: `EMAIL order placed: book
fake captured: [order placed: pen]`
            }
          ],
          table: {
            title: "DIP vs DI vs IoC",
            head: ["Term", "What it is", "Example"],
            rows: [
              ["DIP", "Design principle: depend on abstractions", "`OrderService` → `Notifier` interface"],
              ["DI", "Technique: dependencies passed in", "Constructor parameter `Notifier n`"],
              ["IoC", "Framework calls your code / builds objects", "Spring container, servlet lifecycle"]
            ]
          },
          qa: [
            ["Explain the **Interface Segregation Principle**.", "**ISP** says clients should not depend on methods they do not use. A fat `Machine` interface forces a basic printer to implement `scan` and `fax` with dummy code. Splitting it into `Printer`, `Scanner` and `Fax` lets each class implement only what it supports, and a client that only prints is not affected by fax changes."],
            ["Explain the **Dependency Inversion Principle**.", "**DIP** says high-level business logic should not depend on low-level details like SMTP or MySQL. Both should depend on an **abstraction**, and the abstraction belongs to the high-level side. So `OrderService` depends on a `Notifier` interface, and `EmailNotifier` implements it. Now I can swap email for SMS or a fake in tests without touching `OrderService`."],
            ["Difference between **DIP**, **DI** and **IoC**?", "**DIP** is the principle about which way dependencies point. **Dependency injection** is a technique for following it: objects receive their dependencies through the constructor or setters instead of creating them. **Inversion of control** is the wider idea that a framework controls object creation and the flow, and calls your code; a DI container is one form of IoC."],
            ["Why is constructor injection preferred over field injection?", "**Constructor injection** makes dependencies explicit and required, allows `final` fields and immutability, and lets you build the object in a plain unit test without a container. Field injection hides dependencies and needs reflection to set them."]
          ]
        }
      ]
    },
    {
      g: "Design Patterns",
      items: [
        {
          id: "singleton", t: "Singleton (thread-safe & enum)", level: "adv",
          tldr: "Ensures one instance with a global access point; in Java prefer the enum or holder idiom, and use DCL only with `volatile`.",
          points: [
            "Parts: a `private` constructor, a `static` field holding the instance, a `static` accessor.",
            "**Eager**: `static final INSTANCE = new X()`. Simple and thread-safe (class init is locked by the JVM), but created even if unused.",
            "**Synchronized lazy** getter: safe but takes a lock on every call.",
            "**Double-checked locking (DCL)**: check, lock, check again. The field **must be `volatile`**, otherwise another thread may see a half-constructed object.",
            "**Holder idiom** (initialisation-on-demand): a nested static class holds the instance; the JVM loads it lazily and thread-safely on first use. No locks in your code.",
            "**Enum singleton**: `enum Config { INSTANCE; }`. Thread-safe, and the JVM prevents extra instances through reflection and serialization. Effective Java recommends it.",
            "Downsides: hidden global state, hard to mock, hides dependencies. Prefer one instance managed by a DI container (Spring beans are singleton-scoped by default)."
          ],
          code: {
            title: "Three thread-safe singletons and one reflection attack",
            src: `import java.util.*;
import java.util.concurrent.*;

public class Main {
    public static void main(String[] args) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(8);
        List<Future<Object>> results = new ArrayList<>();
        for (int i = 0; i < 100; i++) results.add(pool.submit(() -> (Object) LazyHolder.get()));
        Set<Object> seen = Collections.newSetFromMap(new IdentityHashMap<>());
        for (Future<Object> f : results) seen.add(f.get());
        pool.shutdown();
        System.out.println("holder instances: " + seen.size());
        System.out.println("dcl same: " + (Dcl.get() == Dcl.get()));
        System.out.println(Config.INSTANCE.get("env"));

        // Reflection can break a class-based singleton...
        var ctor = Dcl.class.getDeclaredConstructor();
        ctor.setAccessible(true);
        System.out.println("reflection made a 2nd Dcl: " + (ctor.newInstance() != Dcl.get()));
        // ...but not an enum
        try {
            var ec = Config.class.getDeclaredConstructor(String.class, int.class);
            ec.setAccessible(true);
            ec.newInstance("COPY", 1);
        } catch (IllegalArgumentException e) {
            System.out.println("enum: " + e.getMessage());
        }
    }
}

// 1. Double-checked locking: volatile is REQUIRED
final class Dcl {
    private static volatile Dcl instance;
    private Dcl() {}
    static Dcl get() {
        Dcl local = instance;                    // one volatile read on the fast path
        if (local == null) {
            synchronized (Dcl.class) {
                local = instance;
                if (local == null) instance = local = new Dcl();
            }
        }
        return local;
    }
}

// 2. Holder idiom: lazy and thread-safe thanks to class initialisation
final class LazyHolder {
    private LazyHolder() {}
    private static class Holder { static final LazyHolder INSTANCE = new LazyHolder(); }
    static LazyHolder get() { return Holder.INSTANCE; }
}

// 3. Enum: safe against reflection and serialization
enum Config {
    INSTANCE;
    private final Map<String, String> values = Map.of("env", "prod");
    String get(String key) { return values.get(key); }
}`,
            out: `holder instances: 1
dcl same: true
prod
reflection made a 2nd Dcl: true
enum: Cannot reflectively create enum objects`
          },
          tips: [
            "A serializable class-based singleton needs `readResolve()` returning the instance, or deserialization creates a copy. Enums handle this for you.",
            "'One per JVM' is really 'one per class loader'. App servers with several class loaders can have several instances."
          ],
          qa: [
            ["How do you write a **thread-safe singleton** in Java?", "My first choice is an **enum** with one constant: thread-safe, and safe against reflection and serialization. If I need lazy creation in a normal class, I use the **holder idiom**: a private static nested class holds the instance, and the JVM initialises it lazily and safely on first access. Double-checked locking also works, but only with a `volatile` field."],
            ["Why does double-checked locking need **`volatile`**?", "`instance = new X()` is allocate, construct, then publish the reference. Without `volatile`, the compiler or CPU may **reorder** so the reference is published before the constructor finishes. Another thread then sees a non-null but half-built object and skips the lock. `volatile` adds a happens-before edge so the object is fully built before it becomes visible."],
            ["How can a singleton be broken?", "By **reflection** (calling the private constructor via `setAccessible`), by **serialization** (deserializing creates a new object unless `readResolve` is defined), by **cloning** if it implements `Cloneable`, and by multiple **class loaders**. An enum singleton blocks the first three."],
            ["Why is Singleton often called an anti-pattern?", "It acts as **hidden global state**: any code can reach it, dependencies do not show in constructors, tests cannot easily replace it, and mutable singletons need careful locking. Most apps get the benefit (one shared instance) more cleanly from a DI container's singleton scope."]
          ],
          hood: {
            impl: "The Java Memory Model allows reordering of the constructor's writes and the reference publish unless a `volatile` write creates a happens-before edge.",
            diagram: `  instance = new Dcl();  is really three steps:
    1. allocate memory    2. run constructor    3. publish reference

  Without volatile, steps 2 and 3 may be reordered:

  Thread A                          Thread B
  ──────────────────────────        ──────────────────────────
  lock; instance == null
  allocate
  instance = ref  (3 before 2!)
                                    instance != null → skip lock
                                    use half-built object  ✗
  run constructor
  unlock

  volatile write ⇒ everything before it is visible to any
  thread that later reads the field (happens-before).`,
            points: [
              "The holder idiom relies on **class initialisation**, which the JVM guards with a lock and runs once, so no `volatile` is needed.",
              "Reading the field into a local (`Dcl local = instance`) means the fast path does one volatile read instead of two."
            ]
          }
        },
        {
          id: "creational", t: "Factory, Abstract Factory, Builder, Prototype", level: "mid",
          tldr: "Creational patterns hide how objects are created, so callers depend on types and intent rather than concrete constructors.",
          points: [
            "**Simple / static factory**: one method picks and returns an implementation (`List.of`, `Notification.of(\"sms\")`). Not a GoF pattern, but the most common.",
            "**Factory Method**: a superclass defines the algorithm and an abstract `createX()`; **subclasses decide which class** to create. Uses inheritance.",
            "**Abstract Factory**: an object that creates a **family** of related products (dark button + dark checkbox) so they always match. Uses composition.",
            "**Builder**: constructs complex objects step by step with readable, named setters; validates in `build()` and returns an immutable object. Fixes the **telescoping constructor** problem.",
            "**Prototype**: create new objects by **copying** an existing configured one. In Java prefer a copy constructor or `copy()` method over `Cloneable`/`clone()`, which is shallow and awkward.",
            "Choose: one product, varies by input → static factory; framework hook → Factory Method; matching families → Abstract Factory; many optional params → Builder; expensive setup to copy → Prototype."
          ],
          table: {
            head: ["Pattern", "Problem it solves", "JDK / framework example"],
            rows: [
              ["Static factory", "Hide which class is returned", "`List.of`, `Optional.of`, `Integer.valueOf`"],
              ["Factory Method", "Subclass decides the product", "`Collection.iterator()`, Spring `FactoryBean`"],
              ["Abstract Factory", "Consistent product families", "`DocumentBuilderFactory`, UI themes"],
              ["Builder", "Many optional params, immutability", "`StringBuilder`, `HttpClient.newBuilder()`, Lombok `@Builder`"],
              ["Prototype", "Copy a configured object", "`Object.clone()`, copy constructors"]
            ]
          },
          code: [
            {
              title: "Static factory, Factory Method, Abstract Factory",
              src: `public class Main {
    public static void main(String[] args) {
        // Static factory
        System.out.println(Notification.of("sms").deliver("OTP 1234"));

        // Factory Method: subclass decides which product to create
        Logistics[] all = { new RoadLogistics(), new SeaLogistics() };
        for (Logistics l : all) System.out.println(l.planDelivery());

        // Abstract Factory: a matching family of products
        render(new DarkTheme());
        render(new LightTheme());
    }

    static void render(UiFactory f) {
        System.out.println(f.button().draw() + " + " + f.checkbox().draw());
    }
}

interface Notification {
    String deliver(String msg);
    static Notification of(String type) {
        return switch (type) {
            case "sms" -> m -> "SMS: " + m;
            case "email" -> m -> "EMAIL: " + m;
            default -> throw new IllegalArgumentException(type);
        };
    }
}

interface Transport { String deliver(); }
abstract class Logistics {
    abstract Transport createTransport();                 // the factory method
    String planDelivery() { return "plan -> " + createTransport().deliver(); }
}
class RoadLogistics extends Logistics { Transport createTransport() { return () -> "truck by road"; } }
class SeaLogistics  extends Logistics { Transport createTransport() { return () -> "ship by sea"; } }

interface Button { String draw(); }
interface Checkbox { String draw(); }
interface UiFactory { Button button(); Checkbox checkbox(); }
class DarkTheme implements UiFactory {
    public Button button() { return () -> "dark button"; }
    public Checkbox checkbox() { return () -> "dark checkbox"; }
}
class LightTheme implements UiFactory {
    public Button button() { return () -> "light button"; }
    public Checkbox checkbox() { return () -> "light checkbox"; }
}`,
              out: `SMS: OTP 1234
plan -> truck by road
plan -> ship by sea
dark button + dark checkbox
light button + light checkbox`
            },
            {
              title: "Builder and Prototype",
              src: `import java.util.ArrayList;
import java.util.List;

public class Main {
    public static void main(String[] args) {
        Pizza p = new Pizza.Builder("large")
                .cheese(true)
                .topping("olive").topping("onion")
                .build();
        System.out.println(p);
        try { new Pizza.Builder("tiny").build(); }
        catch (IllegalStateException e) { System.out.println("rejected: " + e.getMessage()); }

        Doc base = new Doc("Template", new ArrayList<>(List.of("header")));
        Doc copy = base.copy();                   // prototype: copy, then tweak
        copy.sections().add("body");
        System.out.println(base.sections() + " vs " + copy.sections());
    }
}

final class Pizza {
    private final String size;
    private final boolean cheese;
    private final List<String> toppings;

    private Pizza(Builder b) { size = b.size; cheese = b.cheese; toppings = List.copyOf(b.toppings); }
    @Override public String toString() { return size + " pizza, cheese=" + cheese + ", toppings=" + toppings; }

    static final class Builder {
        private final String size;
        private boolean cheese;
        private final List<String> toppings = new ArrayList<>();

        Builder(String size) { this.size = size; }                 // required
        Builder cheese(boolean v) { cheese = v; return this; }      // optional
        Builder topping(String t) { toppings.add(t); return this; }
        Pizza build() {
            if (!List.of("small", "medium", "large").contains(size))
                throw new IllegalStateException("bad size " + size);
            return new Pizza(this);
        }
    }
}

// Prototype through a copy method (deep-copies the mutable list)
record Doc(String title, List<String> sections) {
    Doc copy() { return new Doc(title, new ArrayList<>(sections)); }
}`,
              out: `large pizza, cheese=true, toppings=[olive, onion]
rejected: bad size tiny
[header] vs [header, body]`
            }
          ],
          tips: [
            "Factory Method ≠ static factory method. The GoF Factory Method is an overridable instance method used by a superclass algorithm.",
            "`clone()` copies fields shallowly; mutable fields (lists, arrays) end up shared unless you copy them yourself."
          ],
          qa: [
            ["Difference between **Factory Method** and **Abstract Factory**?", "**Factory Method** is one method, usually abstract in a base class, that subclasses override to choose which product to create; it uses inheritance. **Abstract Factory** is an object with several creation methods that produce a **family** of related products that must match, like all dark-theme widgets; the client is given the factory, so it uses composition."],
            ["When would you use the **Builder** pattern?", "When an object has **many parameters, several optional**, and I want it immutable. Telescoping constructors like `new Pizza(\"L\", true, false, null, 2)` are unreadable and error-prone. A builder gives named steps, validates everything in `build()`, and returns a fully formed immutable object."],
            ["What is the **Prototype** pattern? Why avoid `Cloneable`?", "**Prototype** creates new objects by copying a pre-configured instance, which helps when setup is expensive or you need many variations. In Java, `Cloneable` is a flawed marker interface: `clone()` is shallow, bypasses constructors, and returns `Object`. A copy constructor or `copy()` method is clearer and lets you deep-copy what needs it."],
            ["What advantages do static factory methods have over constructors?", "They have **names** (`Duration.ofSeconds`), can **return cached instances** (`Integer.valueOf`, `Boolean.valueOf`), can return **any subtype** (`List.of` returns hidden implementations), and can pick the implementation based on input. The cost is that they are less visible in docs and classes with only private constructors cannot be subclassed."]
          ]
        },
        {
          id: "structural", t: "Adapter, Decorator, Facade, Proxy, Composite", level: "mid",
          tldr: "Structural patterns combine objects: convert an interface (Adapter), add behaviour (Decorator), simplify (Facade), control access (Proxy), or build trees (Composite).",
          points: [
            "**Adapter**: wraps an existing class so it fits the interface the client expects. Used for legacy or third-party code you cannot change.",
            "**Decorator**: wraps an object with the **same interface** to add behaviour; wrappers can be stacked at run time. `new BufferedReader(new InputStreamReader(in))`.",
            "**Facade**: one simple entry point to a complex subsystem (`HomeTheater.watch()` hides amp, projector, lights). It does not stop direct access to the subsystem.",
            "**Proxy**: same interface, controls access to the real object: lazy loading (virtual proxy), security, caching, remote calls, logging. Spring AOP and `@Transactional` work through proxies.",
            "**Composite**: tree of objects where leaves and groups share one interface, so clients treat a single file and a folder the same (`size()`).",
            "Adapter vs Decorator vs Proxy: Adapter **changes** the interface; Decorator **keeps** it and adds features; Proxy **keeps** it and controls access."
          ],
          table: {
            head: ["Pattern", "Interface", "Intent", "Java example"],
            rows: [
              ["Adapter", "Converts to a different one", "Make incompatible things work together", "`Arrays.asList`, `InputStreamReader`"],
              ["Decorator", "Same", "Add responsibilities dynamically", "`BufferedInputStream`, `Collections.synchronizedList`"],
              ["Proxy", "Same", "Control access / lazy / remote", "`java.lang.reflect.Proxy`, Spring AOP"],
              ["Facade", "New, simpler", "Simplify a subsystem", "Spring `JdbcTemplate`, SLF4J API"],
              ["Composite", "Same for leaf and group", "Part–whole trees", "AWT `Container`, file trees"]
            ]
          },
          code: [
            {
              title: "Adapter and Decorator",
              src: `public class Main {
    public static void main(String[] args) {
        // Adapter: make an incompatible class fit our interface
        PaymentProcessor p = new LegacyBankAdapter(new LegacyBank());
        System.out.println(p.pay(2500));

        // Decorator: stack behaviour at run time, same interface
        DataSource src = new Compressed(new Encrypted(new FileSource()));
        System.out.println(src.write("hello"));
    }
}

interface PaymentProcessor { String pay(int rupees); }

class LegacyBank {                                   // third-party, cannot change
    String makeTransfer(double amountInPaise, String unit) {
        return "transferred " + (long) amountInPaise + " " + unit;
    }
}

class LegacyBankAdapter implements PaymentProcessor {
    private final LegacyBank bank;
    LegacyBankAdapter(LegacyBank bank) { this.bank = bank; }
    public String pay(int rupees) { return bank.makeTransfer(rupees * 100.0, "paise"); }
}

interface DataSource { String write(String data); }
class FileSource implements DataSource { public String write(String d) { return "file<" + d + ">"; } }

abstract class SourceDecorator implements DataSource {
    protected final DataSource inner;
    SourceDecorator(DataSource inner) { this.inner = inner; }
}
class Encrypted extends SourceDecorator {
    Encrypted(DataSource d) { super(d); }
    public String write(String d) { return inner.write("enc(" + d + ")"); }
}
class Compressed extends SourceDecorator {
    Compressed(DataSource d) { super(d); }
    public String write(String d) { return inner.write("zip(" + d + ")"); }
}`,
              out: `transferred 250000 paise
file<enc(zip(hello))>`
            },
            {
              title: "Proxy, Composite and Facade",
              src: `import java.util.ArrayList;
import java.util.List;

public class Main {
    public static void main(String[] args) {
        // Proxy: same interface, lazy loading
        Image img = new LazyImage("cat.png");
        System.out.println("proxy created");
        System.out.println(img.show());
        System.out.println(img.show());

        // Composite: leaves and groups share one interface
        Folder root = new Folder("root");
        Folder docs = new Folder("docs");
        docs.add(new FileNode("cv.pdf", 120));
        docs.add(new FileNode("notes.txt", 5));
        root.add(docs);
        root.add(new FileNode("photo.jpg", 300));
        System.out.println("total size = " + root.size());

        // Facade: one call hides a messy subsystem
        System.out.println(new HomeTheater().watch("Dune"));
    }
}

interface Image { String show(); }
class RealImage implements Image {
    private final String file;
    RealImage(String file) { this.file = file; System.out.println("loading " + file + " from disk"); }
    public String show() { return "showing " + file; }
}
class LazyImage implements Image {
    private final String file;
    private RealImage real;
    LazyImage(String file) { this.file = file; }
    public String show() {
        if (real == null) real = new RealImage(file);   // created on first use only
        return real.show();
    }
}

interface Node { int size(); }
record FileNode(String name, int size) implements Node {}
class Folder implements Node {
    private final String name;
    private final List<Node> children = new ArrayList<>();
    Folder(String name) { this.name = name; }
    void add(Node n) { children.add(n); }
    public int size() { return children.stream().mapToInt(Node::size).sum(); }
}

class HomeTheater {
    private final Amp amp = new Amp();
    private final Projector projector = new Projector();
    String watch(String movie) { return amp.on() + ", " + projector.on() + ", playing " + movie; }
}
class Amp { String on() { return "amp on"; } }
class Projector { String on() { return "projector on"; } }`,
              out: `proxy created
loading cat.png from disk
showing cat.png
showing cat.png
total size = 425
amp on, projector on, playing Dune`
            }
          ],
          tips: [
            "Spring proxies only intercept calls coming **from outside** the bean. A `this.method()` call inside the same class skips `@Transactional`.",
            "Decorator vs inheritance: n features as subclasses need up to 2^n classes; as decorators you need n small classes."
          ],
          qa: [
            ["Difference between **Adapter**, **Decorator** and **Proxy**?", "All three wrap another object. **Adapter** changes the interface so an incompatible class can be used. **Decorator** keeps the same interface and **adds behaviour**, and decorators can be stacked. **Proxy** keeps the same interface and **controls access**: lazy creation, caching, security, remote calls. The difference is intent, since the code shape is similar."],
            ["What is the **Facade** pattern? Is it the same as an API gateway?", "**Facade** gives a simple, high-level interface over a complex subsystem, like `checkout()` calling inventory, payment and shipping. An API gateway plays a similar role at the network level for microservices. A facade simplifies, but clients can still use the subsystem directly if needed."],
            ["Where is the **Decorator** pattern used in the JDK?", "In **java.io**: `new BufferedReader(new InputStreamReader(new FileInputStream(f)))`. Each layer implements the same stream or reader type and adds buffering or character decoding. Also `Collections.unmodifiableList` and `synchronizedList` wrap a list with extra behaviour."],
            ["Explain the **Composite** pattern with an example.", "Composite builds a **tree** where leaves and containers implement the same interface. A `File` and a `Folder` both have `size()`; a folder's `size()` sums its children. The client calls `root.size()` without caring whether it holds one file or a deep tree. Menus, UI widget trees and org charts are other examples."]
          ]
        },
        {
          id: "behavioural", t: "Strategy, Observer, Command, Template, State, CoR, Iterator", level: "mid",
          tldr: "Behavioural patterns decide how objects share work and communicate: swap algorithms, broadcast events, wrap requests, fix skeletons, change by state, pass along chains, walk collections.",
          points: [
            "**Strategy**: a family of interchangeable algorithms behind one interface, chosen at run time (`Comparator`, pricing rules). In modern Java, often just a lambda.",
            "**Observer**: a subject keeps a list of subscribers and notifies them on change (event listeners, pub/sub). Watch out for memory leaks from forgotten subscriptions.",
            "**Command**: a request as an object with `execute()` (and often `undo()`). Enables queues, logs, retries, undo/redo, macros. `Runnable` is a command.",
            "**Template Method**: a `final` method in a base class fixes the steps; subclasses fill some steps or hooks. Inheritance-based (`HttpServlet.service` → `doGet`).",
            "**State**: an object changes behaviour when its internal state changes, by delegating to a state object instead of big `if (status == ...)` blocks.",
            "**Chain of Responsibility**: a request passes through handlers until one handles it or the chain ends (servlet filters, Spring Security filter chain, middleware).",
            "**Iterator**: walk a collection without exposing its structure (`Iterable`/`Iterator`, enhanced for-loop)."
          ],
          table: {
            head: ["Pattern", "Key idea", "JDK / framework example"],
            rows: [
              ["Strategy", "Swap algorithm via composition", "`Comparator`, Spring `Resource` loaders"],
              ["Template Method", "Fixed skeleton, override steps (inheritance)", "`AbstractList`, `HttpServlet`"],
              ["Observer", "One-to-many notifications", "`PropertyChangeListener`, `Flow` API, Spring events"],
              ["Command", "Request as an object", "`Runnable`, `Callable`, undo stacks"],
              ["State", "Behaviour depends on current state object", "Order / TCP connection lifecycles"],
              ["Chain of Responsibility", "Pass along until handled", "Servlet `FilterChain`, logging handlers"],
              ["Iterator", "Sequential access, hide structure", "`Iterator`, `Spliterator`"]
            ]
          },
          code: [
            {
              title: "Strategy, Observer, Command",
              src: `import java.util.*;
import java.util.function.Consumer;

public class Main {
    public static void main(String[] args) {
        // Strategy: swap an algorithm at run time
        ShippingCost byWeight = kg -> kg * 40;
        ShippingCost flat = kg -> 99;
        System.out.println(new Cart(byWeight).shipping(3) + " " + new Cart(flat).shipping(3));

        // Observer: subscribers get notified of events
        StockTicker t = new StockTicker();
        t.subscribe(p -> System.out.println("app sees " + p));
        t.subscribe(p -> { if (p > 150) System.out.println("alert: above 150"); });
        t.publish(120);
        t.publish(155);

        // Command: requests as objects -> history, undo
        Editor ed = new Editor();
        ed.run(new Append(ed, "Hello"));
        ed.run(new Append(ed, " World"));
        ed.undo();
        System.out.println("text = '" + ed.text + "'");
    }
}

interface ShippingCost { int cost(int kg); }
record Cart(ShippingCost strategy) { int shipping(int kg) { return strategy.cost(kg); } }

class StockTicker {
    private final List<Consumer<Integer>> subs = new ArrayList<>();
    void subscribe(Consumer<Integer> s) { subs.add(s); }
    void publish(int price) { subs.forEach(s -> s.accept(price)); }
}

interface Command { void execute(); void undo(); }
class Editor {
    final StringBuilder text = new StringBuilder();
    private final Deque<Command> history = new ArrayDeque<>();
    void run(Command c) { c.execute(); history.push(c); }
    void undo() { if (!history.isEmpty()) history.pop().undo(); }
}
record Append(Editor ed, String s) implements Command {
    public void execute() { ed.text.append(s); }
    public void undo() { ed.text.setLength(ed.text.length() - s.length()); }
}`,
              out: `120 99
app sees 120
app sees 155
alert: above 150
text = 'Hello'`
            },
            {
              title: "Template Method, State, Chain of Responsibility, Iterator",
              src: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        // Template Method: fixed skeleton, subclass fills a step
        System.out.println(new CsvReport().generate());

        // State: each state object knows the next one
        Order o = new Order();
        List<String> trail = new ArrayList<>();
        for (int i = 0; i < 4; i++) trail.add(o.advance());
        System.out.println(String.join(" -> ", trail));

        // Chain of Responsibility: pass along until handled
        Handler chain = new AuthHandler();
        chain.then(new RateLimitHandler()).then(new BusinessHandler());
        System.out.println(chain.handle(new Request("guest", 1)));
        System.out.println(chain.handle(new Request("ana", 101)));
        System.out.println(chain.handle(new Request("ana", 3)));

        // Iterator: walk without exposing internals
        StringBuilder sb = new StringBuilder();
        for (int n : new Range(1, 4)) sb.append(n).append(' ');
        System.out.println(sb.toString().trim());
    }
}

abstract class Report {
    final String generate() { return header() + " | " + body() + " | " + footer(); }
    protected String header() { return "HEADER"; }
    protected abstract String body();                 // required step
    protected String footer() { return "FOOTER"; }    // optional hook
}
class CsvReport extends Report { protected String body() { return "a,b,c"; } }

enum OrderState {
    NEW { OrderState next() { return PAID; } },
    PAID { OrderState next() { return SHIPPED; } },
    SHIPPED { OrderState next() { return DELIVERED; } },
    DELIVERED { OrderState next() { return this; } };    // final state
    abstract OrderState next();
}
class Order {
    private OrderState state = OrderState.NEW;
    String advance() { state = state.next(); return state.name(); }
}

record Request(String user, int callsThisMinute) {}
abstract class Handler {
    private Handler next;
    Handler then(Handler n) { this.next = n; return n; }
    String handle(Request r) { return next == null ? "unhandled" : next.handle(r); }
}
class AuthHandler extends Handler {
    String handle(Request r) { return r.user().equals("guest") ? "401 login first" : super.handle(r); }
}
class RateLimitHandler extends Handler {
    String handle(Request r) { return r.callsThisMinute() > 100 ? "429 slow down" : super.handle(r); }
}
class BusinessHandler extends Handler {
    String handle(Request r) { return "200 hello " + r.user(); }
}

class Range implements Iterable<Integer> {
    private final int from, to;
    Range(int from, int to) { this.from = from; this.to = to; }
    public Iterator<Integer> iterator() {
        return new Iterator<>() {
            private int cur = from;
            public boolean hasNext() { return cur < to; }
            public Integer next() {
                if (!hasNext()) throw new NoSuchElementException();
                return cur++;
            }
        };
    }
}`,
              out: `HEADER | a,b,c | FOOTER
PAID -> SHIPPED -> DELIVERED -> DELIVERED
401 login first
429 slow down
200 hello ana
1 2 3`
            }
          ],
          tips: [
            "Strategy and State look the same in code. Strategy is chosen by the **client**; State switches **itself** as the object's lifecycle moves.",
            "Observers that are never unsubscribed keep the subject and themselves alive: a classic memory leak in UIs."
          ],
          qa: [
            ["Difference between **Strategy** and **Template Method**?", "Both vary part of an algorithm. **Template Method** uses **inheritance**: a base class fixes the steps in a `final` method and subclasses override some steps; the choice is fixed at compile time. **Strategy** uses **composition**: the varying part is an object or lambda passed in, so it can change at run time. I usually prefer Strategy for that flexibility."],
            ["Difference between **Strategy** and **State**?", "The structure is the same: delegate to an interface. With **Strategy**, the client picks the algorithm and it rarely changes by itself. With **State**, the object moves between states as events happen, and each state object decides the behaviour and the next state, like an order going NEW → PAID → SHIPPED."],
            ["Explain the **Observer** pattern and its pitfalls.", "A **subject** keeps a list of observers and calls them when something changes, so producers and consumers stay decoupled; event listeners and pub/sub are examples. Pitfalls: **memory leaks** from observers that never unsubscribe, unclear order of notifications, slow or throwing observers blocking the subject, and cascades of updates. For cross-service events you usually move to a message broker."],
            ["How would you implement **undo/redo**?", "With the **Command** pattern. Every user action is a command object with `execute()` and `undo()`. After executing, push it on an undo stack. Undo pops it, calls `undo()`, and pushes it on a redo stack; any new command clears the redo stack. Memento can store snapshots when undo logic is hard to write."]
          ]
        }
      ]
    },
    {
      g: "Advanced Design & LLD",
      items: [
        {
          id: "patterns-antipatterns", t: "Choosing a pattern & anti-patterns", level: "adv",
          tldr: "Pick a pattern from the problem you hear in the requirements, and recognise the anti-patterns that make code hard to change.",
          points: [
            "Start from the **pain**, not the pattern. Name the force: 'many if/else on type', 'object creation is messy', 'need to add behaviour without touching class'.",
            "**God object**: one class that knows and does everything (`AppManager` with 4,000 lines). Low cohesion, high coupling, merge conflicts. Fix by extracting classes per responsibility.",
            "**Anemic domain model**: entities are getter/setter bags and all rules live in services. Rules get duplicated and invariants are not enforced. Fix by moving behaviour into the entity.",
            "Other anti-patterns: **Singleton abuse** (global state), **golden hammer** (one pattern everywhere), **spaghetti code**, **primitive obsession** (strings for money/emails), **deep inheritance** (yo-yo problem), **lava flow** (dead code nobody dares delete).",
            "Patterns add indirection. If the variation is not real, the pattern is over-engineering (KISS/YAGNI)."
          ],
          table: {
            title: "Pattern-choice cheat table",
            head: ["What you hear", "Pattern", "Why"],
            rows: [
              ["'Exactly one shared instance'", "Singleton (or DI singleton scope)", "Controlled single instance"],
              ["'Type decided at run time from input'", "Factory / Factory Method", "Hide `new` and concrete classes"],
              ["'Whole family must match (theme, DB vendor)'", "Abstract Factory", "Consistent products"],
              ["'Constructor with 8 optional params'", "Builder", "Readable, immutable result"],
              ["'Use a third-party API with a different shape'", "Adapter", "Translate interfaces"],
              ["'Add logging/caching/retry without editing class'", "Decorator / Proxy", "Wrap with same interface"],
              ["'Simple API over many subsystems'", "Facade", "Hide complexity"],
              ["'Tree of items treated uniformly'", "Composite", "Leaf and group alike"],
              ["'Many algorithms, pick one at run time'", "Strategy", "Replace if/else with objects"],
              ["'Notify many when something changes'", "Observer", "Loose one-to-many"],
              ["'Undo / queue / retry actions'", "Command", "Requests as objects"],
              ["'Same steps, small differences'", "Template Method", "Reuse the skeleton"],
              ["'Behaviour depends on status'", "State", "Remove status switches"],
              ["'Pipeline of checks'", "Chain of Responsibility", "Ordered, pluggable handlers"]
            ]
          },
          code: {
            title: "Anemic vs rich domain model (Python)",
            lang: "py",
            src: `from dataclasses import dataclass, field

# Anemic: a data bag, rules live somewhere else (or nowhere)
@dataclass
class AnemicOrder:
    items: list = field(default_factory=list)
    status: str = "NEW"

def ship_anemic(order):
    order.status = "SHIPPED"          # nothing stops shipping an empty order

# Rich: the object protects its own rules
class Order:
    def __init__(self):
        self._items = []
        self._status = "NEW"

    def add(self, sku, qty):
        if self._status != "NEW":
            raise ValueError("cannot change a shipped order")
        self._items.append((sku, qty))

    def ship(self):
        if not self._items:
            raise ValueError("cannot ship an empty order")
        self._status = "SHIPPED"

    @property
    def status(self):
        return self._status

a = AnemicOrder()
ship_anemic(a)
print("anemic:", a.status, a.items)

o = Order()
try:
    o.ship()
except ValueError as e:
    print("rich:", e)
o.add("pen", 2)
o.ship()
print("rich:", o.status)
try:
    o.add("ink", 1)
except ValueError as e:
    print("rich:", e)`,
            out: `anemic: SHIPPED []
rich: cannot ship an empty order
rich: SHIPPED
rich: cannot change a shipped order`
          },
          tips: [
            "Anemic models are not always wrong: simple CRUD apps and DTOs crossing API boundaries are fine as plain data. The problem is rich business rules with no home.",
            "In interviews, name the pattern **and** the trade-off: 'Strategy here, at the cost of one extra interface'."
          ],
          qa: [
            ["What is a **God object** and how do you fix it?", "A **God object** is a class that holds too much data and too many responsibilities, so almost every feature touches it. It has low cohesion, high coupling, is hard to test and causes merge conflicts. I fix it step by step: find groups of fields and methods that change together, extract them into classes (SRP), and have the old class delegate until callers are moved."],
            ["What is an **anemic domain model**?", "It is a design where domain objects are only data with getters and setters, and all business logic sits in service classes. It looks OOP but is really procedural code, and invariants like 'cannot ship an empty order' are easy to bypass or get duplicated. A **rich domain model** puts that behaviour in the entity itself."],
            ["How do you choose a design pattern in an interview?", "I start from the **force** in the requirements: what varies, what must stay stable, and where change is expected. Then I map it: varying algorithm → Strategy; status-driven behaviour → State; adding cross-cutting features → Decorator/Proxy; complex creation → Builder/Factory. I also say what it costs and skip patterns when a simple `if` is enough."],
            ["Can overusing patterns be harmful?", "Yes. Every pattern adds indirection and classes. Using them for variation that never comes, the **golden hammer** or 'pattern-itis', makes code harder to read than the problem needs. I add a pattern when the second or third real variant appears, or when the requirements clearly say it will."]
          ]
        },
        {
          id: "immutability-equality", t: "Immutability, equals & hashCode", level: "adv",
          tldr: "Immutable objects are simpler and thread-safe; if you override `equals`, you must override `hashCode` consistently.",
          points: [
            "**Immutable class recipe**: `final` class (or private constructor), all fields `private final`, no setters, validate in the constructor, **defensive copies** of mutable inputs and outputs, return new objects for changes ('withers').",
            "Benefits: thread-safe without locks, safe as map keys and set members, easy to cache and share, no defensive copying by callers.",
            "`equals` contract: **reflexive, symmetric, transitive, consistent**, and `x.equals(null)` is false.",
            "`hashCode` contract: equal objects **must** have equal hash codes. Unequal objects may collide. Break this and `HashMap`/`HashSet` lose objects.",
            "Use the same fields in `equals` and `hashCode`. Prefer immutable fields; a key whose hash changes after insertion becomes unreachable.",
            "Java **records** generate `equals`, `hashCode` and `toString` from all components and are shallowly immutable (a `List` component can still be mutated unless copied).",
            "`equals` with inheritance is hard: `instanceof` can break symmetry with subclasses adding fields; `getClass()` breaks LSP. Prefer composition or `final` value classes."
          ],
          code: {
            title: "Hash contract bugs and an immutable value object",
            src: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        Set<PointNoHash> broken = new HashSet<>();
        broken.add(new PointNoHash(1, 2));
        System.out.println("equals only, found? " + broken.contains(new PointNoHash(1, 2)));

        Set<Point> ok = new HashSet<>();
        ok.add(new Point(1, 2));
        System.out.println("record, found? " + ok.contains(new Point(1, 2)));

        MutableKey k = new MutableKey(1);
        Set<MutableKey> s = new HashSet<>(List.of(k));
        k.id = 99;                                  // mutate after insert
        System.out.println("mutated key found? " + s.contains(k) + ", size " + s.size());

        List<String> tags = new ArrayList<>(List.of("a"));
        Money m = new Money(100, "INR", tags);
        tags.add("leak");                           // defensive copy protects m
        System.out.println(m + " " + m.add(new Money(50, "INR", List.of())));
    }
}

class PointNoHash {
    final int x, y;
    PointNoHash(int x, int y) { this.x = x; this.y = y; }
    @Override public boolean equals(Object o) {
        return o instanceof PointNoHash p && p.x == x && p.y == y;
    }
    // hashCode NOT overridden -> identity hash -> looks in the wrong bucket
}

record Point(int x, int y) {}                       // equals/hashCode/toString generated

class MutableKey {
    int id;
    MutableKey(int id) { this.id = id; }
    @Override public boolean equals(Object o) { return o instanceof MutableKey m && m.id == id; }
    @Override public int hashCode() { return Integer.hashCode(id); }
}

// Immutable value object
final class Money {
    private final long amount;
    private final String currency;
    private final List<String> tags;

    Money(long amount, String currency, List<String> tags) {
        if (amount < 0) throw new IllegalArgumentException("negative");
        this.amount = amount;
        this.currency = Objects.requireNonNull(currency);
        this.tags = List.copyOf(tags);              // defensive copy
    }
    Money add(Money o) {
        if (!currency.equals(o.currency)) throw new IllegalArgumentException("currency mismatch");
        return new Money(amount + o.amount, currency, tags);   // new object
    }
    @Override public boolean equals(Object o) {
        return o instanceof Money m && m.amount == amount && m.currency.equals(currency);
    }
    @Override public int hashCode() { return Objects.hash(amount, currency); }
    @Override public String toString() { return amount + " " + currency + tags; }
}`,
            out: `equals only, found? false
record, found? true
mutated key found? false, size 1
100 INR[a] 150 INR[a]`
          },
          tips: [
            "`final` on a field makes the **reference** constant, not the object. A `final List` can still be modified.",
            "`String`, `Integer`, `LocalDate`, `BigDecimal` and `List.of(...)` are immutable; `Date` and `ArrayList` are not."
          ],
          qa: [
            ["How do you make a class **immutable** in Java?", "Make the class `final` so no subclass can add mutable state. Make all fields `private final` and set them only in the constructor, after validation. Provide no setters. Take **defensive copies** of mutable inputs (lists, arrays, dates) and never return internal mutable objects. For changes, return a new instance. Records give most of this for free, but you still copy mutable components."],
            ["Why must you override **hashCode** when you override **equals**?", "Hash collections first use `hashCode` to pick a bucket, then `equals` inside it. If two equal objects have different hash codes, `HashSet.contains` looks in the wrong bucket and returns false, so you get duplicates and 'lost' entries. The contract says **equal objects must have equal hash codes**."],
            ["What happens if a key's fields change after it is put in a HashMap?", "Its hash code changes, but the entry stays in the **old bucket**. Lookups with the same object now search a different bucket, so `get` returns null and `containsKey` is false, while the entry still takes space. That is why map keys should be immutable."],
            ["What are the benefits of immutable objects?", "They are **thread-safe** without synchronisation, can be shared and cached freely, make safe hash keys, are easy to reason about because their state never changes after construction, and need no defensive copies. The cost is creating new objects for each change, which modern GCs handle well for short-lived objects."]
          ]
        },
        {
          id: "lld-approach", t: "LLD interview approach: parking lot & library", level: "adv",
          tldr: "Clarify, find entities and relationships, draw a small class diagram, code the core flow, then discuss concurrency and extensions.",
          points: [
            "**1. Clarify requirements** (3–5 min): actors, main use cases, scale, what is out of scope. Write them down as a short list.",
            "**2. Identify entities**: nouns become classes or enums (`ParkingLot`, `Spot`, `Vehicle`, `Ticket`); verbs become methods (`park`, `unpark`, `pay`).",
            "**3. Relationships and diagram**: composition (lot ◆ spots), association (ticket → vehicle), interfaces for parts likely to vary (`PricingStrategy`).",
            "**4. Apply patterns only where they fit**: Strategy for pricing or spot allocation, Factory for vehicles, State for ticket/order status, Observer for display boards, Singleton (or one DI bean) for the lot.",
            "**5. Code the core flow** with clean names, enums and immutability. Show SOLID choices out loud.",
            "**6. Discuss edge cases**: concurrency (two cars, one spot → lock or atomic claim), lot full, lost ticket, payment failure, extensibility (EV charging, multiple floors).",
            "Library system sketch: `Library` ◆ `BookItem` (copies) → `Book` (title/ISBN); `Member` borrows via `Loan` (dates, fine); `FinePolicy` strategy; `Reservation` queue; Observer notifies members when a reserved book returns."
          ],
          table: {
            title: "Common LLD questions and the patterns they reward",
            head: ["Problem", "Core classes", "Useful patterns"],
            rows: [
              ["Parking lot", "Lot, Floor, Spot, Vehicle, Ticket, Payment", "Strategy (pricing/allocation), Factory, Singleton"],
              ["Library management", "Library, Book, BookItem, Member, Loan, Reservation", "Strategy (fines), Observer (holds), State (item status)"],
              ["Elevator", "Elevator, Controller, Request, Direction", "State, Strategy (scheduling), Observer"],
              ["Vending machine", "Machine, Inventory, Coin, Product", "State (idle/has-money/dispense)"],
              ["Splitwise", "User, Group, Expense, Split, Balance", "Strategy (equal/exact/percent split)"],
              ["Rate limiter", "Limiter, Bucket, Clock", "Strategy (token bucket / sliding window)"]
            ]
          },
          code: {
            title: "Parking lot core (enums, strategy, composition)",
            src: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        ParkingLot lot = new ParkingLot(
            List.of(new Spot("S1", SpotSize.SMALL), new Spot("M1", SpotSize.MEDIUM), new Spot("L1", SpotSize.LARGE)),
            new HourlyPricing(Map.of(SpotSize.SMALL, 20, SpotSize.MEDIUM, 40, SpotSize.LARGE, 80)));

        Ticket t1 = lot.park(new Vehicle("KA-01", VehicleType.BIKE), 0);
        Ticket t2 = lot.park(new Vehicle("KA-02", VehicleType.CAR), 0);
        Ticket t3 = lot.park(new Vehicle("KA-03", VehicleType.CAR), 0);
        System.out.println(t1.spot().id() + " " + t2.spot().id() + " " + t3.spot().id());
        System.out.println(lot.park(new Vehicle("KA-04", VehicleType.TRUCK), 0) == null ? "FULL for truck" : "parked");
        System.out.println("fee " + lot.unpark(t2, 150));      // 150 min -> 3 hours
    }
}

enum VehicleType { BIKE, CAR, TRUCK }

enum SpotSize {
    SMALL, MEDIUM, LARGE;
    boolean fits(VehicleType v) {
        return switch (v) {
            case BIKE -> true;
            case CAR -> this != SMALL;
            case TRUCK -> this == LARGE;
        };
    }
}

record Vehicle(String plate, VehicleType type) {}

final class Spot {
    private final String id;
    private final SpotSize size;
    private Vehicle parked;
    Spot(String id, SpotSize size) { this.id = id; this.size = size; }
    String id() { return id; }
    SpotSize size() { return size; }
    boolean isFree() { return parked == null; }
    void assign(Vehicle v) { parked = v; }
    void release() { parked = null; }
}

record Ticket(Vehicle vehicle, Spot spot, int entryMinute) {}

interface PricingStrategy { int fee(SpotSize size, int minutes); }

record HourlyPricing(Map<SpotSize, Integer> ratePerHour) implements PricingStrategy {
    public int fee(SpotSize size, int minutes) {
        int hours = Math.max(1, (minutes + 59) / 60);           // round up
        return hours * ratePerHour.get(size);
    }
}

class ParkingLot {
    private final List<Spot> spots;                 // composition: lot owns spots
    private final PricingStrategy pricing;          // strategy: swappable pricing
    ParkingLot(List<Spot> spots, PricingStrategy pricing) { this.spots = spots; this.pricing = pricing; }

    synchronized Ticket park(Vehicle v, int minute) {          // no double allocation
        for (Spot s : spots)
            if (s.isFree() && s.size().fits(v.type())) { s.assign(v); return new Ticket(v, s, minute); }
        return null;
    }

    synchronized int unpark(Ticket t, int minute) {
        t.spot().release();
        return pricing.fee(t.spot().size(), minute - t.entryMinute());
    }
}`,
            out: `S1 M1 L1
FULL for truck
fee 120`
          },
          tips: [
            "Do not start coding before agreeing on scope. Interviewers mark down candidates who build the wrong thing well.",
            "Keep `synchronized` coarse at first and say how you would refine it (per-floor locks, `AtomicReference` claim on a spot, DB row locks across instances)."
          ],
          qa: [
            ["How do you approach a **low-level design** interview?", "I go in steps: **clarify** requirements and scope; list **entities** from the nouns and **behaviours** from the verbs; draw a small **class diagram** with relationships and multiplicity; choose patterns only where something varies; **code** the main flow with enums, interfaces and immutable values; then discuss **concurrency**, failure cases and how to extend it. I think out loud so the interviewer can steer me."],
            ["Design a **parking lot**: what are the main classes?", "`ParkingLot` owns `Floor`s, which own `Spot`s with a `SpotSize`. A `Vehicle` has a `VehicleType`. `park()` finds a fitting free spot using an allocation strategy and returns a `Ticket` with entry time. `unpark()` frees the spot and computes the fee through a `PricingStrategy`. `Payment` handles methods and status. A display board can observe spot changes. Enums for types keep the rules clear."],
            ["How do you handle **concurrency** when two cars try to take the last spot?", "Claiming a spot must be **atomic**. In one process I synchronise the allocate step or use an `AtomicReference`/compare-and-set on the spot's state, so only one thread wins. With several app instances I use the database: a conditional update like `UPDATE spot SET vehicle=? WHERE id=? AND vehicle IS NULL` and check the row count, or a distributed lock."],
            ["Sketch a **library management system**.", "`Book` holds title, author and ISBN; `BookItem` is a physical copy with a barcode and status (available, loaned, reserved, lost) modelled as **State**. `Member` has an account and loan limit. `Loan` links member and item with due date; a `FinePolicy` **Strategy** computes fines. `Reservation` keeps a queue per book, and an **Observer** notifies the next member when a copy is returned. `Catalog` handles search by title, author or ISBN."],
            ["How do you make your design **extensible**?", "Put interfaces at the points of likely change, such as pricing, allocation, notification and payment, and inject implementations (**OCP**, **DIP**). Keep entities cohesive (**SRP**), use enums or sealed types for closed sets, and avoid hard-coding sizes or rates. Then a new requirement, like EV charging spots, means adding classes rather than editing core flows."]
          ],
          hood: {
            impl: "A compact class diagram is the main deliverable of an LLD round; draw it before you write code.",
            diagram: ` ┌──────────────────┐ 1      * ┌──────────────┐
 │ ParkingLot       │◆─────────│ Spot         │
 │ park(v): Ticket  │          │ id, size     │
 │ unpark(t): fee   │          │ fits(type)   │
 └───────┬──────────┘          └──────▲───────┘
         │ uses                       │ 1
         ▼                            │
 ┌──────────────────┐          ┌──────┴───────┐ *      1 ┌──────────┐
 │ «interface»      │          │ Ticket       │─────────►│ Vehicle  │
 │ PricingStrategy  │          │ entryTime    │          │ plate    │
 └───────▲──────────┘          └──────────────┘          │ type     │
         ┊ implements                                    └──────────┘
 ┌───────┴──────────┐
 │ HourlyPricing    │
 └──────────────────┘`,
            points: [
              "Composition (◆) for things the lot owns; plain arrows for references; dotted lines for interface implementation.",
              "Multi-floor version: `ParkingLot ◆ Floor ◆ Spot`, plus a `SpotAllocationStrategy` (nearest, by floor, EV first)."
            ]
          }
        }
      ]
    }
  ]
});
