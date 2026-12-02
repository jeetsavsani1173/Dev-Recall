/* Dev Recall — Frontend Testing & Tooling interview cheat sheet.
   Sources consulted: jestjs.io, vitest.dev (incl. Vitest 4 release notes), testing-library.com
   (queries, user-event, guiding principles), playwright.dev (auto-waiting, locators, fixtures,
   visual comparisons), docs.cypress.io, mswjs.io, vite.dev (Why Vite, dep pre-bundling, Vite 8
   release notes), webpack.js.org, esbuild.github.io, rollupjs.org, docs.npmjs.com (semver,
   scripts, ci, workspaces), pnpm.io, eslint.org, prettier.io, turborepo.com, nx.dev, the Source
   Map v3 spec, MDN, Kent C. Dodds' "Testing Trophy" article, and common question lists
   (GeeksforGeeks, InterviewBit, roadmap.sh). Written in our own words. Every snippet with `out`
   is executed by tools/check.mjs and must print exactly that output. */
DR.register({
  id: "testing-tooling",
  module: "frontend",
  title: "Frontend Testing & Tooling",
  sub: "Jest/Vitest, mocking, Testing Library, Playwright, bundlers, Vite, package managers, CI",
  lang: "js",
  intro: "Senior frontend interviews almost always include a block on **how you test** and **how your build works**. Interviewers want to hear a clear testing strategy (what to test at which level), solid mocking and async habits, the Testing Library mindset, and how you keep E2E tests from going flaky. On the tooling side they probe bundlers, the Vite dev server, tree shaking, lockfiles and CI. Read the 15-minute list first, then use **Quiz** mode and answer out loud. Test-framework snippets are shown without output; the runnable ones rebuild the core idea in plain Node.",
  quick: [
    "**Pyramid**: many unit, fewer integration, few E2E. **Trophy** (Kent C. Dodds): static checks at the base, then unit, with **integration** as the biggest layer, and a few E2E on top.",
    "`toBe` uses `Object.is` (same reference or primitive). `toEqual` compares structure recursively and ignores `undefined` props. `toStrictEqual` also checks `undefined` props, sparse arrays and class types.",
    "Hook order per test: `beforeAll` once → (`beforeEach` → test → `afterEach`) for each test → `afterAll` once. Keep tests independent; reset state in `beforeEach`.",
    "`jest.fn()` records calls; `jest.spyOn(obj, 'm')` wraps a real method and can be restored; `jest.mock('./mod')` replaces a whole module and is **hoisted** above imports.",
    "`mockClear` wipes calls; `mockReset` also removes the implementation; `mockRestore` also puts back the original (spies only). Turn on `restoreMocks` in config.",
    "Fake timers (`jest.useFakeTimers()` / `vi.useFakeTimers()`) let you test debounce, polling and timeouts instantly with `advanceTimersByTime`.",
    "Mock the **network, not your code**: MSW intercepts `fetch`/XHR at the request level, so the same handlers work in Jest, Vitest, Storybook and the browser.",
    "Always `await` (or `return`) promises in tests. A forgotten `await` gives a **false pass**. Use `await expect(p).rejects.toThrow()` for errors.",
    "Testing Library: test what the user sees. Query priority: `getByRole` > `getByLabelText` > placeholder > text > display value > alt/title > `getByTestId`.",
    "`getBy` throws if missing, `queryBy` returns `null` (assert absence), `findBy` returns a promise that retries (default 1000 ms). Prefer `user-event` over `fireEvent`.",
    "Playwright **auto-waits** for actionability (visible, stable, enabled, receives events) and uses web-first assertions that retry. Never use fixed `waitForTimeout` sleeps.",
    "Coverage shows what code **ran**, not what was **verified**. Branch coverage is the most useful metric; 100% lines can still miss bugs.",
    "`^1.2.3` allows `<2.0.0`; `~1.2.3` allows `<1.3.0`; `^0.2.3` allows only `<0.3.0`. Commit the lockfile and use `npm ci` / `pnpm install --frozen-lockfile` in CI.",
    "Vite dev: serve source as **native ESM** on demand and pre-bundle dependencies once. Production: a real bundle (Rolldown since Vite 8, Rollup before).",
    "**Tree shaking** needs static ESM plus side-effect-free code (`\"sideEffects\": false`). **Code splitting** comes from dynamic `import()` and route-level `lazy()`.",
    "Babel/SWC/esbuild only **strip types**. Only `tsc` (or `tsc --noEmit` in CI) **type-checks**. ESLint finds bugs; Prettier formats; disable style rules that conflict with Prettier."
  ],
  groups: [
    {
      g: "Testing foundations",
      items: [
        {
          id: "pyramid-trophy", t: "Testing pyramid vs trophy, unit vs integration vs E2E", level: "basic",
          tldr: "Balance tests by cost and confidence. For UI code, most confidence per minute comes from integration-style component tests.",
          points: [
            "**Unit test**: one function, hook or small component in isolation. Fast and precise, but it can pass while the app is broken.",
            "**Integration test**: several units working together, for example a form component with its validation, state and a mocked API. In frontend this is usually rendering a feature with Testing Library.",
            "**E2E test**: a real browser against a running app (Playwright, Cypress). Highest confidence, but slowest and most likely to be flaky.",
            "The **pyramid** (Mike Cohn) says: lots of unit, fewer integration, fewest E2E, because cost and flakiness rise as you go up.",
            "The **testing trophy** (Kent C. Dodds) adds **static analysis** (TypeScript, ESLint) at the base and makes **integration** the widest layer: \"Write tests. Not too many. Mostly integration.\"",
            "Pick the level by asking: what is the **cheapest test that would catch this bug** and still read like real usage?"
          ],
          table: {
            title: "The four layers",
            head: ["Layer", "Tools", "Speed", "Catches"],
            rows: [
              ["Static", "TypeScript, ESLint", "Instant (editor)", "Typos, wrong types, unused vars, hook rule breaks"],
              ["Unit", "Jest, Vitest", "Milliseconds", "Logic bugs in pure functions, reducers, utils"],
              ["Integration", "Vitest/Jest + Testing Library + MSW", "Tens of ms", "Wiring bugs between components, state and API"],
              ["E2E", "Playwright, Cypress", "Seconds", "Routing, auth, real backend, browser quirks"]
            ]
          },
          tips: [
            "Do not chase a fixed ratio. A form-heavy app needs more integration tests; a math library needs more unit tests.",
            "Keep E2E for **critical user journeys** (sign up, checkout, login). Testing every edge case through the browser makes CI slow and flaky."
          ],
          qa: [
            ["What is the difference between unit, integration and end-to-end tests?", "A **unit test** checks one piece in isolation with its collaborators faked. An **integration test** checks several pieces together, like a component plus its hooks, context and a mocked API. An **E2E test** drives a real browser against the running app, front to back.\nGoing up the levels, confidence rises but so do run time, setup cost and flakiness."],
            ["Testing pyramid or testing trophy: which do you follow for a React app?", "For UI I lean on the **testing trophy**. TypeScript and ESLint catch a whole class of bugs for free. Then I write mostly **integration tests** that render a feature with Testing Library and mock only the network. Pure logic gets unit tests, and a handful of Playwright tests cover the critical journeys.\nThe reason is that shallow unit tests of components often test implementation details and break on refactors, while integration tests resemble how users use the app."],
            ["How do you decide what NOT to test?", "I skip things that the framework or type system already guarantees, trivial getters, third-party library internals, and pure styling details. I focus on **behaviour users depend on**, business rules, edge cases that broke before (regression tests) and code that is risky to change."]
          ]
        },
        {
          id: "jest-vitest", t: "Jest vs Vitest", level: "basic",
          tldr: "Same `describe/it/expect` API. Vitest reuses your Vite config and handles ESM and TS natively; Jest is the long-standing standard with the biggest ecosystem.",
          points: [
            "**Jest** (Meta, now under the OpenJS Foundation) transforms files with `babel-jest` or `ts-jest`/`@swc/jest`. Its native ESM support still needs an experimental Node flag.",
            "**Vitest** runs on Vite's pipeline, so aliases, plugins and TS/JSX transforms are shared with your app. ESM and TypeScript work out of the box.",
            "APIs are almost the same: `jest.fn()` ↔ `vi.fn()`, `jest.mock()` ↔ `vi.mock()`, `jest.useFakeTimers()` ↔ `vi.useFakeTimers()`. Migration is mostly search and replace.",
            "Both run test files in parallel workers and default to a `node` environment. Set `jsdom` or `happy-dom` for DOM tests.",
            "Vitest 4 made **Browser Mode** stable: tests can run in a real browser through a Playwright or WebdriverIO provider.",
            "Watch mode: Jest uses git to find changed files; Vitest uses Vite's module graph to rerun only tests that import the changed file."
          ],
          table: {
            head: ["", "Jest", "Vitest"],
            rows: [
              ["Transform", "Babel / ts-jest / @swc/jest", "Vite plugins (same as the app)"],
              ["ESM & TS", "Needs config; ESM experimental", "Native"],
              ["Mock API", "`jest.*` (global)", "`vi.*` (import or `globals: true`)"],
              ["Config", "`jest.config.js`", "`vitest.config.ts` or `test` key in `vite.config.ts`"],
              ["Real browser", "No (jsdom only)", "Browser Mode (stable in v4)"],
              ["Best fit", "Existing Jest codebases, React Native", "Vite projects, new projects"]
            ]
          },
          code: {
            title: "vitest.config.ts (no output: needs Vitest)",
            lang: "ts",
            src: `import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',           // DOM APIs for component tests
    globals: true,                  // describe/it/expect without imports
    setupFiles: ['./src/test/setup.ts'], // e.g. jest-dom matchers, MSW server
    restoreMocks: true,             // restore spies after every test
    coverage: { provider: 'v8', reporter: ['text', 'html'] },
  },
});`
          },
          tips: [
            "If you migrate from Jest, `vi.mock` factories must return **every** export you use; there is no automatic partial mock. Use `importOriginal` to keep the real parts.",
            "Do not mix `jsdom` and real browser expectations: jsdom has no layout, so `getBoundingClientRect()` returns zeros."
          ],
          qa: [
            ["Why would you choose Vitest over Jest for a new project?", "If the app already uses **Vite**, Vitest reuses the same config, aliases and plugins, so there is no second Babel/TS pipeline to keep in sync. It supports ESM and TypeScript natively, its watch mode is fast because it knows the module graph, and the API is Jest-compatible, so the team's knowledge carries over.\nI would keep Jest for large existing suites or React Native, where its ecosystem is deeper."],
            ["What is the difference between jsdom and happy-dom?", "Both are **JavaScript implementations of browser APIs** that run in Node. jsdom is older and more complete; happy-dom is lighter and often faster but less complete. Neither does real layout, painting or CSS, so for those you need a real browser (Vitest Browser Mode or Playwright)."],
            ["What does a test setup file usually contain?", "Things every test needs: extra matchers like `@testing-library/jest-dom`, starting and resetting the **MSW** server (`beforeAll(listen)`, `afterEach(resetHandlers)`, `afterAll(close)`), polyfills such as `matchMedia` or `ResizeObserver`, and global cleanup."]
          ]
        },
        {
          id: "matchers-lifecycle", t: "Matchers, setup & teardown", level: "basic",
          tldr: "Choose the right equality matcher and keep each test independent with `beforeEach`/`afterEach`.",
          points: [
            "`toBe` → `Object.is`. Use it for primitives and \"same reference\" checks. `toEqual` → recursive value equality. `toStrictEqual` → also checks `undefined` properties and class type.",
            "Common matchers: `toBeTruthy`, `toBeNull`, `toBeDefined`, `toContain`, `toHaveLength`, `toMatch(/re/)`, `toThrow`, `toBeCloseTo` (floats), `toMatchObject` (subset).",
            "Mock matchers: `toHaveBeenCalled`, `toHaveBeenCalledTimes(n)`, `toHaveBeenCalledWith(...)`, `toHaveBeenLastCalledWith(...)`.",
            "`expect.any(Number)`, `expect.objectContaining({...})`, `expect.arrayContaining([...])` and `expect.stringContaining('..')` loosen part of a match.",
            "`beforeAll`/`afterAll` run once per file or `describe` block; `beforeEach`/`afterEach` run around every test. Hooks in an outer `describe` also wrap tests in inner blocks.",
            "`test.each` (or `it.each`) runs the same test over a table of inputs. `test.only` and `test.skip` focus or skip tests; never commit `.only`."
          ],
          code: [
            {
              title: "toBe vs toEqual vs toStrictEqual, shown with node:assert",
              src: `const assert = require('node:assert');

const a = { id: 1, tags: ['x'] };
const b = { id: 1, tags: ['x'] };

// toBe uses Object.is; toEqual compares structure recursively
console.log(Object.is(a, b), Object.is(a, a));
assert.deepStrictEqual(a, b);                // like toStrictEqual: passes
console.log('deep equal passed');

try {
  assert.strictEqual(a, b);                  // like toBe: different references
} catch (e) {
  console.log(e.code);
}
console.log(Object.is(NaN, NaN), Object.is(0, -0), 0 === -0);

// toEqual ignores undefined props; toStrictEqual does not
try {
  assert.deepStrictEqual({ x: 1 }, { x: 1, y: undefined });
} catch (e) {
  console.log('strict: undefined prop matters');
}`,
              out: `false true
deep equal passed
ERR_ASSERTION
true false true
strict: undefined prop matters`
            },
            {
              title: "Hook order (a tiny runner that mimics Jest/Vitest)",
              src: `const log = [];
const hooks = { beforeAll: [], beforeEach: [], afterEach: [], afterAll: [] };
const tests = [];
const beforeAll = f => hooks.beforeAll.push(f);
const beforeEach = f => hooks.beforeEach.push(f);
const afterEach = f => hooks.afterEach.push(f);
const afterAll = f => hooks.afterAll.push(f);
const test = (name, f) => tests.push({ name, f });

let db;
beforeAll(() => { db = []; log.push('beforeAll: connect'); });
beforeEach(() => { db.length = 0; log.push('beforeEach: reset'); });
afterEach(() => log.push('afterEach: cleanup'));
afterAll(() => log.push('afterAll: disconnect'));

test('adds a user', () => { db.push('ann'); log.push(\`test 1 sees \${db.length}\`); });
test('starts clean', () => { log.push(\`test 2 sees \${db.length}\`); });

(async () => {
  for (const h of hooks.beforeAll) await h();
  for (const t of tests) {
    for (const h of hooks.beforeEach) await h();
    await t.f();
    for (const h of hooks.afterEach) await h();
  }
  for (const h of hooks.afterAll) await h();
  console.log(log.join('\\n'));
})();`,
              out: `beforeAll: connect
beforeEach: reset
test 1 sees 1
afterEach: cleanup
beforeEach: reset
test 2 sees 0
afterEach: cleanup
afterAll: disconnect`
            },
            {
              title: "The same ideas in a real Vitest file (no output)",
              src: `import { describe, it, expect, beforeEach } from 'vitest';
import { createCart } from './cart';

describe('cart', () => {
  let cart;
  beforeEach(() => { cart = createCart(); });   // fresh state per test

  it.each([
    [[], 0],
    [[{ price: 10, qty: 2 }], 20],
    [[{ price: 0.1, qty: 3 }], 0.3],
  ])('total of %j is %d', (items, expected) => {
    items.forEach(i => cart.add(i));
    expect(cart.total()).toBeCloseTo(expected);
  });

  it('returns a copy of items', () => {
    cart.add({ price: 5, qty: 1 });
    expect(cart.items()).toEqual([{ price: 5, qty: 1 }]);
    expect(cart.items()).not.toBe(cart.items());     // new array each call
    expect(() => cart.add({ price: -1, qty: 1 })).toThrow(/negative/);
  });
});`
            }
          ],
          tips: [
            "Comparing floats with `toBe(0.3)` fails for `0.1 + 0.2`. Use `toBeCloseTo`.",
            "`expect(fn).toThrow()` needs a **function**, not a call: `expect(() => parse(''))`, not `expect(parse(''))`.",
            "Shared mutable state across tests (a module-level array, a singleton store) makes tests order-dependent. Reset it in `beforeEach`."
          ],
          qa: [
            ["Difference between `toBe`, `toEqual` and `toStrictEqual`?", "`toBe` uses **`Object.is`**, so two objects pass only if they are the same reference. `toEqual` checks **values recursively** and ignores `undefined` properties. `toStrictEqual` is stricter: `{a: undefined}` is not equal to `{}`, sparse arrays differ, and a class instance does not equal a plain object with the same fields."],
            ["When would you use `beforeAll` instead of `beforeEach`?", "`beforeAll` is for **expensive, read-only setup** shared by all tests, like starting an MSW server or a test database connection. `beforeEach` is for **state that tests change**, so each test starts clean. If tests mutate something created in `beforeAll`, they become order-dependent."],
            ["What makes a good unit test?", "It is **fast, isolated, deterministic and readable**. It follows Arrange-Act-Assert, tests one behaviour, has a name that reads like a requirement, and fails for exactly one reason. It tests public behaviour, not private details, so refactors do not break it."]
          ]
        },
        {
          id: "async-tests", t: "Testing async code", level: "basic",
          tldr: "The runner only waits for what you return or await. A forgotten `await` means the assertion runs after the test already passed.",
          points: [
            "Make the test `async` and `await` the code under test, or `return` the promise. The runner waits for it to settle.",
            "For errors: `await expect(promise).rejects.toThrow('msg')` and `await expect(promise).resolves.toEqual(x)`. Forgetting `await` here also gives a false pass.",
            "`expect.assertions(n)` fails the test if exactly `n` assertions did not run. It is a safety net for code paths in `catch` or callbacks.",
            "Old callback style: take a `done` argument and call it, or `done(err)`. Prefer promises; Vitest does not support `done` and suggests wrapping the callback in a promise.",
            "In the DOM, async UI changes need `await screen.findBy...` or `await waitFor(() => ...)`, not immediate `getBy`.",
            "Default test timeout is 5 seconds in both Jest and Vitest. A hanging test usually means a promise never settles or fake timers were not advanced."
          ],
          code: [
            {
              title: "False pass vs real await",
              src: `const assert = require('node:assert');

// A runner only waits if the test returns a promise
async function run(name, testFn) {
  try {
    await testFn();
    console.log('PASS', name);
  } catch (e) {
    console.log('FAIL', name, '-', e.message);
  }
}

const fetchUser = () => new Promise(r => setTimeout(() => r({ name: 'Bob' }), 10));
const late = [];

(async () => {
  // Bug: the promise is not returned or awaited, so the runner never sees the failure
  await run('no await (false pass)', () => {
    fetchUser().then(u => {
      try { assert.strictEqual(u.name, 'Ann'); } catch (e) { late.push(e); }
    });
  });

  await run('async/await', async () => {
    const u = await fetchUser();
    assert.strictEqual(u.name, 'Ann', \`expected Ann, got \${u.name}\`);
  });

  await run('expect rejection', async () => {
    await assert.rejects(Promise.reject(new Error('404')), /404/);
  });

  setTimeout(() => console.log('late failure nobody reported:', late.length), 20);
})();`,
              out: `PASS no await (false pass)
FAIL async/await - expected Ann, got Bob
PASS expect rejection
late failure nobody reported: 1`
            },
            {
              title: "The Jest/Vitest way (no output)",
              src: `test('loads the user', async () => {
  await expect(api.getUser(1)).resolves.toMatchObject({ name: 'Ann' });
});

test('maps 404 to NotFoundError', async () => {
  expect.assertions(1);
  await expect(api.getUser(999)).rejects.toThrow(NotFoundError);
});`
            }
          ],
          tips: [
            "ESLint plugins (`eslint-plugin-jest`, `@vitest/eslint-plugin`, `eslint-plugin-testing-library`) can flag un-awaited `expect(...).resolves` and un-awaited `findBy` calls.",
            "`forEach` with an async callback does not wait. Use `for...of` with `await`, or `await Promise.all(items.map(...))`."
          ],
          qa: [
            ["Why can an async test pass even though the assertion is wrong?", "Because the test function returned before the promise settled. The runner saw no error and marked it **passed**; the failing assertion ran later, outside the test. The fix is to `await` (or `return`) the promise, and for extra safety add `expect.assertions(n)`."],
            ["How do you test that an async function throws?", "`await expect(fn()).rejects.toThrow(MyError)`. The `await` is required. An alternative is `try { await fn(); } catch (e) { expect(e).toBeInstanceOf(MyError) }` together with `expect.assertions(1)`, so the test fails if nothing was thrown."],
            ["A test times out after 5 seconds. How do you debug it?", "Check for a promise that never resolves: a missing mock response, an un-advanced **fake timer**, an un-awaited `findBy`, a `done` callback that is never called, or an open handle like a server or interval. I run it alone with `.only`, add logs, and use `--detectOpenHandles` in Jest to find leaks."]
          ]
        }
      ]
    },
    {
      g: "Mocking & snapshots",
      items: [
        {
          id: "mocking", t: "Mocks, spies & module mocks", level: "mid",
          tldr: "`fn` creates a fake that records calls, `spyOn` wraps a real method, `mock()` swaps a whole module. Restore them after each test.",
          points: [
            "**Test double** names: a **stub** returns canned data, a **spy** records calls on something real, a **mock** is a fake with expectations, a **fake** is a working lightweight version (in-memory DB).",
            "`jest.fn()` / `vi.fn()`: control it with `mockReturnValue`, `mockReturnValueOnce`, `mockResolvedValue`, `mockImplementation`. Inspect `.mock.calls` and `.mock.results`.",
            "`spyOn(obj, 'method')` keeps the real behaviour unless you override it, and `mockRestore()` puts the original back.",
            "`jest.mock('./api')` auto-mocks every export; pass a factory to control it. Jest's Babel plugin **hoists** `jest.mock` above imports, so the factory cannot use outer variables unless their names start with `mock`.",
            "`vi.mock` is also hoisted. Use `vi.hoisted(() => ...)` to create values the factory needs, and `importOriginal` for partial mocks.",
            "Mock at the **boundary** (network, time, randomness, storage), not your own internal modules. Over-mocking tests your mocks, not your code."
          ],
          table: {
            title: "Clear vs reset vs restore",
            head: ["Method", "Calls/results", "Implementation", "Original method", "Config flag"],
            rows: [
              ["`mockClear()`", "Wiped", "Kept", "Not restored", "`clearMocks`"],
              ["`mockReset()`", "Wiped", "Removed", "Not restored", "`resetMocks`"],
              ["`mockRestore()`", "Wiped", "Removed", "Restored (spies only)", "`restoreMocks`"]
            ]
          },
          code: [
            {
              title: "What jest.fn() and spyOn do, in plain JS",
              src: `function fn(impl = () => undefined) {
  const mock = (...args) => {
    mock.mock.calls.push(args);
    const value = (mock.once.shift() || impl)(...args);
    mock.mock.results.push({ type: 'return', value });
    return value;
  };
  mock.mock = { calls: [], results: [] };
  mock.once = [];
  mock.mockImplementation = f => ((impl = f), mock);
  mock.mockReturnValueOnce = v => (mock.once.push(() => v), mock);
  mock.mockClear = () => ((mock.mock.calls = []), (mock.mock.results = []), mock);
  return mock;
}

// spyOn: wrap a real method and remember the original so we can restore it
function spyOn(obj, key) {
  const original = obj[key];
  const spy = fn((...a) => original.apply(obj, a));
  spy.mockRestore = () => { obj[key] = original; };
  obj[key] = spy;
  return spy;
}

const onSave = fn().mockReturnValueOnce('first').mockImplementation(x => x * 2);
console.log(onSave(5), onSave(5), onSave.mock.calls);

const mathSpy = spyOn(Math, 'random');
mathSpy.mockImplementation(() => 0.42);
console.log(Math.random(), mathSpy.mock.calls.length);
mathSpy.mockRestore();
console.log(Math.random === mathSpy, typeof Math.random());`,
              out: `first 10 [ [ 5 ], [ 5 ] ]
0.42 1
false number`
            },
            {
              title: "Module mocks in Jest and Vitest (no output)",
              src: `// Jest: hoisted above the imports by babel-jest
import { getUser } from './api';
import { renderProfile } from './profile';
jest.mock('./api', () => ({ getUser: jest.fn() }));

test('shows the name', async () => {
  getUser.mockResolvedValue({ name: 'Ann' });
  expect(await renderProfile(1)).toContain('Ann');
  expect(getUser).toHaveBeenCalledWith(1);
});

// Vitest: partial mock, keep the real exports except one
vi.mock('./utils', async (importOriginal) => {
  const real = await importOriginal();
  return { ...real, now: vi.fn(() => 0) };
});`
            }
          ],
          tips: [
            "`spyOn` on an ESM named export may fail because module namespaces are read-only. Use `vi.mock`/`jest.mock`, or inject the dependency.",
            "Forgetting to restore a spy on a global (`Date.now`, `console.error`, `fetch`) leaks into later tests. Set `restoreMocks: true`.",
            "Assert on **outcomes** first (what the user sees, what was returned). Assert on calls only when the call itself is the behaviour, like \"analytics event was sent\"."
          ],
          qa: [
            ["Difference between `jest.fn()`, `jest.spyOn()` and `jest.mock()`?", "`jest.fn()` creates a **standalone fake function** you pass in, like an `onClick` prop. `jest.spyOn(obj, 'method')` **wraps an existing method**: it records calls, keeps the real behaviour unless overridden, and can be restored. `jest.mock('./module')` **replaces a whole module** for every importer in that test file and is hoisted above the imports."],
            ["Difference between `mockClear`, `mockReset` and `mockRestore`?", "`mockClear` only wipes the recorded **calls and results**. `mockReset` does that and also removes any **implementation**, so the mock returns `undefined`. `mockRestore` does both and puts the **original method back**; it only makes sense for spies. I usually enable `restoreMocks` in config so every test starts clean."],
            ["Why can't a `jest.mock` factory use a variable defined at the top of the test file?", "Because `jest.mock` calls are **hoisted** above all imports, so they run before the variable is initialised. Jest guards this by allowing only variables whose names start with `mock` (with the warning that they must be initialised before use). In Vitest you use `vi.hoisted()` to define values that the factory can safely use."],
            ["What are the dangers of over-mocking?", "Tests pass while the real integration is broken, because you only tested that your code calls your mocks. They also break on harmless refactors since they are tied to **implementation details**. I mock only real boundaries (network, time, randomness, browser APIs) and let the real modules run together."]
          ]
        },
        {
          id: "timers-network", t: "Fake timers & mocking the network (MSW)", level: "mid",
          tldr: "Fake timers make time-based code instant and deterministic. MSW mocks HTTP at the request level so your real fetch code runs.",
          points: [
            "`useFakeTimers()` replaces `setTimeout`, `setInterval`, `Date` and friends. Move time with `advanceTimersByTime(ms)`, `runAllTimers()` or `runOnlyPendingTimers()`. Go back with `useRealTimers()`.",
            "Use `runOnlyPendingTimers` for recursive timers (polling), because `runAllTimers` would loop until it hits its limit.",
            "Async helpers like `advanceTimersByTimeAsync` also flush promises between timers, which matters when timers and `await` are mixed.",
            "With **user-event** and fake timers, pass `userEvent.setup({ advanceTimers: vi.advanceTimersByTime })`, otherwise its internal delays hang.",
            "**MSW** (Mock Service Worker) defines handlers like `http.get('/api/user', () => HttpResponse.json({...}))`. In Node it intercepts requests; in the browser it uses a Service Worker.",
            "Because MSW works at the network layer, the same handlers serve unit tests, Storybook and local development, and your real fetch/axios/React Query code is exercised."
          ],
          table: {
            title: "Ways to fake the network",
            head: ["Approach", "How", "Pros", "Cons"],
            rows: [
              ["Mock the API module", "`vi.mock('./api')`", "Simple, fast", "Skips your fetch, parsing and error code"],
              ["Stub `fetch`", "`vi.spyOn(globalThis, 'fetch')`", "No extra library", "Must fake `Response` shape; misses axios/XHR"],
              ["MSW", "Request handlers", "Real client code runs; reusable everywhere", "One more dependency and setup file"],
              ["Playwright `page.route`", "Intercept in the real browser", "Great for E2E edge cases", "Only in E2E"]
            ]
          },
          code: [
            {
              title: "Fake clock: test a 300 ms debounce instantly",
              src: `function installFakeClock() {
  let now = 0, id = 0;
  const queue = [];
  global.setTimeout = (cb, ms = 0) => { queue.push({ id: ++id, at: now + ms, cb }); return id; };
  global.clearTimeout = tid => { const i = queue.findIndex(t => t.id === tid); if (i >= 0) queue.splice(i, 1); };
  return {
    advanceTimersByTime(ms) {
      const end = now + ms;
      for (;;) {
        queue.sort((a, b) => a.at - b.at);
        if (!queue.length || queue[0].at > end) break;
        const t = queue.shift();
        now = t.at;
        t.cb();
      }
      now = end;
    }
  };
}

function debounce(fn, wait) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), wait); };
}

const clock = installFakeClock();
const calls = [];
const search = debounce(q => calls.push(q), 300);

search('r'); search('re'); search('rea');
clock.advanceTimersByTime(299);
console.log('after 299ms:', calls);
clock.advanceTimersByTime(1);
console.log('after 300ms:', calls);
search('react');
clock.advanceTimersByTime(1000);
console.log('final:', calls);`,
              out: `after 299ms: []
after 300ms: [ 'rea' ]
final: [ 'rea', 'react' ]`
            },
            {
              title: "Stub fetch with Node's built-in mock (same idea as vi.spyOn)",
              src: `const { mock } = require('node:test');
const assert = require('node:assert');

async function getUserName(id) {
  const res = await fetch(\`/api/users/\${id}\`);
  if (!res.ok) throw new Error(\`HTTP \${res.status}\`);
  return (await res.json()).name;
}

(async () => {
  const fetchMock = mock.method(globalThis, 'fetch', async (url) =>
    url.endsWith('/1')
      ? { ok: true, status: 200, json: async () => ({ name: 'Ann' }) }
      : { ok: false, status: 404 });

  console.log(await getUserName(1));
  await assert.rejects(getUserName(2), /HTTP 404/);
  console.log('404 path tested');
  console.log(fetchMock.mock.callCount(), fetchMock.mock.calls[0].arguments);

  fetchMock.mock.restore();
  console.log(fetch === fetchMock, typeof fetch);
})();`,
              out: `Ann
404 path tested
2 [ '/api/users/1' ]
false function`
            },
            {
              title: "MSW handlers + test setup (no output)",
              src: `// src/test/handlers.js
import { http, HttpResponse } from 'msw';
export const handlers = [
  http.get('/api/users/:id', ({ params }) =>
    HttpResponse.json({ id: params.id, name: 'Ann' })),
];

// src/test/setup.js
import { setupServer } from 'msw/node';
import { handlers } from './handlers';
export const server = setupServer(...handlers);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());   // drop per-test overrides
afterAll(() => server.close());

// in a test: override for the error path
server.use(http.get('/api/users/:id', () => new HttpResponse(null, { status: 500 })));`
            }
          ],
          tips: [
            "Set `onUnhandledRequest: 'error'` so a missing handler fails loudly instead of hitting the real network.",
            "Always switch back with `useRealTimers()` in `afterEach`; leaking fake timers breaks unrelated async tests.",
            "For dates, `vi.setSystemTime(new Date('2026-01-01'))` (or Jest's `setSystemTime`) pins `Date.now()` so \"today\" logic is testable."
          ],
          qa: [
            ["How do you test a debounced search input?", "Turn on **fake timers**, type into the input, assert the API was not called yet, then `advanceTimersByTime(300)` and assert it was called **once** with the final value. If I use user-event, I pass `advanceTimers` to `userEvent.setup` so its own delays move with the fake clock."],
            ["Why do you prefer MSW over mocking `fetch` or the API module?", "MSW intercepts at the **network level**, so my real request code (URL building, headers, JSON parsing, error mapping, React Query caching) still runs. The handlers are reusable in tests, Storybook and local dev, and per-test overrides with `server.use` make error and loading states easy to test."],
            ["Difference between `runAllTimers` and `runOnlyPendingTimers`?", "`runAllTimers` keeps running timers until none are left, including **new ones scheduled by those timers**, so a polling `setInterval` or recursive `setTimeout` would loop until the limit. `runOnlyPendingTimers` runs only the timers that were **already queued**, which is safe for recursive timers."]
          ]
        },
        {
          id: "snapshots", t: "Snapshot testing: pros & cons", level: "mid",
          tldr: "A snapshot stores serialized output and fails when it changes. Cheap to write, easy to rubber-stamp.",
          points: [
            "`toMatchSnapshot()` writes a `.snap` file on first run and compares on later runs. `toMatchInlineSnapshot()` writes the value into the test file itself.",
            "Update intentionally changed snapshots with `jest -u` or `vitest -u` (or `u` in watch mode). Review the diff in code review like any other code.",
            "**Good for**: small, stable output such as serializers, error messages, generated config, CLI output or a compact AST.",
            "**Bad for**: large component trees. Big snapshots change on every markup tweak, so people press `-u` without reading, and the test stops protecting anything.",
            "Dynamic values (dates, random ids) break snapshots. Use property matchers like `expect.any(Date)`, fake time or custom serializers.",
            "**Visual regression** (screenshots) is a different thing: it compares pixels, not serialized markup."
          ],
          code: {
            title: "The idea behind toMatchSnapshot()",
            src: `const util = require('node:util');
const store = {};                         // in Jest this is __snapshots__/*.snap

function toMatchSnapshot(name, value) {
  const text = util.inspect(value, { depth: null, sorted: true });
  if (!(name in store)) { store[name] = text; return 'written'; }
  if (store[name] === text) return 'pass';
  return \`fail\\n- \${store[name]}\\n+ \${text}\`;
}

const renderBadge = (user) => ({ tag: 'span', className: 'badge', text: user.name, at: user.createdAt });

console.log(toMatchSnapshot('badge', renderBadge({ name: 'Ann', createdAt: 1 })));
console.log(toMatchSnapshot('badge', renderBadge({ name: 'Ann', createdAt: 1 })));
// A dynamic value (time, id) makes the snapshot fail for no real reason
console.log(toMatchSnapshot('badge', renderBadge({ name: 'Ann', createdAt: 2 })));`,
            out: `written
pass
fail
- { at: 1, className: 'badge', tag: 'span', text: 'Ann' }
+ { at: 2, className: 'badge', tag: 'span', text: 'Ann' }`
          },
          tips: [
            "In CI, Jest runs with `--ci`, which does **not** write new snapshots; a missing snapshot fails the build instead of being silently created.",
            "Prefer explicit assertions (`getByRole('alert')` has text X) over a whole-tree snapshot. They state the intent."
          ],
          qa: [
            ["What are the pros and cons of snapshot testing?", "**Pros**: almost zero effort, catches unexpected output changes, and inline snapshots are easy to review. **Cons**: they do not state intent, large snapshots are noisy, teams update them blindly with `-u`, and they are brittle against harmless markup changes. I use small or inline snapshots for stable output and explicit assertions for behaviour."],
            ["A snapshot test fails after your change. What do you do?", "Read the diff first. If the change is **intended**, update with `-u` and include the `.snap` diff in the PR so reviewers see it. If it is not intended, it is a real regression and I fix the code. If it fails due to dynamic data, I make the test deterministic with fake time or property matchers."],
            ["Snapshot testing vs visual regression testing?", "A **snapshot** compares serialized output, like HTML or JSON text. **Visual regression** renders the UI in a real browser, takes a screenshot and compares pixels against a baseline. Snapshots cannot see CSS bugs; visual tests can, but they are slower and sensitive to fonts, OS and anti-aliasing."]
          ]
        }
      ]
    },
    {
      g: "Component testing",
      items: [
        {
          id: "rtl-queries", t: "React Testing Library philosophy & queries", level: "basic",
          tldr: "\"The more your tests resemble the way your software is used, the more confidence they give you.\" Query by role and label, not by class or component internals.",
          points: [
            "RTL renders into a real DOM (jsdom) and gives you **DOM queries**, not access to component state or instances. That keeps tests independent of implementation.",
            "Priority: **accessible to everyone** (`getByRole`, `getByLabelText`, `getByPlaceholderText`, `getByText`, `getByDisplayValue`) → **semantic** (`getByAltText`, `getByTitle`) → **test id** (`getByTestId`).",
            "`getByRole('button', { name: /save/i })` matches the **accessible name**. If you cannot find an element by role, the UI may be inaccessible.",
            "Use `screen` instead of destructuring from `render`. Use `within(container)` to scope queries to one region, like a table row.",
            "Add `@testing-library/jest-dom` for readable matchers: `toBeInTheDocument`, `toBeVisible`, `toBeDisabled`, `toHaveValue`, `toHaveAccessibleName`.",
            "RTL cleans up after each test automatically when your runner exposes a global `afterEach` (Jest, or Vitest with `globals: true`)."
          ],
          table: {
            title: "Query variants",
            head: ["Query", "0 matches", "1 match", ">1 match", "Retries?"],
            rows: [
              ["`getBy...`", "Throws", "Element", "Throws", "No"],
              ["`queryBy...`", "`null`", "Element", "Throws", "No"],
              ["`findBy...`", "Rejects", "Element", "Rejects", "Yes (1000 ms default)"],
              ["`getAllBy...`", "Throws", "Array", "Array", "No"],
              ["`queryAllBy...`", "`[]`", "Array", "Array", "No"],
              ["`findAllBy...`", "Rejects", "Array", "Array", "Yes"]
            ]
          },
          code: {
            title: "Login form test (no output: needs React + jsdom)",
            src: `import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LoginForm } from './LoginForm';

test('shows an error for a wrong password', async () => {
  const user = userEvent.setup();
  render(<LoginForm />);

  await user.type(screen.getByLabelText(/email/i), 'ann@example.com');
  await user.type(screen.getByLabelText(/password/i), 'wrong');
  await user.click(screen.getByRole('button', { name: /sign in/i }));

  expect(await screen.findByRole('alert')).toHaveTextContent(/invalid credentials/i);
  expect(screen.queryByText(/welcome/i)).not.toBeInTheDocument();
});`
          },
          tips: [
            "Use `queryBy` **only** to assert absence. For presence, `getBy` gives a much better error message.",
            "Avoid `container.querySelector('.btn-primary')`: class names are implementation details and are not what users see.",
            "`screen.debug()` prints the current DOM; `screen.logTestingPlaygroundURL()` suggests the best query for an element."
          ],
          qa: [
            ["What is the guiding philosophy of React Testing Library?", "Test components **the way users use them**: find things by role, label and text, interact through real events, and assert on what appears on screen. Don't test state, props or internal methods. Then refactoring internals (for example class to hooks, or swapping a state library) does not break tests, and tests also push you toward accessible markup."],
            ["Difference between `getBy`, `queryBy` and `findBy`?", "`getBy` returns the element or **throws** if it is missing or there are several. `queryBy` returns **`null`** when missing, so it is used to assert that something is **not** there. `findBy` returns a **promise** that retries until the element appears or the timeout (1000 ms by default) passes, so it is used for async UI."],
            ["Why is `getByRole` the preferred query and when do you use `getByTestId`?", "`getByRole` queries the **accessibility tree**, the same way screen readers see the page, so it checks both behaviour and accessibility. `getByTestId` is the last resort for elements with no stable role or text, such as a chart canvas or content whose text is dynamic, because users cannot see test ids."],
            ["How does RTL differ from Enzyme?", "Enzyme let you shallow-render and reach into component **instances, state and props**, which tied tests to implementation. RTL renders fully into the DOM and only exposes **user-facing queries**. Enzyme has no official adapter for React 18 or later, so RTL is the standard today."]
          ]
        },
        {
          id: "user-event-hooks", t: "user-event, async UI & testing hooks", level: "mid",
          tldr: "Simulate real interactions with `user-event`, wait for async UI with `findBy`/`waitFor`, and test hooks through a component or `renderHook`.",
          points: [
            "`fireEvent.click` dispatches **one** DOM event. `user-event` simulates a full interaction: pointer down/up, focus, `click`, key events and input events, and it respects `disabled` and `pointer-events: none`.",
            "user-event v14: create `const user = userEvent.setup()` before rendering, and **await every call** (`await user.type(...)`).",
            "`waitFor(() => expect(...))` retries the callback until it passes or times out. Put **one assertion** inside and no side effects.",
            "`act()` makes sure React has flushed updates and effects. RTL's `render`, user-event and async utilities already wrap in `act`; an \"not wrapped in act\" warning usually means an update happened after the test finished.",
            "Test a hook through a **real component** if possible. For reusable hooks use `renderHook` from `@testing-library/react` (the old `@testing-library/react-hooks` package is deprecated).",
            "Hooks that need context (router, query client, store) get a `wrapper` option that renders the providers."
          ],
          table: {
            head: ["", "fireEvent", "user-event"],
            rows: [
              ["What it fires", "One synthetic DOM event", "The full browser-like sequence"],
              ["Typing", "`change` with final value", "keydown/keypress/input/keyup per character"],
              ["Disabled elements", "Fires anyway", "Ignored, like a real browser"],
              ["API", "Sync", "Async (`await user.click`)"],
              ["Use when", "Events with no user-event API (e.g. `scroll`)", "Almost everything"]
            ]
          },
          code: [
            {
              title: "Testing a custom hook with renderHook (no output)",
              src: `import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useCounter, useUser } from './hooks';

test('useCounter increments', () => {
  const { result } = renderHook(() => useCounter(5));
  act(() => result.current.increment());     // state update outside a component event
  expect(result.current.count).toBe(6);
});

test('useUser loads from the API (MSW)', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(() => useUser(1), { wrapper });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(result.current.data.name).toBe('Ann');
});`
            }
          ],
          tips: [
            "Do not wrap `findBy` inside `waitFor`; `findBy` already waits.",
            "Do not put side effects (clicks, typing) inside `waitFor`. They can run many times.",
            "Turn off retries in React Query test clients, or error-state tests will wait for three retries with back-off and time out."
          ],
          qa: [
            ["`fireEvent` vs `userEvent`: which do you use and why?", "I default to **`user-event`** because it simulates what a real user does: focus changes, every key press, pointer events, and it refuses to click disabled elements. `fireEvent` dispatches a single event, so tests can pass for interactions a real user could not perform. I use `fireEvent` only for events user-event does not cover."],
            ["What does the \"not wrapped in act(...)\" warning mean?", "React saw a **state update that happened outside `act`**, so the test might be asserting on a stale UI. Usually an async effect (fetch, timer) resolved after the test's last await. The fix is to **wait for the final UI** with `findBy`/`waitFor`, or to await the pending promise, not to sprinkle `act` everywhere."],
            ["How do you test a custom hook?", "If the hook belongs to one component, I test it **through that component**. For a shared hook, I use **`renderHook`** from `@testing-library/react`, read `result.current`, wrap state changes in `act`, pass a `wrapper` for providers, and use `waitFor` for async results. I mock the network with MSW rather than mocking the hook's internals."]
          ]
        }
      ]
    },
    {
      g: "E2E & test quality",
      items: [
        {
          id: "e2e-tools", t: "E2E: Playwright vs Cypress", level: "mid",
          tldr: "Both drive real browsers with auto-waiting. Playwright runs out of process with many browsers and parallel workers; Cypress runs inside the browser with a great interactive runner.",
          points: [
            "**Playwright** (Microsoft) controls Chromium, Firefox and WebKit through a protocol from outside the page. It supports multiple tabs, origins and browser contexts, and runs tests in parallel workers by default.",
            "**Locators** (`page.getByRole('button', { name: 'Save' })`) are lazy and re-resolve on every action, so they survive re-renders. Prefer role, label, text and test-id locators over CSS/XPath.",
            "**Auto-waiting**: before `click`, Playwright checks the element is attached, visible, stable, enabled and receives events. **Web-first assertions** like `await expect(locator).toHaveText('Saved')` retry until timeout (5 s by default).",
            "**Fixtures** (`page`, `context`, `request`, or custom via `test.extend`) give each test an isolated, fresh setup. A **browser context** is like a new incognito profile, cheap to create.",
            "**Cypress** runs your test code inside the browser next to the app. Commands are queued and retried; `cy.intercept` stubs network calls. Its time-travel runner is great for debugging.",
            "Debugging: Playwright **trace viewer** (`trace: 'on-first-retry'`), UI mode and codegen; Cypress screenshots, videos and the interactive runner."
          ],
          table: {
            head: ["", "Playwright", "Cypress"],
            rows: [
              ["Architecture", "Out-of-process, drives browser via protocol", "Runs inside the browser"],
              ["Browsers", "Chromium, Firefox, WebKit (Safari engine)", "Chrome-family, Firefox, Electron; WebKit experimental"],
              ["Languages", "JS/TS, Python, Java, .NET", "JS/TS"],
              ["Multi-tab / multi-origin", "Yes", "Limited (`cy.origin` for origins, no multi-tab)"],
              ["Parallelism", "Built-in workers and `--shard`", "Via Cypress Cloud or third-party tools"],
              ["Async style", "`async/await`", "Chained command queue (no `await`)"],
              ["Network mocking", "`page.route`", "`cy.intercept`"]
            ]
          },
          code: {
            title: "Playwright test with a custom fixture (no output)",
            lang: "ts",
            src: `import { test as base, expect } from '@playwright/test';

// Custom fixture: every test gets a logged-in page
const test = base.extend<{ adminPage: import('@playwright/test').Page }>({
  adminPage: async ({ browser }, use) => {
    const context = await browser.newContext({ storageState: 'playwright/.auth/admin.json' });
    const page = await context.newPage();
    await use(page);                    // the test runs here
    await context.close();              // teardown
  },
});

test('admin can rename a project', async ({ adminPage: page }) => {
  await page.route('**/api/analytics', route => route.fulfill({ status: 204 }));
  await page.goto('/projects/42');
  await page.getByRole('button', { name: 'Rename' }).click();      // auto-waits
  await page.getByLabel('Project name').fill('Apollo');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Apollo'); // retries
});`
          },
          tips: [
            "Log in once in a **setup project** and reuse `storageState`, instead of going through the login UI in every test.",
            "`expect(await locator.textContent()).toBe('x')` does **not** retry. Use `await expect(locator).toHaveText('x')`.",
            "Seed test data through the API or DB, not by clicking through the UI, and make every test create its own data."
          ],
          qa: [
            ["Playwright vs Cypress: how would you choose?", "**Playwright** if I need WebKit/Safari coverage, multiple tabs or origins, free built-in parallelism and sharding, or non-JS languages. **Cypress** if the team values its interactive time-travel runner and the app is a single-origin web app. For most new projects I pick Playwright because of its cross-browser support, speed and the trace viewer."],
            ["What is auto-waiting and why does it reduce flakiness?", "Before every action Playwright waits until the element is **actionable**: it resolves to one element, is visible, stable (not animating), enabled and not covered by another element. Assertions also retry until they pass. So tests wait for the actual condition instead of guessing with `sleep(2000)`, which is either too short (flaky) or too long (slow)."],
            ["What are Playwright fixtures?", "Fixtures are **setup and teardown units** that tests ask for by name, like `{ page }`. Each test gets fresh, isolated instances; teardown runs after `use()`. You build your own with `test.extend`, for example a logged-in page or a seeded database, and they compose, are lazy (created only if used) and can be test- or worker-scoped."],
            ["How do you handle authentication in E2E tests?", "Log in **once** in a setup project, save cookies and local storage with `storageState`, and reuse that file in every test's context. For different roles I save one state per role. Login UI itself gets one dedicated test."]
          ],
          hood: {
            impl: "A Playwright action is a retry loop in the driver: resolve the locator, run actionability checks, then perform the input event, all within the timeout.",
            diagram: `test (Node)                     browser (Chromium/Firefox/WebKit)
┌────────────────────┐  CDP /   ┌───────────────────────────────┐
│ locator.click()    │ protocol │ resolve locator → 1 element?  │
│ (test timeout 30s) │─────────►│ visible? stable? enabled?     │
│                    │          │ receives events (not covered)?│
│                    │◄─────────│   no → wait for next frame    │
│                    │  result  │   yes → scroll, mouse down/up │
└────────────────────┘          └───────────────────────────────┘
expect(locator).toHaveText('x') → re-query + compare until 5s timeout`,
            points: [
              "Because locators are **lazy**, a re-render that replaces the DOM node does not break the test; the next attempt finds the new node.",
              "Each test gets a new **browser context** (separate cookies, storage, cache) from one shared browser process, which gives isolation at low cost."
            ]
          }
        },
        {
          id: "flaky-visual", t: "Flaky tests & visual regression", level: "adv",
          tldr: "A flaky test passes and fails on the same code. Find the race, fix the cause, and only use retries as a signal, not a cure.",
          points: [
            "Common causes: **fixed sleeps**, assertions that do not retry, shared test data, test order dependency, animations, real network calls, time zones and dates, and too many parallel workers on a weak CI machine.",
            "Detect: run with `--repeat-each=20` (Playwright) or loop the test locally; track tests that pass only on retry. Playwright reports them as \"flaky\".",
            "Fix: wait for **state** (a response, text, URL), isolate data per test, mock third-party services, disable animations, and freeze the clock (`page.clock`).",
            "Quarantine a flaky test (tag and skip from the blocking job) with a ticket; don't leave it red-but-ignored, which teaches the team to ignore CI.",
            "**Visual regression**: `await expect(page).toHaveScreenshot()` compares against a stored baseline with a pixel threshold. Hosted tools like Chromatic or Percy add a review UI, often on Storybook stories.",
            "Baselines depend on **OS, browser and fonts**, so generate them in the same Docker image as CI. Mask dynamic areas (`mask: [locator]`) and use `maxDiffPixels` or `threshold` for anti-aliasing noise."
          ],
          table: {
            title: "Flaky symptom → fix",
            head: ["Symptom", "Likely cause", "Fix"],
            rows: [
              ["Fails only in CI", "Slower CPU, different timezone/locale/fonts", "Wait on conditions; set `timezoneId`/`locale`; run in the CI Docker image"],
              ["Fails when run with others", "Shared data or global state", "Unique data per test; reset state; avoid test order dependency"],
              ["\"Element detached\" / wrong text", "Asserting before re-render", "Web-first assertions; locators, not element handles"],
              ["Random 500s", "Real backend or 3rd-party API", "Mock or stub with `page.route`/MSW; seed data"],
              ["Screenshot diffs of a few pixels", "Anti-aliasing, animations, cursor", "Disable animations, mask, small `maxDiffPixels`"]
            ]
          },
          code: {
            title: "Before and after a flaky fix (no output)",
            lang: "ts",
            src: `// Flaky: fixed sleep + non-retrying assertion
await page.click('#save');
await page.waitForTimeout(2000);
expect(await page.textContent('.toast')).toBe('Saved');

// Stable: wait for the real signal, then a retrying assertion
const saved = page.waitForResponse(r => r.url().endsWith('/api/doc') && r.ok());
await page.getByRole('button', { name: 'Save' }).click();
await saved;
await expect(page.getByRole('status')).toHaveText('Saved');

// Visual check with dynamic parts masked
await expect(page).toHaveScreenshot('dashboard.png', {
  mask: [page.getByTestId('last-updated')],
  maxDiffPixels: 50,
  animations: 'disabled',
});`
          },
          tips: [
            "Retries (`retries: 2` in CI) keep the pipeline green but hide problems. Monitor the flaky report and fix the top offenders.",
            "Update visual baselines with `npx playwright test --update-snapshots` and review the new images in the PR."
          ],
          qa: [
            ["How do you deal with flaky E2E tests?", "First **reproduce**: run the test many times with `--repeat-each` and look at the trace of a failed run. Then fix the root cause: replace sleeps with waits for real conditions, use retrying assertions, isolate test data, mock unstable third parties, freeze time and disable animations. While fixing, I **quarantine** it with a ticket. Retries are a safety net and a metric, not the solution."],
            ["How does visual regression testing work, and what are its pitfalls?", "It renders a page or component in a real browser, takes a **screenshot** and compares it pixel by pixel to an approved **baseline**; differences above a threshold fail the test and produce a diff image. Pitfalls: differences in OS, fonts and GPU cause false failures, dynamic content (dates, ads, avatars) needs masking, and big baselines need human review. I run them in a fixed Docker image, mask dynamic parts, and keep them to key pages or Storybook stories."],
            ["Your test passes locally but fails in CI. What do you check?", "Differences between the environments: CPU speed (races that only show when slow), **timezone and locale**, screen size, fonts, environment variables, the data in the test backend, parallel workers sharing data, and browser versions. I download the CI **trace**, video and screenshots to see what the page actually looked like."]
          ]
        },
        {
          id: "coverage-tdd", t: "Coverage metrics & TDD", level: "mid",
          tldr: "Coverage tells you what code ran, not what was checked. TDD is a design loop: red, green, refactor.",
          points: [
            "Four metrics: **statements**, **branches** (each side of `if`, `?:`, `&&`, `??`), **functions**, **lines**. Branch coverage is the most informative.",
            "Providers: **Istanbul** instruments the code with counters; **V8** uses the engine's built-in coverage (faster, no instrumentation). Vitest supports both; Jest uses `coverageProvider: 'babel' | 'v8'`.",
            "Set **thresholds** (`coverageThreshold` in Jest, `coverage.thresholds` in Vitest) to stop coverage dropping, but don't make 100% a goal. People then write assertion-free tests.",
            "Pitfalls: tests without assertions still give coverage; one-line `if` statements count as covered lines even when only one branch ran; generated code and barrels skew numbers.",
            "**TDD**: write a failing test (**red**), write the simplest code that passes (**green**), then clean up (**refactor**) with the test as a safety net.",
            "TDD works best for logic with clear inputs and outputs (parsers, reducers, validation, bug fixes). For exploratory UI, many teams write tests right after the spike instead."
          ],
          table: {
            head: ["Metric", "Counts", "Weakness"],
            rows: [
              ["Statements", "Each statement executed", "A long line with many statements hides gaps"],
              ["Lines", "Each line with executed code", "One-line `if/else` looks fully covered"],
              ["Functions", "Each function called at least once", "Says nothing about inputs tried"],
              ["Branches", "Each path of every condition", "Still says nothing about assertions"]
            ]
          },
          code: {
            title: "100% lines, 50% branches, and a bug nobody tested",
            src: `const hits = { line: new Set(), branch: { 'if-true': 0, 'if-false': 0 } };

function discount(price, isMember) {
  hits.line.add(1);
  let rate = 0;
  if (isMember) { hits.branch['if-true']++; rate = 0.1; } else { hits.branch['if-false']++; }
  hits.line.add(2);
  return price - price * rate * 100;   // bug: should be price * rate, not * 100
}

// The only test: a non-member. Every line runs, the bug path never does.
console.log(discount(50, false) === 50 ? 'test passed' : 'test failed');

const total = Object.keys(hits.branch).length;
const covered = Object.values(hits.branch).filter(n => n > 0).length;
console.log(\`lines: \${hits.line.size}/2, branches: \${covered}/\${total}\`);
console.log('member price:', discount(50, true));`,
            out: `test passed
lines: 2/2, branches: 1/2
member price: -450`
          },
          tips: [
            "Use coverage to **find untested areas**, then decide if they matter. A drop in coverage on a PR is a good review prompt.",
            "**Mutation testing** (for example Stryker) changes your code (flips `>` to `>=`) and checks that a test fails. It measures test quality, not just execution."
          ],
          qa: [
            ["Is 100% code coverage a good goal?", "No. Coverage only proves code **ran** during tests, not that its behaviour was **asserted**. Chasing 100% leads to low-value tests of trivial code and tests with weak assertions. I set a reasonable threshold (often 70–85%) to stop regressions, focus on branch coverage of critical logic, and use coverage reports to find gaps rather than as a score."],
            ["Difference between line and branch coverage?", "**Line coverage** counts lines that executed at least once. **Branch coverage** counts each possible path through conditions: both sides of an `if`, a ternary, `&&`, `||` and `??`. A one-line `if (x) a(); else b();` is 100% line-covered by a single test but only 50% branch-covered."],
            ["What is TDD and does it fit frontend work?", "**Test-Driven Development** is a short loop: write a failing test, make it pass with the simplest code, then refactor. It drives design toward small, testable units. In frontend it fits well for **logic** (hooks, reducers, validation, formatting) and for **bug fixes** (write the test that reproduces the bug first). For visual exploration, I usually prototype first and add tests once the shape is stable."]
          ]
        }
      ]
    },
    {
      g: "Packages & builds",
      items: [
        {
          id: "package-managers", t: "npm vs Yarn vs pnpm, lockfiles, semver & scripts", level: "basic",
          tldr: "Semver ranges say what may be installed; the lockfile says what was installed. Commit it and install from it in CI.",
          points: [
            "**Semver** `MAJOR.MINOR.PATCH`: major = breaking, minor = new features, patch = fixes. `^1.2.3` → `>=1.2.3 <2.0.0`; `~1.2.3` → `>=1.2.3 <1.3.0`. For `0.x`, caret locks the minor: `^0.2.3` → `<0.3.0`.",
            "The **lockfile** (`package-lock.json`, `yarn.lock`, `pnpm-lock.yaml`) records the exact resolved version and integrity hash of every package, including transitive ones, so installs are reproducible.",
            "`npm ci` deletes `node_modules` and installs **exactly** from the lockfile; it fails if `package.json` and the lockfile disagree. Equivalents: `pnpm install --frozen-lockfile`, `yarn install --immutable`.",
            "**pnpm** stores each package version once in a global **content-addressable store** and hard-links it into projects. Its `node_modules` is symlinked and strict, so you cannot import packages you did not declare (**phantom dependencies**).",
            "`dependencies` ship with the app; `devDependencies` are build/test tools; `peerDependencies` say \"the host app must provide this\" (React for a component library).",
            "**Scripts**: `npm run build` runs `scripts.build` with `node_modules/.bin` on the `PATH`. npm runs `pre<name>`/`post<name>` scripts automatically. `npx`/`pnpm dlx` run a package binary without installing it globally."
          ],
          table: {
            head: ["", "npm", "Yarn (Berry)", "pnpm"],
            rows: [
              ["Lockfile", "`package-lock.json`", "`yarn.lock`", "`pnpm-lock.yaml`"],
              ["node_modules layout", "Flat (hoisted)", "Plug'n'Play by default, or node_modules", "Symlinked, strict, from global store"],
              ["Disk use", "Copy per project", "Zip cache (PnP)", "One copy per version, hard links"],
              ["CI install", "`npm ci`", "`yarn install --immutable`", "`pnpm install --frozen-lockfile`"],
              ["Workspaces", "`workspaces` in package.json", "`workspaces` in package.json", "`pnpm-workspace.yaml`"]
            ]
          },
          code: [
            {
              title: "How ^ and ~ decide what is allowed (simplified, no prereleases)",
              src: `const parse = v => v.split('.').map(Number);
const cmp = (a, b) => { for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; };

function satisfies(version, range) {
  const v = parse(version), base = parse(range.slice(1));
  let upper;
  if (range[0] === '~') upper = [base[0], base[1] + 1, 0];          // lock MAJOR.MINOR
  else if (base[0] > 0) upper = [base[0] + 1, 0, 0];                // ^1.x: lock MAJOR
  else if (base[1] > 0) upper = [0, base[1] + 1, 0];                // ^0.x: lock MINOR
  else upper = [0, 0, base[2] + 1];                                 // ^0.0.x: lock PATCH
  return cmp(v, base) >= 0 && cmp(v, upper) < 0;
}

const checks = [
  ['1.9.0', '^1.2.3'], ['2.0.0', '^1.2.3'],
  ['1.2.9', '~1.2.3'], ['1.3.0', '~1.2.3'],
  ['0.2.9', '^0.2.3'], ['0.3.0', '^0.2.3'],
  ['0.0.4', '^0.0.3']
];
for (const [v, r] of checks) console.log(r.padEnd(7), v.padEnd(6), satisfies(v, r));`,
              out: `^1.2.3  1.9.0  true
^1.2.3  2.0.0  false
~1.2.3  1.2.9  true
~1.2.3  1.3.0  false
^0.2.3  0.2.9  true
^0.2.3  0.3.0  false
^0.0.3  0.0.4  false`
            },
            {
              title: "package.json scripts (no output)",
              lang: "json",
              src: `{
  "name": "shop-web",
  "private": true,
  "type": "module",
  "packageManager": "pnpm@9.15.0",
  "engines": { "node": ">=20" },
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview",
    "lint": "eslint . --max-warnings=0",
    "format": "prettier --write .",
    "test": "vitest",
    "test:ci": "vitest run --coverage",
    "e2e": "playwright test"
  },
  "dependencies": { "react": "^19.0.0", "react-dom": "^19.0.0" },
  "devDependencies": { "vite": "^8.0.0", "vitest": "^4.0.0", "typescript": "^5.7.0" }
}`
            }
          ],
          tips: [
            "Never delete the lockfile to \"fix\" an install problem in a shared repo; it silently upgrades hundreds of transitive packages.",
            "Commit exactly **one** lockfile. Two lockfiles mean two different dependency trees.",
            "The `packageManager` field plus **Corepack** pins the package manager version for everyone."
          ],
          qa: [
            ["What is the difference between `^` and `~` in package.json?", "**Caret** `^1.2.3` allows any non-breaking update: minor and patch, so `>=1.2.3 <2.0.0`. **Tilde** `~1.2.3` allows only patch updates: `>=1.2.3 <1.3.0`. For `0.x` versions caret is stricter, because in semver a `0.x` minor bump can be breaking: `^0.2.3` means `<0.3.0`."],
            ["Why commit the lockfile, and what does `npm ci` do differently from `npm install`?", "The lockfile pins the **exact tree** of every direct and transitive dependency with integrity hashes, so every developer and CI run gets the same code. `npm install` may update the lockfile to satisfy `package.json`. `npm ci` **never** changes it: it deletes `node_modules`, installs exactly what is locked, and fails if the two files disagree. That makes builds reproducible and fast."],
            ["Why is pnpm faster and stricter than npm?", "pnpm keeps one copy of each package version in a global **content-addressable store** and **hard-links** files into projects, so installs mostly create links instead of copying. Its `node_modules` only exposes your declared dependencies at the top level via symlinks, so code cannot import **phantom dependencies** that only happened to be hoisted."],
            ["Difference between dependencies, devDependencies and peerDependencies?", "**dependencies** are needed at runtime. **devDependencies** are only for building and testing (Vite, ESLint, Vitest). For a bundled frontend app the split mostly documents intent, since the bundler includes whatever is imported. **peerDependencies** are for libraries: they declare \"I work with React 18 or 19, but the host app provides it\", which avoids two copies of React."]
          ]
        },
        {
          id: "bundlers", t: "Bundlers: Webpack vs Vite vs esbuild, Rollup, Turbopack", level: "mid",
          tldr: "A bundler follows imports from entry points, transforms each file and outputs optimised chunks. The tools differ in speed, dev model and plugin ecosystem.",
          points: [
            "Why bundle at all: fewer requests, minification, tree shaking, code splitting, hashing for long-term caching, and transforms for TS, JSX and CSS.",
            "**Webpack**: very configurable through **loaders** (transform files) and **plugins** (hook into the build). Bundles the whole app even in dev. Unique features like **Module Federation**.",
            "**Vite**: dev server serves native ESM on demand; production uses a real bundler. Since **Vite 8** (March 2026) both use **Rolldown**, a Rust bundler with a Rollup-compatible plugin API. Earlier versions used esbuild in dev and Rollup for builds.",
            "**esbuild** (Go) is extremely fast at transforming and bundling, but has a smaller plugin API and limited control over chunking. Often used inside other tools.",
            "**Rollup** produces clean, flat ESM output and pioneered tree shaking; it is the usual choice for **libraries**. **Rolldown** is its Rust successor.",
            "**Turbopack** (Rust, by Vercel) is the incremental bundler for Next.js and is the default there in recent versions. **Rspack** is a Rust Webpack-compatible alternative."
          ],
          table: {
            head: ["Tool", "Written in", "Dev model", "Best for"],
            rows: [
              ["Webpack 5", "JS", "Full bundle + HMR", "Large legacy apps, Module Federation"],
              ["Vite", "JS + Rust (Rolldown, Oxc)", "Unbundled native ESM + HMR", "Most new SPAs and frameworks"],
              ["esbuild", "Go", "Fast rebuilds", "Transforms, simple bundles, tooling internals"],
              ["Rollup / Rolldown", "JS / Rust", "Build-focused", "Libraries, Vite production builds"],
              ["Turbopack", "Rust", "Incremental, function-level caching", "Next.js"],
              ["Rspack", "Rust", "Webpack-compatible", "Speeding up Webpack configs"]
            ]
          },
          code: {
            title: "webpack.config.js essentials (no output)",
            src: `const HtmlWebpackPlugin = require('html-webpack-plugin');

module.exports = (env, argv) => ({
  entry: './src/main.tsx',
  output: {
    filename: '[name].[contenthash].js',   // hash changes only when content changes
    clean: true,
  },
  module: {
    rules: [
      { test: /\\.tsx?$/, use: 'swc-loader', exclude: /node_modules/ },  // loader = file transform
      { test: /\\.css$/, use: ['style-loader', 'css-loader'] },          // runs right-to-left
    ],
  },
  plugins: [new HtmlWebpackPlugin({ template: './index.html' })],     // plugin = build hook
  optimization: { splitChunks: { chunks: 'all' } },                   // vendor chunk
  devtool: argv.mode === 'production' ? 'source-map' : 'eval-cheap-module-source-map',
});`
          },
          tips: [
            "Use **content hashes** in file names and serve them with long `Cache-Control` max-age. Only `index.html` should be short-cached.",
            "Analyse bundles with `rollup-plugin-visualizer` or `webpack-bundle-analyzer` before guessing what is big."
          ],
          qa: [
            ["What is the difference between a loader and a plugin in Webpack?", "A **loader** transforms a single file type as it is imported, for example TS to JS with `ts-loader` or CSS to a JS module with `css-loader`. A **plugin** hooks into the whole build lifecycle to do broader work: generate HTML, extract CSS into files, define env variables, analyse bundles. Loaders work per file; plugins work on the compilation."],
            ["Webpack vs Vite: why is Vite faster in development?", "Webpack **bundles the whole app** before the dev server can serve it, and rebuilds affected parts on change, so start-up grows with app size. Vite **does not bundle source code** in dev: the browser requests ES modules and Vite transforms only the files that page imports, on demand. Dependencies are pre-bundled once and cached. HMR replaces just the edited module, so updates stay fast as the app grows."],
            ["Why do we still bundle for production if browsers support ES modules?", "Unbundled ESM means a **waterfall of requests**: the browser only discovers nested imports after parsing each file, which is slow on real networks. Bundling also gives tree shaking, minification, scope hoisting, smart chunking and content-hashed file names for caching."],
            ["What is Module Federation?", "A Webpack feature (also supported by Rspack and via plugins elsewhere) that lets separately built and deployed apps **load code from each other at runtime** and share dependencies like React. It is a common way to build **micro-frontends**, at the cost of runtime coupling and version negotiation."]
          ]
        },
        {
          id: "vite-dev-server", t: "How the Vite dev server works", level: "adv",
          tldr: "Vite serves your source as native ES modules, transforms each file on request, pre-bundles dependencies once, and pushes HMR updates over a WebSocket.",
          points: [
            "On start, Vite scans for bare imports (`react`, `lodash-es`) and **pre-bundles dependencies** into `node_modules/.vite/deps`. This converts CommonJS to ESM and merges packages with hundreds of internal files into one module.",
            "The browser loads `index.html`, which has `<script type=\"module\" src=\"/src/main.tsx\">`. Each `import` becomes an HTTP request that Vite handles **on demand**.",
            "For each source file Vite runs the plugin pipeline: resolve, load, transform (TS/JSX stripped, CSS turned into a JS module that injects styles), and rewrites bare imports to `/node_modules/.vite/deps/react.js?v=hash`.",
            "Caching: pre-bundled deps get strong cache headers (`max-age=31536000, immutable`); source files use conditional requests (`304 Not Modified`).",
            "**HMR**: on file save Vite finds the module in its **module graph**, walks up to the nearest HMR boundary (a module that accepts updates, like a React component with Fast Refresh) and sends a WebSocket message. The browser re-imports only that module with a timestamp query.",
            "Vite does **not type-check**. Run `tsc --noEmit` (or `vue-tsc`) in a separate process or in CI. Env vars exposed to the client must start with `VITE_` and are read with `import.meta.env`."
          ],
          tips: [
            "If a linked or CJS dependency causes trouble, use `optimizeDeps.include`/`exclude`, and delete `node_modules/.vite` (or run with `--force`) to rebuild the dep cache.",
            "Very large apps can see slow first loads from thousands of module requests in dev. Avoid huge barrel files (`index.ts` re-exporting everything)."
          ],
          qa: [
            ["Explain how Vite's dev server works.", "Vite splits code into **dependencies** and **source**. Dependencies are pre-bundled once into ESM and cached with immutable headers. Source is served as **native ES modules**: the browser requests each import and Vite transforms that file on demand through its plugins, rewriting bare imports to the pre-bundled paths. On edits, Vite uses its module graph to send a **HMR** update over a WebSocket so only the changed module is re-imported. Start-up is fast because nothing is bundled up front."],
            ["Why does Vite pre-bundle dependencies?", "Two reasons. **Compatibility**: many packages still ship CommonJS, which browsers cannot import, so they are converted to ESM. **Performance**: packages like `lodash-es` have hundreds of internal modules, which would mean hundreds of requests; pre-bundling merges them into one file. The result is cached in `node_modules/.vite` and only rebuilt when the lockfile or config changes."],
            ["How does HMR keep component state?", "The bundler swaps the edited module in place instead of reloading the page. For React, **Fast Refresh** re-executes the component module and re-renders it while keeping hook state, as long as the file only exports components. If a file exports non-components or no boundary accepts the update, the change bubbles up and Vite falls back to a **full reload**."]
          ],
          hood: {
            impl: "Vite is an HTTP server plus a plugin pipeline and a module graph; the browser's own ESM loader does the \"bundling\" work in dev.",
            diagram: `Browser                          Vite dev server
┌──────────────────────┐ GET /src/main.tsx  ┌──────────────────────────┐
│ <script type=module> │───────────────────►│ resolve → load →         │
│                      │◄───────────────────│ transform (TS/JSX strip) │
│ import App from      │  JS with imports   │ rewrite 'react' →        │
│  './App.tsx'         │  rewritten         │ /node_modules/.vite/deps │
│                      │ GET /src/App.tsx   │                          │
│                      │───────────────────►│ module graph updated     │
│                      │                    └────────────┬─────────────┘
│ HMR client  ◄────────┼──── WebSocket ─────── file watcher: App.tsx changed
│  re-import           │  {type:'update', path:'/src/App.tsx', t:…}
│  App.tsx?t=…         │
└──────────────────────┘`,
            points: [
              "Pre-bundled deps are fetched once and then served from browser cache, so later page loads only request changed source files.",
              "The same Rollup-style plugin hooks (`resolveId`, `load`, `transform`) run in dev and build, which keeps dev and prod behaviour close."
            ]
          }
        },
        {
          id: "tree-shaking-splitting", t: "Tree shaking & code splitting", level: "adv",
          tldr: "Tree shaking removes exports nobody imports. Code splitting moves code that is not needed yet into chunks loaded later.",
          points: [
            "**Tree shaking** (dead-code elimination for modules) works because ESM `import`/`export` are **static**: the bundler can see which exports are used without running the code. CommonJS `require` is dynamic, so it is hard to shake.",
            "The bundler marks unused exports, then the minifier (Terser, esbuild, Oxc) drops them. Code with **side effects** at module top level must stay.",
            "`\"sideEffects\": false` in a library's `package.json` promises that unused modules can be dropped entirely. List files that do have effects, such as `[\"*.css\", \"./src/polyfills.js\"]`.",
            "`/*#__PURE__*/` before a call tells the minifier that the call has no side effects, so it can be removed if the result is unused.",
            "**Code splitting**: each dynamic `import()` becomes a separate chunk loaded on demand. In React: `const Page = lazy(() => import('./Page'))` inside `<Suspense>`. Split by **route** first.",
            "Bundlers also split **shared/vendor chunks** so common code is cached once. Too many tiny chunks hurt too: aim for a few meaningful chunks and prefetch likely next routes."
          ],
          code: [
            {
              title: "import() returns a promise and is cached: the basis of code splitting",
              src: `let loads = 0;
const loadChart = () => { loads++; return import('node:zlib'); };  // stand-in for a heavy chunk

async function onOpenReport() {
  const mod = await loadChart();            // bundlers emit a separate chunk here
  return typeof mod.gzipSync;
}

(async () => {
  console.log('initial bundle loaded, heavy chunk not yet');
  const [a, b] = await Promise.all([onOpenReport(), onOpenReport()]);
  const m1 = await import('node:zlib'), m2 = await import('node:zlib');
  console.log(a, b, 'calls:', loads, 'same module:', m1 === m2);
})();`,
              out: `initial bundle loaded, heavy chunk not yet
function function calls: 2 same module: true`
            },
            {
              title: "Tree-shake friendly vs unfriendly (no output)",
              src: `// ✗ Pulls the whole library into the bundle (CommonJS, default object)
import _ from 'lodash';
_.debounce(fn, 300);

// ✓ Static named import from an ESM build: only debounce is kept
import { debounce } from 'lodash-es';

// ✗ Top-level side effect: the bundler must keep this module
export const registry = new Map();
registerGlobalPlugin(registry);

// ✓ Mark a pure factory call so it can be dropped when unused
export const theme = /*#__PURE__*/ createTheme({ primary: '#0af' });

// Route-level code splitting in React
const Settings = lazy(() => import('./pages/Settings'));`
            }
          ],
          tips: [
            "Barrel files (`export * from './x'`) can defeat tree shaking when any re-exported module has side effects, and they slow dev servers.",
            "`import * as utils` is still tree-shakable if you only access properties statically (`utils.a`). Passing `utils` around as an object is not."
          ],
          qa: [
            ["What is tree shaking and what prevents it?", "Tree shaking is **removing unused exports** from the final bundle. It relies on ES modules being static. It is blocked by CommonJS (`require`, `module.exports`), by **side effects** at module top level that the bundler must keep, by dynamic property access on a namespace, and by libraries that do not declare `sideEffects: false`. Babel transpiling ESM to CJS before bundling also breaks it."],
            ["What is code splitting and how do you decide where to split?", "Code splitting turns parts of the app into **separate chunks loaded on demand** via dynamic `import()`. I split by **route** first, then by heavy, rarely used features: charts, editors, maps, admin pages, big modals. I check the result with a bundle analyser and avoid splitting so finely that the page triggers a waterfall of tiny requests."],
            ["What does `\"sideEffects\": false` do?", "It is a promise in a package's `package.json` that importing its modules has **no side effects**, so if none of a module's exports are used, the bundler may skip the whole module. If some files do have effects, such as CSS imports or polyfills, list them in an array; otherwise they would be wrongly dropped."]
          ],
          hood: {
            impl: "The bundler builds a module graph, marks which exports are reachable from the entry, and leaves the rest as dead code for the minifier to delete.",
            diagram: `main.js ── import { a } ──► utils.js { a ✓, b ✗, c ✗ }
   │                              │
   │                              └─ b, c unused → dropped by minifier
   │
   └── import('./Chart.js') ─────► chunk-Chart.[hash].js (loaded later)
                                     └─ import 'chart-lib' ─► vendor chunk

Initial download: main + utils(a)      On demand: Chart + vendor`,
            points: [
              "**Scope hoisting** (module concatenation) puts modules into one scope so the minifier can see across module boundaries and drop more code.",
              "For `import()`, the bundler emits a small runtime that fetches the chunk (a `<script>` or native `import()`), caches the module and resolves the promise."
            ]
          }
        },
        {
          id: "transpilers-sourcemaps", t: "Babel vs SWC vs tsc, and source maps", level: "mid",
          tldr: "Transpilers turn modern TS/JSX into JS the target can run. Source maps map that output back to your original code.",
          points: [
            "**Babel** (JS) is the most pluggable transpiler: presets (`@babel/preset-env`, `preset-react`, `preset-typescript`) and custom plugins. It is slower than native tools.",
            "**SWC** (Rust) and **esbuild** (Go) do the same job much faster. Next.js uses SWC; Vite uses esbuild up to v7 and Oxc from v8. **Oxc** is a newer Rust toolchain (parser, transformer, linter).",
            "**`tsc`** is the only one that **type-checks**. The fast tools transpile each file alone and just strip types, so set `isolatedModules: true` to forbid TS features that need cross-file information.",
            "Common setup: a fast transpiler in the bundler, plus `tsc --noEmit` in CI and the editor for types.",
            "**Browserslist** (`browserslist` in package.json) tells tools which browsers to support; syntax is down-levelled to that target. Missing **APIs** need polyfills (core-js), not just syntax transforms.",
            "**Source maps** (`.map` files) link generated positions to original file, line and column. The bundle ends with `//# sourceMappingURL=app.js.map`. In production, use **hidden** source maps uploaded to an error tracker like Sentry, so users cannot download them."
          ],
          table: {
            head: ["Tool", "Language", "Type-checks?", "Typical use"],
            rows: [
              ["Babel", "JS", "No", "Custom transforms, legacy setups, React Native"],
              ["SWC", "Rust", "No", "Next.js, `@swc/jest`, Rspack"],
              ["esbuild", "Go", "No", "Vite ≤7 dev transforms, fast scripts"],
              ["Oxc", "Rust", "No", "Vite 8 / Rolldown transforms, oxlint"],
              ["tsc", "TS (Go port in progress)", "Yes", "`--noEmit` type-check, emitting `.d.ts`"]
            ]
          },
          code: {
            title: "Decode a source map's Base64 VLQ mappings",
            src: `const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function decodeVLQ(segment) {
  const out = [];
  let value = 0, shift = 0;
  for (const ch of segment) {
    const digit = B64.indexOf(ch);
    value += (digit & 31) << shift;          // low 5 bits are data
    if (digit & 32) { shift += 5; continue; } // bit 6 = "more digits follow"
    out.push(value & 1 ? -(value >>> 1) : value >>> 1); // lowest bit = sign
    value = 0; shift = 0;
  }
  return out;
}

// Fields: [generatedColumn, sourceIndex, originalLine, originalColumn, nameIndex]
// Every field is a delta from the previous segment.
const map = { sources: ['src/App.tsx'], names: ['handleClick'], mappings: 'AAAA,SAAS;AACAA' };

const state = [0, 0, 0, 0, 0];
map.mappings.split(';').forEach((line, genLine) => {
  state[0] = 0;                              // generated column resets each line
  for (const seg of line.split(',')) {
    const d = decodeVLQ(seg);
    d.forEach((x, i) => { state[i] += x; });
    const name = d.length === 5 ? ' ' + map.names[state[4]] : '';
    console.log(\`gen \${genLine + 1}:\${state[0]} -> \${map.sources[state[1]]} \${state[2] + 1}:\${state[3]}\${name}\`);
  }
});
console.log(decodeVLQ('gB'), decodeVLQ('D'));`,
            out: `gen 1:0 -> src/App.tsx 1:0
gen 1:9 -> src/App.tsx 1:9
gen 2:0 -> src/App.tsx 2:9 handleClick
[ 16 ] [ -1 ]`
          },
          tips: [
            "`const enum` and namespaces that merge across files break with `isolatedModules`. Use `import type` for type-only imports.",
            "Public production source maps expose your original source code. Use `hidden-source-map` (no `sourceMappingURL` comment) and upload maps to your error tracker."
          ],
          qa: [
            ["Babel vs SWC vs tsc: what does each do?", "All three can turn TypeScript and JSX into plain JavaScript. **Babel** is JS-based and the most extensible. **SWC** (and esbuild) are native and 10–20× faster but just strip types. **tsc** is the only one that actually **type-checks**. In practice I use a fast transpiler for builds and tests, and run `tsc --noEmit` in CI and the editor for type safety."],
            ["What is a source map and how does it work?", "A JSON file that maps each position in the generated code back to the **original file, line, column and name**. The `mappings` field is a compact string: `;` separates generated lines, `,` separates segments, and each segment is a list of **Base64 VLQ** numbers stored as deltas from the previous one. Dev tools and error trackers use it to show the original code in stack traces."],
            ["Should you ship source maps to production?", "Generate them, but usually **don't serve them publicly**. I build with hidden source maps, upload them to Sentry (or similar) during deploy so stack traces are readable, and delete or block them from the CDN. Public maps make debugging easier for anyone but also expose the full original source."],
            ["Why does `isolatedModules` matter?", "Fast transpilers compile **one file at a time** without the type checker, so they cannot tell if an import is a type or a value, or inline a `const enum` from another file. `isolatedModules: true` makes tsc report code that would break under per-file compilation, so the fast tool and tsc agree."]
          ],
          hood: {
            impl: "A v3 source map is JSON with `sources`, `names` and a `mappings` string of Base64 VLQ segments, each a delta from the previous one.",
            diagram: `app.js.map
{ "version": 3,
  "sources":  ["src/App.tsx"],
  "names":    ["handleClick"],
  "mappings": "AAAA,SAAS;AACAA" }
               └─┬┘ └─┬┘ └─┬─┘
     gen line 1 ─┤    │    └─ gen line 2: [0,0,+1,0,0] → 2:9 handleClick
                 │    └─ [9,0,0,9] → gen col 9 ↔ src 1:9
                 └─ [0,0,0,0] → gen col 0 ↔ src 1:0
';' = next generated line   ',' = next segment   values are deltas
VLQ digit (6 bits): [continue][5 data bits]; first digit's low bit = sign`,
            points: [
              "Using deltas keeps numbers small, and small numbers fit in one Base64 character, which keeps maps compact.",
              "Webpack's `devtool` values trade accuracy for speed: `eval-cheap-module-source-map` maps lines only and rebuilds fast; `source-map` is full quality and slow."
            ]
          }
        }
      ]
    },
    {
      g: "Code quality, monorepos & CI",
      items: [
        {
          id: "eslint-prettier", t: "ESLint & Prettier", level: "basic",
          tldr: "ESLint finds bugs and bad patterns; Prettier only formats. Let Prettier own formatting and turn off ESLint's style rules.",
          points: [
            "**ESLint** parses code into an AST and runs rules on it: unused variables, `no-undef`, React hook rules (`react-hooks/rules-of-hooks`, `exhaustive-deps`), accessibility (`jsx-a11y`), and import rules.",
            "ESLint 9 uses **flat config** (`eslint.config.js`) by default: an array of config objects. The legacy `.eslintrc` format is deprecated.",
            "**Prettier** is an opinionated formatter: it reprints code from the AST with few options, which ends style debates in code review.",
            "Use `eslint-config-prettier` to **disable** ESLint rules that conflict with Prettier. Run Prettier separately rather than as an ESLint rule; it is faster and the output is clearer.",
            "Run on commit with **husky + lint-staged** (only staged files), and in CI with `eslint . --max-warnings=0` and `prettier --check .`.",
            "`typescript-eslint` adds TS-aware rules; type-aware rules (like `no-floating-promises`) need type information and are slower but catch real bugs. **Biome** and **oxlint** are fast Rust alternatives."
          ],
          code: {
            title: "eslint.config.js (flat config, no output)",
            src: `import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import prettier from 'eslint-config-prettier';

export default tseslint.config(
  { ignores: ['dist', 'coverage'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  prettier,   // last: turns off rules that fight Prettier
);`
          },
          tips: [
            "Add an `.editorconfig` and enable format-on-save so formatting never shows up in diffs.",
            "Prefer `error` over `warn` in CI; warnings that never fail the build pile up and get ignored."
          ],
          qa: [
            ["What is the difference between ESLint and Prettier?", "**ESLint** is a **linter**: it analyses code for bugs and risky patterns (unused vars, missing hook deps, `==` misuse) and can autofix some. **Prettier** is a **formatter**: it only decides layout (quotes, line breaks, indentation). They overlap on style, so I let Prettier own formatting and use `eslint-config-prettier` to switch off ESLint's formatting rules."],
            ["How do you enforce code quality across a team?", "Shared ESLint and Prettier configs in the repo, format-on-save in the editor, **husky + lint-staged** to check staged files before commit, and the **same checks in CI** as a required status (lint, `prettier --check`, `tsc --noEmit`, tests). Local hooks are a convenience; CI is the real gate."],
            ["What is ESLint flat config?", "The config format that is the default since ESLint 9: a single `eslint.config.js` exporting an **array of config objects**, each with `files`, `ignores`, `languageOptions`, `plugins` and `rules`. Plugins are imported as JS objects instead of resolved by string name, and there is no cascading `.eslintrc` lookup per folder, so the final config is easier to reason about."]
          ]
        },
        {
          id: "monorepos", t: "Monorepos: workspaces, Turborepo & Nx", level: "adv",
          tldr: "Workspaces link local packages together; Turborepo and Nx add a task graph, caching and \"only build what changed\".",
          points: [
            "A **monorepo** holds many apps and packages (web, admin, ui-kit, utils) in one repo, with atomic cross-package changes and one set of tooling.",
            "**Workspaces** (npm, Yarn, pnpm) install all packages together and **symlink** local packages, so `apps/web` can depend on `\"@acme/ui\": \"workspace:*\"` (pnpm/Yarn protocol) without publishing.",
            "**Turborepo** reads `turbo.json` `tasks`. `\"dependsOn\": [\"^build\"]` means \"build my dependencies first\". It hashes inputs (files, env, lockfile) and **caches outputs** locally or remotely, so unchanged tasks are replayed instantly.",
            "**Nx** does the same plus a richer **project graph**, `nx affected` to run only projects touched by a change, code generators and module-boundary lint rules.",
            "Versioning and publishing: **Changesets** collects change notes per PR and bumps versions and changelogs for published packages.",
            "Costs: tooling complexity, slower installs and CI without caching, and the need for clear ownership (CODEOWNERS) and boundaries between packages."
          ],
          table: {
            head: ["", "Workspaces only", "Turborepo", "Nx"],
            rows: [
              ["Linking local packages", "Yes", "Uses workspaces", "Uses workspaces (or its own)"],
              ["Task ordering by deps", "Basic (`pnpm -r` topological)", "Yes (`dependsOn`)", "Yes (project graph)"],
              ["Local + remote cache", "No", "Yes", "Yes"],
              ["Affected-only runs", "Filters (`--filter ...[origin/main]`)", "Yes (`--filter`, `--affected`)", "Yes (`nx affected`)"],
              ["Generators, boundary rules", "No", "Basic generators", "Yes"]
            ]
          },
          code: [
            {
              title: "pnpm-workspace.yaml + turbo.json (no output)",
              lang: "yaml",
              src: `# pnpm-workspace.yaml
packages:
  - "apps/*"
  - "packages/*"`
            },
            {
              lang: "json",
              src: `{
  "$schema": "https://turborepo.com/schema.json",
  "tasks": {
    "build": { "dependsOn": ["^build"], "outputs": ["dist/**"] },
    "test":  { "dependsOn": ["^build"], "outputs": ["coverage/**"] },
    "lint":  {},
    "dev":   { "cache": false, "persistent": true }
  }
}`
            }
          ],
          tips: [
            "Declare every `outputs` folder and every env var that affects a build; otherwise the cache can replay a stale result.",
            "Keep a single version of React (and other singletons) across the repo, or you get \"invalid hook call\" from duplicate copies."
          ],
          qa: [
            ["Monorepo vs polyrepo: trade-offs?", "A **monorepo** gives atomic changes across apps and shared packages, one toolchain, easy code sharing and refactoring, and a single CI. The costs are tooling complexity, the need for caching to keep CI fast, and wider access to code. **Polyrepos** give clear ownership and independent releases, but shared code has to be published and versions drift. For one product with several frontends sharing a UI kit, I'd pick a monorepo with Turborepo or Nx."],
            ["How does Turborepo make builds faster?", "It builds a **task graph** from workspace dependencies and `turbo.json`, runs independent tasks in parallel, and computes a **hash of each task's inputs** (source files, dependencies' hashes, env vars, config). If the hash matches a previous run, it restores the cached outputs and logs instead of running the task. With **remote caching**, CI and teammates share those results."],
            ["What does `workspace:*` mean?", "It is the **workspace protocol** in pnpm and Yarn: always resolve this dependency to the **local package** in the repo, never from the registry. On publish, it is replaced with the real version number."]
          ],
          hood: {
            impl: "Turborepo and Nx are content-addressed task runners: hash the inputs, look up the hash in a cache, and either replay or execute.",
            diagram: `turbo run build
┌──────────┐   ^build    ┌──────────────┐   ^build    ┌──────────────┐
│ apps/web │────────────►│ packages/ui  │────────────►│ packages/cfg │
└────┬─────┘             └──────┬───────┘             └──────┬───────┘
     │ hash(src + deps' hashes + env + lockfile slice)       │
     ▼                          ▼                            ▼
┌───────────────────────── cache (local / remote) ──────────────────┐
│ hit  → restore dist/** + replay logs   (milliseconds)             │
│ miss → run task, store outputs under its hash                     │
└───────────────────────────────────────────────────────────────────┘`,
            points: [
              "A change in `packages/ui` changes its hash, which changes the hash of every dependent (`apps/web`), so exactly the affected tasks rerun.",
              "Undeclared inputs (an env var, a file outside the package) are the main source of **wrong cache hits**."
            ]
          }
        },
        {
          id: "frontend-ci", t: "CI for frontend projects", level: "adv",
          tldr: "A good pipeline is fast, reproducible and gives clear signals: install from the lockfile, run cheap checks first, parallelise tests, and keep artifacts for debugging.",
          points: [
            "Typical order: install (frozen lockfile, cached) → **lint + format check + type-check** → **unit/integration tests with coverage** → **build** → **E2E** against a preview build → deploy preview.",
            "Speed: cache the package manager store (`actions/setup-node` with `cache: pnpm`), cache Playwright browsers, use Turborepo/Nx remote cache, and run only affected projects on PRs.",
            "**Shard** slow suites across machines: `playwright test --shard=1/4`, `vitest --shard=1/4`, then merge reports.",
            "Install E2E browsers with `npx playwright install --with-deps`, or use the official Playwright Docker image for stable fonts and screenshots.",
            "Upload **artifacts** on failure: Playwright HTML report and traces, coverage reports, bundle stats. Post a **preview deployment** URL on each PR.",
            "Guardrails: required status checks, **bundle size budgets** (size-limit, Lighthouse CI), dependency audits and automated updates (Dependabot, Renovate), and secrets kept in the CI store, never in the repo."
          ],
          code: {
            title: ".github/workflows/ci.yml (no output)",
            lang: "yaml",
            src: `name: CI
on: [pull_request]
jobs:
  checks:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: pnpm }
      - run: pnpm install --frozen-lockfile
      - run: pnpm lint && pnpm exec prettier --check . && pnpm exec tsc --noEmit
      - run: pnpm test:ci
      - run: pnpm build

  e2e:
    needs: checks
    runs-on: ubuntu-latest
    strategy:
      matrix: { shard: [1, 2, 3, 4] }
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: pnpm }
      - run: pnpm install --frozen-lockfile
      - run: pnpm exec playwright install --with-deps
      - run: pnpm exec playwright test --shard=\${{ matrix.shard }}/4
      - uses: actions/upload-artifact@v4
        if: \${{ !cancelled() }}
        with: { name: report-\${{ matrix.shard }}, path: playwright-report }`
          },
          tips: [
            "Fail fast: put the cheapest checks first so a lint error does not wait for a 10-minute E2E run.",
            "Run E2E against a **production build** (`vite preview`, `next start`), not the dev server; dev mode hides minification and env bugs."
          ],
          qa: [
            ["Design a CI pipeline for a React app.", "On every PR: checkout, set up Node with a **cached** pnpm store, `pnpm install --frozen-lockfile`. Then fast checks in parallel: lint, Prettier check, `tsc --noEmit`. Then Vitest with coverage thresholds, then a production build with a bundle size budget. E2E with Playwright runs against the built preview, **sharded** across 4 machines, with traces uploaded on failure. Finally a preview deploy URL is posted to the PR. Branch protection makes these checks required, and Turborepo's remote cache skips unchanged work."],
            ["How would you speed up a slow frontend CI?", "Measure first, then: cache dependencies and browser binaries, use **remote task caching** (Turborepo/Nx) and run only **affected** projects, **shard** tests across machines, run independent jobs in parallel, move slow E2E checks of non-critical paths to a nightly job, and replace slow tools (Babel→SWC, Jest→Vitest, ESLint type-aware rules only where needed)."],
            ["How do you catch bundle-size or performance regressions in CI?", "Set **budgets**: `size-limit` or a bundler plugin fails the build when a chunk grows past a limit and comments the diff on the PR. **Lighthouse CI** runs against the preview build and asserts on scores or metrics like LCP and total JS. A bundle analyser report as an artifact helps find what grew."]
          ]
        }
      ]
    }
  ]
});
