/* Dev Recall — React interview cheat sheet.
   Sources consulted: react.dev (Learn + API reference + blog posts for React 18, 19, 19.2, 19.3 and
   React Compiler v1.0), legacy.reactjs.org reconciliation notes, testing-library.com, reactrouter.com,
   and common question lists (GeeksforGeeks, InterviewBit, roadmap.sh). Written in our own words.
   Every snippet with `out` is executed by tools/check.mjs and must print exactly that output. */
DR.register({
  id: "react",
  module: "frontend",
  title: "React",
  sub: "Rendering, hooks, state, performance, patterns and React 18/19",
  lang: "js",
  intro: "React interviews check whether you understand **how React decides what to render and when**: state snapshots, re-render triggers, reconciliation and keys, and the rules of hooks. Then they move to effects, memoization, state management, React 18 concurrency and the React 19 Actions APIs. JSX examples are illustrative; the plain-JS snippets simulate the logic (batching, stale closures, reducers) and are verified. Read the 15-minute revision, then use **Quiz** mode and answer out loud.",
  quick: [
    "A component is a **pure function** of props + state + context that returns JSX. Rendering must have no side effects; side effects go in event handlers or effects.",
    "A component re-renders when **its state changes**, its **parent re-renders**, or a **context it reads** changes. Props changing alone is not a trigger; the parent re-rendering is.",
    "State is a **snapshot** per render. `setX` schedules a new render; it does not change `x` in the current one. Use `setX(prev => ...)` when the next value depends on the previous.",
    "React 18+ **batches automatically** everywhere (events, timeouts, promises). Many `setState` calls in one tick cause one render.",
    "**Reconciliation**: different element type at the same position = destroy and rebuild the subtree; same type = update props and recurse. Children lists are matched by **key**.",
    "Keys must be **stable and unique among siblings**. Index keys break state when items are inserted, removed or reordered. Changing a key on purpose **resets** a component.",
    "Rules of hooks: call them **only at the top level** of components or custom hooks, never in loops, conditions or after an early return. React tracks hooks by **call order**. (`use()` is the one exception that can be conditional.)",
    "`useEffect` runs **after paint**; `useLayoutEffect` runs **after DOM mutation but before paint**. Return a cleanup function; it runs before the next effect and on unmount.",
    "Strict Mode in development **double-invokes** component bodies and runs effects **mount → cleanup → mount** to expose impure code and missing cleanups.",
    "`useRef` holds a mutable `.current` that survives renders and **does not trigger a render** when changed. Use it for DOM nodes, timers and previous values.",
    "`useMemo` caches a value, `useCallback` caches a function, `React.memo` skips re-rendering a component when props are **shallowly equal**. They are optimisations, not guarantees. React Compiler (v1.0, Oct 2025) can add them automatically.",
    "Context is for **passing** values deeply, not a full state manager: every consumer re-renders when the value changes. Redux/Zustand add selectors, devtools and middleware.",
    "React 18: `createRoot`, concurrent rendering, `useTransition` (mark updates non-urgent), `useDeferredValue` (lag a value), streaming SSR with Suspense.",
    "React 19: **Actions** (async functions in transitions), `useActionState`, `useOptimistic`, `useFormStatus`, `use()`, `ref` as a normal prop, `<Context>` as provider, Server Components and Server Functions.",
    "Error boundaries are still **class components** (`getDerivedStateFromError` + `componentDidCatch`); they do not catch errors in event handlers or async code.",
    "RTL philosophy: test what the user sees. Prefer `getByRole`, use `findBy*` for async UI, `queryBy*` to assert absence, and `user-event` for interactions."
  ],
  groups: [
    {
      g: "Core concepts",
      items: [
        {
          id: "what-is-react",
          t: "Virtual DOM, declarative UI & JSX",
          level: "basic",
          tldr: "You describe what the UI should look like for a given state; React works out the minimal DOM changes.",
          points: [
            "React is a **library for building UIs from components**. It is declarative: you write `UI = f(state)` and React keeps the DOM in sync.",
            "The **virtual DOM** is a tree of plain JS objects (React elements) describing the UI. On each update React builds a new tree, compares it to the old one and applies only the differences to the real DOM.",
            "The virtual DOM is not “faster than the DOM”. Its value is that you can **re-render declaratively** and React batches and minimises the real DOM work for you.",
            "**JSX** is syntax sugar. A compiler (Babel, SWC, esbuild, TypeScript) turns `<div className=\"a\">hi</div>` into `jsx('div', { className: 'a', children: 'hi' })` with the automatic runtime (React 17+), so you no longer need `import React`.",
            "JSX rules: one root element (or a `<>Fragment</>`), close every tag, `className` and `htmlFor`, camelCase attributes, and `{}` for any JS expression (not statements).",
            "JSX escapes embedded strings by default, which protects against XSS. `dangerouslySetInnerHTML` turns that off."
          ],
          table: {
            title: "Real DOM vs virtual DOM",
            head: ["", "Real DOM", "Virtual DOM"],
            rows: [
              ["What it is", "Browser objects (`HTMLElement`)", "Plain JS objects (React elements)"],
              ["Cost to create", "Expensive (layout, style)", "Cheap"],
              ["Update style", "Imperative (`el.textContent = ...`)", "Declarative (return new JSX)"],
              ["Who touches it", "You or React DOM", "Only React"]
            ]
          },
          code: [
            {
              title: "JSX compiles to plain objects",
              src: `// <h1 className="title">Hello, {name}</h1> compiles to roughly:
function jsx(type, props) { return { type, props }; }

const name = 'Ada';
const el = jsx('h1', { className: 'title', children: ['Hello, ', name] });
console.log(JSON.stringify(el));
console.log(typeof el, el.type);`,
              out: `{"type":"h1","props":{"className":"title","children":["Hello, ","Ada"]}}
object h1`
            },
            {
              title: "JSX expressions",
              src: `function Greeting({ user, items }) {
  return (
    <>
      <h1 className="title">Hi, {user.name}</h1>
      <label htmlFor="q">Search</label>
      <input id="q" style={{ fontSize: 14 }} />
      <p>{items.length} items</p>
    </>
  );
}`
            }
          ],
          tips: [
            "A React **element** is an immutable object describing UI. A **component** is the function that returns elements. A **component instance** is the stateful thing React keeps in its tree.",
            "Returning `null`, `false` or `undefined` renders nothing. But `{0 && <X/>}` renders a literal `0`."
          ],
          qa: [
            ["What is the virtual DOM and why does React use it?", "The **virtual DOM** is a lightweight JS object tree that describes the UI. When state changes, React renders a new tree, **diffs** it against the previous one and commits only the needed changes to the real DOM.\nThe main benefit is the programming model: you write declarative code as if you re-render everything, and React does the minimal imperative work and batches it."],
            ["Is the virtual DOM faster than direct DOM manipulation?", "Not in general. Hand-written, targeted DOM updates are always at least as fast. The virtual DOM is **fast enough** while giving you declarative code. Frameworks like Svelte and Solid skip a virtual DOM entirely, which shows it is a design choice, not a requirement."],
            ["What does JSX compile to?", "With the **automatic runtime**, `<Button kind=\"x\">Hi</Button>` becomes `jsx(Button, { kind: 'x', children: 'Hi' })` imported from `react/jsx-runtime`. The older classic runtime used `React.createElement`, which is why files used to need `import React`. The result is a plain object `{ type, props, key, ... }`."]
          ]
        },
        {
          id: "components-props-state",
          t: "Components, props, state & lifting state",
          level: "basic",
          tldr: "Props flow down and are read-only; state is private memory. Shared state lives in the closest common parent.",
          points: [
            "**Function components** are the standard. Class components still work but are legacy, except for error boundaries.",
            "**Props** are inputs from the parent. They are read-only: never mutate them. `children` is a prop too.",
            "**State** is data a component owns and changes over time. Updating it with the setter schedules a re-render of that component and its children.",
            "**One-way data flow**: data goes down via props, events go up via callback props (`onChange`, `onSelect`).",
            "Do not store what you can **derive** during render (full name from first + last, filtered list from list + query). Duplicated state drifts out of sync.",
            "Component names must start with a **capital letter**; lowercase tags are treated as HTML elements.",
            "**Lifting state up**: when two siblings need the same data, move the state to their nearest common parent and pass it down with setter callbacks.",
            "Keep state **as low as possible** but **as high as necessary**. Too high causes needless re-renders; too low causes duplication.",
            "Lists: `items.map(item => <Row key={item.id} {...} />)`. Filter/sort before mapping, ideally derived during render.",
            "Conditionals: `cond && <X/>`, `cond ? <A/> : <B/>`, early `return null`, or a lookup object for many cases.",
            "`&&` with a number is a trap: `{count && <Badge/>}` renders `0`. Use `count > 0 &&`.",
            "Fragments group siblings without an extra DOM node; use `<Fragment key={id}>` when a list item renders several elements."
          ],
          table: {
            title: "Props vs state",
            head: ["", "Props", "State"],
            rows: [
              ["Owned by", "Parent", "The component itself"],
              ["Mutable?", "No (read-only)", "Yes, but only through the setter"],
              ["Change triggers render?", "Only because the parent re-rendered", "Yes"],
              ["Used for", "Configuration, data, callbacks", "Interactive data that changes over time"]
            ]
          },
          code: [
            {
              src: `function Counter({ step = 1, onChange }) {
  const [count, setCount] = useState(0);

  function handleClick() {
    const next = count + step;
    setCount(next);
    onChange?.(next);          // event goes up to the parent
  }
  return <button onClick={handleClick}>Clicked {count}</button>;
}

function App() {
  return <Counter step={2} onChange={n => console.log(n)} />;
}`
            },
            {
              title: "The && gotcha in plain JS",
              src: `const render = (count) => count && 'Badge';
console.log(JSON.stringify([render(3), render(0), render(''), render(null)]));
// React renders numbers (0) and strings, but skips false/null/undefined/''
const safe = (count) => count > 0 && 'Badge';
console.log(JSON.stringify([safe(3), safe(0)]));`,
              out: `["Badge",0,"",null]
["Badge",false]`
            },
            {
              title: "Lifting state",
              src: `function Accordion({ panels }) {
  const [openId, setOpenId] = useState(panels[0]?.id);   // lifted
  return panels.map(p => (
    <Panel
      key={p.id}
      title={p.title}
      isOpen={p.id === openId}
      onShow={() => setOpenId(p.id)}
    >
      {p.body}
    </Panel>
  ));
}`
            }
          ],
          tips: [
            "Default props for function components: use default parameter values. `defaultProps` on function components and `propTypes` were **removed in React 19**; use TypeScript.",
            "Pass `onClick={handleClick}`, not `onClick={handleClick()}`. The second calls it during render.",
            "If both a parent and a child need to update data, the parent owns it and passes a setter or a semantic callback (`onSelect`).",
            "An empty string renders nothing but a `0` or `NaN` renders as text."
          ],
          qa: [
            ["Difference between props and state?", "**Props** are passed in by the parent and are read-only for the child. **State** is owned by the component and changed through its setter, which triggers a re-render.\nA prop value often originates as state somewhere higher up; the child just receives a snapshot of it."],
            ["Function vs class components?", "Function components use **hooks** for state and lifecycle, are shorter, avoid `this` confusion, and make logic reuse easy with custom hooks. Class components use `this.state`, `setState` and lifecycle methods. New code should use functions; classes remain only for **error boundaries** (no hook equivalent yet)."],
            ["What is derived state and why avoid storing it?", "Derived state is anything you can **compute from existing props or state**. Storing it in `useState` means two sources of truth that must be kept in sync, usually with an effect, which causes extra renders and bugs. Compute it during render, and wrap it in `useMemo` only if it is expensive."],
            ["What does “lifting state up” mean?", "Moving state from child components into their **closest common parent** so it becomes the single source of truth. The parent passes the value and change handlers down as props. It is the standard way to keep siblings in sync."],
            ["Why does `{items.length && <List/>}` sometimes show 0?", "`&&` returns the left operand when it is falsy, and React renders **numbers** including `0`. Use a boolean: `items.length > 0 && <List/>` or a ternary."]
          ]
        },
        {
          id: "rendering",
          t: "Rendering & re-render triggers",
          level: "basic",
          tldr: "Trigger → render (call components) → commit (touch the DOM). A parent render re-renders all its children by default.",
          points: [
            "**Trigger**: the initial `root.render()`, or a state update (`setState`, `dispatch`, context change, `useSyncExternalStore` change).",
            "**Render phase**: React calls your component functions to get new JSX and diffs it. This must be pure and can be paused, repeated or thrown away in concurrent mode.",
            "**Commit phase**: React applies DOM changes, sets refs, then runs layout effects synchronously and passive effects (`useEffect`) after paint.",
            "When a component renders, **all its descendants render too**, regardless of props, unless they are memoised (`React.memo`) and their props are equal.",
            "If you set state to a value that is `Object.is`-equal to the current one, React **bails out** and skips the children.",
            "Rendering is not the same as updating the DOM. A render whose output did not change commits nothing."
          ],
          table: {
            title: "What causes a re-render?",
            head: ["Cause", "Re-renders?", "Note"],
            rows: [
              ["Own state set to a new value", "Yes", "`Object.is` comparison"],
              ["Own state set to the same value", "No", "React bails out"],
              ["Parent re-renders", "Yes", "Unless `React.memo` and props shallow-equal"],
              ["Context value it reads changes", "Yes", "Even through `React.memo`"],
              ["Ref `.current` changes", "No", "Refs are invisible to rendering"],
              ["A variable outside React changes", "No", "Use state or `useSyncExternalStore`"]
            ]
          },
          code: {
            title: "Mutation vs new reference (React's Object.is check)",
            src: `let state = { items: ['a'] };
const shouldRender = (prev, next) => !Object.is(prev, next);

const mutated = state; mutated.items.push('b');        // same object
console.log('mutate:', shouldRender(state, mutated));

const copy = { ...state, items: [...state.items, 'c'] }; // new object
console.log('copy:', shouldRender(state, copy));
console.log(state.items, copy.items);`,
            out: `mutate: false
copy: true
[ 'a', 'b' ] [ 'a', 'b', 'c' ]`
          },
          tips: [
            "“Props changed” is not really a trigger. Props only change because the parent rendered, and that alone already re-renders the child.",
            "Moving state **down** into the component that uses it, or passing JSX as `children`, often removes re-renders without any memoisation."
          ],
          qa: [
            ["When does a React component re-render?", "When its **own state** changes, when its **parent re-renders**, or when a **context** it consumes changes. Hooks built on these (like a store via `useSyncExternalStore`) trigger renders the same way. Changing a ref or a plain variable never does."],
            ["Why does mutating state not update the UI?", "The setter compares old and new with **`Object.is`**. If you push into the same array and pass it back, the reference is unchanged, so React bails out. Always create a new object or array (`[...arr, x]`, `{ ...obj, k: v }`, `map`, `filter`)."],
            ["How do you stop a child re-rendering when its parent re-renders?", "First try structure: **move state down** or **lift content up** as `children` so the child is created by a component that did not re-render. If needed, wrap the child in **`React.memo`** and keep its props stable with `useMemo`/`useCallback`, or let React Compiler do it."]
          ]
        },
        {
          id: "reconciliation-keys",
          t: "Reconciliation & keys",
          level: "mid",
          tldr: "React diffs trees in O(n) using two rules: element type and key. Keys tell React which child is which.",
          points: [
            "A full tree diff is O(n³). React uses a **heuristic O(n)** algorithm based on two assumptions.",
            "Rule 1: elements of **different types** produce different trees. `<div>` → `<span>` or `<A>` → `<B>` unmounts the old subtree (state lost) and mounts a new one.",
            "Rule 2: for the **same type**, React keeps the DOM node / component instance and only updates changed props, then recurses into children.",
            "For lists, React matches children by **key**. Without keys (or with index keys) it matches by position.",
            "State is tied to a **position in the tree**, not to the component function. Same component at the same position keeps its state.",
            "Giving a component a **new key** forces a remount, a clean way to reset a form when the selected user changes: `<Profile key={userId} />`."
          ],
          table: {
            title: "Choosing keys",
            head: ["Key choice", "OK?", "Why"],
            rows: [
              ["Database id / stable unique id", "Best", "Survives reorders and inserts"],
              ["Array index", "Only for static lists", "Inserts and reorders reuse the wrong state"],
              ["`Math.random()` / `crypto.randomUUID()` in render", "Never", "New key every render remounts every item"],
              ["Content hash / unique name", "OK", "If truly unique among siblings"]
            ]
          },
          code: [
            {
              title: "Why index keys break: simulate matching old to new children",
              src: `// Each item keeps local state (e.g. typed text) matched by key.
function reconcile(oldList, newList, keyOf) {
  const stateByKey = new Map(oldList.map((it, i) => [keyOf(it, i), it.typed]));
  return newList.map((it, i) => it.label + '=' + (stateByKey.get(keyOf(it, i)) ?? ''));
}
const before = [{ id: 'b', label: 'Bob', typed: 'hi Bob' }, { id: 'c', label: 'Cy', typed: 'hi Cy' }];
const after = [{ id: 'a', label: 'Ann' }, ...before];          // insert at top

console.log('index keys:', reconcile(before, after, (it, i) => i));
console.log('id keys:   ', reconcile(before, after, it => it.id));`,
              out: `index keys: [ 'Ann=hi Bob', 'Bob=hi Cy', 'Cy=' ]
id keys:    [ 'Ann=', 'Bob=hi Bob', 'Cy=hi Cy' ]`
            },
            {
              title: "Resetting state with a key",
              src: `// Switching contacts remounts the editor, so draft text is cleared.
<ChatEditor key={contact.id} contact={contact} />

// Bug: defining a component inside another gives it a new type each render,
// so React unmounts and remounts it (focus and state are lost every keystroke).
function Parent() {
  function Input() { return <input />; }   // move this outside Parent
  return <Input />;
}`
            }
          ],
          tips: [
            "Keys only need to be unique **among siblings**, not globally. They are not passed as a prop to the child.",
            "Never declare a component inside another component. Each render creates a new function, so React sees a new type and remounts."
          ],
          qa: [
            ["What is reconciliation?", "**Reconciliation** is the process of comparing the new element tree with the previous one to decide what to change. React assumes different types mean different subtrees, and uses **keys** to match list children, which makes the diff O(n) instead of O(n³)."],
            ["Why are keys needed, and why is the index a bad key?", "Keys give each list item a **stable identity** so React can match it across renders, keep its state and DOM node, and move it instead of re-creating it.\nWith **index keys**, inserting at the top shifts every index, so item state (input text, checkbox, focus) attaches to the wrong row and React does more DOM work. Index is fine only for static lists that never reorder."],
            ["What happens if you change a component's key?", "React treats it as a **different component**: it unmounts the old instance (running cleanups, dropping state) and mounts a fresh one. This is the recommended way to **reset state** when an identity changes, instead of syncing it in an effect."]
          ],
          hood: {
            impl: "For a child list, React walks old and new children in order, then puts the leftover old fibers into a **Map by key** to find moves.",
            diagram: `old:  [A:key1] [B:key2] [C:key3]
new:  [D:key4] [A:key1] [B:key2] [C:key3]

pass 1: compare in order: key4 vs key1 -> mismatch, stop
pass 2: map old by key { key1:A, key2:B, key3:C }
        D  -> not in map    -> create fiber   (Placement)
        A  -> found key1    -> reuse, update props
        B  -> found key2    -> reuse
        C  -> found key3    -> reuse
leftover old fibers in map -> delete          (Deletion)`,
            points: [
              "With index keys the same insert matches old A to new D, B to A and so on, so every item gets an update and the last one is newly created.",
              "Type check comes first: same key but a different type is still a remount.",
              "The diff only compares siblings at the same level. React never tries to detect a subtree moving to a different parent."
            ]
          }
        },
        {
          id: "fiber",
          t: "Fiber architecture",
          level: "adv",
          tldr: "Fiber is React's internal reimplementation (React 16) that splits rendering into small units of work that can be paused, prioritised and resumed.",
          points: [
            "Before Fiber, the **stack reconciler** rendered recursively and synchronously; a big update blocked the main thread until done.",
            "A **fiber** is a JS object for one component or host node: `type`, `key`, `props`, `stateNode`, the hooks linked list (`memoizedState`), effect flags, and `child`/`sibling`/`return` pointers.",
            "The linked-list shape lets React walk the tree with a loop instead of recursion, so it can **stop after any unit of work** and yield to the browser.",
            "**Double buffering**: there is a `current` tree (on screen) and a `workInProgress` tree being built. On commit React swaps them.",
            "**Lanes** are bit flags for priority: a click (sync/discrete) beats a transition, which beats offscreen work. Higher-priority updates can interrupt lower ones.",
            "Fiber is what makes concurrent features possible: Suspense, transitions, `useDeferredValue`, streaming SSR and selective hydration."
          ],
          code: {
            title: "Depth-first walk using child / sibling / return pointers",
            src: `function fiber(type, ...kids) {
  const f = { type, child: null, sibling: null, return: null };
  kids.forEach((k, i) => { k.return = f; if (i === 0) f.child = k; else kids[i - 1].sibling = k; });
  return f;
}
const root = fiber('App', fiber('Header'), fiber('List', fiber('Item1'), fiber('Item2')));

// The work loop: no recursion, so it could pause after any step.
const order = [];
let node = root;
while (node) {
  order.push(node.type);                         // "beginWork"
  if (node.child) { node = node.child; continue; }
  while (node && !node.sibling) node = node.return; // climb up ("completeWork")
  node = node && node.sibling;
}
console.log(order.join(' -> '));`,
            out: `App -> Header -> List -> Item1 -> Item2`
          },
          tips: [
            "Fiber internals are not public API. In interviews explain the ideas (units of work, priorities, two trees), not field names as facts you rely on.",
            "Because the render phase can run more than once for one commit, render code must be pure."
          ],
          qa: [
            ["What is React Fiber?", "**Fiber** is the reconciliation engine introduced in React 16. Each element becomes a fiber node linked by child, sibling and return pointers. Work is split into small units processed in a loop, so React can **pause, resume, abort and prioritise** rendering instead of blocking the main thread."],
            ["What are the current and work-in-progress trees?", "**current** is the fiber tree matching what is on screen. During an update React builds a **workInProgress** tree, reusing fibers where possible. When the render is complete, the commit phase applies DOM changes and the work-in-progress tree becomes current. If the render is interrupted, the unfinished tree is thrown away and the screen never shows partial state."]
          ],
          hood: {
            impl: "Each fiber is a node in a singly linked tree; `alternate` links a fiber to its twin in the other tree.",
            diagram: `   current tree                 workInProgress tree
  ┌───────────┐  alternate    ┌───────────┐
  │ App       │◄─────────────►│ App       │
  └─────┬─────┘               └─────┬─────┘
   child│                      child│
  ┌─────▼─────┐   sibling     ┌─────▼─────┐   sibling   ┌───────────┐
  │ Header    │──────► List   │ Header    │────────────►│ List*     │
  └───────────┘               └───────────┘             └─────┬─────┘
                                       * flagged Update  child│ ...
render phase: build WIP (interruptible) → commit: swap pointers (sync)`,
            points: [
              "The scheduler gives React a time slice (about 5 ms) and React checks `shouldYield()` between units of work.",
              "Effects to run are marked with flags on fibers, so the commit phase only visits fibers that changed.",
              "Hooks state lives on the fiber in `memoizedState` as a linked list, in call order, which is why hook order must not change."
            ]
          }
        }
      ]
    },
    {
      g: "Hooks",
      items: [
        {
          id: "rules-of-hooks",
          t: "Rules of hooks & custom hooks",
          level: "basic",
          tldr: "Hooks are matched by call order, so call them unconditionally at the top level; package reusable hook logic in `use`-prefixed custom hooks.",
          points: [
            "Rule 1: call hooks only at the **top level**: not inside conditions, loops, nested functions, `try/catch`, or after an early `return`.",
            "Rule 2: call hooks only from **React function components or custom hooks** (names starting with `use`), not from regular functions or classes.",
            "Why: React stores hook data in a **list on the fiber**. On each render the Nth hook call reads the Nth slot. Skipping a call shifts every slot after it.",
            "`eslint-plugin-react-hooks` enforces the rules and `exhaustive-deps` checks dependency arrays. Treat its warnings as bugs.",
            "**`use()`** (React 19) is the exception: it can be called inside conditions and loops, but still only inside a component or hook.",
            "A custom hook is a normal function whose name starts with `use` and which calls other hooks.",
            "It shares **logic**, not state. Two components calling `useOnlineStatus()` each get their own state.",
            "Good candidates: subscriptions (`useWindowSize`), data fetching (`useFetch`), form logic, `useDebounce`, `useLocalStorage`, `usePrevious`.",
            "Return whatever shape fits: a value, a tuple `[value, setValue]`, or an object.",
            "They replaced HOCs and render props for most logic reuse, because they don't add wrapper components or naming collisions."
          ],
          code: [
            {
              title: "A tiny hooks runtime: state is looked up by call index",
              src: `const slots = []; let i = 0;
function useState(init) {
  const idx = i++;
  if (!(idx in slots)) slots[idx] = init;
  return [slots[idx], v => { slots[idx] = v; }];
}
function render(Component, props) { i = 0; return Component(props); }

function Form({ showAge }) {
  const [name] = useState('Ada');
  if (showAge) { var [age] = useState(36); }   // breaks the rules
  const [city] = useState('London');
  return { name, age, city };
}
console.log(render(Form, { showAge: true }));
console.log(render(Form, { showAge: false }));  // city now reads slot 1`,
              out: `{ name: 'Ada', age: 36, city: 'London' }
{ name: 'Ada', age: undefined, city: 36 }`
            },
            {
              src: `function useDebouncedValue(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}

function useLocalStorage(key, initial) {
  const [value, setValue] = useState(() => {
    const raw = localStorage.getItem(key);
    return raw != null ? JSON.parse(raw) : initial;
  });
  useEffect(() => { localStorage.setItem(key, JSON.stringify(value)); }, [key, value]);
  return [value, setValue];
}

function SearchPage() {
  const [query, setQuery] = useLocalStorage('q', '');
  const debounced = useDebouncedValue(query);
  const results = useSearch(debounced);    // another custom hook
  // ...
}`
            }
          ],
          tips: [
            "Need a conditional effect? Put the condition **inside** the hook: `useEffect(() => { if (!enabled) return; ... }, [enabled])`.",
            "In React's real implementation, a changed hook count throws errors like “Rendered fewer hooks than expected”.",
            "Only name a function `useX` if it calls hooks. Otherwise it is a plain utility and the lint rules will mislead readers.",
            "For subscribing to external stores (browser APIs, a custom store), `useSyncExternalStore` is safer than `useState` + `useEffect` under concurrent rendering."
          ],
          qa: [
            ["What are the rules of hooks?", "Call hooks **only at the top level** (never in conditions, loops or after early returns) and **only from function components or custom hooks**. The ESLint plugin enforces both."],
            ["Why can't hooks be called conditionally?", "React does not know hooks by name. It stores their state in an **ordered list** on the component's fiber and matches calls by **position**. If a call is skipped on one render, every following hook reads another hook's state. A stable call order is the contract."],
            ["What is a custom hook and why use one?", "A function starting with **`use`** that calls other hooks to package reusable **stateful logic** (subscriptions, fetching, forms). It keeps components small, avoids duplication, and unlike HOCs it adds no extra components to the tree."],
            ["Do two components using the same custom hook share state?", "No. Each call is like inlining the hook's code into that component, so each has **its own state**. To share state, lift it up, use context, or use an external store the hook subscribes to."]
          ],
          hood: {
            impl: "Each fiber's `memoizedState` points to a linked list of hook objects, one per hook call, in call order.",
            diagram: `fiber(Form).memoizedState
   │
   ▼
┌──────────────┐ next ┌──────────────┐ next ┌──────────────────┐
│ hook 0       │─────►│ hook 1       │─────►│ hook 2           │
│ useState     │      │ useState     │      │ useEffect        │
│ state:'Ada'  │      │ state:36     │      │ deps:[id]        │
│ queue:[...]  │      │ queue:[]     │      │ create, destroy  │
└──────────────┘      └──────────────┘      └──────────────────┘
render N: hook calls walk this list in order, one step per call`,
            points: [
              "On mount React uses a dispatcher that creates hook objects; on updates it swaps in a dispatcher that walks the existing list.",
              "Each state hook has an **update queue**. Setters push updates onto it and schedule a render; the queue is processed on the next render.",
              "Calling a hook outside rendering hits a dispatcher that throws “Invalid hook call”."
            ]
          }
        },
        {
          id: "usestate",
          t: "useState: snapshots, batching & functional updates",
          level: "basic",
          tldr: "`setX` queues an update for the next render; use the updater form when the new value depends on the old.",
          points: [
            "`const [value, setValue] = useState(initial)`. The initial value is used **only on the first render**.",
            "**Lazy initialiser**: `useState(() => expensive())` runs the function only once. `useState(expensive())` calls it on every render and throws the result away.",
            "State is a **snapshot**: inside one render, `count` is a constant. Calling `setCount(count + 1)` three times adds 1, not 3.",
            "**Updater function**: `setCount(c => c + 1)` receives the latest queued value, so three calls add 3.",
            "**Batching**: React groups all updates from one event (and in React 18+, from timeouts, promises and native handlers too) into one render. `flushSync` forces an immediate render if you really need it.",
            "Objects and arrays must be **replaced**, not mutated: `setUser({ ...user, name })`, `setList(l => l.filter(...))`."
          ],
          table: {
            title: "Value vs updater",
            head: ["Call", "Result after one click (start 0)", "Why"],
            rows: [
              ["`setN(n + 1)` ×3", "1", "Each call uses the same snapshot `n = 0`"],
              ["`setN(n => n + 1)` ×3", "3", "Each updater gets the previous queued result"],
              ["`setN(n + 5); setN(n => n + 1)`", "6", "Replace with 5, then 5 + 1"],
              ["`setN(n => n + 1); setN(42)`", "42", "Last replace wins"]
            ]
          },
          code: [
            {
              title: "Simulating React's update queue",
              src: `function processQueue(base, queue) {
  return queue.reduce((s, u) => (typeof u === 'function' ? u(s) : u), base);
}
const n = 0; // snapshot for this render

console.log(processQueue(n, [n + 1, n + 1, n + 1]));
console.log(processQueue(n, [x => x + 1, x => x + 1, x => x + 1]));
console.log(processQueue(n, [n + 5, x => x + 1]));
console.log(processQueue(n, [x => x + 1, 42]));`,
              out: `1
3
6
42`
            },
            {
              title: "In a component",
              src: `function Counter() {
  const [count, setCount] = useState(0);
  const [todos, setTodos] = useState(() => loadFromStorage()); // lazy init

  function addThree() {
    setCount(c => c + 1);
    setCount(c => c + 1);
    setCount(c => c + 1);
    console.log(count);          // still the old snapshot
  }
  function addTodo(text) {
    setTodos(prev => [...prev, { id: crypto.randomUUID(), text }]);
  }
  return <button onClick={addThree}>{count}</button>;
}`
            }
          ],
          tips: [
            "Logging state right after `setState` prints the **old** value. This is the most common beginner question.",
            "Setting state during render (outside a condition) causes an infinite loop: “Too many re-renders”."
          ],
          qa: [
            ["Why does `console.log(count)` after `setCount(count + 1)` print the old value?", "Each render has its own **snapshot** of state. `setCount` does not change the local `count` constant; it **queues an update** and schedules a new render, where `useState` will return the new value."],
            ["When should you use the functional updater form?", "Whenever the next state **depends on the previous** one, especially with multiple updates in a row, inside async callbacks, or in effects and timers where the captured value may be stale. `setCount(c => c + 1)` always works on the latest queued state."],
            ["What is automatic batching in React 18?", "React groups multiple state updates into **a single re-render**. Before 18 this only happened inside React event handlers; updates inside `setTimeout`, promises or native listeners rendered once per call. With `createRoot`, batching is **automatic everywhere**. Use `flushSync` to opt out for a specific update."],
            ["How do you update one field in a nested state object?", "Copy every level you change: `setUser(u => ({ ...u, address: { ...u.address, city } }))`. For deep structures, flatten the state or use **Immer** (`useImmer` or Redux Toolkit), which lets you write mutating code that produces a new immutable object."]
          ]
        },
        {
          id: "useeffect",
          t: "useEffect: dependencies, cleanup & Strict Mode",
          level: "mid",
          tldr: "Effects synchronise a component with an external system after render; dependencies decide when they re-run.",
          points: [
            "`useEffect(setup, deps)` runs **after the commit and usually after paint**. Use it for subscriptions, network requests, timers, and non-React widgets.",
            "Dependencies: **no array** = after every render; `[]` = after mount only; `[a, b]` = when `a` or `b` changes (compared with `Object.is`).",
            "**Cleanup**: the function returned from setup runs **before the effect re-runs** with new deps and on **unmount**. Unsubscribe, clear timers, abort fetches.",
            "Every reactive value used inside (props, state, functions defined in the component) must be in the deps. Do not silence the lint rule; restructure instead.",
            "**Strict Mode (dev only)** runs an extra **setup → cleanup → setup** cycle on mount to prove your cleanup works. If the second run breaks things, the effect is missing cleanup.",
            "You often **don't need an effect**: derive values during render, handle user actions in event handlers, reset state with a `key`, and fetch with a framework or a library (TanStack Query) where possible."
          ],
          table: {
            title: "Dependency array",
            head: ["Deps", "Runs setup", "Typical use"],
            rows: [
              ["omitted", "After every render", "Rare; usually a mistake"],
              ["`[]`", "Once after mount (twice in Strict Mode dev)", "Subscribe to a global event"],
              ["`[id]`", "Mount + whenever `id` changes", "Fetch data for `id`"],
              ["`[obj]` created in render", "Every render (new reference)", "Bug; memoise or depend on primitives"]
            ]
          },
          code: [
            {
              title: "Fetching with cleanup (race-condition safe)",
              src: `function Profile({ userId }) {
  const [user, setUser] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/users/' + userId, { signal: controller.signal })
      .then(r => r.json())
      .then(setUser)
      .catch(err => { if (err.name !== 'AbortError') throw err; });
    return () => controller.abort();   // runs before next fetch and on unmount
  }, [userId]);

  return user ? <h1>{user.name}</h1> : <Spinner />;
}`
            },
            {
              title: "Stale closure: an interval that only sees the first render",
              src: `// Each "render" creates a new closure over its own count.
let count = 0;
function render() { const snapshot = count; return () => snapshot; }

const firstRenderCallback = render();   // effect with [] captures this one
count = 5;
const latestCallback = render();

console.log('stale:', firstRenderCallback());
console.log('fresh:', latestCallback());
// Fixes: setCount(c => c + 1), add count to deps, or read from a ref.`,
              out: `stale: 0
fresh: 5`
            }
          ],
          tips: [
            "An `async` function cannot be the effect itself (it returns a promise, not a cleanup). Define an async function inside and call it.",
            "Object/function deps created during render change every time. Move them inside the effect, depend on primitive fields, or memoise them.",
            "React 19.2 added `useEffectEvent` for logic that should read the latest props/state inside an effect without being a dependency."
          ],
          qa: [
            ["Why does my effect run twice in development?", "**Strict Mode** intentionally mounts, unmounts and remounts components in development to surface effects that lack cleanup (double subscriptions, leaked timers, duplicate requests). It does not happen in production. Fix the cleanup rather than trying to block the second run with a ref."],
            ["How do you avoid race conditions when fetching in an effect?", "Ignore or cancel stale responses. Use an **`AbortController`** and abort in cleanup, or set an `ignore = true` flag in cleanup and check it before `setState`. Better still, use a data library (TanStack Query, SWR) or framework loaders that handle caching, dedupe and races."],
            ["What is a stale closure in hooks?", "A callback (effect, interval, handler) captured state from **an older render**, so it keeps seeing old values. Classic case: `setInterval(() => setCount(count + 1), 1000)` with `[]` deps sticks at 1. Fix with the **updater form**, correct deps, a ref holding the latest value, or `useEffectEvent`."],
            ["Name cases where you don't need `useEffect`.", "Transforming data for rendering (compute it in render), responding to a user event (do it in the **event handler**), resetting state when a prop changes (use a **key**), notifying the parent of a change (call the callback in the same event), and caching expensive work (`useMemo`)."]
          ]
        },
        {
          id: "uselayouteffect-useref",
          t: "useLayoutEffect & useRef",
          level: "mid",
          tldr: "`useLayoutEffect` runs before paint for measuring DOM; `useRef` is a mutable box that persists across renders without re-rendering.",
          points: [
            "`useLayoutEffect` fires **synchronously after DOM mutations, before the browser paints**. Use it to measure layout (size, position) and adjust before the user sees a flicker, e.g. tooltip positioning.",
            "It blocks painting, so prefer `useEffect` unless you see a visual glitch. It does nothing during server rendering.",
            "`useRef(initial)` returns `{ current }`. The same object is returned every render. Changing `.current` **does not trigger a render**.",
            "Uses: DOM access (`<input ref={inputRef} />`), storing timer ids, previous values, the latest callback, or instance-like variables.",
            "Do not read or write `ref.current` **during render** (except lazy init); it makes render impure. Do it in effects or handlers.",
            "**Ref callbacks**: `ref={node => {...}}` runs when the node attaches. In React 19 a ref callback can **return a cleanup** function."
          ],
          table: {
            title: "useState vs useRef",
            head: ["", "useState", "useRef"],
            rows: [
              ["Change triggers render", "Yes", "No"],
              ["Value inside a render", "Snapshot (fixed)", "Live `.current`, can change anytime"],
              ["Update", "`setX(v)`, async/batched", "`ref.current = v`, immediate"],
              ["Use for", "What is shown on screen", "DOM nodes, timers, values not shown"]
            ]
          },
          code: {
            src: `function Search() {
  const inputRef = useRef(null);
  const timerRef = useRef(null);

  useEffect(() => { inputRef.current.focus(); }, []);

  function onChange(e) {
    clearTimeout(timerRef.current);                 // debounce with a ref
    timerRef.current = setTimeout(() => search(e.target.value), 300);
  }
  return <input ref={inputRef} onChange={onChange} />;
}

function Tooltip({ anchorRect, children }) {
  const ref = useRef(null);
  const [height, setHeight] = useState(0);
  useLayoutEffect(() => {
    setHeight(ref.current.getBoundingClientRect().height);  // before paint
  }, []);
  const top = anchorRect.top - height;
  return <div ref={ref} style={{ position: 'absolute', top }}>{children}</div>;
}`
          },
          tips: [
            "Effect order on commit: DOM mutation → `useLayoutEffect` (sync) → browser paint → `useEffect`.",
            "`useImperativeHandle(ref, () => ({ focus, clear }))` exposes a limited API to the parent instead of the raw DOM node."
          ],
          qa: [
            ["Difference between `useEffect` and `useLayoutEffect`?", "Both run after React updates the DOM. **`useLayoutEffect`** runs synchronously **before the browser paints**, so DOM reads and state updates inside it are applied before the user sees anything. **`useEffect`** runs after paint and does not block it. Use layout effect only for measuring/positioning to avoid flicker."],
            ["Difference between `useRef` and `useState`?", "Both persist across renders. Setting **state** triggers a re-render and the new value is visible in the next render. Mutating **`ref.current`** is immediate and silent: no render. Use state for what the UI shows, refs for values the UI does not depend on."],
            ["How do you get the previous value of a prop?", "Store it in a ref inside an effect: `const prev = useRef(); useEffect(() => { prev.current = value; });` and read `prev.current` in handlers. If the previous value affects rendering, store it in state and update it during render when it changes (the pattern shown on react.dev), because reading refs during render is discouraged."]
          ]
        },
        {
          id: "memoization",
          t: "useMemo, useCallback & React.memo",
          level: "mid",
          tldr: "Cache values, functions and component output between renders to skip work, but only when it measurably helps.",
          points: [
            "`useMemo(() => compute(a, b), [a, b])` caches a **value** until a dep changes.",
            "`useCallback(fn, [deps])` caches a **function reference**. It equals `useMemo(() => fn, deps)`.",
            "`React.memo(Component)` skips re-rendering when every prop is **shallowly equal** (`Object.is`) to last time. An optional second argument is a custom compare.",
            "They work together: `React.memo` is useless if the parent passes a new object or arrow function each render; `useCallback`/`useMemo` keep those references stable.",
            "Memoisation costs memory and comparisons. Use it for expensive calculations, props to memoised children, and values used as effect dependencies.",
            "**React Compiler** (stable v1.0, October 2025) memoises components and values automatically at build time, making most manual `useMemo`/`useCallback` unnecessary in new code."
          ],
          table: {
            head: ["Tool", "Caches", "Skips"],
            rows: [
              ["`useMemo`", "Result of a calculation", "Re-computing"],
              ["`useCallback`", "Function identity", "Breaking child memo / effect deps"],
              ["`React.memo`", "Rendered output of a component", "Re-rendering the child"]
            ]
          },
          code: [
            {
              title: "Shallow compare, the check behind React.memo",
              src: `function shallowEqual(a, b) {
  const ka = Object.keys(a), kb = Object.keys(b);
  return ka.length === kb.length && ka.every(k => Object.is(a[k], b[k]));
}
const handler = () => {};
const style = { color: 'red' };

console.log(shallowEqual({ id: 1, onClick: handler }, { id: 1, onClick: handler }));
console.log(shallowEqual({ id: 1, onClick: () => {} }, { id: 1, onClick: () => {} }));
console.log(shallowEqual({ style }, { style: { color: 'red' } }));
console.log(shallowEqual({ list: [1] }, { list: [1] }));`,
              out: `true
false
false
false`
            },
            {
              title: "Making React.memo actually work",
              src: `const Row = memo(function Row({ item, onSelect }) {
  return <li onClick={() => onSelect(item.id)}>{item.name}</li>;
});

function List({ items, query }) {
  const [selected, setSelected] = useState(null);
  const visible = useMemo(
    () => items.filter(i => i.name.includes(query)),   // expensive for big lists
    [items, query]
  );
  const onSelect = useCallback(id => setSelected(id), []);  // stable identity
  return <ul>{visible.map(i => <Row key={i.id} item={i} onSelect={onSelect} />)}</ul>;
}`
            }
          ],
          tips: [
            "`React.memo` does not stop re-renders caused by the component's **own state** or a **context** it reads.",
            "Passing `children` JSX to a memoised component breaks memo, because JSX creates new objects every render.",
            "Don't memoise by default. Measure with the Profiler first, unless the compiler handles it for you."
          ],
          qa: [
            ["Difference between `useMemo` and `useCallback`?", "`useMemo` caches the **return value** of a function; `useCallback` caches the **function itself**. `useCallback(fn, deps)` is the same as `useMemo(() => fn, deps)`. Use `useCallback` mainly to give a stable callback to a memoised child or an effect."],
            ["Difference between `React.memo` and `useMemo`?", "`React.memo` is a **higher-order component** that wraps a component and skips its render when props are shallow-equal. `useMemo` is a **hook** used inside a component to cache a computed value. They are often combined: `useMemo` keeps a prop stable so `React.memo` can bail out."],
            ["Why doesn't my `React.memo` component skip renders?", "Usually because a prop is a **new reference** each render: an inline object, array, arrow function or JSX `children`. Shallow compare sees them as changed. Stabilise them with `useMemo`/`useCallback`, pass primitives, or check if the component reads a context that changes."],
            ["What is React Compiler?", "A **build-time compiler** (Babel plugin, stable v1.0 since October 2025) that analyses components and hooks and inserts fine-grained memoisation automatically. It assumes your code follows the **Rules of React** (pure render, no mutation of props/state) and skips components it cannot prove safe. Code stays plain; you can keep existing `useMemo` calls."]
          ]
        },
        {
          id: "context-reducer",
          t: "useContext & useReducer",
          level: "mid",
          tldr: "Context passes data through the tree without prop drilling; useReducer centralises complex state transitions in a pure function.",
          points: [
            "`const Ctx = createContext(default)`. Provide with `<Ctx value={v}>` (React 19) or `<Ctx.Provider value={v}>` (older, still works). Read with `useContext(Ctx)` or `use(Ctx)`.",
            "The default value is used only when there is **no provider above**.",
            "Every component that reads the context re-renders when the provider's `value` changes (`Object.is`). Passing `value={{ user, setUser }}` inline creates a new object every render; memoise it.",
            "Split contexts by update frequency (e.g. state context and dispatch context) to reduce re-renders.",
            "`useReducer(reducer, initialArg, init?)` returns `[state, dispatch]`. The **reducer** `(state, action) => newState` must be pure and return new objects.",
            "`dispatch` has a **stable identity**, so it is safe to pass down or omit from deps. Context + reducer is a common lightweight “store” for medium apps."
          ],
          table: {
            title: "useState vs useReducer",
            head: ["", "useState", "useReducer"],
            rows: [
              ["Best for", "Independent simple values", "Related fields, many transitions"],
              ["Update logic lives", "Spread across handlers", "One pure reducer function"],
              ["Testing", "Through the component", "Reducer is testable as plain JS"],
              ["Debugging", "Harder with many setters", "Log every action"]
            ]
          },
          code: [
            {
              title: "A reducer is plain JS: test it without React",
              src: `function cartReducer(state, action) {
  switch (action.type) {
    case 'add': {
      const found = state.items.find(i => i.id === action.id);
      const items = found
        ? state.items.map(i => (i.id === action.id ? { ...i, qty: i.qty + 1 } : i))
        : [...state.items, { id: action.id, qty: 1 }];
      return { ...state, items };
    }
    case 'remove':
      return { ...state, items: state.items.filter(i => i.id !== action.id) };
    default:
      throw new Error('Unknown action: ' + action.type);
  }
}
const s0 = { items: [] };
const actions = [{ type: 'add', id: 'pen' }, { type: 'add', id: 'pen' }, { type: 'add', id: 'ink' }, { type: 'remove', id: 'pen' }];
const final = actions.reduce(cartReducer, s0);
console.log(JSON.stringify(final), s0.items.length);`,
              out: `{"items":[{"id":"ink","qty":1}]} 0`
            },
            {
              title: "Context + reducer as a small store",
              src: `const CartContext = createContext(null);
const CartDispatch = createContext(null);

function CartProvider({ children }) {
  const [state, dispatch] = useReducer(cartReducer, { items: [] });
  return (
    <CartContext value={state}>
      <CartDispatch value={dispatch}>{children}</CartDispatch>
    </CartContext>
  );
}
export const useCart = () => useContext(CartContext);
export const useCartDispatch = () => useContext(CartDispatch);`
            }
          ],
          tips: [
            "Wrap `useContext` in a custom hook that throws if the provider is missing; it gives clearer errors.",
            "Before reaching for context, try **passing JSX as children**; it often removes prop drilling without global state."
          ],
          qa: [
            ["What is prop drilling and how do you avoid it?", "**Prop drilling** is passing props through many layers that don't use them, just to reach a deep child. Avoid it with **component composition** (pass `children` or elements as props), **Context** for widely used values (theme, auth, locale), or a state library for shared app state."],
            ["When do context consumers re-render?", "Whenever the nearest provider's **`value` changes by `Object.is`**. All consumers re-render, even through `React.memo`, and there are no selectors. So keep values stable with `useMemo`, split contexts, and keep fast-changing data out of a big shared context."],
            ["When would you choose `useReducer` over `useState`?", "When state has **several related fields**, when the next state depends on the previous in complex ways, or when many events update it. A reducer puts all transitions in one **pure, testable** function, and `dispatch` is stable so it can be passed deep without breaking memoisation."]
          ]
        }
      ]
    },
    {
      g: "Building UIs",
      items: [
        {
          id: "forms",
          t: "Controlled vs uncontrolled inputs & forms",
          level: "basic",
          tldr: "Controlled inputs take their value from state; uncontrolled inputs keep it in the DOM and you read it when needed.",
          points: [
            "**Controlled**: `value={text}` + `onChange={e => setText(e.target.value)}`. React state is the single source of truth. Enables live validation, formatting and conditional UI.",
            "**Uncontrolled**: `defaultValue` + a `ref`, or read `FormData` on submit. Less code and fewer renders.",
            "Checkboxes use `checked`/`defaultChecked`. File inputs are always uncontrolled.",
            "Switching an input from `undefined` value to a defined one triggers the “uncontrolled to controlled” warning. Initialise with `''`.",
            "React 19: `<form action={fn}>` calls `fn(formData)` on submit, inside a transition, and **resets uncontrolled fields** after success.",
            "Large forms: libraries like **React Hook Form** (uncontrolled, few renders) plus a schema validator (Zod)."
          ],
          table: {
            head: ["", "Controlled", "Uncontrolled"],
            rows: [
              ["Source of truth", "React state", "The DOM"],
              ["Props", "`value` + `onChange`", "`defaultValue` + `ref` / `FormData`"],
              ["Re-renders", "Every keystroke", "None while typing"],
              ["Instant validation / masking", "Easy", "Harder"],
              ["Good for", "Dynamic, dependent fields", "Simple forms, file inputs, integrations"]
            ]
          },
          code: {
            src: `function SignupControlled() {
  const [email, setEmail] = useState('');
  const invalid = email !== '' && !email.includes('@');   // derived, not stored
  return (
    <form onSubmit={e => { e.preventDefault(); register(email); }}>
      <input value={email} onChange={e => setEmail(e.target.value)} />
      {invalid && <p role="alert">Invalid email</p>}
      <button disabled={invalid}>Sign up</button>
    </form>
  );
}

function SignupUncontrolled() {
  async function signup(formData) {           // React 19 form action
    await register(formData.get('email'));
  }
  return (
    <form action={signup}>
      <input name="email" defaultValue="" />
      <button>Sign up</button>
    </form>
  );
}`
          },
          tips: [
            "A controlled input with `value` but no `onChange` becomes read-only (and React warns).",
            "Don't call `e.preventDefault()` with a function `action`; React handles the submission."
          ],
          qa: [
            ["Difference between controlled and uncontrolled components?", "A **controlled** input's value comes from React state and every change goes through `onChange`, so React is the single source of truth. An **uncontrolled** input stores its value in the DOM; you set `defaultValue` and read it with a ref or `FormData`. Controlled gives more control; uncontrolled is simpler and renders less."],
            ["What does the “changing an uncontrolled input to be controlled” warning mean?", "The `value` prop started as `undefined`/`null` (uncontrolled) and later became a string (controlled). React wants an input to stay one kind for its life. Initialise state to `''` instead of `undefined`."],
            ["How do forms work in React 19?", "You can pass a function to **`<form action>`**. React calls it with the `FormData` inside a transition, tracks pending state (readable with `useFormStatus` in child components or `isPending` from `useActionState`), and resets uncontrolled fields when it succeeds. With Server Functions the action can run on the server."]
          ]
        },
        {
          id: "state-management",
          t: "Context vs Redux vs Zustand (state management)",
          level: "mid",
          tldr: "Pick by state type: server cache, URL, local UI or shared client state. Context is transport; Redux/Zustand are stores with selectors.",
          points: [
            "Classify state first: **server state** (fetched data) → TanStack Query / SWR / RTK Query; **URL state** → router search params; **form state** → form library; **local UI state** → `useState`.",
            "**Context** has no selectors; any value change re-renders all consumers. Fine for low-frequency values: theme, auth user, locale.",
            "**Redux Toolkit** (the recommended way to write Redux): one store, slices with reducers (Immer inside), `useSelector` subscribes to a slice, strong devtools (time travel) and middleware. Best for large teams and complex flows.",
            "**Zustand**: a tiny hook-based store, no provider needed, selectors to limit re-renders, minimal boilerplate.",
            "Others: **Jotai/Recoil-style atoms** for fine-grained state; MobX for observable/reactive style.",
            "Store libraries connect to React via `useSyncExternalStore`, which avoids tearing under concurrent rendering."
          ],
          table: {
            head: ["", "Context (+useReducer)", "Redux Toolkit", "Zustand"],
            rows: [
              ["Setup", "Built in", "Store + slices + Provider", "`create()` one call"],
              ["Re-render scope", "All consumers", "Only selectors that changed", "Only selectors that changed"],
              ["Devtools / middleware", "No", "Excellent", "Via middleware"],
              ["Boilerplate", "Low", "Medium", "Very low"],
              ["Good for", "Theme, auth, locale", "Large apps, complex flows", "Small to large apps wanting simplicity"]
            ]
          },
          code: {
            src: `// Zustand
import { create } from 'zustand';
const useCart = create(set => ({
  items: [],
  add: item => set(s => ({ items: [...s.items, item] })),
}));
function CartCount() {
  const count = useCart(s => s.items.length);   // re-renders only when this changes
  return <span>{count}</span>;
}

// Redux Toolkit
const cartSlice = createSlice({
  name: 'cart',
  initialState: { items: [] },
  reducers: { add(state, action) { state.items.push(action.payload); } }, // Immer
});
const store = configureStore({ reducer: { cart: cartSlice.reducer } });
// <Provider store={store}> ... useSelector(s => s.cart.items.length)`
          },
          tips: [
            "Most “we need Redux” apps actually need a **server-state cache**. Once fetching is handled by TanStack Query, the remaining client state is often small.",
            "Don't put everything in global state. Form drafts and toggles belong in components."
          ],
          qa: [
            ["Is Context a replacement for Redux?", "Not exactly. **Context is a dependency-injection mechanism**: it passes a value down. It has no selectors, middleware or devtools, and every consumer re-renders on change. Context + `useReducer` covers small shared state well; Redux/Zustand are better for frequently changing, widely shared state where you want **subscriptions to slices**."],
            ["Redux vs Zustand?", "**Redux Toolkit** is opinionated: one store, actions and reducers, great devtools, middleware (thunks, listeners), RTK Query; good for large teams that value predictability. **Zustand** is minimal: a hook-based store with selectors and almost no boilerplate. Both avoid context's re-render problem through selectors."],
            ["How would you structure state for a large dashboard app?", "Split by kind: **server data** in TanStack Query or RTK Query (caching, refetch, dedupe), **filters and pagination in the URL**, **cross-cutting client state** (user prefs, layout) in a small store like Zustand or Redux, **local UI state** in components, and **context** only for stable globals like theme and auth."]
          ]
        },
        {
          id: "code-splitting",
          t: "Routing, code splitting & Suspense",
          level: "basic",
          tldr: "React Router maps URLs to components without reloads; `lazy()` + `<Suspense>` load route code on demand.",
          points: [
            "`const Settings = lazy(() => import('./Settings'))` creates a component whose bundle is fetched the first time it renders. The module needs a **default export**.",
            "Wrap it in `<Suspense fallback={<Spinner/>}>`. The nearest Suspense boundary shows the fallback while the code loads.",
            "Split by **route** first (biggest win), then heavy widgets: charts, editors, modals.",
            "Suspense also works for **data** with Suspense-enabled sources: `use(promise)`, framework loaders, TanStack Query's suspense mode. It does not detect fetching inside `useEffect`.",
            "Declare `lazy` at **module level**, never inside a component, or the state resets every render.",
            "Updates inside a transition don't replace already visible content with a fallback; React keeps the old UI until the new one is ready.",
            "React Router v7 ships as the single `react-router` package (it merged with Remix). It can be used as a **library** (declarative / data mode) or as a **framework** (Vite plugin, file routes, SSR).",
            "Declarative mode: `<BrowserRouter>`, `<Routes>`, `<Route path element>`, `<Link>`, `<NavLink>`, `<Outlet>` for nested layouts.",
            "Hooks: `useParams` (`/users/:id`), `useNavigate` (programmatic navigation), `useLocation`, `useSearchParams` (query string state).",
            "Data mode: `createBrowserRouter` + `RouterProvider`, with **loaders** (fetch before render) and **actions** (handle form submissions) per route.",
            "Protect routes with a wrapper that checks auth and renders `<Navigate to=\"/login\" replace />`.",
            "Combine with `lazy()` for route-based code splitting."
          ],
          code: [
            {
              src: `import { lazy, Suspense } from 'react';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Reports = lazy(() => import('./pages/Reports'));

function App() {
  return (
    <ErrorBoundary fallback={<p>Failed to load</p>}>
      <Suspense fallback={<PageSpinner />}>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/reports" element={<Reports />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}`
            },
            {
              src: `import { BrowserRouter, Routes, Route, Link, Outlet, Navigate,
         useParams, useNavigate } from 'react-router';

function RequireAuth({ children }) {
  const { user } = useAuth();
  return user ? children : <Navigate to="/login" replace />;
}
function Layout() {
  return <><nav><Link to="/">Home</Link> <Link to="/users/42">User</Link></nav><Outlet /></>;
}
function User() {
  const { id } = useParams();
  const navigate = useNavigate();
  return <button onClick={() => navigate('/')}>User {id}: back</button>;
}
export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="users/:id" element={<RequireAuth><User /></RequireAuth>} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}`
            }
          ],
          tips: [
            "A failed chunk load throws, so pair Suspense with an **error boundary**.",
            "Prefetch on hover (`onMouseEnter={() => import('./Reports')}`) to hide loading time.",
            "Client-side route guards are UX only. The server/API must still enforce authorisation.",
            "`BrowserRouter` needs the server to return `index.html` for unknown paths (history API fallback); `HashRouter` does not."
          ],
          qa: [
            ["What is code splitting and how do you do it in React?", "**Code splitting** breaks the bundle into chunks loaded on demand, reducing initial JS. In React, use **`React.lazy`** with a dynamic `import()` and render it inside **`<Suspense>`** with a fallback. Bundlers (Vite, webpack) create a separate chunk for each dynamic import."],
            ["How does Suspense work?", "A component that is not ready **suspends** (internally it throws a promise, or calls `use()` on a pending one). React catches it at the nearest `<Suspense>` boundary, shows the fallback, and retries rendering when the promise resolves. Boundaries let you choose which parts of the UI load together."],
            ["How does client-side routing work?", "The router listens to URL changes through the **History API** (`pushState`, `popstate`), matches the path against route definitions and renders the matching components. `<Link>` prevents the default full page load and pushes a new history entry instead."],
            ["How do you implement a protected route?", "Wrap the route element in a component that reads auth state and either renders its children or returns **`<Navigate to=\"/login\" replace state={{ from: location }} />`**. In data mode you can also redirect from a loader. Remember the backend must still check permissions."]
          ]
        }
      ]
    },
    {
      g: "Advanced rendering",
      items: [
        {
          id: "error-boundaries-portals",
          t: "Error boundaries & portals",
          level: "mid",
          tldr: "Error boundaries catch render errors in a subtree and show a fallback; portals render children into another DOM node while keeping React context and events.",
          points: [
            "An **error boundary** is a class component with `static getDerivedStateFromError` (render fallback) and/or `componentDidCatch(error, info)` (log).",
            "It catches errors thrown while **rendering, in lifecycle methods and in constructors** of children. It does **not** catch errors in event handlers, async code (`setTimeout`, promises), SSR, or in itself.",
            "Without a boundary, an uncaught render error unmounts the whole root. In React 19, `createRoot` accepts `onCaughtError`, `onUncaughtError` and `onRecoverableError` for reporting.",
            "The community `react-error-boundary` package gives a function-friendly `<ErrorBoundary>` with reset support.",
            "`createPortal(children, domNode)` renders children into a different DOM node (modals, tooltips, toasts) to escape `overflow: hidden` and `z-index` stacking.",
            "Portal content stays in the **React tree**: it gets context, and events **bubble through React ancestors**, not DOM ancestors."
          ],
          code: [
            {
              title: "Error boundary",
              src: `class ErrorBoundary extends React.Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };                      // render fallback next
  }
  componentDidCatch(error, info) {
    logToService(error, info.componentStack);
  }
  render() {
    if (this.state.error) return this.props.fallback;
    return this.props.children;
  }
}

// Errors in handlers are not caught: handle them yourself.
function SaveButton() {
  const [err, setErr] = useState(null);
  async function onClick() {
    try { await save(); } catch (e) { setErr(e); }
  }
  return <button onClick={onClick}>{err ? 'Retry' : 'Save'}</button>;
}`
            },
            {
              title: "Portal",
              src: `import { createPortal } from 'react-dom';

function Modal({ open, onClose, children }) {
  if (!open) return null;
  return createPortal(
    <div className="backdrop" onClick={onClose}>
      <div role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
        {children}
      </div>
    </div>,
    document.body
  );
}`
            }
          ],
          tips: [
            "To rethrow an async error into a boundary, set state with a function that throws: `setState(() => { throw err; })`, or use `showBoundary` from `react-error-boundary`.",
            "Place boundaries around independent areas (route, widget) so one failure does not blank the whole page."
          ],
          qa: [
            ["What is an error boundary and what can't it catch?", "A component that catches JavaScript errors in its **child tree during rendering and lifecycles**, logs them and shows a fallback instead of crashing the app. It cannot catch errors in **event handlers**, **async callbacks**, **server rendering**, or errors thrown by the boundary itself. Use try/catch for those."],
            ["Why are error boundaries still class components?", "The API relies on `getDerivedStateFromError` and `componentDidCatch`, and React has **no hook equivalent** yet. In practice you write one class (or use `react-error-boundary`) and use it everywhere."],
            ["What is a portal and how do events behave?", "**`createPortal`** renders children into another DOM node, typically `document.body`, for modals and tooltips. Logically it stays where it was declared in the React tree, so it receives **context** and its synthetic events **bubble to React parents**, even though the DOM parent is different."]
          ]
        },
        {
          id: "react-18",
          t: "React 18: concurrent rendering, transitions & deferred values",
          level: "adv",
          tldr: "Concurrent rendering lets React prepare updates in the background and interrupt them for urgent input; transitions mark which updates can wait.",
          points: [
            "`createRoot(el).render(<App/>)` enables React 18+ features. Legacy `ReactDOM.render` was removed in React 19.",
            "**Concurrent rendering** means rendering is interruptible. React can work on a low-priority update, pause for a keystroke, then continue or discard the work.",
            "`const [isPending, startTransition] = useTransition()`. Updates inside `startTransition` are **non-urgent**: typing stays responsive and already-shown content is not replaced by Suspense fallbacks.",
            "`useDeferredValue(value)` returns a value that **lags behind** during urgent updates. Use it when you don't own the setter (e.g. a prop) to render an expensive list with the old value first.",
            "Also new in 18: **automatic batching** everywhere, `useId` (stable ids for SSR/a11y), `useSyncExternalStore`, `useInsertionEffect` (CSS-in-JS), and **streaming SSR** with selective hydration.",
            "Transitions are not debouncing: no fixed delay; React renders as soon as it can and abandons stale renders."
          ],
          table: {
            head: ["", "useTransition", "useDeferredValue", "debounce"],
            rows: [
              ["You wrap", "The state update", "A value", "The function call"],
              ["Gives isPending", "Yes", "No (compare `value !== deferred`)", "No"],
              ["Fixed delay", "No", "No", "Yes"],
              ["Interruptible render", "Yes", "Yes", "No"],
              ["Reduces network calls", "No", "No", "Yes"]
            ]
          },
          code: {
            src: `function Search({ items }) {
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);   // lags while typing
  const isStale = query !== deferredQuery;
  return (
    <>
      <input value={query} onChange={e => setQuery(e.target.value)} />
      <div style={{ opacity: isStale ? 0.5 : 1 }}>
        <SlowList items={items} query={deferredQuery} />  {/* memo'd */}
      </div>
    </>
  );
}

function Tabs() {
  const [tab, setTab] = useState('home');
  const [isPending, startTransition] = useTransition();
  return (
    <>
      <button onClick={() => startTransition(() => setTab('posts'))}>
        Posts {isPending && '…'}
      </button>
      <TabPanel tab={tab} />
    </>
  );
}`
          },
          tips: [
            "Controlled input state must **not** be set inside a transition; keep the input update urgent and transition the expensive part.",
            "`useDeferredValue` only helps if the slow child is wrapped in `React.memo`, so it can skip renders while the deferred value is unchanged."
          ],
          qa: [
            ["What is concurrent rendering?", "A rendering model where React can **prepare multiple versions of the UI** and **interrupt** a render in progress. Urgent updates (typing, clicking) can jump ahead of non-urgent ones (filtering a large list). It is not multithreading; React splits work into chunks on the main thread and yields between them."],
            ["Difference between `useTransition` and `useDeferredValue`?", "Both mark work as **low priority**. `useTransition` wraps the **state update** you control and gives you `isPending`. `useDeferredValue` wraps a **value** (often a prop you don't control) and returns a lagging copy. Use transition when you own the setter, deferred value when you only receive the value."],
            ["How is `startTransition` different from debouncing?", "Debounce waits a **fixed time** and runs once; it reduces work and network calls but adds latency even on fast machines. A transition starts rendering **immediately** at low priority and is interrupted by newer input, so fast devices get instant results. For API calls you may still debounce."]
          ]
        },
        {
          id: "react-19",
          t: "React 19: Actions, use(), Server Components & Compiler",
          level: "adv",
          tldr: "React 19 adds Actions for async mutations, `useActionState`/`useOptimistic`/`use()`, `ref` as a prop, and stable Server Components; React Compiler auto-memoises.",
          points: [
            "**Actions**: async functions passed to `startTransition` or to `<form action>`. React tracks pending state, handles errors with boundaries, and supports optimistic updates.",
            "`useActionState(action, initialState)` → `[state, dispatchAction, isPending]`. The action receives `(previousState, payload)` and its return value becomes the new state (great for form results and errors).",
            "`useOptimistic(value, reducer?)` → `[optimisticState, setOptimistic]`: show the expected result immediately while an Action runs; it falls back to the real value when the Action finishes.",
            "`useFormStatus()` (from `react-dom`) gives `{ pending, data, method, action }` of the parent `<form>` without prop drilling.",
            "`use(resource)` reads a **promise** (suspends until resolved) or a **context**. Unlike hooks, it may be called conditionally.",
            "Quality of life: **`ref` is a regular prop** for function components (`forwardRef` no longer needed), `<Context value>` as provider, ref callback cleanups, `<title>`/`<meta>`/`<link>` hoisted to `<head>`, stylesheet and script support, better hydration error diffs.",
            "Later minors: **19.2** added `<Activity>` (hide UI but keep state), `useEffectEvent` and Performance Tracks; **19.3** made `<ViewTransition>` and Fragment refs stable.",
            "**React Server Components (RSC)** render ahead of time on the server (at build or per request). Their code and dependencies are **never shipped** to the browser.",
            "They can be `async` and read data directly (DB, file system) without an API layer. They cannot use state, effects, refs, browser APIs or event handlers.",
            "`'use client'` marks a **module boundary**: that file and everything it imports become client code. Server Components can render Client Components and pass **serialisable props** (including JSX as children).",
            "**Server Functions** (`'use server'`) are async functions that run on the server but can be called from the client, typically as form actions. Treat them as public endpoints: validate input and check auth.",
            "RSC is stable in React 19 but needs a **framework/bundler** integration (Next.js App Router, React Router framework mode, Waku, Parcel).",
            "**React Compiler** is separate from RSC: a build-time tool that auto-memoises client and server code. Version 1.0 is stable and is enabled by default in some framework templates."
          ],
          code: [
            {
              title: "useActionState + useOptimistic",
              src: `function ChangeName({ currentName }) {
  const [optimisticName, setOptimisticName] = useOptimistic(currentName);
  const [error, submitAction, isPending] = useActionState(
    async (prev, formData) => {
      const name = formData.get('name');
      setOptimisticName(name);                 // shown right away
      const err = await updateName(name);      // server call
      return err ?? null;                      // becomes the new state
    },
    null
  );
  return (
    <form action={submitAction}>
      <p>Hello, {optimisticName}</p>
      <input name="name" defaultValue={currentName} />
      <button disabled={isPending}>Save</button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}`
            },
            {
              title: "use(), ref as prop, Context as provider",
              src: `function Comments({ commentsPromise }) {        // promise created by a parent / server
  const comments = use(commentsPromise);         // suspends until resolved
  return comments.map(c => <p key={c.id}>{c.text}</p>);
}

function Heading({ showTheme }) {
  if (showTheme) {
    const theme = use(ThemeContext);             // conditional: allowed for use()
    return <h1 className={theme}>Hi</h1>;
  }
  return <h1>Hi</h1>;
}

function MyInput({ placeholder, ref }) {        // no forwardRef needed
  return <input placeholder={placeholder} ref={ref} />;
}

<ThemeContext value="dark"><App /></ThemeContext>`
            },
            {
              title: "Optimistic list update, as plain JS",
              src: `// The optimistic reducer runs while the Action is pending.
const reducer = (todos, newTodo) => [...todos, { ...newTodo, pending: true }];
const confirmed = [{ text: 'Buy milk' }];

const whilePending = reducer(confirmed, { text: 'Walk dog' });
console.log(whilePending);
// When the Action settles, React drops the optimistic state and shows the real value:
const afterServer = [...confirmed, { text: 'Walk dog' }];
console.log(afterServer.map(t => t.text).join(', '));`,
              out: `[ { text: 'Buy milk' }, { text: 'Walk dog', pending: true } ]
Buy milk, Walk dog`
            },
            {
              src: `// app/products/page.jsx (Server Component, default)
import { db } from '@/lib/db';
import AddToCart from './AddToCart';

export default async function ProductsPage() {
  const products = await db.product.findMany();   // runs on the server only
  return products.map(p => (
    <article key={p.id}>
      <h2>{p.name}</h2>
      <AddToCart productId={p.id} />             {/* client island */}
    </article>
  ));
}

// app/products/AddToCart.jsx
'use client';
import { addToCart } from './actions';
export default function AddToCart({ productId }) {
  return <form action={addToCart}><input type="hidden" name="id" value={productId} /><button>Add</button></form>;
}

// app/products/actions.js
'use server';
export async function addToCart(formData) {
  const user = await requireUser();               // always check auth
  await db.cart.add(user.id, formData.get('id'));
}`
            }
          ],
          tips: [
            "Don't create a promise inside the same component that calls `use()` on it; it would be new every render. Create it in a parent, a cache, or a Server Component.",
            "React 19 removed `propTypes`, `defaultProps` on functions, string refs, legacy context, `ReactDOM.render` and `findDOMNode`.",
            "`use()` cannot be called inside `try/catch`; let Suspense and error boundaries handle loading and errors.",
            "`'use client'` does **not** mean “rendered only in the browser”; client components are still pre-rendered by SSR.",
            "Keep the client boundary low: make leaf components interactive and keep data-heavy parents on the server.",
            "Keep RSC packages patched: critical RSC vulnerabilities were disclosed and fixed in December 2025 (19.0.1 / 19.1.2 / 19.2.1 and later)."
          ],
          qa: [
            ["What are Actions in React 19?", "**Actions** are async functions run inside a transition, either through `startTransition(async () => ...)` or by passing a function to `<form action>`/`formAction`. React manages **pending state**, **errors** (to the nearest boundary), **optimistic updates** and **form reset**, replacing the old pattern of manual `isLoading`/`error` state in every handler."],
            ["Explain `useActionState`.", "`const [state, dispatchAction, isPending] = useActionState(action, initialState)`. Calling `dispatchAction(payload)` (or using it as a form action) runs `action(previousState, payload)`; the returned value becomes `state`. It suits forms that return a result or validation errors, and calls are queued in order."],
            ["How does `useOptimistic` work?", "It returns a copy of a value that you can temporarily change **during an Action**. You call `setOptimistic` at the start (e.g. add the new comment with a pending flag). When the Action finishes, the optimistic state is discarded and the real value (now updated from the server, or unchanged on error) shows. Rollback on failure is automatic."],
            ["How is `use()` different from other hooks?", "`use` reads a **promise or context** and may be called **inside conditions and loops** (but still only in components/hooks, not in try/catch). With a promise it suspends the component until it resolves, integrating with Suspense and error boundaries. With context it behaves like `useContext` but conditionally."],
            ["Difference between Server Components and SSR?", "**SSR** renders the whole app (including client components) to HTML on the server, then ships all the JS and **hydrates** it. **Server Components** are a component type that runs only on the server and sends a serialised result; their code is **never shipped**, and they can re-render on navigation without full HTML reloads. They are complementary: RSC frameworks use both."]
          ],
          table: {
            head: ["", "Server Component", "Client Component", "SSR"],
            rows: [
              ["Runs where", "Server only", "Server (SSR) + browser", "Server, then hydrated"],
              ["JS sent to browser", "None for the component", "Yes", "Yes (full app)"],
              ["State / effects / events", "No", "Yes", "Yes after hydration"],
              ["Direct DB/file access", "Yes", "No", "Only in data fetching code"],
              ["Marker", "Default in RSC frameworks", "`'use client'`", "Not a component type"]
            ]
          }
        }
      ]
    },
    {
      g: "Performance, patterns & testing",
      items: [
        {
          id: "performance",
          t: "Performance & profiling",
          level: "adv",
          tldr: "Measure first with the Profiler, then fix the cause: too many renders, expensive renders, or too much JS.",
          points: [
            "**React DevTools Profiler** records commits and shows which components rendered, how long, and **why** (enable “Record why each component rendered”). The “Highlight updates” option flashes re-renders.",
            "The `<Profiler id onRender>` component measures render timing in code. React 19.2 adds **Performance Tracks** in Chrome DevTools' Performance panel.",
            "Fix structure first: **move state down**, **lift content up as children**, split big contexts, avoid creating components inside components.",
            "Then memoise: `React.memo`, `useMemo`, `useCallback`, or enable **React Compiler**.",
            "Long lists: **virtualise** (react-window, TanStack Virtual) to render only visible rows.",
            "Load less: code splitting, lazy images, smaller dependencies, Server Components; keep input responsive with `useTransition`/`useDeferredValue`. Track Core Web Vitals (LCP, INP, CLS)."
          ],
          table: {
            title: "Symptom → fix",
            head: ["Symptom", "Likely cause", "Fix"],
            rows: [
              ["Typing lags", "Each keystroke re-renders a big tree", "Move state down, `useDeferredValue`, memo"],
              ["Whole app re-renders on any change", "Large context with an inline object value", "Split context, memo value, store with selectors"],
              ["Scrolling a 10k list is slow", "Too many DOM nodes", "Virtualisation"],
              ["Slow first load", "Big bundle", "Route splitting, lazy, RSC, tree-shaking"],
              ["Effects firing in loops", "Unstable deps", "Stabilise deps or restructure"]
            ]
          },
          code: {
            src: `// Before: typing in the input re-renders ExpensiveTree every keystroke
function App() {
  const [color, setColor] = useState('red');
  return (<div style={{ color }}>
    <input value={color} onChange={e => setColor(e.target.value)} />
    <ExpensiveTree />
  </div>);
}

// After: "lift content up". ExpensiveTree is created by App, which no longer re-renders.
function ColorPicker({ children }) {
  const [color, setColor] = useState('red');
  return (<div style={{ color }}>
    <input value={color} onChange={e => setColor(e.target.value)} />
    {children}
  </div>);
}
function App() {
  return <ColorPicker><ExpensiveTree /></ColorPicker>;
}

<Profiler id="list" onRender={(id, phase, actualDuration) => report(id, phase, actualDuration)}>
  <List />
</Profiler>`
          },
          tips: [
            "Always profile a **production build**; development mode and Strict Mode make React much slower.",
            "A render that takes under a few milliseconds is rarely worth optimising."
          ],
          qa: [
            ["How do you find and fix performance issues in a React app?", "**Measure first**: React DevTools Profiler (what rendered, why, how long), Chrome Performance panel, Lighthouse/Web Vitals. Then fix the cause: reduce render scope (state colocation, children composition, context splitting), memoise expensive parts, virtualise long lists, code-split heavy routes, and use transitions for expensive updates."],
            ["Why does passing `children` avoid re-renders?", "The `children` elements are created by the **parent's parent**. When the wrapper's state changes, it re-renders, but the `children` prop is the **same element object** as before, so React skips re-rendering it. This gives memo-like benefits without memo."],
            ["Scenario: a dashboard with 50 widgets re-renders on every WebSocket message. What do you do?", "Profile to confirm. Usually the messages land in a **top-level state or context**, so everything re-renders. Move data into an **external store** (Zustand/Redux, or `useSyncExternalStore`) and let each widget **select only its slice**; memoise widgets; throttle or batch incoming messages; and mark heavy chart updates as transitions."]
          ]
        },
        {
          id: "patterns",
          t: "Patterns: HOC, render props & compound components",
          level: "adv",
          tldr: "HOCs and render props were the pre-hooks reuse patterns; compound components share implicit state among related parts.",
          points: [
            "**Higher-order component (HOC)**: a function that takes a component and returns an enhanced one (`withAuth(Page)`, Redux `connect`). Downsides: wrapper hell, prop name collisions, hidden props.",
            "**Render props**: a component takes a function prop (often `children`) and calls it with data: `<Mouse>{pos => <Cursor {...pos}/>}</Mouse>`. Flexible but nests deeply.",
            "**Custom hooks** replace both for most logic reuse today. HOCs remain useful for cross-cutting wrappers (auth gates, error boundaries, analytics).",
            "**Compound components**: a parent shares state with children through context: `<Tabs><Tabs.List/><Tabs.Panel/></Tabs>`. Flexible markup with an implicit API (Radix UI, Headless UI, Reach).",
            "Other patterns: **container/presentational** (less common since hooks), **controlled/uncontrolled** component APIs (`value` vs `defaultValue`), **slots** via props, **provider pattern**."
          ],
          table: {
            head: ["Pattern", "Reuses", "Main drawback"],
            rows: [
              ["HOC", "Logic + wrapping", "Wrapper nesting, prop collisions, indirection"],
              ["Render props", "Logic, caller controls UI", "Callback nesting"],
              ["Custom hook", "Stateful logic", "Can't wrap JSX or catch errors"],
              ["Compound components", "Shared state across parts", "More setup; needs context"]
            ]
          },
          code: [
            {
              title: "HOC as plain function composition",
              src: `// A component is just a function of props; a HOC wraps it.
const withLogger = (Component) => (props) => {
  console.log('render', Component.name, JSON.stringify(props));
  return Component(props);
};
const withDefaults = (defaults) => (Component) => (props) => Component({ ...defaults, ...props });

function Button({ label, size }) { return '<button class="' + size + '">' + label + '</button>'; }

const Enhanced = withLogger(withDefaults({ size: 'md' })(Button));
console.log(Enhanced({ label: 'Save' }));`,
              out: `render  {"label":"Save"}
<button class="md">Save</button>`
            },
            {
              title: "Compound components with context",
              src: `const TabsCtx = createContext(null);

function Tabs({ defaultValue, children }) {
  const [value, setValue] = useState(defaultValue);
  return <TabsCtx value={{ value, setValue }}>{children}</TabsCtx>;
}
Tabs.Tab = function Tab({ value, children }) {
  const ctx = use(TabsCtx);
  return <button aria-selected={ctx.value === value} onClick={() => ctx.setValue(value)}>{children}</button>;
};
Tabs.Panel = function Panel({ value, children }) {
  return use(TabsCtx).value === value ? <div>{children}</div> : null;
};

<Tabs defaultValue="a">
  <Tabs.Tab value="a">Account</Tabs.Tab>
  <Tabs.Tab value="b">Billing</Tabs.Tab>
  <Tabs.Panel value="a">…</Tabs.Panel>
  <Tabs.Panel value="b">…</Tabs.Panel>
</Tabs>`
            }
          ],
          tips: [
            "The HOC snippet logs an empty name because `withDefaults` returns an anonymous arrow. Real HOCs should set `displayName` for DevTools.",
            "Never apply a HOC inside render: it creates a new component type every time and remounts the subtree."
          ],
          qa: [
            ["HOC vs render props vs custom hooks?", "All three reuse logic. **HOCs** wrap a component statically and inject props (risk: collisions, wrapper hell). **Render props** pass a function that receives data and returns UI (risk: nesting). **Custom hooks** share logic with no extra components and explicit inputs/outputs; they are the default today."],
            ["What are compound components?", "A set of components that **work together and share implicit state** through context, like `<select>` and `<option>`. The parent owns the state; children read it. Users get flexible markup (`<Tabs.Tab>`, `<Tabs.Panel>`) without passing props everywhere. Headless UI libraries such as Radix use this."],
            ["How would you design a reusable, accessible `Dropdown` component?", "Use **compound components** (`Dropdown`, `Dropdown.Trigger`, `Dropdown.Menu`, `Dropdown.Item`) sharing state via context; support both **controlled and uncontrolled** use (`open`/`onOpenChange` vs `defaultOpen`); render the menu in a **portal**; handle keyboard navigation, focus management and ARIA roles; and accept `ref` and extra props on each part. Or build on a headless library."]
          ]
        },
        {
          id: "testing",
          t: "Testing with React Testing Library",
          level: "mid",
          tldr: "Test behaviour the user sees, query by role and text, and interact with `user-event`, not implementation details.",
          points: [
            "Guiding principle: *the more your tests resemble the way your software is used, the more confidence they give you*. Avoid testing state or internal methods.",
            "Query priority: `getByRole` (with `name`) → `getByLabelText` → `getByPlaceholderText` → `getByText` → `getByDisplayValue` → alt/title → `getByTestId` as a last resort.",
            "Variants: `getBy*` throws if missing (assert presence), `queryBy*` returns `null` (assert absence), `findBy*` returns a promise that waits (async UI). `*AllBy*` for multiple.",
            "Use **`@testing-library/user-event`** (`const user = userEvent.setup(); await user.click(btn)`) over `fireEvent`; it simulates full browser interaction sequences.",
            "Matchers from `@testing-library/jest-dom`: `toBeInTheDocument`, `toHaveTextContent`, `toBeDisabled`, `toHaveValue`.",
            "Mock network at the boundary with **MSW** instead of mocking `fetch` or hooks. Runners: Jest or Vitest; Playwright/Cypress for E2E.",
            "Enzyme is not maintained for modern React; `react-test-renderer` is deprecated in React 19."
          ],
          table: {
            head: ["Query", "If not found", "Async", "Use for"],
            rows: [
              ["`getBy...`", "Throws", "No", "Element should be there now"],
              ["`queryBy...`", "Returns `null`", "No", "Asserting it is NOT there"],
              ["`findBy...`", "Rejects after timeout", "Yes", "Appears after fetch/effect"]
            ]
          },
          code: {
            src: `import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from './mocks/server';
import Login from './Login';

test('shows a greeting after successful login', async () => {
  server.use(http.post('/api/login', () => HttpResponse.json({ name: 'Ada' })));
  const user = userEvent.setup();
  render(<Login />);

  await user.type(screen.getByLabelText(/email/i), 'ada@example.com');
  await user.type(screen.getByLabelText(/password/i), 'secret');
  await user.click(screen.getByRole('button', { name: /log in/i }));

  expect(await screen.findByText(/welcome, ada/i)).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

// Testing a hook directly
import { renderHook, act } from '@testing-library/react';
const { result } = renderHook(() => useCounter());
act(() => result.current.increment());
expect(result.current.count).toBe(1);`
          },
          tips: [
            "The “not wrapped in act(...)” warning means state changed after your test finished asserting. Await the UI change with `findBy*` or `waitFor`.",
            "Don't put side effects inside `waitFor` callbacks; it may call them many times."
          ],
          qa: [
            ["What is React Testing Library's philosophy?", "Test components **the way users use them**: find elements by accessible role, label and text, interact via real events, assert visible output. Tests then survive refactors (renaming state, switching to a reducer) and also nudge you toward accessible markup."],
            ["Difference between `getBy`, `queryBy` and `findBy`?", "**`getBy`** returns the element or throws, for things that must exist now. **`queryBy`** returns `null` when missing, for asserting absence. **`findBy`** returns a promise that retries until the element appears or times out, for async UI."],
            ["Why prefer `user-event` over `fireEvent`?", "`fireEvent` dispatches a single DOM event. **`user-event`** simulates the full interaction a browser would produce (focus, keydown, keypress, input, keyup, click), respects disabled elements and pointer-events, so tests are closer to reality."],
            ["How do you test a component that fetches data?", "Mock the network layer with **MSW** (request handlers), render the component, assert the loading state, then `await screen.findBy...` for the result. Also test the error path by overriding the handler. Avoid mocking your own hooks or `fetch` internals, which couples tests to implementation."]
          ]
        }
      ]
    }
  ]
});
