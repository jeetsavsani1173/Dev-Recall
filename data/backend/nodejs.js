/* Dev Recall — Node.js interview cheat sheet.
   Sources consulted: nodejs.org API docs (modules, esm, events, stream, buffer, fs, http, process,
   child_process, worker_threads, cluster, cli, typescript), the Node.js "Event Loop, Timers and
   process.nextTick()" and "Don't Block the Event Loop" guides, Node.js 22/24/26 release notes,
   docs.npmjs.com, semver.org, pm2.keymetrics.io, OWASP Node.js cheat sheet, and common question
   lists (InterviewBit, GeeksforGeeks, roadmap.sh). Written in our own words. Every snippet with `out`
   is executed by tools/check.mjs and must print exactly that output. */
DR.register({
  id: "nodejs",
  module: "backend",
  title: "Node.js",
  sub: "Event loop, modules, streams, processes and production Node",
  lang: "js",
  intro: "Node.js interviews check whether you really understand **one thread plus an event loop**: why I/O does not block, what does block, and in which order `nextTick`, promises, timers and `setImmediate` run. Then they move to core APIs (modules, EventEmitter, streams, Buffer, fs, http), error handling, and running Node in production: workers, cluster, PM2, memory leaks and security. Read the 15-minute revision, run the output puzzles in your head, then use **Quiz** mode.",
  quick: [
    "Node = **V8** (runs JavaScript) + **libuv** (event loop, async I/O, thread pool) + C++ bindings + the JS standard library (`fs`, `http`, `stream`...).",
    "Your JavaScript runs on **one main thread**. I/O is handed to the OS (sockets) or the libuv **thread pool** (files, DNS lookup, some crypto, zlib), and callbacks come back through the event loop.",
    "Event loop phases: **timers → pending callbacks → poll → check → close callbacks**. `setTimeout` runs in timers, I/O callbacks in poll, `setImmediate` in check.",
    "Priority after each callback: **`process.nextTick` queue first, then promise microtasks**, then the next macrotask. Recursive `nextTick` can starve I/O.",
    "Inside an I/O callback, `setImmediate` always runs before `setTimeout(fn, 0)`. In the main module their order is **not guaranteed**.",
    "Thread pool default size is **4**; change it with the `UV_THREADPOOL_SIZE` env var before startup. Network I/O does **not** use the pool.",
    "Blocking the loop: sync fs/crypto, huge `JSON.parse`, catastrophic regex, long loops. Fix with async APIs, chunking with `setImmediate`, or **worker_threads**.",
    "CommonJS: `require` is sync, dynamic, cached, wraps each file in a function (`exports, require, module, __filename, __dirname`). ESM: `import` is static, async, live bindings, top-level `await`.",
    "Module type: `.mjs` = ESM, `.cjs` = CJS, `.js` follows `\"type\"` in the nearest package.json. Since 22.12 `require()` can load sync ESM.",
    "EventEmitter listeners run **synchronously** in registration order. An `'error'` event with no listener **throws**.",
    "4 stream types: **Readable, Writable, Duplex, Transform**. `write()` returning `false` = backpressure, wait for `'drain'`. Prefer `stream.pipeline` over `.pipe` (it forwards errors and cleans up).",
    "**Buffer** = fixed-size raw bytes (a `Uint8Array` subclass). `Buffer.alloc` is zero-filled; `allocUnsafe` is faster but may hold old memory.",
    "Errors: error-first callbacks, `try/catch` around `await`, `'error'` events. `uncaughtException` / `unhandledRejection` are last-resort loggers: log, then exit and let a supervisor restart.",
    "CPU work → **worker_threads**. Another program → **child_process**. Use all CPU cores for a server → **cluster** / PM2 / several containers behind a load balancer.",
    "`^1.2.3` allows minor + patch updates, `~1.2.3` allows patch only. Commit the **lockfile** and use `npm ci` in CI.",
    "Modern Node (22/24/26 LTS): built-in `node:test`, global `fetch`, `--watch`, `--env-file`, `node --run`, `require(esm)`, and **TypeScript type stripping** on by default (22.18+, 23.6+)."
  ],
  groups: [
    {
      g: "Foundations",
      items: [
        {
          id: "what-is-node", t: "What Node.js is: V8, libuv & non-blocking I/O", level: "basic",
          tldr: "Node is a JavaScript runtime: V8 runs your code on one thread, and libuv does I/O in the background and reports back through the event loop.",
          points: [
            "**V8** compiles and runs JavaScript (JIT, garbage collector). It knows nothing about files or sockets.",
            "**libuv** is a C library that gives Node the event loop, non-blocking sockets (epoll / kqueue / IOCP) and a small **thread pool** for work the OS cannot do asynchronously.",
            "**Single-threaded** means your JavaScript runs on one main thread. Node itself uses more threads (thread pool, V8 GC and compiler threads).",
            "**Non-blocking I/O**: you start an operation, pass a callback or get a promise, and the thread moves on. When the result is ready, the callback is queued and run by the event loop.",
            "This model is great for **I/O-bound** work (APIs, proxies, chat, streaming) and poor for **CPU-bound** work unless you move it to worker threads.",
            "Node is not a framework or a language. Express, Fastify and NestJS are frameworks that run on Node."
          ],
          table: {
            title: "Node.js vs browser JavaScript",
            head: ["", "Node.js", "Browser"],
            rows: [
              ["Engine", "V8 only", "V8, SpiderMonkey, JavaScriptCore"],
              ["Global object", "`global` / `globalThis`", "`window` / `globalThis`"],
              ["APIs", "`fs`, `net`, `http`, `process`, `child_process`", "DOM, `localStorage`, `document`"],
              ["Modules", "CommonJS and ESM", "ESM only"],
              ["Async runtime", "libuv event loop with phases", "HTML event loop with rendering steps"],
              ["Shared web APIs", "`fetch`, `URL`, `AbortController`, `structuredClone`, Web Streams", "Same"]
            ]
          },
          code: {
            title: "Async vs sync read",
            src: `const fs = require('fs');

console.log('1. start');
fs.readFile(__filename, 'utf8', (err, text) => {
  console.log('3. async read finished, same text:', text === data);
});
const data = fs.readFileSync(__filename, 'utf8');   // blocks until done
console.log('2. sync read length > 0:', data.length > 0);`,
            out: `1. start
2. sync read length > 0: true
3. async read finished, same text: true`
          },
          tips: [
            "Do not say “Node is single-threaded” and stop. Say: **JavaScript runs on one thread**, while libuv and the OS do the I/O in parallel.",
            "Throughput comes from not waiting. One Node process can hold thousands of idle connections because a waiting socket costs no thread."
          ],
          qa: [
            ["What is Node.js?", "Node.js is a **JavaScript runtime** built on Chrome's **V8** engine and the **libuv** library. It lets you run JavaScript outside the browser, with APIs for files, networking and processes.\nIts key idea is an **event-driven, non-blocking I/O** model: one main thread runs JavaScript and never waits for I/O."],
            ["If Node is single-threaded, how does it handle many requests at once?", "Only the **JavaScript execution** is single-threaded. When a request needs I/O (a DB query, a file, an HTTP call), Node hands it to the OS or the libuv **thread pool** and immediately takes the next request.\nWhen the I/O finishes, its callback is queued and the **event loop** runs it. So thousands of requests can be in flight while only one runs JavaScript at any moment."],
            ["When should you NOT use Node.js?", "For **CPU-heavy** work such as video encoding, large image processing, or heavy number crunching inside the request path. That work blocks the single thread and every other request waits.\nYou can still use Node if you move that work to **worker_threads**, a separate service, or a queue with background workers."],
            ["What is the role of libuv?", "**libuv** provides the event loop, cross-platform async I/O (epoll on Linux, kqueue on macOS, IOCP on Windows), timers, signals, child processes and a **thread pool** for blocking operations such as file system calls and DNS lookups."]
          ],
          hood: {
            impl: "Your code calls a JS API, which calls a C++ binding, which asks libuv to start the work. libuv uses OS async I/O for sockets and its thread pool for the rest.",
            diagram: `┌──────────────────────────────────────────────┐
│ Your JavaScript (app code, npm packages)     │
├──────────────────────────────────────────────┤
│ Node.js core JS lib: fs, http, net, stream   │
├──────────────────────────────────────────────┤
│ C++ bindings                                 │
├──────────────────────┬───────────────────────┤
│ V8                   │ libuv                 │
│ • JIT compiler       │ • event loop          │
│ • heap + GC          │ • epoll/kqueue/IOCP   │
│ • call stack         │ • thread pool (4)     │
└──────────────────────┴───────────────────────┘
request → JS handler → fs.readFile → libuv pool thread
        ← callback queued in poll phase ← done`,
            points: [
              "Socket I/O never uses the thread pool. The kernel tells libuv when a socket is readable or writable.",
              "Node also bundles llhttp (HTTP parser), OpenSSL, zlib, c-ares and Undici (the engine behind global `fetch`)."
            ]
          }
        },
        {
          id: "modules", t: "CommonJS vs ES modules", level: "basic",
          tldr: "CommonJS (`require`) is synchronous and dynamic. ES modules (`import`) are static, load asynchronously and allow top-level await.",
          points: [
            "**CommonJS**: `module.exports` / `require()`. Loaded synchronously at runtime, so you can `require` inside an `if`. Default for `.js` files when package.json has no `\"type\"` field.",
            "**ESM**: `export` / `import`. Imports are parsed before running, which enables static analysis and tree-shaking. Exports are **live bindings**, not copies.",
            "How Node decides: `.mjs` is ESM, `.cjs` is CJS, `.js` follows `\"type\": \"module\"` or `\"commonjs\"` in the nearest package.json.",
            "ESM has no `__dirname`, `__filename`, `require` or `module`. Use `import.meta.dirname` / `import.meta.filename` (Node 20.11+) or `import.meta.url`.",
            "ESM can `import` CJS (you get `module.exports` as the default export). CJS can load ESM with `await import()` and, since **22.12 / 20.19**, with `require()` if the ESM graph has no top-level await.",
            "Relative ESM imports need the **file extension**: `import x from './util.js'`, not `'./util'`."
          ],
          table: {
            head: ["", "CommonJS", "ES modules"],
            rows: [
              ["Syntax", "`require` / `module.exports`", "`import` / `export`"],
              ["Loading", "Synchronous, at runtime", "Parsed first, async loading"],
              ["Exported values", "Copy of the value at export time", "Live binding to the variable"],
              ["Top-level `await`", "No", "Yes"],
              ["`this` at top level", "`module.exports`", "`undefined`"],
              ["Conditional import", "`if (x) require('a')`", "`await import('a')`"],
              ["Tree-shaking", "Hard", "Easy (static)"]
            ]
          },
          code: [
            {
              title: "ESM (math.mjs + main.mjs) — illustrative",
              src: `// math.mjs
export let count = 0;
export function inc() { count++; }
export default function add(a, b) { return a + b; }

// main.mjs
import add, { count, inc } from './math.mjs';   // extension required
import fs from 'node:fs/promises';             // CJS/builtin as default import

console.log(add(2, 3), count);                 // 5 0
inc();
console.log(count);                            // 1  (live binding)

const cfg = JSON.parse(await fs.readFile(new URL('./cfg.json', import.meta.url)));
console.log(import.meta.dirname);              // folder of this file

const { default: chalk } = await import('chalk');  // dynamic import`
            },
            {
              title: "CommonJS: exports vs module.exports",
              src: `const path = require('path');
const fs = require('fs');
const file = path.join(__dirname, 'shapes.js');
fs.writeFileSync(file, \`
exports.area = r => r * r;          // ok: adds a property to module.exports
exports = { broken: true };         // breaks the link, ignored by require
\`);
console.log(require('./shapes'));
fs.unlinkSync(file);`,
            out: `{ area: [Function (anonymous)] }`
            }
          ],
          tips: [
            "`exports = {...}` does nothing for the caller. It rebinds a local variable. Use `module.exports = {...}` or add properties to `exports`.",
            "Mixing systems in one package is the source of most “ERR_REQUIRE_ESM” and “Cannot use import statement outside a module” errors. Set `\"type\"` explicitly.",
            "Libraries can ship both formats with the `\"exports\"` field and conditions: `{ \"import\": \"./index.mjs\", \"require\": \"./index.cjs\" }`."
          ],
          qa: [
            ["Difference between CommonJS and ES modules?", "**CommonJS** uses `require`/`module.exports`, loads synchronously at runtime, and exports a copy of values. **ESM** uses `import`/`export`, is parsed statically before execution, loads asynchronously, exports **live bindings**, supports top-level `await`, and enables tree-shaking.\nESM is the standard; CommonJS is still everywhere in the npm ecosystem."],
            ["How does Node decide whether a file is ESM or CommonJS?", "By **extension first**: `.mjs` is always ESM and `.cjs` is always CommonJS. For `.js`, Node reads the nearest package.json: `\"type\": \"module\"` means ESM, otherwise CommonJS. Newer Node versions can also detect ESM syntax in an untyped `.js` file, but you should set `\"type\"` explicitly."],
            ["Can you `require()` an ES module?", "Historically no: you got `ERR_REQUIRE_ESM` and had to use `await import()`. Since **Node 22.12 and 20.19**, `require(esm)` works without a flag as long as the ES module graph has **no top-level await**. It returns the module namespace object. It became fully stable in Node 25.4."],
            ["What is the difference between `exports` and `module.exports`?", "`exports` is just a local variable that starts out pointing to `module.exports`. `require` returns **`module.exports`**.\nAdding properties (`exports.a = 1`) works because both point to the same object. Reassigning `exports = {}` breaks the link and the caller never sees it."]
          ]
        },
        {
          id: "require-internals", t: "require(): resolution, module wrapper & cache", level: "mid",
          tldr: "`require` resolves a path, wraps the file in a function, runs it once, and caches `module.exports` for every later call.",
          points: [
            "**Resolution order**: built-in module (`fs`, `node:fs`) → relative/absolute path (tries `.js`, `.json`, `.node`, then a folder's `package.json` `main` or `index.js`) → walk up `node_modules` folders.",
            "**Module wrapper**: before running, Node wraps the file in `(function (exports, require, module, __filename, __dirname) { ... })`. That is why top-level variables are private and these 5 names exist.",
            "**Caching**: after the first load, the module is stored in `require.cache` keyed by its resolved filename. Later `require` calls return the same `module.exports` object, so modules act like **singletons**.",
            "Deleting `require.cache[require.resolve(p)]` forces a reload (used by hot-reload tools and tests).",
            "**Circular dependencies**: if A requires B and B requires A, B gets A's **partially filled** `exports`. Avoid cycles or move the `require` inside the function that needs it."
          ],
          code: {
            title: "Wrapper variables and the require cache",
            src: `const path = require('path');
const fs = require('fs');

// The module wrapper gives every file these 5 local variables
console.log(typeof exports, typeof require, typeof module);
console.log(path.isAbsolute(__filename), __dirname === path.dirname(__filename));
console.log(this === module.exports);          // top-level this is exports

// Write a tiny module next to this file, then require it twice
const file = path.join(__dirname, 'counter.js');
fs.writeFileSync(file, \`let n = 0; console.log('counter loaded'); module.exports = { inc: () => ++n };\`);
const a = require('./counter');
const b = require('./counter');                // served from require.cache
a.inc(); a.inc();
console.log(a === b, b.inc());                 // same object, shared state

delete require.cache[require.resolve('./counter')];
const c = require('./counter');                // runs the file again
console.log(c === a, c.inc());
fs.unlinkSync(file);`,
            out: `object function object
true true
true
counter loaded
true 3
counter loaded
false 1`
          },
          tips: [
            "Because modules are cached singletons, a module-level `let db` is shared by the whole app. Great for a connection pool; dangerous for per-request data.",
            "The cache key is the **resolved path**. Two copies of the same package in different `node_modules` folders are two different singletons (classic “instanceof fails” bug)."
          ],
          qa: [
            ["What is the module wrapper function?", "Node wraps every CommonJS file in a function: `(function (exports, require, module, __filename, __dirname) { /* file */ })`.\nThis gives each file its **own scope** (top-level variables do not leak into the global scope) and provides the five module-specific variables."],
            ["What happens when you `require` the same module twice?", "The file runs **only once**. The first call loads, wraps, executes it and stores the module in `require.cache`. The second call returns the same cached `module.exports` object, so any state inside the module is shared."],
            ["How does Node handle circular `require` calls?", "When A requires B and B requires A, Node returns A's **unfinished `exports`** object to B (whatever A had exported before it called `require('./b')`). Nothing crashes, but B may see missing properties.\nFixes: restructure into a third shared module, export before requiring, or require lazily inside functions."],
            ["How does `require('express')` find the package?", "It is not built-in and not a path, so Node looks in `./node_modules/express`, then `../node_modules/express`, and so on up to the root. In the package folder it reads package.json (`exports` or `main`) to find the entry file, falling back to `index.js`."]
          ],
          hood: {
            impl: "`Module._load` checks the cache, resolves the filename, creates a `Module`, wraps the source, compiles it with V8 and calls the wrapper with `module.exports` as `this`.",
            diagram: `require('./db')
      │
      ▼
┌──────────────────┐  hit   ┌───────────────────────────┐
│ require.cache ?  │───────►│ return cached .exports    │
└────────┬─────────┘        └───────────────────────────┘
         │ miss
         ▼
┌──────────────────┐   ┌──────────────────────────────────┐
│ resolve filename │──►│ new Module(), put in cache FIRST │
└──────────────────┘   └───────────────┬──────────────────┘
                                       ▼
         (function (exports, require, module, __filename,
                    __dirname) { ...file source... })
                                       │ run once
                                       ▼
                         return module.exports`,
            points: [
              "The module is put in the cache **before** it runs. That is exactly why a circular require gets a partial `exports` object instead of an infinite loop.",
              "`.json` files are parsed with `JSON.parse` and cached too; `.node` files are native addons loaded with `process.dlopen`."
            ]
          }
        },
        {
          id: "npm", t: "npm, package.json, semver & lockfiles", level: "basic",
          tldr: "package.json declares what you need, semver ranges say which versions are acceptable, and the lockfile pins exactly what was installed.",
          points: [
            "**package.json** holds name, version, `scripts`, `dependencies`, `devDependencies`, `peerDependencies`, `engines`, `type`, `main`/`exports`.",
            "**Semver** `MAJOR.MINOR.PATCH`: major = breaking change, minor = new backward-compatible feature, patch = bug fix.",
            "**package-lock.json** records the exact version and integrity hash of every package in the tree. Commit it for apps so every install is identical.",
            "`npm install` may update the lockfile within ranges. **`npm ci`** deletes `node_modules`, installs exactly from the lockfile and fails if it disagrees with package.json — use it in CI and Docker.",
            "`npx` runs a package binary without installing it globally. `npm run <script>` runs a script with `node_modules/.bin` on the PATH.",
            "Other tools: **pnpm** (content-addressed store, strict `node_modules`), **Yarn**, and **Corepack** to pin the package manager version."
          ],
          table: {
            title: "Semver ranges",
            head: ["Range", "Allows", "Example matches for 1.2.3"],
            rows: [
              ["`1.2.3`", "Exactly this version", "1.2.3 only"],
              ["`^1.2.3`", "Same major (default for npm install)", "1.2.4, 1.9.0 — not 2.0.0"],
              ["`~1.2.3`", "Same major and minor", "1.2.9 — not 1.3.0"],
              ["`>=1.2.3 <2`", "Explicit range", "Same as `^1.2.3`"],
              ["`^0.2.3`", "Below 1.0, caret locks the minor", "0.2.9 — not 0.3.0"],
              ["`*` or `latest`", "Anything", "Risky, avoid"]
            ]
          },
          code: {
            title: "A typical package.json",
            lang: "json",
            src: `{
  "name": "orders-api",
  "version": "1.4.0",
  "type": "module",
  "engines": { "node": ">=22" },
  "scripts": {
    "dev": "node --watch --env-file=.env src/server.js",
    "start": "node src/server.js",
    "test": "node --test"
  },
  "dependencies": { "fastify": "^5.2.0", "pg": "~8.13.0" },
  "devDependencies": { "eslint": "^9.0.0" },
  "peerDependencies": { "react": ">=18" }
}`
          },
          tips: [
            "`peerDependencies` say “the host app must provide this” (plugins, React components). npm 7+ installs them automatically and errors on conflicts.",
            "Run `npm audit` and keep dependencies few. Every package is code you trust to run with your app's permissions, including its install scripts."
          ],
          qa: [
            ["Difference between `dependencies` and `devDependencies`?", "`dependencies` are needed **at runtime** in production (express, pg). `devDependencies` are only needed to build or test (eslint, typescript, jest).\n`npm ci --omit=dev` (or `NODE_ENV=production`) skips dev dependencies, keeping production images smaller."],
            ["What does `^` vs `~` mean in a version?", "`^1.2.3` accepts any **1.x.x** at or above 1.2.3 (minor and patch updates). `~1.2.3` accepts only **1.2.x** (patch updates). For 0.x versions the caret is stricter: `^0.2.3` stays within 0.2.x."],
            ["Why commit package-lock.json, and what is `npm ci`?", "The **lockfile** pins the exact resolved version and integrity hash of every direct and transitive dependency, so all developers, CI and production get the same tree.\n**`npm ci`** installs strictly from the lockfile, removes existing `node_modules` first and fails if package.json and the lockfile disagree. It is faster and reproducible, so it is the right command for CI and Docker builds."],
            ["What is a peer dependency?", "A package that your library needs but expects the **host project to install**, so only one copy exists. Example: a React component library lists `react` as a peer dependency to avoid bundling a second React."]
          ]
        }
      ]
    },
    {
      g: "Event loop & async",
      items: [
        {
          id: "event-loop", t: "The event loop and its phases", level: "mid",
          tldr: "libuv runs a loop of phases; each phase has a FIFO queue of callbacks, and Node drains `nextTick` and promise queues between every callback.",
          points: [
            "**timers**: callbacks from `setTimeout` / `setInterval` whose time has passed. The delay is a minimum, not a guarantee.",
            "**pending callbacks**: some system callbacks deferred from the previous iteration (for example certain TCP errors).",
            "**poll**: wait for new I/O events and run their callbacks (file reads, sockets, incoming requests). The loop blocks here when there is nothing else to do.",
            "**check**: `setImmediate` callbacks, run right after poll.",
            "**close callbacks**: `'close'` events such as `socket.on('close')`.",
            "After **each** callback Node empties the `process.nextTick` queue, then the promise microtask queue. The process exits when no timers, handles or requests are left.",
            "Detail for seniors: since libuv 1.45 (Node 20), timers are processed **after** poll in each iteration (and once before the loop starts). The classic diagram still predicts the outputs interviewers ask about."
          ],
          table: {
            title: "Where common callbacks run",
            head: ["API", "Queue / phase", "Notes"],
            rows: [
              ["`process.nextTick(fn)`", "nextTick queue", "Before promises, after the current operation"],
              ["`Promise.then`, `await`, `queueMicrotask`", "Microtask queue", "After nextTick queue is empty"],
              ["`setTimeout`, `setInterval`", "timers", "Minimum 1 ms delay"],
              ["fs / socket / http callbacks", "poll", "Most of your app runs here"],
              ["`setImmediate(fn)`", "check", "Right after poll"],
              ["`socket.on('close')`", "close callbacks", "Cleanup"]
            ]
          },
          code: {
            title: "setImmediate vs setTimeout inside an I/O callback",
            src: `const fs = require('fs');
fs.readFile(__filename, () => {      // we are now in the poll phase
  setTimeout(() => console.log('timeout'), 0);
  setImmediate(() => console.log('immediate'));
  process.nextTick(() => console.log('nextTick'));
});`,
            out: `nextTick
immediate
timeout`
          },
          tips: [
            "At the top level of the main script, `setTimeout(fn, 0)` vs `setImmediate(fn)` order **depends on process timing**. Never rely on it.",
            "A timer of 0 is treated as 1 ms. Timers are not real-time; a busy loop delays them."
          ],
          qa: [
            ["Explain the Node.js event loop.", "The **event loop** is the libuv loop that lets one JavaScript thread handle many async operations. Each iteration goes through phases: **timers** (due `setTimeout`/`setInterval`), **pending callbacks**, **poll** (wait for and run I/O callbacks), **check** (`setImmediate`) and **close callbacks**.\nBetween every callback Node drains the `process.nextTick` queue and then the promise microtask queue. When nothing is pending, the process exits."],
            ["What happens in the poll phase?", "The **poll phase** collects finished I/O events from the OS and runs their callbacks. If the queue is empty, it either moves on to **check** (when `setImmediate` callbacks are waiting) or **blocks** waiting for I/O until the nearest timer is due."],
            ["Why does `setImmediate` run before `setTimeout(0)` inside an fs callback?", "The fs callback runs in the **poll** phase. The next phase is **check**, where `setImmediate` runs. The timer has to wait until the loop comes back to the **timers** phase. So inside I/O callbacks the order is always immediate first."],
            ["How is Node's event loop different from the browser's?", "Both run sync code then drain microtasks between macrotasks. Node's loop is libuv's and has **named phases** (timers, poll, check...), plus the Node-only **`process.nextTick`** queue that runs before promises and **`setImmediate`**. The browser loop has no phases like these but includes **rendering** steps and `requestAnimationFrame`."]
          ],
          hood: {
            impl: "`uv_run` loops while there are active handles or requests. Node hooks in at each callback boundary to drain the nextTick and microtask queues.",
            diagram: `   ┌───────────────────────────┐
┌─►│ timers                    │ setTimeout / setInterval
│  └─────────────┬─────────────┘
│  ┌─────────────▼─────────────┐
│  │ pending callbacks         │ deferred system callbacks
│  └─────────────┬─────────────┘
│  ┌─────────────▼─────────────┐
│  │ idle, prepare (internal)  │
│  └─────────────┬─────────────┘    ┌──────────────────┐
│  ┌─────────────▼─────────────┐    │ incoming I/O:    │
│  │ poll                      │◄───┤ sockets, files   │
│  └─────────────┬─────────────┘    └──────────────────┘
│  ┌─────────────▼─────────────┐
│  │ check                     │ setImmediate
│  └─────────────┬─────────────┘
│  ┌─────────────▼─────────────┐
└──┤ close callbacks           │ 'close' events
   └───────────────────────────┘
Between EVERY callback: nextTick queue → promise microtasks`,
            points: [
              "Node 11+ drains microtasks after **each** timer or immediate callback (matching browsers). Older versions drained them only between phases.",
              "`server.listen()` or an open socket is an active **handle**; it keeps the loop alive. `timer.unref()` lets the process exit even if that timer is pending."
            ]
          }
        },
        {
          id: "task-ordering", t: "nextTick vs microtasks vs setImmediate vs setTimeout", level: "mid",
          tldr: "Sync code → `process.nextTick` → promise microtasks → timers / I/O / immediates, with both small queues drained after every callback.",
          points: [
            "**`process.nextTick`** runs as soon as the current JavaScript operation finishes, before any promise callback. It is Node-only.",
            "**Microtasks** (`.then`, `await` continuations, `queueMicrotask`) run after the nextTick queue is empty.",
            "Node drains the queues in a loop: all nextTicks, then all microtasks; if microtasks added new nextTicks, those run after the microtask queue empties.",
            "**`setImmediate`** = “run in the check phase of this loop iteration”. **`setTimeout(fn, 0)`** = “run in the timers phase once at least 1 ms has passed”.",
            "Docs advice: prefer `setImmediate` or `queueMicrotask` over `nextTick`; recursive `nextTick` **starves** the event loop because I/O never gets a turn."
          ],
          code: [
            {
              title: "Puzzle 1: the basic order",
              src: `console.log('A sync');
setTimeout(() => console.log('F timeout'), 0);
Promise.resolve().then(() => console.log('D promise'));
queueMicrotask(() => console.log('E queueMicrotask'));
process.nextTick(() => console.log('C nextTick'));
console.log('B sync');`,
            out: `A sync
B sync
C nextTick
D promise
E queueMicrotask
F timeout`
            },
            {
              title: "Puzzle 2: nested queues",
              src: `Promise.resolve().then(() => {
  console.log('promise 1');
  process.nextTick(() => console.log('nextTick inside promise'));
}).then(() => console.log('promise 2'));
process.nextTick(() => {
  console.log('nextTick 1');
  Promise.resolve().then(() => console.log('promise inside nextTick'));
});
setTimeout(() => {
  console.log('timeout 1');
  Promise.resolve().then(() => console.log('promise inside timeout'));
}, 0);
setTimeout(() => console.log('timeout 2'), 0);`,
            out: `nextTick 1
promise 1
promise inside nextTick
promise 2
nextTick inside promise
timeout 1
promise inside timeout
timeout 2`
            },
            {
              title: "Puzzle 3: async/await",
              src: `async function a() {
  console.log('a start');
  await null;
  console.log('a end');
}
console.log('script start');
setImmediate(() => console.log('immediate'));
a();
process.nextTick(() => console.log('tick'));
console.log('script end');`,
            out: `script start
a start
script end
tick
a end
immediate`
            }
          ],
          tips: [
            "`await x` splits the function: everything after it is a **microtask**, even if `x` is not a promise.",
            "The names are misleading: `nextTick` runs **sooner** than `setImmediate`. The Node docs admit the names should have been swapped."
          ],
          qa: [
            ["Difference between `process.nextTick` and `setImmediate`?", "**`process.nextTick`** queues the callback to run right after the current operation, **before** promise callbacks and before the event loop continues. **`setImmediate`** queues it for the **check phase**, after the current poll phase, so I/O can run in between.\nUse `setImmediate` to yield to the loop; use `nextTick` only when something must happen before any other async work (for example emitting an event after the constructor returns)."],
            ["Which runs first: `process.nextTick` or `Promise.then`?", "In CommonJS, **`process.nextTick`** callbacks run first, then promise microtasks. If a promise callback schedules a new `nextTick`, it runs after the **current microtask queue** is fully drained.\nIn an ES module, the main body itself runs inside a microtask-like evaluation, so a top-level promise can appear before a top-level nextTick — another reason not to rely on mixing them."],
            ["What is event loop starvation?", "When a queue that is drained completely keeps refilling itself — for example a recursive `process.nextTick` or a promise chain that never ends — the loop **never reaches the poll phase**. Timers and I/O never run, and the server stops answering even though CPU is busy."],
            ["Predict: `setTimeout(a, 0); setImmediate(b);` at the top of a script.", "It is **non-deterministic**. Entering the loop, if 1 ms has already passed the timer runs first; otherwise `setImmediate` runs first. Inside an I/O callback the answer is always `b` then `a`."]
          ]
        },
        {
          id: "thread-pool", t: "libuv thread pool", level: "adv",
          tldr: "A fixed pool (default 4 threads) runs blocking system work such as file I/O, `dns.lookup`, async crypto and zlib; network sockets do not use it.",
          points: [
            "Uses the pool: **all async `fs` APIs** (except watchers), `dns.lookup()` (so most HTTP client hostname lookups), async **crypto** (`pbkdf2`, `scrypt`, `randomBytes`, `randomFill`, `generateKeyPair`) and async **zlib**.",
            "Does not use the pool: TCP/UDP sockets, HTTP servers, pipes, timers. These use OS async I/O.",
            "Default size is **4**. Set **`UV_THREADPOOL_SIZE`** (max 1024) in the environment **before** Node starts; setting `process.env` inside the app is not reliable because the pool may already exist.",
            "With 4 threads, the 5th concurrent `pbkdf2` call waits in the queue. A slow disk or many `dns.lookup` calls can delay unrelated `fs` work.",
            "`dns.resolve*()` uses c-ares over the network and does **not** use the pool; `dns.lookup()` calls the OS resolver (`getaddrinfo`) on the pool."
          ],
          table: {
            head: ["Operation", "Where it runs", "Can block other users of the pool?"],
            rows: [
              ["`fs.readFile`, `fs.promises.*`", "Thread pool", "Yes"],
              ["`crypto.pbkdf2`, `scrypt`", "Thread pool", "Yes"],
              ["`zlib.gzip` (async)", "Thread pool", "Yes"],
              ["`dns.lookup`", "Thread pool", "Yes"],
              ["`net`, `http` sockets", "OS (epoll/kqueue/IOCP)", "No"],
              ["`crypto.pbkdf2Sync`, `fs.readFileSync`", "Main thread", "Blocks everything"]
            ]
          },
          code: {
            title: "Seeing the pool limit (timings vary per machine)",
            src: `// Run: node pool.js   then: UV_THREADPOOL_SIZE=8 node pool.js
const crypto = require('crypto');
const start = Date.now();

for (let i = 1; i <= 8; i++) {
  crypto.pbkdf2('secret', 'salt', 200_000, 64, 'sha512', () => {
    console.log(\`hash \${i} done after \${Date.now() - start} ms\`);
  });
}
// Default pool (4): hashes finish in two waves (~T, then ~2T).
// Pool of 8 (on a machine with >= 8 cores): all finish at about T.`
          },
          tips: [
            "Raising the pool size helps only if the work is waiting on the pool and you have CPU cores to spare. It does not make JavaScript itself parallel.",
            "If an HTTP client feels slow under load and does many DNS lookups, check for **thread pool saturation** or add DNS caching."
          ],
          qa: [
            ["What is the libuv thread pool and what uses it?", "A fixed set of worker threads (default **4**) that libuv uses for operations the OS cannot do asynchronously in a portable way: **file system** calls, **`dns.lookup`**, CPU-heavy async **crypto** (`pbkdf2`, `scrypt`, `randomBytes`) and async **zlib**. Network I/O does not use it."],
            ["How do you change the thread pool size, and when should you?", "Set the **`UV_THREADPOOL_SIZE`** environment variable when launching the process, for example `UV_THREADPOOL_SIZE=16 node app.js`. Do it when profiling shows pool-bound work queuing (many concurrent file reads, password hashes or gzip). It costs memory per thread and does not help CPU-bound JavaScript."],
            ["Does `http.createServer` use the thread pool for each request?", "No. Sockets are non-blocking at the OS level, so libuv just registers them with **epoll/kqueue/IOCP** and gets notified. Only work like file reads or `dns.lookup` that a handler triggers goes through the pool."]
          ]
        },
        {
          id: "blocking", t: "Blocking the event loop", level: "mid",
          tldr: "Any long synchronous work freezes every request; keep each callback short and move CPU work off the main thread.",
          points: [
            "Common blockers: **sync APIs** (`readFileSync`, `pbkdf2Sync`) in request handlers, `JSON.parse`/`stringify` of huge payloads, **catastrophic regex (ReDoS)**, big sorts or loops, and sync compression.",
            "Symptoms: latency spikes for all users, timers firing late, health checks timing out while CPU sits at 100% on one core.",
            "Fixes: use async APIs; **partition** work into chunks and yield with `setImmediate`; **offload** to `worker_threads` or another service; stream large data instead of loading it all.",
            "Measure with `perf_hooks.monitorEventLoopDelay()`, `--cpu-prof`, or Clinic.js. A loop delay above tens of ms under load is a warning sign.",
            "Sync APIs are fine at **startup** (loading config) and in CLI scripts, where nothing else is waiting."
          ],
          code: {
            title: "A busy loop delays timers; chunking keeps the loop responsive",
            src: `const start = Date.now();
setTimeout(() => {
  const waited = Date.now() - start;
  console.log('timer asked for 10ms, waited >= 200ms:', waited >= 200);
}, 10);

// CPU-bound sync work: nothing else can run until it finishes
const end = Date.now() + 200;
while (Date.now() < end) {}
console.log('busy loop done');

// Fix: split the work into chunks and yield with setImmediate
function sumInChunks(n, done, i = 0, acc = 0) {
  const stop = Math.min(i + 1e5, n);
  for (; i < stop; i++) acc += i;
  if (i < n) setImmediate(sumInChunks, n, done, i, acc);
  else done(acc);
}
sumInChunks(1e6, total => console.log('chunked sum:', total));`,
            out: `busy loop done
timer asked for 10ms, waited >= 200ms: true
chunked sum: 499999500000`
          },
          tips: [
            "Validate input size before `JSON.parse` and limit request body size; attackers can block you with one huge body.",
            "Avoid nested quantifiers like `(a+)+` on user input. Use simple regexes, limits, or a linear-time regex engine library."
          ],
          qa: [
            ["What does “blocking the event loop” mean and how do you detect it?", "It means one callback runs so long that the loop cannot process other callbacks: requests, timers and I/O all wait. You detect it by measuring **event loop delay** (`perf_hooks.monitorEventLoopDelay`, APM tools), seeing late timers, or profiling with `--cpu-prof` / Clinic.js flame graphs."],
            ["A route that hashes passwords with `bcrypt` makes the whole API slow. Why and what do you do?", "If it uses a **sync** hash, it runs on the main thread and blocks every request. Use the **async** version, which runs on the libuv thread pool. If many hashes run at once, the 4-thread pool becomes the bottleneck, so raise `UV_THREADPOOL_SIZE` or move hashing to dedicated workers, and rate-limit the login route."],
            ["How do you run a CPU-heavy task without blocking requests?", "Options in order of preference: move it to a **worker_threads** pool (for example with Piscina), push it to a **job queue** processed by separate worker processes, or split it into chunks with `setImmediate` so the loop can serve other callbacks between chunks."]
          ]
        }
      ]
    },
    {
      g: "Core APIs",
      items: [
        {
          id: "event-emitter", t: "EventEmitter", level: "basic",
          tldr: "`EventEmitter` is Node's built-in pub/sub: `on` registers listeners and `emit` calls them synchronously in order.",
          points: [
            "Most core objects are emitters: servers, sockets, streams, `process`, child processes.",
            "`on`/`addListener`, `once`, `off`/`removeListener`, `prependListener`, `listenerCount`, `eventNames`.",
            "`emit` calls listeners **synchronously** and returns `true` if there were any. Use `setImmediate` or `queueMicrotask` inside a listener for async behavior.",
            "**`'error'` is special**: emitting it with no listener throws the error and can crash the process.",
            "More than 10 listeners for one event prints a **MaxListenersExceededWarning** — usually a sign of a listener leak. Adjust with `setMaxListeners` only if it is intentional.",
            "`events.once(emitter, 'name')` returns a promise; `events.on(emitter, 'name')` returns an async iterator."
          ],
          code: {
            src: `const EventEmitter = require('events');

class Order extends EventEmitter {
  place(id) {
    this.emit('placed', { id });              // listeners run synchronously
    return 'returned after listeners';
  }
}
const o = new Order();
o.on('placed', e => console.log('email for', e.id));
o.once('placed', e => console.log('first order bonus for', e.id));
o.prependListener('placed', () => console.log('audit runs first'));

console.log(o.place(1));
o.place(2);
console.log('listeners now:', o.listenerCount('placed'));

// 'error' with no listener throws
try { o.emit('error', new Error('boom')); }
catch (e) { console.log('thrown:', e.message); }
o.on('error', e => console.log('handled:', e.message));
o.emit('error', new Error('boom again'));`,
            out: `audit runs first
email for 1
first order bonus for 1
returned after listeners
audit runs first
email for 2
listeners now: 2
thrown: boom
handled: boom again`
          },
          tips: [
            "Add listeners per request and forget to remove them = memory leak. Use `once`, remove listeners in cleanup code, or pass `{ signal }` to `events.once(emitter, name, { signal })` so an `AbortController` can cancel the wait.",
            "Arrow-function listeners do not get the emitter as `this`; regular functions do."
          ],
          qa: [
            ["What is EventEmitter and where is it used?", "**EventEmitter** (from `node:events`) implements the observer pattern: objects `emit` named events and listeners subscribe with `on`. HTTP servers (`'request'`), streams (`'data'`, `'end'`), `process` (`'exit'`) and sockets are all emitters."],
            ["Are EventEmitter listeners synchronous or asynchronous?", "**Synchronous**. `emit()` calls every listener in registration order before returning. Only the work a listener schedules (I/O, timers) is async. This surprises people who expect events to be queued like DOM events."],
            ["What happens if an `'error'` event is emitted with no listener?", "The emitter **throws** the error. If nothing catches it, it becomes an uncaught exception and the process crashes. Always attach an `'error'` listener to streams, sockets and custom emitters."],
            ["What does “MaxListenersExceededWarning: possible EventEmitter memory leak” mean?", "More than 10 listeners were added for one event on one emitter. Usually code adds a listener inside a loop or per request and never removes it. Fix the leak (use `once`, remove listeners); raise the limit only when many listeners are intended."]
          ]
        },
        {
          id: "buffer", t: "Buffer & binary data", level: "basic",
          tldr: "A Buffer is a fixed-length chunk of raw bytes outside the V8 heap, used for files, sockets, crypto and encodings.",
          points: [
            "`Buffer` is a subclass of **`Uint8Array`**, so typed-array methods work. Its memory lives outside the JS heap (counted in `external` / `arrayBuffers`).",
            "Create: `Buffer.from(string, encoding)`, `Buffer.from(array)`, `Buffer.alloc(n)` (zero-filled), `Buffer.allocUnsafe(n)` (fast, may contain old data).",
            "Encodings: `utf8` (default), `hex`, `base64`, `base64url`, `latin1`, `ascii`, `utf16le`.",
            "`buf.length` is **bytes**, not characters. `'é'` is 2 bytes in UTF-8; use `Buffer.byteLength(str)`.",
            "`subarray`/`slice` return a **view** sharing memory; changes show up in the original. Copy with `Buffer.from(buf)`."
          ],
          code: {
            src: `const b = Buffer.from('héllo', 'utf8');
console.log(b);
console.log(b.length, 'bytes vs', 'héllo'.length, 'chars');
console.log(b.toString('hex'));
console.log(Buffer.from('hi').toString('base64'), Buffer.from('aGk=', 'base64').toString());

const z = Buffer.alloc(4);          // zero-filled, safe
z.writeUInt16BE(0x1234, 0);
console.log(z, z.readUInt16BE(0));

const s = b.subarray(0, 1);         // shares memory with b
s[0] = 0x48;                         // 'H'
console.log(b.toString());
console.log(Buffer.concat([Buffer.from('a'), Buffer.from('b')]).toString());
console.log(b instanceof Uint8Array, Buffer.byteLength('€'));`,
            out: `<Buffer 68 c3 a9 6c 6c 6f>
6 bytes vs 5 chars
68c3a96c6c6f
aGk= hi
<Buffer 12 34 00 00> 4660
Héllo
ab
true 3`
          },
          tips: [
            "Never send `allocUnsafe` memory to a client before filling it; it can leak old data such as secrets.",
            "When concatenating stream chunks of text, collect Buffers and decode once (or use `setEncoding('utf8')`) so multi-byte characters split across chunks are not corrupted."
          ],
          qa: [
            ["What is a Buffer and why does Node need it?", "A **Buffer** is a fixed-size sequence of raw bytes. JavaScript strings are text; files, TCP packets, images and crypto output are bytes. Buffers let Node read and write binary data efficiently, and they are the default chunk type for streams."],
            ["Difference between `Buffer.alloc` and `Buffer.allocUnsafe`?", "`Buffer.alloc(n)` returns **zero-filled** memory. `Buffer.allocUnsafe(n)` skips the zeroing, so it is faster but may contain **old memory contents**. Use `allocUnsafe` only if you overwrite every byte before reading or sending it."],
            ["Why can `buf.length` differ from `str.length`?", "`str.length` counts UTF-16 code units; `buf.length` counts **bytes** in the chosen encoding. Non-ASCII characters take 2–4 bytes in UTF-8, so `'héllo'` is 5 characters but 6 bytes."]
          ]
        },
        {
          id: "fs", t: "fs: sync vs callback vs promises", level: "basic",
          tldr: "Three flavours of the same API: `fs.xSync` blocks, `fs.x(cb)` uses error-first callbacks, `fs/promises` returns promises for async/await.",
          points: [
            "**Sync** (`readFileSync`): simplest, blocks the event loop. OK for startup and CLIs, wrong in request handlers.",
            "**Callback** (`readFile(path, cb)`): non-blocking, error-first. Oldest style, easy to nest into callback hell.",
            "**Promises** (`require('fs/promises')` or `fs.promises`): non-blocking, works with `await` and `Promise.all`. Default choice in modern code.",
            "`readFile` loads the whole file into memory. For large files use **streams** (`createReadStream`) or `FileHandle.readLines()`.",
            "`fs.existsSync` is fine, but checking before opening is a race condition. Just open the file and handle `ENOENT`.",
            "`fs.watch` uses OS notifications and is not consistent across platforms; tools like chokidar smooth it out."
          ],
          table: {
            head: ["Style", "Example", "Blocks loop?", "Error handling"],
            rows: [
              ["Sync", "`fs.readFileSync(p, 'utf8')`", "Yes", "`try/catch`"],
              ["Callback", "`fs.readFile(p, 'utf8', cb)`", "No (thread pool)", "`cb(err, data)`"],
              ["Promise", "`await fsp.readFile(p, 'utf8')`", "No (thread pool)", "`try/catch` around `await`"],
              ["Stream", "`fs.createReadStream(p)`", "No", "`'error'` event / `pipeline`"]
            ]
          },
          code: {
            src: `const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const file = path.join(__dirname, 'notes.txt');

// 1. Sync: blocks the thread. Fine for startup config and CLI scripts.
fs.writeFileSync(file, 'line 1\\n');
console.log('sync:', JSON.stringify(fs.readFileSync(file, 'utf8')));

// 2. Callback: non-blocking, error-first
fs.appendFile(file, 'line 2\\n', (err) => {
  if (err) throw err;
  console.log('callback: appended');
  main();
});

// 3. Promises: non-blocking, works with async/await
async function main() {
  await fsp.appendFile(file, 'line 3\\n');
  const text = await fsp.readFile(file, 'utf8');
  console.log('promises:', text.trim().split('\\n'));
  const stat = await fsp.stat(file);
  console.log('size:', stat.size, 'isFile:', stat.isFile());
  await fsp.rm(file);
  console.log('exists after rm:', fs.existsSync(file));
}
console.log('end of script');`,
            out: `sync: "line 1\\n"
end of script
callback: appended
promises: [ 'line 1', 'line 2', 'line 3' ]
size: 21 isFile: true
exists after rm: false`
          },
          tips: [
            "Use `path.join(__dirname, 'file')` (or `import.meta.dirname`) instead of a relative path; relative paths resolve against `process.cwd()`, not the file's folder.",
            "`util.promisify(fn)` converts any error-first callback function into a promise-returning one."
          ],
          qa: [
            ["Difference between `fs.readFile` and `fs.readFileSync`?", "`readFileSync` **blocks** the main thread until the file is read and returns the data (errors are thrown). `readFile` starts the read on the libuv **thread pool** and returns immediately; the result arrives in a callback. In a server, a sync read stalls every concurrent request."],
            ["Difference between `fs.readFile` and `fs.createReadStream`?", "`readFile` buffers the **entire file** in memory before giving it to you. `createReadStream` reads it in **chunks** (64 KiB by default for fs streams), so memory stays flat and you can start processing or piping to a response immediately. Use streams for large or unknown-size files."],
            ["What is callback hell and how do you avoid it?", "Deeply nested callbacks, each depending on the previous result, with error checks at every level. Avoid it with **promises and async/await** (`fs/promises`, `util.promisify`), small named functions, and `Promise.all` for independent work."]
          ]
        },
        {
          id: "streams", t: "Streams, backpressure & pipeline", level: "mid",
          tldr: "Streams process data piece by piece; backpressure stops a fast producer from flooding a slow consumer, and `pipeline` wires it all up safely.",
          points: [
            "**Readable** (source: `fs.createReadStream`, `req`), **Writable** (sink: `res`, file), **Duplex** (both, independent: TCP socket), **Transform** (duplex where output is computed from input: gzip, cipher).",
            "Readables run in **paused** or **flowing** mode. Adding a `'data'` listener or calling `pipe` switches to flowing; `for await...of` is the modern way to consume.",
            "**Backpressure**: `writable.write()` returns `false` once the internal buffer reaches `highWaterMark`. Stop writing and wait for `'drain'`.",
            "`highWaterMark` default: 64 KiB for byte streams since Node 22 (16 KiB before), 16 objects in object mode.",
            "**`stream.pipeline(a, b, c, cb)`** or `require('stream/promises').pipeline` handles backpressure, forwards errors, and destroys all streams on failure. Plain `.pipe()` does not forward errors.",
            "`Readable.from(iterable)` builds a stream from arrays or async generators. Web Streams (`ReadableStream`) also exist for `fetch` compatibility."
          ],
          table: {
            head: ["Type", "Reads", "Writes", "Examples"],
            rows: [
              ["Readable", "Yes", "No", "`fs.createReadStream`, `http.IncomingMessage`, `process.stdin`"],
              ["Writable", "No", "Yes", "`fs.createWriteStream`, `http.ServerResponse`, `process.stdout`"],
              ["Duplex", "Yes", "Yes (independent)", "`net.Socket`, TLS socket"],
              ["Transform", "Yes", "Yes (output derived from input)", "`zlib.createGzip()`, `crypto.createCipheriv()`"]
            ]
          },
          code: [
            {
              title: "Custom Transform with pipeline",
              src: `const { Readable, Transform, Writable, pipeline } = require('stream');

const source = Readable.from(['apple', 'kiwi', 'banana']);   // object mode

const upper = new Transform({
  objectMode: true,
  transform(chunk, enc, cb) {
    if (chunk === 'kiwi') return cb();                 // drop a chunk
    cb(null, chunk.toUpperCase());
  }
});

const collected = [];
const sink = new Writable({
  objectMode: true,
  write(chunk, enc, cb) { collected.push(chunk); cb(); }
});

pipeline(source, upper, sink, (err) => {
  if (err) return console.error('failed:', err);
  console.log('done:', collected);
});`,
            out: `done: [ 'APPLE', 'BANANA' ]`
            },
            {
              title: "Backpressure: write() returns false, wait for 'drain'",
              src: `const { Writable } = require('stream');

const slow = new Writable({
  highWaterMark: 4,                                    // bytes buffered before "full"
  write(chunk, enc, cb) { setTimeout(cb, 1); }        // slow consumer
});

let i = 0;
function writeMore() {
  while (i < 5) {
    const ok = slow.write('ab');                       // false = buffer is full
    console.log('write', i++, 'ok =', ok, 'buffered =', slow.writableLength);
    if (!ok) return slow.once('drain', () => { console.log('drain'); writeMore(); });
  }
  slow.end(() => console.log('finished'));
}
writeMore();`,
            out: `write 0 ok = true buffered = 2
write 1 ok = false buffered = 4
drain
write 2 ok = true buffered = 2
write 3 ok = false buffered = 4
drain
write 4 ok = true buffered = 2
finished`
            },
            {
              title: "stream/promises pipeline + async iteration",
              src: `const { pipeline } = require('stream/promises');
const { Readable, Writable } = require('stream');
const zlib = require('zlib');

async function main() {
  const chunks = [];
  await pipeline(
    Readable.from([Buffer.from('hello '.repeat(1000))]),
    zlib.createGzip(),
    new Writable({ write(c, e, cb) { chunks.push(c); cb(); } })
  );
  const gz = Buffer.concat(chunks);
  console.log('gzip smaller:', gz.length < 6000);
  console.log('round trip ok:', zlib.gunzipSync(gz).toString() === 'hello '.repeat(1000));

  // async iteration over a readable
  let n = 0;
  for await (const chunk of Readable.from(['a', 'b', 'c'])) n += chunk.length;
  console.log('chars:', n);
}
main();`,
            out: `gzip smaller: true
round trip ok: true
chars: 3`
            }
          ],
          tips: [
            "Ignoring the return value of `write()` works in tests and then eats all memory in production when the client is slow.",
            "Serve big files with `pipeline(fs.createReadStream(p), res, cb)`, not `res.end(fs.readFileSync(p))`."
          ],
          qa: [
            ["What are streams and why use them?", "**Streams** are objects that move data in **chunks** over time instead of all at once. They keep memory usage constant for large data, let you start processing before everything arrives, and compose with `pipeline` (read file → gzip → HTTP response)."],
            ["Name the 4 types of streams.", "**Readable** (data source), **Writable** (destination), **Duplex** (independent read and write sides, like a TCP socket) and **Transform** (a Duplex whose output is computed from its input, like gzip)."],
            ["What is backpressure and how does Node handle it?", "**Backpressure** is when the consumer is slower than the producer. Each Writable buffers up to `highWaterMark`; when it is full, `write()` returns **false**. A well-behaved producer pauses until the `'drain'` event. `pipe` and `pipeline` do this for you automatically, which is why you should use them instead of manual `'data'` handlers."],
            ["Why prefer `stream.pipeline` over `.pipe()`?", "`.pipe()` handles backpressure but **does not propagate errors** or clean up: if the destination fails, the source stays open and leaks a file descriptor. **`pipeline`** forwards the first error to one callback (or rejects its promise) and destroys every stream in the chain."]
          ],
          hood: {
            impl: "Each stream keeps an internal buffer measured against `highWaterMark`; `write()` reports `false` when the buffer is full, and `pipe` pauses the source until `'drain'`.",
            diagram: `Readable (fast disk)          Writable (slow client)
┌──────────────────┐  chunk   ┌──────────────────────────┐
│ read() ──────────┼─────────►│ write(chunk) ─► buffer   │
│                  │          │ [■■■■■■■■] = hwm (full)  │
│ pause()  ◄───────┼──false───┤ returns false            │
│                  │          │ socket flushes ...       │
│ resume() ◄───────┼──'drain'─┤ buffer below hwm         │
└──────────────────┘          └──────────────────────────┘
pipeline(src, transform, dest, cb): same flow at each hop,
plus: first error → destroy all streams → cb(err)`,
            points: [
              "`highWaterMark` is a threshold, not a hard cap. You can still write when `write()` returned false; the data is just buffered in memory.",
              "Readables have a buffer too: `push()` returns `false` when the readable buffer is full, telling the source to stop producing."
            ]
          }
        },
        {
          id: "http-server", t: "The http module: building a server", level: "basic",
          tldr: "`http.createServer(handler)` calls your handler with a Readable request and a Writable response for every incoming request.",
          points: [
            "`req` is an `IncomingMessage` (Readable): `req.method`, `req.url`, `req.headers`. The body arrives as a stream of chunks.",
            "`res` is a `ServerResponse` (Writable): `res.statusCode`, `res.setHeader`, `res.writeHead`, `res.write`, `res.end`. Forgetting `res.end()` leaves the client hanging.",
            "Parse URLs with the WHATWG `URL` class; `url.parse()` is deprecated.",
            "Keep-alive connections are reused by default; tune `server.keepAliveTimeout` and `headersTimeout` behind load balancers.",
            "Frameworks (Express, Fastify, Koa, NestJS) add routing, body parsing and middleware on top of this same API.",
            "Global **`fetch`** (built on Undici) is the built-in HTTP client; it is stable since Node 21."
          ],
          code: {
            title: "Routing, JSON, request body, and a client with fetch",
            src: `const http = require('http');

const server = http.createServer((req, res) => {
  const url = new URL(req.url, \`http://\${req.headers.host}\`);
  if (req.method === 'GET' && url.pathname === '/hello') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ hi: url.searchParams.get('name') }));
  }
  if (req.method === 'POST' && url.pathname === '/echo') {
    let body = '';
    req.setEncoding('utf8');
    req.on('data', chunk => body += chunk);          // req is a Readable stream
    req.on('end', () => { res.writeHead(201); res.end(body.toUpperCase()); });
    return;
  }
  res.statusCode = 404;
  res.end('not found');
});

server.listen(0, async () => {                       // port 0 = any free port
  const base = \`http://localhost:\${server.address().port}\`;
  const r1 = await fetch(\`\${base}/hello?name=ana\`);
  console.log(r1.status, r1.headers.get('content-type'), await r1.json());
  const r2 = await fetch(\`\${base}/echo\`, { method: 'POST', body: 'ping' });
  console.log(r2.status, await r2.text());
  const r3 = await fetch(\`\${base}/nope\`);
  console.log(r3.status, await r3.text());
  server.close(() => console.log('server closed'));
});`,
            out: `200 application/json { hi: 'ana' }
201 PING
404 not found
server closed`
          },
          tips: [
            "Always cap body size and set timeouts; a slow client sending a body byte by byte can hold connections open (Slowloris-style).",
            "Set `server.keepAliveTimeout` higher than the load balancer's idle timeout (for example AWS ALB's 60 s) to avoid random 502s."
          ],
          qa: [
            ["How do you create an HTTP server without Express?", "Call **`http.createServer((req, res) => {...})`** and then `server.listen(port)`. In the handler read `req.method` and `req.url` to route, read the body by listening to `'data'`/`'end'` (or `for await`), and reply with `res.writeHead(status, headers)` and `res.end(body)`."],
            ["How do you read a POST body in plain Node?", "`req` is a Readable stream, so collect chunks: `for await (const chunk of req) chunks.push(chunk)`, then `Buffer.concat(chunks).toString()` and `JSON.parse` it. Enforce a **maximum size** and handle parse errors with a 400."],
            ["What does Express add on top of the http module?", "Routing by method and path, a **middleware** chain (`app.use`), helpers such as `res.json` and `res.status`, body parsers, error-handling middleware and an ecosystem of plugins. Under the hood every request is still `http.IncomingMessage` and `http.ServerResponse`."]
          ]
        }
      ]
    },
    {
      g: "Errors & the process",
      items: [
        {
          id: "error-handling", t: "Error handling: callbacks, promises & process events", level: "mid",
          tldr: "Handle errors where they happen (error-first callbacks, try/catch around await, 'error' events); treat process-level handlers as a last resort before exiting.",
          points: [
            "**Error-first callbacks**: `cb(err, result)`. Always check `err` first and `return` after handling it.",
            "**Promises**: `.catch()` or `try/catch` around `await`. A `try/catch` does **not** catch errors thrown later inside a callback or timer.",
            "**Emitters and streams** report errors through the `'error'` event; without a listener, the process crashes.",
            "**`unhandledRejection`**: since Node 15 the default mode is `throw`, so an unhandled rejection **crashes** the process.",
            "**`uncaughtException`**: last-chance handler. The app may be in an unknown state; log, flush, close the server, and **exit** (`process.exit(1)`). Let PM2, systemd or Kubernetes restart it.",
            "**Operational errors** (network down, bad input, ENOENT) are expected; handle them. **Programmer errors** (TypeError, undefined property) are bugs; crash and fix."
          ],
          code: {
            title: "All four mechanisms in order",
            src: `const fs = require('fs');

process.on('unhandledRejection', (reason) => {
  console.log('2. unhandledRejection:', reason.message);
});
process.on('uncaughtException', (err, origin) => {
  console.log('5. uncaughtException:', err.message, '|', origin);
});

// 1. Error-first callback: check err before using data
fs.readFile('/no/such/file', (err, data) => {
  if (err) {
    console.log('3. callback err:', err.code);
    return load();
  }
});

// 2. Promises + async/await: use try/catch
async function load() {
  try {
    await fs.promises.readFile('/no/such/file');
  } catch (err) {
    console.log('4. await err:', err.code);
    setTimeout(() => { throw new Error('thrown in a timer'); });
  }
}

// 3. A rejection nobody handles
Promise.reject(new Error('nobody caught me'));
console.log('1. sync done');`,
            out: `1. sync done
2. unhandledRejection: nobody caught me
3. callback err: ENOENT
4. await err: ENOENT
5. uncaughtException: thrown in a timer | uncaughtException`
          },
          tips: [
            "Throw `Error` objects, not strings; strings have no stack trace. Use `new Error('msg', { cause: err })` to keep the original error when wrapping.",
            "`async` route handlers in Express 4 need a wrapper or `try/catch`; Express 5 forwards rejected promises to error middleware automatically."
          ],
          qa: [
            ["What is the error-first callback pattern?", "The Node callback convention where the **first argument is an error** (or `null`) and later arguments are results: `fs.readFile(p, (err, data) => {...})`. The caller must check `err` before using `data`. `util.promisify` relies on this convention."],
            ["Difference between `uncaughtException` and `unhandledRejection`?", "`uncaughtException` fires when a **thrown error** bubbles up to the event loop with no `catch`. `unhandledRejection` fires when a **promise rejects** and no handler is attached by the end of the microtask turn.\nIn modern Node both crash the process by default. Use the handlers to **log and shut down gracefully**, not to keep running."],
            ["Should you keep the process running after `uncaughtException`?", "No. The exception may have left resources half-updated (open transactions, locks, partial writes). The safe pattern is: log with full context, stop accepting new requests, finish or abort in-flight work, then **exit with a non-zero code** and let a supervisor start a clean process."],
            ["Why doesn't `try/catch` catch an error thrown in a `setTimeout` callback?", "`try/catch` only covers code running **synchronously** inside the `try` block. The timer callback runs later from the event loop, after the `try` block has finished, on a different call stack. Catch errors inside the callback, or use promises and `await` so the error flows back to you."]
          ]
        },
        {
          id: "process", t: "process, environment variables & signals", level: "mid",
          tldr: "`process` is the global handle to the running Node process: argv, env, exit codes, stdio, memory, and OS signals for graceful shutdown.",
          points: [
            "`process.argv` (array of CLI args), `process.env` (env vars; **always strings**), `process.cwd()`, `process.pid`, `process.platform`, `process.version`.",
            "`process.exitCode = 1` sets the exit code and lets pending work finish. `process.exit(1)` stops **immediately**, possibly cutting off async logging.",
            "`--env-file=.env` loads a dotenv file without the `dotenv` package (Node 20.6+). `process.loadEnvFile()` does it from code (21.7+ / 20.12+).",
            "Signals: **SIGTERM** (polite stop: Docker, Kubernetes, PM2), **SIGINT** (Ctrl+C), SIGKILL (cannot be caught). Adding a listener replaces Node's default exit behaviour.",
            "**Graceful shutdown**: on SIGTERM stop accepting connections (`server.close()`), finish in-flight requests, close DB pools, then exit, with a hard timeout as a safety net.",
            "Events: `'exit'` (sync work only), `'beforeExit'` (loop is empty, can schedule more), `'warning'`."
          ],
          code: {
            title: "argv, env and a SIGTERM handler",
            src: `const { execFileSync } = require('child_process');

// Run a child node process so we can pass argv and env safely
const child = \`
  console.log('argv:', process.argv.slice(1));
  console.log('env:', process.env.APP_MODE ?? 'unset', process.env.PORT ?? 'unset');
  const port = Number(process.env.PORT) || 3000;    // env values are always strings
  console.log('port + 1 =', port + 1);
\`;
const out = execFileSync(process.execPath, ['-e', child, '--', '--verbose', 'build'], {
  env: { ...process.env, APP_MODE: 'prod', PORT: '8080' },
  encoding: 'utf8'
});
process.stdout.write(out);

// Graceful shutdown pattern
process.on('SIGTERM', () => {
  console.log('SIGTERM: stop accepting work, finish in-flight, exit');
  process.exitCode = 0;
});
process.on('exit', (code) => console.log('exit event, code', code));
process.kill(process.pid, 'SIGTERM');                // simulate \`kill <pid>\`
setTimeout(() => console.log('still alive: handler replaced default exit'), 20);`,
            out: `argv: [ '--verbose', 'build' ]
env: prod 8080
port + 1 = 8081
SIGTERM: stop accepting work, finish in-flight, exit
still alive: handler replaced default exit
exit event, code 0`
          },
          tips: [
            "In Docker, run `node` as PID 1 directly (or with `--init` / tini). If a shell script wraps it without `exec`, SIGTERM never reaches Node and the container is killed after the grace period.",
            "Validate config at startup (required env vars, types) and fail fast with a clear message."
          ],
          qa: [
            ["How do you read command-line arguments and environment variables?", "`process.argv` is an array: `[nodePath, scriptPath, ...args]`, so user args start at index 2. Use `util.parseArgs` or a library to parse flags. `process.env.NAME` reads environment variables; values are **strings** (or `undefined`), so convert numbers and booleans yourself."],
            ["How do you implement graceful shutdown in Node?", "Listen for **SIGTERM** and **SIGINT**. In the handler: mark the app as not ready (fail health checks), call `server.close()` so no new connections are accepted, wait for in-flight requests, close DB/queue connections, then `process.exit(0)`. Add a `setTimeout(...).unref()` that force-exits after, say, 10–30 s."],
            ["Difference between `process.exit()` and `process.exitCode`?", "`process.exit(code)` terminates **right away**, even if writes to stdout or a log file are still pending. Setting `process.exitCode = code` lets the event loop drain naturally and then exits with that code. Prefer `exitCode` unless you must stop immediately."]
          ]
        },
        {
          id: "security", t: "Security basics", level: "mid",
          tldr: "Validate all input, never build commands or queries from strings, keep secrets out of code, and treat your dependencies as part of your attack surface.",
          points: [
            "**Injection**: use parameterized SQL queries; use `execFile`/`spawn` with an args array instead of `exec` with string concatenation.",
            "**Path traversal**: resolve user paths against a root and check the result stays inside it.",
            "**Prototype pollution**: deep-merging untrusted JSON can set `__proto__` / `constructor.prototype`. Use schema validation, `Object.create(null)` or `Map`, and patched libraries.",
            "**DoS**: limit body size, add timeouts and rate limits, avoid ReDoS-prone regexes, never do unbounded sync work on user input.",
            "**Secrets** in env vars or a secret manager, never in git. Hash passwords with **bcrypt, scrypt or argon2**; compare secrets with `crypto.timingSafeEqual`.",
            "**Supply chain**: `npm audit`, lockfiles, `npm ci`, few dependencies, `--ignore-scripts` when possible. Use security headers (Helmet) and CORS with an allow-list in HTTP apps.",
            "The **permission model** (`--permission`, stable flag name since Node 24) can restrict file system, child process and worker access for a process."
          ],
          code: {
            title: "Path traversal, password hashing and prototype pollution",
            src: `const path = require('path');
const crypto = require('crypto');

// 1. Path traversal: resolve, then confirm the result stays inside the root
const ROOT = path.resolve('/srv/uploads');
function safePath(userInput) {
  const full = path.resolve(ROOT, userInput);
  if (!full.startsWith(ROOT + path.sep)) throw new Error('blocked: ' + userInput);
  return full;
}
console.log(safePath('cat.png'));
try { safePath('../../etc/passwd'); } catch (e) { console.log(e.message); }

// 2. Password hashing: slow KDF + random salt, compare in constant time
function hash(pw, salt = crypto.randomBytes(16)) {
  return { salt, key: crypto.scryptSync(pw, salt, 32) };
}
const stored = hash('s3cret!');
const check = pw => crypto.timingSafeEqual(hash(pw, stored.salt).key, stored.key);
console.log(check('s3cret!'), check('guess'));

// 3. Prototype pollution: plain JSON.parse keeps __proto__ as own data
const evil = JSON.parse('{"__proto__": {"isAdmin": true}}');
const merged = Object.assign({}, evil);              // naive merge sets the prototype
console.log(merged.isAdmin, ({}).isAdmin);
const safe = Object.assign(Object.create(null), evil);
console.log(Object.keys(safe), safe.isAdmin);         // stays plain data`,
            out: `/srv/uploads/cat.png
blocked: ../../etc/passwd
true false
true undefined
[ '__proto__' ] undefined`
          },
          tips: [
            "Do not run Node as root in containers. Use a non-root user and a read-only file system where possible.",
            "`eval`, `new Function` and `vm` are not security sandboxes for untrusted code."
          ],
          qa: [
            ["What are common security risks in Node.js apps?", "**Injection** (SQL/NoSQL/command), **path traversal**, **prototype pollution**, **ReDoS** and other event-loop DoS, **vulnerable or malicious dependencies**, leaked secrets, weak password storage, missing rate limits, and misconfigured CORS or headers."],
            ["How do you safely run a shell command with user input?", "Avoid `exec`, which runs a **shell** and interprets `;`, `&&` and backticks. Use **`execFile` or `spawn`** with the command and an **array of arguments** so no shell parsing happens, and validate the input against an allow-list."],
            ["What is prototype pollution?", "An attack where untrusted input such as `{\"__proto__\": {\"isAdmin\": true}}` is merged recursively into an object, adding properties to **`Object.prototype`** that then appear on every object. Defend with input schemas, rejecting `__proto__`/`constructor` keys, null-prototype objects or `Map`, and `node --disable-proto=delete`."]
          ]
        }
      ]
    },
    {
      g: "Concurrency, scaling & production",
      items: [
        {
          id: "child-worker-cluster", t: "child_process vs worker_threads vs cluster", level: "adv",
          tldr: "child_process runs another program, worker_threads runs JavaScript in parallel threads inside one process, and cluster forks copies of your server to share one port.",
          points: [
            "**child_process**: `spawn` (streams output), `exec` (runs in a shell, buffers output), `execFile` (no shell), `fork` (a new Node process with an IPC channel). Separate memory, separate V8.",
            "**worker_threads**: real threads in the same process, each with its own V8 isolate and event loop. Communicate with `postMessage` (structured clone), share memory with `SharedArrayBuffer` + `Atomics`, or **transfer** `ArrayBuffer`s with zero copy.",
            "**cluster**: the primary process `fork`s N workers that all listen on the same port. The primary distributes connections (round-robin on everything except Windows).",
            "Use **workers** for CPU-bound JavaScript (image resize, parsing, hashing). Use **cluster** (or many containers) to use all cores for an I/O server. Use **child_process** to run other binaries (ffmpeg, git).",
            "Workers are expensive to start; use a **pool** (Piscina) instead of one worker per request."
          ],
          table: {
            head: ["", "child_process", "worker_threads", "cluster"],
            rows: [
              ["Unit", "OS process", "Thread in same process", "OS process (Node)"],
              ["Memory", "Separate", "Separate heaps, can share `SharedArrayBuffer`", "Separate"],
              ["Communication", "stdio, IPC (`fork`)", "`postMessage`, shared memory", "IPC with primary"],
              ["Startup cost", "High", "Medium", "High"],
              ["Best for", "Running other programs", "CPU-heavy JS", "Scaling an HTTP server across cores"],
              ["Crash isolation", "Full", "Worker error is catchable; OOM can kill all", "Full; primary can refork"]
            ]
          },
          code: [
            {
              title: "worker_threads: CPU work off the main thread",
              src: `const { Worker, isMainThread } = require('worker_threads');

// Worker code inline (eval: true) so the example is one file
const workerCode = \`
  const { parentPort, workerData } = require('worker_threads');
  function fib(n) { return n < 2 ? n : fib(n - 1) + fib(n - 2); }
  parentPort.postMessage({ n: workerData, result: fib(workerData) });
\`;

function runFib(n) {
  return new Promise((resolve, reject) => {
    const w = new Worker(workerCode, { eval: true, workerData: n });
    w.once('message', resolve);
    w.once('error', reject);
  });
}

async function main() {
  console.log('main thread?', isMainThread);
  const ticker = setInterval(() => {}, 10);          // event loop stays free meanwhile
  const results = await Promise.all([30, 25, 20].map(runFib));
  clearInterval(ticker);
  console.log(results);
}
main();`,
            out: `main thread? true
[
  { n: 30, result: 832040 },
  { n: 25, result: 75025 },
  { n: 20, result: 6765 }
]`
            },
            {
              title: "child_process: spawn vs execFile",
              src: `const { spawn, execFile } = require('child_process');

// spawn: streams stdout/stderr, good for long or large output
const ls = spawn(process.execPath, ['-e', 'console.log("from child", process.pid !== ' + process.pid + ')']);
ls.stdout.on('data', d => process.stdout.write('spawn -> ' + d));
ls.on('close', code => {
  console.log('spawn exit code', code);

  // execFile: buffers output, no shell (safer than exec with user input)
  execFile(process.execPath, ['-p', '6 * 7'], (err, stdout) => {
    console.log('execFile ->', stdout.trim());
  });
});`,
            out: `spawn -> from child true
spawn exit code 0
execFile -> 42`
            },
            {
              title: "cluster: N processes share one port",
              src: `const cluster = require('cluster');
const http = require('http');

if (cluster.isPrimary) {
  const seen = [];
  for (let i = 0; i < 2; i++) cluster.fork();
  cluster.on('message', (worker, msg) => {
    seen.push(msg);
    if (seen.length === 2) {
      console.log('primary saw:', seen.sort());
      for (const id in cluster.workers) cluster.workers[id].kill();
    }
  });
  let exited = 0;
  cluster.on('exit', () => { if (++exited === 2) console.log('all workers exited'); });
} else {
  // Every worker listens on the SAME port; the primary hands out connections
  const server = http.createServer((req, res) => res.end(\`pid \${process.pid}\`));
  server.listen(0, () => process.send(\`worker \${cluster.worker.id} listening\`));
}`,
            out: `primary saw: [ 'worker 1 listening', 'worker 2 listening' ]
all workers exited`
            }
          ],
          tips: [
            "Workers do not help I/O-bound code; the event loop already handles that concurrently.",
            "In Kubernetes, prefer **one process per container** and scale replicas, instead of cluster inside a container. It gives cleaner metrics, limits and restarts."
          ],
          qa: [
            ["Difference between worker_threads and cluster?", "**worker_threads** creates threads inside **one process** to run CPU-heavy JavaScript in parallel; they can share memory. **cluster** forks **multiple processes** of the whole app so an I/O-bound server can use all CPU cores behind one port; they share nothing except IPC messages.\nRule: CPU task → workers; scale a web server → cluster/PM2/replicas."],
            ["Difference between `spawn`, `exec`, `execFile` and `fork`?", "**`spawn`** starts a process and streams its stdout/stderr (good for big or long output). **`exec`** runs a command **in a shell** and buffers the output (convenient but injection-prone). **`execFile`** is like exec but without a shell. **`fork`** is a special spawn for Node scripts that sets up an **IPC channel** (`process.send`/`'message'`)."],
            ["How does cluster let multiple processes listen on the same port?", "The **primary** process owns the listening socket. On most platforms it accepts connections and hands them to workers in **round-robin** order over IPC. (On Windows, or if you change `schedulingPolicy`, workers get the shared handle and the OS decides.) Workers see an ordinary `server.listen` call."],
            ["How do you share data between worker threads?", "By default `postMessage` **copies** data with the structured clone algorithm. To avoid copying you can **transfer** an `ArrayBuffer` (ownership moves) or use a **`SharedArrayBuffer`** that both threads read and write, coordinating with `Atomics`. Objects with functions or class prototypes are not shared."]
          ],
          hood: {
            impl: "Each worker thread gets its own V8 isolate, heap and libuv loop; a MessagePort links it to the parent. Cluster workers are full processes connected to the primary by an IPC pipe.",
            diagram: `worker_threads (one process)       cluster (many processes)
┌─────────────────────────────┐    ┌─────────────┐ :3000
│ main isolate + event loop   │    │  primary    │◄── clients
│   ▲ postMessage / transfer  │    └─┬────┬────┬─┘
│   ▼                         │  IPC │    │    │ round-robin
│ worker 1 isolate + loop     │    ┌─▼─┐┌─▼─┐┌─▼─┐
│ worker 2 isolate + loop     │    │W1 ││W2 ││W3 │ own heap,
│ SharedArrayBuffer (shared)  │    └───┘└───┘└───┘ own loop
└─────────────────────────────┘`,
            points: [
              "A worker's uncaught error emits `'error'` on the `Worker` object in the parent; the main thread survives.",
              "Cluster workers share **no memory**, so in-memory sessions and caches diverge. Put shared state in Redis or a database."
            ]
          }
        },
        {
          id: "scaling", t: "Scaling in production: PM2, load balancing, statelessness", level: "adv",
          tldr: "Scale Node horizontally: one process per core or container, a load balancer in front, and no in-process state that has to be shared.",
          points: [
            "**Vertical**: one Node process uses one core for JavaScript. Use cluster or PM2 cluster mode to run one process per core on a VM.",
            "**Horizontal**: run many instances (VMs, containers, pods) behind a **load balancer** (Nginx, HAProxy, cloud LB, Kubernetes Service).",
            "**PM2**: process manager that restarts crashed apps, runs cluster mode (`-i max`), does zero-downtime reloads (`pm2 reload`), log handling and startup scripts.",
            "**Stateless** instances: sessions in Redis or JWTs, uploads in object storage, caches in Redis, scheduled jobs with a distributed lock or a single scheduler.",
            "WebSockets need **sticky sessions** or a pub/sub adapter (for example Redis) so messages reach users connected to other instances.",
            "Offload slow work to **queues** (BullMQ, SQS, Kafka) and add caching, connection pooling and timeouts to downstream calls."
          ],
          code: {
            title: "PM2 ecosystem.config.js",
            src: `module.exports = {
  apps: [{
    name: 'orders-api',
    script: './src/server.js',
    instances: 'max',            // one process per CPU core
    exec_mode: 'cluster',        // uses Node's cluster module
    max_memory_restart: '512M',  // restart if a leak grows the process
    kill_timeout: 10000,         // ms to wait after SIGINT before SIGKILL
    env: { NODE_ENV: 'production', PORT: 3000 }
  }]
};
// pm2 start ecosystem.config.js   |   pm2 reload orders-api (zero downtime)`
          },
          tips: [
            "Do not stack PM2 cluster mode inside Kubernetes pods by default; let Kubernetes scale pods and restart them.",
            "Expose `/healthz` (liveness) and `/readyz` (readiness) endpoints, and make readiness fail during shutdown."
          ],
          qa: [
            ["How do you scale a Node.js application?", "First make the app **stateless** (sessions, cache, files outside the process). Then run **one process per core** (cluster/PM2) and **many instances** behind a load balancer, scaled by CPU or request metrics. Move slow or CPU-heavy work to queues and workers, cache hot reads, and pool DB connections."],
            ["What is PM2 and why use it?", "**PM2** is a production process manager for Node. It keeps apps alive (auto-restart on crash or memory limit), runs them in **cluster mode** across cores, supports **zero-downtime reload**, manages logs and can install startup scripts so apps come back after a reboot."],
            ["Users connected over WebSockets to instance A miss messages sent from instance B. Why, and how do you fix it?", "Each instance only knows its **own connections**. Use **sticky sessions** at the load balancer so a client stays on one instance, and a **pub/sub backplane** (Redis adapter for Socket.IO, NATS, Kafka) so every instance broadcasts messages to its own clients."]
          ]
        },
        {
          id: "memory", t: "Memory leaks, GC & profiling", level: "adv",
          tldr: "V8 frees what is unreachable; leaks are objects you still reference by mistake. Find them with heap snapshots and fix the reference.",
          points: [
            "V8 heap: **new space** (young objects, fast scavenge GC) and **old space** (survivors, mark-sweep-compact). Buffers live outside the heap.",
            "Typical leaks: unbounded **caches/Maps**, **global** variables, **listeners** added per request, uncleared **timers/intervals**, closures holding big objects, and growing arrays of promises.",
            "Signs: heap usage climbs after each GC, more frequent GC pauses, then `FATAL ERROR: ... JavaScript heap out of memory`.",
            "Tools: `process.memoryUsage()`, `--inspect` + Chrome DevTools **heap snapshots** (compare two snapshots), `--heapsnapshot-near-heap-limit`, `v8.writeHeapSnapshot()`, Clinic.js, APM.",
            "CPU profiling: `node --cpu-prof app.js` or `--prof` + `--prof-process`, then read flame graphs.",
            "`--max-old-space-size=<MB>` raises the heap limit. It hides a leak; it does not fix it. In containers, set it relative to the memory limit."
          ],
          code: [
            {
              title: "A leaking cache and the fix",
              src: `const mb = n => Math.round(n / 1024 / 1024);
console.log(Object.keys(process.memoryUsage()));

// Classic leak: an unbounded module-level cache keyed by request
const cache = new Map();
function handle(reqId) {
  cache.set(reqId, Buffer.alloc(1024 * 1024));       // 1 MB per request, never evicted
}
const before = process.memoryUsage().arrayBuffers;
for (let i = 0; i < 50; i++) handle('req-' + i);
const grew = mb(process.memoryUsage().arrayBuffers - before);
console.log('grew about 50 MB:', grew >= 49 && grew <= 51);

// Fix: bound the cache (LRU / TTL) or key by object with WeakMap
cache.clear();
const meta = new WeakMap();
let req = { id: 1 };
meta.set(req, { startedAt: 0 });
req = null;                                          // entry can now be collected
console.log('cache size after clear:', cache.size);`,
            out: `[ 'rss', 'heapTotal', 'heapUsed', 'external', 'arrayBuffers' ]
grew about 50 MB: true
cache size after clear: 0`
            },
            {
              title: "Profiling commands",
              lang: "bash",
              src: `node --inspect server.js               # open chrome://inspect, take heap snapshots
node --cpu-prof server.js              # writes a .cpuprofile on exit
node --heapsnapshot-near-heap-limit=2 --max-old-space-size=1024 server.js
node --trace-gc server.js              # log every GC
npx clinic doctor -- node server.js    # guided diagnosis`
            }
          ],
          tips: [
            "Compare **retained size** in heap snapshots, and follow the retainer path to the root that keeps the object alive.",
            "Use a bounded LRU cache with TTL, `WeakMap` for per-object metadata, and always `clearInterval` / `removeListener` on cleanup."
          ],
          qa: [
            ["How do you find a memory leak in a Node.js service?", "Confirm it first: memory (heapUsed or RSS) keeps growing under steady load and does not drop after GC. Then reproduce locally, take **heap snapshots** via `--inspect` and Chrome DevTools at intervals, and use the **comparison** view to see which object types keep growing. Follow the **retainers** chain to find the code that holds them (cache, listener, closure, global) and fix that reference."],
            ["What are common causes of memory leaks in Node?", "Unbounded in-memory caches, module-level arrays or Maps that grow per request, event listeners that are never removed, `setInterval` that is never cleared, closures capturing large objects, and huge numbers of pending promises or buffered stream data (ignored backpressure)."],
            ["What is the difference between `heapUsed`, `heapTotal`, `rss` and `external`?", "**heapUsed** is memory used by JS objects; **heapTotal** is what V8 has reserved for the heap. **rss** (resident set size) is all memory the process holds in RAM, including code, stacks and native allocations. **external** is memory for C++ objects tied to JS, such as Buffers (`arrayBuffers` is the Buffer/ArrayBuffer part)."]
          ]
        },
        {
          id: "modern-node", t: "Modern Node: 22, 24 & 26 LTS features", level: "adv",
          tldr: "Recent LTS lines ship much of what used to need packages: a test runner, fetch, watch mode, .env loading, require(esm) and running TypeScript directly.",
          points: [
            "**Release lines (Dec 2026)**: Node 26 is the Active LTS (since Oct 2026), 24 and 22 are Maintenance LTS, and 20 is end-of-life. From Node 27 there is one major per year and every major becomes LTS.",
            "**`node:test`** + `node:assert`: built-in test runner (stable since 20) with `describe/it`, mocks, coverage (`--experimental-test-coverage`) and `--test` file discovery. In 24 subtests are awaited automatically.",
            "**`fetch`, `WebSocket` client, `URLPattern` (24), `Temporal` (26)** are globals; `--watch` restarts on file changes (stable in 22); `--env-file` loads `.env`; `node --run <script>` runs package.json scripts quickly.",
            "**TypeScript type stripping**: `node app.ts` works with **no flag** since 23.6 and 22.18; stable in 25.2 / 24.12. Only erasable syntax: no `enum`, no runtime `namespace`, no parameter properties; no type checking and `tsconfig.json` is ignored.",
            "**`require(esm)`** without a flag since 22.12; `fs.glob`, `util.parseArgs`, `util.styleText`, `AbortSignal.timeout`, `structuredClone` round out the standard library.",
            "Node 24 also brought V8 13.6 (`RegExp.escape`, `Float16Array`, `using` declarations), npm 11 and `AsyncLocalStorage` on `AsyncContextFrame`."
          ],
          table: {
            head: ["Feature", "Old way", "Built-in now"],
            rows: [
              ["Tests", "Jest / Mocha", "`node --test` with `node:test`"],
              ["HTTP client", "axios / node-fetch", "Global `fetch`"],
              ["Restart on change", "nodemon", "`node --watch app.js`"],
              [".env files", "dotenv", "`node --env-file=.env app.js`"],
              ["Run TypeScript", "ts-node / tsx", "`node app.ts` (type stripping)"],
              ["CLI flags", "yargs / minimist", "`util.parseArgs`"]
            ]
          },
          code: [
            {
              title: "Built-in test runner (run with `node --test`)",
              src: `// sum.test.js
const { test, describe, mock } = require('node:test');
const assert = require('node:assert/strict');

const sum = (a, b) => a + b;

describe('sum', () => {
  test('adds numbers', () => {
    assert.equal(sum(2, 3), 5);
  });
  test('mocks a dependency', () => {
    const log = mock.fn();
    log('hi');
    assert.equal(log.mock.callCount(), 1);
  });
});`
            },
            {
              title: "parseArgs, promise timers and AbortSignal",
              src: `const { parseArgs } = require('util');
const { setTimeout: sleep } = require('timers/promises');

// Built-in CLI flag parsing (no yargs/commander needed for simple tools)
const { values, positionals } = parseArgs({
  args: ['--port', '8080', '-v', 'serve'],
  options: { port: { type: 'string' }, verbose: { type: 'boolean', short: 'v' } },
  allowPositionals: true
});
console.log(values, positionals);

// Promise timers + AbortSignal for cancellable waits
async function main() {
  try {
    await sleep(1000, null, { signal: AbortSignal.timeout(20) });
  } catch (e) {
    console.log('aborted:', e.name);
  }
  console.log(typeof fetch, typeof structuredClone, typeof AbortController);
}
main();`,
            out: `[Object: null prototype] { port: '8080', verbose: true } [ 'serve' ]
aborted: AbortError
function function function`
            },
            {
              title: "Type stripping (Node 22.18+ / 23.6+)",
              lang: "ts",
              src: `// greet.ts — run with: node greet.ts
type User = { name: string; age?: number };

function greet(u: User): string {
  return \`Hi \${u.name}\`;
}
console.log(greet({ name: 'Ana' }));

// enum Color { Red }   // ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX: needs code generation`
            }
          ],
          tips: [
            "Type stripping runs code but **does not type-check**. Keep `tsc --noEmit` in CI and enable `erasableSyntaxOnly` in tsconfig.",
            "Pin the Node version with `engines`, `.nvmrc` or a Docker base tag so dev, CI and prod agree."
          ],
          qa: [
            ["What notable features have recent Node LTS versions added?", "A stable **built-in test runner** (`node:test`), global **`fetch`** and a **WebSocket** client, stable **`--watch`**, **`--env-file`**, **`node --run`**, **`require(esm)`**, `fs.glob`, and **TypeScript type stripping** on by default. Node 24 added `URLPattern` as a global, V8 13.6 and npm 11, and renamed the permission flag to `--permission`; Node 26 enabled `Temporal`."],
            ["Can Node.js run TypeScript directly now?", "Yes, for **erasable** TypeScript. Since Node 23.6 and 22.18, `node file.ts` strips type annotations and runs the result; it became stable in 25.2 and 24.12. It does **no type checking**, ignores tsconfig, and rejects syntax that needs code generation such as `enum` and parameter properties. Use `tsc` for checking and tsx or a build step for full TypeScript."],
            ["Which Node version should a new production project use?", "An **LTS** release: today **Node 26** (Active LTS), or 24 if your dependencies are not ready. Node 22 only gets critical fixes until it ends, and Node 20 is end-of-life. Odd-numbered releases up to 25 were short-lived Current releases; from Node 27 every annual major becomes LTS after its Current phase."]
          ]
        }
      ]
    }
  ]
});
