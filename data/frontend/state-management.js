/* Dev Recall — State Management interview cheat sheet.
   Sources consulted: react.dev (Context, useSyncExternalStore, Managing State), redux.js.org
   (Fundamentals, Style Guide, Normalizing State, Reselect, Redux Toolkit and RTK Query docs),
   TanStack Query v5 docs (Important Defaults, Query Invalidation, Optimistic Updates), swr.vercel.app,
   zustand and jotai docs (pmnd.rs), mobx.js.org, preactjs.com signals guide, and common question
   lists (GeeksforGeeks, InterviewBit, roadmap.sh). Written in our own words. Every snippet with `out`
   is executed by tools/check.mjs and must print exactly that output. */
DR.register({
  id: "state-management",
  module: "frontend",
  title: "State Management",
  sub: "Local vs global vs server state, Redux Toolkit, Zustand, atoms, signals and TanStack Query",
  lang: "js",
  intro: "Interviewers use state management to see if you can **put each piece of state in the right place** and explain the trade-offs. Expect questions on Context re-renders, Redux principles and Redux Toolkit, selectors and normalization, lighter stores like Zustand and Jotai, and server state with TanStack Query. Many snippets here are tiny dependency-free versions of the real libraries, so you can explain how they work inside. Read the 15-minute revision first, then switch to **Quiz** mode.",
  quick: [
    "Five kinds of state: **local UI** (useState), **global client** (theme, auth, cart), **server** (cached API data), **URL** (filters, page, ids) and **form** state. Pick the tool per kind, not one tool for all.",
    "Start local. **Lift state** to the closest common parent when siblings need it. Reach for Context or a store only when drilling gets painful.",
    "**Context is dependency injection, not a state manager.** Every consumer re-renders when the Provider `value` changes by `Object.is`, and `React.memo` does not stop that.",
    "Redux's three principles: **single source of truth**, **state is read-only** (change it only by dispatching actions), and **changes are made by pure reducers**.",
    "Reducers must be **pure and immutable**: same input gives the same output, no side effects, and return new objects for changed paths. Mutation breaks `===` change detection.",
    "**Redux Toolkit** is the official way to write Redux: `configureStore` (thunk, DevTools, dev checks), `createSlice` (actions plus reducer) and **Immer** so you can write “mutating” code safely.",
    "Middleware signature: `store => next => action => {}`. It wraps `dispatch` like an onion. **Thunk** lets you dispatch functions for async work; **saga** uses generators and is rarely needed now.",
    "`createAsyncThunk` dispatches `pending`, `fulfilled` and `rejected` actions. **RTK Query** goes further: caching, dedupe and tag-based invalidation with auto-generated hooks.",
    "Selectors read and derive state. **Reselect's `createSelector`** memoizes so the same inputs return the same reference, which avoids pointless re-renders.",
    "**Normalize** relational data: `{ ids: [], entities: { [id]: item } }`, refer to other entities by id. One copy of each item, O(1) lookups, simple updates.",
    "**Zustand**: a hook-based store with no Provider. Select narrow slices (`useStore(s => s.bears)`); use `useShallow` when you return an object or array.",
    "**Atoms** (Jotai, Recoil) build state bottom-up: small atoms plus derived atoms, and only components that read an atom re-render. Recoil is archived; use Jotai.",
    "**MobX and signals** are fine-grained reactive: reads are tracked automatically and only dependents update. Great performance, but more “magic” than explicit dispatch.",
    "**Server state is a cache, not app state.** Use TanStack Query or SWR for fetching, caching, dedupe, retries, background refetch and invalidation.",
    "TanStack Query v5 defaults: `staleTime: 0` (data is stale at once), `gcTime: 5 min` (unused cache is deleted), `retry: 3`, refetch on mount, window focus and reconnect.",
    "**Optimistic update** recipe: cancel queries, snapshot old data, write new data, roll back on error, invalidate on settle."
  ],
  groups: [
    {
      g: "Foundations: where state lives",
      items: [
        {
          id: "kinds-of-state", t: "Kinds of state", level: "basic",
          tldr: "Classify state first: local, global client, server, URL or form. Each has a natural home.",
          points: [
            "**Local UI state** belongs to one component or a small subtree: open/closed, hover, input text. Use `useState` or `useReducer`.",
            "**Global client state** is owned by the browser and needed in many places: theme, logged-in user, cart, feature flags. Use Context, Zustand, Redux or atoms.",
            "**Server state** lives on the server; the client only holds a **cache** that can go stale. It needs fetching, caching, dedupe and invalidation, so use TanStack Query, SWR or RTK Query.",
            "**URL state**: filters, search, sort, page, selected tab or id. Put it in the path or query string so it survives refresh and can be shared and bookmarked.",
            "**Form state**: values, touched, dirty and errors. Libraries like React Hook Form keep inputs uncontrolled for speed; plain `useState` is fine for small forms.",
            "**Derived state** should be computed during render (or memoized), not stored. Storing it creates two sources of truth that can drift."
          ],
          table: {
            title: "Where each kind of state usually goes",
            head: ["Kind", "Examples", "Typical tool"],
            rows: [
              ["Local UI", "Modal open, input text, active tab inside a widget", "`useState`, `useReducer`"],
              ["Global client", "Theme, auth user, cart, locale", "Context, Zustand, Redux Toolkit, Jotai"],
              ["Server cache", "Products, profile, comments", "TanStack Query, SWR, RTK Query"],
              ["URL", "Search term, filters, page, item id", "Router params, `useSearchParams`"],
              ["Form", "Field values, errors, dirty flags", "React Hook Form, Formik, React 19 actions"],
              ["Derived", "Filtered list, totals, counts", "Compute in render, `useMemo`, selectors"]
            ]
          },
          code: {
            title: "Derive, don't duplicate (React, illustrative)",
            src: `function Cart({ items }) {
  // Bad: const [total, setTotal] = useState(0) + an effect that syncs it
  const total = items.reduce((sum, i) => sum + i.price * i.qty, 0); // derived
  const [couponOpen, setCouponOpen] = useState(false);             // local UI
  const [params, setParams] = useSearchParams();                   // URL state
  const sort = params.get('sort') ?? 'price';
  return <Summary total={total} sort={sort} open={couponOpen} onToggle={setCouponOpen} />;
}`
          },
          tips: [
            "A common smell: copying server data into Redux or `useState` and then trying to keep it in sync by hand. Let a server-cache library own it.",
            "If a value can be computed from props or other state, do not store it. Use `useEffect` to sync state only as a last resort."
          ],
          qa: [
            ["What kinds of state exist in a frontend app?", "I split it into **local UI state**, **global client state**, **server state**, **URL state** and **form state**, plus **derived state** that I compute rather than store.\nThe point of the split is that each kind has different needs. Server state needs caching and invalidation, URL state needs to be shareable, and local state should stay close to where it is used."],
            ["What is the difference between client state and server state?", "**Client state** is owned by the browser and is always correct (theme, open modal). **Server state** is owned by a remote system; what we hold is a **snapshot that can go stale**, can be changed by other users, and has to be fetched asynchronously.\nSo server state needs caching, background refetch, dedupe, retries and invalidation. That is why tools like TanStack Query exist separately from Redux or Zustand."],
            ["When would you put state in the URL?", "When the user would expect it to **survive a refresh or be shareable**: search terms, filters, sort, pagination, the selected item. It also makes the back button work naturally.\nI avoid it for secrets, very large objects, or state that changes on every keystroke without debouncing."],
            ["Why is storing derived state a bad idea?", "It creates **two sources of truth**. Every update must remember to update both, and bugs appear when they drift. Computing it in render is simpler; if it is expensive, memoize with `useMemo` or a memoized selector."]
          ]
        },
        {
          id: "lifting-state", t: "Lifting state & prop drilling", level: "basic",
          tldr: "Move shared state to the closest common parent. Pass it down. Fix deep drilling with composition before reaching for Context.",
          points: [
            "**Lifting state up**: when two siblings need the same data, move it to their nearest common parent and pass the value and a setter down as props.",
            "This keeps a **single source of truth** and one-way data flow: data goes down, events go up through callbacks.",
            "**Prop drilling** is passing props through components that do not use them, just to reach a deep child. A few levels is fine and explicit.",
            "First fix: **component composition**. Pass `children` or elements as props so the middle layers never see the data.",
            "When many distant components need it, use **Context** or a store. Also consider **colocation**: move state down to where it is actually used."
          ],
          code: {
            title: "Composition removes drilling (React, illustrative)",
            src: `// Drilling: Layout and Sidebar only forward 'user'
function App() {
  const [user] = useState({ name: 'Ann' });
  return <Layout user={user} />;
}
function Layout({ user }) { return <Sidebar user={user} />; }
function Sidebar({ user }) { return <Avatar user={user} />; }

// Composition: App builds the deep element itself and passes it as a slot
function App2() {
  const [user] = useState({ name: 'Ann' });
  return <Layout2 sidebar={<Sidebar2 avatar={<Avatar user={user} />} />} />;
}
function Layout2({ sidebar }) { return <div className="layout">{sidebar}</div>; }
function Sidebar2({ avatar }) { return <nav>{avatar}</nav>; }`
          },
          tips: [
            "Do not lift everything to the root “just in case”. Every update at the root re-renders a big tree. Keep state as low as it can go.",
            "A controlled component (value + onChange from the parent) is the classic result of lifting state."
          ],
          qa: [
            ["What does “lifting state up” mean?", "Moving state from a child into the **nearest common parent** of all components that need it, then passing the value down as props and a callback to change it. It gives one **source of truth** instead of two copies that can disagree."],
            ["What is prop drilling and how do you avoid it?", "**Prop drilling** is passing a prop through several layers that do not use it, only to reach a deep child. It makes refactors noisy.\nFixes, in order: colocate the state lower if possible, use **composition** (`children` or slot props), then Context for truly app-wide values, then an external store if updates are frequent or complex."],
            ["Is prop drilling always bad?", "No. Two or three levels of explicit props are easy to read and type-check, and you can see exactly where data comes from. It only becomes a problem when it is deep, repeated, or the middle components change just to forward props."]
          ]
        },
        {
          id: "context-api", t: "Context API & its re-render pitfalls", level: "basic",
          tldr: "Context passes a value deep without props. Every consumer re-renders when that value changes, so split and memoize it.",
          points: [
            "Create with `createContext(default)`, provide with a Provider (in React 19 you can render `<ThemeContext value={...}>` directly), read with `useContext` or React 19's `use(Context)`.",
            "React compares the new `value` with the old one using **`Object.is`**. If it differs, **every** component that reads that context re-renders.",
            "`React.memo` on a consumer does **not** block a context update. Memo only skips re-renders caused by the parent.",
            "Pitfall 1: `value={{ user, setUser }}` creates a new object on every render of the provider, so all consumers re-render each time. Wrap it in `useMemo`.",
            "Pitfall 2: one big context. A change to any field re-renders every consumer. **Split contexts** by concern, or split state and dispatch into two contexts.",
            "Context has **no selectors**: a component cannot subscribe to only part of the value. For frequent, fine-grained updates use a store with selectors (Zustand, Redux, Jotai)."
          ],
          code: {
            title: "Split + memoized context (React, illustrative)",
            src: `const CartStateContext = createContext(null);
const CartDispatchContext = createContext(null);

function CartProvider({ children }) {
  const [state, dispatch] = useReducer(cartReducer, { items: [] });
  // dispatch is stable, so components that only dispatch never re-render on cart changes
  return (
    <CartDispatchContext value={dispatch}>
      <CartStateContext value={state}>{children}</CartStateContext>
    </CartDispatchContext>
  );
}

function AddButton({ id }) {
  const dispatch = useContext(CartDispatchContext); // not affected by item changes
  return <button onClick={() => dispatch({ type: 'add', id })}>Add</button>;
}

function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const value = useMemo(() => ({ user, setUser }), [user]); // stable between renders
  return <AuthContext value={value}>{children}</AuthContext>;
}`
          },
          tips: [
            "If the provider component re-renders, its `children` prop elements are not recreated, so non-consumers inside `children` do not re-render. Only consumers do.",
            "Context is great for values that rarely change: theme, locale, auth user, a store instance, a query client."
          ],
          qa: [
            ["Is Context a state management tool?", "Not really. **Context is a transport mechanism**: dependency injection for a value. The state itself still lives in `useState` or `useReducer`. Context only delivers it to deep children.\nIt has no selectors, no middleware and no devtools, so for big or frequently changing state a store is a better fit."],
            ["Why do all consumers re-render when one field in the context changes?", "React compares the Provider's `value` with `Object.is`. When any field changes, you pass a new object, so the value is “different” and React re-renders **every component that reads that context**. There is no way to subscribe to just one field.\nFixes: split into smaller contexts, separate state from dispatch, memoize the value, or move to a store with selectors."],
            ["Will `React.memo` stop a context consumer from re-rendering?", "No. `React.memo` only compares **props**. A context change is delivered directly to the consumer, bypassing memo. To limit the damage, read the context in a small wrapper and pass only the needed field as a prop to a memoized child."],
            ["Context vs Redux: when do you pick which?", "**Context** for low-frequency, app-wide values (theme, locale, auth) with simple update logic. **Redux (or another store)** when many components read different slices, updates are frequent, logic is complex, or you want middleware, devtools and time-travel debugging.\nRedux itself uses Context only to pass the store; components subscribe through selectors, so they re-render only when their slice changes."]
          ],
          hood: {
            impl: "When a Provider's value changes, React walks the subtree below it looking for fibers whose **context dependency list** contains that context, and schedules work on them.",
            diagram: `<AuthContext value={v2}>   v1 → v2  (Object.is says changed)
        │
  ┌─────┴──────────────┐
  │ Layout (memo)      │  skipped: props same
  └─────┬──────────────┘
        ├──────────────────┐
  ┌─────┴──────┐   ┌───────┴──────┐
  │ Header     │   │ Avatar       │  reads AuthContext
  │ no context │   │ (memo)       │  → re-renders anyway
  └────────────┘   └──────────────┘`,
            points: [
              "Each fiber that calls `useContext` records a dependency. Propagation marks every such fiber for update, even if it is wrapped in `memo`.",
              "Stores like Redux and Zustand avoid this by keeping state **outside React** and using `useSyncExternalStore`: each component compares its own selected value and only re-renders if that changed."
            ]
          }
        }
      ]
    },
    {
      g: "Flux, Redux & Redux Toolkit",
      items: [
        {
          id: "flux-redux", t: "Flux & Redux principles", level: "basic",
          tldr: "One store, read-only state, changes only through actions handled by pure reducers. Data flows one way.",
          points: [
            "**Flux** (Facebook, 2014) introduced one-way data flow: View → Action → Dispatcher → Store → View. Redux simplified it to one store and no dispatcher.",
            "**Single source of truth**: the whole app's global state is one object tree in one store.",
            "**State is read-only**: the only way to change it is to `dispatch` an **action**, a plain object with a `type` (and usually a `payload`).",
            "**Pure reducers** compute the next state: `(state, action) => newState`. No side effects, no randomness, no mutation.",
            "The store API is tiny: `getState()`, `dispatch(action)`, `subscribe(listener)`. Everything else (React bindings, async, devtools) is built on top.",
            "Benefits: predictable updates, easy logging, **time-travel debugging**, simple testing. Cost: more boilerplate (mostly removed by Redux Toolkit)."
          ],
          code: {
            title: "A mini Redux createStore",
            src: `function createStore(reducer, preloadedState) {
  let state = preloadedState;
  let listeners = [];
  function getState() { return state; }
  function subscribe(fn) {
    listeners.push(fn);
    return () => { listeners = listeners.filter(l => l !== fn); };
  }
  function dispatch(action) {
    state = reducer(state, action);
    listeners.forEach(l => l());
    return action;
  }
  dispatch({ type: '@@INIT' }); // lets reducers return their default state
  return { getState, subscribe, dispatch };
}

function counter(state = { value: 0 }, action) {
  switch (action.type) {
    case 'inc': return { ...state, value: state.value + 1 };
    case 'add': return { ...state, value: state.value + action.payload };
    default: return state;
  }
}

const store = createStore(counter);
const unsubscribe = store.subscribe(() => console.log('changed ->', store.getState().value));
store.dispatch({ type: 'inc' });
store.dispatch({ type: 'add', payload: 5 });
unsubscribe();
store.dispatch({ type: 'inc' });
console.log(store.getState());`,
            out: `changed -> 1
changed -> 6
{ value: 7 }`
          },
          tips: [
            "Reducers must return the **current state** for unknown actions. Every reducer sees every action.",
            "Action types are events (“todos/added”), not setters (“setTodos”). The Redux style guide recommends modelling actions as events."
          ],
          qa: [
            ["What are the three principles of Redux?", "1. **Single source of truth**: global state lives in one store.\n2. **State is read-only**: you change it only by dispatching an action that describes what happened.\n3. **Changes are made with pure functions**: reducers take the previous state and an action and return the next state without side effects."],
            ["Explain the Redux data flow.", "The UI **dispatches an action**. The store calls the **root reducer** with the current state and the action. The reducer returns a new state. The store saves it and **notifies subscribers**. React-Redux components re-run their selectors and re-render only if their selected value changed.\nIt is strictly one-way, which makes every change traceable."],
            ["Difference between Flux and Redux?", "**Flux** has many stores and a central **dispatcher**; stores hold logic and mutate themselves. **Redux** has **one store**, no dispatcher, and puts the logic in **pure reducers** that return new state. Redux also adds middleware and makes time-travel easy because every state is a new immutable snapshot."],
            ["Why must reducers be pure?", "Purity makes state changes **predictable and replayable**: the same actions always produce the same state. That enables time-travel debugging, simple unit tests and safe hot reloading.\nSide effects such as API calls, timers or random ids go into middleware (thunks, listeners) or action creators instead."]
          ],
          hood: {
            impl: "The store is a closure holding `state` and a listener list; `dispatch` runs the reducer synchronously and then calls every listener.",
            diagram: `      ┌──────────── dispatch(action) ◄──────────┐
      ▼                                         │
┌──────────────┐   ┌──────────────┐    ┌─────────────────┐
│ middleware   │──►│ rootReducer  │──► │ store.state     │
│ thunk, log   │   │ (state, act) │    │ new snapshot    │
└──────────────┘   └──────────────┘    └────────┬────────┘
                                                │ notify listeners
                                       ┌────────▼────────┐
                                       │ useSelector in  │
                                       │ each component  │──► re-render
                                       │ prev === next ? │    if changed
                                       └─────────────────┘`,
            points: [
              "`combineReducers` calls each slice reducer with its own part of the state and builds a new root object only if some slice returned a new reference.",
              "React-Redux v8+ uses `useSyncExternalStore`, so all components read the same snapshot during a concurrent render (no **tearing**)."
            ]
          }
        },
        {
          id: "immutability", t: "Reducers & immutable updates", level: "basic",
          tldr: "Copy every level on the path you change and reuse untouched branches. Mutation hides changes from `===` checks.",
          points: [
            "Redux, React and memoized selectors detect changes with **reference equality** (`===`). If you mutate, the reference stays the same and nothing updates.",
            "Immutable update = **copy along the path**: new root, new parent, new changed object. Everything else keeps its old reference (**structural sharing**).",
            "Tools: object spread `{...obj}`, array spread, `map`, `filter`, `concat`, `slice`, and ES2023 `toSorted`, `toReversed`, `toSpliced`, `with`.",
            "Mutating methods to avoid on state: `push`, `pop`, `splice`, `sort`, `reverse`, direct assignment, `delete`.",
            "Spread is **shallow**. Nested data needs a spread at every level, which is why Immer (used by Redux Toolkit) is popular."
          ],
          code: {
            title: "Immutable vs mutating update",
            src: `const prev = { user: { name: 'Ann', tags: ['a'] }, theme: { dark: false } };

function immutable(s) {
  return { ...s, user: { ...s.user, tags: [...s.user.tags, 'b'] } };
}
function mutating(s) {
  s.user.tags.push('b');
  return s;
}

const next = immutable(prev);
console.log(next === prev, next.user === prev.user, next.theme === prev.theme);
console.log(prev.user.tags, next.user.tags);

const same = mutating(prev);
console.log(same === prev, 'so the UI thinks nothing changed');
console.log(prev.user.tags);`,
            out: `false false true
[ 'a' ] [ 'a', 'b' ]
true so the UI thinks nothing changed
[ 'a', 'b' ]`
          },
          tips: [
            "`[...arr].sort()` or `arr.toSorted()` is safe; `state.items.sort()` mutates the store and is a classic bug.",
            "Do not deep-clone the whole state on every change. It breaks structural sharing and causes every memoized consumer to re-render."
          ],
          qa: [
            ["Why does Redux require immutable updates?", "Redux and React-Redux decide what changed by **comparing references**. If a reducer mutates, the old and new state are the same object, so `useSelector` sees no change and the UI does not update. Mutation also breaks time-travel because old snapshots get changed too."],
            ["What is structural sharing?", "When you make an immutable update, you copy only the objects on the path to the change. All other branches are **reused by reference**. It keeps updates cheap and lets components that read untouched branches skip re-rendering."],
            ["How do you update a deeply nested value immutably?", "Spread at every level of the path: `{ ...s, a: { ...s.a, b: { ...s.a.b, c: 1 } } }`. It is easy to get wrong, so in practice I use **Immer** (built into Redux Toolkit) or flatten the data with **normalization** so updates are shallow."]
          ]
        },
        {
          id: "middleware", t: "Middleware: thunk, saga & listeners", level: "adv",
          tldr: "Middleware wraps `dispatch` to add logging, async logic and side effects. Thunk is the default; sagas are rarely needed today.",
          points: [
            "Signature: `storeAPI => next => action => result`. `next` passes the action on to the next middleware, and finally to the reducer.",
            "Middlewares are composed like an **onion**: the first one listed runs first on the way in and last on the way out.",
            "**redux-thunk**: if the action is a **function**, call it with `(dispatch, getState)` instead of passing it on. That is how you do async work. It is included by default in `configureStore`.",
            "**redux-saga**: generator functions that `take` actions and yield effects (`call`, `put`, `fork`, `takeLatest`). Powerful for complex flows (cancellation, races) but heavy and harder to learn.",
            "**Listener middleware** (`createListenerMiddleware` in RTK) is the modern lightweight alternative to sagas and observables for “when action X happens, run this effect”.",
            "Other uses: logging, crash reporting, analytics, persistence, auth token refresh."
          ],
          code: {
            title: "Middleware chain with logger and thunk",
            src: `function createStore(reducer) {
  let state = reducer(undefined, { type: '@@INIT' });
  return { getState: () => state, dispatch: a => { state = reducer(state, a); return a; } };
}
const compose = (...fns) => fns.reduce((a, b) => (...args) => a(b(...args)));
function applyMiddleware(store, ...middlewares) {
  let dispatch = () => { throw new Error('Do not dispatch while building'); };
  const api = { getState: store.getState, dispatch: a => dispatch(a) };
  dispatch = compose(...middlewares.map(m => m(api)))(store.dispatch);
  return { ...store, dispatch };
}

const thunk = api => next => action =>
  typeof action === 'function' ? action(api.dispatch, api.getState) : next(action);
const logger = api => next => action => {
  const result = next(action);
  console.log(action.type, '->', api.getState().status);
  return result;
};

function user(state = { status: 'idle', data: null }, action) {
  switch (action.type) {
    case 'user/loading': return { ...state, status: 'loading' };
    case 'user/loaded': return { status: 'done', data: action.payload };
    default: return state;
  }
}

const fetchUser = id => async dispatch => {
  dispatch({ type: 'user/loading' });
  const data = await Promise.resolve({ id, name: 'Ann' }); // pretend API call
  dispatch({ type: 'user/loaded', payload: data });
};

const store = applyMiddleware(createStore(user), thunk, logger);
store.dispatch(fetchUser(7)).then(() => console.log(store.getState().data));`,
            out: `user/loading -> loading
user/loaded -> done
{ id: 7, name: 'Ann' }`
          },
          tips: [
            "Put `thunk` before `logger` so the logger only sees plain object actions.",
            "Inside middleware, `api.dispatch` restarts the whole chain; `next` continues from the current position. Mixing them up causes loops or skipped middleware."
          ],
          qa: [
            ["What is Redux middleware and what is its signature?", "Middleware is a function that sits **between `dispatch` and the reducer**. Its curried signature is `store => next => action => {}`. It can log, change, delay, block or replace actions, or start side effects, then call `next(action)` to continue the chain."],
            ["How does redux-thunk work?", "It is a few lines: if the dispatched value is a **function**, thunk calls it with `dispatch` and `getState` and returns its result; otherwise it calls `next(action)`. That lets you write async logic like “dispatch loading, await fetch, dispatch success or failure”."],
            ["Thunk vs saga: which would you choose?", "**Thunks** for most apps: simple, built into RTK, easy to read. **Sagas** use generators and declarative effects, which help with complex long-running workflows, cancellation, debouncing and races, and are easy to test step by step.\nToday I would first try RTK Query for data fetching and the **listener middleware** for reactive side effects, and only add sagas if the team already uses them."],
            ["What is the difference between `next` and `dispatch` inside a middleware?", "`next(action)` passes the action to the **next middleware** in the chain (and finally the reducer). `storeAPI.dispatch(action)` sends a new action through the **whole chain from the start**. Thunks use `dispatch` so their actions go through every middleware again."]
          ],
          hood: {
            impl: "`applyMiddleware` gives each middleware the store API, then uses `compose` to wrap the original `dispatch` so each layer's `next` is the layer inside it.",
            diagram: `dispatch(action)
   │
┌──▼────────────── thunk ─────────────────┐
│ fn? → call fn(dispatch, getState)       │
│ ┌──▼──────────── logger ─────────────┐  │
│ │ before                             │  │
│ │ ┌──▼──────── store.dispatch ─────┐ │  │
│ │ │ state = reducer(state, action) │ │  │
│ │ └──┬─────────────────────────────┘ │  │
│ │ after: log new state               │  │
│ └──┬─────────────────────────────────┘  │
└────┼────────────────────────────────────┘
     ▼ return value bubbles back out`,
            points: [
              "`compose(f, g, h)(x)` is `f(g(h(x)))`, so the first middleware in the list is the outermost layer.",
              "The `dispatch` given to middlewares is a wrapper that points at the final composed dispatch, so thunks dispatching later still go through all layers."
            ]
          }
        },
        {
          id: "redux-toolkit", t: "Redux Toolkit: configureStore, createSlice, Immer", level: "mid",
          tldr: "RTK is the official, standard way to write Redux. It removes boilerplate and makes immutable updates safe with Immer.",
          points: [
            "`configureStore` combines slice reducers, adds **thunk**, enables **Redux DevTools**, and in development adds **immutability** and **serializability** check middleware.",
            "`createSlice({ name, initialState, reducers })` generates action creators and action types (`'todos/added'`) plus the reducer from one object.",
            "Reducers in a slice use **Immer**: you “mutate” a `draft`, and Immer produces a new immutable state with structural sharing.",
            "Immer rule: either **mutate the draft** or **return a new value**, never both in the same reducer. Returning `undefined` means “use the draft”.",
            "`extraReducers` lets a slice respond to actions defined elsewhere (thunks, other slices). In RTK 2.0 only the **builder callback** form is allowed.",
            "Other tools: `createEntityAdapter` (normalized CRUD), `createSelector` (re-exported Reselect), `createListenerMiddleware`, `combineSlices` for lazy-loaded slices."
          ],
          code: {
            title: "A slice and a store (illustrative, needs @reduxjs/toolkit)",
            src: `import { createSlice, configureStore } from '@reduxjs/toolkit';

const todosSlice = createSlice({
  name: 'todos',
  initialState: { items: [], filter: 'all' },
  reducers: {
    todoAdded(state, action) {
      state.items.push({ id: action.payload.id, text: action.payload.text, done: false });
    },
    todoToggled(state, action) {
      const todo = state.items.find(t => t.id === action.payload);
      if (todo) todo.done = !todo.done;           // safe: Immer draft
    },
    filterChanged: {
      reducer(state, action) { state.filter = action.payload; },
      prepare(filter) { return { payload: filter.toLowerCase() }; }
    },
    cleared() { return { items: [], filter: 'all' }; } // returning a new value is fine too
  }
});

export const { todoAdded, todoToggled, filterChanged, cleared } = todosSlice.actions;

export const store = configureStore({
  reducer: { todos: todosSlice.reducer },
  middleware: getDefault => getDefault().concat(myLogger) // RTK 2: callback form only
});

// React: const items = useSelector(s => s.todos.items); dispatch(todoAdded({ id: 1, text: 'Hi' }));`
          },
          table: {
            title: "Classic Redux vs Redux Toolkit",
            head: ["Concern", "Hand-written Redux", "Redux Toolkit"],
            rows: [
              ["Store setup", "`createStore` + `applyMiddleware` + devtools enhancer", "`configureStore` does it all"],
              ["Actions", "Type constants + action creators by hand", "Generated by `createSlice`"],
              ["Immutable updates", "Manual spreads at every level", "Immer drafts"],
              ["Async", "Add thunk yourself", "Thunk included, `createAsyncThunk`, RTK Query"],
              ["Mistake detection", "None", "Dev checks for mutation and non-serializable values"]
            ]
          },
          tips: [
            "`createStore` from the `redux` package is marked deprecated (it still works) to nudge people towards `configureStore`.",
            "Keep state **serializable**: no class instances, Promises, Maps or functions. It keeps DevTools and persistence working.",
            "`console.log(draft)` prints a Proxy. Use `current(draft)` from RTK to log a plain snapshot."
          ],
          qa: [
            ["What is Redux Toolkit and why is it recommended?", "**Redux Toolkit (RTK)** is the official, opinionated toolset for Redux. It removes most boilerplate: `configureStore` sets up the store with good defaults, `createSlice` generates actions and reducers together, and **Immer** makes updates safe. It also prevents common bugs with dev-only mutation and serializability checks. The Redux team says all new Redux code should use it."],
            ["How can you “mutate” state in createSlice if Redux needs immutability?", "Slice reducers receive an **Immer draft**, a Proxy that records your changes. After the reducer finishes, Immer builds a **new immutable object** containing only the changed paths and shares the rest. So the code looks mutable but the result is a proper immutable update."],
            ["What is the difference between `reducers` and `extraReducers` in createSlice?", "`reducers` defines the slice's **own** actions; RTK generates action creators for them. `extraReducers` handles actions **defined elsewhere**, such as `createAsyncThunk` lifecycle actions or another slice's actions. It does not generate action creators and uses the `builder.addCase/addMatcher/addDefaultCase` API."],
            ["What happens if you both mutate the draft and return a new object?", "Immer throws an error, because it cannot know which result you meant. Either mutate the draft and return nothing, or return a completely new value. A common slip is an arrow function with an implicit return, like `state => state.count++`; wrap it in braces."]
          ],
          hood: {
            impl: "Immer wraps the current state in a **Proxy**; writes are recorded on lazily created shallow copies, and `finalize` builds the new tree, reusing every untouched node.",
            diagram: `base state (frozen)        recipe on draft            next state
root ─┬─ items ─┬─ t1    draft.items[0].done = true   root' ─┬─ items' ─┬─ t1'
      │         └─ t2    → Proxy records the write           │          └─ t2
      └─ filter          → copies root, items, t1            └─ filter

t2 and filter keep their old references (structural sharing)`,
            points: [
              "Only nodes on the path of a write get copied (copy-on-write). Unchanged siblings keep their old reference, so selectors on them stay stable.",
              "In development Immer **auto-freezes** the result, so accidental mutation outside a reducer throws in strict mode."
            ]
          }
        },
        {
          id: "async-rtk-query", t: "createAsyncThunk & RTK Query", level: "adv",
          tldr: "`createAsyncThunk` standardizes loading/success/error actions. RTK Query removes hand-written fetching state entirely.",
          points: [
            "`createAsyncThunk('users/fetch', async (arg, thunkAPI) => ...)` dispatches `pending`, then `fulfilled` or `rejected`. Handle them in `extraReducers`.",
            "`thunkAPI` gives `dispatch`, `getState`, `signal` (AbortSignal), `rejectWithValue` and more. The `condition` option can skip the request (for example, already loading).",
            "`dispatch(thunk()).unwrap()` returns a promise that resolves with the payload or **throws** the error, handy in components.",
            "**RTK Query** (`createApi` + `fetchBaseQuery`) defines endpoints and auto-generates hooks like `useGetPostsQuery` and `useAddPostMutation`.",
            "It caches per endpoint and argument, **dedupes** identical requests, keeps unused data for `keepUnusedDataFor` (default **60 seconds**), and supports polling and refetch on focus/reconnect.",
            "**Tags** link queries and mutations: queries `providesTags`, mutations `invalidatesTags`, and matching queries refetch automatically."
          ],
          code: [
            {
              title: "createAsyncThunk lifecycle (illustrative)",
              src: `export const fetchUser = createAsyncThunk(
  'users/fetchById',
  async (id, { signal, rejectWithValue }) => {
    const res = await fetch('/api/users/' + id, { signal });
    if (!res.ok) return rejectWithValue({ status: res.status });
    return res.json();
  },
  { condition: (id, { getState }) => getState().users.status !== 'loading' }
);

const usersSlice = createSlice({
  name: 'users',
  initialState: { entity: null, status: 'idle', error: null },
  reducers: {},
  extraReducers: builder => {
    builder
      .addCase(fetchUser.pending, state => { state.status = 'loading'; })
      .addCase(fetchUser.fulfilled, (state, action) => { state.status = 'succeeded'; state.entity = action.payload; })
      .addCase(fetchUser.rejected, (state, action) => { state.status = 'failed'; state.error = action.payload ?? action.error.message; });
  }
});

// In a component:  await dispatch(fetchUser(7)).unwrap();  // throws on rejection`
            },
            {
              title: "RTK Query with tag invalidation (illustrative)",
              src: `export const api = createApi({
  reducerPath: 'api',
  baseQuery: fetchBaseQuery({ baseUrl: '/api' }),
  tagTypes: ['Post'],
  endpoints: build => ({
    getPosts: build.query({
      query: () => 'posts',
      providesTags: result => result
        ? [...result.map(p => ({ type: 'Post', id: p.id })), { type: 'Post', id: 'LIST' }]
        : [{ type: 'Post', id: 'LIST' }]
    }),
    addPost: build.mutation({
      query: body => ({ url: 'posts', method: 'POST', body }),
      invalidatesTags: [{ type: 'Post', id: 'LIST' }]   // getPosts refetches
    })
  })
});
export const { useGetPostsQuery, useAddPostMutation } = api;

// store: reducer: { [api.reducerPath]: api.reducer }, middleware: g => g().concat(api.middleware)
// component: const { data, isLoading, isFetching, error } = useGetPostsQuery();`
            }
          ],
          table: {
            title: "createAsyncThunk vs RTK Query",
            head: ["", "createAsyncThunk", "RTK Query"],
            rows: [
              ["You write", "Thunk + loading/error reducers", "Endpoint definitions only"],
              ["Caching & dedupe", "Manual", "Built in, per endpoint + args"],
              ["Refetch after a write", "Dispatch again by hand", "Tags: `invalidatesTags`"],
              ["Best for", "Non-fetch async logic, one-off workflows", "Most API data fetching in Redux apps"]
            ]
          },
          tips: [
            "Forgetting to add `api.middleware` to the store breaks caching lifetimes, polling and invalidation.",
            "`isLoading` is true only for the first load with no data; `isFetching` is true for any request, including background refetches."
          ],
          qa: [
            ["What actions does createAsyncThunk dispatch?", "Three lifecycle actions: `type/pending` when it starts, then `type/fulfilled` with the returned value as `payload`, or `type/rejected` with the error (or `rejectWithValue` payload). Reducers handle them in `extraReducers` to set status, data and error."],
            ["Why use RTK Query instead of thunks for data fetching?", "Hand-written fetching needs loading flags, error state, caching, dedupe and refetch logic in every slice. **RTK Query** generates all of that from endpoint definitions: cached results, deduped requests, auto-generated hooks, polling, and **tag-based invalidation** so lists refetch after a mutation. Much less code and fewer bugs."],
            ["How does tag invalidation work in RTK Query?", "Each query declares which **tags** its data provides, like `{ type: 'Post', id: 3 }`. Each mutation declares which tags it **invalidates**. When the mutation succeeds, RTK Query finds subscribed queries that provide a matching tag and **refetches** them. Using a `'LIST'` id lets adds and deletes refresh lists without refetching every item."],
            ["How do you cancel a createAsyncThunk request?", "The promise returned by `dispatch(thunk())` has an **`abort()`** method. It aborts the `signal` passed in `thunkAPI`, so if you pass that signal to `fetch`, the network request is cancelled and the thunk dispatches `rejected` with an `AbortError`. A common use is aborting in a `useEffect` cleanup."]
          ]
        },
        {
          id: "selectors", t: "Selectors & Reselect memoization", level: "mid",
          tldr: "Selectors encapsulate reads. Memoized selectors return the same reference for the same inputs, so components do not re-render for nothing.",
          points: [
            "A **selector** is a function `state => value`. It hides the state shape, so you can refactor the store without touching components.",
            "`useSelector` re-runs after every dispatch and compares the result with the previous one using **`===`** by default. A new array or object means a re-render.",
            "Selectors that call `filter`, `map` or build objects return a **new reference** every time. Wrap them with **`createSelector`**.",
            "`createSelector(inputSelectors, resultFn)`: input selectors pull raw values; if they are all `===` to last time, the cached result is returned.",
            "Reselect 5 (bundled with RTK 2) uses `weakMapMemoize` by default, which caches results for many argument combinations, not just the last one.",
            "Keep input selectors simple (no transformation), or memoization never hits. Selectors with parameters can take extra args: `selectByCategory(state, 'books')`."
          ],
          code: {
            title: "A last-result createSelector",
            src: `function createSelector(...fns) {
  const resultFn = fns.pop();
  let lastArgs = null, lastResult, recomputations = 0;
  const selector = state => {
    const args = fns.map(f => f(state));
    if (lastArgs && args.every((a, i) => a === lastArgs[i])) return lastResult;
    lastArgs = args;
    recomputations++;
    return (lastResult = resultFn(...args));
  };
  selector.recomputations = () => recomputations;
  return selector;
}

const selectTodos = s => s.todos;
const selectFilter = s => s.filter;
const selectVisible = createSelector(selectTodos, selectFilter, (todos, filter) =>
  todos.filter(t => filter === 'all' || t.done === (filter === 'done')));

let state = { todos: [{ id: 1, done: true }, { id: 2, done: false }], filter: 'done', theme: 'light' };
const a = selectVisible(state);
state = { ...state, theme: 'dark' };            // unrelated update
const b = selectVisible(state);
console.log(a === b, selectVisible.recomputations());
state = { ...state, filter: 'all' };
const c = selectVisible(state);
console.log(c.length, a === c, selectVisible.recomputations());`,
            out: `true 1
2 false 2`
          },
          tips: [
            "Do not memoize trivial selectors like `s => s.user.name`. They already return a stable value.",
            "One memoized selector shared by many components with **different arguments** thrashes a size-1 cache. Create one selector per component with `useMemo`, or rely on Reselect 5's `weakMapMemoize`.",
            "React-Redux v9 warns in development when a selector returns a different reference for the same state."
          ],
          qa: [
            ["What is a selector and why use one?", "A **selector** is a function that reads or derives data from state. It hides the state shape from components, lets you reuse derived logic in one place, and, when memoized, keeps references stable so components do not re-render unnecessarily."],
            ["Why would `useSelector(s => s.todos.filter(t => t.done))` cause extra re-renders?", "`filter` returns a **new array** every time. `useSelector` compares results with `===`, so after **any** dispatch, even an unrelated one, the result looks different and the component re-renders. Fix it with a memoized `createSelector`, or select the raw list and derive in `useMemo`."],
            ["How does Reselect decide whether to recompute?", "It runs the **input selectors** and compares each result with the previous ones by reference. If all match, it returns the cached output without calling the result function. If any changed, it recomputes and caches the new output.\nReselect 5 also checks the result: with `weakMapMemoize` it can keep results for several different argument sets."],
            ["useSelector with an object result: what are the options?", "Either call `useSelector` several times, once per primitive field, or return an object and pass **`shallowEqual`** as the second argument, or use a memoized selector. Returning a new object with the default `===` check re-renders on every store update."]
          ]
        },
        {
          id: "normalization", t: "Normalized state", level: "mid",
          tldr: "Store each entity once in a lookup table by id and reference it by id elsewhere, like a small database.",
          points: [
            "Nested API data often **duplicates** entities (the same author on many posts). Updating one copy leaves the others stale.",
            "Normalized shape per entity type: `{ ids: ['p1','p2'], entities: { p1: {...}, p2: {...} } }`. `ids` keeps order; `entities` gives O(1) lookup.",
            "Relations are stored as **ids** (`authorId`), not nested objects. Join them in selectors.",
            "Updates become shallow and local: change `entities.u1` once and every view that uses it sees the change.",
            "RTK's **`createEntityAdapter`** gives this shape plus reducers (`addOne`, `upsertMany`, `removeOne`, `updateOne`) and selectors (`selectAll`, `selectById`). The `normalizr` library can flatten nested responses.",
            "Server-cache libraries (TanStack Query, RTK Query) usually store **responses per query** instead, so normalization matters most for client-side Redux state."
          ],
          code: {
            title: "Normalize nested posts",
            src: `const apiPosts = [
  { id: 'p1', title: 'Hi', author: { id: 'u1', name: 'Ann' } },
  { id: 'p2', title: 'Yo', author: { id: 'u1', name: 'Ann' } }
];

function normalize(posts) {
  const users = { ids: [], entities: {} };
  const postsTable = { ids: [], entities: {} };
  for (const p of posts) {
    const u = p.author;
    if (!users.entities[u.id]) { users.entities[u.id] = u; users.ids.push(u.id); }
    postsTable.entities[p.id] = { id: p.id, title: p.title, authorId: u.id };
    postsTable.ids.push(p.id);
  }
  return { users, posts: postsTable };
}

let db = normalize(apiPosts);
console.log(db.users.ids, db.posts.entities.p2);

// Rename the user once: every post sees it
const u1 = db.users.entities.u1;
db = { ...db, users: { ...db.users, entities: { ...db.users.entities, u1: { ...u1, name: 'Anna' } } } };

const selectPostViews = d => d.posts.ids.map(id => {
  const p = d.posts.entities[id];
  return p.title + ' by ' + d.users.entities[p.authorId].name;
});
console.log(selectPostViews(db));`,
            out: `[ 'u1' ] { id: 'p2', title: 'Yo', authorId: 'u1' }
[ 'Hi by Anna', 'Yo by Anna' ]`
          },
          tips: [
            "Deleting an entity means cleaning up references to its id in other tables too.",
            "Do not normalize tiny, non-relational data. It adds selector work for no benefit."
          ],
          qa: [
            ["What is state normalization and why do it?", "**Normalization** means storing each entity type in a table keyed by id, with each item appearing once, and referencing related items by id. It removes duplication, makes updates touch one place, gives O(1) lookup by id, and keeps updates shallow so fewer components re-render."],
            ["Why keep both `ids` and `entities`?", "Objects are good for **lookup by id** but are not meant for ordering. The `ids` array keeps the **order** (for example, sorted or server order) and makes iteration easy, while `entities` gives O(1) access."],
            ["How would you model posts with comments and authors in Redux?", "Three tables: `posts`, `comments`, `users`, each `{ ids, entities }`. A post stores `authorId` and maybe `commentIds`; a comment stores `postId` and `authorId`. Memoized selectors join them for the UI, such as `selectPostWithComments(state, postId)`. `createEntityAdapter` gives the CRUD reducers for each table."]
          ]
        }
      ]
    },
    {
      g: "Lightweight & reactive stores",
      items: [
        {
          id: "zustand", t: "Zustand", level: "basic",
          tldr: "A tiny hook-based store with no Provider. Components subscribe to slices through selectors.",
          points: [
            "`create((set, get) => ({ ...state, ...actions }))` returns a **hook**. The store lives outside React, so there is no Provider and it can be used outside components via `useStore.getState()`.",
            "`set` **merges** the top level by default (`set(partial)`), but nested objects must still be updated immutably. `set(fn)` receives the current state.",
            "Components select what they need: `useStore(s => s.bears)` re-renders only when that value changes (`Object.is`).",
            "Returning a new object or array from a selector re-renders every time (in v5 it can even cause an infinite loop). Use **`useShallow`** from `zustand/react/shallow`.",
            "Middleware: `persist`, `devtools`, `immer`, `subscribeWithSelector`, `combine`. A vanilla store (`createStore` from `zustand/vanilla`) works without React.",
            "Zustand v5 needs React 18+ and uses `useSyncExternalStore` under the hood."
          ],
          code: [
            {
              title: "A mini Zustand-like store with subscribe",
              src: `function create(initializer) {
  let state;
  const listeners = new Set();
  const getState = () => state;
  const setState = (partial, replace) => {
    const next = typeof partial === 'function' ? partial(state) : partial;
    if (Object.is(next, state)) return;
    const prev = state;
    state = replace ? next : Object.assign({}, state, next);
    listeners.forEach(l => l(state, prev));
  };
  const subscribe = l => { listeners.add(l); return () => listeners.delete(l); };
  state = initializer(setState, getState);
  return { getState, setState, subscribe };
}

// What a hook does with a selector: only react when the selected value changes
function subscribeTo(store, selector, onChange) {
  let current = selector(store.getState());
  return store.subscribe(s => {
    const next = selector(s);
    if (!Object.is(next, current)) { const prev = current; current = next; onChange(next, prev); }
  });
}

const bearStore = create((set, get) => ({
  bears: 0,
  fish: 10,
  addBear: () => set(s => ({ bears: s.bears + 1 })),
  eatFish: () => set({ fish: get().fish - 1 })
}));

subscribeTo(bearStore, s => s.bears, (n, p) => console.log('bears', p, '->', n));
bearStore.getState().addBear();
bearStore.getState().eatFish();   // bears unchanged: no log
bearStore.getState().addBear();
console.log(bearStore.getState().fish, Object.keys(bearStore.getState()));`,
              out: `bears 0 -> 1
bears 1 -> 2
9 [ 'bears', 'fish', 'addBear', 'eatFish' ]`
            },
            {
              title: "Real Zustand in React (illustrative)",
              src: `import { create } from 'zustand';
import { useShallow } from 'zustand/react/shallow';
import { persist, devtools } from 'zustand/middleware';

const useCart = create(devtools(persist((set) => ({
  items: [],
  add: item => set(s => ({ items: [...s.items, item] })),
  clear: () => set({ items: [] })
}), { name: 'cart' })));

function CartCount() {
  const count = useCart(s => s.items.length);          // primitive: stable
  return <span>{count}</span>;
}
function CartActions() {
  const { add, clear } = useCart(useShallow(s => ({ add: s.add, clear: s.clear })));
  return <button onClick={clear}>Clear</button>;
}
// Outside React: useCart.getState().add({ id: 1 });`
            }
          ],
          tips: [
            "`const state = useStore()` with no selector subscribes to **everything** and re-renders on every change.",
            "For SSR (Next.js), a module-level store is shared between requests. Create the store per request and pass it through Context."
          ],
          qa: [
            ["Why choose Zustand over Redux?", "**Zustand** is tiny, has almost no boilerplate, needs no Provider, and still gives selector-based subscriptions so components re-render only for their slice. For small and medium apps it covers global client state with far less code.\nRedux Toolkit still wins when you want strict conventions for a big team, powerful DevTools with time-travel, middleware and RTK Query in one ecosystem."],
            ["How does Zustand avoid unnecessary re-renders?", "Each component passes a **selector**. On every `set`, Zustand runs the selector and compares the result with the previous one using `Object.is`. Only if it changed does the component re-render. That is why selectors should return primitives or stable references, or use `useShallow`."],
            ["Does Zustand `set` merge deeply?", "No. It merges only the **top level** (`Object.assign`). For nested data you still spread manually, like `set(s => ({ user: { ...s.user, name } }))`, or add the `immer` middleware."]
          ]
        },
        {
          id: "atoms", t: "Atomic state: Jotai & Recoil", level: "mid",
          tldr: "State is split into tiny atoms; derived atoms compute from others. Components re-render only for atoms they read.",
          points: [
            "An **atom** is a small unit of state. Components read and write it like `useState`, but it is shared: `const [count, setCount] = useAtom(countAtom)`.",
            "**Derived atoms** compute from other atoms (`atom(get => get(a) * 2)`) and update automatically. The dependency graph is tracked for you.",
            "This is **bottom-up**: you compose small atoms rather than carving one big store into slices. It suits highly interactive UIs (editors, dashboards) with many independent pieces.",
            "**Jotai**: minimal API (`atom`, `useAtom`, `useAtomValue`, `useSetAtom`), works without a Provider, supports async atoms with Suspense, and utils like `atomWithStorage` and `atomFamily`.",
            "**Recoil** (Meta) introduced atoms and selectors with string keys, but it was **archived in 2025** and is not maintained. Recommend Jotai for new code."
          ],
          code: {
            title: "Jotai atoms (illustrative)",
            src: `import { atom, useAtom, useAtomValue, useSetAtom } from 'jotai';
import { atomWithStorage } from 'jotai/utils';

const priceAtom = atom(10);
const qtyAtom = atom(2);
const totalAtom = atom(get => get(priceAtom) * get(qtyAtom));          // derived, read-only
const themeAtom = atomWithStorage('theme', 'light');                  // persisted
const userAtom = atom(async get => (await fetch('/api/me')).json());  // async, works with Suspense

const resetAtom = atom(null, (get, set) => { set(priceAtom, 10); set(qtyAtom, 1); }); // write-only

function Qty() {
  const [qty, setQty] = useAtom(qtyAtom);
  return <input type="number" value={qty} onChange={e => setQty(+e.target.value)} />;
}
function Total() {
  const total = useAtomValue(totalAtom);   // re-renders only when total changes
  return <b>{total}</b>;
}
function Reset() {
  const reset = useSetAtom(resetAtom);     // write-only: never re-renders on reads
  return <button onClick={reset}>Reset</button>;
}`
          },
          tips: [
            "Do not create atoms inside a component render without `useMemo`; each render would create a new atom with fresh state.",
            "Atoms are **definitions**; values live in a store. Wrapping a subtree in `<Provider>` gives it its own isolated values, which is useful in tests."
          ],
          qa: [
            ["What is atomic state management?", "Instead of one big store, state is split into **atoms**: tiny independent pieces that components subscribe to directly. **Derived atoms** compute from other atoms. Updates flow only to components that read the changed atoms, so you get fine-grained re-renders without writing selectors."],
            ["Jotai vs Zustand?", "Both are from the same open-source group (pmndrs). **Zustand** is a top-down store: one object with actions, read through selectors, works well outside React. **Jotai** is bottom-up: many small atoms and derived atoms living in React's tree, great for interdependent UI state and async data with Suspense."],
            ["Would you choose Recoil for a new project?", "No. Recoil was an experimental Meta project that was **archived** and no longer receives fixes, including for newer React versions. **Jotai** offers the same atom and derived-atom model with a smaller API and active maintenance."]
          ]
        },
        {
          id: "mobx-signals", t: "MobX & signals: fine-grained reactivity", level: "adv",
          tldr: "Reads are tracked automatically. When an observable changes, only the computations that read it re-run.",
          points: [
            "**MobX**: make state `observable`, change it in `action`s, derive with `computed`, react with `autorun`/`reaction`. `makeAutoObservable(this)` sets this up for a class.",
            "Wrap React components in **`observer`** (from `mobx-react-lite`); they re-render only when observables they actually read during render change.",
            "MobX lets you mutate directly (`this.todos.push(t)`); it tracks the change itself. After an `await`, wrap updates in `runInAction`.",
            "**Signals** are the same idea at a smaller scale: a value container whose readers are tracked. Used by **SolidJS**, **Preact Signals**, **Angular** (`signal`, `computed`, `effect`), and Svelte 5 runes. Vue's `ref` works similarly.",
            "Signals can update the exact DOM node that depends on them without re-rendering the whole component. React itself does not use signals; it re-renders components.",
            "A TC39 proposal to standardize signals in JavaScript exists but is still at an early stage, so do not treat it as a language feature yet."
          ],
          code: [
            {
              title: "A tiny signals implementation",
              src: `let currentEffect = null;

function signal(value) {
  const subscribers = new Set();
  return {
    get value() { if (currentEffect) subscribers.add(currentEffect); return value; },
    set value(v) {
      if (Object.is(v, value)) return;
      value = v;
      [...subscribers].forEach(fn => fn());
    }
  };
}
function effect(fn) {
  const run = () => {
    const prev = currentEffect;
    currentEffect = run;
    try { fn(); } finally { currentEffect = prev; }
  };
  run();
}
function computed(fn) {
  const s = signal(undefined);
  effect(() => { s.value = fn(); });
  return s;
}

const price = signal(10);
const qty = signal(2);
const total = computed(() => price.value * qty.value);
effect(() => console.log('total =', total.value));
qty.value = 3;
price.value = 10;   // same value: nothing runs
price.value = 5;`,
              out: `total = 20
total = 30
total = 15`
            },
            {
              title: "MobX store with observer (illustrative)",
              src: `import { makeAutoObservable, runInAction } from 'mobx';
import { observer } from 'mobx-react-lite';

class TodoStore {
  todos = [];
  status = 'idle';
  constructor() { makeAutoObservable(this); }      // fields observable, getters computed, methods actions
  get remaining() { return this.todos.filter(t => !t.done).length; }
  add(text) { this.todos.push({ text, done: false }); }
  async load() {
    this.status = 'loading';
    const data = await fetch('/api/todos').then(r => r.json());
    runInAction(() => { this.todos = data; this.status = 'done'; });
  }
}
const store = new TodoStore();

const Remaining = observer(() => <span>{store.remaining} left</span>);`
            }
          ],
          table: {
            title: "Update models compared",
            head: ["Model", "How changes are detected", "What re-runs"],
            rows: [
              ["React state / Context", "New value via `setState`, `Object.is`", "The component and its children"],
              ["Redux / Zustand", "Selector result compared after each update", "Only components whose selected value changed"],
              ["Atoms (Jotai)", "Atom dependency graph", "Readers of changed atoms"],
              ["MobX / signals", "Automatic read tracking", "Exact computeds, effects or DOM bindings that read it"]
            ]
          },
          tips: [
            "MobX tracks reads **during** a reaction. Reading a value in a callback or after `await` is not tracked.",
            "Destructuring an observable early (`const { name } = store`) reads it once and loses reactivity in that spot."
          ],
          qa: [
            ["How does MobX know which components to re-render?", "During render, an `observer` component runs inside a **tracking context**. Every observable it reads registers the component as a dependent. When an observable changes in an action, MobX re-runs only its dependents: computeds, reactions and the observer components that read it."],
            ["What are signals and how are they different from React state?", "A **signal** is a reactive value container. Reading it inside an effect or template **subscribes** automatically; writing it notifies only those subscribers. In frameworks like Solid this updates individual DOM nodes without re-running components.\n**React state** instead triggers a re-render of the whole component, and React diffs the output. Signals are more fine-grained; React's model is simpler to reason about and is optimized by memo and the React Compiler."],
            ["Redux vs MobX?", "**Redux**: explicit, immutable, one store, actions and pure reducers, easy to trace and time-travel; more ceremony. **MobX**: mutable observables, automatic dependency tracking, very little code and fine-grained updates; more “magic”, and data flow is harder to trace in a big team. Choose based on the team's preference for explicitness vs convenience."]
          ]
        }
      ]
    },
    {
      g: "Server state: TanStack Query & SWR",
      items: [
        {
          id: "tanstack-query", t: "TanStack Query: caching, staleTime vs gcTime", level: "mid",
          tldr: "A cache keyed by query keys. `staleTime` decides when to refetch; `gcTime` decides when unused data is deleted.",
          points: [
            "`useQuery({ queryKey: ['todos', filter], queryFn })` (v5 accepts only the object form). The **query key** is an array that uniquely identifies the data; include every variable the fetch uses.",
            "**staleTime** (default **0**): how long data counts as fresh. Fresh data is served from cache with no request. Stale data is still shown, but refetched in the background on triggers.",
            "**gcTime** (default **5 minutes**, called `cacheTime` before v5): how long an **unused** query (no mounted observers) stays in memory before it is garbage collected.",
            "Refetch triggers for stale queries: new component mounts, **window focus**, **network reconnect**, and optional `refetchInterval` polling.",
            "Failed queries retry **3 times** with exponential backoff. Identical concurrent requests are **deduplicated**. Results are **structurally shared**, so unchanged data keeps its references.",
            "v5 status: `status` is `'pending' | 'error' | 'success'` (data), `fetchStatus` is `'fetching' | 'paused' | 'idle'` (network). `isLoading` = `isPending && isFetching`."
          ],
          code: [
            {
              title: "A toy query cache showing staleTime and gcTime",
              src: `const STALE_TIME = 30000, GC_TIME = 300000;
const cache = new Map();
let now = 0, calls = 0;
const fetchTodos = () => ({ version: ++calls });

function query(key) {
  const entry = cache.get(key);
  if (!entry) {
    const data = fetchTodos();
    cache.set(key, { data, updatedAt: now, lastUsed: now });
    return 'miss: fetched v' + data.version;
  }
  entry.lastUsed = now;
  if (now - entry.updatedAt < STALE_TIME) return 'fresh: cache v' + entry.data.version;
  const shown = entry.data.version;                 // show stale data immediately
  entry.data = fetchTodos(); entry.updatedAt = now; // background refetch
  return 'stale: showed v' + shown + ', refetched v' + entry.data.version;
}
function collectGarbage() {
  for (const [key, e] of cache) {
    if (now - e.lastUsed >= GC_TIME) { cache.delete(key); console.log('gc removed', key); }
  }
}

console.log(query('todos'));                 // t = 0s
now = 10000; console.log(query('todos'));    // t = 10s
now = 45000; console.log(query('todos'));    // t = 45s
now += GC_TIME; collectGarbage();            // unused for 5 min
console.log(query('todos'));`,
              out: `miss: fetched v1
fresh: cache v1
stale: showed v1, refetched v2
gc removed todos
miss: fetched v3`
            },
            {
              title: "Real useQuery setup (illustrative)",
              src: `import { QueryClient, QueryClientProvider, useQuery, keepPreviousData } from '@tanstack/react-query';

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 60 * 1000 } }  // 1 min fresh for all queries
});

function Todos({ page }) {
  const { data, isPending, isFetching, error } = useQuery({
    queryKey: ['todos', { page }],
    queryFn: ({ signal }) => fetch('/api/todos?page=' + page, { signal }).then(r => r.json()),
    placeholderData: keepPreviousData   // keep old page visible while the next loads
  });
  if (isPending) return <Spinner />;
  if (error) return <p>{error.message}</p>;
  return <List items={data.items} refreshing={isFetching} />;
}

// <QueryClientProvider client={queryClient}><Todos page={1} /></QueryClientProvider>`
            }
          ],
          table: {
            title: "staleTime vs gcTime",
            head: ["", "staleTime", "gcTime"],
            rows: [
              ["Question it answers", "Should I refetch?", "Should I keep it in memory?"],
              ["Default", "0 (stale immediately)", "5 minutes"],
              ["Clock starts", "When data was last fetched", "When the last observer unmounts"],
              ["When exceeded", "Next trigger refetches in background", "Entry is deleted; next use is a hard load"],
              ["Typical change", "Raise to 30s–5min to cut requests", "Rarely changed; keep ≥ staleTime"]
            ]
          },
          tips: [
            "Seeing a flood of requests on tab focus? That is `staleTime: 0` plus `refetchOnWindowFocus`. Set a sensible `staleTime` rather than disabling refetching everywhere.",
            "Do not copy query data into `useState` or a store. Read it from the query; otherwise background updates are lost.",
            "Query keys are hashed deterministically, so object key order inside a key does not matter, but array order does."
          ],
          qa: [
            ["What is the difference between staleTime and gcTime?", "**staleTime** controls **freshness**: while data is younger than staleTime it is served from cache with no network call. After that it is stale and gets refetched in the background on mount, focus or reconnect.\n**gcTime** controls **memory**: after the last component using a query unmounts, the cache entry is kept for gcTime (5 minutes by default), then deleted. They are independent; data can be stale but still cached."],
            ["Why do we need a library like TanStack Query instead of useEffect + fetch?", "A hand-written `useEffect` fetch has to handle loading and error states, race conditions, cancellation, caching, dedupe of identical requests, retries, refetch on focus, pagination and invalidation after writes. **TanStack Query** does all of that declaratively, keyed by the query key, and shares the cache across components."],
            ["What is a query key and why include variables in it?", "The **query key** is the cache identity of the data. TanStack Query hashes it to store and find results. Every variable that changes the response (ids, filters, page) must be in the key; otherwise different requests share one cache entry and you show the wrong data. Changing the key automatically triggers a new fetch."],
            ["What does `isPending` mean versus `isFetching`?", "**isPending** means there is **no data yet** in the cache for this key. **isFetching** means a request is **in flight right now**, including background refetches when data is already shown. So the first load is both; a background refresh is only isFetching. Use isPending for a skeleton and isFetching for a small refresh indicator."]
          ],
          hood: {
            impl: "A `QueryClient` owns a `QueryCache` of `Query` objects keyed by the hashed key; each `useQuery` creates a `QueryObserver` that subscribes to one Query.",
            diagram: `useQuery(['todos'])  useQuery(['todos'])       useQuery(['user',1])
   │ observer A          │ observer B                 │ observer C
   └────────┬────────────┘                            │
   ┌────────▼──────────────────┐          ┌───────────▼──────────────┐
   │ Query  hash '["todos"]'   │          │ Query hash '["user",1]'  │
   │ state: data, status       │          │ ...                      │
   │ dataUpdatedAt, observers 2│          └──────────────────────────┘
   │ one in-flight promise     │◄── dedupe: B reuses A's request
   └────────┬──────────────────┘
            │ observers drop to 0
            ▼
   gc timer (gcTime) ──► removed from QueryCache`,
            points: [
              "Observers decide when to fetch (stale check on mount, focus manager, online manager); the Query owns the single fetch and its retries.",
              "Observers track which result fields a component reads (tracked properties), so a component that only reads `data` is not re-rendered when `isFetching` flips."
            ]
          }
        },
        {
          id: "mutations-optimistic", t: "Mutations, invalidation & optimistic updates", level: "adv",
          tldr: "After a write, invalidate related queries. For instant UI, update the cache first and roll back if the server fails.",
          points: [
            "`useMutation({ mutationFn, onMutate, onError, onSuccess, onSettled })`. Mutations are not cached or retried by default.",
            "**Invalidation**: `queryClient.invalidateQueries({ queryKey: ['todos'] })` marks every query whose key **starts with** `['todos']` as stale and refetches the active ones.",
            "Direct cache write: `setQueryData(key, updater)` when the server returns the new object, saving a round trip. The updater must be immutable.",
            "**Optimistic update** via cache: in `onMutate`, `cancelQueries` (so an in-flight refetch does not overwrite you), snapshot with `getQueryData`, `setQueryData` with the guess, and return the snapshot as context.",
            "In `onError`, restore the snapshot. In `onSettled`, **invalidate** so the cache matches the server whatever happened.",
            "Simpler v5 option: render the pending `variables` from `useMutation` in the UI while `isPending`, without touching the cache."
          ],
          code: [
            {
              title: "Optimistic update with rollback (plain JS model)",
              src: `let serverTodos = ['a'];
let cache = { todos: ['a'] };
const fakeServer = fail => new Promise((resolve, reject) =>
  setTimeout(() => (fail ? reject(new Error('HTTP 500')) : resolve()), 10));

async function addTodo(text, fail) {
  const snapshot = cache.todos;                          // onMutate: snapshot
  cache = { ...cache, todos: [...cache.todos, text] };   // optimistic write
  console.log('optimistic:', cache.todos);
  try {
    await fakeServer(fail);
    serverTodos = [...serverTodos, text];
  } catch (e) {
    cache = { ...cache, todos: snapshot };               // onError: rollback
    console.log('rolled back:', e.message);
  } finally {
    cache = { ...cache, todos: [...serverTodos] };       // onSettled: refetch
    console.log('settled:', cache.todos);
  }
}

(async () => {
  await addTodo('b', false);
  await addTodo('c', true);
})();`,
              out: `optimistic: [ 'a', 'b' ]
settled: [ 'a', 'b' ]
optimistic: [ 'a', 'b', 'c' ]
rolled back: HTTP 500
settled: [ 'a', 'b' ]`
            },
            {
              title: "The TanStack Query recipe (illustrative)",
              src: `const queryClient = useQueryClient();
const addTodo = useMutation({
  mutationFn: newTodo => api.post('/todos', newTodo),
  onMutate: async newTodo => {
    await queryClient.cancelQueries({ queryKey: ['todos'] });
    const previous = queryClient.getQueryData(['todos']);
    queryClient.setQueryData(['todos'], old => [...(old ?? []), { ...newTodo, id: 'temp' }]);
    return { previous };                                   // becomes 'context'
  },
  onError: (err, newTodo, context) => {
    queryClient.setQueryData(['todos'], context.previous); // roll back
  },
  onSettled: () => queryClient.invalidateQueries({ queryKey: ['todos'] })
});
// addTodo.mutate({ text: 'Buy milk' })`
            }
          ],
          table: {
            title: "Ways to sync the cache after a write",
            head: ["Approach", "UI speed", "Complexity", "Use when"],
            rows: [
              ["Invalidate and refetch", "Waits for server", "Lowest", "Default choice; many queries affected"],
              ["setQueryData from response", "Fast after response", "Low", "Server returns the updated entity"],
              ["Optimistic via variables", "Instant", "Low", "One place shows the pending item"],
              ["Optimistic via cache + rollback", "Instant everywhere", "Highest", "Likes, toggles, reorder; high success rate"]
            ]
          },
          tips: [
            "Optimistic updates suit actions that almost always succeed. For payments or anything with complex server validation, show a pending state instead.",
            "Use temporary ids for created items and replace them when the server responds, or keys and lookups break.",
            "Returning the `invalidateQueries` promise from `onSettled` keeps the mutation pending until the refetch finishes."
          ],
          qa: [
            ["How do you keep lists up to date after a mutation?", "The default is **invalidation**: in `onSuccess` or `onSettled` call `invalidateQueries({ queryKey: ['todos'] })`. Because matching is by **key prefix**, this refreshes `['todos', {page: 1}]`, `['todos', 'detail', 5]` and so on. If the server returns the updated entity, I can also write it straight into the cache with `setQueryData` to skip a round trip."],
            ["Walk me through an optimistic update.", "1. **onMutate**: cancel outgoing refetches for the key, snapshot the current data, write the expected new data into the cache, and return the snapshot as context.\n2. **onError**: restore the snapshot and show a toast.\n3. **onSettled**: invalidate the key so the cache ends up matching the server, success or failure."],
            ["Why call cancelQueries in onMutate?", "If a background refetch started before the mutation, it might **resolve after** the optimistic write and overwrite it with old server data, making the item flicker away. Cancelling in-flight queries for that key prevents the race."],
            ["What are the risks of optimistic updates?", "Wrong UI if the request fails (needs rollback and user feedback), races between several quick mutations, temporary ids that must be swapped, and server-side changes the client cannot predict, like computed fields or ordering. That is why I always **invalidate on settle** to reconcile with the server."]
          ]
        },
        {
          id: "swr", t: "SWR & choosing a server-state library", level: "mid",
          tldr: "SWR (Vercel) is a smaller stale-while-revalidate hook library. TanStack Query has more features; RTK Query fits Redux apps.",
          points: [
            "Name comes from HTTP **stale-while-revalidate**: return cached (stale) data immediately, then revalidate in the background and update.",
            "`const { data, error, isLoading, isValidating, mutate } = useSWR(key, fetcher)`. The key is a string or array; pass `null` to skip fetching (dependent queries).",
            "Defaults: revalidate on mount, **focus** and **reconnect**; dedupe identical requests within `dedupingInterval` (2 seconds); retry on error.",
            "Writes: bound `mutate()` or global `mutate(key)` to revalidate; `mutate(key, data, { optimisticData, rollbackOnError })` for optimistic UI; `useSWRMutation` for remote mutations.",
            "Extras: `useSWRInfinite` for pagination, `SWRConfig` for global options and fallback data in SSR."
          ],
          code: {
            title: "SWR basics (illustrative)",
            src: `import useSWR, { useSWRConfig } from 'swr';
const fetcher = url => fetch(url).then(r => r.json());

function Profile() {
  const { data: user, error, isLoading } = useSWR('/api/me', fetcher);
  // dependent: only fetch projects once we know the user id
  const { data: projects } = useSWR(user ? '/api/projects?owner=' + user.id : null, fetcher);
  if (isLoading) return <Spinner />;
  if (error) return <p>Failed</p>;
  return <h1>{user.name} ({projects?.length ?? 0} projects)</h1>;
}

function Rename() {
  const { mutate } = useSWRConfig();
  async function save(name) {
    await mutate('/api/me', api.rename(name), {
      optimisticData: old => ({ ...old, name }),
      rollbackOnError: true
    });
  }
  return <button onClick={() => save('Ann')}>Rename</button>;
}`
          },
          table: {
            title: "Server-state libraries",
            head: ["", "TanStack Query", "SWR", "RTK Query"],
            rows: [
              ["Size / API", "Larger, very complete", "Small, minimal", "Part of Redux Toolkit"],
              ["Cache model", "Query keys + QueryCache", "Keys + global cache", "Endpoints + args in the Redux store"],
              ["Invalidation", "Key prefix `invalidateQueries`", "`mutate(key)` or key filter", "Tags"],
              ["Mutations", "`useMutation` with lifecycle", "`mutate`, `useSWRMutation`", "Mutation endpoints"],
              ["Devtools", "Dedicated devtools", "Community tools", "Redux DevTools"],
              ["Pick when", "Most React apps, complex caching", "Simple read-heavy apps, Next.js", "App already uses Redux"]
            ]
          },
          tips: [
            "SWR's `isLoading` means “first load, no data”; `isValidating` means “any request in flight”. Same idea as TanStack's isPending vs isFetching.",
            "Keep the fetcher pure and let it throw on non-OK responses; `fetch` does not reject on HTTP 4xx/5xx by itself."
          ],
          qa: [
            ["What does stale-while-revalidate mean?", "Serve the **cached, possibly stale** data immediately so the UI is instant, while **revalidating** in the background. When fresh data arrives, update the UI. It comes from an HTTP `Cache-Control` extension, and SWR and TanStack Query apply the same idea in the client."],
            ["SWR vs TanStack Query?", "Both cache by key, dedupe, and revalidate on focus and reconnect. **SWR** is smaller with a minimal API, good for read-heavy apps. **TanStack Query** offers more: a mutation lifecycle with context, fine control over staleTime and gcTime, query cancellation, infinite queries, prefetching, persistence plugins and first-class devtools. For complex apps I lean towards TanStack Query."],
            ["How do you do dependent queries in SWR and TanStack Query?", "In **SWR** pass `null` (or a function that throws) as the key until the dependency exists. In **TanStack Query** use `enabled: !!userId`. Either way the second request waits for the first one's data."]
          ]
        }
      ]
    },
    {
      g: "Architecture: choosing, persistence, testing, performance",
      items: [
        {
          id: "choosing", t: "Choosing a solution", level: "basic",
          tldr: "Split server state from client state first. Then pick the smallest tool that fits the client state that is left.",
          points: [
            "Step 1: move **server data** into TanStack Query, SWR or RTK Query. In many apps very little global client state remains.",
            "Step 2: keep **URL state** in the router and **form state** in a form library or local state.",
            "Step 3: for what is left: local `useState` first, **Context** for rarely changing app-wide values, **Zustand or Jotai** for shared frequently changing state, **Redux Toolkit** for large teams and complex logic.",
            "Consider team size, need for DevTools and conventions, SSR, bundle size, and how much logic lives on the client (offline, editors, complex workflows).",
            "Mixing is normal: TanStack Query for server data + Zustand for UI state is a very common modern stack."
          ],
          table: {
            title: "State tools at a glance",
            head: ["Tool", "Model", "Re-render scope", "Boilerplate", "Good fit"],
            rows: [
              ["useState / useReducer", "Component local", "Component + children", "None", "Local UI, small shared state via lifting"],
              ["Context", "Value injection", "All consumers of the value", "Low", "Theme, locale, auth, DI"],
              ["Redux Toolkit", "Single immutable store, actions", "Selector-based", "Medium", "Large apps, teams, complex flows, DevTools"],
              ["Zustand", "Hook store, outside React", "Selector-based", "Very low", "Shared client state in small to large apps"],
              ["Jotai", "Atoms + derived atoms", "Atom readers", "Very low", "Many independent interdependent pieces"],
              ["MobX", "Observable, mutable", "Tracked reads", "Low", "OOP-style domain models, teams who like reactivity"],
              ["Signals", "Reactive values", "Exact dependents", "Very low", "Solid, Preact, Angular apps"],
              ["TanStack Query / SWR", "Server cache", "Observers of a key", "Low", "Any data from an API"]
            ]
          },
          tips: [
            "“We use Redux for everything” often means server data is copied into slices with hand-written loading flags. Moving it to RTK Query or TanStack Query usually shrinks the store a lot.",
            "Do not pick a tool by popularity. State the trade-off you are buying (explicitness, performance, less code)."
          ],
          qa: [
            ["How do you decide where a piece of state should live?", "I ask: who **owns** it and who **needs** it. If it comes from the server, it goes into a server cache. If it should be shareable or survive refresh, the URL. If only one component needs it, local state. If a few nearby components need it, lift it. If many distant components need it and it changes rarely, Context; if it changes often, a store with selectors."],
            ["Do you still need Redux in 2025?", "Often not. Once server state moves to TanStack Query or RTK Query, the remaining client state is usually small, and Context or Zustand covers it. **Redux Toolkit** is still a good choice for large apps with complex client-side logic, many developers who benefit from strict patterns, or when you want its DevTools, middleware and RTK Query in one place."],
            ["Design question: what state setup would you use for an e-commerce site?", "Products, categories, user profile and orders: **TanStack Query** (cached, invalidated after checkout). Search, filters, sort and page: **URL**. Cart: a small **Zustand** store with `persist` so it survives reloads, synced to the server when logged in. Theme and locale: **Context**. Checkout form: **React Hook Form** with schema validation. Each tool has one clear job."],
            ["Zustand vs Context for global state?", "**Context** re-renders every consumer on any change and has no selectors, so it suits values that rarely change. **Zustand** keeps the state outside React and lets each component subscribe to a slice, so frequent updates stay cheap. Zustand also works outside components and adds persistence and devtools with middleware."]
          ]
        },
        {
          id: "persistence", t: "Persisting state", level: "mid",
          tldr: "Save a chosen subset to storage, version it, and hydrate carefully. Never persist secrets or server cache by default.",
          points: [
            "Storage choices: `localStorage` (sync, strings only, about 5 MB per origin), `sessionStorage` (per tab), **IndexedDB** (async, large, structured), cookies (sent to server, small).",
            "Persist only what you need with a **whitelist** (`partialize` in Zustand, `whitelist` in redux-persist). Skip loading flags, errors and derived data.",
            "Add a **version** and a **migrate** function so old saved shapes do not crash a new release.",
            "**Hydration**: restoring saved state on startup. With SSR the server has no access to `localStorage`, so render a default first and hydrate on the client to avoid mismatches.",
            "Libraries: Zustand `persist`, Jotai `atomWithStorage`, redux-persist, and TanStack's `persistQueryClient` for an offline-ready server cache.",
            "Sync across tabs with the `storage` event or `BroadcastChannel`."
          ],
          code: {
            title: "A persist middleware with version migration",
            src: `const storage = new Map(); // stands in for localStorage

function create(init) {
  let state;
  const set = p => { state = { ...state, ...(typeof p === 'function' ? p(state) : p) }; };
  const get = () => state;
  state = init(set, get);
  return { getState: get };
}

function persist(config, { name, version, migrate, partialize }) {
  return (set, get) => {
    const setAndSave = partial => {
      set(partial);
      storage.set(name, JSON.stringify({ state: partialize(get()), version }));
    };
    const initial = config(setAndSave, get);
    const raw = storage.get(name);
    if (!raw) return initial;
    let { state: saved, version: savedVersion } = JSON.parse(raw);
    if (savedVersion !== version) saved = migrate(saved, savedVersion);
    return { ...initial, ...saved };   // saved data wins, actions come from initial
  };
}

// A previous release saved { theme } under version 0
storage.set('settings', JSON.stringify({ state: { theme: 'dark' }, version: 0 }));

const store = create(persist(
  set => ({
    mode: 'light',
    token: null,
    setMode: mode => set({ mode }),
    login: token => set({ token })
  }),
  {
    name: 'settings',
    version: 1,
    migrate: (old, from) => (from === 0 ? { mode: old.theme } : old),
    partialize: s => ({ mode: s.mode })          // never persist the token
  }
));

console.log('hydrated mode:', store.getState().mode);
store.getState().login('secret-token');
store.getState().setMode('light');
console.log(storage.get('settings'));`,
            out: `hydrated mode: dark
{"state":{"mode":"light"},"version":1}`
          },
          tips: [
            "Do not store access tokens in `localStorage` if you can avoid it: any XSS can read them. Prefer `HttpOnly` cookies.",
            "Wrap `JSON.parse` of saved state in try/catch and fall back to defaults; corrupted storage should not break the app."
          ],
          qa: [
            ["How would you persist a Redux or Zustand store?", "Subscribe to changes and write a **whitelisted** part of the state to storage, throttled if updates are frequent. On startup, read it, run **migrations** if the version changed, and merge it into the initial state. In practice I use Zustand's `persist` middleware with `partialize`, `version` and `migrate`, or redux-persist for Redux."],
            ["What problems does persistence cause with SSR?", "The server cannot read `localStorage`, so it renders defaults, while the client might render saved values on the first pass. That causes a **hydration mismatch**. Fix: render defaults first and apply saved state after mount (Zustand's `skipHydration` plus a manual `rehydrate()`), or keep such state in cookies the server can read."],
            ["What should you not persist?", "Secrets and tokens (XSS risk), transient UI flags like loading and errors, derived data, and usually the **server cache** (it goes stale; refetch instead, unless you are building offline support on purpose with a max age and a cache buster)."]
          ]
        },
        {
          id: "testing", t: "Testing state logic", level: "mid",
          tldr: "Unit-test reducers and selectors as pure functions. Test components with a real store and a mocked network.",
          points: [
            "**Reducers** and **selectors** are pure: give input, assert output. Freeze inputs to catch accidental mutation.",
            "Thunks: call them with a fake `dispatch` and fake API, then assert the dispatched actions. Or run them against a real store and assert the final state.",
            "The Redux docs recommend **integration tests**: render components with a real store (`renderWithProviders`) and mock HTTP with **MSW**, then assert what the user sees.",
            "TanStack Query: create a **new QueryClient per test** with `retry: false` so tests are isolated and failures show quickly.",
            "Zustand: reset the store between tests (save the initial state and `setState(initial, true)` in `afterEach`). Jotai: wrap each test in its own `Provider`."
          ],
          code: {
            title: "Reducer, immutability and thunk tests with node:assert",
            src: `'use strict';
const assert = require('node:assert/strict');

function todos(state = [], action) {
  switch (action.type) {
    case 'add': return [...state, { text: action.payload, done: false }];
    case 'toggle': return state.map((t, i) => (i === action.index ? { ...t, done: !t.done } : t));
    default: return state;
  }
}

assert.deepEqual(todos(undefined, { type: '@@INIT' }), []);
const s1 = todos([], { type: 'add', payload: 'write tests' });
assert.deepEqual(s1, [{ text: 'write tests', done: false }]);
console.log('reducer ok');

const frozen = Object.freeze(s1.map(t => Object.freeze(t)));  // mutation would throw
const s2 = todos(frozen, { type: 'toggle', index: 0 });
assert.equal(s2[0].done, true);
assert.notEqual(s2, frozen);
console.log('immutability ok');

const fetchTodos = api => async dispatch => {
  dispatch({ type: 'loading' });
  try { dispatch({ type: 'loaded', payload: await api.get() }); }
  catch (e) { dispatch({ type: 'failed', error: e.message }); }
};

(async () => {
  const actions = [];
  const failingApi = { get: async () => { throw new Error('offline'); } };
  await fetchTodos(failingApi)(a => actions.push(a));
  assert.deepEqual(actions.map(a => a.type), ['loading', 'failed']);
  console.log('thunk ok:', actions[1].error);
})();`,
            out: `reducer ok
immutability ok
thunk ok: offline`
          },
          tips: [
            "Avoid asserting on internal store shape in component tests. Assert on rendered output so refactors do not break tests.",
            "A module-level store or QueryClient shared across tests leaks state between them and causes order-dependent failures."
          ],
          qa: [
            ["How do you test a reducer?", "Call it directly with a state and an action and compare the result with `toEqual`. Test the initial state (`undefined` state), each action, and that unknown actions return the same state. **Freezing** the input state (or Immer's auto-freeze) catches accidental mutation."],
            ["How do you test components connected to Redux or TanStack Query?", "Write a `renderWithProviders` helper that creates a **fresh store** (or `QueryClient` with `retry: false`) per test and wraps the component in the Provider. Mock the network with **MSW** rather than mocking hooks, then assert what the user sees with React Testing Library. That tests the real integration."]
          ]
        },
        {
          id: "performance", t: "Performance & re-render control", level: "adv",
          tldr: "Subscribe to as little as possible, keep references stable, and keep fast-changing state close to where it is used.",
          points: [
            "**Colocate** state: state that changes on every keystroke should live in the smallest component, not a global store.",
            "**Narrow subscriptions**: select primitives or memoized values; use `shallowEqual` / `useShallow` for small objects; never subscribe to the whole store.",
            "**Stable references**: memoize Provider values, selectors and callbacks. Normalized state and structural sharing keep untouched branches `===`.",
            "**Split** contexts and stores by update frequency (theme vs live cursor position).",
            "For heavy renders caused by state changes: `React.memo`, `useMemo`, virtualized lists, and `useTransition` / `useDeferredValue` to keep typing responsive.",
            "The **React Compiler** (stable since late 2025) auto-memoizes components and values, which reduces manual `useMemo`/`useCallback`, but it does not fix over-broad subscriptions."
          ],
          code: {
            title: "Why selector output shape matters",
            src: `function shallowEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false;
  const ka = Object.keys(a), kb = Object.keys(b);
  return ka.length === kb.length && ka.every(k => Object.is(a[k], b[k]));
}

// Simulates useSelector: 5 unrelated store updates, count re-renders
function rendersFor(selector, isEqual) {
  let state = { user: { name: 'Ann' }, cart: [1, 2], clicks: 0 };
  let selected = selector(state), renders = 0;
  for (let i = 0; i < 5; i++) {
    state = { ...state, clicks: state.clicks + 1 };
    const next = selector(state);
    if (!isEqual(selected, next)) { renders++; selected = next; }
  }
  return renders;
}

const pickObject = s => ({ name: s.user.name, items: s.cart.length });
console.log('new object + Object.is   :', rendersFor(pickObject, Object.is));
console.log('new object + shallowEqual:', rendersFor(pickObject, shallowEqual));
console.log('primitive + Object.is    :', rendersFor(s => s.user.name, Object.is));
console.log('whole state + Object.is  :', rendersFor(s => s, Object.is));`,
            out: `new object + Object.is   : 5
new object + shallowEqual: 0
primitive + Object.is    : 0
whole state + Object.is  : 5`
          },
          table: {
            title: "Re-render symptoms and fixes",
            head: ["Symptom", "Likely cause", "Fix"],
            rows: [
              ["Every consumer re-renders on any change", "One big Context or unmemoized value", "Split contexts, `useMemo` the value, or use a store"],
              ["Component re-renders on unrelated dispatch", "Selector returns new object/array", "`createSelector`, `shallowEqual`, `useShallow`"],
              ["Typing in an input is laggy", "Input value stored globally", "Keep it local; debounce or `useDeferredValue`"],
              ["Whole list re-renders when one row changes", "Rows read the whole list", "Normalize; each row selects its own entity by id"],
              ["Extra network calls on focus", "`staleTime: 0`", "Set a realistic `staleTime`"]
            ]
          },
          tips: [
            "Measure first with the React DevTools Profiler (“why did this render?”) before adding memoization everywhere.",
            "Passing a list of ids to the parent and letting each row select its own item by id is the standard Redux pattern for big lists."
          ],
          qa: [
            ["A component re-renders on every store update even though its data did not change. How do you debug it?", "Use the React Profiler to confirm what triggered the render. Usually the selector returns a **new reference** each time (`filter`, `map`, object literal). Fix it with a memoized selector, `shallowEqual` / `useShallow`, or by selecting primitives separately. Also check that the component does not read a broad Context or the whole store."],
            ["How do you render a list of 10,000 items from a store efficiently?", "Normalize the data, have the list select only the **array of ids**, and have each memoized row select **its own entity by id**, so updating one item re-renders one row. Add **virtualization** (render only visible rows), and if filtering is heavy, use a memoized selector and `useDeferredValue` for the filter text."],
            ["What is tearing and how do external stores avoid it?", "**Tearing** is when, during a concurrent render, different components show **different versions** of the same external state because it changed mid-render. React 18's `useSyncExternalStore` fixes it: it reads a snapshot and, if the store changes during render, re-renders synchronously so the UI is consistent. Redux, Zustand and Jotai use it."],
            ["Does the React Compiler make state libraries unnecessary?", "No. It **auto-memoizes** components and values, removing most manual `useMemo` and `useCallback`, so fewer needless child renders happen. But it does not change who **subscribes** to what: a component reading a big Context or a whole store still re-renders on every change. Where state lives and how narrowly you subscribe still matter."]
          ]
        }
      ]
    }
  ]
});
