/* Dev Recall — Browser & Web Performance interview cheat sheet.
   Sources consulted: web.dev (Core Web Vitals, LCP, INP, CLS, rendering on the web, critical
   rendering path), MDN Web Docs (Performance APIs, HTTP caching, service workers, resource hints,
   fonts), Chrome for Developers (browser architecture, DevTools), and common question lists
   (GeeksforGeeks, InterviewBit, roadmap.sh, frontend interview repos on GitHub).
   Written in our own words. Every snippet with `out` is executed by tools/check.mjs and must
   print exactly that output. */
DR.register({
  id: "browser-performance",
  module: "frontend",
  title: "Browser & Web Performance",
  sub: "Rendering pipeline, Core Web Vitals, loading, caching and runtime speed",
  lang: "js",
  intro: "Senior frontend rounds almost always include a performance block. Interviewers check that you know **how the browser turns bytes into pixels**, what blocks rendering, how **Core Web Vitals** (LCP, INP, CLS) are measured, and which fix matches which problem: caching, code splitting, image work, or freeing the main thread. Expect open questions like “this page is slow, what do you do?”. Revise the 15-minute list first, then use **Quiz** mode and answer out loud with a measure → find bottleneck → fix → verify structure.",
  quick: [
    "Pipeline: **HTML → DOM**, **CSS → CSSOM**, DOM + CSSOM → **render tree** → **layout** (geometry) → **paint** (pixels into layers) → **composite** (GPU combines layers).",
    "CSS is **render-blocking**. A plain `<script>` is **parser-blocking**. `defer` runs after parsing in order; `async` runs as soon as it downloads, in any order.",
    "Changing geometry (width, top, font-size) triggers **reflow + repaint + composite**. Colour changes trigger **repaint**. `transform` and `opacity` can be **composite-only**.",
    "**Layout thrashing** = alternating DOM writes and layout reads (`offsetHeight`) in a loop. Fix: batch all reads, then all writes.",
    "Core Web Vitals (good at **p75**): **LCP ≤ 2.5 s**, **INP ≤ 200 ms**, **CLS ≤ 0.1**. Poor: LCP > 4 s, INP > 500 ms, CLS > 0.25.",
    "**INP replaced FID** as a Core Web Vital in March 2024. FID measured only the first input's delay; INP covers the full latency of almost all interactions.",
    "Lab data (Lighthouse, DevTools) is for debugging. Field data (**RUM**, CrUX) is what users feel and what Google ranks on.",
    "A **long task** is any main-thread task over **50 ms**. Break it up, yield to the browser, or move work to a **Web Worker**.",
    "Resource hints: `preconnect` = open the connection early, `preload` = fetch this resource now for the current page, `prefetch` = low-priority fetch for a likely next page.",
    "Cut JS: **code splitting** with dynamic `import()`, **tree shaking** of unused ESM exports, minify, and compress with **Brotli** or gzip.",
    "Images: use **AVIF/WebP**, responsive `srcset`/`sizes`, set `width`/`height` to avoid CLS, `loading=\"lazy\"` below the fold, never lazy-load the LCP image.",
    "Caching: hashed static files get `Cache-Control: public, max-age=31536000, immutable`. HTML gets `no-cache` plus an **ETag** so it revalidates (304).",
    "`no-cache` means “revalidate before using”; `no-store` means “never store”. ETag + `If-None-Match` gives a cheap **304 Not Modified**.",
    "HTTP/2 multiplexes streams over one TCP connection. HTTP/3 runs over **QUIC (UDP)** and removes TCP head-of-line blocking.",
    "Rendering patterns: **CSR** (JS builds the page), **SSR** (HTML per request), **SSG** (HTML at build), **hydration** attaches JS to server HTML, **islands** hydrate only interactive parts.",
    "Common memory leaks: listeners and timers never removed, detached DOM nodes still referenced, growing caches and global maps, closures holding big objects."
  ],
  groups: [
    {
      g: "How the browser renders",
      items: [
        {
          id: "url-to-pixels", t: "What happens when you type a URL (frontend view)", level: "basic",
          tldr: "Resolve, connect, fetch HTML, parse it while discovering sub-resources, build DOM and CSSOM, then layout, paint and composite.",
          points: [
            "**Navigation**: the browser process parses the input (URL or search), checks the bfcache / HTTP cache, then resolves **DNS** to an IP.",
            "**Connection**: TCP handshake plus **TLS** handshake for HTTPS (HTTP/3 merges both into QUIC). Each round trip costs latency, which is why `preconnect` helps.",
            "**Request/response**: the server returns HTML. The time until the first byte arrives is **TTFB**. Redirects add full extra round trips.",
            "**Parsing**: the HTML parser builds the DOM incrementally. A **preload scanner** looks ahead and starts fetching CSS, JS and images early.",
            "**Rendering**: DOM + CSSOM → render tree → layout → paint → composite. First paint happens once render-blocking CSS is ready.",
            "**After load**: JS runs, the page becomes interactive, more data is fetched. Metrics along the way: TTFB → FCP → LCP, and INP during the whole visit."
          ],
          table: {
            title: "Where the time goes and what helps",
            head: ["Phase", "Metric touched", "Typical fix"],
            rows: [
              ["DNS + TCP + TLS", "TTFB", "CDN near users, `preconnect`, HTTP/3, fewer origins"],
              ["Server work", "TTFB", "Caching, edge rendering, faster backend, `103 Early Hints`"],
              ["Download HTML/CSS/JS", "FCP, LCP", "Compression, smaller bundles, HTTP caching"],
              ["Parse + execute JS", "LCP, INP", "Code splitting, `defer`, less third-party JS"],
              ["Layout + paint", "LCP, CLS", "Reserve space, avoid layout thrashing, optimise images"]
            ]
          },
          tips: [
            "Interviewers want structure, not every detail. Walk the phases in order and name one optimisation per phase.",
            "Mention the **preload scanner**: it is why putting resources in HTML (not injected by JS) makes them load sooner."
          ],
          qa: [
            ["What happens when you type a URL and press Enter? (frontend angle)", "The browser decides if it is a URL or a search, checks caches, does a **DNS lookup**, opens a **TCP + TLS** connection (or QUIC for HTTP/3) and sends the request. When HTML arrives, the parser builds the **DOM** while a preload scanner fetches CSS, JS and images. CSS becomes the **CSSOM**. Together they form the **render tree**, then the browser runs **layout**, **paint** and **composite** to show pixels. Then JS runs and makes the page interactive."],
            ["What is TTFB and what affects it?", "**Time To First Byte** is the time from starting the navigation to receiving the first byte of the response. It includes redirects, DNS, connection setup, TLS and server processing. Improve it with a CDN, server-side caching, fewer redirects and faster backend work. A slow TTFB delays every later metric, including LCP."],
            ["What is the preload scanner?", "A secondary, lightweight parser that **scans ahead** in the HTML while the main parser is blocked (for example on a sync script). It discovers `<link>`, `<script>` and `<img>` URLs and starts downloading them early. Resources created by JS or hidden in CSS `background-image` are invisible to it, so they load later."]
          ]
        },
        {
          id: "browser-architecture", t: "Browser architecture: processes & threads", level: "mid",
          tldr: "Modern browsers are multi-process. Each site's renderer has one **main thread** for JS, style, layout and paint, plus a **compositor thread** that can scroll and animate on its own.",
          points: [
            "**Browser process**: UI, tabs, navigation, storage and network coordination. **GPU process**: draws to the screen. **Network** and other utility processes run as services.",
            "**Renderer process** (one per site, thanks to site isolation): runs Blink (DOM, CSS, layout, paint) and V8 (JavaScript). It is sandboxed for security.",
            "The renderer's **main thread** does JS, style calculation, layout, paint recording and handling input events. Only one of these runs at a time.",
            "The **compositor thread** takes painted layers, splits them into tiles, rasterises them (via raster threads/GPU) and builds frames. It can handle scroll and `transform`/`opacity` animations without the main thread.",
            "If the main thread is busy for 300 ms, clicks and `requestAnimationFrame` wait 300 ms. That is the root cause of poor INP and janky animations.",
            "Workers (Web, Service, Shared) run on separate threads and have no DOM access."
          ],
          tips: [
            "A scroll listener that is not `passive` forces the compositor to wait for the main thread before scrolling. Use `{ passive: true }` when you do not call `preventDefault()`.",
            "“JavaScript is single-threaded” is about the main thread of one page; the browser itself is massively parallel."
          ],
          qa: [
            ["Why do browsers use multiple processes?", "For **stability** (a crashed tab does not kill the browser), **security** (site isolation puts each site in a sandboxed renderer, which also defends against Spectre-style attacks) and **performance** (work runs in parallel). The trade-off is higher memory use."],
            ["What runs on the main thread vs the compositor thread?", "The **main thread** runs JavaScript, style calculation, layout, hit testing and paint recording. The **compositor thread** assembles already-painted layers into frames, handles scrolling and runs `transform`/`opacity` animations. So a CSS `transform` animation can stay smooth while JS is busy, but a `left`/`top` animation cannot."],
            ["Why can a long JavaScript task make a button feel broken?", "Input events are queued on the main thread. While a long task runs, the click handler cannot start and the browser cannot paint feedback. The user sees no response, clicks again, and the page feels frozen. INP captures exactly this delay."]
          ],
          hood: {
            impl: "Chromium splits work across processes, and inside each renderer the main thread hands painted layers to the compositor.",
            diagram: `┌──────────────────── Browser process ────────────────────┐
│ UI thread · navigation · storage · permissions          │
└──────┬──────────────────────┬──────────────────┬────────┘
       │ IPC                  │ IPC              │ IPC
┌──────▼───────┐   ┌──────────▼──────────┐  ┌────▼──────┐
│ Network svc  │   │ Renderer (per site) │  │ GPU proc  │
└──────────────┘   │ ┌─────────────────┐ │  └────▲──────┘
                   │ │ Main thread     │ │       │
                   │ │ JS·style·layout │ │       │
                   │ │ ·paint record   │ │       │
                   │ └───────┬─────────┘ │       │
                   │ ┌───────▼─────────┐ │       │
                   │ │ Compositor      ├─┼───────┘
                   │ │ + raster threads│ │ frames
                   │ └─────────────────┘ │
                   └─────────────────────┘`,
            points: [
              "Commit: after layout and paint, the main thread **commits** layer and property trees to the compositor, which then works independently.",
              "Scrolling can be **composited**: the compositor moves tiles without asking the main thread, unless a non-passive listener needs to run first."
            ]
          }
        },
        {
          id: "critical-rendering-path", t: "Critical rendering path", level: "basic",
          tldr: "The steps from HTML and CSS bytes to the first pixels: DOM, CSSOM, render tree, layout, paint, composite.",
          points: [
            "**DOM**: bytes → characters → tokens → nodes → tree. It is built incrementally as HTML streams in.",
            "**CSSOM**: the same process for CSS. It is **not** incremental for rendering, because later rules can override earlier ones, so the browser waits for the whole stylesheet.",
            "**Render tree**: only visible nodes with computed styles. `display: none` elements are excluded; `visibility: hidden` ones are included (they take space).",
            "**Layout** (reflow): computes the exact size and position of every box from the viewport down.",
            "**Paint**: records draw commands (text, colours, borders, shadows) per layer, then rasterises them into pixels.",
            "**Composite**: the GPU combines layers in the right order, applying `transform` and `opacity`, to produce the frame.",
            "Optimise the CRP by reducing the number of **critical resources**, their **bytes**, and the number of **round trips** (critical path length)."
          ],
          table: {
            head: ["Stage", "Input", "Output"],
            rows: [
              ["Parse HTML", "HTML bytes", "DOM tree"],
              ["Parse CSS", "CSS bytes", "CSSOM tree"],
              ["Style", "DOM + CSSOM", "Render tree with computed styles"],
              ["Layout", "Render tree + viewport", "Box geometry (layout tree)"],
              ["Paint", "Layout tree", "Display lists / raster tiles per layer"],
              ["Composite", "Layers", "Final frame on screen"]
            ]
          },
          tips: [
            "`display: none` is removed from the render tree; `visibility: hidden` and `opacity: 0` still take layout space.",
            "Inlining small **critical CSS** for above-the-fold content and loading the rest later shortens the critical path."
          ],
          qa: [
            ["Explain the critical rendering path.", "It is the sequence the browser follows to show the first pixels. It parses HTML into the **DOM** and CSS into the **CSSOM**, combines them into the **render tree** of visible nodes, runs **layout** to compute geometry, **paints** each layer, then **composites** the layers on the GPU. To speed it up you reduce critical resources, their size and round trips."],
            ["Difference between DOM and render tree?", "The **DOM** contains every node from the HTML, including `<head>`, scripts and hidden elements. The **render tree** contains only what is displayed, with computed styles. `display: none` nodes and `<head>` are not in it; pseudo-elements like `::before` are."],
            ["Why is the CSSOM not built incrementally like the DOM?", "CSS cascades: a rule at the end of a file can override one at the start. Rendering with a partial CSSOM would show wrong styles and then flash (FOUC). So the browser **blocks rendering** until the stylesheet is fully parsed."],
            ["What is FOUC?", "**Flash Of Unstyled Content**: the page briefly renders without its CSS and then jumps when styles arrive. It happens when CSS is injected late by JS or loaded non-blocking without critical CSS inlined."]
          ],
          hood: {
            impl: "Each frame runs a fixed pipeline. Which stages run depends on what changed.",
            diagram: `HTML ──► DOM ──┐
                ├──► Style ──► Layout ──► Paint ──► Composite ──► Screen
CSS ──► CSSOM ─┘   (render     (geometry) (draw     (GPU merges
                    tree)                 lists)    layers)

   JS can touch DOM and CSSOM at any time, re-running later stages.`,
            points: [
              "Style recalculation cost grows with the number of elements affected and the complexity of selectors.",
              "Layers are promoted for things like `will-change: transform`, video, canvas and 3D transforms. Too many layers waste GPU memory."
            ]
          }
        },
        {
          id: "render-blocking", t: "Render-blocking & parser-blocking resources", level: "basic",
          tldr: "CSS blocks rendering; classic scripts block parsing. Use `defer`, `async`, `type=\"module\"` and media queries to unblock.",
          points: [
            "**Render-blocking**: stylesheets in `<head>` stop the first paint until downloaded and parsed.",
            "**Parser-blocking**: a classic `<script src>` pauses HTML parsing to download and run. It also waits for preceding CSS, since it may read styles.",
            "`defer`: download in parallel, run **after parsing** finishes, **in document order**, before `DOMContentLoaded`.",
            "`async`: download in parallel, run **as soon as ready**, order not guaranteed. Good for independent scripts like analytics.",
            "`type=\"module\"` scripts are **deferred by default**; adding `async` makes them run when ready.",
            "A `<link rel=\"stylesheet\" media=\"print\">` is downloaded at low priority and does not block rendering on screen."
          ],
          table: {
            title: "Script loading attributes",
            head: ["Attribute", "Blocks parser?", "Execution time", "Order kept?"],
            rows: [
              ["none", "Yes", "Immediately when reached", "Yes"],
              ["`async`", "No (only while running)", "As soon as downloaded", "No"],
              ["`defer`", "No", "After parsing, before DOMContentLoaded", "Yes"],
              ["`type=\"module\"`", "No", "Like defer", "Yes"],
              ["Dynamic `import()`", "No", "When the promise resolves", "N/A"]
            ]
          },
          code: {
            title: "Unblocking the head",
            lang: "html",
            src: `<head>
  <!-- small critical CSS inline, rest of CSS still blocks but is small -->
  <style>/* above-the-fold rules */</style>
  <link rel="stylesheet" href="/app.4f2a.css">
  <link rel="stylesheet" href="/print.css" media="print">  <!-- non-blocking on screen -->

  <script src="/vendor.js" defer></script>   <!-- runs 1st, after parsing -->
  <script src="/app.js" defer></script>      <!-- runs 2nd -->
  <script src="https://analytics.example/a.js" async></script>
</head>`
          },
          tips: [
            "`async` scripts can run before the DOM is ready; never rely on DOM nodes in them without checking.",
            "Avoid `@import` inside CSS: it creates a serial chain of downloads.",
            "`document.write` from a script blocks parsing and is ignored or warned against on slow connections; do not use it."
          ],
          qa: [
            ["Difference between `async` and `defer`?", "Both download the script **in parallel with parsing**. `async` runs it **as soon as it arrives**, pausing the parser at that moment, and order between async scripts is not guaranteed. `defer` waits until **HTML parsing is done** and runs scripts **in document order**, before `DOMContentLoaded`. Use `defer` for app code that depends on order or the DOM, `async` for independent scripts like analytics."],
            ["Is CSS render-blocking or parser-blocking?", "CSS is **render-blocking**: the browser will not paint until it has the CSSOM. It is not parser-blocking by itself, but it becomes so indirectly because a following classic script must wait for the CSS to load (the script might read computed styles)."],
            ["How would you remove render-blocking resources flagged by Lighthouse?", "Inline the small **critical CSS** and load the rest efficiently, split CSS by media query, add `defer` or `async` to scripts, move non-critical third-party scripts later, remove unused CSS/JS, and avoid `@import` chains. Then re-measure FCP and LCP."]
          ]
        },
        {
          id: "reflow-repaint", t: "Reflow vs repaint vs composite & layout thrashing", level: "mid",
          tldr: "Geometry changes cost the most (layout), visual-only changes cost less (paint), and `transform`/`opacity` can skip both (composite only).",
          points: [
            "**Reflow (layout)**: recalculating positions and sizes. Triggered by changing width, height, margin, font-size, content, adding/removing nodes, or resizing the window. Can affect parents, children and siblings.",
            "**Repaint**: redrawing pixels without geometry changes, e.g. `color`, `background`, `box-shadow`, `visibility`.",
            "**Composite only**: `transform` and `opacity` on an element with its own layer. The GPU just moves or fades the layer.",
            "**Forced synchronous layout**: reading `offsetWidth`, `getBoundingClientRect()`, `scrollTop` or `getComputedStyle()` after a write makes the browser run layout immediately.",
            "**Layout thrashing**: doing that read-after-write repeatedly in a loop, causing many layouts per frame.",
            "Limit scope with CSS `contain: layout paint` and skip off-screen work with `content-visibility: auto`."
          ],
          table: {
            head: ["Change", "Layout", "Paint", "Composite"],
            rows: [
              ["`width`, `top`, `font-size`, add node", "Yes", "Yes", "Yes"],
              ["`color`, `background-color`, `box-shadow`", "No", "Yes", "Yes"],
              ["`transform`, `opacity` (own layer)", "No", "No", "Yes"]
            ]
          },
          code: [
            {
              title: "Layout thrashing and the fix (browser)",
              src: `const boxes = document.querySelectorAll('.box');

// BAD: read → write → read → write … forces a layout on every iteration
boxes.forEach(box => {
  const w = box.parentElement.offsetWidth;   // read (forces layout)
  box.style.width = w / 2 + 'px';            // write (invalidates layout)
});

// GOOD: batch all reads, then all writes → one layout
const widths = [...boxes].map(b => b.parentElement.offsetWidth);
boxes.forEach((box, i) => { box.style.width = widths[i] / 2 + 'px'; });

// BETTER for animation: move with transform, not left/top
el.style.transform = 'translateX(200px)';     // composite only`
            }
          ],
          tips: [
            "`will-change: transform` promotes a layer ahead of time. Use it sparingly; every layer costs GPU memory.",
            "Libraries like fastdom schedule reads and writes in separate phases using `requestAnimationFrame`.",
            "Changing a class on `<body>` can restyle the whole page; target the smallest element possible."
          ],
          qa: [
            ["Difference between reflow and repaint?", "**Reflow** (layout) recalculates the geometry of elements: size and position. **Repaint** redraws pixels when only appearance changes, like colour. A reflow is always followed by a repaint, but a repaint does not need a reflow. Reflow is more expensive because it can cascade through the tree."],
            ["What is layout thrashing and how do you fix it?", "It is when code **interleaves DOM writes and layout reads** in a loop. Each read like `offsetHeight` forces the browser to run layout synchronously to return a correct value. Fix it by **batching reads first, then writes**, by caching measurements, or by scheduling writes in `requestAnimationFrame`."],
            ["Why animate `transform` instead of `left`?", "`left` changes geometry, so every frame runs layout, paint and composite on the main thread. `transform` only changes how an already-painted layer is placed, so the **compositor** can animate it on the GPU, even when the main thread is busy. It is smoother and cheaper."],
          ],
          hood: {
            impl: "The browser marks layout as dirty on writes and normally recalculates once per frame. A read forces that work to happen now.",
            diagram: `Thrashing (N layouts per frame)        Batched (1 layout per frame)
┌──────────────────────────────┐       ┌──────────────────────────────┐
│ write → LAYOUT ← read        │       │ read read read read          │
│ write → LAYOUT ← read        │       │ write write write write      │
│ write → LAYOUT ← read        │       │            ▼                 │
│ ...                          │       │ LAYOUT (once, at frame end)  │
└──────────────────────────────┘       └──────────────────────────────┘`,
            points: [
              "The **Performance** panel marks forced layouts with a purple bar and a red warning triangle: “Forced reflow is a likely performance bottleneck”.",
              "Layout cost depends on how much of the tree is dirty; `contain` creates boundaries so changes do not leak out."
            ]
          }
        }
      ]
    },
    {
      g: "JavaScript runtime performance",
      items: [
        {
          id: "main-thread", t: "Long tasks, rAF, idle callbacks & Web Workers", level: "mid",
          tldr: "Keep main-thread tasks under 50 ms: split work, yield between chunks, use `requestAnimationFrame` for visual updates and Workers for heavy computation.",
          points: [
            "At 60 Hz a frame is ~16.7 ms. A **long task** is over **50 ms**; it blocks input and painting for that whole time.",
            "**Yielding**: split work into chunks and give control back (`setTimeout(…, 0)`, `MessageChannel`, or `scheduler.yield()` where supported) so input can run in between.",
            "`requestAnimationFrame(cb)`: runs `cb` **right before the next paint**. Use it for DOM writes and JS animations. It pauses in background tabs.",
            "`requestIdleCallback(cb)`: runs when the browser is idle, with a deadline. Use it for low-priority work like analytics. Not for DOM writes; not supported in older Safari.",
            "**Web Workers** run JS on another thread and talk via `postMessage` (structured clone or transferable objects). No DOM access.",
            "Debounce/throttle event handlers, and avoid heavy work in `scroll`/`resize`/`input` handlers."
          ],
          table: {
            head: ["API", "Runs when", "Good for"],
            rows: [
              ["`setTimeout(fn, 0)`", "Next macrotask (≥ ~0–4 ms)", "Yielding to let input run"],
              ["`queueMicrotask` / promise", "Before the browser can render", "Not for yielding (still blocks)"],
              ["`requestAnimationFrame`", "Just before next paint", "Animations, batched DOM writes"],
              ["`requestIdleCallback`", "When idle (with deadline)", "Analytics, prefetch, low-priority work"],
              ["Web Worker", "In parallel on another thread", "Parsing, crypto, image processing"]
            ]
          },
          code: [
            {
              title: "Chunking a long task so input can run between chunks (Node demo)",
              src: `// setImmediate plays the role of a browser macrotask here.
const yieldToEventLoop = () => new Promise(r => setImmediate(r));
const log = [];

async function processAll(items, chunkSize) {
  for (let i = 0; i < items.length; i += chunkSize) {
    items.slice(i, i + chunkSize).forEach(x => x * x);   // the "work"
    log.push('chunk ' + (i / chunkSize + 1));
    await yieldToEventLoop();                            // let others run
  }
}

setImmediate(() => log.push('click handled'));   // user input arrives
processAll([1, 2, 3, 4, 5, 6], 2).then(() => console.log(log.join(' | ')));`,
              out: `chunk 1 | click handled | chunk 2 | chunk 3`
            },
            {
              title: "rAF animation and a Web Worker (browser)",
              src: `// Smooth animation tied to the display refresh rate
function animate(el, duration) {
  const start = performance.now();
  function frame(now) {
    const p = Math.min((now - start) / duration, 1);
    el.style.transform = \`translateX(\${p * 300}px)\`;
    if (p < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// Heavy work off the main thread
const worker = new Worker(new URL('./parse-worker.js', import.meta.url), { type: 'module' });
worker.postMessage(hugeCsvText);
worker.onmessage = e => renderTable(e.data);

// parse-worker.js
// self.onmessage = e => self.postMessage(parseCsv(e.data));`
            }
          ],
          tips: [
            "Microtasks do **not** yield: a long chain of `await`s on resolved promises still blocks rendering.",
            "Transfer large `ArrayBuffer`s to workers (`postMessage(buf, [buf])`) instead of copying them.",
            "`setInterval` animations drift and run in hidden tabs; `requestAnimationFrame` syncs with the display and pauses when hidden."
          ],
          qa: [
            ["What is a long task and why does it matter?", "Any task that keeps the main thread busy for **more than 50 ms**. During it the browser cannot handle input or paint, so clicks feel delayed and animations stutter. Long tasks are the main cause of poor **INP**. Fix them by breaking work up, yielding, deferring non-urgent work, or moving it to a Worker."],
            ["Difference between `requestAnimationFrame` and `setTimeout` for animations?", "`requestAnimationFrame` runs your callback **just before the next repaint**, matched to the display refresh rate, and is paused in background tabs. `setTimeout` fires on its own schedule, so frames can be missed or doubled, causing jank, and it keeps running when hidden. Use rAF for visual updates."],
            ["When would you use `requestIdleCallback`?", "For **low-priority, non-visual work** that can wait: sending analytics, warming caches, prefetching. The callback receives a deadline (`timeRemaining()`), so you do small pieces and reschedule. Pass a `timeout` if it must eventually run. Do not mutate the DOM there; schedule that with rAF."],
            ["What are the limits of Web Workers?", "No DOM, no `window`, and no synchronous access to main-thread state. Communication is by `postMessage`, which **copies** data via structured clone unless you transfer buffers. Starting a worker has a cost, so it pays off for heavy CPU work (parsing, compression, image processing), not tiny tasks."]
          ]
        },
        {
          id: "debounce-throttle-memo", t: "Debounce, throttle & memoization", level: "basic",
          tldr: "Debounce waits until events stop, throttle limits the rate, memoization caches results of pure functions.",
          points: [
            "**Debounce**: run once after the calls stop for `wait` ms. Use for search-as-you-type, auto-save, resize end.",
            "**Throttle**: run at most once every `wait` ms while calls keep coming. Use for scroll position, mouse move, rate-limited APIs.",
            "**Memoization**: store results by input so repeated calls are free. Only safe for **pure** functions; bound the cache size.",
            "In React, `useMemo`/`useCallback`/`React.memo` are memoization for renders; they add overhead, so use them where profiling shows a need.",
            "For visual updates, throttling with `requestAnimationFrame` (one update per frame) is often better than a fixed time interval."
          ],
          code: [
            {
              title: "Debounce vs throttle with a fake clock",
              src: `function debounce(fn, wait) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), wait); };
}

function throttle(fn, wait, now = Date.now) {
  let last = -Infinity;
  return (...args) => {
    if (now() - last >= wait) { last = now(); fn(...args); }
  };
}

// Throttle: simulate events every 30 ms for 200 ms, limit 100 ms
let clock = 0;
const fired = [];
const onScroll = throttle(t => fired.push(t), 100, () => clock);
for (clock = 0; clock <= 200; clock += 30) onScroll(clock);
console.log('throttle fired at', fired);

// Debounce: three quick keystrokes produce one search
const search = debounce(q => console.log('search for', q), 50);
search('r'); search('re'); search('rea');`,
              out: `throttle fired at [ 0, 120 ]
search for rea`
            },
            {
              title: "Memoization cuts repeated work",
              src: `function memoize(fn) {
  const cache = new Map();
  return n => {
    if (!cache.has(n)) cache.set(n, fn(n));
    return cache.get(n);
  };
}

let calls = 0;
const slowFib = n => { calls++; return n < 2 ? n : slowFib(n - 1) + slowFib(n - 2); };
console.log(slowFib(25), 'calls:', calls);

calls = 0;
const fastFib = memoize(n => { calls++; return n < 2 ? n : fastFib(n - 1) + fastFib(n - 2); });
console.log(fastFib(25), 'calls:', calls);
console.log(fastFib(25), 'calls after 2nd run:', calls);`,
              out: `75025 calls: 242785
75025 calls: 26
75025 calls after 2nd run: 26`
            }
          ],
          tips: [
            "Debounced handlers can feel unresponsive; give instant visual feedback (e.g. a spinner) and debounce only the expensive part.",
            "A memo cache keyed by objects should use `WeakMap` so the cache does not keep them alive."
          ],
          qa: [
            ["Difference between debounce and throttle?", "**Debounce** delays the call until there has been a quiet period of `wait` ms, so a burst of events produces **one** call at the end. **Throttle** guarantees at most one call per `wait` ms during the burst, so you get **regular** calls. Search box → debounce. Scroll-based progress bar → throttle."],
            ["When is memoization a bad idea?", "When the function is **impure** (depends on time, random or external state), when inputs rarely repeat (the cache only costs memory), when computing the key is as expensive as the work, or when the cache grows without bound and leaks memory. Use an LRU or `WeakMap` to bound it."],
            ["How would you implement scroll handling efficiently?", "Register the listener with `{ passive: true }`, do minimal work in it (just record the position), and apply visual changes once per frame via `requestAnimationFrame`. For visibility checks use **IntersectionObserver** instead of scroll math."]
          ]
        },
        {
          id: "virtualization", t: "List virtualization & DOM size", level: "adv",
          tldr: "Render only the rows that are visible (plus a small buffer) so a 100k-row list costs the same as a 20-row list.",
          points: [
            "Large DOMs slow down style, layout, memory and every query. Lighthouse warns at roughly **1,400 elements**.",
            "**Windowing/virtualization**: compute which items fall inside the viewport from `scrollTop`, render only those, and use a spacer (or `transform`) to keep the total scroll height.",
            "Add an **overscan** buffer of a few rows above and below so fast scrolling does not show blank space.",
            "Variable-height rows need measurement and a position cache; fixed heights make the math trivial.",
            "Libraries: react-window, react-virtual (TanStack Virtual), vue-virtual-scroller. CSS `content-visibility: auto` is a lighter alternative for long documents.",
            "Trade-offs: browser find-in-page (Ctrl+F) and accessibility tools only see rendered rows."
          ],
          code: {
            title: "Visible window math for fixed-height rows",
            src: `function visibleRange({ scrollTop, viewportHeight, rowHeight, total, overscan = 2 }) {
  const first = Math.floor(scrollTop / rowHeight);
  const visible = Math.ceil(viewportHeight / rowHeight);
  const start = Math.max(0, first - overscan);
  const end = Math.min(total - 1, first + visible + overscan);
  return { start, end, rendered: end - start + 1, offsetY: start * rowHeight, totalHeight: total * rowHeight };
}

console.log(visibleRange({ scrollTop: 0, viewportHeight: 600, rowHeight: 40, total: 100000 }));
console.log(visibleRange({ scrollTop: 40000, viewportHeight: 600, rowHeight: 40, total: 100000 }));`,
            out: `{ start: 0, end: 17, rendered: 18, offsetY: 0, totalHeight: 4000000 }
{
  start: 998,
  end: 1017,
  rendered: 20,
  offsetY: 39920,
  totalHeight: 4000000
}`
          },
          tips: [
            "Give rows a stable `key` (item id, not index) so the framework reuses DOM nodes while scrolling.",
            "Browsers cap element height (millions of px); for extremely long lists, scale the scroll space."
          ],
          qa: [
            ["How would you render a list of 100,000 items smoothly?", "Use **virtualization**: keep a container with the full scroll height, listen to scroll (passive, rAF-throttled), compute the visible index range from `scrollTop / rowHeight`, and render only those rows plus an overscan buffer, positioned with `transform: translateY`. Also paginate or stream data from the server and memoize row components."],
            ["What are the downsides of virtualization?", "Find-in-page and screen readers do not see off-screen rows, variable row heights are hard to measure, scroll position restoration needs extra work, and fast scrolling can show blank areas. For content-heavy pages, `content-visibility: auto` or pagination may be simpler."],
            ["Why is a big DOM slow even if it is not visible?", "Every node costs memory, and style recalculation, layout and selector matching scale with the number of nodes affected. Event delegation and `querySelectorAll` also get slower. Hidden but present nodes still participate in many of these steps."]
          ]
        },
        {
          id: "memory-leaks", t: "Memory leaks in the browser", level: "adv",
          tldr: "A leak is memory that stays reachable after you stop needing it, usually via forgotten listeners, timers, caches or detached DOM nodes.",
          points: [
            "JS uses **mark-and-sweep** garbage collection: anything reachable from roots (globals, the stack, active closures, the DOM) stays alive.",
            "Classic leaks: **event listeners** not removed on unmount, **timers/intervals** still running, **detached DOM nodes** still referenced from JS, unbounded **caches/maps**, accidental **globals**, closures capturing large objects, uncleaned **observers** and subscriptions.",
            "SPAs leak more because pages never fully reload. Every route change must clean up.",
            "Use `AbortController` to remove many listeners at once, `WeakMap`/`WeakRef` for caches keyed by objects, and cleanup functions in `useEffect`.",
            "Diagnose with DevTools **Memory**: take heap snapshots before and after an action, compare, and look for “Detached” nodes and growing retainers. The Performance monitor shows JS heap and DOM node counts over time."
          ],
          code: [
            {
              title: "Listeners pile up unless removed; AbortController fixes it",
              src: `const bus = new EventTarget();
const count = { n: 0 };

function mountLeaky() {
  const bigData = new Array(1e5).fill('x');          // captured by the closure
  bus.addEventListener('tick', () => bigData.length && count.n++);
}

function mountClean() {
  const ac = new AbortController();
  bus.addEventListener('tick', () => count.n++, { signal: ac.signal });
  return () => ac.abort();                           // unmount = cleanup
}

for (let i = 0; i < 5; i++) mountLeaky();            // 5 mounts, 0 cleanups
count.n = 0; bus.dispatchEvent(new Event('tick'));
console.log('leaky handlers still firing:', count.n);

const unmounts = [];
for (let i = 0; i < 5; i++) unmounts.push(mountClean());
unmounts.forEach(u => u());
count.n = 0; bus.dispatchEvent(new Event('tick'));
console.log('handlers after clean unmounts:', count.n - 5);`,
              out: `leaky handlers still firing: 5
handlers after clean unmounts: 0`
            },
            {
              title: "Typical React cleanup (browser)",
              src: `useEffect(() => {
  const ac = new AbortController();
  window.addEventListener('resize', onResize, { signal: ac.signal });
  const id = setInterval(poll, 5000);
  const io = new IntersectionObserver(onSeen);
  io.observe(ref.current);
  fetch('/api/data', { signal: ac.signal }).then(r => r.json()).then(setData).catch(() => {});

  return () => { ac.abort(); clearInterval(id); io.disconnect(); };
}, []);`
            }
          ],
          tips: [
            "A **detached DOM node** is removed from the document but still referenced from JS (e.g. stored in an array), so it and its subtree cannot be collected.",
            "`console.log` of objects in DevTools keeps them alive while the console is open; do not trust heap numbers with logs everywhere."
          ],
          qa: [
            ["What are common causes of memory leaks in a frontend app?", "Event listeners and subscriptions not removed on unmount, `setInterval`/`setTimeout` never cleared, **detached DOM nodes** kept in variables, global variables, unbounded caches or Maps, closures holding big data, and observers (`IntersectionObserver`, `ResizeObserver`) never disconnected."],
            ["How do you find a memory leak?", "Reproduce the suspected action (e.g. open and close a modal 10 times). In DevTools **Memory**, take a heap snapshot before and after, forcing GC each time, and use the **Comparison** view to see which objects grew. Search for “Detached” elements and inspect the **retainers** path to find what keeps them alive. The Performance monitor helps spot steady growth in heap size or DOM nodes."],
            ["How does `WeakMap` help avoid leaks?", "A `WeakMap` holds its keys **weakly**: if the key object is no longer reachable elsewhere, the entry can be garbage collected. That makes it ideal for attaching metadata or caching results per DOM node or object without keeping them alive. Keys must be objects and it is not iterable."]
          ]
        }
      ]
    },
    {
      g: "Core Web Vitals & measurement",
      items: [
        {
          id: "core-web-vitals", t: "Core Web Vitals: LCP, INP, CLS", level: "basic",
          tldr: "Three user-centric metrics for loading (LCP), responsiveness (INP) and visual stability (CLS), judged at the 75th percentile of real users.",
          points: [
            "**LCP (Largest Contentful Paint)**: when the largest image or text block in the viewport is rendered. Good ≤ **2.5 s**.",
            "**INP (Interaction to Next Paint)**: latency from a click, tap or key press until the next frame is painted, taken as (roughly) the worst interaction of the visit. Good ≤ **200 ms**.",
            "**CLS (Cumulative Layout Shift)**: a unitless score for unexpected layout movement, using the largest burst (session window) of shifts. Good ≤ **0.1**.",
            "A page **passes** if all three are “good” at the **75th percentile**, measured separately for mobile and desktop.",
            "INP replaced **FID** in **March 2024**. FID only measured the input delay of the first interaction.",
            "Supporting metrics: **TTFB** (server/network), **FCP** (first content), **TBT** (lab proxy for responsiveness), Speed Index."
          ],
          table: {
            title: "Thresholds (from web.dev)",
            head: ["Metric", "Measures", "Good", "Needs improvement", "Poor"],
            rows: [
              ["LCP", "Loading", "≤ 2.5 s", "2.5–4 s", "> 4 s"],
              ["INP", "Responsiveness", "≤ 200 ms", "200–500 ms", "> 500 ms"],
              ["CLS", "Visual stability", "≤ 0.1", "0.1–0.25", "> 0.25"],
              ["FCP (supporting)", "First content", "≤ 1.8 s", "1.8–3 s", "> 3 s"],
              ["TTFB (supporting)", "Server response", "≤ 0.8 s", "0.8–1.8 s", "> 1.8 s"]
            ]
          },
          code: {
            title: "Rating field samples at p75",
            src: `const THRESHOLDS = { LCP: [2500, 4000], INP: [200, 500], CLS: [0.1, 0.25] };

function p75(values) {
  const s = [...values].sort((a, b) => a - b);
  return s[Math.ceil(0.75 * s.length) - 1];
}
function rate(metric, v) {
  const [good, poor] = THRESHOLDS[metric];
  return v <= good ? 'good' : v <= poor ? 'needs improvement' : 'poor';
}

const field = {
  LCP: [1800, 2100, 2300, 2600, 3900, 1500, 2200, 2400],
  INP: [80, 120, 640, 150, 90, 210, 180, 60],
  CLS: [0, 0.02, 0.05, 0.3, 0.01, 0.08, 0.12, 0],
};
for (const [m, vals] of Object.entries(field)) {
  const v = p75(vals);
  console.log(m.padEnd(4), String(v).padStart(5), rate(m, v));
}`,
            out: `LCP   2400 good
INP    180 good
CLS   0.08 good`
          },
          tips: [
            "Lighthouse cannot measure INP (no real user); it reports **TBT** as the lab proxy.",
            "CLS ignores shifts within **500 ms** after a user input, so expanding an accordion on click is fine.",
            "Do not quote stale numbers: FID's old threshold was 100 ms; INP's is 200 ms."
          ],
          qa: [
            ["What are Core Web Vitals and their thresholds?", "Google's three key user-experience metrics. **LCP** for loading: good ≤ 2.5 s. **INP** for responsiveness: good ≤ 200 ms. **CLS** for visual stability: good ≤ 0.1. They are evaluated at the **75th percentile** of real page loads, split by mobile and desktop, and a page passes only if all three are good."],
            ["Why did INP replace FID?", "**FID** only measured the delay before the **first** interaction's handler started. It ignored handler run time, the time to paint, and every later interaction, so most sites passed it easily. **INP** measures the full latency (input delay + processing + presentation delay) of **all** interactions and reports roughly the worst one, which matches how responsive a page really feels. It became a Core Web Vital in March 2024."],
            ["Why the 75th percentile and not the average?", "Averages hide the slow experiences. p75 means **most users (3 in 4)** get at least that experience, while not being dominated by extreme outliers like p99. It is a balance between being strict and being stable."],
            ["What counts as the LCP element?", "The largest visible `<img>`, `<image>` inside SVG, `<video>` poster, element with a CSS `background-image` loaded via `url()`, or block of text, measured within the viewport. The candidate can change as the page loads; the final one is reported when the user first interacts or the page is hidden."]
          ]
        },
        {
          id: "improving-vitals", t: "Fixing LCP, INP & CLS", level: "adv",
          tldr: "LCP: get the hero resource early and small. INP: shorten main-thread work around interactions. CLS: reserve space and avoid late-inserted content.",
          points: [
            "**LCP breakdown**: TTFB + resource load delay + resource load time + element render delay. Find which part is large before fixing.",
            "LCP fixes: make the hero image discoverable in HTML (not lazy, not set by JS), add `fetchpriority=\"high\"` or `preload`, serve AVIF/WebP sized correctly from a CDN, reduce render-blocking CSS/JS, SSR the hero content.",
            "**INP breakdown**: input delay (main thread busy) + processing time (your handlers) + presentation delay (style/layout/paint of the next frame).",
            "INP fixes: break up long tasks and yield, do the minimum in handlers then defer the rest, avoid huge re-renders (memoize, virtualize), reduce DOM size, move work to workers, cut third-party scripts.",
            "**CLS** fixes: set `width`/`height` or `aspect-ratio` on images, videos and iframes, reserve space for ads/embeds, do not insert banners above existing content, use `font-display` with metric-matched fallbacks, animate with `transform`.",
            "Pages restored from the **bfcache** load instantly; avoid `unload` listeners and `Cache-Control: no-store` on HTML where possible so pages stay eligible."
          ],
          table: {
            title: "Symptom → likely cause → fix",
            head: ["Symptom", "Likely cause", "Fix"],
            rows: [
              ["High TTFB", "Slow server, no CDN, redirects", "Edge caching, SSG/ISR, fewer redirects"],
              ["Late LCP, fast TTFB", "Hero image discovered late / lazy", "Image in HTML, `fetchpriority`, preload"],
              ["Blank page for seconds", "CSR + big bundle, blocking CSS", "SSR/SSG, code splitting, critical CSS"],
              ["Clicks feel laggy", "Long tasks, hydration, third parties", "Yield, split, workers, defer 3rd party"],
              ["Content jumps", "Images without size, ads, fonts", "Dimensions, reserved slots, font fallbacks"],
              ["Slow over time, crashes", "Memory leak", "Heap snapshots, cleanup listeners/timers"]
            ]
          },
          code: [
            {
              title: "Hero image done right",
              lang: "html",
              src: `<!-- LCP image: in the HTML, eager, high priority, sized, modern formats -->
<picture>
  <source type="image/avif" srcset="/hero-800.avif 800w, /hero-1600.avif 1600w" sizes="100vw">
  <source type="image/webp" srcset="/hero-800.webp 800w, /hero-1600.webp 1600w" sizes="100vw">
  <img src="/hero-1600.jpg" alt="Product" width="1600" height="900"
       fetchpriority="high" decoding="async">
</picture>

<!-- Below the fold: lazy, but still sized to avoid CLS -->
<img src="/gallery-1.webp" alt="" width="400" height="300" loading="lazy">`
            },
            {
              title: "Yielding inside an event handler to improve INP (browser)",
              src: `const yieldToMain = () =>
  globalThis.scheduler?.yield ? scheduler.yield() : new Promise(r => setTimeout(r, 0));

button.addEventListener('click', async () => {
  button.classList.add('loading');       // 1. instant visual feedback
  await yieldToMain();                   // 2. let the browser paint it
  const result = expensiveFilter(rows);  // 3. heavy work after the paint
  await yieldToMain();
  render(result);
  queueAnalytics('filter-click');        // 4. non-urgent work last
});`
            },
            {
              title: "CLS session windows (Node demo of the scoring rule)",
              src: `// Shifts within 1 s of each other form a window (max 5 s). CLS = largest window sum.
function cls(shifts) {
  let best = 0, cur = 0, winStart = 0, prev = -Infinity;
  for (const { t, value } of shifts) {
    if (t - prev > 1000 || t - winStart > 5000) { cur = 0; winStart = t; }
    cur += value; prev = t;
    best = Math.max(best, cur);
  }
  return +best.toFixed(3);
}

const shifts = [
  { t: 500, value: 0.05 }, { t: 900, value: 0.04 },   // window 1 = 0.09
  { t: 4000, value: 0.12 },                          // window 2 = 0.12
  { t: 9000, value: 0.03 }, { t: 9500, value: 0.02 }  // window 3 = 0.05
];
console.log('CLS =', cls(shifts));`,
              out: `CLS = 0.12`
            }
          ],
          tips: [
            "`loading=\"lazy\"` on the LCP image is one of the most common LCP regressions.",
            "Third-party tags (chat widgets, A/B testing, tag managers) are a frequent hidden cause of bad INP and LCP. Load them `async`/`defer`, after consent, or behind a **facade** (e.g. a static video thumbnail until clicked).",
            "Fonts swapping in can cause CLS; use `size-adjust` on the fallback `@font-face` to match metrics."
          ],
          qa: [
            ["Your LCP is 4.5 s on mobile. How do you approach it?", "First check field data and identify the **LCP element**. Then split LCP into **TTFB, load delay, load time and render delay** using DevTools or the web-vitals attribution build. If TTFB is high, fix server/CDN caching. If load delay is high, make the image discoverable in HTML and add `fetchpriority=\"high\"` or a preload. If load time is high, compress, resize and use AVIF/WebP. If render delay is high, reduce render-blocking CSS/JS or SSR the content. Then verify in the field."],
            ["INP is 450 ms. What do you look for?", "Find the slow interactions from RUM (web-vitals attribution or LoAF data), then reproduce in the DevTools Performance panel. Look at the three phases: **input delay** (other long tasks running, e.g. third-party scripts or hydration), **processing time** (heavy handlers, big framework re-renders), and **presentation delay** (large DOM, expensive layout). Fix by yielding, giving immediate feedback, debouncing, memoizing or virtualizing, and moving work to workers."],
            ["How do you prevent layout shifts?", "Always set **dimensions** (`width`/`height` or `aspect-ratio`) for images, videos, iframes and ad slots. Reserve space for content that loads later, use skeletons of the right size, insert new content below the viewport or in response to user input, avoid animating layout properties, and handle fonts with `font-display` and metric-adjusted fallbacks."],
            ["What is `fetchpriority`?", "An attribute (on `img`, `link`, `script` and an option for `fetch()`) that hints the **relative priority** of a request: `high`, `low` or `auto`. Setting `fetchpriority=\"high\"` on the LCP image makes the browser fetch it before other images instead of waiting for layout to discover it's in the viewport."]
          ]
        },
        {
          id: "measuring", t: "Measuring: Lighthouse, DevTools, RUM & PerformanceObserver", level: "adv",
          tldr: "Use lab tools to debug and field data (RUM) to know what users experience; the Performance APIs feed both.",
          points: [
            "**Lab data**: Lighthouse, PageSpeed Insights (lab part), WebPageTest, DevTools. Controlled device and network, reproducible, great for debugging and CI budgets.",
            "**Field data / RUM**: real users on real devices. Sources: **CrUX** (Chrome UX Report, shown in PageSpeed Insights and Search Console) and your own RUM via the `web-vitals` library or a vendor.",
            "**DevTools Performance panel**: record a trace to see the main thread flame chart, long tasks (red corners), layout/paint events, network waterfall, and live Core Web Vitals.",
            "**Performance APIs**: Navigation Timing, Resource Timing, User Timing (`performance.mark/measure`), Long Tasks and **Long Animation Frames (LoAF)**, Event Timing, Largest Contentful Paint, Layout Instability.",
            "`PerformanceObserver` subscribes to these entries. Use `buffered: true` to also receive entries recorded before you subscribed.",
            "Set **performance budgets** (bundle size, LCP) and enforce them in CI with Lighthouse CI or bundler limits."
          ],
          table: {
            head: ["", "Lab", "Field (RUM)"],
            rows: [
              ["Examples", "Lighthouse, WebPageTest, DevTools", "CrUX, web-vitals + analytics, RUM vendors"],
              ["Conditions", "One simulated device/network", "Real devices, networks, user behaviour"],
              ["INP", "Not available (use TBT)", "Yes"],
              ["Best for", "Debugging, regression tests in CI", "Truth about users, prioritising work"],
              ["Weakness", "May not match reality", "Noisy, needs traffic, harder to debug"]
            ]
          },
          code: [
            {
              title: "PerformanceObserver and the web-vitals library (browser)",
              src: `// Raw API: largest contentful paint candidates
new PerformanceObserver(list => {
  const last = list.getEntries().at(-1);
  console.log('LCP candidate', last.startTime, last.element);
}).observe({ type: 'largest-contentful-paint', buffered: true });

// Long tasks (> 50 ms) on the main thread
new PerformanceObserver(list => {
  list.getEntries().forEach(e => console.log('long task', e.duration));
}).observe({ type: 'longtask', buffered: true });

// Custom timing
performance.mark('filter-start');
applyFilter();
performance.mark('filter-end');
performance.measure('filter', 'filter-start', 'filter-end');

// Production RUM: let the library handle edge cases
import { onLCP, onINP, onCLS } from 'web-vitals';
const send = m => navigator.sendBeacon('/rum', JSON.stringify(m));
onLCP(send); onINP(send); onCLS(send);`
            },
            {
              title: "User Timing works in Node too",
              src: `const { performance } = require('node:perf_hooks');

performance.mark('start');
let sum = 0;
for (let i = 0; i < 1e6; i++) sum += i;
performance.mark('end');
const m = performance.measure('loop', 'start', 'end');

console.log(m.name, m.entryType, typeof m.duration, m.duration >= 0);`,
              out: `loop measure number true`
            }
          ],
          tips: [
            "Lighthouse scores vary run to run; compare medians of several runs and do not chase 100.",
            "Use `navigator.sendBeacon` (or `fetch` with `keepalive`) on `visibilitychange` to send metrics reliably when the page is hidden.",
            "Test on a mid-range Android with CPU throttling; a fast laptop hides most problems.",
            "Audit process: field data → reproduce in lab → diagnose (waterfall, main thread) → fix biggest win → budget in CI → verify in the field (CrUX is a rolling 28-day window)."
          ],
          qa: [
            ["Difference between lab data and field data?", "**Lab data** comes from a controlled test (Lighthouse, WebPageTest) on one device and network profile. It is reproducible and great for debugging. **Field data** (RUM, CrUX) is collected from real users and shows actual experience across devices and networks. Google's ranking signal uses field data. They often disagree, so you fix with lab tools and confirm in the field."],
            ["How would you set up Real User Monitoring?", "Add the **web-vitals** library (attribution build for debugging info), report LCP, INP, CLS, TTFB and FCP with page URL, device type and connection info, and send them with `sendBeacon` when the page is hidden. Aggregate at p75 per page template and device in a dashboard, and alert on regressions after releases."],
            ["What is Total Blocking Time (TBT)?", "A lab metric: the sum of the part of each long task **beyond 50 ms** between FCP and Time to Interactive. A 120 ms task adds 70 ms. It correlates with INP and is the main responsiveness signal in Lighthouse because the lab has no real user interactions."],
            ["“Our homepage is slow.” Walk me through how you'd investigate.", "I'd first ask **slow for whom and on what metric**: check CrUX/RUM for LCP, INP and CLS by device. Then reproduce on a throttled mobile profile with Lighthouse and the Performance panel. I'd read the network waterfall for TTFB, render-blocking resources and late LCP discovery, and the main thread for long tasks and third-party costs. I'd fix the largest bottleneck first, add a budget in CI to prevent regressions, and confirm the improvement in field data."],
            ["What is a performance budget?", "A **limit agreed by the team** on metrics that affect speed: bytes (JS ≤ X KB), counts (requests, fonts), or timings (LCP ≤ 2.5 s on a mid-range phone). It is checked automatically in CI, so a PR that exceeds the budget fails or warns. It turns performance from a one-time project into an ongoing constraint."]
          ]
        }
      ]
    },
    {
      g: "Loading optimizations",
      items: [
        {
          id: "resource-hints", t: "Resource hints: preload, prefetch, preconnect", level: "mid",
          tldr: "Hints tell the browser about future needs: connect early, fetch critical files now, or fetch likely-next files when idle.",
          points: [
            "`dns-prefetch`: resolve DNS for an origin early. Cheap; good fallback for many third-party origins.",
            "`preconnect`: DNS + TCP + TLS early for an origin you will use soon (CDN, font host). Keep it to a few critical origins; unused connections waste resources.",
            "`preload`: fetch a resource needed **for this page** with high priority, e.g. a hero image, a font referenced deep in CSS. Requires a correct `as` (and `crossorigin` for fonts).",
            "`modulepreload`: preload an ES module and its parsing, so a later `import` is instant.",
            "`prefetch`: low-priority fetch for a **future navigation** (next page's JS). Stored in HTTP cache.",
            "**Speculation Rules** (`<script type=\"speculationrules\">`, Chromium) can prefetch or **prerender** whole next pages for near-instant navigations. **103 Early Hints** lets the server send preload/preconnect before the HTML is ready."
          ],
          table: {
            head: ["Hint", "What it does", "Priority", "Use for"],
            rows: [
              ["`dns-prefetch`", "DNS lookup only", "Low cost", "Many third-party origins"],
              ["`preconnect`", "DNS + TCP + TLS", "Immediate", "1–3 critical origins"],
              ["`preload`", "Fetch now, current page", "High (by `as`)", "Late-discovered critical files"],
              ["`modulepreload`", "Fetch + parse module", "High", "Critical ES module graphs"],
              ["`prefetch`", "Fetch for next page", "Lowest/idle", "Likely next route"]
            ]
          },
          code: {
            lang: "html",
            src: `<link rel="preconnect" href="https://cdn.example.com">
<link rel="dns-prefetch" href="https://analytics.example.com">

<!-- font hidden inside CSS: preload it, crossorigin is required for fonts -->
<link rel="preload" href="/fonts/inter-var.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/hero.avif" as="image" fetchpriority="high">

<link rel="modulepreload" href="/js/app.mjs">
<link rel="prefetch" href="/js/checkout.chunk.js">

<script type="speculationrules">
{ "prerender": [{ "where": { "href_matches": "/product/*" }, "eagerness": "moderate" }] }
</script>`
          },
          tips: [
            "Preloading too much steals bandwidth from truly critical resources and can make LCP worse.",
            "A preload not used within a few seconds triggers a console warning; it means the hint is wrong.",
            "A font preload without `crossorigin` is fetched twice."
          ],
          qa: [
            ["Difference between `preload` and `prefetch`?", "`preload` is for a resource the **current page** definitely needs soon; it is fetched immediately at high priority. `prefetch` is a hint for a resource a **future navigation** will probably need; it is fetched at the lowest priority when the browser is idle. Misusing preload hurts the current page; misusing prefetch just wastes some bandwidth."],
            ["When would you use `preconnect`?", "When you know the page will soon request something from another origin, like a CDN, an API or a font host, but the URL is discovered late. `preconnect` does DNS, TCP and TLS ahead of time, saving one to three round trips (hundreds of ms on mobile). Limit it to a few origins."],
            ["What is 103 Early Hints?", "An informational HTTP status the server can send **before** the final response, containing `Link` headers for preload or preconnect. While the server is still generating the HTML (slow TTFB), the browser can already start fetching CSS or connecting to origins."]
          ]
        },
        {
          id: "bundling", t: "Code splitting, tree shaking, minification & compression", level: "mid",
          tldr: "Ship less JavaScript: split by route and feature, drop unused code, minify, and compress with Brotli.",
          points: [
            "JS is the most expensive byte: it must be downloaded, **parsed, compiled and executed** on the main thread, unlike an image of the same size.",
            "**Code splitting**: break the bundle into chunks loaded on demand with dynamic `import()`. Split by **route** first, then by heavy features (charts, editors, modals). `React.lazy` + `Suspense` wrap this in React.",
            "**Tree shaking**: bundlers (Rollup, webpack, esbuild, Vite) remove exports that are never imported. Needs **static ESM** and side-effect-free modules (`\"sideEffects\": false` in package.json).",
            "**Minification** (Terser, esbuild, SWC) shortens names and removes whitespace and dead code.",
            "**Compression**: Brotli (`br`) is usually 15–25% smaller than gzip for text. Newer browsers also accept **Zstandard** (`zstd`). Pre-compress static assets at build time.",
            "Audit with a bundle analyzer, replace heavy libraries (moment → date-fns/Temporal-ready APIs), and serve modern ES syntax instead of heavy polyfills."
          ],
          code: [
            {
              title: "Route- and interaction-based splitting (browser / React)",
              src: `// Load the chart library only when the user opens the report
button.addEventListener('click', async () => {
  const { renderChart } = await import('./chart.js');   // separate chunk
  renderChart(data);
});

// React: route-level splitting
const Settings = React.lazy(() => import('./pages/Settings'));
<Suspense fallback={<Spinner />}><Settings /></Suspense>;

// Tree-shakable import: only debounce ends up in the bundle
import { debounce } from 'lodash-es';      // vs: import _ from 'lodash'`
            },
            {
              title: "How much compression saves (Node zlib)",
              src: `const zlib = require('node:zlib');

const css = '.btn{color:#fff;background:#0f766e;padding:8px 16px;border-radius:4px}\\n'.repeat(500);
const raw = Buffer.byteLength(css);
const gz = zlib.gzipSync(css, { level: 9 }).length;
const br = zlib.brotliCompressSync(css).length;

console.log('raw bytes:', raw);
console.log('gzip smaller than raw:', gz < raw / 10);
console.log('brotli <= gzip:', br <= gz);`,
              out: `raw bytes: 35500
gzip smaller than raw: true
brotli <= gzip: true`
            }
          ],
          tips: [
            "Over-splitting creates many tiny requests and waterfalls; group into sensibly sized chunks.",
            "CommonJS `require` is dynamic, so bundlers cannot tree-shake it reliably.",
            "Do not compress already-compressed formats (JPEG, PNG, WOFF2, video)."
          ],
          qa: [
            ["What is code splitting and how do you do it?", "Breaking a single large bundle into smaller chunks that load **on demand**. You use dynamic `import()`, which bundlers turn into separate files. Split by **route** (each page its own chunk), by **component** (heavy modals, charts, editors) and separate **vendor** code for better caching. It reduces initial JS so the page becomes interactive sooner."],
            ["What is tree shaking and what breaks it?", "Dead-code elimination based on **static ES module** `import`/`export` analysis: unused exports are dropped. It breaks with CommonJS, with modules that have **side effects** at import time (unless marked), with `import *` used dynamically, and with libraries shipping a single prebuilt bundle. Use ESM builds like `lodash-es` and named imports."],
            ["Why is 200 KB of JS worse than a 200 KB image?", "The image is decoded off the main thread and does not block interaction. JS must be **parsed, compiled and executed** on the main thread, which on a mid-range phone can take hundreds of milliseconds and delays interactivity (TBT, INP)."],
            ["gzip vs Brotli?", "Both are lossless compression for text. **Brotli** uses a built-in dictionary of common web strings and better algorithms, so it usually gives smaller files, especially at high levels for static assets. It is supported by all modern browsers over HTTPS. gzip is the universal fallback. Servers pick using the `Accept-Encoding` request header."]
          ]
        },
        {
          id: "images-lazy", t: "Images, lazy loading & media", level: "basic",
          tldr: "Images are usually the heaviest bytes: pick the right format, size them per device, lazy-load off-screen ones, and always reserve their space.",
          points: [
            "**Formats**: AVIF (best compression, slower to encode) > WebP > JPEG for photos; SVG for icons/logos; PNG only when lossless with transparency is needed. Use `<picture>` for fallbacks.",
            "**Responsive images**: `srcset` + `sizes` let the browser choose the right resolution for the screen and DPR; never ship a 3000px image to a 400px slot.",
            "**Native lazy loading**: `loading=\"lazy\"` on `<img>` and `<iframe>` defers off-screen ones. Do **not** use it on the LCP/hero image.",
            "**IntersectionObserver** gives custom lazy loading, infinite scroll and visibility analytics without scroll listeners.",
            "Set `width`/`height` attributes (or CSS `aspect-ratio`) so the browser reserves space and avoids CLS.",
            "Replace GIFs with `<video autoplay muted loop playsinline>`; serve images from an image CDN that resizes and converts automatically."
          ],
          table: {
            head: ["Format", "Best for", "Notes"],
            rows: [
              ["AVIF", "Photos, rich images", "Smallest files; slower encoding; widely supported now"],
              ["WebP", "Photos and graphics", "Very broad support; good default fallback"],
              ["JPEG", "Legacy fallback for photos", "Use progressive + good quality setting"],
              ["PNG", "Lossless, sharp edges + alpha", "Often much larger; try WebP lossless"],
              ["SVG", "Icons, logos, illustrations", "Vector, scales freely; minify; can inline"]
            ]
          },
          code: {
            title: "IntersectionObserver lazy loading (browser)",
            src: `const io = new IntersectionObserver((entries, obs) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    const img = e.target;
    img.src = img.dataset.src;          // start the real download
    obs.unobserve(img);
  }
}, { rootMargin: '200px' });            // begin loading slightly before visible

document.querySelectorAll('img[data-src]').forEach(img => io.observe(img));`
          },
          tips: [
            "`decoding=\"async\"` lets the browser decode images off the critical path.",
            "CSS background images are not discovered by the preload scanner; preload them if they are the LCP."
          ],
          qa: [
            ["How do you optimise images on a web page?", "Choose modern **formats** (AVIF/WebP with fallback), **resize** to the displayed size with `srcset`/`sizes`, **compress** with a sensible quality, **lazy-load** below-the-fold images, give the hero image `fetchpriority=\"high\"`, always set **dimensions** to avoid CLS, and serve via a CDN with long cache lifetimes."],
            ["How does native `loading=\"lazy\"` differ from IntersectionObserver?", "Native lazy loading is declarative, needs no JS, and the browser picks the distance threshold based on network speed. **IntersectionObserver** gives full control (custom `rootMargin`, placeholders, animations, analytics) and works for any element, but needs JS and can delay loads if the script is late."],
            ["What do `srcset` and `sizes` do?", "`srcset` lists candidate image files with their widths (`800w`) or densities (`2x`). `sizes` tells the browser how wide the image will be displayed at different viewport widths. With both, the browser picks the smallest file that still looks sharp for that screen and DPR, before layout happens."]
          ]
        },
        {
          id: "fonts", t: "Web font optimization", level: "mid",
          tldr: "Fonts can block text rendering and shift layout; serve WOFF2, subset, preload the critical one, and control the swap with `font-display`.",
          points: [
            "Browsers hide text while a web font loads (**FOIT**, up to ~3 s) unless told otherwise. Swapping fonts late shows **FOUT** and can cause CLS.",
            "`font-display`: `swap` (fallback immediately, swap when loaded), `optional` (use font only if it arrives very fast; no shift), `fallback` (short block, short swap), `block` (long invisible period).",
            "Use **WOFF2** only; it is supported everywhere relevant and compresses best.",
            "**Subset** with `unicode-range` and remove unused glyphs; a **variable font** can replace several weight files.",
            "**Preload** the one or two fonts used above the fold (with `crossorigin`), and self-host or `preconnect` to the font CDN.",
            "Reduce shift with metric overrides on the fallback face: `size-adjust`, `ascent-override`, `descent-override`."
          ],
          code: {
            lang: "css",
            src: `@font-face {
  font-family: "Inter";
  src: url("/fonts/inter-var.woff2") format("woff2");
  font-weight: 100 900;                 /* variable font: one file, all weights */
  font-display: swap;
  unicode-range: U+0000-00FF;           /* Latin subset only */
}

/* Fallback tuned to Inter's metrics to minimise layout shift on swap */
@font-face {
  font-family: "Inter Fallback";
  src: local("Arial");
  size-adjust: 107%;
  ascent-override: 90%;
}

body { font-family: "Inter", "Inter Fallback", system-ui, sans-serif; }`
          },
          tips: [
            "`font-display: optional` gives zero font-related CLS but some first-time visitors see the fallback font.",
            "Google Fonts URLs accept `&display=swap`; self-hosting removes an extra origin entirely.",
            "A system font stack (`system-ui`) costs zero bytes and is a valid performance choice."
          ],
          qa: [
            ["What are FOIT and FOUT?", "**FOIT** (Flash Of Invisible Text): text is hidden until the web font loads. **FOUT** (Flash Of Unstyled Text): text shows in a fallback font first and then swaps. FOIT hurts FCP/LCP; FOUT can cause layout shift. `font-display` lets you choose the trade-off."],
            ["Which `font-display` value would you choose?", "`swap` for brand-critical fonts where showing text immediately matters most, combined with metric-matched fallbacks to limit CLS. `optional` when performance and stability matter more than always showing the custom font. Avoid `block` for body text."],
            ["How do you make fonts load faster?", "Self-host **WOFF2**, **subset** to needed characters, use a **variable font** instead of many weights, **preload** the critical file with `crossorigin`, cache it long-term (it is versioned), and limit the number of families and weights."]
          ]
        }
      ]
    },
    {
      g: "Network, caching & offline",
      items: [
        {
          id: "http-caching", t: "HTTP caching (Cache-Control, ETag) & CDNs", level: "basic",
          tldr: "Cache versioned assets forever and revalidate HTML cheaply; a CDN puts those caches close to users.",
          points: [
            "`Cache-Control: max-age=N`: response is **fresh** for N seconds; no request is made. `s-maxage` applies to shared caches (CDN) only.",
            "`no-cache`: may store, but must **revalidate** with the server before each use. `no-store`: never store (sensitive data). `private`: only the browser may cache, not CDNs. `immutable`: never revalidate while fresh.",
            "**Validators**: `ETag` (content fingerprint) with `If-None-Match`, or `Last-Modified` with `If-Modified-Since`. Match → **304 Not Modified** with no body.",
            "**Cache busting**: put a content hash in file names (`app.4f2a.js`) and cache them for a year with `immutable`. Deploys produce new URLs; HTML points to them.",
            "`stale-while-revalidate=N`: serve a stale copy instantly and refresh in the background.",
            "**CDN**: edge servers cache static (and sometimes dynamic) content close to users, cutting latency and origin load. Purge or use hashed URLs on deploy; use `Vary` carefully (e.g. `Accept-Encoding`)."
          ],
          table: {
            title: "A sensible caching strategy",
            head: ["Resource", "Header", "Why"],
            rows: [
              ["Hashed JS/CSS/fonts/images", "`public, max-age=31536000, immutable`", "URL changes when content changes"],
              ["HTML documents", "`no-cache` + ETag", "Always fresh, but 304 is cheap"],
              ["API JSON (per user)", "`private, no-cache` or short `max-age`", "Must not be shared by CDN"],
              ["Sensitive data (banking)", "`no-store`", "Never written to disk"],
              ["Semi-static data", "`max-age=60, stale-while-revalidate=600`", "Fast and eventually fresh"]
            ]
          },
          code: {
            title: "ETag revalidation end to end (Node http + fetch)",
            src: `const http = require('node:http');
const crypto = require('node:crypto');

const body = JSON.stringify({ version: 42 });
const etag = '"' + crypto.createHash('sha1').update(body).digest('hex').slice(0, 8) + '"';

const server = http.createServer((req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('ETag', etag);
  if (req.headers['if-none-match'] === etag) { res.statusCode = 304; return res.end(); }
  res.end(body);
});

server.listen(0, async () => {
  const url = 'http://localhost:' + server.address().port;
  const r1 = await fetch(url);
  const text = await r1.text();
  console.log('1st:', r1.status, text.length, 'bytes');

  const r2 = await fetch(url, { headers: { 'If-None-Match': r1.headers.get('etag') } });
  console.log('2nd:', r2.status, (await r2.text()).length, 'bytes');
  server.close();
});`,
            out: `1st: 200 14 bytes
2nd: 304 0 bytes`
          },
          tips: [
            "`no-cache` does **not** mean “do not cache”; that is `no-store`. This is asked very often.",
            "Never give long `max-age` to an un-hashed URL like `/app.js`; users get stuck on old code.",
            "Browsers apply heuristic caching when there is no `Cache-Control`; always set it explicitly."
          ],
          qa: [
            ["Difference between `no-cache` and `no-store`?", "`no-cache` lets the browser and CDN **store** the response but requires them to **revalidate** with the server (ETag/Last-Modified) before using it, so you often get a cheap 304. `no-store` forbids storing it anywhere, so every request is a full download. Use `no-store` for sensitive data only."],
            ["How do ETags work?", "The server sends an `ETag` header, a fingerprint of the content. When the cached copy needs revalidation, the browser sends `If-None-Match: <etag>`. If the content has not changed, the server replies **304 Not Modified** with no body and the browser reuses its copy. Otherwise it returns 200 with the new content and a new ETag."],
            ["How do you cache static assets without users getting stale code after a deploy?", "Use **content-hashed filenames** (`main.8c1e.js`) and serve them with `Cache-Control: max-age=31536000, immutable`. Serve the HTML with `no-cache` so it is revalidated every time. A deploy changes the HTML to point at new hashes, so users fetch new files while unchanged chunks remain cached."],
            ["What does a CDN do for performance?", "It caches content at **edge locations** near users, reducing round-trip time and TTFB, absorbs traffic spikes, offloads the origin, and often adds HTTP/3, compression, image optimisation and TLS termination. Dynamic pages can also benefit via edge rendering or `stale-while-revalidate`."]
          ],
          hood: {
            impl: "Every request goes through a chain of caches; freshness rules decide whether the network is touched at all.",
            diagram: `Browser                     CDN edge                 Origin
┌──────────────┐  miss/stale ┌──────────────┐  miss   ┌──────────┐
│ memory/disk  │────────────►│ shared cache │────────►│  server  │
│ HTTP cache   │◄────────────│ (s-maxage)   │◄────────│ ETag     │
└──────────────┘ 200 or 304  └──────────────┘ 200/304 └──────────┘
  fresh (max-age)  → served locally, no request
  stale + ETag     → If-None-Match → 304 (headers only)
  no-store         → always full 200 from network`,
            points: [
              "Order of checks in the browser: service worker (if any) → memory cache → disk (HTTP) cache → network.",
              "Age of a cached response = time since it was fetched (plus the `Age` header from upstream caches); it is fresh while age < max-age."
            ]
          }
        },
        {
          id: "http2-http3", t: "HTTP/1.1 vs HTTP/2 vs HTTP/3", level: "mid",
          tldr: "HTTP/2 multiplexes many requests over one connection; HTTP/3 does the same over QUIC/UDP to avoid TCP head-of-line blocking and speed up connection setup.",
          points: [
            "**HTTP/1.1**: one request at a time per connection; browsers open ~6 connections per origin. This led to hacks: bundling, sprites, domain sharding, inlining.",
            "**HTTP/2**: binary framing, **multiplexed streams** on one TCP connection, **HPACK** header compression, stream prioritisation. Domain sharding becomes harmful.",
            "HTTP/2 still suffers **TCP head-of-line blocking**: one lost packet stalls all streams on the connection.",
            "**HTTP/3**: runs on **QUIC** over UDP. Streams are independent at the transport level, TLS 1.3 is built in (1-RTT setup, 0-RTT on resumption), and connections survive network changes (Wi-Fi → mobile) via connection IDs. Header compression is **QPACK**.",
            "HTTP/2 **server push** has been removed from Chrome; use `preload` and **103 Early Hints** instead.",
            "Even with HTTP/2+, bundling still helps compression and avoids request overhead, but very fine-grained chunks are now affordable."
          ],
          table: {
            head: ["", "HTTP/1.1", "HTTP/2", "HTTP/3"],
            rows: [
              ["Transport", "TCP", "TCP", "QUIC over UDP"],
              ["Parallel requests", "~6 connections/origin", "Multiplexed streams", "Multiplexed, independent streams"],
              ["Head-of-line blocking", "HTTP + TCP level", "TCP level", "None at transport level"],
              ["Header compression", "None", "HPACK", "QPACK"],
              ["Encryption", "Optional (TLS)", "TLS in practice", "TLS 1.3 built in"],
              ["Connection setup", "TCP + TLS (2–3 RTT)", "TCP + TLS", "1 RTT, 0-RTT resume"]
            ]
          },
          tips: [
            "Domain sharding (splitting assets across subdomains) hurts on HTTP/2 because it prevents connection reuse.",
            "Browsers discover HTTP/3 support via the `Alt-Svc` header or DNS HTTPS records, then switch on later connections."
          ],
          qa: [
            ["What problems does HTTP/2 solve compared to HTTP/1.1?", "HTTP/1.1 handles one request per connection at a time, so browsers open ~6 connections and requests queue up. HTTP/2 **multiplexes** many requests as streams over **one connection**, compresses headers with **HPACK**, and uses binary framing. That removes the need for sprites and domain sharding and makes many small files cheaper."],
            ["What is head-of-line blocking and how does HTTP/3 fix it?", "**Head-of-line blocking** is when one stalled item delays everything behind it. HTTP/2 fixed it at the HTTP layer, but TCP delivers bytes in order, so one lost packet still stalls every stream. **HTTP/3** uses **QUIC** on UDP, where each stream is ordered independently, so a loss only affects its own stream."],
            ["Should you still bundle with HTTP/2?", "Yes, but less aggressively. Bundling helps compression and reduces per-request overhead, while code splitting avoids loading unused code. The sweet spot is a moderate number of cacheable chunks rather than one giant file or hundreds of tiny modules."]
          ]
        },
        {
          id: "service-workers-pwa", t: "Service workers & PWAs", level: "adv",
          tldr: "A service worker is a script that sits between the page and the network, enabling offline support, caching strategies, push and background sync.",
          points: [
            "Runs on its own thread, has **no DOM access**, is event-driven (`install`, `activate`, `fetch`, `push`, `sync`) and requires **HTTPS** (except localhost).",
            "**Lifecycle**: register → `install` (pre-cache assets) → waiting (old SW still controls tabs) → `activate` (clean old caches) → controls pages. `skipWaiting()` and `clients.claim()` speed up takeover.",
            "Caching strategies: **cache-first** (hashed static assets), **network-first** (HTML, API with offline fallback), **stale-while-revalidate** (avatars, non-critical data), network-only, cache-only.",
            "Uses the **Cache Storage API**, which is separate from the HTTP cache and fully controlled by your code.",
            "A **PWA** = HTTPS + web app manifest (name, icons, `display`, `start_url`) + service worker. It can be installed and work offline.",
            "Workbox is the common library for strategies, precaching and routing."
          ],
          table: {
            head: ["Strategy", "Flow", "Good for"],
            rows: [
              ["Cache first", "Cache → network on miss", "Versioned JS/CSS, fonts, images"],
              ["Network first", "Network → cache on failure", "HTML pages, critical API data"],
              ["Stale-while-revalidate", "Cache now, update in background", "Avatars, feeds, config"],
              ["Network only", "Always network", "Payments, analytics POSTs"],
              ["Cache only", "Only pre-cached", "App shell in offline mode"]
            ]
          },
          code: {
            title: "Minimal service worker with two strategies (browser)",
            src: `// sw.js
const CACHE = 'static-v3';
const PRECACHE = ['/', '/offline.html', '/app.4f2a.js', '/app.9c1b.css'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(PRECACHE)));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.mode === 'navigate') {                    // HTML: network first
    e.respondWith(fetch(req).catch(() => caches.match('/offline.html')));
  } else if (req.destination === 'script' || req.destination === 'style') {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req)));   // cache first
  }
});

// main.js
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');`
          },
          tips: [
            "A buggy cache-first SW can pin users to old HTML forever; version caches and prefer network-first for navigations.",
            "Navigation preload (`registration.navigationPreload.enable()`) avoids the delay of booting the SW before a network-first request.",
            "The SW file itself should be served with `no-cache` so updates are detected."
          ],
          qa: [
            ["What is a service worker and what can it do?", "A **background script** that acts as a programmable **network proxy** for pages in its scope. It intercepts `fetch` events and can answer from Cache Storage, the network or both. That enables offline pages, custom caching strategies, push notifications and background sync. It has no DOM access, runs on a separate thread and needs HTTPS."],
            ["Explain the service worker lifecycle.", "**Register** from the page. The browser downloads it and fires **install**, where you pre-cache assets. If an older worker controls open tabs, the new one **waits** until those tabs close (or you call `skipWaiting()`). Then **activate** fires, where you delete old caches, and the worker starts controlling pages (immediately with `clients.claim()`). It is terminated when idle and restarted on events."],
            ["Which caching strategy would you use for HTML vs hashed JS?", "HTML: **network-first** with an offline fallback, so users get new deploys. Hashed JS/CSS: **cache-first**, because a hashed URL's content never changes. Frequently updated but non-critical data: **stale-while-revalidate**."],
            ["What makes a web app a PWA?", "Served over **HTTPS**, has a **web app manifest** (name, icons, start URL, display mode) and a **service worker** that provides reliable loading, ideally offline. Then it can be installed to the home screen and launched like a native app."]
          ]
        }
      ]
    },
    {
      g: "Rendering architecture",
      items: [
        {
          id: "rendering-patterns", t: "CSR, SSR, SSG, hydration & islands", level: "mid",
          tldr: "Where and when HTML is generated decides TTFB, LCP and INP: on the client, per request on the server, or at build time, plus how much JS hydrates it.",
          points: [
            "**CSR (client-side rendering)**: server sends an empty shell + JS bundle; the browser fetches data and renders. Slow first load and LCP, weaker SEO without care, cheap servers, rich app-like navigation.",
            "**SSR (server-side rendering)**: HTML generated **per request**. Fast FCP/LCP and good SEO, but higher TTFB and server cost; page needs **hydration** before it is interactive.",
            "**SSG (static generation)**: HTML built at **build time** and served from a CDN. Fastest TTFB; only for content that does not change per user. **ISR** regenerates pages in the background after a revalidate period.",
            "**Hydration**: the client runs the components again to attach event listeners and state to server HTML. Until it finishes, the page looks ready but does not respond: the **uncanny valley**.",
            "**Streaming SSR**: send HTML in chunks (React `Suspense`) so the shell paints early and slow parts arrive later. **Selective hydration** hydrates parts independently, prioritising what the user interacts with.",
            "**Islands architecture** (Astro, Fresh): mostly static HTML with small interactive islands hydrated independently. **React Server Components** keep server-only components out of the client bundle. **Resumability** (Qwik) avoids replaying work on the client."
          ],
          table: {
            head: ["Pattern", "HTML built", "TTFB", "LCP", "JS / INP risk", "Best for"],
            rows: [
              ["CSR", "In browser", "Fast", "Slow", "High", "Dashboards behind login"],
              ["SSR", "Per request", "Slower", "Fast", "Hydration cost", "Personalised, SEO pages"],
              ["SSG", "At build", "Fastest", "Fast", "Low–medium", "Docs, blogs, marketing"],
              ["ISR", "Build + periodic", "Fastest", "Fast", "Low–medium", "Large catalogues"],
              ["Islands", "Build or request", "Fast", "Fast", "Lowest", "Content sites with some widgets"]
            ]
          },
          tips: [
            "Hydration mismatches (server HTML differs from client render, e.g. `Date.now()` or `window` checks) cause errors and re-renders.",
            "SSR does not remove JS cost; it moves first paint earlier. INP can still suffer during hydration.",
            "Choose per route: marketing pages SSG, product pages ISR/SSR, app dashboard CSR."
          ],
          qa: [
            ["Difference between CSR and SSR?", "With **CSR** the server sends a near-empty HTML file and the browser downloads JS, fetches data and builds the DOM, so first content appears late but later navigations are fast. With **SSR** the server sends fully rendered HTML for each request, so content and LCP appear sooner and crawlers see content, but each request costs server time and the page must still **hydrate** before it becomes interactive."],
            ["What is hydration and why can it be slow?", "**Hydration** is the client-side step where the framework re-executes components over server-rendered HTML to attach event handlers and state. It requires downloading, parsing and running the whole component tree's JS, often in one long task, so the page looks ready but ignores clicks. Fixes: streaming and **selective hydration**, partial hydration/**islands**, Server Components, or lazy hydration of below-the-fold parts."],
            ["When would you pick SSG over SSR?", "When content is the **same for all users** and changes rarely (docs, blogs, landing pages). SSG gives the fastest TTFB from a CDN, no server cost per request and high resilience. Use ISR or on-demand revalidation when content updates occasionally; use SSR when content is personalised or must be real-time."],
            ["What is the islands architecture?", "The page is rendered as **static HTML** and only specific interactive components (islands) ship JS and hydrate, each independently and often lazily (on idle or on visible). Most of the page costs zero JS, so it is great for content-heavy sites. Astro is the best-known example."]
          ],
          hood: {
            impl: "The patterns differ in when HTML exists and when JS takes over; the gap between them is where users wait.",
            diagram: `CSR  │ HTML shell │ download JS │ fetch data │ render ▶ FCP=LCP=TTI
SSR  │ server render │ HTML ▶ FCP/LCP │ download JS │ hydrate ▶ TTI
SSG  │ CDN HTML ▶ FCP/LCP │ download JS │ hydrate ▶ TTI
Isl. │ CDN HTML ▶ FCP/LCP │ island JS │ hydrate island ▶ interactive
     └──────────────────────── time ───────────────────────────────►
     ▶ FCP/LCP = content visible     ▶ TTI = page responds to input`,
            points: [
              "The window between visible content and interactivity is the **uncanny valley**; streaming and selective hydration shrink it.",
              "React 18+ `hydrateRoot` with `Suspense` boundaries lets React hydrate the part the user clicks first."
            ]
          }
        }
      ]
    }
  ]
});
