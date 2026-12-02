/* Dev Recall — JavaScript interview cheat sheet.
   Sources consulted: MDN Web Docs, javascript.info, the ECMAScript spec, and common question lists
   (GeeksforGeeks, InterviewBit, roadmap.sh). Written in our own words. Every snippet with `out`
   is executed by tools/check.mjs and must print exactly that output. */
DR.register({
  id: "javascript",
  module: "frontend",
  title: "JavaScript",
  sub: "Language core, async, browser and output puzzles",
  lang: "js",
  intro: "Almost every frontend (and many full-stack) interviews start here. Interviewers check that you know **how the language actually behaves**: types and coercion, scope and closures, `this`, prototypes, the event loop and promises. Then they ask you to write small utilities like debounce or a `Promise.all` polyfill, and to predict output. Read the 15-minute revision first, then switch to **Quiz** mode and answer out loud.",
  quick: [
    "8 types: 7 primitives (`string number bigint boolean undefined null symbol`) + `object`. `typeof null === 'object'` is a historic bug; use `Array.isArray` for arrays.",
    "`===` compares without coercion; `==` coerces first. Only `null == undefined` is a handy `==` case. `NaN` is never equal to itself, so use `Number.isNaN` or `Object.is`.",
    "Falsy values: `false 0 -0 0n '' null undefined NaN`. Everything else, including `[]`, `{}` and `'0'`, is truthy.",
    "`var` is function-scoped and hoisted as `undefined`. `let`/`const` are block-scoped and hoisted but sit in the **TDZ** until their line runs. `const` stops reassignment, not mutation.",
    "A **closure** is a function plus the variables it captured from where it was created. It is used for private state, `once`, memoization, debounce and module patterns.",
    "`this` is decided at **call time**: `new` > `bind/call/apply` > `obj.method()` > default (`undefined` in strict mode). Arrow functions have no own `this`; they use the enclosing one.",
    "Objects inherit through the **prototype chain**. `class` is syntax over prototypes; `extends` links `Child.prototype` to `Parent.prototype`.",
    "Spread and `Object.assign` copy **shallowly**. Use `structuredClone` for deep copies (it keeps Date, Map, Set and cycles, but not functions).",
    "Event loop: run all sync code, then empty **every microtask** (promise callbacks, `await` continuations, `queueMicrotask`), then take **one macrotask** (timer, I/O, event), and repeat.",
    "`Promise.all` fails fast; `allSettled` never rejects; `race` settles with the first to settle; `any` resolves with the first success (`AggregateError` if all fail).",
    "`async` functions always return a promise. `await` pauses only that function. Use `Promise.all` for parallel work, and remember that `forEach` does not wait for async callbacks.",
    "Events go through **capture → target → bubble**. Delegation means one listener on a parent plus `e.target.closest(...)`.",
    "**Debounce** waits until the calls stop (search box). **Throttle** runs at most once per interval (scroll, resize).",
    "ESM (`import/export`) is static, async and live-bound, and allows tree-shaking. CommonJS (`require`) is dynamic, synchronous and copies values.",
    "Use `Map` for any key type, ordered entries and frequent adds and deletes. `WeakMap` uses object keys and does not stop garbage collection. Common memory leaks: forgotten listeners, timers, globals and detached DOM nodes."
  ],
  groups: [
    {
      g: "Foundations",
      items: [
        {
          id: "types", t: "Data types & typeof", level: "basic",
          tldr: "7 primitive types are copied by value, and objects are shared by reference.",
          points: [
            "Primitives: `string`, `number`, `bigint`, `boolean`, `undefined`, `null`, `symbol`. They are **immutable**, so string methods return new strings.",
            "Everything else is an `object`: arrays, functions, dates, maps and class instances. Variables hold a **reference** to the object.",
            "`number` is a 64-bit float. Integers are safe up to `Number.MAX_SAFE_INTEGER` (2^53 − 1). Use `BigInt` (`10n`) beyond that.",
            "`undefined` means “not assigned yet”, while `null` means “intentionally empty”.",
            "Primitives temporarily get wrapper objects when you call methods on them (`'hi'.toUpperCase()`)."
          ],
          table: {
            title: "Checking types correctly",
            head: ["Want to know", "Use", "Why not typeof?"],
            rows: [
              ["Is it an array?", "`Array.isArray(x)`", "`typeof [] === 'object'`"],
              ["Is it null?", "`x === null`", "`typeof null === 'object'`"],
              ["Is it NaN?", "`Number.isNaN(x)`", "Global `isNaN('abc')` is `true` because it coerces"],
              ["Exact built-in type", "`Object.prototype.toString.call(x)`", "Returns `[object Date]`, `[object Map]` and so on"],
              ["Instance of a class", "`x instanceof Cls`", "Checks the prototype chain, not the type"]
            ]
          },
          code: {
            src: `console.log(typeof 42, typeof 10n, typeof 'hi', typeof true);
console.log(typeof undefined, typeof Symbol('id'));
console.log(typeof null);              // historic bug, still 'object'
console.log(typeof {}, typeof [], typeof function () {});
console.log(Array.isArray([]), Number.isNaN(NaN), NaN === NaN);
console.log(0.1 + 0.2 === 0.3, Math.abs(0.1 + 0.2 - 0.3) < Number.EPSILON);`,
            out: `number bigint string boolean
undefined symbol
object
object object function
true true false
false true`
          },
          tips: [
            "`0.1 + 0.2 !== 0.3` because of binary floating point. For money, compare with `Number.EPSILON` or store values in integer cents.",
            "`typeof undeclaredVar` returns `'undefined'` and does not throw, except inside the TDZ of a `let`/`const`."
          ],
          qa: [
            ["What are the data types in JavaScript?", "There are 8 types. Seven are primitives: string, number, bigint, boolean, undefined, null and symbol. The eighth is object, which covers arrays, functions, dates and so on.\nPrimitives are immutable and compared by value. Objects are compared and passed by reference."],
            ["Difference between `null` and `undefined`?", "`undefined` is what JavaScript gives you when nothing has been assigned: an uninitialised variable, a missing property or argument, or a function with no return. `null` is a value you set on purpose to mean “empty”.\n`null == undefined` is true but `null === undefined` is false. `typeof null` is 'object' (a legacy bug), while `typeof undefined` is 'undefined'."],
            ["Is JavaScript pass-by-value or pass-by-reference?", "Always **pass-by-value**. For objects, the value that gets copied is a reference. So a function can mutate the caller's object (`obj.x = 1`), but reassigning the parameter (`obj = {}`) does not affect the caller."],
            ["Why is `0.1 + 0.2 !== 0.3`?", "Numbers are IEEE-754 doubles, and 0.1 and 0.2 have no exact binary form, so the sum is 0.30000000000000004. Compare with a tolerance (`Math.abs(a - b) < Number.EPSILON`) or work in integers (cents)."]
          ]
        },
        {
          id: "coercion", t: "Type coercion & == vs ===", level: "basic",
          tldr: "`==` converts types before comparing and `===` does not. Default to `===`.",
          points: [
            "**Implicit coercion** happens with `+` (string wins), other math operators (convert to number), `==`, and boolean contexts such as `if` and `&&`.",
            "`+` with any string concatenates: `1 + '2'` is `'12'`. `-`, `*` and `/` convert to numbers: `'3' - 1` is `2`.",
            "Objects become primitives through `Symbol.toPrimitive`, then `valueOf`, then `toString`. That is why `[] + {}` is `'[object Object]'`.",
            "`==` rules in short: `null == undefined` and nothing else is equal to them; otherwise both sides are usually converted to numbers.",
            "`Object.is(a, b)` is like `===` except that `NaN` equals `NaN` and `+0` does not equal `-0`."
          ],
          table: {
            title: "Falsy vs truthy surprises",
            head: ["Value", "Boolean", "Note"],
            rows: [
              ["`0`, `-0`, `0n`, `NaN`", "false", "All the numeric zeros and NaN"],
              ["`''` (empty string)", "false", "But `' '` (a space) is true"],
              ["`null`, `undefined`", "false", "Use `??` to default only these two"],
              ["`'0'`, `'false'`", "true", "Non-empty strings are truthy"],
              ["`[]`, `{}`", "true", "Empty objects and arrays are truthy"]
            ]
          },
          code: {
            src: `console.log(1 + '2', '3' - 1, '3' * '4');
console.log(true + 1, [] + [], [] + {});
console.log(null == undefined, null === undefined);
console.log(0 == '', 0 == '0', '' == '0');      // == is not transitive
console.log(NaN == NaN, Object.is(NaN, NaN), Object.is(0, -0));
console.log(Boolean(''), Boolean('0'), Boolean([]), !!null);`,
            out: `12 2 12
2  [object Object]
true false
true true false
false true false
false true true false`
          },
          tips: [
            "`x == null` is a common short way to test for “null or undefined”. Most style guides allow it as the one exception.",
            "Use `Number(str)` for strict conversion (`Number('12px')` is `NaN`) and `parseInt(str, 10)` for lenient parsing (`12`). Always pass the radix."
          ],
          qa: [
            ["Difference between `==` and `===`?", "`===` (strict equality) returns false if the types differ. `==` (loose equality) first converts the operands to a common type following the Abstract Equality algorithm, then compares.\nUse `===` by default. It is predictable and avoids cases like `0 == ''` being true."],
            ["What does `[] == ![]` return and why?", "`true`. `![]` is `false` because arrays are truthy. Then `[] == false`: the boolean becomes `0` and `[]` becomes `''` and then `0`. So `0 == 0` is true."],
            ["What is the difference between `||` and `??`?", "`||` falls back for **any falsy** value (0, '', false, NaN, null, undefined). `??` (nullish coalescing) falls back **only for null or undefined**.\nSo `count || 10` replaces a real 0, but `count ?? 10` keeps it."]
          ]
        },
        {
          id: "scope-hoisting", t: "var / let / const, scope & hoisting", level: "basic",
          tldr: "Declarations are hoisted. `var` starts as `undefined`, while `let`/`const` throw until their line runs (the TDZ).",
          points: [
            "**Scope** decides where a variable is visible: global, function, block (`{}`) for `let`/`const`, and module scope.",
            "JavaScript uses **lexical (static) scope**: where code is written decides what it can see, not where it is called from.",
            "**Hoisting**: in the creation phase, declarations are registered before any code runs. Function declarations are hoisted with their body.",
            "`let`/`const` are hoisted too but stay in the **Temporal Dead Zone** until their declaration executes, so accessing them throws `ReferenceError`.",
            "A `let` in a `for` loop creates a **new binding per iteration**. That is why closures in the loop see 0, 1, 2 instead of 3, 3, 3."
          ],
          table: {
            head: ["", "var", "let", "const"],
            rows: [
              ["Scope", "Function", "Block", "Block"],
              ["Hoisted as", "`undefined`", "TDZ (throws)", "TDZ (throws)"],
              ["Re-declare in same scope", "Yes", "No", "No"],
              ["Re-assign", "Yes", "Yes", "No (but objects can still mutate)"],
              ["Creates `window` property (global)", "Yes", "No", "No"]
            ]
          },
          code: {
            src: `console.log(a);               // hoisted, starts as undefined
var a = 1;

try { console.log(b); } catch (e) { console.log(e.name); }   // TDZ
let b = 2;

console.log(greet());         // function declarations are fully hoisted
function greet() { return 'hi'; }

const out = [];
for (var i = 0; i < 3; i++) setTimeout(() => out.push(i));   // one shared i
for (let j = 0; j < 3; j++) setTimeout(() => out.push(j));   // new j each loop
setTimeout(() => console.log(out.join(' ')));`,
            out: `undefined
ReferenceError
hi
3 3 3 0 1 2`
          },
          tips: [
            "Function **expressions** and arrow functions follow their variable's rules. `const f = () => {}` called before its line throws.",
            "Prefer `const`, use `let` when you must reassign, and avoid `var` in modern code."
          ],
          qa: [
            ["What is hoisting?", "Before running a scope, the engine creates bindings for all its declarations. `var` bindings start as `undefined`, function declarations get their whole function, and `let`/`const`/`class` exist but are uninitialised (TDZ). It looks like declarations “move to the top”, but nothing physically moves."],
            ["What is the Temporal Dead Zone?", "The period between entering a scope and the line where a `let`, `const` or `class` is declared. Reading or writing the variable there throws `ReferenceError`. It catches bugs that `var`'s silent `undefined` would hide."],
            ["Why does a `var` loop with `setTimeout` print 3, 3, 3?", "`var` creates one function-scoped `i` that all callbacks share. By the time the timers fire the loop has finished, so `i` is 3.\nFixes: use `let` (a new binding per iteration), wrap the body in an IIFE that receives `i`, or pass `i` as the third argument of `setTimeout`."],
            ["Can you change a `const` object?", "Yes. `const` only prevents **reassigning the variable**. The object it points to can still be mutated. Use `Object.freeze` for shallow immutability."]
          ]
        },
        {
          id: "functions", t: "Functions: declarations, arrows, IIFE & HOFs", level: "basic",
          tldr: "Functions are values: you can store them, pass them in and return them. Arrow functions are short and have no own `this`.",
          points: [
            "Functions are **first-class**: assign them, pass them as arguments, return them and add properties to them.",
            "A **higher-order function** takes or returns a function. Examples are `map`, `filter`, `setTimeout` and `debounce`.",
            "Default parameters (`b = 10`), rest (`...args`) and spread (`f(...arr)`) replaced the old `arguments` object.",
            "An **IIFE** `(function(){ ... })()` runs immediately and creates a private scope. It was the module pattern before ES modules.",
            "A **pure function** returns the same output for the same input and has no side effects, which makes it easy to test and memoize."
          ],
          table: {
            title: "Regular function vs arrow function",
            head: ["Feature", "function", "Arrow =>"],
            rows: [
              ["Own `this`", "Yes, set by the call", "No, uses the enclosing `this`"],
              ["`arguments` object", "Yes", "No (use `...args`)"],
              ["Usable with `new`", "Yes", "No (TypeError)"],
              ["`prototype` property", "Yes", "No"],
              ["Hoisted (declaration)", "Yes", "No (it is a variable)"],
              ["Best for", "Methods, constructors", "Callbacks, short helpers"]
            ]
          },
          code: {
            src: `function add(a, b = 10) { return a + b; }
const mul = function (a, b) { return a * b; };
const square = x => x * x;
const sum = (...nums) => nums.reduce((t, n) => t + n, 0);   // rest collects
console.log(add(5), mul(2, 3), square(4), sum(...[1, 2, 3])); // spread expands

const twice = fn => x => fn(fn(x));        // higher-order function
console.log(twice(square)(3));

const counter = (function () { let c = 0; return () => ++c; })();   // IIFE
counter();
console.log(counter());

console.log(add.length, sum.length);       // params before defaults/rest`,
            out: `15 6 16 6
81
2
1 0`
          },
          tips: [
            "Don't use arrow functions as object methods that need `this`, or as DOM handlers where you need `this === element`.",
            "A function's `.length` counts only the parameters **before** the first default or rest parameter."
          ],
          qa: [
            ["What is a first-class function and a higher-order function?", "First-class means functions are ordinary values: you can store, pass and return them. A higher-order function is one that takes a function as an argument and/or returns a function, like `map` or `debounce`."],
            ["Function declaration vs function expression?", "A declaration (`function f(){}`) is hoisted with its body, so you can call it before its line. An expression (`const f = function(){}`) is created when that line runs, and calling it earlier fails (TDZ for const/let, or `undefined` is not a function for var)."],
            ["When should you NOT use an arrow function?", "As object methods or prototype methods that rely on `this`, as constructors (they cannot be used with `new`), when you need `arguments`, and as event handlers where you want `this` to be the element."]
          ]
        },
        {
          id: "modern-syntax", t: "Modern syntax: destructuring, spread, ?. and ??", level: "basic",
          tldr: "Since ES6, JavaScript has short syntax for pulling values out, copying and safely reading data.",
          points: [
            "**Destructuring** pulls values out of objects and arrays, with defaults, renaming (`{ a: alias }`), nesting and rest (`...others`).",
            "**Spread** `...` copies arrays and objects (shallowly) or expands an iterable into arguments. **Rest** collects the remaining items into an array or object.",
            "**Optional chaining** `a?.b?.c` and `fn?.()` stop and return `undefined` when the value on the left is null or undefined.",
            "**Nullish coalescing** `??` gives a default only for null or undefined. Logical assignment operators: `a ||= b`, `a &&= b`, `a ??= b`.",
            "Template literals support interpolation, multi-line strings and **tagged templates** (styled-components, `String.raw`)."
          ],
          code: {
            src: `const user = { name: 'Asha', address: { city: 'Pune' }, skills: ['js', 'react'] };

const { name, address: { city }, age = 25 } = user;
const [first, ...others] = user.skills;
console.log(name, city, age, first, others);

const updated = { ...user, name: 'Ravi' };          // shallow copy + override
console.log(updated.name, user.name, updated.address === user.address);

console.log(user.company?.name, user.getId?.());    // optional chaining
console.log(0 || 'default', 0 ?? 'default', null ?? 'default');

const key = 'role';
console.log({ [key]: 'admin', name });              // computed key + shorthand
console.log(\`\${name} lives in \${city}\`);`,
            out: `Asha Pune 25 js [ 'react' ]
Ravi Asha true
undefined undefined
default 0 default
{ role: 'admin', name: 'Asha' }
Asha lives in Pune`
          },
          tips: [
            "Destructuring `null` or `undefined` throws. Guard with a default such as `function f({ a } = {}) {}`.",
            "Spread copies only one level deep. In the snippet, `updated.address === user.address` is still `true`."
          ],
          qa: [
            ["Difference between spread and rest?", "They use the same `...` syntax but do opposite jobs. **Spread** expands an iterable or object into elements or properties (`f(...arr)`, `{...obj}`). **Rest** collects many values into one array or object (`function f(...args)`, `const {a, ...rest} = obj`). Rest must come last."],
            ["How do you swap two variables without a temp?", "Use array destructuring: `[a, b] = [b, a];`"],
            ["What does optional chaining return when the chain breaks?", "`undefined`, and it short-circuits: nothing further to the right of `?.` is evaluated, including function calls in that chain."]
          ]
        },
        {
          id: "array-methods", t: "Array & object methods", level: "basic",
          tldr: "Use `map`, `filter` and `reduce` to transform data. Know which methods mutate the original.",
          points: [
            "`map` transforms every item, `filter` keeps some, and `reduce` folds everything into one value (sum, group-by, an object).",
            "`find`/`findIndex` return the first match, `some` and `every` short-circuit, and `includes` uses SameValueZero (so it finds `NaN`).",
            "`sort()` converts items to **strings** by default, so always pass a comparator for numbers: `(a, b) => a - b`.",
            "Objects: `Object.keys / values / entries / fromEntries`, `Object.assign`, `Object.freeze`, `hasOwn`.",
            "ES2023 added non-mutating copies: `toSorted`, `toReversed`, `toSpliced` and `with(index, value)`."
          ],
          table: {
            title: "Mutating vs non-mutating",
            head: ["Mutates the original", "Returns a new array"],
            rows: [
              ["`push pop shift unshift`", "`concat`, spread `[...a, x]`"],
              ["`splice`", "`slice`, `toSpliced`"],
              ["`sort`, `reverse`", "`toSorted`, `toReversed`"],
              ["`fill`, `copyWithin`", "`map`, `filter`, `flat`, `with`"]
            ]
          },
          code: {
            src: `const orders = [
  { id: 1, user: 'a', total: 250, paid: true },
  { id: 2, user: 'b', total: 120, paid: false },
  { id: 3, user: 'a', total: 80, paid: true },
];
const paidTotal = orders.filter(o => o.paid).map(o => o.total).reduce((s, t) => s + t, 0);
console.log(paidTotal);

const byUser = orders.reduce((acc, o) => {
  (acc[o.user] ||= []).push(o.id);       // group by user
  return acc;
}, {});
console.log(byUser);

console.log(orders.find(o => o.total > 100).id, orders.findIndex(o => !o.paid));
console.log(orders.some(o => !o.paid), orders.every(o => o.total > 50));
console.log([3, 1, 10, 2].sort(), [3, 1, 10, 2].sort((x, y) => x - y));
console.log([1, [2, [3, [4]]]].flat(Infinity), Object.entries({ a: 1, b: 2 }));`,
            out: `330
{ a: [ 1, 3 ], b: [ 2 ] }
1 1
true true
[ 1, 10, 2, 3 ] [ 1, 2, 3, 10 ]
[ 1, 2, 3, 4 ] [ [ 'a', 1 ], [ 'b', 2 ] ]`
          },
          tips: [
            "`forEach` cannot be stopped with `break` and ignores returned promises. Use `for...of`, `some` or `find` when you need to exit early.",
            "`reduce` on an empty array with no initial value throws a TypeError, so always pass the initial value."
          ],
          qa: [
            ["Difference between `map` and `forEach`?", "`map` returns a **new array** of the callback results and can be chained. `forEach` returns `undefined` and is only for side effects. Neither mutates the array by itself."],
            ["Difference between `slice` and `splice`?", "`slice(start, end)` returns a shallow copy of a part of the array and does not change the original. `splice(start, deleteCount, ...items)` **mutates** the array by removing or inserting items, and returns the removed ones."],
            ["How do you remove duplicates from an array?", "Use `[...new Set(arr)]` for primitives. For objects by a key, use `filter` plus a `Set` of seen keys, or `[...new Map(arr.map(o => [o.id, o])).values()]`."],
            ["Why does `[1, 10, 2].sort()` give `[1, 10, 2]`?", "Without a comparator, `sort` converts items to strings and compares UTF-16 code units, so '10' comes before '2'. Use `sort((a, b) => a - b)` for numbers."]
          ]
        }
      ]
    },
    {
      g: "Core concepts",
      items: [
        {
          id: "closures", t: "Closures", level: "mid",
          tldr: "A function keeps access to the variables of the scope where it was created, even after that scope has finished.",
          points: [
            "Every function stores a hidden link to its **lexical environment**. When it runs later, it looks up variables through that chain.",
            "The captured variables are **live bindings**, not copies. If the variable changes, the closure sees the new value.",
            "Uses: **data privacy** (module pattern), factories, `once`, memoization, debounce/throttle, partial application, and React hooks' stale closures.",
            "Each call to the outer function creates a **new** environment, so two counters do not share state.",
            "Closures keep captured objects alive. Capturing big data in long-lived callbacks can cause memory leaks."
          ],
          code: {
            src: `function makeCounter() {
  let count = 0;                        // private: only the returned functions see it
  return { inc: () => ++count, get: () => count };
}
const c1 = makeCounter(), c2 = makeCounter();
c1.inc(); c1.inc(); c2.inc();
console.log(c1.get(), c2.get());

function once(fn) {                     // classic closure utility
  let done = false, result;
  return (...args) => (done ? result : ((done = true), (result = fn(...args))));
}
const init = once(() => { console.log('init ran'); return 42; });
console.log(init(), init());`,
            out: `2 1
init ran
42 42`
          },
          tips: [
            "**Stale closure** in React: a `useEffect` or `setInterval` callback captured old state. Fix it with dependencies, a functional update `setX(x => x + 1)` or a ref."
          ],
          qa: [
            ["What is a closure? Give a real use case.", "A closure is a function together with the variables from the scope where it was defined, which stay reachable after the outer function returns.\nUse cases: private state (`makeCounter`), `once`, memoize caches, debounce timers, and configuring functions in advance (`makeMultiplier(2)`)."],
            ["How would you create private variables in JavaScript?", "Use a closure: variables declared inside a factory function are reachable only by the returned functions. Modern alternatives are class **#private fields** and module-scoped variables that are not exported."],
            ["Do closures copy variables?", "No. They keep a reference to the binding itself. If the outer variable changes, every closure that captured it sees the change. That is why the `var` loop prints 3, 3, 3."]
          ],
          hood: {
            impl: "Each function call creates an **Environment Record**. A function object stores `[[Environment]]`, a pointer to the record where it was defined.",
            diagram: `makeCounter() call #1           makeCounter() call #2
┌─────────────────────┐         ┌─────────────────────┐
│ Env: { count: 2 }   │         │ Env: { count: 1 }   │
└─────────▲───────────┘         └─────────▲───────────┘
          │ [[Environment]]                │
   inc() / get() of c1              inc() / get() of c2
          │                                │
          └──────────► Global Env ◄────────┘
Variable lookup: own scope → [[Environment]] → … → global → ReferenceError`,
            points: [
              "Engines like V8 keep only the variables that inner functions actually use, in a heap-allocated **Context**, so unused locals can still be collected.",
              "When the last function referencing an environment becomes unreachable, the environment is garbage-collected."
            ]
          }
        },
        {
          id: "this-keyword", t: "this keyword, call / apply / bind", level: "mid",
          tldr: "For normal functions, `this` depends on **how the function is called**. Arrow functions take it from the surrounding code.",
          points: [
            "**Default binding**: a plain call `f()` gives `undefined` in strict mode or modules, and `globalThis` in sloppy mode.",
            "**Implicit binding**: `obj.f()` sets `this` to `obj`. Pulling the method out (`const g = obj.f`) loses it.",
            "**Explicit binding**: `f.call(ctx, a, b)`, `f.apply(ctx, [a, b])`, or `f.bind(ctx)`, which returns a new permanently bound function.",
            "**new binding**: `new F()` creates a fresh object and sets `this` to it.",
            "**Arrow functions** ignore all of these rules and use the enclosing `this`. Class field arrows like `tick = () => {}` auto-bind to the instance."
          ],
          table: {
            title: "Precedence (highest first)",
            head: ["Call style", "this =", "Example"],
            rows: [
              ["`new`", "new object", "`new User()`"],
              ["`bind` / `call` / `apply`", "given object", "`f.call(ctx)`"],
              ["method call", "object before the dot", "`user.greet()`"],
              ["plain call", "`undefined` (strict) / `globalThis`", "`greet()`"],
              ["arrow function", "the enclosing `this` (cannot change)", "`() => this`"]
            ]
          },
          code: {
            src: `'use strict';
const user = {
  name: 'Asha',
  regular() { return this.name; },
  later() { return [1].map(() => this.name)[0]; },   // arrow uses method's this
};
console.log(user.regular(), user.later());

const detached = user.regular;
try { detached(); } catch (e) { console.log('TypeError:', e instanceof TypeError); }

function intro(greeting, mark) { return greeting + ', ' + this.name + mark; }
const ravi = { name: 'Ravi' };
console.log(intro.call(ravi, 'Hi', '!'));
console.log(intro.apply(ravi, ['Hello', '?']));
const bound = intro.bind(ravi, 'Hey');
console.log(bound('.'), bound.call({ name: 'X' }, '.'));   // bind wins over call

class Timer { s = 0; tick = () => ++this.s; }               // auto-bound field
const { tick } = new Timer();
console.log(tick(), tick());`,
            out: `Asha Asha
TypeError: true
Hi, Ravi!
Hello, Ravi?
Hey, Ravi. Hey, Ravi.
1 2`
          },
          tips: [
            "Passing `obj.method` as a callback (`setTimeout(obj.method)`, `onClick={this.handle}`) loses `this`. Bind it, wrap it in an arrow or use a class field arrow.",
            "A bound function cannot be re-bound. Only `new` can override `bind`'s `this`."
          ],
          qa: [
            ["Explain `call`, `apply` and `bind`.", "All three set `this` explicitly. `call(ctx, a, b)` invokes immediately with arguments listed one by one. `apply(ctx, [a, b])` invokes immediately with an array of arguments. `bind(ctx, a)` does **not** invoke. It returns a new function with `this` (and optionally leading arguments) fixed permanently."],
            ["What is `this` inside an arrow function?", "Arrow functions have no own `this`. They use the `this` of the enclosing scope at definition time, and `call`, `apply` and `bind` cannot change it."],
            ["Why does a method lose `this` when passed as a callback?", "`this` is set at call time by the expression before the dot. `setTimeout(user.greet)` passes only the function, and it is later called plainly, so `this` is undefined in strict mode. Use `user.greet.bind(user)` or `() => user.greet()`."]
          ],
          hood: {
            impl: "The spec stores `this` in the function's **Environment Record**: `[[ThisValue]]` for normal functions and `[[ThisBindingStatus]] = lexical` for arrows.",
            points: [
              "On each call, the engine computes the `this` value from the call expression's **Reference** (base object plus property name). That is why `obj.f()` and `(0, obj.f)()` differ.",
              "`bind` creates a **bound function exotic object** with `[[BoundTargetFunction]]`, `[[BoundThis]]` and `[[BoundArguments]]` slots.",
              "Arrow functions look up `this` through the scope chain like any other variable."
            ]
          }
        },
        {
          id: "prototypes", t: "Prototypes, inheritance & classes", level: "mid",
          tldr: "Objects delegate missing properties to their prototype. `class` is cleaner syntax over the same mechanism.",
          points: [
            "Every object has a hidden `[[Prototype]]` link. You read it with `Object.getPrototypeOf(obj)`; `__proto__` is legacy.",
            "Property lookup walks the **prototype chain** until it finds the property or reaches `null`. Writes always go to the object itself.",
            "Functions have a `.prototype` object. `new F()` creates an object whose `[[Prototype]]` is `F.prototype`.",
            "`class` adds `extends`/`super`, static members, getters and setters, and `#private` fields. Class bodies are strict mode, and classes are not hoisted for use (TDZ).",
            "Put methods on the prototype so all instances share one copy. Put data on the instance."
          ],
          code: {
            src: `function Animal(name) { this.name = name; }
Animal.prototype.speak = function () { return this.name + ' makes a sound'; };

const a = new Animal('Rex');
console.log(a.speak(), Object.getPrototypeOf(a) === Animal.prototype);
console.log(a.hasOwnProperty('name'), a.hasOwnProperty('speak'));

class Dog extends Animal {
  #tricks = 0;                                   // truly private field
  speak() { return super.speak() + ' (woof)'; }
  learn() { return ++this.#tricks; }
  static create(n) { return new Dog(n); }
}
const d = Dog.create('Bo');
d.learn();
console.log(d.speak(), d.learn(), d instanceof Animal);
console.log(typeof Dog, Object.getPrototypeOf(Dog.prototype) === Animal.prototype);

const base = { greet() { return 'hi ' + this.n; } };
const obj = Object.create(base, { n: { value: 'Z', enumerable: true } });
console.log(obj.greet(), Object.keys(obj));`,
            out: `Rex makes a sound true
true false
Bo makes a sound (woof) 2 true
function true
hi Z [ 'n' ]`
          },
          tips: [
            "Never extend built-in prototypes (`Array.prototype.x = ...`) in app code. It can clash with future standards (the `smoosh` / `flatten` story).",
            "`for...in` also iterates over **inherited** enumerable properties. Prefer `Object.keys` or `for...of` on `Object.entries`."
          ],
          qa: [
            ["What is prototypal inheritance?", "Objects inherit directly from other objects. When a property is missing on an object, JavaScript looks it up on its `[[Prototype]]`, then on that object's prototype, and so on up to `null`. Classes and constructor functions are just convenient ways to set up these links."],
            ["Difference between `__proto__` and `prototype`?", "`prototype` is a property of **functions** (constructors). It becomes the prototype of instances created with `new`. `__proto__` (or `Object.getPrototypeOf`) is an **object's** actual link to its prototype. So `new F().__proto__ === F.prototype`."],
            ["What does the `new` keyword do?", "1) Creates an empty object. 2) Sets its `[[Prototype]]` to `F.prototype`. 3) Calls `F` with `this` set to that object. 4) Returns the object, unless `F` explicitly returns a different **object**."],
            ["Are JavaScript classes real classes?", "They are mostly syntax over prototypes, with real differences: they must be called with `new`, their bodies run in strict mode, they are in the TDZ before their declaration, and they support `#private` fields that no prototype trick can reproduce."]
          ],
          hood: {
            impl: "A property read `d.speak` runs the internal `[[Get]]`, which walks `[[Prototype]]` links. V8 speeds this up with hidden classes and inline caches.",
            diagram: `d ──[[Prototype]]──► Dog.prototype ──► Animal.prototype ──► Object.prototype ──► null
{ name:'Bo', #tricks }   { speak, learn }     { speak }            { toString, hasOwnProperty, … }

Dog ──[[Prototype]]──► Animal      (so static methods are inherited too)`,
            points: [
              "`d.speak()` finds `speak` on `Dog.prototype` first, which is shadowing. `super.speak()` uses the method's `[[HomeObject]]` to jump to `Animal.prototype`.",
              "Changing an object's prototype at runtime (`Object.setPrototypeOf`) breaks engine optimisations, so avoid it in hot code."
            ]
          }
        },
        {
          id: "copying", t: "Shallow vs deep copy & immutability", level: "mid",
          tldr: "Spread and `Object.assign` copy one level. `structuredClone` copies deeply. `freeze` is shallow.",
          points: [
            "A **shallow copy** creates a new top-level object, but nested objects are still **shared** with the original.",
            "A **deep copy** recursively copies nested objects so that changes do not leak back to the original.",
            "`JSON.parse(JSON.stringify(x))` is a quick deep copy but **loses** `undefined`, functions, `Date` (becomes a string), `Map`/`Set`, `Infinity`/`NaN`, and throws on cycles.",
            "`structuredClone(x)` (in browsers and Node 17+) handles Date, Map, Set, RegExp, typed arrays and **circular references**. It throws for functions and DOM nodes, and drops class prototypes.",
            "`Object.freeze` blocks adding, removing and changing properties **one level deep**. `Object.seal` allows changes but blocks adding and removing."
          ],
          table: {
            head: ["Technique", "Depth", "Keeps Date/Map?", "Cycles?"],
            rows: [
              ["`{...obj}`, `Object.assign`", "Shallow", "References only", "—"],
              ["`JSON.parse(JSON.stringify())`", "Deep", "No", "Throws"],
              ["`structuredClone()`", "Deep", "Yes", "Yes"],
              ["`_.cloneDeep` (lodash)", "Deep", "Yes", "Yes"]
            ]
          },
          code: {
            src: `const original = { name: 'Asha', tags: ['js'], meta: { joined: new Date(0) } };

const shallow = { ...original };
shallow.tags.push('ts');                  // shared nested array!
console.log(original.tags);

const viaJson = JSON.parse(JSON.stringify(original));
console.log(typeof viaJson.meta.joined);  // Date became a string

const deep = structuredClone(original);
deep.tags.push('go');
console.log(original.tags.length, deep.tags.length, deep.meta.joined instanceof Date);

const frozen = Object.freeze({ a: 1, inner: { b: 1 } });
frozen.a = 99; frozen.inner.b = 2;        // first is ignored, second works (shallow)
console.log(frozen.a, frozen.inner.b);`,
            out: `[ 'js', 'ts' ]
string
2 3 true
1 2`
          },
          tips: [
            "In strict mode, writing to a frozen property **throws** a TypeError instead of silently failing.",
            "React and Redux rely on immutability: create new objects on update (`{...state, x}`), never mutate, so reference checks detect changes."
          ],
          qa: [
            ["Shallow copy vs deep copy?", "A shallow copy duplicates only the top level, so nested objects stay shared and mutating them affects both. A deep copy duplicates every level, so the two are fully independent."],
            ["How do you deep clone an object?", "Use `structuredClone(obj)` in modern browsers and Node 17+. The JSON trick works for plain JSON data only. A custom recursive clone with a `WeakMap` handles cycles. Libraries like lodash's `cloneDeep` also work."],
            ["Write a simple deep clone function.", "`function clone(v, seen = new WeakMap()) { if (v === null || typeof v !== 'object') return v; if (seen.has(v)) return seen.get(v); const out = Array.isArray(v) ? [] : Object.create(Object.getPrototypeOf(v)); seen.set(v, out); for (const k of Reflect.ownKeys(v)) out[k] = clone(v[k], seen); return out; }`\nMention that Date, Map and Set need special cases."]
          ]
        }
      ]
    },
    {
      g: "Async JavaScript",
      items: [
        {
          id: "event-loop", t: "Event loop: call stack, microtasks & macrotasks", level: "mid",
          tldr: "Run the sync code, drain **all** microtasks, run **one** macrotask, and repeat. That is why promises beat `setTimeout(0)`.",
          points: [
            "JavaScript runs on **one thread** with one **call stack**. Slow work (timers, network, I/O) is handed to the host (browser APIs or Node's libuv), which queues a callback when it is done.",
            "**Macrotasks (tasks)**: `setTimeout`, `setInterval`, I/O, UI events, `MessageChannel`, and in Node `setImmediate`.",
            "**Microtasks**: promise `then`/`catch`/`finally`, code after `await`, `queueMicrotask`, `MutationObserver`. In Node, `process.nextTick` runs even before promise microtasks.",
            "After each macrotask, the engine empties the **whole** microtask queue (including microtasks added meanwhile) before rendering or taking the next task.",
            "Browsers may render (rAF, then style, layout and paint) between tasks. A long sync loop or endless microtasks **freeze the UI**."
          ],
          code: {
            src: `console.log('script start');
setTimeout(() => console.log('setTimeout (macrotask)'), 0);
Promise.resolve().then(() => console.log('promise.then (microtask)'));
queueMicrotask(() => console.log('queueMicrotask (microtask)'));
(async () => {
  console.log('async body runs synchronously');
  await null;
  console.log('after await (microtask)');
})();
console.log('script end');`,
            out: `script start
async body runs synchronously
script end
promise.then (microtask)
queueMicrotask (microtask)
after await (microtask)
setTimeout (macrotask)`
          },
          tips: [
            "`setTimeout(fn, 0)` really means “at least 0 ms, after the current task and all microtasks”. Nested timers are clamped to ≥4 ms.",
            "Split heavy work with `setTimeout` chunks, `requestIdleCallback`, `scheduler.yield()` or a **Web Worker** to keep the page responsive."
          ],
          qa: [
            ["Explain the event loop.", "JavaScript has one call stack. Sync code runs to completion. Async APIs (timers, fetch, events) are handled by the environment, and their callbacks go into queues. When the stack is empty, the loop first runs **all microtasks** (promise callbacks), then picks **one macrotask** (a timer or event callback), runs it, drains microtasks again, maybe renders, and repeats."],
            ["Microtask vs macrotask: which runs first?", "Microtasks. After the current script or task finishes, the entire microtask queue is emptied before the next macrotask. So `Promise.resolve().then(a)` runs before `setTimeout(b, 0)` even if the timer was scheduled first."],
            ["Is JavaScript single-threaded? How does async work then?", "The language runtime executes your code on one thread. Concurrency comes from the host: the browser or Node does I/O and timers in the background (other threads or the OS) and only queues your callback when it is ready. Web Workers and worker_threads give true parallel JavaScript, each with its own event loop."],
            ["What is `process.nextTick` vs `setImmediate` in Node?", "`process.nextTick` callbacks run right after the current operation, before promise microtasks and before the event loop continues. `setImmediate` runs in the **check** phase of the next loop iteration, after I/O polling. Recursive `nextTick` calls can starve I/O."]
          ],
          hood: {
            impl: "The browser follows the HTML spec event-loop processing model. Node uses **libuv** with phases: timers → pending callbacks → poll (I/O) → check (`setImmediate`) → close.",
            diagram: `            ┌───────────────────────────┐
  sync code │        CALL STACK         │◄── one frame at a time
            └────────────┬──────────────┘
                         │ stack empty?
                         ▼
        ┌──────────────────────────────────┐
        │ 1. drain ALL microtasks          │  then / await / queueMicrotask
        │    (new ones run in same pass)   │
        └────────────────┬─────────────────┘
                         ▼
        ┌──────────────────────────────────┐
        │ 2. maybe render (rAF → paint)    │  ~every 16.7 ms at 60 Hz
        └────────────────┬─────────────────┘
                         ▼
        ┌──────────────────────────────────┐
        │ 3. take ONE macrotask            │  timers · I/O · events
        └────────────────┴─────────► repeat`,
            points: [
              "A promise resolved with another promise or a thenable takes **extra microtask ticks** to adopt its state. This explains some surprising ordering puzzles.",
              "`await x` is roughly `Promise.resolve(x).then(rest of the function)`. Since ES2019 it costs a single tick when `x` is a native promise."
            ]
          }
        },
        {
          id: "promises", t: "Promises & combinators", level: "mid",
          tldr: "A promise is a placeholder for a future value. It is pending, then fulfilled or rejected, and it settles only once.",
          points: [
            "States: **pending → fulfilled | rejected**. Once settled, the state never changes, and extra `resolve`/`reject` calls are ignored.",
            "`then` always returns a **new promise**. Returning a value passes it down the chain, returning a promise waits for it, and throwing makes the next promise reject.",
            "`catch(fn)` is `then(undefined, fn)` and **recovers** the chain unless it re-throws. `finally` gets no argument and passes the value through.",
            "The executor `new Promise((resolve, reject) => ...)` runs **synchronously**. Only the callbacks are async.",
            "Always handle rejections. An unhandled rejection logs a warning in browsers and **crashes Node 15+** by default."
          ],
          table: {
            title: "Combinators",
            head: ["Method", "Resolves when", "Rejects when", "Use for"],
            rows: [
              ["`Promise.all`", "all fulfil (values in input order)", "the first rejection (fail-fast)", "parallel requests that all must succeed"],
              ["`Promise.allSettled`", "all settle (never rejects)", "—", "a batch where partial failure is OK"],
              ["`Promise.race`", "the first to settle fulfils", "the first to settle rejects", "timeouts"],
              ["`Promise.any`", "the first fulfilment", "all reject → `AggregateError`", "fastest mirror or CDN"]
            ]
          },
          code: {
            src: `const wait = (ms, v, fail) =>
  new Promise((res, rej) => setTimeout(() => (fail ? rej(new Error(v)) : res(v)), ms));

(async () => {
  const v = await Promise.resolve(1)
    .then(n => n * 2)
    .then(n => { throw new Error('failed at ' + n); })
    .catch(e => e.message)                       // recover: catch returns a value
    .finally(() => console.log('finally runs, gets no value'));
  console.log(v);

  console.log(await Promise.all([wait(30, 'a'), wait(10, 'b')]));
  try { await Promise.all([wait(10, 'ok'), wait(5, 'boom', true)]); }
  catch (e) { console.log('all rejected:', e.message); }

  const settled = await Promise.allSettled([wait(5, 'ok'), wait(5, 'bad', true)]);
  console.log(settled.map(r => r.status + ':' + (r.value ?? r.reason.message)));

  console.log(await Promise.race([wait(20, 'slow'), wait(5, 'fast')]));
  console.log(await Promise.any([wait(5, 'x', true), wait(15, 'first success')]));
  try { await Promise.any([wait(1, 'e1', true)]); }
  catch (e) { console.log(e.constructor.name, e.errors.length); }
})();`,
            out: `finally runs, gets no value
failed at 2
[ 'a', 'b' ]
all rejected: boom
[ 'fulfilled:ok', 'rejected:bad' ]
fast
first success
AggregateError 1`
          },
          tips: [
            "`Promise.all` does **not cancel** the other promises when one fails. They keep running. Use `AbortController` to really cancel fetches.",
            "Timeout pattern: `Promise.race([fetch(url), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 5000))])`."
          ],
          qa: [
            ["What is a promise and what are its states?", "An object representing the eventual result of an async operation. It starts **pending**, then becomes **fulfilled** with a value or **rejected** with a reason, exactly once. Consumers attach callbacks with `then`, `catch` and `finally`, which always run asynchronously as microtasks."],
            ["`Promise.all` vs `allSettled` vs `race` vs `any`?", "`all` resolves with every value in order and rejects on the first failure. `allSettled` waits for all and returns `{status, value | reason}` objects without rejecting. `race` mirrors whichever settles first, success or failure. `any` resolves with the first success and rejects with `AggregateError` only if all fail."],
            ["What is callback hell and how do promises fix it?", "Deeply nested callbacks for sequential async steps, each with its own error handling, form a “pyramid of doom”. Promises flatten it into a chain with one `catch` for all errors, and `async/await` makes it read like sync code."],
            ["Convert a callback API into a promise (promisify).", "`const promisify = fn => (...args) => new Promise((res, rej) => fn(...args, (err, data) => err ? rej(err) : res(data)));`\nNode ships `util.promisify`, and most core modules have `/promises` versions."]
          ]
        },
        {
          id: "async-await", t: "async / await & error handling", level: "mid",
          tldr: "`await` pauses the async function, not the thread. Run independent awaits in parallel with `Promise.all`.",
          points: [
            "An `async` function **always returns a promise**. A `return v` resolves it and a `throw` rejects it.",
            "`await` unwraps a promise. The rest of the function continues later as a microtask, and other code runs meanwhile.",
            "Handle errors with `try/catch/finally` around awaits, or attach `.catch` to the returned promise.",
            "**Sequential vs parallel**: `await a(); await b();` takes the sum of both times. `await Promise.all([a(), b()])` takes the max.",
            "Top-level `await` works in ES modules (and Node `.mjs`). `for await...of` consumes async iterables (streams, paginated APIs)."
          ],
          code: {
            src: `const fetchUser = id => new Promise(r => setTimeout(() => r({ id }), 50));
const time = async (label, fn) => {
  const t = Date.now(); await fn();
  console.log(label, Date.now() - t >= 90 ? '~100ms' : '~50ms');
};

(async () => {
  await time('sequential:', async () => { await fetchUser(1); await fetchUser(2); });
  await time('parallel:', () => Promise.all([fetchUser(1), fetchUser(2)]));

  async function risky() { throw new Error('nope'); }
  const p = risky();
  console.log(p instanceof Promise);              // async always returns a promise
  try { await p; } catch (e) { console.log('caught:', e.message); }

  let done = 0;
  [1, 2, 3].forEach(async id => { await fetchUser(id); done++; });
  console.log('forEach did not wait, done =', done);
  const users = await Promise.all([1, 2, 3].map(fetchUser));
  console.log('map + Promise.all:', users.map(u => u.id));
})();`,
            out: `sequential: ~100ms
parallel: ~50ms
true
caught: nope
forEach did not wait, done = 0
map + Promise.all: [ 1, 2, 3 ]`
          },
          tips: [
            "Use `for...of` with `await` when order matters or for rate-limiting. Use `Promise.all(arr.map(...))` for parallel work. Never use `forEach` with async callbacks.",
            "`return await` inside `try` matters: without the `await`, a rejection escapes your `catch`."
          ],
          qa: [
            ["How do async/await and promises relate?", "`async/await` is syntax over promises. An async function returns a promise, and `await` subscribes to a promise and resumes the function in a microtask when it settles. You can mix them freely."],
            ["How do you run multiple awaits in parallel?", "Start all the promises first, then await them together: `const [u, p] = await Promise.all([getUser(), getPosts()]);`. Use `allSettled` if partial failure is acceptable."],
            ["Why doesn't `forEach` work with `await`?", "`forEach` calls the async callback and throws away the returned promise, so it never waits. The loop finishes immediately and errors become unhandled rejections. Use `for...of` for sequential work or `Promise.all` with `map` for parallel work."]
          ]
        }
      ]
    },
    {
      g: "Browser & modules",
      items: [
        {
          id: "dom-events", t: "DOM events: bubbling, capturing & delegation", level: "mid",
          tldr: "Events travel down (capture), hit the target, then bubble up. Listen once on a parent and use `closest()`.",
          points: [
            "Three phases: **capture** (window → target), **target**, **bubble** (target → window). Listeners run in the bubble phase by default. Pass `{ capture: true }` for the capture phase.",
            "`e.target` is the element that was actually clicked. `e.currentTarget` is the element whose listener is running.",
            "**Event delegation**: one listener on a container handles events for many (even future) children. It uses less memory and works for dynamic lists.",
            "`preventDefault()` cancels the browser's default action (link navigation, form submit). `stopPropagation()` stops the event travelling further.",
            "Listener options: `{ once: true }` auto-removes the listener, `{ passive: true }` promises no `preventDefault` (smooth scrolling), and `{ signal }` removes it via `AbortController`."
          ],
          table: {
            head: ["Method", "Stops default action?", "Stops other elements?", "Stops other listeners on the same element?"],
            rows: [
              ["`preventDefault()`", "Yes", "No", "No"],
              ["`stopPropagation()`", "No", "Yes", "No"],
              ["`stopImmediatePropagation()`", "No", "Yes", "Yes"]
            ]
          },
          code: {
            title: "JavaScript (browser)",
            src: `// Delegation: one listener handles every current and future delete button
document.querySelector('#todo-list').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-action="delete"]');
  if (!btn) return;                       // the click wasn't on a delete button
  btn.closest('li').remove();
});

// Order when clicking the child: parent capture → child → parent bubble
parent.addEventListener('click', () => console.log('parent capture'), { capture: true });
child.addEventListener('click', () => console.log('child'));
parent.addEventListener('click', () => console.log('parent bubble'));

// Clean-up made easy
const controller = new AbortController();
window.addEventListener('resize', onResize, { passive: true, signal: controller.signal });
controller.abort();                       // removes the listener`
          },
          tips: [
            "`focus`, `blur`, `mouseenter` and `mouseleave` **do not bubble**. Use `focusin`/`focusout` or `mouseover`/`mouseout` for delegation.",
            "`removeEventListener` needs the **same function reference**. Inline arrows cannot be removed, so use `AbortController` or keep a reference."
          ],
          qa: [
            ["What is event bubbling and capturing?", "When an event fires on an element, it first travels from the window down to the target (capturing), then fires on the target, then travels back up through each ancestor (bubbling). `addEventListener(type, fn, true)` or `{capture: true}` listens during capture. The default listens during bubble."],
            ["What is event delegation and why use it?", "Attaching a single listener to a common ancestor and finding the real target with `e.target.closest(selector)`. Benefits: fewer listeners (less memory), it automatically works for elements added later, and the code is simpler to clean up."],
            ["Difference between `e.target` and `e.currentTarget`?", "`target` is the element where the event started (the deepest clicked node). `currentTarget` is the element the currently running listener is attached to. They differ while the event bubbles."]
          ]
        },
        {
          id: "modules", t: "Modules: ES Modules vs CommonJS", level: "mid",
          tldr: "ESM (`import/export`) is the standard: static, async and tree-shakeable. CommonJS (`require`) is Node's older synchronous system.",
          points: [
            "**ESM** imports are resolved before the code runs (static), which enables tree-shaking. Imports are **live read-only bindings** to the exporter's variables.",
            "**CommonJS** `require()` runs at call time (dynamic, synchronous) and returns a **copy** of `module.exports` at that moment.",
            "ESM runs in strict mode, has top-level `await`, and its top-level `this` is `undefined`. CommonJS wraps each file in a function that provides `require`, `module`, `exports` and `__dirname`.",
            "Node uses ESM when the file is `.mjs` or `package.json` has `\"type\": \"module\"`. Otherwise `.js` is CommonJS. `import()` (dynamic import) works in both and returns a promise.",
            "In browsers, `<script type=\"module\">` is deferred by default, runs once per URL, and follows CORS."
          ],
          table: {
            head: ["", "ES Modules", "CommonJS"],
            rows: [
              ["Syntax", "`import x from` / `export`", "`require()` / `module.exports`"],
              ["Loading", "Static and async", "Dynamic and sync"],
              ["Bindings", "Live (see updates)", "Copied value"],
              ["Tree-shaking", "Yes", "Hard"],
              ["Top-level await", "Yes", "No"],
              ["Default in", "Browsers, bundlers, modern Node", "Older Node packages"]
            ]
          },
          code: {
            title: "JavaScript (modules)",
            src: `// math.mjs: ESM
export let count = 0;
export const inc = () => { count++; };
export default function add(a, b) { return a + b; }

// app.mjs
import add, { count, inc } from './math.mjs';
inc();
console.log(count);          // 1, a live binding
const { heavy } = await import('./heavy.mjs');   // code-splitting

// math.cjs: CommonJS
let total = 0;
module.exports = { total, inc: () => total++ };
// const m = require('./math.cjs'); m.inc(); m.total → still 0 (copied)`
          },
          qa: [
            ["Difference between ES modules and CommonJS?", "ESM is the language standard: static `import/export`, analysed before running (tree-shaking), loaded asynchronously, live bindings, strict mode and top-level await. CommonJS is Node's older format: `require` runs synchronously at runtime and returns the `module.exports` object, so exported primitives are copied."],
            ["What is tree-shaking?", "Removing unused exports at build time. Bundlers can only do it reliably with ESM, because `import`/`export` are static. Side-effect-free code (marked `\"sideEffects\": false`) shakes best."],
            ["Named vs default exports?", "A module can have many named exports, imported with matching names in braces, and at most one default export, imported with any name. Many teams prefer named exports because they rename-refactor and auto-import better."]
          ]
        },
        {
          id: "storage", t: "Storage: localStorage, sessionStorage, cookies, IndexedDB", level: "basic",
          tldr: "Use cookies for data the server needs on every request, Web Storage for small client-only strings, and IndexedDB for large or structured data.",
          points: [
            "`localStorage` persists until it is cleared. `sessionStorage` lasts for the **tab's lifetime**. Both are synchronous, store **strings only**, hold about 5 MB, and are scoped by origin.",
            "**Cookies** are sent with every matching HTTP request (about 4 KB each). Their flags: `HttpOnly` (hidden from JavaScript), `Secure` (HTTPS only), `SameSite=Lax/Strict/None` (CSRF protection), `Expires`/`Max-Age`.",
            "**IndexedDB** is an async, transactional, large-capacity store for objects and blobs, used by offline apps. Libraries such as `idb` or Dexie make it easier.",
            "The `storage` event fires in **other tabs** when `localStorage` changes, which is handy for syncing logout across tabs."
          ],
          table: {
            head: ["", "localStorage", "sessionStorage", "Cookie", "IndexedDB"],
            rows: [
              ["Capacity", "~5 MB", "~5 MB", "~4 KB", "Large (based on quota)"],
              ["Lifetime", "Until cleared", "Tab closes", "Expiry date / session", "Until cleared"],
              ["Sent to server", "No", "No", "Yes, every request", "No"],
              ["API", "Sync, strings", "Sync, strings", "`document.cookie` string", "Async, objects"],
              ["Readable by JS", "Yes", "Yes", "Unless `HttpOnly`", "Yes"]
            ]
          },
          code: {
            title: "JavaScript (browser)",
            src: `localStorage.setItem('prefs', JSON.stringify({ theme: 'dark' }));
const prefs = JSON.parse(localStorage.getItem('prefs') ?? '{}');

sessionStorage.setItem('step', '2');          // values are always strings

document.cookie = 'lang=en; Max-Age=31536000; Path=/; SameSite=Lax; Secure';

window.addEventListener('storage', (e) => {   // fires in OTHER tabs
  if (e.key === 'token' && e.newValue === null) location.assign('/login');
});`
          },
          tips: [
            "Don't store auth tokens in `localStorage`. Any XSS can read them. Prefer `HttpOnly; Secure; SameSite` cookies.",
            "Wrap `JSON.parse` of stored values in try/catch. Private browsing modes can also make `setItem` throw when the quota is exceeded."
          ],
          qa: [
            ["localStorage vs sessionStorage vs cookies?", "localStorage is about 5 MB of origin-scoped string data that persists across sessions. sessionStorage is the same API but is cleared when the tab closes and is not shared between tabs. Cookies are tiny, are sent to the server with each request, can be `HttpOnly` and `Secure`, and are mainly used for sessions and auth."],
            ["Where should you store a JWT on the client?", "Preferably in an `HttpOnly; Secure; SameSite` cookie, so JavaScript (and therefore XSS) cannot read it, together with CSRF protection. Keeping a short-lived access token in memory with a refresh token in an HttpOnly cookie is another common pattern. localStorage is the easiest option, but it is exposed to XSS."]
          ]
        }
      ]
    },
    {
      g: "Advanced & patterns",
      items: [
        {
          id: "debounce-throttle", t: "Debounce & throttle", level: "adv",
          tldr: "Debounce waits until the calls stop; throttle runs at most once per interval. Both limit how often a function runs.",
          points: [
            "**Debounce**: restart a timer on every call and run only after `ms` of silence. Use it for search-as-you-type, autosave and window-resize end.",
            "**Throttle**: run immediately, then ignore calls until `ms` has passed. Use it for scroll, mousemove, drag and rate-limited button clicks.",
            "Both rely on a **closure** that keeps the timer id or last-run time between calls.",
            "Production versions (lodash) support `leading`/`trailing` options, `cancel()` and `flush()`.",
            "For visual updates, `requestAnimationFrame` throttling syncs work to the display frame rate."
          ],
          code: {
            src: `function debounce(fn, ms) {
  let id;
  return function (...args) {
    clearTimeout(id);
    id = setTimeout(() => fn.apply(this, args), ms);
  };
}
function throttle(fn, ms) {
  let last = 0;
  return function (...args) {
    const now = Date.now();
    if (now - last >= ms) { last = now; fn.apply(this, args); }
  };
}

const log = [];
const search = debounce(q => log.push('debounce:' + q), 50);
const scroll = throttle(n => log.push('throttle:' + n), 50);

for (let i = 1; i <= 5; i++) { search('q' + i); scroll(i); }   // burst of 5 calls
setTimeout(() => { scroll(6); search('q6'); }, 80);            // after a pause
setTimeout(() => console.log(log), 200);`,
            out: `[ 'throttle:1', 'debounce:q5', 'throttle:6', 'debounce:q6' ]`
          },
          tips: [
            "Create the debounced function **once**. In React use `useMemo` or `useRef`, otherwise every render makes a new timer and nothing gets debounced.",
            "Keep `this` and the arguments with `fn.apply(this, args)` and a regular `function`, not an arrow, for the returned wrapper."
          ],
          qa: [
            ["Difference between debounce and throttle?", "Debounce delays running until there has been no call for `ms`, so a burst produces **one** call at the end. Throttle guarantees **at most one** call per `ms` during a continuous burst, so it produces regular calls. Search box → debounce. Scroll position → throttle."],
            ["Implement debounce.", "`function debounce(fn, ms) { let t; return function (...a) { clearTimeout(t); t = setTimeout(() => fn.apply(this, a), ms); }; }`\nMention the possible extensions: a leading-edge option, `cancel`, and returning a promise."],
            ["Implement throttle with a trailing call.", "Track `last` and a pending timer. If enough time has passed, run now. Otherwise save the latest arguments and schedule a single trailing call for `ms - (now - last)` later, so the final event is never lost."]
          ]
        },
        {
          id: "currying-memo", t: "Currying, partial application & memoization", level: "adv",
          tldr: "Currying turns `f(a, b, c)` into `f(a)(b)(c)`. Memoization caches results by arguments.",
          points: [
            "**Currying** turns a function of N arguments into nested functions that each take one argument, which makes reusable specialised functions easy.",
            "**Partial application** fixes some arguments now and the rest later (`bind` does this). A generic `curry` uses `fn.length` to know when to call.",
            "**Memoization** caches the outputs of a **pure** function, keyed by its inputs. It trades memory for speed and is great for recursive DP (fib) and expensive selectors.",
            "Cache keys: one primitive argument can be the key directly. For several arguments use `JSON.stringify(args)` or a nested Map. For object arguments a `WeakMap` avoids leaks.",
            "React applies the same idea in `useMemo`, `useCallback`, `React.memo` and Reselect selectors."
          ],
          code: {
            src: `function curry(fn) {
  return function curried(...args) {
    return args.length >= fn.length
      ? fn.apply(this, args)
      : (...more) => curried.apply(this, [...args, ...more]);
  };
}
const volume = curry((l, w, h) => l * w * h);
console.log(volume(2)(3)(4), volume(2, 3)(4), volume(2)(3, 4));

const sum = a => b => (b === undefined ? a : sum(a + b));   // sum(1)(2)(3)()
console.log(sum(1)(2)(3)());

function memoize(fn) {
  const cache = new Map();
  return (...args) => {
    const key = JSON.stringify(args);
    if (!cache.has(key)) cache.set(key, fn(...args));
    return cache.get(key);
  };
}
let calls = 0;
const slowSquare = memoize(n => { calls++; return n * n; });
slowSquare(9); slowSquare(9); slowSquare(4);
console.log(slowSquare(9), 'computed', calls, 'times');

const fib = memoize(n => (n < 2 ? n : fib(n - 1) + fib(n - 2)));
console.log(fib(50));`,
            out: `24 24 24
6
81 computed 2 times
12586269025`
          },
          tips: [
            "Memoize only pure functions. Caching something that reads time, randomness or external state returns stale answers.",
            "Unbounded caches grow forever. Use an LRU (a `Map` keeps insertion order, so delete the oldest key) or a TTL in long-running apps."
          ],
          qa: [
            ["What is currying and why is it useful?", "Transforming `f(a, b, c)` into `f(a)(b)(c)`. It lets you create specialised functions by fixing arguments early (`const log = curry(logger)('ERROR')`), compose functions in pipelines, and write point-free code."],
            ["Implement `sum(1)(2)(3)...()` with unlimited calls.", "Return a function that keeps accumulating until it is called with no argument: `const sum = a => b => b === undefined ? a : sum(a + b);`. A variant overrides `valueOf`/`toString` so that `+sum(1)(2)` works without the final call."],
            ["What is memoization? Implement it.", "Caching a pure function's results by its arguments so repeated calls are O(1). Use a closure over a `Map` keyed by `JSON.stringify(args)`: return the cached result on a hit, otherwise compute, store and return."]
          ]
        },
        {
          id: "polyfills", t: "Polyfills: bind, map, reduce, Promise.all", level: "adv",
          tldr: "Writing a polyfill shows you understand the spec: argument handling, `this`, ordering and edge cases.",
          points: [
            "A **polyfill** implements a missing standard feature in older environments. A **transpiler** (Babel or tsc) rewrites new syntax such as arrows or `?.`.",
            "Attach polyfills to the prototype only if the feature is missing: `if (!Array.prototype.x) { ... }`. In interviews, use your own names like `myMap`.",
            "Edge cases interviewers look for: `this` binding, array holes (`i in arr`), the reduce initial value, preserving result **order** in `Promise.all`, the empty input array, and non-promise values.",
            "`bind`: support preset arguments and the `new` case (bonus point: an instance should ignore the bound `this`)."
          ],
          code: {
            src: `Function.prototype.myBind = function (ctx, ...preset) {
  const fn = this;
  return function (...later) { return fn.apply(ctx, [...preset, ...later]); };
};
Array.prototype.myMap = function (cb, thisArg) {
  const out = new Array(this.length);
  for (let i = 0; i < this.length; i++) if (i in this) out[i] = cb.call(thisArg, this[i], i, this);
  return out;
};
Array.prototype.myReduce = function (cb, ...init) {
  let i = 0, acc;
  if (init.length) acc = init[0];
  else if (!this.length) throw new TypeError('Reduce of empty array with no initial value');
  else acc = this[i++];
  for (; i < this.length; i++) acc = cb(acc, this[i], i, this);
  return acc;
};
function myPromiseAll(items) {
  return new Promise((resolve, reject) => {
    const results = [];
    let left = items.length;
    if (!left) return resolve(results);
    items.forEach((p, i) => Promise.resolve(p).then(v => {
      results[i] = v;                         // keep input order
      if (--left === 0) resolve(results);
    }, reject));
  });
}

const who = function (greet) { return greet + ' ' + this.n; };
console.log(who.myBind({ n: 'Asha' }, 'Hi')());
console.log([1, 2, 3].myMap(x => x * 10), [1, 2, 3].myReduce((a, b) => a + b));
myPromiseAll([new Promise(r => setTimeout(() => r('slow'), 20)), 'plain', Promise.resolve(3)])
  .then(v => console.log(v));`,
            out: `Hi Asha
[ 10, 20, 30 ] 6
[ 'slow', 'plain', 3 ]`
          },
          tips: [
            "In `Promise.all`, store results by **index**, not with `push`, otherwise faster promises reorder the output.",
            "Wrap each item in `Promise.resolve(item)` so plain values and thenables work too."
          ],
          qa: [
            ["Polyfill vs transpiler?", "A transpiler converts **syntax** that older engines cannot parse (arrow functions, classes, `?.`) into equivalent older syntax at build time. A polyfill adds missing **runtime APIs** (`Promise`, `Array.prototype.flat`) by implementing them in JavaScript. Tools like `core-js` combined with Babel's `preset-env` do both, based on your browserslist."],
            ["Implement `Promise.all`.", "Return a new Promise. Track a `remaining` counter and a results array. For each input index `i`, call `Promise.resolve(item).then(v => { results[i] = v; if (--remaining === 0) resolve(results); }, reject)`. Resolve right away for an empty array."],
            ["Implement `Array.prototype.filter`.", "`Array.prototype.myFilter = function (cb, thisArg) { const out = []; for (let i = 0; i < this.length; i++) if (i in this && cb.call(thisArg, this[i], i, this)) out.push(this[i]); return out; };`"]
          ]
        },
        {
          id: "iterators-generators", t: "Iterators & generators", level: "adv",
          tldr: "An iterable has `[Symbol.iterator]`. Generators (`function*`) are pausable functions that make iterators easy.",
          points: [
            "The **iterator protocol**: an object with `next()` that returns `{ value, done }`. An **iterable** has `[Symbol.iterator]()` that returns an iterator.",
            "Built-in iterables: Array, String, Map, Set, `arguments` and NodeList. They power `for...of`, spread, destructuring, `Array.from` and `Promise.all`.",
            "`function*` returns a generator object. `yield` pauses and hands out a value, and `next(x)` resumes and makes `yield` evaluate to `x`.",
            "Generators are **lazy**: they produce values on demand, so infinite sequences and pipelines over big data are cheap.",
            "**Async generators** (`async function*`) with `for await...of` consume streams and paginated APIs."
          ],
          code: {
            src: `function* idGen(start = 1) {
  let id = start;
  while (true) {
    const reset = yield id++;            // value passed to next() lands here
    if (reset) id = start;
  }
}
const ids = idGen();
console.log(ids.next().value, ids.next().value, ids.next(true).value, ids.next().value);

const range = {
  from: 1, to: 4,
  *[Symbol.iterator]() { for (let v = this.from; v <= this.to; v++) yield v; },
};
console.log([...range], Math.max(...range));

function* take(iter, n) { for (const v of iter) { if (n-- <= 0) return; yield v; } }
console.log([...take(idGen(100), 3)]);   // lazily takes from an infinite sequence

async function* pages() { for (let p = 1; p <= 3; p++) yield await Promise.resolve('page' + p); }
(async () => { for await (const p of pages()) console.log(p); })();`,
            out: `1 2 1 2
[ 1, 2, 3, 4 ] 4
[ 100, 101, 102 ]
page1
page2
page3`
          },
          qa: [
            ["What is the difference between an iterable and an iterator?", "An **iterable** is something you can loop over: it has a `[Symbol.iterator]()` method. Calling that method returns an **iterator**, an object with `next()` that returns `{ value, done }`. Arrays are iterable, and `arr[Symbol.iterator]()` gives you an iterator."],
            ["What are generators and where are they used?", "Functions declared with `function*` that can pause at `yield` and resume later, keeping their local state. Uses include lazy and infinite sequences, custom iterables, two-way communication via `next(value)`, async flows (redux-saga, and the idea behind async/await), and streaming large data."],
            ["Make a plain object iterable.", "Add a `[Symbol.iterator]` method, most easily as a generator: `*[Symbol.iterator]() { for (const k of Object.keys(this)) yield [k, this[k]]; }`. Now `for...of` and spread work on it."]
          ]
        },
        {
          id: "collections-memory", t: "Map, Set, WeakMap & memory leaks", level: "adv",
          tldr: "Use Map and Set for real collections. Weak versions don't block garbage collection. Know the four classic memory leaks.",
          points: [
            "`Map` takes **any key type** (objects too), keeps insertion order, has `size`, and is faster than plain objects for frequent adds and deletes.",
            "`Set` stores unique values (compared with SameValueZero, so `NaN` is equal to itself). It gives O(1) `has` and is handy for de-duplication and lookups.",
            "`WeakMap` and `WeakSet` hold their (object) keys **weakly** and cannot be iterated. They are used for private data, caches attached to DOM nodes, and memoizing by object.",
            "GC uses **mark-and-sweep**: anything unreachable from the roots (globals, the stack, closures) gets freed. Reference cycles alone do not leak.",
            "Common leaks: forgotten `setInterval` or listeners, accidental globals, detached DOM nodes still referenced, unbounded caches, and closures holding large objects."
          ],
          table: {
            head: ["", "Object", "Map", "WeakMap"],
            rows: [
              ["Key types", "string / symbol", "anything", "objects only"],
              ["Order", "integer keys first, then insertion order", "insertion order", "—"],
              ["Size", "`Object.keys(o).length`", "`map.size`", "not available"],
              ["Iterable", "via `Object.entries`", "yes", "no"],
              ["Stops GC of keys", "yes", "yes", "no"]
            ]
          },
          code: {
            src: `const m = new Map([[{ id: 1 }, 'object key'], [1, 'number key'], ['1', 'string key']]);
console.log(m.size, m.get(1), m.get('1'));

console.log([...new Set([3, 1, 3, 2, 1])]);              // de-dupe, keeps order

const a = new Set([1, 2, 3]), b = new Set([2, 3, 4]);
console.log([...a].filter(x => b.has(x)), [...new Set([...a, ...b])]);

const meta = new WeakMap();                              // private data per object
let user = { name: 'Asha' };
meta.set(user, { visits: 3 });
console.log(meta.get(user).visits, meta.has({ name: 'Asha' }));
user = null;                                             // the entry can now be collected

console.log(Object.keys({ b: 1, a: 2, 1: 'x' }));        // integer-like keys first`,
            out: `3 number key string key
[ 3, 1, 2 ]
[ 2, 3 ] [ 1, 2, 3, 4 ]
3 false
[ '1', 'b', 'a' ]`
          },
          tips: [
            "Find leaks with DevTools → Memory: take heap snapshots before and after an action and compare them. Look for “Detached” DOM trees.",
            "In SPAs, every subscription, listener or interval created on mount needs a matching clean-up on unmount (the return function of React's `useEffect`)."
          ],
          qa: [
            ["Map vs plain object?", "Map accepts keys of any type, keeps strict insertion order, has `size`, is directly iterable, has no prototype keys that could collide, and performs better with frequent additions and removals. Plain objects suit fixed, JSON-like records with string keys."],
            ["What is a WeakMap and when would you use it?", "A Map whose keys must be objects and are held weakly: if nothing else references the key, the entry disappears with GC. It isn't iterable and has no `size`. Use it to attach metadata or caches to objects you don't own (like DOM nodes) without causing leaks."],
            ["How does garbage collection work and what causes memory leaks?", "Engines use tracing GC (mark-and-sweep, generational in V8). Starting from the roots, everything reachable is marked and the rest is freed. A leak is memory that stays reachable by mistake: global variables, timers or listeners never cleared, references to removed DOM nodes, ever-growing caches, or closures that capture big objects."]
          ],
          hood: {
            impl: "V8's **Orinoco** GC is generational: a fast Scavenger for the young generation and concurrent mark-sweep-compact for the old generation.",
            diagram: `ROOTS (globals, stack, active closures)
   │
   ├──► obj A ──► obj B          ✔ reachable → kept
   │
   ✗    obj C ◄──► obj D         ✘ unreachable cycle → freed

WeakMap: key ─ ─ weak ─ ─► value   (key not reachable elsewhere → entry freed)`,
            points: [
              "Most objects die young, so new objects are allocated in a small nursery, and the survivors are promoted to the old generation.",
              "Marking runs mostly concurrently or incrementally to avoid long “stop-the-world” pauses that cause UI jank."
            ]
          }
        },
        {
          id: "output-puzzles", t: "Predict-the-output puzzles", level: "adv",
          tldr: "Classic trick questions. Explain **why** each line prints what it does: hoisting, coercion, the event loop, keys.",
          points: [
            "Approach: 1) Mark the sync code. 2) List the microtasks in the order they were queued. 3) Then the macrotasks. Track hoisting and `this` separately.",
            "Object keys are always strings or symbols, so objects used as keys all become `'[object Object]'`.",
            "`map(parseInt)` passes `(value, index)`, and the index becomes parseInt's **radix**.",
            "A constructor that returns an **object** overrides `this`. Returning a primitive is ignored."
          ],
          code: [
            {
              title: "Puzzle 1: hoisting inside a function",
              src: `var x = 1;
function f() {
  console.log(x);     // local var x is hoisted, so this shadows the global
  var x = 2;
}
f();`,
              out: `undefined`
            },
            {
              title: "Puzzle 2: map(parseInt)",
              src: `console.log([1, 2, 3].map(parseInt));        // parseInt(1,0) parseInt(2,1) parseInt(3,2)
console.log(['10', '10', '10'].map(parseInt));`,
              out: `[ 1, NaN, NaN ]
[ 10, NaN, 2 ]`
            },
            {
              title: "Puzzle 3: objects as keys",
              src: `const a = {}, b = { key: 'b' }, c = { key: 'c' };
a[b] = 123;           // key becomes '[object Object]'
a[c] = 456;           // same key, so it overwrites
console.log(a[b]);`,
              out: `456`
            },
            {
              title: "Puzzle 4: microtasks vs timers",
              src: `console.log('start');
setTimeout(() => console.log('timeout'));
Promise.resolve().then(() => console.log('p1')).then(() => console.log('p2'));
Promise.resolve().then(() => { console.log('p3'); setTimeout(() => console.log('timeout 2')); });
console.log('end');`,
              out: `start
end
p1
p3
p2
timeout
timeout 2`
            },
            {
              title: "Puzzle 5: coercion one-liners",
              src: `console.log(typeof typeof 1, [] == ![], 3 > 2 > 1, '5' + 3 - 3);`,
              out: `string true false 50`
            },
            {
              title: "Puzzle 6: constructors that return",
              src: `function A(name) { this.name = name; return { name: 'override' }; }
function B(name) { this.name = name; return 'ignored'; }
console.log(new A('Asha').name, new B('Ravi').name);`,
              out: `override Ravi`
            }
          ],
          qa: [
            ["Why does `3 > 2 > 1` return false?", "Comparisons run left to right: `3 > 2` is `true`, then `true > 1` converts `true` to `1`, and `1 > 1` is false."],
            ["Why does `'5' + 3 - 3` give 50?", "`'5' + 3` is string concatenation, giving `'53'`. Then `'53' - 3` converts to a number, giving `50`. `+` prefers strings, while `-` always does numeric conversion."],
            ["In Puzzle 4, why does p3 print before p2?", "Both initial `then` callbacks (p1 and p3) are queued while the script runs. p2 is queued only **after** p1 runs. Microtasks run in FIFO order, so the order is p1, p3, p2. Timers come after all microtasks, and 'timeout 2' was scheduled later than 'timeout'."]
          ]
        }
      ]
    }
  ]
});
