/* Dev Recall — TypeScript interview cheat sheet.
   Sources consulted: the TypeScript Handbook and release notes (typescriptlang.org), the TypeScript
   team blog (TS 5.x, 6.0 and 7.0 announcements), react.dev and the React TypeScript Cheatsheet,
   and common question lists (GeeksforGeeks, InterviewBit, roadmap.sh). Written in our own words.
   Every snippet with `out` is executed by tools/check.mjs and must print exactly that output. */
DR.register({
  id: "typescript",
  module: "frontend",
  title: "TypeScript",
  sub: "Type system, narrowing, generics, type-level tricks and typing React",
  lang: "ts",
  intro: "TypeScript rounds test whether you can **model data with types** rather than just add `: string` everywhere. Expect questions on `any` vs `unknown`, interface vs type, narrowing and discriminated unions, generics with constraints, utility types (often “implement `Pick` yourself”), conditional types with `infer`, `satisfies`, `tsconfig` strictness and typing React components. Read the 15-minute revision first, then use **Quiz** mode. The snippets use `@ts-expect-error` to prove which lines fail to compile.",
  quick: [
    "TypeScript is a **compile-time** layer over JavaScript. Types are erased, so they never change runtime behaviour or exist at runtime.",
    "Typing is **structural**: if the shape fits, it is assignable. Names do not matter. Fresh object literals also get an **excess property check**.",
    "`any` turns checking off. `unknown` is the safe top type: you must narrow it before use. `never` is the empty type (impossible values, exhaustive checks). `void` means “return value is ignored”.",
    "`interface` can be merged and extended; `type` can alias anything (unions, tuples, mapped and conditional types). For object shapes either works.",
    "Narrowing tools: `typeof`, `instanceof`, `in`, equality, truthiness, **discriminated unions** (a shared literal `kind` field), `x is T` predicates and `asserts x is T` functions.",
    "Exhaustive check: in the `default` branch assign the value to `never`. Adding a new union member then becomes a compile error.",
    "Generics are type parameters. Constrain them with `extends` (`K extends keyof T`). Return `T[K]` for typed property access.",
    "`keyof T` gives a union of keys, `typeof x` lifts a value into a type, `T[K]` is an indexed access type. `(typeof arr)[number]` gives the element type.",
    "Utility types are just mapped/conditional types: `Partial`, `Required`, `Readonly`, `Pick`, `Omit`, `Record`, `Exclude`, `Extract`, `NonNullable`, `ReturnType`, `Parameters`, `Awaited`.",
    "Conditional types **distribute** over unions when the checked type is a naked type parameter. Wrap in `[T]` to stop it. `infer` captures a part of a matched type.",
    "Prefer `as const` objects or string-literal unions over enums. Numeric enums are reverse-mapped and loosely typed; `const enum` breaks with isolated per-file transpilers.",
    "`satisfies` checks a value against a type **without widening** it. An annotation (`: T`) replaces the inferred type with `T`.",
    "`private` is compile-time only; `#field` is real JS privacy. `abstract` classes cannot be instantiated. Parameter properties (`constructor(public x: number)`) declare and assign in one go.",
    "`strict: true` enables `strictNullChecks`, `noImplicitAny`, `strictFunctionTypes` and more. Add `noUncheckedIndexedAccess` for safer arrays. In TS 6.0+ `strict` is on by default.",
    "TypeScript 7 (July 2026) is a native Go port of the compiler, roughly 10x faster, with the same type system. TS 6.0 was the bridge release that deprecated old options.",
    "React: type props with an interface, `children: React.ReactNode`, events as `React.ChangeEvent<HTMLInputElement>`, `useState<User | null>(null)`, `useRef<HTMLDivElement>(null)`."
  ],
  groups: [
    {
      g: "Foundations",
      items: [
        {
          id: "why-ts", t: "Why TypeScript & structural typing", level: "basic",
          tldr: "TypeScript adds a static type checker on top of JavaScript; it compares shapes, not names, and erases every type at build time.",
          points: [
            "TypeScript is a **superset of JavaScript**: valid JS is (mostly) valid TS. The compiler checks types and then emits plain JS with the types removed.",
            "Benefits: bugs caught before running, safe refactors, editor autocomplete and go-to-definition, and types that act as up-to-date documentation.",
            "**Structural typing** (duck typing at compile time): a value fits a type if it has the required properties with compatible types. A class instance and a plain object with the same shape are interchangeable.",
            "**Excess property check**: a fresh object literal passed straight to a typed slot cannot have unknown properties. The same object through a variable is allowed. It catches typos.",
            "**Type erasure**: no types exist at runtime, so you cannot do `if (x is User)` at runtime. You need real JS checks (`typeof`, `in`, schema validation) for external data.",
            "The type system is intentionally **not fully sound** (e.g. array covariance, `any`, type assertions). It trades soundness for practicality."
          ],
          table: {
            title: "Structural vs nominal typing",
            head: ["", "Structural (TypeScript)", "Nominal (Java, C#)"],
            rows: [
              ["Assignable when", "Shapes are compatible", "Declared type names are related"],
              ["Need `implements`?", "No; it is only an extra check", "Yes"],
              ["Two identical interfaces", "Interchangeable", "Different types"],
              ["Simulate nominal", "Branded types: `string & { __brand: 'UserId' }`", "Built in"]
            ]
          },
          code: {
            title: "Shapes, excess property checks and erasure",
            src: `interface Point { x: number; y: number }
class Vec { constructor(public x: number, public y: number) {} }
function len(p: Point): number { return Math.hypot(p.x, p.y); }

const raw = { x: 3, y: 4, label: 'a' };
console.log(len(raw));             // extra props are fine through a variable
console.log(len(new Vec(6, 8)));   // a class with the same shape also fits
// @ts-expect-error excess property check on a fresh object literal
len({ x: 1, y: 1, label: 'b' });

const typed: Point = raw;
console.log(typeof typed, JSON.stringify(typed));   // types are erased at runtime`,
            out: `5
10
object {"x":3,"y":4,"label":"a"}`
          },
          tips: [
            "TypeScript never validates JSON from an API. `const user: User = await res.json()` is a promise, not a check. Validate with a schema library (Zod, Valibot) or type guards.",
            "Use a **branded type** (`type UserId = string & { readonly __brand: 'UserId' }`) when two strings must not be mixed up."
          ],
          qa: [
            ["What is TypeScript and why use it?", "TypeScript is a **statically typed superset of JavaScript** that compiles to plain JS. It catches type errors before the code runs, makes refactoring safe, and powers editor features like autocomplete and rename.\nThe types are erased at build time, so there is no runtime cost and no runtime type information."],
            ["What does “structural typing” mean?", "Compatibility is decided by **shape**, not by the declared name. If an object has all the required members with compatible types, it can be used where that type is expected, even if it never says `implements`.\nThis matches how JavaScript code is written (duck typing). To get nominal-style behaviour you use branded types or private class fields."],
            ["Why is `{ x: 1, y: 1, label: 'b' }` an error but the same object in a variable is fine?", "Fresh object literals get an **excess property check**. TypeScript assumes an extra property in a literal is probably a typo. Once the object is stored in a variable it may legitimately have more properties, so normal structural rules apply."],
            ["Does TypeScript make your app type-safe at runtime?", "No. Types are **erased**. Data from the network, `localStorage` or `JSON.parse` can be anything. You must validate it at the boundary with runtime checks or a schema library, then the rest of the code can trust the types."]
          ],
          hood: {
            impl: "`tsc` parses to an AST, binds symbols, runs the checker, then the emitter strips types. Type errors do not block emit unless `noEmitOnError` is set.",
            diagram: `┌────────┐   ┌────────┐   ┌────────┐   ┌─────────┐   ┌────────┐
│ source │──▶│ parser │──▶│ binder │──▶│ checker │──▶│ emitter│
│  .ts   │   │  AST   │   │symbols │   │  types  │   │ .js    │
└────────┘   └────────┘   └────────┘   └────┬────┘   │ .d.ts  │
                                            │        └────────┘
                                       diagnostics
                                    (errors, no effect
                                      on emitted JS)`,
            points: [
              "Tools like esbuild, SWC, Babel and Node's built-in type stripping only **remove types** file by file. They skip the checker, so you still run `tsc --noEmit` in CI.",
              "That is why `isolatedModules` exists: it flags code that a single-file transpiler cannot handle (e.g. re-exporting a type without `export type`, `const enum` across files).",
              "TypeScript 7 is a Go port of the same pipeline with parallel checking; the language rules stay the same."
            ]
          }
        },
        {
          id: "special-types", t: "Primitives, any, unknown, never & void", level: "basic",
          tldr: "`unknown` is the safe version of `any`; `never` means “cannot happen”; `void` means “ignore the return value”.",
          points: [
            "Primitive types: `string`, `number`, `bigint`, `boolean`, `symbol`, `null`, `undefined`. Use lower case; `String`/`Number` are wrapper object types.",
            "`any` disables type checking for a value and **spreads**: anything you read from it is also `any`. Treat it as an escape hatch.",
            "`unknown` accepts any value, but you cannot use it until you **narrow** it. Use it for `JSON.parse` results, `catch` variables and untrusted input.",
            "`never` has no values. It is the return type of functions that always throw or loop forever, the result of impossible intersections (`string & number`) and the tool for exhaustive checks.",
            "`void` is the return type of functions whose result should be ignored. At runtime they return `undefined`.",
            "With `strictNullChecks`, `null` and `undefined` are separate types. `string` no longer includes them, so you must write `string | null`."
          ],
          table: {
            title: "Top, bottom and the escape hatch",
            head: ["Type", "Assign anything to it?", "Assign it to anything?", "Use without checks?"],
            rows: [
              ["`any`", "Yes", "Yes", "Yes (unsafe)"],
              ["`unknown`", "Yes", "Only to `unknown`/`any`", "No, narrow first"],
              ["`never`", "No (only `never`)", "Yes", "Code is unreachable"],
              ["`void`", "`undefined` only", "Only to `void`/`unknown`/`any`", "Nothing useful to use"]
            ]
          },
          code: {
            src: `function parse(json: string): unknown { return JSON.parse(json); }
const data = parse('{"n": 41}');
// @ts-expect-error unknown must be narrowed before use
data.n;
if (typeof data === 'object' && data !== null && 'n' in data && typeof data.n === 'number') {
  console.log(data.n + 1);
}

const loose: any = 'hello';
console.log(loose.toFixed === undefined);   // any: no checks, no help

function fail(msg: string): never { throw new Error(msg); }
try { fail('boom'); } catch (e) { console.log(e instanceof Error ? e.message : e); }

function logIt(msg: string): void { console.log(msg); }
const r = logIt('side effect');
console.log(r);`,
            out: `42
true
boom
side effect
undefined`
          },
          tips: [
            "With `strict` (via `useUnknownInCatchVariables`), the `catch (e)` variable is `unknown`. Narrow with `e instanceof Error` before reading `e.message`.",
            "A callback type returning `void` still accepts functions that return a value: `arr.forEach(x => list.push(x))` compiles. The value is just ignored."
          ],
          qa: [
            ["Difference between `any` and `unknown`?", "Both accept every value. `any` also lets you **do anything** with it (call it, read any property) and silently spreads through your code. `unknown` forces you to **narrow** it first with `typeof`, `instanceof`, `in` or a type guard.\nPrefer `unknown` for values you do not trust yet."],
            ["What is `never` and where is it used?", "`never` is the **bottom type**: a type with no values. A function that always throws returns `never`. Narrowing away every union member leaves `never`, which powers exhaustive checks. Conditional types return `never` to filter members out (as `Exclude` does)."],
            ["Difference between `void` and `undefined` as a return type?", "`undefined` means the function returns the value `undefined`, and callers may rely on that. `void` means **callers should ignore the result**. That is why a `() => void` callback type accepts a function that returns a number."],
            ["What does `strictNullChecks` change?", "Without it, `null` and `undefined` are assignable to every type, so `user.name` on a possibly-null user compiles and crashes at runtime. With it, they are **separate types** that you must include explicitly (`User | null`) and narrow before use."]
          ]
        },
        {
          id: "interface-vs-type", t: "interface vs type alias", level: "basic",
          tldr: "Both describe object shapes; `interface` merges and extends, `type` can name any type expression.",
          points: [
            "`interface` describes object shapes (and classes, functions). It supports `extends` and **declaration merging**: two `interface User` blocks become one.",
            "`type` gives a name to **any type**: unions, tuples, primitives, function types, mapped and conditional types.",
            "Extending: `interface B extends A {}` vs `type B = A & {}`. Conflicting members in `extends` are a clear error; in an intersection they silently become `never`.",
            "Declaration merging is how libraries let you **augment** global types such as `Window` or `Express.Request`.",
            "Many teams use `interface` for public object shapes and `type` for unions and computed types. Pick one rule and be consistent."
          ],
          table: {
            head: ["Feature", "interface", "type"],
            rows: [
              ["Object shape", "Yes", "Yes"],
              ["Union / tuple / primitive alias", "No", "Yes"],
              ["Mapped & conditional types", "No", "Yes"],
              ["Declaration merging", "Yes", "No (duplicate identifier)"],
              ["Extend", "`extends` (checks conflicts)", "`&` intersection"],
              ["`class X implements ...`", "Yes", "Yes, if it is an object type"]
            ]
          },
          code: {
            src: `interface User { id: number }
interface User { name: string }          // declaration merging
const u: User = { id: 1, name: 'Ann' };

type ID = string | number;               // only a type alias can name a union
type Pair = [string, number];            // tuple
type WithTimestamps<T> = T & { createdAt: Date };

interface Admin extends User { role: 'admin' }
const a: Admin = { ...u, role: 'admin' };
const t: WithTimestamps<User> = { ...u, createdAt: new Date(0) };
const ids: ID[] = [1, 'x'];
const p: Pair = ['age', 30];
console.log(a.role, t.createdAt.toISOString(), ids, p);`,
            out: `admin 1970-01-01T00:00:00.000Z [ 1, 'x' ] [ 'age', 30 ]`
          },
          tips: [
            "Accidental merging can surprise you: an `interface Request` in a global script merges with the DOM's `Request`. Use modules to avoid polluting the global scope.",
            "Interfaces with `extends` can give faster type checking than large intersections in very big codebases, because the result is cached as a named type."
          ],
          qa: [
            ["Difference between `interface` and `type`?", "Both can describe object shapes and both can be implemented by classes. An **interface** can be reopened (**declaration merging**) and extended with `extends`. A **type alias** can name any type: unions, tuples, primitives, mapped and conditional types, but cannot be reopened.\nRule of thumb: interface for object contracts you may extend, type for everything else."],
            ["What is declaration merging?", "When two declarations with the same name are in the same scope, TypeScript **combines** them. Two interfaces merge their members; a namespace can merge with a function or class. It is used to augment library types, e.g. adding `user` to Express's `Request`."],
            ["What happens when an intersection has conflicting property types?", "The property type becomes the intersection of both, e.g. `string & number`, which is `never`. So no value can satisfy it. With `interface extends`, the same conflict is reported as an error right away, which is easier to debug."]
          ]
        },
        {
          id: "unions-literals", t: "Unions, intersections & literal types", level: "basic",
          tldr: "`A | B` is “either”, `A & B` is “both”; literal types like `'GET'` restrict a value to exact strings or numbers.",
          points: [
            "A **union** `string | number` accepts either. You can only use members that exist on **every** branch until you narrow.",
            "An **intersection** `A & B` must satisfy both. It is used to combine object types or add fields (`T & { id: string }`).",
            "**Literal types**: `'GET'`, `42`, `true`. A union of literals (`'sm' | 'md' | 'lg'`) is the idiomatic replacement for many enums.",
            "**Widening**: `let m = 'GET'` is `string`; `const m = 'GET'` is `'GET'`. Object properties widen too, because they can be reassigned.",
            "`as const` makes literals readonly and keeps their literal types, for objects and arrays (tuples).",
            "Tuples are fixed-length arrays with per-position types: `[string, number]`, optional `[string, number?]` and labelled `[name: string, age: number]`."
          ],
          code: {
            src: `let loose = 'GET';               // widened to string
const fixed = 'GET';             // literal type 'GET'
type Method = 'GET' | 'POST';
function send(m: Method) { return 'sent ' + m; }
console.log(send(fixed));
// @ts-expect-error string is not assignable to Method
send(loose);

const req = { method: 'GET' };             // req.method is string
// @ts-expect-error property was widened
send(req.method);
const req2 = { method: 'GET' } as const;   // readonly, literal
console.log(send(req2.method));

type HasId = { id: number };
type HasName = { name: string };
const e: HasId & HasName = { id: 1, name: 'x' };
function format(v: string | number): string {
  return typeof v === 'string' ? v.toUpperCase() : v.toFixed(2);
}
console.log(format('ok'), format(3.14159), e);`,
            out: `sent GET
sent GET
OK 3.14 { id: 1, name: 'x' }`
          },
          tips: [
            "Union of objects: `(A | B)['x']` only works if `x` exists on both. Add a shared discriminant field so you can narrow.",
            "Intersecting two object types is like merging; intersecting two primitives (`string & number`) is `never`."
          ],
          qa: [
            ["Difference between a union and an intersection type?", "A **union** `A | B` is a value that is A *or* B, so you can only safely use what both share until you narrow. An **intersection** `A & B` is a value that is A *and* B at once, so it has all members of both.\nFor object types this feels backwards: the union has fewer usable properties and the intersection has more."],
            ["What is type widening?", "When TypeScript infers a type for a mutable location it **widens** literals to their base type: `let x = 'a'` is `string`, and `{ method: 'GET' }` gets `method: string`. `const` variables, `as const` and contextual typing keep the literal type."],
            ["What does `as const` do?", "It is a **const assertion**. It infers the narrowest type: literals stay literals, arrays become readonly tuples and object properties become readonly. It is commonly used to derive union types from a single runtime array or object."]
          ]
        }
      ]
    },
    {
      g: "Narrowing & functions",
      items: [
        {
          id: "narrowing", t: "Narrowing & discriminated unions", level: "mid",
          tldr: "Control-flow analysis narrows a union inside each branch based on runtime checks you write.",
          points: [
            "`typeof` narrows primitives (`'string'`, `'number'`, `'object'`, `'function'`...). Remember `typeof null === 'object'`.",
            "`instanceof` narrows to a class; `'key' in obj` narrows to union members that have that key.",
            "Equality (`=== null`, `=== 'circle'`) and truthiness (`if (x)`) narrow too. Truthiness also drops `0` and `''`, which may be a bug.",
            "**Discriminated (tagged) union**: every member has a common literal field like `kind`. Switching on it narrows to the exact member.",
            "**Exhaustiveness**: in `default`, assign the value to a `never` variable. If someone adds a member, that line stops compiling.",
            "Narrowing is reset by assignments and does not survive into callbacks for `let` variables. Copy to a `const` first."
          ],
          code: {
            src: `type Shape =
  | { kind: 'circle'; r: number }
  | { kind: 'square'; side: number }
  | { kind: 'rect'; w: number; h: number };

function area(s: Shape): number {
  switch (s.kind) {
    case 'circle': return Math.PI * s.r ** 2;
    case 'square': return s.side ** 2;
    case 'rect': return s.w * s.h;
    default: {
      const unreachable: never = s;   // breaks the build if a case is missing
      return unreachable;
    }
  }
}

function describe(x: string | number[] | Date | null): string {
  if (x === null) return 'null';
  if (typeof x === 'string') return 'str:' + x.length;
  if (x instanceof Date) return 'date:' + x.getUTCFullYear();
  return 'arr:' + x.length;
}

type Fish = { swim(): string };
type Bird = { fly(): string };
const move = (a: Fish | Bird) => ('swim' in a ? a.swim() : a.fly());

console.log(area({ kind: 'square', side: 3 }), area({ kind: 'rect', w: 2, h: 5 }));
console.log(describe('hey'), describe([1, 2]), describe(new Date(0)), describe(null));
console.log(move({ fly: () => 'flap' }));`,
            out: `9 10
str:3 arr:2 date:1970 null
flap`
          },
          tips: [
            "Model async state as a discriminated union (`{ status: 'loading' } | { status: 'error'; error: string } | { status: 'ok'; data: T }`) instead of several optional fields. Impossible states become unrepresentable.",
            "Destructuring the discriminant (`const { kind } = s`) still narrows `s` in modern TypeScript, but the destructured fields of other members do not exist yet."
          ],
          qa: [
            ["What is type narrowing?", "Narrowing is how the compiler **refines a broad type to a more specific one** inside a branch, based on checks like `typeof`, `instanceof`, `in`, equality, truthiness or a type predicate. It is driven by **control-flow analysis**, which tracks the possible type at every point in the code."],
            ["What is a discriminated union and why is it useful?", "A union of object types that share a **literal-typed field** (the discriminant), e.g. `kind: 'circle' | 'square'`. Checking that field narrows to exactly one member, so you get the right properties without casts. It also makes exhaustive `switch` checks possible and models state machines cleanly."],
            ["How do you make a `switch` exhaustive?", "Add a `default` branch that assigns the narrowed value to a variable of type **`never`** (or passes it to `assertNever(x: never)`). When all cases are handled the value is `never` and it compiles. When a new member is added, the leftover type is not `never` and the build fails at that line."],
            ["Why might narrowing be lost inside a callback?", "For a `let` variable or a mutable property, the compiler cannot know if it was **reassigned** before the callback runs, so it falls back to the declared type. Store the narrowed value in a `const` first. (TS 5.4 keeps narrowing in closures created after the last assignment.)"]
          ],
          hood: {
            impl: "The binder builds a control-flow graph; when checking a reference, the checker walks backwards through it and applies each condition it meets.",
            diagram: `            x: string | number | null
                       │
              ┌────────┴────────┐
              │  x === null ?   │
              └───┬─────────┬───┘
               yes│         │no
                  ▼         ▼
             x: null   x: string | number
                            │
                ┌───────────┴───────────┐
                │ typeof x === 'string' │
                └────┬─────────────┬────┘
                  yes│             │no
                     ▼             ▼
                 x: string     x: number`,
            points: [
              "Each branch node stores the condition; types are computed lazily when a variable is referenced.",
              "Assignments (`x = 5`) create new flow nodes that reset the narrowed type to the assigned type.",
              "Function calls do not reset narrowing of local `const`s, but they could change object properties, which TypeScript optimistically ignores."
            ]
          }
        },
        {
          id: "type-guards", t: "Custom type guards & assertion functions", level: "mid",
          tldr: "`x is T` predicates narrow in an `if`; `asserts x is T` functions narrow everything after the call or throw.",
          points: [
            "A **type predicate** `function isCat(x: unknown): x is Cat` returns boolean, and when true the caller's variable is narrowed to `Cat`.",
            "The compiler **trusts** your predicate. If the body is wrong, the types lie. Keep guards small and tested.",
            "An **assertion function** `asserts v is string` throws when the check fails. After the call, `v` is narrowed for the rest of the scope.",
            "`asserts cond` (no type) narrows based on a boolean condition, like Node's `assert`.",
            "Since **TS 5.5**, simple predicates are **inferred**: `arr.filter(x => x !== null)` returns `T[]` without `null`.",
            "Assertion functions must be called through an explicitly typed reference (a function declaration or an annotated `const`)."
          ],
          code: {
            src: `interface Cat { meow(): string }
function isCat(x: unknown): x is Cat {
  return typeof x === 'object' && x !== null && typeof (x as Cat).meow === 'function';
}
function assertIsString(v: unknown, label: string): asserts v is string {
  if (typeof v !== 'string') throw new TypeError(label + ' must be a string');
}
function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

const pets: unknown[] = [{ meow: () => 'meow' }, 42];
for (const p of pets) console.log(isCat(p) ? p.meow() : 'not a cat');

const input: unknown = 'ts';
assertIsString(input, 'input');
console.log(input.toUpperCase());        // narrowed after the assertion

const nums = [1, null, 3].filter(n => n !== null);   // TS 5.5+: number[]
console.log(nums.map(n => n * 2));
try { assert(nums.length > 5, 'too short'); } catch (e) { console.log((e as Error).message); }`,
            out: `meow
not a cat
TS
[ 2, 6 ]
too short`
          },
          tips: [
            "Before TS 5.5 you had to write `.filter((n): n is number => n !== null)`. Interviewers still ask about this pattern.",
            "For API data, generate guards from a schema (Zod's `safeParse`) instead of writing them by hand."
          ],
          qa: [
            ["What is a user-defined type guard?", "A function whose return type is a **type predicate** `param is Type`. It returns a boolean at runtime, and when it returns true the compiler narrows the argument to `Type` in the calling code. It is how you narrow things `typeof`/`instanceof` cannot, like interfaces."],
            ["Difference between a type guard and an assertion function?", "A **type guard** returns a boolean and narrows inside the `if` branch. An **assertion function** (`asserts x is T`) returns `void` and **throws** on failure, so the narrowing applies to all code after the call. Guards suit branching; assertions suit preconditions."],
            ["Is a type predicate checked by the compiler?", "No. TypeScript only checks that the function returns a boolean. If the logic is wrong (say it forgets a property), the compiler **believes you** and narrows anyway, which hides bugs. Since 5.5 simple predicates can be inferred from the body, which is safer."]
          ]
        },
        {
          id: "functions", t: "Function types & overloads", level: "basic",
          tldr: "Type parameters and return values, use optional/default/rest params, and add overload signatures when the return type depends on the arguments.",
          points: [
            "Function type syntax: `(a: number, b: number) => number`. Object form with a call signature: `{ (a: number): number; label: string }`.",
            "Optional params `b?: number`, defaults `b = 1` (type inferred) and rest `...xs: number[]`. Optional params come last.",
            "A function with **fewer** parameters is assignable to a type with more. That is why `arr.forEach(x => ...)` works without `index` and `array`.",
            "**Overloads**: several signatures followed by one implementation. Callers only see the overload signatures, not the implementation signature.",
            "Prefer a **union parameter** or a generic over overloads when the return type does not change with the input.",
            "Declare a `this` parameter (`function f(this: Window)`) to type `this`; it is erased in the output."
          ],
          code: {
            src: `function pad(v: string): string;
function pad(v: number, width: number): string;
function pad(v: string | number, width = 4): string {
  return typeof v === 'number' ? String(v).padStart(width, '0') : v.trim();
}
console.log(pad(' hi '), pad(7, 3));
// @ts-expect-error no overload matches (string, number)
pad('x', 2);

type Handler = (event: string, payload?: unknown) => void;
const onEvent: Handler = (event) => console.log('got', event);   // fewer params is fine
onEvent('click');

function sum(...xs: number[]): number { return xs.reduce((a, b) => a + b, 0); }
console.log(sum(1, 2, 3));

const counter = { count: 0, inc(this: { count: number }) { return ++this.count; } };
console.log(counter.inc(), counter.inc());`,
            out: `hi 007
got click
6
1 2`
          },
          tips: [
            "Overload order matters: TypeScript picks the **first** matching signature, so put the most specific ones first.",
            "With `strictFunctionTypes`, function-type **parameters** are checked contravariantly. Method-shorthand members (`m(x: T): void`) are still checked bivariantly for compatibility."
          ],
          qa: [
            ["What are function overloads and when would you use them?", "Overloads are multiple **call signatures** for one implementation. Use them when the **return type depends on the argument types** in a way a union cannot express, e.g. `createElement('div')` returning `HTMLDivElement`. The implementation signature must be compatible with all overloads and is hidden from callers."],
            ["Why can you pass a 1-parameter callback where a 3-parameter one is expected?", "In JavaScript it is normal to ignore extra arguments. So TypeScript treats a function with **fewer parameters as assignable** to one with more. The reverse is an error, because the function would expect an argument that is never passed."],
            ["What is the difference between `?` optional and `| undefined`?", "`b?: number` lets the caller **omit** the argument. `b: number | undefined` requires the caller to pass something, even if it is `undefined`. For properties, `exactOptionalPropertyTypes` makes the same distinction strict."]
          ]
        },
        {
          id: "generics", t: "Generics & constraints", level: "mid",
          tldr: "Generics are type parameters that keep the link between inputs and outputs; `extends` limits what callers can pass.",
          points: [
            "A generic function `first<T>(xs: T[]): T` works for any `T` while preserving the exact type. Callers rarely pass `T`; it is **inferred**.",
            "**Constraints**: `T extends { length: number }` lets you use `.length` inside. `K extends keyof T` limits a key to real keys of `T`.",
            "**Defaults**: `interface ApiResponse<D = unknown>`. Generic classes and interfaces work the same way.",
            "**const type parameters** (TS 5.0): `function f<const T>(x: T)` infers literal/tuple types as if the caller wrote `as const`.",
            "`NoInfer<T>` (TS 5.4) stops a parameter from being used as an inference source, e.g. a `defaultValue` that must match the list.",
            "Do not add a generic that appears only once. `function log<T>(x: T): void` is just `(x: unknown) => void`."
          ],
          code: {
            src: `function first<T>(xs: readonly T[]): T | undefined { return xs[0]; }
function longest<T extends { length: number }>(a: T, b: T): T {
  return a.length >= b.length ? a : b;
}
function getProp<T, K extends keyof T>(obj: T, key: K): T[K] { return obj[key]; }

interface ApiResponse<Data = unknown> { ok: boolean; data: Data }
const res: ApiResponse<{ id: number }> = { ok: true, data: { id: 7 } };

class Stack<T> {
  private items: T[] = [];
  push(x: T) { this.items.push(x); return this; }
  pop(): T | undefined { return this.items.pop(); }
}
function tuple<const T extends readonly unknown[]>(...xs: T): T { return xs; }

console.log(first(['a', 'b']), longest('abc', 'de'), longest([1, 2], [3, 4, 5]));
console.log(getProp(res, 'data').id);
console.log(new Stack<number>().push(1).push(2).pop());
const tp = tuple('x', 1);                // type: readonly ['x', 1]
console.log(tp);
// @ts-expect-error 'nope' is not a key of ApiResponse
getProp(res, 'nope');`,
            out: `a abc [ 3, 4, 5 ]
7
2
[ 'x', 1 ]`
          },
          tips: [
            "If you find yourself writing `as T` inside a generic function, the signature is probably promising more than the body can deliver.",
            "Generic constraints are checked at the call site; inside the function you only know what the constraint says, not the concrete type."
          ],
          qa: [
            ["What are generics and why use them instead of `any`?", "Generics are **type parameters**. They let one function or type work with many types while **keeping the relationship** between input and output. `identity(x: any): any` loses the type; `identity<T>(x: T): T` returns exactly what you passed in, with full checking."],
            ["What does `K extends keyof T` mean?", "It is a **constraint**: `K` must be one of the keys of `T`. Combined with the return type `T[K]`, a function like `getProp(obj, 'port')` returns the exact type of that property and rejects unknown keys at compile time."],
            ["What are `const` type parameters?", "Added in TS 5.0, `<const T>` tells inference to keep the **narrowest literal type** for the argument, as if the caller wrote `as const`. So `tuple('x', 1)` is `readonly ['x', 1]` instead of `(string | number)[]`. Useful for route tables and config builders."],
            ["When should you not use a generic?", "When the type parameter is used **only once**. A generic is useful when it links two places (parameter and return, or two parameters). Otherwise it adds noise; use `unknown` or a concrete type."]
          ]
        },
        {
          id: "keyof-typeof", t: "keyof, typeof & indexed access types", level: "mid",
          tldr: "`typeof` turns a value into a type, `keyof` gives its keys, and `T[K]` reads a property type.",
          points: [
            "`typeof config` in a **type position** gives the inferred type of a value. It lets one runtime object be the single source of truth.",
            "`keyof T` is the union of `T`'s property names. For an index signature `{ [k: string]: X }` it is `string | number`.",
            "**Indexed access** `T['port']`, `T[keyof T]` (union of all value types) and `Arr[number]` (element type).",
            "`(typeof ROLES)[number]` with `ROLES = [...] as const` gives a union of the literal values.",
            "`Object.keys(obj)` returns `string[]`, not `(keyof T)[]`, because objects may have extra keys at runtime (structural typing)."
          ],
          code: {
            src: `const config = { host: 'localhost', port: 5432, ssl: false };
type Config = typeof config;            // { host: string; port: number; ssl: boolean }
type ConfigKey = keyof Config;          // 'host' | 'port' | 'ssl'
type Port = Config['port'];             // number

const ROLES = ['admin', 'editor', 'viewer'] as const;
type Role = (typeof ROLES)[number];     // 'admin' | 'editor' | 'viewer'

function setting<K extends ConfigKey>(key: K): Config[K] { return config[key]; }
const port: Port = setting('port');
const keys = Object.keys(config) as ConfigKey[];   // Object.keys gives string[]
console.log(port + 1, keys);

function isRole(x: string): x is Role { return (ROLES as readonly string[]).includes(x); }
console.log(isRole('editor'), isRole('owner'));`,
            out: `5433 [ 'host', 'port', 'ssl' ]
true false`
          },
          tips: [
            "`ROLES.includes(someString)` fails to compile because `includes` expects the literal union. Widen the array (`as readonly string[]`) or write a guard like `isRole`.",
            "`keyof typeof MyEnum` gives the enum's **key names**; `MyEnum` as a type gives its **values**."
          ],
          qa: [
            ["Difference between `typeof` in JavaScript and in a TypeScript type?", "In an expression, `typeof x` is the **JS runtime operator** that returns a string like `'number'`. In a type position (`type C = typeof config`), it is a **type query** that returns the compile-time type of the value. Same keyword, two different worlds."],
            ["Why does `Object.keys` return `string[]` and not `(keyof T)[]`?", "Because of **structural typing**: a value typed as `T` may have more properties at runtime than `T` declares. Returning `(keyof T)[]` would be a lie. You can cast when you know the object is exact."],
            ["How do you derive a union type from an array of strings?", "Declare the array with **`as const`** so it becomes a readonly tuple of literals, then index it with `number`: `type Role = (typeof ROLES)[number]`. The runtime list and the type stay in sync."]
          ]
        }
      ]
    },
    {
      g: "Type-level programming",
      items: [
        {
          id: "utility-types", t: "Utility types & how they are built", level: "mid",
          tldr: "Built-in helpers like `Partial`, `Pick`, `Omit` and `ReturnType` are a few lines of mapped and conditional types; be ready to write them.",
          points: [
            "Shape modifiers: `Partial<T>`, `Required<T>`, `Readonly<T>`. They change modifiers on every property (shallowly).",
            "Selecting: `Pick<T, K>` keeps keys, `Omit<T, K>` removes keys, `Record<K, V>` builds an object type from a key union.",
            "Union filters: `Exclude<U, X>` removes members, `Extract<U, X>` keeps them, `NonNullable<T>` drops `null`/`undefined`.",
            "Function helpers: `ReturnType<F>`, `Parameters<F>`, `ConstructorParameters<C>`, `InstanceType<C>`.",
            "`Awaited<T>` unwraps promises **recursively**, the way `await` does. `ReturnType<typeof fetchUser>` + `Awaited` gives the resolved data type.",
            "Others: `NoInfer<T>`, `ThisType<T>`, and string helpers `Uppercase`, `Lowercase`, `Capitalize`, `Uncapitalize`."
          ],
          table: {
            title: "Most-asked utility types",
            head: ["Utility", "Result", "Built from"],
            rows: [
              ["`Partial<T>`", "All props optional", "Mapped type with `?`"],
              ["`Pick<T, K>`", "Only keys `K`", "Mapped over `K`"],
              ["`Omit<T, K>`", "All keys except `K`", "`Pick` + `Exclude`"],
              ["`Record<K, V>`", "Object with keys `K` of type `V`", "Mapped over `K`"],
              ["`Exclude<U, X>`", "Union minus `X`", "Distributive conditional"],
              ["`ReturnType<F>`", "Function's return type", "Conditional + `infer`"],
              ["`Awaited<T>`", "Promise result, recursive", "Recursive conditional + `infer`"]
            ]
          },
          code: {
            title: "Writing them yourself",
            src: `type MyPartial<T> = { [K in keyof T]?: T[K] };
type MyRequired<T> = { [K in keyof T]-?: T[K] };
type MyReadonly<T> = { readonly [K in keyof T]: T[K] };
type MyPick<T, K extends keyof T> = { [P in K]: T[P] };
type MyRecord<K extends keyof any, V> = { [P in K]: V };
type MyExclude<T, U> = T extends U ? never : T;
type MyOmit<T, K extends keyof any> = MyPick<T, MyExclude<keyof T, K>>;
type MyNonNullable<T> = T & {};
type MyReturnType<F extends (...args: any) => any> =
  F extends (...args: any) => infer R ? R : never;
type MyParameters<F extends (...args: any) => any> =
  F extends (...args: infer P) => any ? P : never;
type MyAwaited<T> = T extends PromiseLike<infer V> ? MyAwaited<V> : T;

interface Todo { id: number; title: string; done?: boolean }
async function load(id: number) { return { id, title: 't' + id }; }
type Loaded = MyAwaited<MyReturnType<typeof load>>;   // { id: number; title: string }

const draft: MyPartial<Todo> = {};
const full: MyRequired<Todo> = { id: 1, title: 'a', done: false };
const frozen: MyReadonly<Todo> = full;
const preview: MyOmit<Todo, 'done'> = { id: 1, title: 'a' };
const board: MyRecord<'open' | 'closed', MyPick<Todo, 'id'>[]> = { open: [preview], closed: [] };
const maybe: MyNonNullable<string | null> = 'x';
const args: MyParameters<typeof load> = [5];
// @ts-expect-error 'done' was omitted
const bad: MyOmit<Todo, 'done'> = { id: 2, title: 'b', done: true };
load(...args).then((t: Loaded) => console.log(t, draft, frozen.done, board.open.length, maybe));`,
            out: `{ id: 5, title: 't5' } {} false 1 x`
          },
          tips: [
            "`Omit` is **not distributive**: `Omit<A | B, 'x'>` collapses the union to common keys. Write `type DistOmit<T, K extends keyof any> = T extends unknown ? Omit<T, K> : never` when you need it.",
            "`Omit<T, K>` accepts any key (`K extends keyof any`), so a typo in `K` is not caught. A stricter version uses `K extends keyof T`."
          ],
          qa: [
            ["Implement `Pick` and `Omit`.", "`type Pick<T, K extends keyof T> = { [P in K]: T[P] }` maps over the chosen keys. `type Omit<T, K extends keyof any> = Pick<T, Exclude<keyof T, K>>` first removes the unwanted keys from `keyof T` with **Exclude**, then picks the rest."],
            ["Difference between `Pick`/`Omit` and `Extract`/`Exclude`?", "**Pick/Omit** work on the **keys of an object type** and return an object type. **Extract/Exclude** work on **members of a union** and return a union. `Omit` is actually built using `Exclude` on `keyof T`."],
            ["How do you get the resolved type of an async function's result?", "`Awaited<ReturnType<typeof fn>>`. `ReturnType` gives `Promise<User>`, and **`Awaited`** unwraps it (recursively, also through nested promises and thenables) to `User`."],
            ["Is `Partial<T>` deep?", "No, it is **shallow**: only top-level properties become optional. For nested objects you write a recursive `DeepPartial<T>` with a conditional type that recurses into object properties and leaves functions and primitives alone."]
          ]
        },
        {
          id: "mapped-types", t: "Mapped types & key remapping", level: "adv",
          tldr: "`{ [K in Keys]: ... }` loops over a key union to build a new object type, with control over modifiers and key names.",
          points: [
            "`{ [K in keyof T]: T[K] }` copies `T`. Change the right side to transform values, e.g. `T[K] | null`.",
            "**Modifiers**: add or remove `readonly` and `?` with `+`/`-`: `-readonly` makes a type mutable, `-?` makes properties required.",
            "Mapped types over `keyof T` are **homomorphic**: they keep the original optional/readonly modifiers.",
            "**Key remapping** with `as` (TS 4.1): `[K in keyof T as NewKey]`. Map a key to `never` to **filter it out**.",
            "Combine with template literal types to generate names like `getName`, `onChange`, `setValue`."
          ],
          code: {
            src: `type Getters<T> = { [K in keyof T as \`get\${Capitalize<string & K>}\`]: () => T[K] };
type Mutable<T> = { -readonly [K in keyof T]: T[K] };
type OnlyStrings<T> = { [K in keyof T as T[K] extends string ? K : never]: T[K] };
type Nullable<T> = { [K in keyof T]: T[K] | null };

interface Person { readonly name: string; age: number }

function makeGetters<T extends object>(obj: T): Getters<T> {
  const out: Record<string, () => unknown> = {};
  for (const key of Object.keys(obj) as (keyof T & string)[]) {
    out['get' + key[0].toUpperCase() + key.slice(1)] = () => obj[key];
  }
  return out as Getters<T>;
}
const g = makeGetters<Person>({ name: 'Ada', age: 36 });
console.log(g.getName(), g.getAge());

const m: Mutable<Person> = { name: 'A', age: 1 };
m.name = 'B';                                   // allowed: readonly removed
const s: OnlyStrings<Person> = { name: 'only strings kept' };
const n: Nullable<Person> = { name: null, age: 3 };
console.log(m.name, s, n);`,
            out: `Ada 36
B { name: 'only strings kept' } { name: null, age: 3 }`
          },
          tips: [
            "`string & K` is needed in template literals because `keyof T` may include `number` and `symbol` keys.",
            "Mapping over a union that is not `keyof T` (e.g. `[P in 'a' | 'b']`) is not homomorphic and does not copy modifiers."
          ],
          qa: [
            ["What is a mapped type?", "A type that **iterates over a union of keys** with `[K in Keys]` and produces a property for each. It is how `Partial`, `Readonly`, `Record` and `Pick` are implemented. You can transform the value type, change modifiers, and rename or drop keys."],
            ["How do you remove `readonly` or `?` from all properties?", "Use a **minus modifier** in a mapped type: `{ -readonly [K in keyof T]: T[K] }` removes readonly, and `{ [K in keyof T]-?: T[K] }` makes every property required (this is exactly `Required<T>`)."],
            ["How do you filter properties by their value type?", "Use **key remapping** with a conditional: `{ [K in keyof T as T[K] extends string ? K : never]: T[K] }`. Keys mapped to `never` are dropped from the result."]
          ]
        },
        {
          id: "conditional-types", t: "Conditional types & infer", level: "adv",
          tldr: "`T extends U ? X : Y` is an if/else for types; it distributes over unions and can capture parts with `infer`.",
          points: [
            "`T extends U ? X : Y` checks assignability at the type level. It is evaluated when `T` is known, so generic results stay deferred until then.",
            "**Distribution**: if `T` is a naked type parameter and you pass a union, the condition runs **per member** and the results are unioned.",
            "Stop distribution by wrapping both sides in a tuple: `[T] extends [U]`. Needed for checks like `IsNever<T>`.",
            "`never` is an empty union, so a distributive conditional over `never` returns `never`.",
            "`infer X` declares a type variable inside the `extends` clause to **capture** part of the matched type (element, return, promise value).",
            "Conditional types can be **recursive** (`DeepReadonly`, `Awaited`, string parsers). The compiler has depth limits, so keep recursion shallow."
          ],
          code: {
            src: `type IsString<T> = T extends string ? 'yes' : 'no';
type A = IsString<'a' | 1>;              // 'yes' | 'no' (distributes)
type NoDistribute<T> = [T] extends [string] ? 'yes' : 'no';
type B = NoDistribute<'a' | 1>;          // 'no'
type ElementOf<T> = T extends readonly (infer E)[] ? E : never;
type FirstArg<F> = F extends (first: infer P, ...rest: any[]) => any ? P : never;
type UnwrapPromise<T> = T extends Promise<infer V> ? V : T;
type DeepReadonly<T> = T extends (...args: any[]) => any ? T
  : T extends object ? { readonly [K in keyof T]: DeepReadonly<T[K]> } : T;
type IsNever<T> = [T] extends [never] ? true : false;

const a: A[] = ['yes', 'no'];
const b: B = 'no';
const e: ElementOf<string[]> = 'elem';
const fa: FirstArg<(n: number, s: string) => void> = 42;
const u: UnwrapPromise<Promise<boolean>> = true;
const t: IsNever<never> = true;
const cfg: DeepReadonly<{ db: { port: number } }> = { db: { port: 1 } };
// @ts-expect-error nested property is readonly too
cfg.db.port = 2;                         // ...but it still runs: types are erased
console.log(a, b, e, fa, u, t, cfg.db.port);`,
            out: `[ 'yes', 'no' ] no elem 42 true true 2`
          },
          tips: [
            "`boolean` is the union `true | false`, so `IsTrue<boolean>` distributes to `false | true`. A classic trick question.",
            "Inside the true branch of `T extends string ? ... : ...`, `T` is narrowed to `T & string`, which helps when passing it on."
          ],
          qa: [
            ["What is a conditional type?", "A type of the form **`T extends U ? X : Y`**. If `T` is assignable to `U` the result is `X`, otherwise `Y`. It is the basis of `Exclude`, `Extract`, `NonNullable`, `ReturnType` and most type-level logic."],
            ["What are distributive conditional types?", "When the checked type is a **naked type parameter** and it receives a union, the conditional is applied to **each member separately** and the results are combined. So `Exclude<'a' | 'b', 'a'>` checks 'a' and 'b' one by one and returns 'b'. Wrap in `[T]` to treat the union as a whole."],
            ["What does `infer` do?", "`infer X` introduces a type variable **inside the `extends` pattern** that TypeScript fills in when the match succeeds. `T extends Promise<infer V> ? V : T` pulls out the promise value. It is only allowed in the `extends` clause of a conditional type."],
            ["Why does `IsNever<never>` written as `T extends never ? true : false` return `never`?", "Because `never` is the **empty union**, and a distributive conditional over an empty union has no members to map, so the result is `never`. Writing `[T] extends [never]` disables distribution and correctly returns `true`."]
          ],
          hood: {
            impl: "For a naked type parameter, the checker splits the union, evaluates the conditional for each member, and unions the results.",
            diagram: `Exclude<'a' | 'b' | 'c', 'a'>
  T extends U ? never : T
          │
          ▼  distribute over T
┌─────────────────┬─────────────────┬─────────────────┐
│ 'a' extends 'a' │ 'b' extends 'a' │ 'c' extends 'a' │
│    → never      │    → 'b'        │    → 'c'        │
└────────┬────────┴────────┬────────┴────────┬────────┘
         └─────────────────┼─────────────────┘
                           ▼
               never | 'b' | 'c'  =  'b' | 'c'`,
            points: [
              "`never` disappears from unions, which is why returning `never` acts as a filter.",
              "If `T` is still a generic parameter, the conditional stays **deferred** and is shown as-is in hovers.",
              "Wrapping in a tuple (`[T] extends [U]`) makes `T` no longer naked, so no splitting happens."
            ]
          }
        },
        {
          id: "template-literal-types", t: "Template literal types", level: "adv",
          tldr: "Backtick types build and parse string literal types, e.g. event names, CSS units and route params.",
          points: [
            "Written with backticks at the type level: a template like `on${Capitalize<Name>}` builds new string literal types from other literals.",
            "Interpolating unions produces the **cross product**: 2 sizes × 2 colors = 4 variant names.",
            "Intrinsic helpers: `Uppercase`, `Lowercase`, `Capitalize`, `Uncapitalize`.",
            "With `infer` you can **parse** strings: extract route params from `'/users/:id'` or split on a dot.",
            "Pattern types: the template `/${string}` accepts any string that starts with a slash, and `${number}px` accepts '12px'."
          ],
          code: {
            src: `type EventName = 'click' | 'focus';
type Handlers = \`on\${Capitalize<EventName>}\`;      // 'onClick' | 'onFocus'
type Size = 'sm' | 'lg';
type Color = 'red' | 'blue';
type Variant = \`\${Size}-\${Color}\`;                // 4 combinations

type Params<S extends string> =
  S extends \`\${string}:\${infer P}/\${infer Rest}\` ? P | Params<\`/\${Rest}\`>
  : S extends \`\${string}:\${infer P}\` ? P : never;
type RouteParams = Record<Params<'/users/:id/posts/:postId'>, string>;

const h: Handlers = 'onFocus';
const v: Variant[] = ['sm-red', 'lg-blue'];
const params: RouteParams = { id: '1', postId: '9' };   // both keys required
function px<N extends number>(n: N): \`\${N}px\` { return \`\${n}px\`; }
const w = px(12);                                      // type '12px'
// @ts-expect-error 'md-red' is not a Variant
const bad: Variant = 'md-red';
console.log(h, v, params, w);`,
            out: `onFocus [ 'sm-red', 'lg-blue' ] { id: '1', postId: '9' } 12px`
          },
          tips: [
            "Large cross products slow the compiler down. TypeScript errors if a union becomes too big (around 100,000 members).",
            "Type-safe routers (TanStack Router, Next.js typed routes) and i18n key helpers rely on this feature."
          ],
          qa: [
            ["What are template literal types?", "String literal types built with **backtick syntax** at the type level, like the template `on${Capitalize<E>}`. They can combine unions (cross product), add casing helpers, and with `infer` they can **pattern-match and parse** string types."],
            ["How would you type route params from a path string?", "Write a recursive conditional type that matches the template `${string}:${infer P}/${infer Rest}`, collects `P`, and recurses on the rest. Then `Record<Params<Path>, string>` makes every param a required string key."]
          ]
        }
      ]
    },
    {
      g: "Language features",
      items: [
        {
          id: "enums", t: "Enums vs literal unions & as const", level: "basic",
          tldr: "Enums create real runtime objects; most teams now prefer string-literal unions or `as const` objects.",
          points: [
            "**Numeric enums** auto-increment from 0 and get a **reverse mapping** (`Direction[0] === 'Up'`), so `Object.keys` shows both numbers and names.",
            "**String enums** have no reverse mapping and are **nominal**: you cannot pass the raw string `'ACTIVE'` where `Status` is expected.",
            "`const enum` is inlined at compile time and leaves no object, but breaks under `isolatedModules` and single-file transpilers across files.",
            "Enums are one of the few TS features with **runtime output**, so Node's type stripping and `erasableSyntaxOnly` (TS 5.8) reject them.",
            "Alternative: an `as const` object for runtime values plus a derived union type. It is plain JS, tree-shakes well and accepts raw strings."
          ],
          table: {
            head: ["", "Numeric enum", "String enum", "`as const` object + union"],
            rows: [
              ["Runtime object", "Yes (with reverse map)", "Yes", "Yes (plain object)"],
              ["Accepts raw literal", "Numbers (loosely checked)", "No", "Yes"],
              ["Iterate values", "Messy (keys + numbers)", "`Object.values`", "`Object.values`"],
              ["Works with type stripping", "No", "No", "Yes"]
            ]
          },
          code: {
            src: `enum Direction { Up, Down }
enum Status { Active = 'ACTIVE', Off = 'OFF' }
console.log(Direction.Up, Direction[0], Object.keys(Direction));
console.log(Status.Active, Object.values(Status));

const STATUS = { Active: 'ACTIVE', Off: 'OFF' } as const;
type StatusValue = (typeof STATUS)[keyof typeof STATUS];   // 'ACTIVE' | 'OFF'
function setStatus(s: StatusValue) { return s; }
console.log(setStatus('OFF'), setStatus(STATUS.Active));
// @ts-expect-error string enums are nominal: a raw string is rejected
const st: Status = 'ACTIVE';`,
            out: `0 Up [ '0', '1', 'Up', 'Down' ]
ACTIVE [ 'ACTIVE', 'OFF' ]
OFF ACTIVE`
          },
          tips: [
            "Do not reorder or insert members in the middle of a numeric enum that is stored in a database; the numbers shift.",
            "In a union, `'a' | 'b'` gives you autocomplete and exhaustive checks just like an enum."
          ],
          qa: [
            ["Enum vs union of string literals: which do you prefer?", "Usually a **union of string literals** (often derived from an `as const` object). It has no runtime cost, accepts raw strings from APIs, works with type stripping and gives the same autocomplete and exhaustiveness. Enums make sense when you want a nominal type or are in a codebase that already uses them."],
            ["What is a reverse mapping?", "For **numeric** enums, TypeScript emits both `Direction['Up'] = 0` and `Direction[0] = 'Up'`. So you can look up the name from the value. String enums do not get this."],
            ["What is a `const enum` and what is the catch?", "A `const enum` is **inlined**: uses are replaced by the literal values and no object is emitted. The catch is that tools compiling one file at a time (Babel, esbuild, `isolatedModules`) cannot see the values from other files, so it is often banned."]
          ],
          hood: {
            impl: "A numeric enum compiles to an IIFE that fills an object both ways.",
            diagram: `enum Direction { Up, Down }
            │  tsc emit
            ▼
var Direction;
(function (Direction) {
  Direction[Direction["Up"] = 0] = "Up";
  Direction[Direction["Down"] = 1] = "Down";
})(Direction || (Direction = {}));

┌─────────────── Direction object ───────────────┐
│ "Up" → 0  "Down" → 1  "0" → "Up"  "1" → "Down" │
└────────────────────────────────────────────────┘`,
            points: [
              "The inner assignment returns the number, which becomes the key for the reverse entry.",
              "The `Direction || (Direction = {})` pattern lets enum declarations with the same name merge.",
              "Numeric enums accept any number in older versions; TS 5.0 made enums union enums and rejects out-of-range literals."
            ]
          }
        },
        {
          id: "satisfies", t: "satisfies, assertions & non-null", level: "mid",
          tldr: "`satisfies` validates without changing the inferred type; `as` overrides the checker; `!` removes null without checking.",
          points: [
            "An **annotation** `const x: T = ...` sets the variable's type to `T`. You lose more specific information from the value.",
            "`value satisfies T` (TS 4.9) **checks** the value against `T`, including excess properties, but keeps the **inferred** type.",
            "Combine `as const satisfies T` to get literal readonly types plus validation, great for config and route maps.",
            "A **type assertion** `x as T` tells the compiler to trust you. It only allows assertions between related types; `as unknown as T` forces anything.",
            "The **non-null assertion** `x!` removes `null | undefined`. It does nothing at runtime, so a wrong `!` crashes later.",
            "Prefer narrowing over assertions. Use `as` mainly at boundaries (e.g. `document.getElementById('x') as HTMLInputElement`)."
          ],
          table: {
            head: ["Syntax", "Checks value?", "Resulting type", "Typical use"],
            rows: [
              ["`const x: T = v`", "Yes", "`T` (widened)", "Public contracts"],
              ["`v satisfies T`", "Yes", "Inferred from `v`", "Config objects, lookup tables"],
              ["`v as T`", "Only loosely", "`T`", "You know more than the compiler"],
              ["`v!`", "No", "`v` without null/undefined", "Values you know are set"]
            ]
          },
          code: {
            src: `type Color = string | [number, number, number];
const annotated: Record<'bg' | 'fg', Color> = { bg: '#fff', fg: [0, 0, 0] };
const checked = { bg: '#fff', fg: [0, 0, 0] } satisfies Record<'bg' | 'fg', Color>;

// @ts-expect-error the annotation widened bg to Color
annotated.bg.toUpperCase();
console.log(checked.bg.toUpperCase(), checked.fg.length);   // precise types kept

const routes = {
  home: '/',
  user: '/users/:id',
} as const satisfies Record<string, \`/\${string}\`>;
console.log(routes.user);
// @ts-expect-error excess property check still applies
const typo = { bg: 'x', fg: 'y', colour: 'z' } satisfies Record<'bg' | 'fg', Color>;

const maybe: string | undefined = ['a'].find(s => s === 'a');
console.log(maybe!.length);`,
            out: `#FFF 3
/users/:id
1`
          },
          tips: [
            "`as` does not convert values. `'42' as unknown as number` is still a string at runtime.",
            "Many lint configs ban `!` (`no-non-null-assertion`). Prefer `?.`, `??` or an explicit check that throws a useful error."
          ],
          qa: [
            ["What does `satisfies` do and how is it different from a type annotation?", "`satisfies` **checks** that an expression matches a type but the variable keeps its **own inferred type**. An annotation replaces the inferred type with the declared one.\nExample: with `Record<string, string | number[]>` as an annotation, `palette.red` is the union; with `satisfies` it stays `string`, so you can call string methods without narrowing."],
            ["Difference between `as` and `satisfies`?", "`as` is an **assertion**: it overrides the compiler and can hide mistakes (missing properties are allowed when narrowing to a subtype). `satisfies` is a **check**: it reports missing or extra properties and changes nothing about the type."],
            ["What is the non-null assertion operator?", "Postfix **`!`** removes `null` and `undefined` from a type, e.g. `ref.current!.focus()`. It is erased at runtime, so if you are wrong you get a normal `TypeError`. Use it only when you can prove the value is set."]
          ]
        },
        {
          id: "classes", t: "Classes, access modifiers & abstract", level: "basic",
          tldr: "TS adds `public/private/protected`, `readonly`, parameter properties, `abstract` and `implements` on top of JS classes.",
          points: [
            "`public` (default), `protected` (class + subclasses), `private` (class only). These are **compile-time** checks only.",
            "`#field` is a **JS private field**: enforced at runtime, invisible to `Object.keys` and `JSON.stringify`.",
            "**Parameter properties**: `constructor(private readonly id: string)` declares and assigns the field in one step.",
            "`abstract class` cannot be instantiated; `abstract` methods must be implemented by subclasses. It can also hold shared code.",
            "`implements Interface` only **checks** the class shape; it does not add any code or inherit anything.",
            "`override` keyword (with `noImplicitOverride`) catches methods that no longer override anything after a base class rename."
          ],
          table: {
            head: ["", "`private x`", "`#x`"],
            rows: [
              ["Enforced", "Compile time only", "Runtime (JS engine)"],
              ["Escape hatch", "`obj['x']` or `as any`", "None"],
              ["Visible to `Object.keys` / JSON", "Yes", "No"],
              ["Subclass access", "No", "No"]
            ]
          },
          code: {
            src: `abstract class Account {
  static count = 0;
  #pin: string;                                  // real JS privacy
  constructor(public readonly owner: string, protected balance: number, pin: string) {
    this.#pin = pin;
    Account.count++;
  }
  abstract fee(): number;
  withdraw(amount: number): number {
    this.balance -= amount + this.fee();
    return this.balance;
  }
  checkPin(p: string) { return p === this.#pin; }
}

class Savings extends Account {
  private rate = 0.02;                           // TS-only privacy
  fee() { return 1; }
  get summary() { return \`\${this.owner}: \${this.balance}\`; }
}

interface Printable { print(): string }
class Receipt implements Printable { print() { return 'receipt'; } }

const acc = new Savings('Ann', 100, '1234');
console.log(acc.withdraw(10), acc.summary, acc.checkPin('1234'), Account.count);
// @ts-expect-error 'balance' is protected
acc.balance;
console.log((acc as any).rate, Object.keys(acc), new Receipt().print());`,
            out: `89 Ann: 89 true 1
0.02 [ 'owner', 'balance', 'rate' ] receipt`
          },
          tips: [
            "Parameter properties are not erasable syntax (they generate code), so `erasableSyntaxOnly` and Node's type stripping reject them.",
            "Abstract classes still exist at runtime. Only the compiler stops `new Account()`."
          ],
          qa: [
            ["Difference between `private` and `#private`?", "`private` is a **TypeScript-only** check that disappears after compile, so the field is still reachable via `as any` or brackets and shows in `Object.keys`. `#field` is a **JavaScript** private field enforced by the engine. Use `#` when privacy must hold at runtime."],
            ["Difference between an abstract class and an interface?", "An **interface** is a pure compile-time contract with no code. An **abstract class** exists at runtime and can contain constructors, fields and implemented methods plus abstract ones. A class can implement many interfaces but extend only one class."],
            ["What are parameter properties?", "A shorthand where an access modifier or `readonly` on a constructor parameter (`constructor(private id: string)`) both **declares the field and assigns it**. It saves boilerplate but emits code, so it is not allowed with `erasableSyntaxOnly`."]
          ]
        }
      ]
    },
    {
      g: "Project setup",
      items: [
        {
          id: "modules-dts", t: "Modules & declaration files", level: "mid",
          tldr: "`.d.ts` files describe the types of JavaScript code; `declare` adds types without emitting code; augmentation extends existing types.",
          points: [
            "A file with a top-level `import`/`export` is a **module**; otherwise it is a **global script** whose declarations leak into the global scope.",
            "`.d.ts` files hold only types. Libraries ship them (`\"types\"` in package.json) or you get them from **DefinitelyTyped** (`@types/react`).",
            "`declare` describes something that exists at runtime but was not written in TS: `declare const VERSION: string`, `declare module 'legacy-lib'`.",
            "`declare module '*.svg'` types non-JS imports for bundlers. **Module augmentation** adds members to an existing module's interfaces.",
            "`declare global { interface Window { ... } }` inside a module augments globals.",
            "`import type` / `export type` are erased completely; required with `verbatimModuleSyntax` so transpilers know what to drop."
          ],
          code: {
            title: "Typical declaration file (illustrative)",
            src: `// types/env.d.ts
declare const __APP_VERSION__: string;          // injected by the bundler

declare module '*.svg' {
  const url: string;
  export default url;
}

declare module 'legacy-analytics' {             // untyped npm package
  export function track(event: string, data?: Record<string, unknown>): void;
}

// Module augmentation: add a field to Express's Request
import 'express';
declare module 'express-serve-static-core' {
  interface Request { userId?: string }
}

declare global {
  interface Window { dataLayer: unknown[] }
}
export {};`
          },
          tips: [
            "Run `tsc --declaration --emitDeclarationOnly` to generate `.d.ts` files for a library. `isolatedDeclarations` (TS 5.5) makes this possible per file by requiring explicit return types on exports.",
            "If an import has no types, `declare module 'pkg';` gives it `any` as a quick unblock. Write real types later."
          ],
          qa: [
            ["What is a `.d.ts` file?", "A **declaration file** that contains only type information, no implementation. It tells the compiler the shape of JavaScript code, like a header file. Libraries publish them so consumers get types; `@types/*` packages provide them for untyped libraries."],
            ["What does the `declare` keyword do?", "It **declares that something exists** at runtime without generating any code: a global variable injected by a script, a module without types, or a namespace. The compiler trusts it, so it must match reality."],
            ["How do you add a property to the global `Window` or a library type?", "Use **declaration merging** through augmentation. In a module file, write `declare global { interface Window { myFlag: boolean } }`. For a library, `declare module 'lib' { interface Options { extra?: string } }`. Interfaces merge with the original declaration."],
            ["What is the difference between `import type` and a normal import?", "`import type` is **always erased**, so it can never cause a runtime import or circular dependency. With `verbatimModuleSyntax` the rule is simple: imports without `type` are kept exactly as written, so type-only imports must say `type`."]
          ]
        },
        {
          id: "tsconfig", t: "tsconfig & strict mode", level: "mid",
          tldr: "`strict: true` turns on the important safety checks; a few extra flags catch even more, and TS 6/7 changed several defaults.",
          points: [
            "`strict` is a bundle: `strictNullChecks`, `noImplicitAny`, `strictFunctionTypes`, `strictBindCallApply`, `strictPropertyInitialization`, `noImplicitThis`, `alwaysStrict`, `useUnknownInCatchVariables`, `strictBuiltinIteratorReturn`.",
            "Popular extras: `noUncheckedIndexedAccess` (index reads include `undefined`), `exactOptionalPropertyTypes`, `noImplicitOverride`, `noFallthroughCasesInSwitch`.",
            "`target` sets the JS syntax output; `lib` sets which built-in APIs are typed (`DOM`, `ES2023`); `module` + `moduleResolution` decide how imports are resolved (`bundler`, `nodenext`).",
            "For bundler apps: `noEmit: true`, `moduleResolution: \"bundler\"`, `isolatedModules` / `verbatimModuleSyntax`, `jsx: \"react-jsx\"`.",
            "`skipLibCheck` skips checking `.d.ts` files in dependencies to speed up builds.",
            "**TS 6.0** made `strict` default to `true`, `module` default to `esnext`, `types` default to `[]`, and deprecated `target: es5`, `baseUrl` and `moduleResolution: node`. **TS 7.0** removed those deprecated options."
          ],
          table: {
            title: "Key strict flags",
            head: ["Flag", "Catches"],
            rows: [
              ["`strictNullChecks`", "Using a value that may be `null`/`undefined`"],
              ["`noImplicitAny`", "Parameters and variables silently typed `any`"],
              ["`strictFunctionTypes`", "Unsafe callback parameter types (contravariance)"],
              ["`strictPropertyInitialization`", "Class fields never assigned in the constructor"],
              ["`useUnknownInCatchVariables`", "Treating `catch (e)` as `any`"],
              ["`noUncheckedIndexedAccess` (not in strict)", "`arr[i]` / `record[key]` that may be missing"]
            ]
          },
          code: {
            title: "A modern app tsconfig.json (illustrative)",
            lang: "json",
            src: `{
  "compilerOptions": {
    "target": "es2022",
    "lib": ["es2023", "dom", "dom.iterable"],
    "module": "esnext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "verbatimModuleSyntax": true,
    "isolatedModules": true,
    "skipLibCheck": true,
    "noEmit": true,
    "types": ["vite/client"],
    "paths": { "@/*": ["./src/*"] }
  },
  "include": ["src"]
}`
          },
          tips: [
            "Migrating a JS codebase: start with `allowJs` + `checkJs` off, convert files gradually, then enable `strict` flags one at a time, fixing errors as you go.",
            "`paths` only affects type checking. Your bundler or runtime also needs the same alias configured."
          ],
          qa: [
            ["What does `strict: true` enable?", "A family of checks: **strictNullChecks**, **noImplicitAny**, strictFunctionTypes, strictBindCallApply, strictPropertyInitialization, noImplicitThis, alwaysStrict, useUnknownInCatchVariables and strictBuiltinIteratorReturn. New flags added to the family are turned on automatically when you upgrade."],
            ["What does `noUncheckedIndexedAccess` do and why is it not in `strict`?", "It adds `| undefined` to every **index access** like `arr[0]` or `dict[key]`, because the element may not exist. It catches real bugs but forces many extra checks, so it is opt-in rather than part of `strict`."],
            ["Difference between `target` and `lib`?", "`target` controls the **syntax** of the emitted JS (e.g. whether `class` fields or `?.` are down-levelled). `lib` controls which **built-in type declarations** are available (`Array.prototype.at`, DOM types). Neither adds polyfills."],
            ["What changed in TypeScript 6 and 7?", "**TS 6.0** was a bridge release: `strict` became the default, `module` defaults to `esnext`, `types` defaults to an empty list, and old options like `target: es5`, `baseUrl` and `moduleResolution: node` were deprecated. **TS 7.0** (2026) is the native Go compiler, around 10x faster, which drops those deprecated options but keeps the same type system."]
          ]
        }
      ]
    },
    {
      g: "React & puzzles",
      items: [
        {
          id: "react-ts", t: "Typing React components & hooks", level: "mid",
          tldr: "Type props with an interface, let hooks infer where they can, and give explicit generics for `useState` unions, refs, reducers and context.",
          points: [
            "Props: a plain function `function Button({ label }: ButtonProps)`. `React.FC` is optional and no longer adds implicit `children` (React 18 types).",
            "`children: React.ReactNode` accepts anything renderable. `React.ReactElement` is narrower (only JSX elements).",
            "Events: `React.ChangeEvent<HTMLInputElement>`, `React.MouseEvent<HTMLButtonElement>`, `React.FormEvent<HTMLFormElement>`. Inline handlers infer it for you.",
            "`useState<User | null>(null)` needs the generic because `null` alone would infer `null`. `useRef<HTMLInputElement>(null)` for DOM refs.",
            "Extend native props: `React.ComponentProps<'button'>` or `React.ButtonHTMLAttributes<HTMLButtonElement>`, then `Omit` what you override.",
            "**Generic components** (`function List<T>(props: ListProps<T>)`) keep item types flowing into `renderItem`. Reducers work best with a discriminated-union `Action` type."
          ],
          code: [
            {
              title: "Props, events and hooks (illustrative, TSX)",
              src: `import { createContext, useContext, useReducer, useRef, useState } from 'react';
import type { ComponentProps, ReactNode } from 'react';

interface ButtonProps extends Omit<ComponentProps<'button'>, 'onClick'> {
  variant?: 'primary' | 'ghost';
  onClick: (id: string) => void;
  children: ReactNode;
}
export function Button({ variant = 'primary', onClick, children, ...rest }: ButtonProps) {
  return <button {...rest} className={variant} onClick={() => onClick('btn-1')}>{children}</button>;
}

interface User { id: string; name: string }
export function SearchBox() {
  const [user, setUser] = useState<User | null>(null);
  const [query, setQuery] = useState('');                 // inferred as string
  const inputRef = useRef<HTMLInputElement>(null);
  const onChange = (e: React.ChangeEvent<HTMLInputElement>) => setQuery(e.target.value);
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    inputRef.current?.focus();
    setUser({ id: '1', name: query });
  };
  return (
    <form onSubmit={onSubmit}>
      <input ref={inputRef} value={query} onChange={onChange} />
      {user && <p>{user.name}</p>}
    </form>
  );
}

type Action = { type: 'inc' } | { type: 'set'; value: number };
function reducer(state: number, action: Action): number {
  switch (action.type) {
    case 'inc': return state + 1;
    case 'set': return action.value;
  }
}
export function useCounter() { return useReducer(reducer, 0); }

const ThemeContext = createContext<'light' | 'dark' | null>(null);
export function useTheme() {
  const theme = useContext(ThemeContext);
  if (theme === null) throw new Error('useTheme must be used inside ThemeProvider');
  return theme;                                           // 'light' | 'dark'
}`
            },
            {
              title: "Generic component (illustrative, TSX)",
              src: `interface ListProps<T> {
  items: T[];
  getKey: (item: T) => string;
  renderItem: (item: T) => React.ReactNode;
}
export function List<T>({ items, getKey, renderItem }: ListProps<T>) {
  return <ul>{items.map(item => <li key={getKey(item)}>{renderItem(item)}</li>)}</ul>;
}

// T is inferred as { id: number; title: string }
<List
  items={[{ id: 1, title: 'Learn TS' }]}
  getKey={t => String(t.id)}
  renderItem={t => <strong>{t.title}</strong>}
/>;`
            }
          ],
          tips: [
            "In a `.tsx` file, an arrow generic `<T>(x: T) => ...` can be parsed as JSX. Write `<T,>` or use a function declaration.",
            "Throwing in a custom context hook when the value is `null` removes `| null` for every consumer, instead of `!` everywhere."
          ],
          qa: [
            ["How do you type a component's `children`?", "Use **`React.ReactNode`**, which covers elements, strings, numbers, arrays, fragments, `null` and `undefined`. Use `React.ReactElement` only if you require a single JSX element (for example to `cloneElement` it)."],
            ["Should you use `React.FC`?", "It is optional. Since the React 18 types, `React.FC` **no longer adds `children` implicitly**, so most of the old objections are gone, but a plain function with typed props is simpler, supports generics and is what most codebases use today."],
            ["How do you type `useState` when the initial value is `null`?", "Pass the generic: **`useState<User | null>(null)`**. Without it the state is inferred as `null` and you cannot set a user later. When the initial value already has the full type (`useState('')`), inference is enough."],
            ["How do you build a component that accepts all native button props plus your own?", "Extend **`React.ComponentProps<'button'>`** (or `ButtonHTMLAttributes<HTMLButtonElement>`), `Omit` any props you redefine, add your own fields, then spread `...rest` onto the `<button>`. Consumers get autocomplete for every native attribute."],
            ["How do you write a generic `List` component?", "Make the component function generic: `function List<T>(props: { items: T[]; renderItem: (item: T) => ReactNode })`. TypeScript **infers `T` from `items`**, so `renderItem` gets the exact item type without annotations."]
          ]
        },
        {
          id: "puzzles", t: "Output & compile-error puzzles", level: "adv",
          tldr: "Most TypeScript trick questions come from erasure, unsound spots and inference rules.",
          points: [
            "**Array covariance**: `Dog[]` is assignable to `Animal[]`, so you can push a cat into a dog array through the wider reference.",
            "**Index access** on arrays and records is typed as the element type, even if the item does not exist (unless `noUncheckedIndexedAccess`).",
            "**Assertions do not convert**: `'42' as unknown as number` is still a string, so `+ 1` concatenates.",
            "**Optional property** `x?: number` may be missing entirely; `'x' in o` is false.",
            "**Excess property checks** only apply to fresh literals. **readonly** and **private** vanish at runtime.",
            "`Object.keys` returns `string[]`, so indexing a typed object with its result fails to compile."
          ],
          code: [
            {
              title: "Predict the output",
              src: `// 1. Arrays are covariant (allowed but unsound)
const dogs: { name: string; bark(): string }[] = [];
const animals: { name: string }[] = dogs;
animals.push({ name: 'cat' });
console.log(dogs.length, typeof (dogs[0] as { bark?: unknown }).bark);

// 2. Index access trusts you
const list: string[] = [];
const item = list[0];                     // typed string, really undefined
console.log(typeof item);

// 3. Assertions do not convert
const n = '42' as unknown as number;
console.log(n + 1);

// 4. Optional is not the same as present
const o: { x?: number } = {};
console.log('x' in o, o.x);

// 5. Numeric enums are reverse mapped
enum E { A = 1 }
console.log(E[1], E.A);`,
              out: `1 undefined
undefined
421
false undefined
A 1`
            },
            {
              title: "Which lines fail to compile?",
              src: `const p = { a: 1, b: 2 };
for (const k of Object.keys(p)) {
  // @ts-expect-error k is string, which cannot index { a: number; b: number }
  console.log(k, p[k]);
}

const frozen: readonly number[] = [1, 2];
// @ts-expect-error push does not exist on readonly arrays
frozen.push(3);
console.log(frozen);                      // the push still ran: readonly is erased

let id: string | number = 'abc';
id = 5;
// @ts-expect-error after assignment id is narrowed to number
id.toUpperCase;

function greet(cb: () => void) { return cb(); }
console.log(greet(() => 42));             // void callbacks may return values`,
              out: `a 1
b 2
[ 1, 2, 3 ]
42`
            }
          ],
          tips: [
            "When asked “does this compile?”, check in order: excess property check, narrowing after assignment, widening of `let`/object properties, and `strictNullChecks`.",
            "When asked “what does it print?”, mentally delete every type annotation first. The answer is whatever the plain JavaScript prints."
          ],
          qa: [
            ["Is TypeScript's type system sound? Give an example.", "No, it is **deliberately unsound** in places. Arrays are covariant: assign `Dog[]` to `Animal[]`, push a `Cat`, and the `Dog[]` now holds a cat. Other holes: `any`, type assertions, unchecked index access and method parameter bivariance."],
            ["What prints: `const n = '42' as unknown as number; console.log(n + 1)`?", "**`421`**. Assertions are erased and do not convert values, so at runtime it is the string `'42'` plus `1`, which concatenates. Use `Number('42')` to convert."],
            ["Why does `p[k]` fail inside `for (const k of Object.keys(p))`?", "`Object.keys` returns **`string[]`**, and an arbitrary string cannot index `{ a: number; b: number }` because there is no index signature. Fix by casting the keys (`as (keyof typeof p)[]`) or using `Object.entries`."],
            ["If `readonly` prevents `push`, why can the array still change?", "`readonly` is a **compile-time** restriction on that reference only. It is erased, and another non-readonly reference (or a suppressed error) can still mutate the same array. Use `Object.freeze` for runtime immutability."]
          ]
        }
      ]
    }
  ]
});
