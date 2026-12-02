/* Dev Recall — Next.js interview cheat sheet.
   Sources consulted: nextjs.org docs (App Router getting started, API reference for proxy, use cache,
   caching, edge runtime), the Next.js 15 and Next.js 16 release posts, react.dev (Server Components,
   'use client', 'use server'), and common question lists (GeeksforGeeks, InterviewBit, roadmap.sh).
   Written in our own words. Every snippet with `out` is executed by tools/check.mjs and must print
   exactly that output. Framework snippets have no `out` and are illustrative only. */
DR.register({
  id: "nextjs",
  module: "frontend",
  title: "Next.js",
  sub: "App Router, Server Components, rendering, caching and production (v15/v16)",
  lang: "ts",
  intro: "Next.js interviews test whether you understand **where code runs** (server or client), **when HTML is produced** (build time, request time, or streamed) and **how data is cached and revalidated**. Expect questions on the App Router file conventions, Server vs Client Components, Server Actions, Proxy (formerly Middleware), and the caching changes in v15 and v16. Read the 15-minute list first, then use Quiz mode and answer out loud. Code here targets **Next.js 16** with the App Router unless a section says otherwise.",
  quick: [
    "**App Router** (`app/`) is the modern default: React Server Components, nested layouts, streaming, Server Actions. **Pages Router** (`pages/`) is older but still supported, with `getStaticProps` / `getServerSideProps`.",
    "A folder is a route segment; it becomes public only when it has a `page.tsx` (UI) or `route.ts` (API). Other files can be colocated safely.",
    "Special files: `layout` (persists, keeps state), `template` (remounts on every navigation), `loading` (Suspense fallback), `error` (client error boundary), `not-found`, `default` (parallel-route fallback).",
    "`[id]` = dynamic segment, `[...slug]` = catch-all (1+ parts), `[[...slug]]` = optional catch-all (0+). `(group)` folders organise code without changing the URL. `_folder` is private.",
    "Since v15, `params`, `searchParams`, `cookies()`, `headers()` and `draftMode()` are **async**. In v16 the sync fallback is removed: always `await` them.",
    "Every component in `app/` is a **Server Component** by default. Add `'use client'` at the top of a file to make it (and everything it imports) part of the client bundle.",
    "Props crossing the server→client boundary must be **serializable**. You can pass Server Components to Client Components as `children`, but you cannot import a Server Component into a Client file.",
    "Rendering: **SSG** (build time), **ISR** (static + revalidate in background), **SSR** (per request), **CSR** (in the browser), **streaming** (send HTML in chunks via Suspense), **PPR** (static shell + dynamic holes).",
    "v15 caching flip: `fetch`, `GET` Route Handlers and the client Router Cache for pages are **not cached by default**. Opt in with `cache: 'force-cache'`, `next.revalidate`, or `'use cache'`.",
    "v16 **Cache Components** (`cacheComponents: true`): caching is fully opt-in with `'use cache'` + `cacheLife()` + `cacheTag()`. Uncached or runtime data must sit inside `<Suspense>`. This is how PPR ships now.",
    "Revalidate on demand with `revalidatePath(path)` or `revalidateTag(tag, 'max')` (v16 needs a profile). `updateTag(tag)` gives read-your-writes inside a Server Action.",
    "**Server Actions** (`'use server'`) are async functions callable from forms and client code. They are public POST endpoints, so always validate input and check auth inside them.",
    "**Route Handlers** (`app/api/x/route.ts`) export `GET`, `POST` and so on, using Web `Request`/`Response`. A folder cannot have both `page` and `route`.",
    "v16 renamed `middleware.ts` to **`proxy.ts`** (export `proxy`); it runs on Node.js. Use it for redirects, rewrites and cheap optimistic auth checks, not as the only security layer.",
    "Only `NEXT_PUBLIC_*` env vars reach the browser, and they are **inlined at build time**. Everything else is server-only.",
    "Hydration errors mean server HTML ≠ first client render: `Date.now()`, `Math.random()`, `window` checks, locale formatting, invalid HTML nesting. Fix with `useEffect`, stable data, or `suppressHydrationWarning` for single text nodes."
  ],
  groups: [
    {
      g: "Routing fundamentals",
      items: [
        {
          id: "app-vs-pages", t: "App Router vs Pages Router & file-based routing", level: "basic",
          tldr: "The folder tree under `app/` is your URL tree; the App Router is built on React Server Components.",
          points: [
            "Next.js is a React framework that adds **routing, server rendering, data fetching, bundling and optimisation** on top of React.",
            "**App Router** lives in `app/`. Folders are URL segments, and `page.tsx` makes a segment public. It supports layouts, streaming, Server Components and Server Actions.",
            "**Pages Router** lives in `pages/`. Each file is a route (`pages/about.tsx` → `/about`). Data comes from `getStaticProps`, `getStaticPaths` and `getServerSideProps`; API routes live in `pages/api`.",
            "Both routers can live in one project during migration, but a given URL must belong to only one of them; a clash is a build error.",
            "Because only `page` and `route` files are routable, you can **colocate** components, tests and styles inside `app/` safely. Prefix a folder with `_` to mark it private.",
            "Navigation uses `<Link>` (client-side transitions with prefetching) and `useRouter()` from `next/navigation` in the App Router (`next/router` is Pages-only)."
          ],
          table: {
            title: "App Router vs Pages Router",
            head: ["Concern", "App Router (app/)", "Pages Router (pages/)"],
            rows: [
              ["Default component", "Server Component", "Client component (rendered on server too)"],
              ["Data fetching", "`async` components + `fetch` / DB calls", "`getStaticProps`, `getServerSideProps`"],
              ["Layouts", "Nested `layout.tsx`, persist on navigation", "Single `_app.tsx` + manual patterns"],
              ["Loading / errors", "`loading.tsx`, `error.tsx` per segment", "Custom code, `_error.tsx`"],
              ["Mutations", "Server Actions", "API routes + client fetch"],
              ["API endpoints", "`route.ts` Route Handlers", "`pages/api/*.ts`"],
              ["Streaming", "Built in (Suspense)", "Limited"],
              ["Router hook", "`next/navigation`", "`next/router`"]
            ]
          },
          code: {
            title: "Folder tree → URLs",
            lang: "text",
            src: `app/
├── layout.tsx            root layout (must render <html> and <body>)
├── page.tsx              /
├── about/page.tsx        /about
├── blog/
│   ├── page.tsx          /blog
│   ├── [slug]/page.tsx   /blog/:slug
│   └── _lib/format.ts    private, never a route
├── (marketing)/
│   └── pricing/page.tsx  /pricing   (group name not in URL)
└── api/
    └── health/route.ts   /api/health (Route Handler)`
          },
          tips: [
            "The root `app/layout.tsx` is required and must include `<html>` and `<body>` tags.",
            "Importing `useRouter` from `next/router` inside the App Router is a classic mistake; use `next/navigation`."
          ],
          qa: [
            ["What is the difference between the App Router and the Pages Router?", "Both are file-system routers. The **App Router** (`app/`) is built on React Server Components: components run on the server by default, layouts nest and persist, loading and error UI are file conventions, data is fetched with plain `async/await`, and mutations use Server Actions.\nThe **Pages Router** (`pages/`) treats every file as a page that is a client component, and fetches data through special exports like `getServerSideProps`. New projects should use the App Router; the Pages Router is still supported for existing apps."],
            ["How does file-based routing work in the App Router?", "Each **folder** is a URL segment, and a segment becomes reachable only when it contains `page.tsx` (UI) or `route.ts` (API). Nested folders give nested URLs, and special files in each folder (layout, loading, error) wrap that segment. Everything else in the folder is private, so you can colocate code."],
            ["Can you use both routers in one app?", "Yes, it is the recommended **incremental migration** path. You move routes one by one from `pages/` to `app/`. The same path must not exist in both. Note that navigating between the two routers is a full page load, not a soft navigation."]
          ]
        },
        {
          id: "special-files", t: "Layouts, templates, loading, error & not-found", level: "basic",
          tldr: "Special files in each segment build a fixed tree of layouts, boundaries and the page.",
          points: [
            "`layout.tsx` wraps a segment and its children. It **persists across navigations**, keeps state and does not re-render when you move between sibling pages.",
            "`template.tsx` is like a layout but **remounts** on every navigation (new key). Use it for enter animations or per-page effects such as logging page views.",
            "`loading.tsx` becomes a `<Suspense>` fallback around the page. It shows instantly during navigation and enables streaming.",
            "`error.tsx` is a React **error boundary** and must be a Client Component. It receives `error` and a `reset()` function to re-render the segment (v16.2 also added an `unstable_retry` prop that re-fetches). It does not catch errors in the layout of the same segment.",
            "`global-error.tsx` catches errors in the root layout and must render its own `<html>` and `<body>`.",
            "`not-found.tsx` renders when you call `notFound()` or a URL matches nothing. `default.tsx` is the fallback for parallel-route slots."
          ],
          code: {
            title: "app/dashboard/: layout, loading and error",
            lang: "tsx",
            src: `// app/dashboard/layout.tsx — persists while you move between dashboard pages
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <section>
      <Sidebar />
      <main>{children}</main>
    </section>
  )
}

// app/dashboard/loading.tsx — instant fallback while page.tsx streams
export default function Loading() {
  return <p>Loading dashboard…</p>
}

// app/dashboard/error.tsx — must be a Client Component
'use client'
export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div>
      <p>Something went wrong: {error.message}</p>
      <button onClick={() => reset()}>Try again</button>
    </div>
  )
}

// app/dashboard/[id]/page.tsx
import { notFound } from 'next/navigation'
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const item = await getItem(id)
  if (!item) notFound()          // renders the nearest not-found.tsx
  return <h1>{item.title}</h1>
}`
          },
          tips: [
            "An `error.tsx` does **not** catch errors thrown by the `layout.tsx` in the same folder, because the boundary sits inside that layout. Put it one level up.",
            "In production, the `error.message` from a Server Component is replaced by a generic message plus a `digest` so secrets do not leak to the browser.",
            "Layouts do not receive `searchParams`, because they do not re-render on navigation. Read search params in the page or with `useSearchParams` in a Client Component."
          ],
          qa: [
            ["What is the difference between `layout.tsx` and `template.tsx`?", "A **layout** keeps its instance across navigations, so its state, effects and DOM stay alive. A **template** gets a new key on every navigation, so it remounts: state resets and effects run again. Use layouts by default and templates only when you need that reset, for example page-enter animations."],
            ["How does `loading.tsx` work?", "Next.js wraps the segment's `page` (and its children) in a **React Suspense boundary** and uses `loading.tsx` as the fallback. The layout renders immediately, the fallback shows, and the page content streams in when ready. Navigation also feels instant because the loading state can be prefetched."],
            ["Why must `error.tsx` be a Client Component?", "Because it is a React **error boundary**, and error boundaries need client-side state and lifecycle to catch errors and offer a retry. It catches errors from its segment's children, both on the server render and in the browser."],
            ["How do you show a 404 for a missing record?", "Call **`notFound()`** from `next/navigation` inside the page or a data function. It throws a special error that Next.js catches and renders the closest `not-found.tsx`, with a 404 status when the response has not started streaming yet."]
          ],
          hood: {
            impl: "For each segment Next.js builds a fixed component tree, so the special files always nest in the same order.",
            diagram: `<Layout>
  <Template>
    <ErrorBoundary fallback={<Error/>}>
      <Suspense fallback={<Loading/>}>
        <ErrorBoundary fallback={<NotFound/>}>
          <Page/>            (or the child segment's tree)
        </ErrorBoundary>
      </Suspense>
    </ErrorBoundary>
  </Template>
</Layout>`,
            points: [
              "Child segments are nested inside the parent's tree, so a parent's error or loading boundary also covers deeper segments that do not define their own.",
              "Because the layout sits **outside** the error boundary of its own segment, layout errors bubble to the parent segment's `error.tsx`.",
              "On navigation, only segments below the shared layout re-render; this is called **partial rendering**."
            ]
          }
        },
        {
          id: "dynamic-routes", t: "Dynamic, catch-all routes & route groups", level: "basic",
          tldr: "Square brackets capture URL parts; parentheses group folders without touching the URL.",
          points: [
            "`app/blog/[slug]/page.tsx` matches `/blog/hello` with `params = { slug: 'hello' }`.",
            "`[...slug]` is a **catch-all**: `/shop/a/b` gives `{ slug: ['a','b'] }` and `/shop` does not match. `[[...slug]]` is **optional** and also matches `/shop`.",
            "In v15+ `params` and `searchParams` are **Promises**: `const { slug } = await params`. In Client Components use React's `use(params)` or the `useParams()` hook.",
            "`generateStaticParams()` returns the param values to **prerender at build time**. `export const dynamicParams = false` makes other values 404 (previous model).",
            "**Route groups** `(name)` let you share a layout between some routes, split the app into sections, or create **multiple root layouts**, without adding to the URL.",
            "Two groups must not resolve to the same URL (`(a)/about` and `(b)/about` is an error)."
          ],
          table: {
            title: "Segment patterns",
            head: ["Folder", "Matches", "params"],
            rows: [
              ["`[id]`", "`/p/1`", "`{ id: '1' }`"],
              ["`[...slug]`", "`/p/a/b` (not `/p`)", "`{ slug: ['a','b'] }`"],
              ["`[[...slug]]`", "`/p` and `/p/a/b`", "`{}` or `{ slug: ['a','b'] }`"],
              ["`(group)`", "nothing, URL unchanged", "none"],
              ["`_private`", "never routable", "none"]
            ]
          },
          code: [
            {
              title: "Dynamic page with static params",
              lang: "tsx",
              src: `// app/blog/[slug]/page.tsx
export async function generateStaticParams() {
  const posts = await getPosts()
  return posts.map((p) => ({ slug: p.slug }))   // prerendered at build
}

export default async function Post({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ ref?: string }>
}) {
  const { slug } = await params
  const { ref } = await searchParams
  const post = await getPost(slug)
  return <article><h1>{post.title}</h1>{ref && <small>via {ref}</small>}</article>
}`
            },
            {
              title: "How segment matching behaves (runnable model)",
              src: `type Params = Record<string, string | string[]>;

// Match a URL path against an App Router folder pattern.
function match(pattern: string, path: string): Params | null {
  const pat = pattern.split('/').filter(Boolean);
  const seg = path.split('/').filter(Boolean);
  const params: Params = {};
  for (let i = 0; i < pat.length; i++) {
    const p = pat[i];
    if (p.startsWith('[[...') || p.startsWith('[...')) {
      const optional = p.startsWith('[[');
      const name = p.replace(/[[\\].]/g, '');
      const rest = seg.slice(i);
      if (!optional && rest.length === 0) return null; // [...x] needs 1+
      if (rest.length) params[name] = rest;
      return params;
    }
    if (i >= seg.length) return null;
    if (p.startsWith('[')) params[p.slice(1, -1)] = seg[i];
    else if (p !== seg[i]) return null;
  }
  return pat.length === seg.length ? params : null;
}

console.log(match('/blog/[slug]', '/blog/hello'));
console.log(match('/shop/[...slug]', '/shop/a/b'));
console.log(match('/shop/[...slug]', '/shop'));
console.log(match('/docs/[[...slug]]', '/docs'));
console.log(match('/docs/[[...slug]]', '/docs/x/y'));
console.log(match('/blog/[slug]', '/blog/a/b'));`,
              out: `{ slug: 'hello' }
{ slug: [ 'a', 'b' ] }
null
{}
{ slug: [ 'x', 'y' ] }
null`
            }
          ],
          tips: [
            "Static segments win over dynamic ones: `app/blog/new/page.tsx` handles `/blog/new` even though `[slug]` exists.",
            "Forgetting `await params` in v16 is a type and runtime error; the sync access shim from v15 was removed."
          ],
          qa: [
            ["Difference between `[...slug]` and `[[...slug]]`?", "`[...slug]` is a **catch-all** and needs at least one segment, so `/docs` alone does not match. `[[...slug]]` is an **optional catch-all**: it also matches the bare `/docs`, where `slug` is undefined. Both give an array of segments."],
            ["What are route groups used for?", "A folder in parentheses, like `(shop)`, is **left out of the URL**. You use it to organise code by team or feature, to give only some routes a shared layout, or to have several root layouts (for example a marketing site and an app with different `<html>` shells)."],
            ["What does `generateStaticParams` do?", "It runs at **build time** and returns the list of params to prerender for a dynamic route, replacing `getStaticPaths`. Params not in the list can still render on demand (and then be cached) unless you disable that."],
            ["Why are `params` and `searchParams` Promises since v15?", "So Next.js can prerender as much of the page as possible and only wait for request data where it is actually used. Making them async marks the exact point where the render depends on the request, which is what **streaming and PPR** need."]
          ]
        },
        {
          id: "parallel-intercepting", t: "Parallel & intercepting routes", level: "adv",
          tldr: "Slots (`@name`) render several pages in one layout; `(.)` folders show another route in the current context, like a modal.",
          points: [
            "**Parallel routes**: a folder named `@team` is a **slot**. It is passed to the parent layout as a prop (`team`) next to `children`. Slots are not URL segments.",
            "Each slot can have its own `loading` and `error` files, so dashboard panels stream and fail independently.",
            "On a hard reload, Next.js cannot know the slot's state for an unmatched URL, so it renders `default.tsx`. Since v16 every slot **must** have a `default.tsx` or the build fails.",
            "**Intercepting routes** load a route from another part of the app inside the current layout during client navigation. `(.)` = same level, `(..)` = one level up, `(..)(..)` = two levels, `(...)` = from `app` root. Levels are route segments, not folders.",
            "The classic use is a **modal**: clicking a photo in a feed opens `/photo/1` in a modal (intercepted), while a refresh or shared link opens the full photo page.",
            "Use parallel routes for conditional UI too, for example showing `@admin` or `@user` based on role in the layout."
          ],
          code: {
            title: "Photo modal with parallel + intercepting routes",
            lang: "text",
            src: `app/
├── layout.tsx            receives { children, modal }
├── page.tsx              feed with <Link href="/photo/1">
├── photo/[id]/page.tsx   full page (hard load / shared link)
└── @modal/
    ├── default.tsx       return null  (no modal)
    └── (.)photo/[id]/
        └── page.tsx      same photo rendered inside <Modal>

// app/layout.tsx
export default function RootLayout({ children, modal }) {
  return <html><body>{children}{modal}</body></html>
}
// close the modal on the client with router.back()`
          },
          tips: [
            "Intercepting only happens on **soft navigation**. A full reload of `/photo/1` always shows the real page.",
            "`children` is an implicit slot too, so it may also need an `app/default.tsx` in some layouts."
          ],
          qa: [
            ["What are parallel routes and when would you use them?", "They let one layout render **several independent pages at once** through named slots (`@analytics`, `@team`). Each slot has its own loading and error states and its own navigation. Use them for dashboards, split views, or role-based sections."],
            ["How do intercepting routes enable a shareable modal?", "During client navigation from the feed, the `(.)photo/[id]` route **intercepts** `/photo/1` and renders it in the `@modal` slot over the current page, while the URL updates. Refreshing or opening the link directly skips interception and renders `photo/[id]/page.tsx` as a full page. So the modal is deep-linkable and the back button closes it."],
            ["Why is `default.tsx` needed for slots?", "On a **hard navigation** Next.js renders each slot from the URL. If a slot has no matching segment for that URL, it needs a fallback; that is `default.tsx`. Without it older versions showed a 404, and since v16 the build fails, so you return `null` or call `notFound()` explicitly."]
          ]
        }
      ]
    },
    {
      g: "Components & rendering",
      items: [
        {
          id: "server-client", t: "Server Components vs Client Components", level: "basic",
          tldr: "Server Components render only on the server and ship no JS; Client Components add interactivity and are hydrated in the browser.",
          points: [
            "In `app/`, every component is a **Server Component** by default. It can be `async`, read the DB or file system directly, use secrets, and its code is never sent to the browser.",
            "A **Client Component** starts with `'use client'`. It can use state, effects, event handlers, browser APIs and context. It is still **prerendered to HTML on the server**, then hydrated.",
            "Server Components cannot use `useState`, `useEffect`, `onClick` or browser APIs. Client Components cannot be `async` or read server secrets.",
            "The server sends an **RSC payload**: a compact description of the rendered Server Component tree, with placeholders and JS references for Client Components.",
            "Keep Client Components **small and at the leaves** (a like button, a search box) so most of the page stays server-only and the bundle stays small."
          ],
          table: {
            title: "When to use which",
            head: ["Need", "Server", "Client"],
            rows: [
              ["Fetch data close to the source / use secrets", "Yes", "No"],
              ["Reduce JS sent to browser", "Yes", "No"],
              ["`useState`, `useEffect`, `useReducer`", "No", "Yes"],
              ["Event handlers (`onClick`, `onChange`)", "No", "Yes"],
              ["Browser APIs (`window`, `localStorage`)", "No", "Yes"],
              ["React context provider / consumer", "No", "Yes"],
              ["`async` component with `await`", "Yes", "No"]
            ]
          },
          code: {
            title: "Server page with a small client island",
            lang: "tsx",
            src: `// app/products/[id]/page.tsx — Server Component (default)
import { db } from '@/lib/db'
import AddToCart from './add-to-cart'

export default async function Product({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const product = await db.product.findUnique({ where: { id } }) // runs on server only
  return (
    <div>
      <h1>{product.name}</h1>
      <p>{product.description}</p>
      <AddToCart productId={product.id} />   {/* serializable prop */}
    </div>
  )
}

// app/products/[id]/add-to-cart.tsx — Client Component
'use client'
import { useState } from 'react'

export default function AddToCart({ productId }: { productId: string }) {
  const [qty, setQty] = useState(1)
  return <button onClick={() => setQty(qty + 1)}>Add {qty} × {productId}</button>
}`
          },
          tips: [
            "\"Client Component\" does not mean \"client-side rendered only\". It still renders to HTML on the server for the first load.",
            "Use the `server-only` package in modules with secrets; importing them from a Client Component then fails at build time."
          ],
          qa: [
            ["What is the difference between Server and Client Components?", "**Server Components** run only on the server, can be async, can access databases and secrets, and send zero JavaScript for themselves. **Client Components** (`'use client'`) are prerendered on the server and then **hydrated** in the browser so they can use state, effects and events.\nThe rule of thumb: server by default, client only where you need interactivity or browser APIs."],
            ["Are Client Components rendered on the server?", "Yes. On the first request they are **prerendered to HTML** on the server along with Server Components, so the user sees content fast. Then React hydrates them in the browser. On later client navigations they render in the browser using the RSC payload."],
            ["What are the benefits of Server Components?", "**Smaller bundles** (their code and dependencies never ship), **direct data access** without an API layer, **security** (tokens stay on the server), better **first paint** and SEO, and the ability to stream parts of the page."],
            ["What is the RSC payload?", "A compact, streamable format that describes the rendered Server Component tree: the HTML-like output, **placeholders for Client Components** with references to their JS files, and the serialized props passed to them. React uses it to build the DOM on the client and to update the page on navigation without a full reload."]
          ],
          hood: {
            impl: "A request renders Server Components into an RSC payload, which is turned into HTML for the first load and reused for client navigations.",
            diagram: `   Server                                       Browser
┌───────────────────────┐   HTML (fast paint)   ┌───────────────────────┐
│ Server Components run │ ────────────────────► │ Show non-interactive  │
│ → RSC payload         │                       │ HTML immediately      │
│ Client Components     │   RSC payload + JS    ├───────────────────────┤
│ prerendered to HTML   │ ────────────────────► │ Reconcile tree, then  │
└───────────────────────┘                       │ hydrate client parts  │
                                                └───────────────────────┘
Later <Link> navigation: fetch only the RSC payload, no full HTML reload`,
            points: [
              "The payload holds **references** like \"module X, export Y\" for Client Components, so the browser downloads only the client chunks that the page actually uses.",
              "Because Server Components have no client code, they never hydrate. Only client islands pay the hydration cost.",
              "The payload is streamable, so Suspense boundaries can resolve out of order and be patched into place."
            ]
          }
        },
        {
          id: "client-boundary", t: "The 'use client' boundary rules", level: "mid",
          tldr: "`'use client'` marks an entry point into the client bundle; everything it imports becomes client code too.",
          points: [
            "`'use client'` goes at the **top of a file**, before imports. It marks a **boundary**: that module and all modules it imports are bundled for the client.",
            "You only need it on the **entry** file. Children imported by a client file are already client code.",
            "A Client Component **cannot import** a Server Component. Instead, pass Server Components as `children` or other props (the **donut** or slot pattern).",
            "Props from server to client must be **serializable**: primitives, plain objects, arrays, Date, Map, Set, Promises, JSX, and Server Actions. Plain functions and class instances are not allowed.",
            "Context providers must be Client Components. Wrap them in a small `providers.tsx` with `'use client'` and render it in the root layout around `children`.",
            "Third-party components that use hooks but lack `'use client'` need a tiny wrapper file that re-exports them with the directive."
          ],
          code: [
            {
              title: "Donut pattern: server content inside a client wrapper",
              lang: "tsx",
              src: `// app/ui/modal.tsx
'use client'
import { useState } from 'react'

export default function Modal({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)}>Open</button>
      {open && <div role="dialog">{children}</div>}
    </>
  )
}

// app/page.tsx — Server Component
import Modal from './ui/modal'
import Cart from './ui/cart'          // Server Component (async, reads DB)

export default function Page() {
  return (
    <Modal>
      <Cart />                        {/* rendered on server, passed as children */}
    </Modal>
  )
}`
            },
            {
              title: "Providers and third-party wrappers",
              lang: "tsx",
              src: `// app/providers.tsx
'use client'
import { ThemeProvider } from 'some-theme-lib'
export default function Providers({ children }: { children: React.ReactNode }) {
  return <ThemeProvider>{children}</ThemeProvider>
}

// app/layout.tsx (server) — children stay Server Components
import Providers from './providers'
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body><Providers>{children}</Providers></body></html>
}`
            }
          ],
          tips: [
            "Putting `'use client'` in the root layout turns the **whole app** into client code. Push the boundary down to the smallest interactive piece.",
            "Passing an `onClick` function from a Server Component to a Client Component fails: functions are not serializable. Pass a Server Action instead, or move the handler into the client file.",
            "`'use client'` is not the opposite of `'use server'`. `'use server'` marks Server Actions, not Server Components."
          ],
          qa: [
            ["Can a Client Component render a Server Component?", "It cannot **import** one, because everything imported into a client file becomes client code. But it can **render** one that is passed in as `children` or another prop. The server renders that component first and sends the result in the RSC payload, so it stays a Server Component."],
            ["What can you pass as props from a Server to a Client Component?", "Only **serializable** values: strings, numbers, booleans, null/undefined, plain objects and arrays, Date, Map, Set, typed arrays, Promises (read with `use`), JSX elements, and Server Actions. You cannot pass regular functions, class instances or symbols."],
            ["Where should you put `'use client'`?", "As **low in the tree as possible**, on the file that actually needs state, effects or events. The higher it is, the more code ships to the browser and the fewer components can fetch data on the server."],
            ["Difference between `'use client'` and `'use server'`?", "`'use client'` marks a **module boundary**: this file and its imports run in the browser (after server prerender). `'use server'` marks **Server Actions**: async functions that run on the server but can be called from the client through an RPC-style POST. Server Components need no directive at all."]
          ]
        },
        {
          id: "rendering-strategies", t: "Rendering strategies: CSR, SSR, SSG, ISR", level: "mid",
          tldr: "Choose when HTML is produced: in the browser, per request, at build time, or at build time with background refresh.",
          points: [
            "**CSR** (client-side rendering): the server sends a shell and JS renders content in the browser. In Next.js this means data fetched in a Client Component (with `useEffect`, SWR or TanStack Query).",
            "**SSR** (dynamic rendering): HTML is generated **per request**. Triggered by runtime data such as `cookies()`, `headers()`, `searchParams`, or uncached data.",
            "**SSG** (static rendering): HTML is generated **at build time** and served from a CDN. This is the default when a route uses no request data.",
            "**ISR**: static pages that regenerate in the background after a time (`revalidate`) or on demand (`revalidatePath` / `revalidateTag`). Users get the cached page while the new one builds (**stale-while-revalidate**).",
            "In the App Router you do not pick a mode per page. Next.js decides **per route** (or per component with PPR) based on the data and APIs you use.",
            "Pages Router equivalents: `getStaticProps` (SSG), `getStaticProps` + `revalidate` (ISR), `getServerSideProps` (SSR)."
          ],
          table: {
            title: "Rendering strategies compared",
            head: ["Strategy", "HTML built", "Freshness", "TTFB / speed", "Typical use", "How in App Router"],
            rows: [
              ["CSR", "In the browser", "Live", "Fast shell, slow content, weak SEO", "Dashboards behind login, highly interactive widgets", "Fetch in a Client Component"],
              ["SSR", "Every request", "Always fresh", "Slower TTFB (server work per hit)", "Personalised pages, search results", "Use `cookies()`, `headers()`, `searchParams`, uncached data"],
              ["SSG", "At build", "Stale until rebuild", "Fastest (CDN)", "Docs, marketing, blog", "No request data; `generateStaticParams`"],
              ["ISR", "Build + background regen", "Fresh within N seconds or on demand", "CDN speed", "Product pages, news, CMS content", "`revalidate`, `cacheLife`, `revalidateTag`"],
              ["Streaming", "Per request, in chunks", "Fresh", "Fast first byte, content fills in", "Pages with slow sections", "`loading.tsx`, `<Suspense>`"],
              ["PPR", "Static shell at build + dynamic holes per request", "Mixed", "CDN shell + streamed parts", "E-commerce page with cart / user info", "`cacheComponents: true` + Suspense"]
            ]
          },
          code: [
            {
              title: "ISR is stale-while-revalidate (runnable model)",
              src: `// Stale-while-revalidate, the idea behind ISR (revalidate = 60s).
type Entry = { html: string; builtAt: number };
let version = 1;
const render = (): string => 'v' + version;
let cache: Entry = { html: render(), builtAt: 0 };   // built at deploy

function request(now: number): string {
  const served = cache.html;                  // always answer from cache
  if (now - cache.builtAt > 60) {
    cache = { html: render(), builtAt: now }; // regenerate in background
  }
  return served;
}

version = 2;                                  // CMS content changes
console.log(request(30));   // fresh, still v1
console.log(request(90));   // stale: serve v1, trigger rebuild
console.log(request(95));   // new page`,
              out: `v1
v1
v2`
            },
            {
              title: "Same ideas in the Pages Router",
              lang: "tsx",
              src: `// pages/posts/[id].tsx
export async function getStaticPaths() {
  return { paths: [{ params: { id: '1' } }], fallback: 'blocking' }
}
export async function getStaticProps({ params }) {
  const post = await getPost(params.id)
  return { props: { post }, revalidate: 60 }   // ISR
}

// pages/account.tsx
export async function getServerSideProps({ req }) {   // SSR on every request
  return { props: { user: await getUser(req.cookies.session) } }
}`
            }
          ],
          tips: [
            "The first visitor after the revalidate window still gets the **old** page; the next one gets the new page. That surprises people in interviews.",
            "One call to `cookies()` high in a layout (without Suspense, in the previous model) makes the **whole route** dynamic."
          ],
          qa: [
            ["Explain SSR vs SSG vs ISR.", "**SSG** builds HTML once at build time; it is the fastest but only as fresh as the last build. **SSR** builds HTML on every request, so it is always fresh and can be personalised, but costs server time per hit. **ISR** is SSG with refresh: pages are served from cache and regenerated in the background after a time window or when you call `revalidatePath`/`revalidateTag`."],
            ["How does Next.js decide if a route is static or dynamic?", "At build time it tries to **prerender** the route. If rendering touches request-time data (cookies, headers, searchParams, `connection()`) or uncached data, that part must be rendered per request. In the previous model the whole route becomes dynamic; with Cache Components only the part inside the nearest `<Suspense>` becomes dynamic."],
            ["A product page must be fast and show live stock. What do you do?", "Make the product details **static or cached** (`'use cache'` with `cacheLife('hours')` and a `product-<id>` tag, revalidated from the CMS webhook), and render the stock widget as a **dynamic hole** inside `<Suspense>` (or fetch it client-side). That is exactly the PPR model: CDN-fast shell plus a small fresh part."]
          ]
        },
        {
          id: "streaming-ppr", t: "Streaming, Suspense & Partial Prerendering", level: "adv",
          tldr: "Streaming sends HTML in chunks as Suspense boundaries resolve; PPR serves a static shell instantly and streams the dynamic holes.",
          points: [
            "**Streaming** splits the response into chunks. The shell and fallbacks are sent first; each `<Suspense>` boundary is sent when its data is ready, with a small inline script that swaps it in.",
            "This improves **TTFB and FCP**: slow data no longer blocks the whole page. Boundaries can also hydrate independently (selective hydration).",
            "`loading.tsx` is a route-level Suspense boundary. Use `<Suspense>` inside the page for finer control.",
            "**Partial Prerendering (PPR)** combines static and dynamic in one route. At build time Next.js prerenders everything it can into a **static shell**, including Suspense fallbacks; at request time only the dynamic parts render and stream in.",
            "In v16, PPR ships as **Cache Components** (`cacheComponents: true`). The old `experimental.ppr` flag and `experimental_ppr` export were removed.",
            "With Cache Components, code that reads runtime data or uncached data must be inside `<Suspense>`, or marked with `'use cache'`; otherwise dev shows a \"blocking route\" error."
          ],
          code: {
            title: "Static shell + cached part + streamed dynamic part",
            lang: "tsx",
            src: `// next.config.ts
import type { NextConfig } from 'next'
const nextConfig: NextConfig = { cacheComponents: true }
export default nextConfig

// app/product/[id]/page.tsx
import { Suspense } from 'react'
import { cookies } from 'next/headers'
import { cacheLife, cacheTag } from 'next/cache'

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <>
      <Header />                                   {/* static */}
      <Suspense fallback={<p>Loading product…</p>}>
        <ProductInfo params={params} />           {/* cached */}
      </Suspense>
      <Suspense fallback={<p>Loading cart…</p>}>
        <CartBadge />                             {/* per request */}
      </Suspense>
    </>
  )
}

async function ProductInfo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const product = await getProduct(id)
  return <h1>{product.name}</h1>
}

async function getProduct(id: string) {
  'use cache'
  cacheLife('hours')
  cacheTag('product-' + id)
  return db.product.find(id)
}

async function CartBadge() {
  const session = (await cookies()).get('session')?.value
  return <span>{await countCartItems(session)}</span>
}`
          },
          tips: [
            "`<Suspense>` itself does not make anything dynamic. A component wrapped in Suspense that only does sync work still ends up in the static shell.",
            "Response status and headers are sent with the first chunk. After streaming starts, `notFound()` or `redirect()` cannot change the status code (Next.js injects a meta tag instead)."
          ],
          qa: [
            ["What is streaming and why does it help?", "Streaming sends the HTML **progressively**. The server flushes the layout and Suspense fallbacks immediately, then sends each boundary's content as its data resolves. Users see something fast, slow queries do not block fast ones, and React can hydrate parts independently."],
            ["What is Partial Prerendering?", "PPR lets **one route be both static and dynamic**. Everything that does not depend on the request is prerendered at build time into a static shell (served from the CDN), with Suspense fallbacks marking dynamic holes. On request, the shell is sent immediately and the holes are rendered on the server and streamed into the same response."],
            ["How does PPR relate to Cache Components in Next.js 16?", "Cache Components is the **programming model that delivers PPR**. You enable `cacheComponents: true`; then everything is dynamic by default, you mark cacheable parts with `'use cache'`, and you wrap runtime data in `<Suspense>`. Next.js builds the static shell from static and cached parts, and the experimental PPR flags were removed."],
            ["Why can't a streamed page return a 404 status after it started?", "HTTP sends the **status line and headers first**. Once the first chunk is flushed with 200, the status cannot change. Next.js still renders the not-found UI and adds a `noindex` meta tag so search engines do not index it. To get a real 404, call `notFound()` before any streaming starts, for example before the first Suspense boundary."]
          ],
          hood: {
            impl: "PPR splits one response into a prebuilt shell from the cache and dynamic chunks rendered on demand.",
            diagram: `Build time                      Request time
┌──────────────────────────┐    ┌───────────────────────────────┐
│ Header      (static)     │    │ 1. Send shell from CDN cache  │
│ ProductInfo ('use cache')│ ─► │ 2. Render only the holes      │
│ [ fallback: cart … ]     │    │ 3. Stream each hole as ready  │
└──────────────────────────┘    └───────────────────────────────┘
Browser:  shell ──► <template id=B:1> replaced when chunk arrives`,
            points: [
              "Dynamic work starts in parallel with sending the shell, so total time is about the slowest hole, not the sum.",
              "Each resolved boundary arrives as hidden HTML plus a tiny script that moves it into place; no full client render is needed.",
              "Holes are created by awaiting runtime APIs (`cookies`, `headers`, `searchParams`, `connection()`) or uncached I/O under a Suspense boundary."
            ]
          }
        }
      ]
    },
    {
      g: "Data, caching & mutations",
      items: [
        {
          id: "data-fetching", t: "Data fetching patterns", level: "mid",
          tldr: "Fetch on the server in async components, start requests in parallel, and pass promises down when it helps streaming.",
          points: [
            "In Server Components, just `await` your data: `fetch`, an ORM, or a DB client. No `useEffect` and no API route needed.",
            "**Sequential vs parallel**: awaiting one call after another creates a **waterfall**. Start independent requests first and `await Promise.all([...])`.",
            "The same `fetch` (same URL and options) is **memoized** within one render pass, so a layout and a page can both call `getUser()` without double requests. For non-fetch calls, wrap them in React `cache()`.",
            "You can pass a **promise** from a Server Component to a Client Component and read it with React's `use()` inside `<Suspense>`; the data streams in.",
            "Client-side fetching (SWR, TanStack Query) is still right for polling, infinite scroll or user-triggered queries.",
            "Do not call your own Route Handlers from Server Components; call the underlying function directly. The HTTP hop is wasted work and fails at build time."
          ],
          code: [
            {
              title: "Avoid waterfalls",
              lang: "tsx",
              src: `// Waterfall: ~ t(user) + t(orders)
const user = await getUser(id)
const orders = await getOrders(id)

// Parallel: ~ max(t(user), t(orders))
const [user2, orders2] = await Promise.all([getUser(id), getOrders(id)])`
            },
            {
              title: "Dedupe non-fetch calls and stream a promise to the client",
              lang: "tsx",
              src: `// lib/data.ts
import { cache } from 'react'
import 'server-only'
export const getUser = cache(async (id: string) => db.user.find(id)) // once per request

// app/page.tsx (server)
import { Suspense } from 'react'
import Comments from './comments'
export default function Page() {
  const commentsPromise = getComments()            // not awaited
  return (
    <Suspense fallback={<p>Loading comments…</p>}>
      <Comments commentsPromise={commentsPromise} />
    </Suspense>
  )
}

// app/comments.tsx
'use client'
import { use } from 'react'
export default function Comments({ commentsPromise }: { commentsPromise: Promise<string[]> }) {
  const comments = use(commentsPromise)
  return <ul>{comments.map((c) => <li key={c}>{c}</li>)}</ul>
}`
            }
          ],
          tips: [
            "Request **memoization** (per render) and the **Data Cache** (across requests) are different. Memoization never survives the request.",
            "`fetch` memoization only applies to `GET` requests in the React render tree, not in Route Handlers."
          ],
          qa: [
            ["How do you fetch data in the App Router?", "Make the Server Component `async` and **await the data directly**: `fetch`, Prisma, Drizzle, or any server SDK. Caching is controlled separately (fetch options or `'use cache'`). For interactive client-side data, use SWR or TanStack Query in a Client Component."],
            ["What is a request waterfall and how do you avoid it?", "A waterfall is when request B only **starts after** request A finishes even though it does not depend on A. Fix it by starting both and awaiting `Promise.all`, by preloading, or by splitting the UI into Suspense boundaries so each part fetches its own data in parallel."],
            ["Two components need the same user data. Will it be fetched twice?", "No, if done right. Identical `fetch` calls are **memoized** for the duration of one server render. For DB or SDK calls, wrap the function in React `cache()` to get the same per-request deduplication. This lets you fetch where you need the data instead of prop-drilling."],
            ["Should a Server Component call `/api/...` Route Handlers?", "No. Both run on the server, so it adds an **extra HTTP round trip**, needs an absolute URL, and fails during the build when the server is not running. Import and call the data function directly. Route Handlers are for external clients, webhooks and client-side code."]
          ]
        },
        {
          id: "caching", t: "Caching layers & revalidation (v14 → v15 → v16)", level: "mid",
          tldr: "Next.js 15 made caching opt-in; Next.js 16 adds the explicit Cache Components model. Revalidate by time, path or tag.",
          points: [
            "Layers to know: **request memoization** (one render), **Data Cache** (fetch results across requests), **Full Route Cache** (prerendered HTML + RSC payload), and the client **Router Cache** (RSC payloads in the browser).",
            "**v15 changes**: `fetch` is **no longer cached by default** (no-store unless you opt in), `GET` Route Handlers are not cached by default, and the Router Cache uses `staleTime` 0 for pages (layouts and back/forward still reuse cache).",
            "Previous model opt-ins: `fetch(url, { cache: 'force-cache' })`, `{ next: { revalidate: 3600 } }`, `{ next: { tags: ['posts'] } }`, `unstable_cache` for non-fetch, and segment config `export const revalidate = 60` / `dynamic = 'force-static'`.",
            "On-demand: `revalidatePath('/blog')` clears a route; `revalidateTag('posts', 'max')` marks tagged data stale (v16 requires the second `cacheLife` profile argument; the one-arg form is deprecated).",
            "v16 adds **`updateTag(tag)`** (Server Actions only, expire and read fresh data in the same request: read-your-writes) and **`refresh()`** (Server Actions only, re-render uncached data without touching the cache).",
            "Client side, `router.refresh()` re-fetches the current route's RSC payload without losing client state."
          ],
          table: {
            title: "Default caching across versions",
            head: ["Thing", "Next 14", "Next 15", "Next 16 + cacheComponents"],
            rows: [
              ["`fetch()` with no options", "Cached (force-cache)", "Not cached", "Not cached; use `'use cache'`"],
              ["`GET` Route Handler", "Static by default", "Dynamic by default", "Prerendered like pages unless it uses runtime/uncached data"],
              ["Router Cache for pages", "30s dynamic / 5 min static", "staleTime 0 for pages", "Driven by `cacheLife` stale time"],
              ["Non-fetch (DB) caching", "`unstable_cache`", "`unstable_cache`", "`'use cache'` + `cacheLife` + `cacheTag`"],
              ["Tag revalidation", "`revalidateTag(tag)`", "`revalidateTag(tag)`", "`revalidateTag(tag, profile)`, `updateTag(tag)`"]
            ]
          },
          code: [
            {
              title: "Previous model: fetch options and segment config",
              lang: "tsx",
              src: `// Cache forever until revalidated by tag
const posts = await fetch('https://cms.example.com/posts', {
  cache: 'force-cache',
  next: { tags: ['posts'] },
}).then((r) => r.json())

// Time-based (ISR-style) revalidation
const prices = await fetch('https://api.example.com/prices', {
  next: { revalidate: 300 },
}).then((r) => r.json())

// Always fresh
const me = await fetch('https://api.example.com/me', { cache: 'no-store' })

// Route-level defaults (page.tsx / layout.tsx / route.ts)
export const revalidate = 3600            // seconds
export const dynamic = 'force-dynamic'    // or 'force-static' | 'error' | 'auto'`
            },
            {
              title: "Revalidate after a CMS webhook",
              lang: "ts",
              src: `// app/api/revalidate/route.ts
import { revalidateTag, revalidatePath } from 'next/cache'
import type { NextRequest } from 'next/server'

export async function POST(req: NextRequest) {
  if (req.headers.get('x-secret') !== process.env.REVALIDATE_SECRET) {
    return new Response('Unauthorized', { status: 401 })
  }
  const { slug } = await req.json()
  revalidateTag('posts', 'max')          // stale-while-revalidate
  revalidatePath('/blog/' + slug)        // this exact page
  return Response.json({ revalidated: true })
}`
            }
          ],
          tips: [
            "`revalidatePath` and `revalidateTag` take effect on the **next request**; they do not rebuild immediately.",
            "`revalidatePath('/blog', 'layout')` revalidates everything under the layout, not just one page.",
            "With Cache Components, the segment configs `dynamic`, `revalidate` and `fetchCache` are replaced by `'use cache'`, `cacheLife` and Suspense."
          ],
          qa: [
            ["What changed about caching in Next.js 15?", "Caching became **opt-in**. `fetch` requests are not cached by default, `GET` Route Handlers are dynamic by default, and the client Router Cache no longer reuses page segments (staleTime 0), so navigations show fresh page data. You opt in with `cache: 'force-cache'`, `next.revalidate`, or route config. The reason was that the v13–14 implicit caching confused people and served stale data."],
            ["Difference between `revalidatePath` and `revalidateTag`?", "`revalidatePath` invalidates **a route** (a page, or with `'layout'` everything under a layout). `revalidateTag` invalidates **data** tagged with that name, wherever it is used, across all routes. Tags are more precise when the same data appears on many pages, like a product shown in lists and detail pages."],
            ["Difference between `revalidateTag` and `updateTag` in v16?", "`revalidateTag(tag, 'max')` marks data **stale**: the next visitor may still get the old value while it refreshes in the background (SWR). It works in Server Actions and Route Handlers. `updateTag(tag)` is **Server Actions only** and expires the data immediately so the same request reads fresh data. Use it when the user must see their own write, like after editing a profile."],
            ["Name the caching layers in Next.js.", "**Request memoization** dedupes identical fetches during one render. The **Data Cache** stores fetch or `'use cache'` results across requests and deployments until revalidated. The **Full Route Cache** stores prerendered HTML and RSC payloads. The **Router Cache** in the browser keeps visited and prefetched RSC payloads for instant back/forward and navigation."]
          ],
          hood: {
            impl: "A request checks each layer in turn, from the browser down to the data source.",
            diagram: `Browser                 Server                          Origin
┌──────────────┐  miss  ┌──────────────────┐  miss  ┌──────────────┐
│ Router Cache │ ─────► │ Full Route Cache │ ─────► │ Render route │
│ (RSC in mem) │        │ (HTML + RSC)     │        └──────┬───────┘
└──────────────┘        └──────────────────┘               │ fetch / 'use cache'
                                                           ▼
                        ┌──────────────────┐  miss  ┌──────────────┐
                        │ Memo (1 render)  │ ─────► │ Data Cache   │ ─► API/DB
                        └──────────────────┘        └──────────────┘
revalidateTag / revalidatePath → mark Data Cache + Full Route Cache stale`,
            points: [
              "Revalidating data also invalidates any route output built from it, which is why one tag can refresh many pages.",
              "Router Cache invalidation happens when a Server Action calls `revalidatePath`/`revalidateTag`, when you call `router.refresh()`, or on a hard reload.",
              "On serverless hosts the in-memory cache does not survive between instances; durable caching needs a platform cache or a custom cache handler."
            ]
          }
        },
        {
          id: "use-cache", t: "'use cache', cacheLife & cacheTag (Cache Components)", level: "adv",
          tldr: "With `cacheComponents: true`, nothing is cached unless you mark a function, component or file with `'use cache'`.",
          points: [
            "Enable with `cacheComponents: true` in `next.config.ts` (this replaced `experimental.dynamicIO` and the PPR flags).",
            "`'use cache'` can go at the top of a **file** (all exports cached), a **component**, or an **async function**. Cached functions must be `async`.",
            "The **cache key** is built automatically from the build ID, a function ID, and the serialized **arguments and captured closure variables**. Different inputs get separate entries.",
            "`cacheLife('hours')` sets the lifetime. Built-in profiles: `default`, `seconds`, `minutes`, `hours`, `days`, `weeks`, `max`; or custom profiles in config. `cacheTag('posts')` labels the entry for `revalidateTag` / `updateTag`.",
            "Cached scopes **cannot read** `cookies()`, `headers()` or `searchParams`. Read them outside and pass the values in as arguments (they become part of the key).",
            "Arguments and return values must be serializable. `children` and Server Actions can be passed through as long as the cached function does not inspect them."
          ],
          code: {
            title: "Data-level and UI-level caching",
            lang: "tsx",
            src: `import { cacheLife, cacheTag } from 'next/cache'

// Data-level: shared by every page that lists posts
export async function getPosts() {
  'use cache'
  cacheLife('hours')
  cacheTag('posts')
  return db.post.findMany({ orderBy: { createdAt: 'desc' } })
}

// UI-level: the rendered component is cached per category argument
export async function PostList({ category }: { category: string }) {
  'use cache'
  cacheLife('days')
  cacheTag('posts', 'category-' + category)
  const posts = await db.post.findMany({ where: { category } })
  return <ul>{posts.map((p) => <li key={p.id}>{p.title}</li>)}</ul>
}

// Server Action that writes and wants fresh data immediately
'use server'
import { updateTag } from 'next/cache'
export async function createPost(formData: FormData) {
  await db.post.create({ data: { title: String(formData.get('title')) } })
  updateTag('posts')
}`
          },
          tips: [
            "Always pair `'use cache'` with `cacheLife`; without it the implicit `default` profile applies.",
            "On serverless platforms the default in-memory cache may not persist between requests at runtime; build-time entries still go into the static shell. `'use cache: remote'` uses a platform cache handler.",
            "`'use cache: private'` exists for data that must read cookies/headers; it is cached per user in the browser, not shared on the server."
          ],
          qa: [
            ["What does `'use cache'` do?", "It marks an async function, component or whole file as **cacheable**. Next.js generates a cache key from the function's identity and its serialized inputs, stores the return value, and reuses it for later calls with the same inputs until it expires (`cacheLife`) or is invalidated by tag. During build it also lets that output become part of the **static shell**."],
            ["How is `'use cache'` different from `unstable_cache` or fetch caching?", "`'use cache'` works on **any async code** (DB, SDKs, JSX), keys are generated by the **compiler** instead of manual key arrays, it can cache rendered UI, and it plugs into PPR. Fetch caching only covers `fetch`, and `unstable_cache` needed manual keys and is the previous-model API."],
            ["Why can't a cached function call `cookies()`?", "Its result is shared between users. If it read cookies inside, one user's data could be served to another. So Next.js throws an error. You read the cookie **outside** and pass the value in as an argument, which makes it part of the cache key, or use `'use cache: private'`."],
            ["How do you invalidate a `'use cache'` entry?", "Tag it with `cacheTag('x')`, then call `revalidateTag('x', 'max')` (background refresh, works in Route Handlers too) or `updateTag('x')` in a Server Action for immediate read-your-writes. Time-based expiry comes from `cacheLife`. A new deployment also changes the build ID, which invalidates all entries."]
          ]
        },
        {
          id: "server-actions", t: "Server Actions & forms", level: "mid",
          tldr: "`'use server'` functions run on the server and can be called from forms or client code without writing an API route.",
          points: [
            "Mark a function (or a whole file) with `'use server'`. Next.js gives it a hidden **action ID** and an endpoint; the client calls it with a **POST** request.",
            "Pass it to `<form action={createTodo}>`: it receives `FormData`. This works even **before JavaScript loads** (progressive enhancement) when the form is rendered by a Server Component.",
            "Pair with React 19 hooks: `useActionState` (result + pending state), `useFormStatus` (pending state inside the form), and `useOptimistic` for instant UI.",
            "After a mutation, call `revalidatePath` / `revalidateTag` / `updateTag` to refresh data, and `redirect()` to navigate. The updated UI comes back in the **same round trip**.",
            "Actions are **public endpoints**. Validate input (Zod), check authentication and authorisation **inside every action**, and never trust hidden form fields.",
            "Built-in CSRF protection: only POST is allowed, and Next.js compares the `Origin` and `Host` headers. Add `experimental.serverActions.allowedOrigins` if a reverse proxy changes the host."
          ],
          code: {
            title: "Validated action with useActionState",
            lang: "tsx",
            src: `// app/todos/actions.ts
'use server'
import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { verifySession } from '@/lib/auth'

const Todo = z.object({ title: z.string().min(1).max(100) })
type State = { error?: string; ok?: boolean }

export async function addTodo(prev: State, formData: FormData): Promise<State> {
  const session = await verifySession()            // auth in every action
  if (!session) return { error: 'Not signed in' }
  const parsed = Todo.safeParse({ title: formData.get('title') })
  if (!parsed.success) return { error: 'Title is required' }
  await db.todo.create({ data: { ...parsed.data, userId: session.userId } })
  revalidatePath('/todos')
  return { ok: true }
}

// app/todos/add-form.tsx
'use client'
import { useActionState } from 'react'
import { addTodo } from './actions'

export default function AddForm() {
  const [state, formAction, pending] = useActionState(addTodo, {})
  return (
    <form action={formAction}>
      <input name="title" />
      <button disabled={pending}>{pending ? 'Saving…' : 'Add'}</button>
      {state.error && <p role="alert">{state.error}</p>}
    </form>
  )
}`
          },
          tips: [
            "`redirect()` works by throwing; do not call it inside a `try` block that swallows the error.",
            "Actions run one at a time per client (queued). They are meant for mutations, not for data fetching.",
            "Closures over server values are encrypted in the action payload, but treat everything sent from the client as untrusted."
          ],
          qa: [
            ["What are Server Actions?", "Async functions marked with **`'use server'`** that run on the server but can be invoked from the client, either as a form `action` or called like a normal function from an event handler. Next.js turns each one into a POST endpoint with an ID. They remove the need for hand-written API routes for mutations and can revalidate and return fresh UI in one round trip."],
            ["Are Server Actions secure by default?", "Partly. Next.js only allows POST, checks **Origin vs Host** against CSRF, uses unguessable action IDs, and removes unused actions from the build. But any exported action can still be called by anyone who finds it, so you must **validate input and check authorisation inside the action**, exactly like an API route."],
            ["Server Action or Route Handler: which do you choose?", "Use a **Server Action** for mutations triggered by your own UI (forms, buttons): less code, progressive enhancement, integrated revalidation. Use a **Route Handler** for a public or third-party API, webhooks, non-POST methods, custom response types (files, streams) or when mobile apps need the same endpoint."],
            ["How do you show a pending state and errors for a form?", "Use React's **`useActionState`**: it wraps the action and returns `[state, formAction, isPending]`, where state is whatever the action returned (like a validation error). Inside a nested submit button, **`useFormStatus`** gives `pending` for the parent form. `useOptimistic` can show the new item before the server confirms."]
          ]
        },
        {
          id: "route-handlers", t: "Route Handlers (API routes)", level: "basic",
          tldr: "`route.ts` exports HTTP-method functions that take a Web `Request` and return a `Response`.",
          points: [
            "Create `app/api/users/route.ts` and export `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `HEAD` or `OPTIONS`. Unsupported methods get **405**.",
            "Handlers use standard Web APIs plus `NextRequest` / `NextResponse` helpers (`req.nextUrl.searchParams`, `Response.json()`, cookies).",
            "Dynamic segments work the same: the second argument is `{ params }`, which is a Promise in v15+.",
            "A `route.ts` and a `page.tsx` **cannot** be in the same folder.",
            "Since v15, `GET` handlers are dynamic by default. Opt into static output with `export const dynamic = 'force-static'` (previous model); with Cache Components they prerender like pages unless they use runtime or uncached data.",
            "Good uses: webhooks (Stripe, CMS), public APIs, OAuth callbacks, file downloads, streaming responses, and endpoints for mobile clients."
          ],
          code: {
            title: "GET with query params, POST with JSON body",
            lang: "ts",
            src: `// app/api/users/[id]/route.ts
import { NextRequest } from 'next/server'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const fields = req.nextUrl.searchParams.get('fields')
  const user = await db.user.find(id, fields)
  if (!user) return Response.json({ error: 'Not found' }, { status: 404 })
  return Response.json(user)
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const body = await req.json()
  const updated = await db.user.update(id, body)
  return Response.json(updated, { headers: { 'Cache-Control': 'no-store' } })
}`
          },
          tips: [
            "Pages Router API routes use `(req, res)` Node-style objects; App Router handlers use Web `Request`/`Response`. Do not mix the styles.",
            "Route Handlers do not take part in layouts or client navigation; they are plain HTTP endpoints."
          ],
          qa: [
            ["How do you create an API endpoint in the App Router?", "Add a **`route.ts`** file under `app/` and export functions named after HTTP methods, like `export async function GET(request) {}`. Each receives a Web `Request` (or `NextRequest`) and a context with `params`, and returns a `Response`. The folder path is the URL."],
            ["Difference between App Router Route Handlers and Pages Router API routes?", "Route Handlers use the **Web Request/Response API**, export one function per HTTP method, and can run on Node or Edge runtimes. Pages API routes export one default `(req, res)` handler with Node/Express-style objects and branch on `req.method` yourself."],
            ["Are GET Route Handlers cached?", "Not by default since **Next.js 15**; they run on each request. You can opt into static output with route segment config like `dynamic = 'force-static'` or `revalidate`. Special metadata routes like `sitemap.ts` stay static by default. Under Cache Components, a GET handler that uses no runtime or uncached data is prerendered."]
          ]
        }
      ]
    },
    {
      g: "Requests, auth & runtimes",
      items: [
        {
          id: "proxy-middleware", t: "Proxy (formerly Middleware)", level: "mid",
          tldr: "`proxy.ts` runs before a request is routed and can redirect, rewrite, set headers or cookies, or respond directly.",
          points: [
            "**Next.js 16 renamed `middleware.ts` to `proxy.ts`** and the exported function to `proxy` (named or default export). The logic is the same; `middleware.ts` is deprecated.",
            "`proxy.ts` sits in the project root (or `src/`), one per project. It runs on the **Node.js runtime**. The old `middleware.ts` remains only for Edge-runtime use cases.",
            "Use `export const config = { matcher: [...] }` to limit paths. Without a matcher it runs on every request, including `_next/static` and images.",
            "Typical uses: auth redirects (optimistic cookie check), locale detection, A/B test rewrites, bot blocking, adding security headers.",
            "Keep it fast: it runs on every matched request. Directives like `'use cache'` do not work there and `fetch` caching options are ignored.",
            "Pass data to the app through request headers, cookies, rewrites or the URL; do not rely on shared globals."
          ],
          code: {
            title: "Optimistic auth redirect + header",
            src: `// proxy.ts (Next.js 16). In v15 this file was middleware.ts with export function middleware.
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export function proxy(request: NextRequest) {
  const session = request.cookies.get('session')?.value
  const { pathname } = request.nextUrl

  if (pathname.startsWith('/dashboard') && !session) {
    const url = new URL('/login', request.url)
    url.searchParams.set('next', pathname)
    return NextResponse.redirect(url)
  }

  const res = NextResponse.next()
  res.headers.set('x-frame-options', 'DENY')
  return res
}

export const config = {
  // skip API, static files and images
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
}`
          },
          table: {
            title: "Redirect vs rewrite",
            head: ["", "`NextResponse.redirect`", "`NextResponse.rewrite`"],
            rows: [
              ["URL in browser", "Changes", "Stays the same"],
              ["Extra round trip", "Yes (307/308)", "No"],
              ["Use for", "Login, moved pages", "A/B tests, multi-tenant, locales"]
            ]
          },
          tips: [
            "A matcher that excludes nothing can block CSS and JS for logged-out users if your auth redirect is too broad.",
            "For simple static redirects, prefer `redirects()` in `next.config.ts`; it is cheaper than code.",
            "In 2025 a critical bug (CVE-2025-29927) let attackers skip middleware with a crafted internal header. It is the classic argument for not relying on middleware alone for auth."
          ],
          qa: [
            ["What is Middleware / Proxy in Next.js?", "Code that runs **before a request reaches a route**. It sees the request (URL, cookies, headers) and can redirect, rewrite to another path, set headers or cookies, or return a response directly. In **Next.js 16** the file is called `proxy.ts` and runs on Node.js; before that it was `middleware.ts`, which ran on the Edge runtime by default."],
            ["Why was middleware renamed to proxy?", "The Next.js team wanted the name to reflect its real job: a **network boundary** in front of the app that routes and rewrites requests. \"Middleware\" made people expect Express-style middleware chains and use it for heavy logic. The rename also came with a single predictable runtime (Node.js)."],
            ["Should you do authorization only in Proxy?", "No. Proxy is good for **optimistic checks** (is there a session cookie? then redirect to login), but it should not be the only guard. Always verify the session and permissions close to the data: in Server Components, Server Actions and Route Handlers. A matcher mistake or a framework bug can otherwise expose data."],
            ["Difference between a redirect and a rewrite?", "A **redirect** tells the browser to go to a new URL (status 307/308), so the address bar changes and there is a second request. A **rewrite** serves a different route's content under the **same URL**, invisibly, in one request. Rewrites are used for A/B tests, multi-tenant subdomains and proxying to another backend."]
          ]
        },
        {
          id: "auth", t: "Authentication & authorization patterns", level: "adv",
          tldr: "Check sessions in a Data Access Layer close to the data; use Proxy only for fast optimistic redirects.",
          points: [
            "Common libraries: **Auth.js (NextAuth)**, **Clerk**, **Better Auth**, Supabase Auth, or your own sessions with `iron-session` / `jose`.",
            "Sessions are either **stateless** (signed/encrypted JWT in an `httpOnly`, `secure`, `sameSite` cookie) or **database** sessions (cookie holds an ID).",
            "Create a **Data Access Layer (DAL)**: a `server-only` module with `verifySession()` (wrapped in React `cache()`) and functions that check permissions before reading data.",
            "Check auth in **every** Server Action and Route Handler, and in pages/components that read protected data. Layouts are not a safe place for the only check, because they do not re-render on every navigation.",
            "Return **DTOs**: only the fields the UI needs, never the full user row with password hash.",
            "Cookies are set in Server Actions or Route Handlers (`(await cookies()).set(...)`), not during a Server Component render."
          ],
          code: {
            title: "Data Access Layer",
            lang: "ts",
            src: `// lib/dal.ts
import 'server-only'
import { cache } from 'react'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { decrypt } from './session'

export const verifySession = cache(async () => {
  const token = (await cookies()).get('session')?.value
  const session = await decrypt(token)          // verify signature + expiry
  if (!session?.userId) redirect('/login')
  return { userId: session.userId, role: session.role }
})

export async function getInvoice(id: string) {
  const { userId, role } = await verifySession()
  const invoice = await db.invoice.find(id)
  if (invoice.ownerId !== userId && role !== 'admin') throw new Error('Forbidden')
  return { id: invoice.id, total: invoice.total }  // DTO, not the raw row
}`
          },
          tips: [
            "Do not put tokens in `localStorage` for SSR apps; the server cannot read it and XSS can steal it. Use `httpOnly` cookies.",
            "Hiding a button in a Client Component is UX, not security. The action behind it must check permissions."
          ],
          qa: [
            ["How do you implement authentication in the App Router?", "Store a session in an **httpOnly, secure cookie** (a signed JWT or a session ID). Sign in through a Server Action that verifies credentials and sets the cookie. Create a server-only **Data Access Layer** with `verifySession()` that every protected page, Server Action and Route Handler calls. Optionally add a Proxy check for fast redirects of signed-out users. Libraries like Auth.js or Clerk implement these pieces for you."],
            ["Why shouldn't you rely on a layout for auth checks?", "Because of **partial rendering**: when you navigate between pages that share a layout, the layout does not re-render, so its check does not run again. Also, a layout check does not protect Server Actions or Route Handlers under it. Put checks near the data instead."],
            ["What is a Data Access Layer and why use it?", "A single **server-only module** through which all data reads and writes go. It verifies the session, enforces authorisation rules, and returns minimal DTOs. It centralises security, so a new page cannot forget a check, and `server-only` guarantees it never ends up in a client bundle."]
          ]
        },
        {
          id: "runtimes", t: "Edge vs Node.js runtime", level: "mid",
          tldr: "Node.js is the default with full APIs; Edge is a lightweight Web-API runtime with limits.",
          points: [
            "**Node.js runtime** (default): all Node APIs and npm packages, ISR support, used for rendering the app.",
            "**Edge runtime**: a V8 isolate with Web-standard APIs (`fetch`, `Request`, `Response`, Web Crypto, streams). Fast cold starts, but **no** `fs`, no native modules, limited package support, and **no ISR**.",
            "Opt a route into Edge with the segment config `export const runtime = 'edge'` (default `'nodejs'`).",
            "In v16, `proxy.ts` runs on Node.js; Edge remains available through the deprecated `middleware.ts`.",
            "\"Edge\" does not mean faster overall: if your database is in one region, rendering near the user adds latency on every query. Put compute close to the data."
          ],
          table: {
            head: ["", "Node.js", "Edge"],
            rows: [
              ["APIs", "Full Node + Web", "Web subset only"],
              ["npm packages", "Almost all", "Only those without Node built-ins"],
              ["Cold start", "Slower", "Very fast"],
              ["ISR / file system", "Yes", "No"],
              ["Best for", "Rendering, DB access, heavy work", "Lightweight redirects, geo, simple responses"]
            ]
          },
          code: {
            title: "Choosing a runtime per route",
            lang: "ts",
            src: `// app/api/geo/route.ts
export const runtime = 'edge'   // default is 'nodejs'

export function GET(request: Request) {
  const country = request.headers.get('x-vercel-ip-country') ?? 'unknown'
  return Response.json({ country })
}`
          },
          tips: [
            "A library that imports `crypto` from Node or `fs` breaks on Edge with a \"module not supported\" build error.",
            "Most teams today keep everything on Node.js; Edge is a targeted optimisation."
          ],
          qa: [
            ["Difference between the Edge and Node.js runtimes?", "The **Node.js runtime** is the full server environment: every Node API, all npm packages, ISR, and it is the default. The **Edge runtime** runs in lightweight isolates with only Web APIs; it starts fast and can run close to users, but cannot use `fs`, native modules or many libraries, and does not support ISR."],
            ["When would you choose the Edge runtime?", "For **small, latency-sensitive logic** that does not need a regional database: geolocation-based redirects, simple personalisation from headers, feature flags from an edge config, or lightweight API responses. For anything that talks to a single-region DB, Node.js near the DB is usually faster."]
          ]
        }
      ]
    },
    {
      g: "Optimisation, SEO & production",
      items: [
        {
          id: "metadata-seo", t: "Metadata & SEO", level: "basic",
          tldr: "Export a `metadata` object or a `generateMetadata` function from a layout or page; Next.js renders the `<head>` tags.",
          points: [
            "Static: `export const metadata: Metadata = { title, description, openGraph, ... }` in `layout.tsx` or `page.tsx` (Server Components only).",
            "Dynamic: `export async function generateMetadata({ params })` for per-record titles. Fetches are memoized, so it can share data with the page.",
            "Metadata **merges** from root layout down to the page; deeper segments override keys. `title: { template: '%s | Shop', default: 'Shop' }` sets a pattern.",
            "File conventions: `favicon.ico`, `icon.png`, `opengraph-image.tsx` (generated with `ImageResponse`), `robots.ts`, `sitemap.ts`, `manifest.ts`.",
            "Viewport and theme colour go in a separate `viewport` export / `generateViewport`.",
            "SEO wins come from **server-rendered HTML**, correct status codes (`notFound()`), canonical URLs (`alternates.canonical`), and fast Core Web Vitals."
          ],
          code: {
            lang: "tsx",
            src: `// app/layout.tsx
import type { Metadata } from 'next'
export const metadata: Metadata = {
  metadataBase: new URL('https://shop.example.com'),
  title: { template: '%s | Shop', default: 'Shop' },
  description: 'Everyday things, delivered.',
}

// app/products/[id]/page.tsx
export async function generateMetadata(
  { params }: { params: Promise<{ id: string }> }
): Promise<Metadata> {
  const { id } = await params
  const p = await getProduct(id)                      // memoized with the page's call
  return {
    title: p.name,                                    // "Shoe | Shop"
    description: p.summary,
    openGraph: { images: [p.imageUrl] },
    alternates: { canonical: '/products/' + id },
  }
}

// app/sitemap.ts
import type { MetadataRoute } from 'next'
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const products = await getAllProducts()
  return products.map((p) => ({ url: 'https://shop.example.com/products/' + p.id, lastModified: p.updatedAt }))
}`
          },
          tips: [
            "`metadata` exports do not work in Client Components. Keep pages as Server Components, or move the client part into a child.",
            "Without `metadataBase`, relative Open Graph image URLs cannot be resolved to absolute ones."
          ],
          qa: [
            ["How do you set page titles and meta tags in the App Router?", "Export a **`metadata`** object for static values or an async **`generateMetadata`** function for values that depend on params or data, from a layout or page. Next.js merges them from the root down and renders the `<head>` tags. `next/head` is only for the Pages Router."],
            ["How does Next.js help with SEO compared to a plain React SPA?", "Pages are **rendered to HTML on the server** (static or dynamic), so crawlers see full content without running JS. You also get a typed metadata API, generated sitemaps, robots files and OG images, plus built-in image, font and script optimisation that improves Core Web Vitals, which affect ranking."]
          ]
        },
        {
          id: "optimizations", t: "next/image, next/font, next/link & performance", level: "basic",
          tldr: "Built-in components fix the usual Core Web Vitals problems: image size, font layout shift and slow navigation.",
          points: [
            "**`next/image`**: resizes and converts to modern formats (WebP/AVIF) on demand, lazy-loads by default, reserves space with `width`/`height` or `fill` to prevent **CLS**, and serves `srcset` via `sizes`. Remote hosts must be allowed with `images.remotePatterns`.",
            "Mark the LCP hero image with `preload` (v16; `priority` is now deprecated) or `loading=\"eager\"` so it is not lazy-loaded.",
            "**`next/font`** (`next/font/google` or `next/font/local`) downloads fonts at **build time**, self-hosts them (no request to Google at runtime), and uses size-adjusted fallbacks to avoid layout shift.",
            "**`next/link`** does client-side navigation and **prefetches** routes when links enter the viewport in production. Static routes prefetch fully; dynamic routes prefetch down to the nearest `loading.tsx`. `prefetch={false}` turns it off.",
            "**`next/script`** controls third-party scripts with `strategy`: `beforeInteractive`, `afterInteractive` (default), `lazyOnload`.",
            "Other wins: keep Client Components small, use `next/dynamic` for heavy client-only widgets, analyse bundles, and enable the React Compiler (`reactCompiler: true`, stable in v16) for automatic memoization."
          ],
          code: {
            lang: "tsx",
            src: `// app/layout.tsx
import { Inter } from 'next/font/google'
const inter = Inter({ subsets: ['latin'], display: 'swap' })
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={inter.className}><body>{children}</body></html>
}

// app/page.tsx
import Image from 'next/image'
import Link from 'next/link'
import dynamic from 'next/dynamic'

const Chart = dynamic(() => import('./chart'), { loading: () => <p>Loading chart…</p> })

export default function Home() {
  return (
    <>
      <Image src="/hero.jpg" alt="Hero" width={1200} height={600} preload
             sizes="(max-width: 768px) 100vw, 1200px" />
      <Link href="/pricing">Pricing</Link>          {/* prefetched in viewport */}
      <Link href="/admin" prefetch={false}>Admin</Link>
      <Chart />
    </>
  )
}`
          },
          table: {
            title: "Next.js 16 image default changes",
            head: ["Setting", "Before", "v16"],
            rows: [
              ["`images.minimumCacheTTL`", "60 s", "4 hours"],
              ["`images.qualities`", "1–100", "`[75]` (quality prop snaps to allowed values)"],
              ["`images.domains`", "supported", "deprecated, use `remotePatterns`"],
              ["Local IP sources", "allowed", "blocked unless `dangerouslyAllowLocalIP`"]
            ]
          },
          tips: [
            "Using `<img>` instead of `<Image>` is fine for SVG icons, but you lose resizing, lazy loading and CLS protection for photos.",
            "Prefetching only runs in production builds; in `next dev` links fetch on click.",
            "`next/dynamic` with `ssr: false` is only allowed inside Client Components."
          ],
          qa: [
            ["What does `next/image` do for you?", "It **optimises images on demand**: resizes to the requested width, converts to WebP/AVIF, caches the result, lazy-loads off-screen images, and generates `srcset` from `sizes`. Required `width`/`height` (or `fill`) reserve space so the layout does not jump, which helps **CLS**. Marking the hero image with `preload` (formerly `priority`) helps **LCP**."],
            ["How does `next/font` prevent layout shift?", "It downloads the font at **build time** and self-hosts it with your other assets, so there is no runtime request to Google. It also generates a **fallback font with adjusted metrics** (size-adjust) so text takes the same space before and after the web font loads, which removes the jump."],
            ["How does prefetching with `<Link>` work?", "In production, when a `<Link>` enters the viewport (or on hover), Next.js fetches the target route's **RSC payload** in the background and stores it in the client Router Cache. Static routes are prefetched fully; dynamic routes only down to the nearest `loading.tsx`, so the loading state appears instantly. Next.js 16 also dedupes shared layouts across prefetches and cancels prefetches that leave the viewport."],
            ["How would you improve a slow Next.js page?", "Measure first (Lighthouse, Web Vitals, bundle analyser). Then: move code to **Server Components** to cut JS, fix **waterfalls** with parallel fetches, add **Suspense/streaming** for slow sections, cache stable data, use `next/image` with `preload` for the LCP image, `next/font`, lazy-load heavy client widgets with `next/dynamic`, and defer third-party scripts with `next/script`."]
          ]
        },
        {
          id: "hydration", t: "Hydration errors & fixes", level: "mid",
          tldr: "A hydration error means the HTML from the server does not match what React renders first in the browser.",
          points: [
            "**Hydration** attaches React event handlers and state to server-rendered HTML. React expects the first client render to produce **the same markup**.",
            "Common causes: `Date.now()` / `new Date().toLocaleString()`, `Math.random()` or random IDs, `typeof window !== 'undefined'` branches, reading `localStorage` during render, browser extensions changing the DOM, and **invalid HTML nesting** (`<div>` inside `<p>`, `<a>` inside `<a>`).",
            "Fix 1: move browser-only values into `useEffect` (render a placeholder first, update after mount).",
            "Fix 2: load a client-only component with `next/dynamic` and `{ ssr: false }` (inside a Client Component).",
            "Fix 3: for one unavoidable text mismatch (like a timestamp), add `suppressHydrationWarning` to that element. It only works one level deep.",
            "Use `useId()` for stable IDs, and format dates on the server with a fixed time zone and locale."
          ],
          code: [
            {
              title: "Bad vs good",
              lang: "tsx",
              src: `'use client'
import { useEffect, useState } from 'react'

// ❌ Server renders one time, client renders another → mismatch
export function BadClock() {
  return <span>{new Date().toLocaleTimeString()}</span>
}

// ✅ Same output on server and first client render, then update after mount
export function GoodClock() {
  const [time, setTime] = useState<string | null>(null)
  useEffect(() => {
    setTime(new Date().toLocaleTimeString())
    const id = setInterval(() => setTime(new Date().toLocaleTimeString()), 1000)
    return () => clearInterval(id)
  }, [])
  return <span>{time ?? '--:--:--'}</span>
}

// ❌ Branching on window gives different trees on server and client
export function BadTheme() {
  const dark = typeof window !== 'undefined' && localStorage.getItem('theme') === 'dark'
  return <div className={dark ? 'dark' : ''} />
}`
            },
            {
              title: "Escape hatches",
              lang: "tsx",
              src: `'use client'
import dynamic from 'next/dynamic'

// Never render on the server at all
const MapView = dynamic(() => import('./map-view'), { ssr: false })

// Single text node that legitimately differs
<time dateTime={iso} suppressHydrationWarning>{new Date(iso).toLocaleString()}</time>`
            }
          ],
          tips: [
            "Browser extensions (Grammarly, translators) often add attributes to `<html>` or `<body>`; `suppressHydrationWarning` on `<html>` is common for theme libraries like next-themes.",
            "Hydration errors are not just warnings: React may throw away the server HTML and re-render that subtree on the client, which hurts performance."
          ],
          qa: [
            ["What is a hydration error?", "During hydration React renders the component tree in the browser and expects it to **match the server HTML exactly**. If text, attributes or structure differ, React reports a hydration mismatch and may re-render that part on the client, causing flicker and lost performance."],
            ["List common causes of hydration mismatches.", "Values that differ between server and client: **dates and time zones**, `Math.random()`, IDs from counters, checks on `window` or `localStorage` during render, user-agent based rendering, **invalid HTML nesting** that the browser auto-corrects, and DOM changes from browser extensions."],
            ["How do you fix rendering something that depends on `localStorage`?", "Render a **neutral default** on the server and on the first client render, then read `localStorage` in `useEffect` and update state. If the whole component is browser-only, load it with `next/dynamic` and `ssr: false`. For themes, store the preference in a **cookie** instead, so the server can render the correct class from the start."]
          ]
        },
        {
          id: "build-deploy", t: "Env vars, build output & deployment", level: "adv",
          tldr: "`next build` produces static assets plus server bundles; env vars without `NEXT_PUBLIC_` never reach the browser.",
          points: [
            "Env files load in order of priority: `process.env` > `.env.$(NODE_ENV).local` > `.env.local` (not loaded in test) > `.env.$(NODE_ENV)` > `.env`. Commit `.env` defaults; never commit `.env.local`.",
            "**`NEXT_PUBLIC_`** vars are **inlined into the client JS at build time**. Changing them later needs a rebuild. Other vars exist only on the server and are read at runtime.",
            "`next build` prints each route as **static (○)**, **SSG (●)** via `generateStaticParams`, **partial prerender (◐)** or **dynamic (ƒ)**. Output goes to `.next/`.",
            "Deploy options: **Vercel** (zero config), **Node server** (`next start`), **Docker** with `output: 'standalone'` (copies only needed files and `node_modules`), or **static export** with `output: 'export'` (no server features: no Server Actions, cookies, ISR or Proxy).",
            "Self-hosting at scale: share the cache across instances with a **custom cache handler** (e.g. Redis), set `deploymentId` / handle version skew, and put a CDN in front of static assets.",
            "v16: Turbopack is the default bundler for `dev` and `build` (`--webpack` to opt out), Node.js 20.9+ is required, and `next build` no longer runs lint."
          ],
          code: [
            {
              title: "What reaches the client bundle (runnable model)",
              src: `// What \`next build\` does with env vars for the client bundle (simplified).
const env: Record<string, string> = {
  NEXT_PUBLIC_API_URL: 'https://api.example.com',
  DATABASE_URL: 'postgres://secret',
  STRIPE_SECRET_KEY: 'sk_live_123',
};

const inlined = Object.fromEntries(
  Object.entries(env).filter(([k]) => k.startsWith('NEXT_PUBLIC_'))
);

console.log('client sees:', inlined);
console.log('client DATABASE_URL:', inlined['DATABASE_URL']);`,
              out: `client sees: { NEXT_PUBLIC_API_URL: 'https://api.example.com' }
client DATABASE_URL: undefined`
            },
            {
              title: "Standalone Docker build",
              lang: "text",
              src: `// next.config.ts
const nextConfig = { output: 'standalone' }   // or 'export' for pure static hosting
export default nextConfig

# Dockerfile (runtime stage, simplified)
FROM node:22-alpine
WORKDIR /app
COPY .next/standalone ./
COPY .next/static ./.next/static
COPY public ./public
ENV NODE_ENV=production PORT=3000
CMD ["node", "server.js"]`
            }
          ],
          table: {
            title: "Deployment targets",
            head: ["Target", "Config", "Supports", "Trade-off"],
            rows: [
              ["Vercel / managed", "none", "Everything, CDN, ISR, image opt", "Vendor pricing"],
              ["Node server", "`next start`", "Everything", "You run scaling and caching"],
              ["Docker", "`output: 'standalone'`", "Everything", "Need shared cache for many replicas"],
              ["Static export", "`output: 'export'`", "SSG + client code only", "No SSR, actions, ISR, proxy, image opt by default"]
            ]
          },
          tips: [
            "Reading `process.env.NEXT_PUBLIC_X` with a dynamic key (`process.env[name]`) is not inlined; it must be a literal property access.",
            "Docker images built once and promoted across environments will carry the **build-time** `NEXT_PUBLIC_` values. Read runtime config on the server and pass it down instead.",
            "`publicRuntimeConfig` / `serverRuntimeConfig` were removed in v16; use env vars."
          ],
          qa: [
            ["How do environment variables work in Next.js?", "Next.js loads `.env*` files into `process.env` on the server. Only variables prefixed with **`NEXT_PUBLIC_`** are exposed to the browser, and they are **replaced with literal values at build time**. All other variables are server-only, so secrets stay safe as long as you read them only in server code."],
            ["Why did my `NEXT_PUBLIC_` variable not change after redeploying with new env values?", "Because it was **inlined during `next build`**. Changing the environment of the running container does not touch the JS already built. You must rebuild, or read the value on the server at runtime (Server Component or Route Handler) and pass it to the client."],
            ["What does `output: 'standalone'` do?", "It traces which files and `node_modules` the server actually needs and copies them into `.next/standalone` with a minimal `server.js`. The result is a **small, self-contained folder** ideal for Docker images, without the full `node_modules`. You still copy `public` and `.next/static` yourself (or serve them from a CDN)."],
            ["How do you self-host Next.js with several replicas?", "Build once and run `next start` or the standalone server behind a load balancer. Configure a **shared cache handler** (for example Redis) so ISR and `'use cache'` entries and tag revalidation are consistent across instances, serve static assets from a CDN, and use a stable `deploymentId` plus skew handling so old clients do not request missing chunks after a deploy."]
          ],
          hood: {
            impl: "`next build` compiles separate server and client graphs, prerenders what it can, and writes a manifest that the server uses at runtime.",
            diagram: `next build
┌──────────────┐   ┌────────────────────┐   ┌──────────────────────┐
│ Compile      │──►│ Prerender routes   │──►│ .next/               │
│ server graph │   │ (static, ISR,      │   │  server/  RSC + HTML │
│ client graph │   │  PPR shells)       │   │  static/  JS, CSS    │
└──────────────┘   └────────────────────┘   │  *-manifest.json     │
 NEXT_PUBLIC_* inlined into client graph    └──────────────────────┘
next start → serve prerendered output, render dynamic parts on demand`,
            points: [
              "The two module graphs are why `server-only` and `client-only` packages can fail the build when code crosses the wrong boundary.",
              "Server Action IDs are generated at build time and differ between builds, which is one source of **version skew** errors after deploys.",
              "The route legend in the build log is the quickest way to spot a page that accidentally became dynamic."
            ]
          }
        }
      ]
    }
  ]
});
