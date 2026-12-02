/* Dev Recall — CSS & Responsive Design interview cheat sheet.
   Sources consulted: MDN Web Docs (cascade, @layer, stacking context, container queries, BFC,
   flexbox, grid, responsive images), web.dev (Learn CSS, rendering performance, responsive images),
   CSS-Tricks (flexbox and grid guides, centering), and common question lists (GeeksforGeeks,
   InterviewBit, roadmap.sh). Written in our own words. Every snippet with `out`
   is executed by tools/check.mjs and must print exactly that output. */
DR.register({
  id: "css-responsive",
  module: "frontend",
  title: "CSS & Responsive Design",
  sub: "Cascade, box model, Flexbox vs Grid, positioning, units and responsive layouts",
  lang: "css",
  intro: "CSS rounds test whether you can **explain why a style wins or loses** and **build a layout without trial and error**. Expect questions on specificity and the cascade, the box model, positioning and `z-index`, Flexbox vs Grid, units, and mobile-first responsive design, plus a live task such as centering a div or building a card grid. Read the 15-minute revision first, then use **Quiz** mode and answer out loud. The CSS snippets are illustrations; the small JS snippets that model CSS rules are executed and verified.",
  quick: [
    "Cascade order: **origin & importance → inline (element-attached) → `@layer` → specificity → source order**. Specificity is only a tie-breaker inside the same origin and layer.",
    "Specificity is a triple **(IDs, classes/attributes/pseudo-classes, types/pseudo-elements)**. `*` and combinators add 0, `:where()` adds 0, and `:is()`/`:not()`/`:has()` take their most specific argument.",
    "Inherited by default: text properties (`color`, `font-*`, `line-height`, `visibility`). Not inherited: box properties (`margin`, `padding`, `border`, `background`, `width`). Use `inherit`, `initial`, `unset` or `revert` to override.",
    "`box-sizing: border-box` makes `width` include padding and border. Set it globally with `*, *::before, *::after { box-sizing: border-box; }`.",
    "Vertical margins of block boxes in normal flow **collapse** to the largest one. Flex/grid items, floats, absolute boxes and a parent with padding, border or a new **BFC** (`display: flow-root`) stop it.",
    "`absolute` is placed against the nearest **positioned ancestor**. `fixed` uses the viewport unless an ancestor has `transform`/`filter`. `sticky` needs a `top` value and breaks inside an `overflow: hidden` ancestor.",
    "`z-index` only compares elements **inside the same stacking context**. `opacity < 1`, `transform`, `filter`, `isolation: isolate` and positioned + `z-index` all create one.",
    "Flexbox is **one-dimensional** (content decides size); Grid is **two-dimensional** (the container defines tracks). `flex: 1` means `1 1 0%`.",
    "Add `min-width: 0` to a flex item (or use `minmax(0, 1fr)` in grid) when long content overflows; the default `min-width: auto` stops items from shrinking below their content.",
    "`repeat(auto-fit, minmax(240px, 1fr))` gives a responsive card grid without media queries. `auto-fill` keeps empty tracks; `auto-fit` collapses them so items stretch.",
    "`em` is relative to the element's font size (the parent's for `font-size` itself); `rem` to the root. Use `rem` for type and spacing, `%`/`fr` for layout, `dvh` instead of `100vh` on mobile.",
    "`clamp(min, preferred, max)` gives fluid type and spacing: `font-size: clamp(1rem, 0.5rem + 2vw, 2rem)`.",
    "Mobile-first means base styles for small screens, then `@media (min-width: …)` to add. Container queries (`container-type: inline-size` + `@container`) respond to the **parent's** size instead of the viewport.",
    "Responsive images: `srcset` + `sizes` let the browser pick a resolution; `<picture>` is for art direction and formats. Always set `width`/`height` (or `aspect-ratio`) to avoid layout shift.",
    "Animate only `transform` and `opacity` for smooth 60fps; they skip layout and paint. Respect `prefers-reduced-motion`.",
    "Custom properties (`--gap`) are inherited, live at runtime and can change in media queries or from JS. Sass variables are compiled away."
  ],
  groups: [
    {
      g: "Cascade & the Box Model",
      items: [
        {
          id: "cascade", t: "Cascade, specificity & inheritance", level: "basic",
          tldr: "When rules conflict, the browser checks origin and importance, then layers, then specificity, then source order.",
          points: [
            "The **cascade** is the algorithm that picks one winning value for every property on every element.",
            "**Specificity** is compared column by column: `(IDs, classes + attributes + pseudo-classes, types + pseudo-elements)`. One ID beats any number of classes.",
            "`*`, combinators (`>`, `+`, `~`, space) and `:where()` add nothing. `:is()`, `:not()` and `:has()` count as their **most specific argument**.",
            "Inline `style=\"\"` attributes beat any selector in the author stylesheet. A normal declaration marked `!important` in a stylesheet beats an inline normal style.",
            "**Inheritance** only applies when no rule sets the property. Text-related properties inherit; box-related ones do not. Force it with `inherit`, reset with `initial`, `unset` (inherit if inheritable, else initial) or `revert` (back to the browser default)."
          ],
          table: {
            title: "Specificity cheat table",
            head: ["Selector", "Specificity", "Note"],
            rows: [
              ["`p`", "0,0,1", "Type selector"],
              ["`.btn`, `[type=text]`, `:hover`", "0,1,0", "Classes, attributes, pseudo-classes"],
              ["`#header`", "1,0,0", "Beats any number of classes"],
              ["`:where(#app) .btn`", "0,1,0", "`:where()` is always zero"],
              ["`:is(#a, .b) p`", "1,0,1", "`:is()` takes the most specific argument"],
              ["`style=\"…\"`", "above all selectors", "Element-attached, not part of the triple"]
            ]
          },
          code: [
            {
              title: "Who wins?",
              src: `/* <p id="lead" class="intro">Hello</p> */
p              { color: black; }   /* 0,0,1 */
.intro         { color: green; }   /* 0,1,0 */
p.intro        { color: blue;  }   /* 0,1,1  -> wins among these three */
#lead          { color: red;   }   /* 1,0,0  -> wins overall */
.intro         { color: orange !important; } /* beats all of them */

/* Inheritance */
.card { color: #333; border: 1px solid #ccc; }
/* children inherit color, but not border */
.card a { color: inherit; }        /* links normally do not inherit color */`
            },
            {
              title: "Modelling specificity in JS (simplified)",
              lang: "js",
              src: `// Simplified specificity counter: (ids, classes/attrs/pseudo-classes, types/pseudo-elements)
function specificity(sel) {
  sel = sel.replace(/:where\\([^)]*\\)/g, '');           // :where() always adds 0
  const ids = (sel.match(/#[\\w-]+/g) || []).length;
  const pseudoEl = (sel.match(/::[\\w-]+/g) || []).length;
  sel = sel.replace(/::[\\w-]+/g, '');
  const cls = (sel.match(/\\.[\\w-]+|\\[[^\\]]+\\]|:[\\w-]+/g) || []).length;
  const types = (sel.replace(/#[\\w-]+|\\.[\\w-]+|\\[[^\\]]+\\]|:[\\w-]+/g, ' ')
                    .match(/(^|[\\s>+~])[a-z][\\w-]*/gi) || []).length;
  return [ids, cls, types + pseudoEl].join(',');
}
for (const s of ['p', 'p.intro', '.card .title', '#nav a:hover',
                 'ul li::before', 'input[type="email"]', ':where(#app) .btn', '*'])
  console.log(s.padEnd(20), specificity(s));`,
              out: `p                    0,0,1
p.intro              0,1,1
.card .title         0,2,0
#nav a:hover         1,1,1
ul li::before        0,0,3
input[type="email"]  0,1,1
:where(#app) .btn    0,1,0
*                    0,0,0`
            }
          ],
          tips: [
            "Specificity is not a base-10 number: 11 classes `(0,11,0)` still lose to one ID `(1,0,0)`.",
            "Avoid IDs for styling. They make overrides hard and push teams towards `!important`.",
            "Form controls (`button`, `input`) do not inherit `font` by default. Add `font: inherit` in your reset."
          ],
          qa: [
            ["How does the browser decide which CSS rule applies?", "It runs the **cascade**: first by origin and importance (browser, user, author, with `!important` flipping the order), then element-attached styles (inline `style`), then **cascade layers**, then **specificity**, and finally **source order**: the later rule wins.\nSo specificity only matters when two rules are in the same origin and layer."],
            ["How is specificity calculated?", "As three counters: **IDs**, then **classes, attributes and pseudo-classes**, then **types and pseudo-elements**. You compare left to right and the first bigger column wins.\n`#nav a:hover` is (1,1,1) and beats `.menu .item .link` (0,3,0) because of the ID column. `*` and combinators count as zero."],
            ["Difference between `initial`, `inherit`, `unset` and `revert`?", "`inherit` takes the parent's computed value. `initial` uses the property's **spec default** (for `display` that is `inline`, even on a `div`). `unset` behaves like `inherit` for inherited properties and `initial` for others. `revert` rolls back to the **browser's stylesheet** value, so a `div` becomes `block` again."],
          ],
          hood: {
            impl: "For each element and property the browser collects every matching declaration, sorts them by the cascade criteria, and keeps the winner as the **cascaded value**. Then it computes inheritance and defaults.",
            diagram: `Matching declarations for  <p class="intro">  color
          │
          ▼
┌──────────────────────────────────────────────┐
│ 1. Origin + importance                       │
│    transitions > !important UA > !imp. user  │
│    > !imp. author > animations > author      │
│    > user > UA                               │
├──────────────────────────────────────────────┤
│ 2. Element-attached  (style="…")             │
├──────────────────────────────────────────────┤
│ 3. Cascade layers    (@layer order)          │
├──────────────────────────────────────────────┤
│ 4. Specificity       (IDs, classes, types)   │
├──────────────────────────────────────────────┤
│ 5. Order of appearance (last one wins)       │
└──────────────────────────────────────────────┘
          │  no declaration at all?
          ▼
   inherited property → parent value, else initial value`,
            points: [
              "Values then go through stages: **specified → computed → used → actual**. `getComputedStyle` returns the resolved value, which for widths is usually the used pixel value.",
              "Animations sit above normal author styles, and transitions sit above everything, so a running transition can override even `!important`."
            ]
          }
        },
        {
          id: "layers", t: "!important & cascade layers (@layer)", level: "mid",
          tldr: "`@layer` lets you order groups of styles so a later layer wins regardless of selector specificity.",
          points: [
            "`!important` moves a declaration into a higher-priority group. Two `!important` rules then fall back to the normal tie-breakers (layers, specificity, order).",
            "`@layer reset, base, components, utilities;` declares the order up front. **Later layers win** for normal declarations, even with lower specificity.",
            "**Unlayered styles beat all layered styles** for normal declarations. This makes it easy to put third-party CSS in a layer and override it simply.",
            "For `!important` the order **flips**: earlier layers win, and layered `!important` beats unlayered `!important`. This lets a reset layer protect critical rules.",
            "Import a file into a layer with `@import url(\"lib.css\") layer(vendor);`. Layers can nest (`framework.layout`). Supported in all major browsers since 2022."
          ],
          table: {
            title: "Normal vs important across layers (declared as @layer a, b;)",
            head: ["Declarations", "Priority (low → high)"],
            rows: [
              ["Normal", "layer `a` → layer `b` → unlayered"],
              ["`!important`", "unlayered → layer `b` → layer `a`"]
            ]
          },
          code: {
            src: `@layer reset, vendor, components, utilities;

@import url("datepicker.css") layer(vendor);

@layer components {
  #app .card .title { color: navy; }     /* high specificity */
}

@layer utilities {
  .text-red { color: crimson; }          /* wins: later layer */
}

/* Unlayered: beats every layer for normal declarations */
.title { letter-spacing: 0.01em; }`
          },
          tips: [
            "Using `!important` to fix a specificity war usually starts a new one. Prefer lowering specificity or using layers.",
            "Legit `!important` uses: utility classes that must always apply (`.hidden`), and overriding inline styles from third-party widgets.",
            "Layer order is set by the **first** time a name appears. Declare all layer names in one statement at the top."
          ],
          qa: [
            ["When is `!important` acceptable?", "When the rule must **always** win by design: utility classes like `.sr-only` or `.hidden`, user stylesheets for accessibility, or overriding inline styles you do not control.\nUsing it to win a specificity fight is a smell. It escalates, because the only way to beat it is another `!important`."],
            ["What problem do cascade layers solve?", "They separate **priority from specificity**. Before layers, overriding a library meant writing a more specific selector or `!important`. With `@layer`, you say “utilities beat components beat vendor” once, and a single class in a later layer wins over a long selector in an earlier one."],
            ["If unlayered CSS beats layered CSS, why does layered `!important` win?", "Important declarations reverse the order of their group. That way a low-priority layer such as a reset can mark something `!important` and be sure nothing later can casually undo it. It mirrors how user `!important` beats author `!important`."]
          ]
        },
        {
          id: "box-model", t: "Box model & box-sizing", level: "basic",
          tldr: "Every element is a box of content, padding, border and margin; `box-sizing` decides what `width` measures.",
          points: [
            "From inside out: **content → padding → border → margin**. Background paints under content, padding and border, not margin.",
            "`content-box` (default): `width` is the content only, so padding and border are added on top.",
            "`border-box`: `width` includes padding and border, so the box is exactly the size you set. This is what most resets use.",
            "Margins can be negative and `auto`. Padding cannot be negative. Percent padding and margin (even top/bottom) are relative to the **containing block's width**.",
            "`outline` and `box-shadow` do not take up space, so they never shift layout."
          ],
          table: {
            head: ["", "content-box", "border-box"],
            rows: [
              ["`width: 300px; padding: 20px; border: 5px`", "Renders 350px wide", "Renders 300px wide"],
              ["Content area", "300px", "250px"],
              ["Good for", "Text measure, legacy layouts", "Grids, inputs, predictable components"]
            ]
          },
          code: [
            {
              title: "The standard reset",
              src: `*, *::before, *::after {
  box-sizing: border-box;
}

.card {
  width: 300px;
  padding: 20px;
  border: 5px solid #ddd;
  margin: 16px auto;         /* auto left/right centers a block */
}`
            },
            {
              title: "The maths behind it",
              lang: "js",
              src: `// Rendered width of a box: width 300px, padding 20px each side, border 5px each side
function rendered(boxSizing, width, padding, border) {
  return boxSizing === 'content-box'
    ? width + 2 * padding + 2 * border          // padding + border are added
    : width;                                    // already included
}
function contentWidth(boxSizing, width, padding, border) {
  return boxSizing === 'content-box' ? width : width - 2 * padding - 2 * border;
}
for (const bs of ['content-box', 'border-box'])
  console.log(bs.padEnd(12), 'rendered:', rendered(bs, 300, 20, 5),
              'content:', contentWidth(bs, 300, 20, 5));`,
              out: `content-box  rendered: 350 content: 300
border-box   rendered: 300 content: 250`
            }
          ],
          tips: [
            "Two `width: 50%` columns with padding wrap onto separate lines under `content-box`. `border-box` fixes it.",
            "`margin: auto` centers a block horizontally only if it has a width smaller than its container."
          ],
          qa: [
            ["Explain the CSS box model.", "Each element generates a rectangular box with four areas: **content**, **padding**, **border** and **margin**. Padding is inside the border and shows the background; margin is outside and transparent.\nHow big the box ends up depends on `box-sizing`."],
            ["Difference between `content-box` and `border-box`?", "With `content-box`, `width` sets the content area and padding plus border are added, so a 300px box with 20px padding is 340px wide. With **`border-box`**, `width` is the outer border edge and the content shrinks to fit. Border-box is easier to reason about, so most projects set it globally."],
            ["Difference between padding and margin?", "**Padding** is space inside the border; it gets the element's background and is part of its click area. **Margin** is space outside the border; it is transparent, can be negative or `auto`, and vertical margins can collapse. Padding never collapses."]
          ]
        },
        {
          id: "display", t: "Display types & hiding elements", level: "basic",
          tldr: "`display` sets how a box behaves outside (block or inline) and how it lays out its children (flow, flex, grid).",
          points: [
            "**block**: starts on a new line, fills the available width, respects width, height and all margins (`div`, `p`, `section`).",
            "**inline**: flows in the line of text; `width` and `height` are ignored and vertical margins do not push lines apart (`span`, `a`, `strong`).",
            "**inline-block**: sits inline but accepts width, height and vertical margins. Watch the whitespace gap between inline-block siblings.",
            "`flex`/`grid` make the element block-level and switch its **children** to flex/grid layout; `inline-flex`/`inline-grid` do the same but stay inline. Modern two-value syntax: `display: inline flex`.",
            "`display: contents` removes the element's own box so its children act as children of the grandparent. `display: flow-root` creates a new block formatting context."
          ],
          table: {
            title: "Ways to hide something",
            head: ["Technique", "Takes space?", "Clickable?", "Screen readers?"],
            rows: [
              ["`display: none`", "No", "No", "Hidden"],
              ["`visibility: hidden`", "Yes", "No", "Hidden"],
              ["`opacity: 0`", "Yes", "Yes", "Still read"],
              ["`.sr-only` (1px clip)", "No (visually)", "No", "Still read"],
              ["`hidden` attribute", "No", "No", "Hidden (it is `display: none` by default)"]
            ]
          },
          code: {
            src: `/* Visually hidden but available to screen readers */
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}

/* Inline element that needs a size: switch to inline-block */
.badge { display: inline-block; padding: 2px 8px; height: 20px; }`
          },
          tips: [
            "`visibility: hidden` on a parent can be undone by `visibility: visible` on a child. `display: none` cannot.",
            "`display: contents` on a `button` or other interactive element has had accessibility bugs. Avoid it on semantic elements."
          ],
          qa: [
            ["Difference between `display: none`, `visibility: hidden` and `opacity: 0`?", "`display: none` removes the box: **no space, no events, hidden from assistive tech**. `visibility: hidden` keeps the space but hides it and blocks clicks. `opacity: 0` keeps the space and the element is **still clickable and still read** by screen readers.\nOnly opacity can be smoothly transitioned in the usual way."],
            ["Difference between `inline`, `block` and `inline-block`?", "**Block** boxes take a full line and respect all box properties. **Inline** boxes sit in text, ignore `width`/`height`, and vertical margins do not affect layout. **Inline-block** flows inline but behaves like a block inside, so width, height and vertical margins work."],
            ["Why is there a small gap between `inline-block` elements?", "The whitespace (newline) between the tags in the HTML is rendered as a space character in the inline formatting context. Fixes: use flex or grid on the parent with `gap`, remove the whitespace, or set `font-size: 0` on the parent. Flex is the clean answer."]
          ]
        },
        {
          id: "margin-bfc", t: "Margin collapse & block formatting context", level: "adv",
          tldr: "Adjacent vertical margins in normal block flow merge into one; a new BFC isolates a box from that and from floats.",
          points: [
            "**Margin collapse** happens only for **vertical** margins of **block-level boxes in normal flow**. Horizontal margins never collapse.",
            "Three cases: **adjacent siblings**; **parent and first/last child** with no border, padding, inline content or height between them; and an **empty block** whose top and bottom margins touch.",
            "Result: both positive → the **larger** wins; mixed signs → they are **added**; both negative → the **most negative**.",
            "No collapse for **flex and grid items**, floats, absolutely positioned boxes, inline-blocks, or a parent that creates a new **BFC** (for its children).",
            "A **block formatting context** is a mini layout region. It contains its floats (no collapsing height), does not overlap outside floats, and stops parent/child margin collapse.",
            "Create a BFC with `display: flow-root` (purpose-built, no side effects). Others: `overflow` other than `visible`/`clip`, floats, `position: absolute/fixed`, `inline-block`, table cells, `contain: layout`, flex and grid items."
          ],
          code: [
            {
              title: "Collapsing child margin and the fix",
              src: `/* The h1 margin "leaks" out of .hero and pushes .hero down */
.hero    { background: #eef; }
.hero h1 { margin-top: 40px; }

/* Fix 1: new BFC (clean, no clipping) */
.hero { display: flow-root; }

/* Fix 2: anything that separates the margins */
.hero { padding-top: 1px; }      /* or a border */

/* Containing floats (the old "clearfix") */
.media { display: flow-root; }
.media img { float: left; margin-right: 1rem; }`
            },
            {
              title: "The collapse rule in JS",
              lang: "js",
              src: `// How two adjoining vertical margins collapse into one
function collapse(...m) {
  const pos = Math.max(0, ...m.filter(x => x > 0));
  const neg = Math.min(0, ...m.filter(x => x < 0));
  return pos + neg;               // largest positive + most negative
}
console.log(collapse(20, 30));    // both positive -> the larger one
console.log(collapse(30, -10));   // mixed -> they are added
console.log(collapse(-20, -5));   // both negative -> the most negative
console.log(collapse(40, 10, -15)); // parent + child + sibling chain`,
              out: `30
20
-20
25`
            }
          ],
          tips: [
            "Using `gap` in flex or grid avoids collapse questions entirely, which is one reason modern layouts use it for spacing.",
            "`overflow: hidden` also creates a BFC but clips shadows and dropdowns. Prefer `flow-root`.",
            "A common convention is to put margin only on one side (for example only `margin-block-end`) so collapsing never surprises you."
          ],
          qa: [
            ["What is margin collapsing?", "When two vertical margins of block boxes in normal flow touch, they **combine into one margin** equal to the larger value (or the sum, if one is negative). It happens between siblings, between a parent and its first or last child, and on empty blocks. It never happens horizontally or inside flex/grid containers."],
            ["My child's `margin-top` is pushing the parent down instead of creating space inside it. Why and how do you fix it?", "That is **parent–child margin collapse**: nothing separates the two top margins, so they merge and end up outside the parent. Fix it by giving the parent `display: flow-root`, padding or a border, or by making the parent a flex/grid container. Or use padding on the parent instead of margin on the child."],
            ["What is a Block Formatting Context and why should I care?", "A **BFC** is an independent region where block boxes are laid out. Inside it, floats are contained (the parent wraps them), margins do not collapse through its edges, and the BFC box will not overlap neighbouring floats.\nYou create one to fix collapsed heights with floats, to stop margin collapse, or to place a box beside a float. `display: flow-root` exists only for this."],
          ],
          hood: {
            impl: "Margin collapse is a rule of the **block formatting context**: adjoining margins inside one BFC are resolved into a single margin before boxes get their positions.",
            diagram: `Same BFC (collapses)              .parent { display: flow-root }
                                   ┌─ .parent (new BFC) ───────┐
  ↕ 40px: the child margin         │   ↕ 40px stays inside     │
    escapes above the parent       │ ┌─ h1 ────────────────┐   │
┌─ .parent ─────────────────┐      │ │ Title               │   │
│ ┌─ h1 ──────────────────┐ │      │ └─────────────────────┘   │
│ │ Title                 │ │      └───────────────────────────┘
│ └───────────────────────┘ │
└───────────────────────────┘
gap above = max(parent, h1)        margins no longer adjoin`,
            points: [
              "Flex and grid containers create a **flex/grid formatting context**, not a BFC, but their items still never collapse margins.",
              "Clearance from `clear: both` is another thing that separates margins and stops collapse."
            ]
          }
        }
      ]
    },
    {
      g: "Positioning & Stacking",
      items: [
        {
          id: "positioning", t: "Positioning: static, relative, absolute, fixed, sticky", level: "basic",
          tldr: "`position` decides whether a box stays in flow and what its `top/left/right/bottom` offsets are measured from.",
          points: [
            "`static` (default): normal flow; offsets and `z-index` have no effect (except on flex/grid items for `z-index`).",
            "`relative`: stays in flow and keeps its space; offsets just nudge it visually. Main use: becoming the **containing block** for absolute children.",
            "`absolute`: removed from flow; placed against the nearest ancestor that is **positioned** (not static), or the initial containing block if none.",
            "`fixed`: removed from flow; placed against the **viewport** and does not scroll. Gotcha: an ancestor with `transform`, `filter`, `perspective`, `contain: paint` or matching `will-change` becomes its containing block instead.",
            "`sticky`: acts like `relative` until its scroll container scrolls it to the threshold (`top: 0`), then sticks until its **parent** scrolls away.",
            "`inset: 0` is the shorthand for `top/right/bottom/left: 0`."
          ],
          table: {
            head: ["Value", "In flow?", "Offset relative to", "Typical use"],
            rows: [
              ["`static`", "Yes", "n/a", "Default"],
              ["`relative`", "Yes (space kept)", "Its own normal position", "Anchor for absolute children, small nudges"],
              ["`absolute`", "No", "Nearest positioned ancestor", "Badges, dropdowns, overlays inside a card"],
              ["`fixed`", "No", "Viewport (unless a transformed ancestor)", "Modals, toasts, fixed headers"],
              ["`sticky`", "Yes", "Scroll container, within parent", "Sticky headers, table headers, sidebars"]
            ]
          },
          code: {
            src: `.card   { position: relative; }          /* containing block */
.badge  { position: absolute; top: 8px; right: 8px; }

.overlay { position: fixed; inset: 0; background: rgb(0 0 0 / 0.5); }

.toc {
  position: sticky;
  top: 1rem;               /* required: the stick threshold */
  align-self: start;       /* inside flex/grid, stop it stretching full height */
}`
          },
          tips: [
            "Sticky “not working” checklist: no `top` set; an ancestor has `overflow: hidden/auto/scroll`; the parent is no taller than the sticky element; or it is stretched in a flex/grid row.",
            "A modal with `position: fixed` placed inside an animated (`transform`) container will scroll with that container. Render modals near `body` (portals) or use `<dialog>`."
          ],
          qa: [
            ["Difference between `relative`, `absolute` and `fixed`?", "**Relative** stays in normal flow and offsets move it visually from where it would be; its space is kept. **Absolute** is taken out of flow and positioned against the nearest positioned ancestor. **Fixed** is also out of flow but positioned against the viewport, so it stays put when the page scrolls."],
            ["How does `position: sticky` work and why might it not stick?", "It is a hybrid: it behaves as **relative until the scroll position reaches the threshold** you set (like `top: 0`), then it sticks inside its nearest scroll container, but only while its parent is still visible.\nIt fails when no threshold is set, when an ancestor has `overflow` other than visible (that ancestor becomes the scroll container), or when the parent has no extra height to scroll through."],
            ["My `position: fixed` element scrolls with the page. Why?", "An ancestor probably has `transform`, `filter`, `perspective`, `backdrop-filter` or `contain: paint`. Those create a **new containing block for fixed descendants**, so “fixed” becomes relative to that ancestor. Move the element out (a portal) or remove the property."]
          ]
        },
        {
          id: "stacking", t: "Stacking context & z-index", level: "adv",
          tldr: "`z-index` only orders siblings inside the same stacking context; a child can never escape its parent's context.",
          points: [
            "`z-index` applies to **positioned** elements (not static) and to **flex/grid items**.",
            "A **stacking context** is a group that is painted as one unit. Children are ordered only against each other, then the whole group is placed in its parent context.",
            "Created by: the root; positioned element with `z-index` not `auto`; `fixed`/`sticky`; flex/grid item with `z-index`; `opacity < 1`; `transform`, `filter`, `backdrop-filter`, `perspective`, `clip-path`, `mask`; `mix-blend-mode`; `isolation: isolate`; `will-change` on those; `contain: layout/paint`; `container-type: size/inline-size`; top-layer elements.",
            "Paint order inside a context: background and borders → **negative z-index** → block boxes in flow → floats → inline content → `z-index: 0`/auto positioned → **positive z-index**.",
            "The **top layer** (`<dialog>` opened with `showModal()`, popovers, fullscreen) sits above every stacking context, so no `z-index` is needed."
          ],
          code: {
            src: `/* Why z-index: 9999 "does not work" */
.header   { position: relative; z-index: 1; }
.main     { position: relative; z-index: 2; }
.header .dropdown { position: absolute; z-index: 9999; }
/* The dropdown is trapped inside .header's context (z=1),
   so it still paints under .main (z=2). */

/* Fix: raise the parent context, or avoid creating it */
.header   { z-index: 3; }

/* Contain a component's z-indexes without positioning it */
.widget   { isolation: isolate; }

/* Accidental context: this transform traps children too */
.card:hover { transform: translateY(-2px); }`
          },
          tips: [
            "Keep a small **z-index scale** in variables (`--z-dropdown: 100; --z-modal: 1000;`) instead of random 9999s.",
            "Use `isolation: isolate` on components so their internal z-indexes cannot leak and fight with the page."
          ],
          qa: [
            ["Why does my element with `z-index: 9999` appear below another with `z-index: 2`?", "Because they are in **different stacking contexts**. Its ancestor formed a context with a lower `z-index` (or via `opacity`, `transform`, etc.), and children can only be ordered inside that context. The ancestor's whole group is compared, not the child.\nFix it by changing the ancestor's stacking level or removing the property that creates the context."],
            ["What creates a stacking context?", "The root element, positioned elements with a `z-index` other than auto, `fixed` and `sticky` elements, flex/grid items with `z-index`, and anything with `opacity` below 1, `transform`, `filter`, `perspective`, `clip-path`, `mask`, `mix-blend-mode`, `isolation: isolate`, `will-change` for those, or `contain: paint`. The surprising ones are **opacity and transform**."],
            ["How would you design z-index handling in a large app?", "Define a small **token scale** (base, dropdown, sticky, overlay, modal, toast) in CSS variables, use `isolation: isolate` on components to keep their internal layers local, and render modals and toasts in a portal at the end of `body` or in the **top layer** with `<dialog>`/popover. That removes most “z-index wars”."]
          ],
          hood: {
            impl: "The browser builds a **stacking context tree** and paints each context as an atomic layer in its parent, in a fixed order defined by the CSS 2 painting algorithm.",
            diagram: `root context
├── .header  (z-index: 1)  ── context A
│     └── .dropdown (z-index: 9999)   ← compared only inside A
└── .main    (z-index: 2)  ── context B
      └── .content

Paint order at root:  A (1)  then  B (2)
Result: dropdown (inside A) is painted BELOW .main

Inside one context, back to front:
┌────────────────────────────────────────┐
│ 1 background / border of the context   │
│ 2 children with negative z-index       │
│ 3 in-flow block boxes                  │
│ 4 floats                               │
│ 5 inline content                       │
│ 6 positioned, z-index auto or 0        │
│ 7 positive z-index (low → high)        │
└────────────────────────────────────────┘`,
            points: [
              "Stacking contexts are a paint concept. Compositing layers (GPU layers) are a separate browser optimisation, though `transform` and `opacity` often trigger both.",
              "Equal `z-index` values are painted in DOM order, so a later sibling wins."
            ]
          }
        },
        {
          id: "centering-layouts", t: "Centering & classic interview layouts", level: "mid",
          tldr: "Use flex or grid for centering; know the holy grail, sticky footer, sidebar and card grid by heart.",
          points: [
            "Horizontal centering of a block: `margin-inline: auto` with a width. Inline content: `text-align: center` on the parent.",
            "Both axes, one child: `display: grid; place-items: center;` (shortest) or flex with `justify-content` + `align-items`.",
            "Overlay centering: `position: absolute; inset: 0; margin: auto;` with a known size, or `top: 50%; left: 50%; transform: translate(-50%, -50%)` for unknown sizes.",
            "**Sticky footer**: make the page a column (`min-height: 100dvh`) and let `main` grow (`flex: 1` or `grid-template-rows: auto 1fr auto`).",
            "**Holy grail**: header, footer, a main column and two sidebars. Grid with `grid-template-areas` is the cleanest and collapses to one column in a media query.",
            "Equal-height columns come free with flex and grid because items stretch by default (`align-items: stretch`)."
          ],
          table: {
            title: "Centering techniques",
            head: ["Technique", "Needs known size?", "Notes"],
            rows: [
              ["`display: grid; place-items: center`", "No", "Shortest; works for one or many items"],
              ["Flex + `justify-content` + `align-items`", "No", "Most common answer"],
              ["Flex parent + `margin: auto` on child", "No", "Auto margins absorb free space"],
              ["`absolute` + `translate(-50%, -50%)`", "No", "For overlays; can blur text on odd pixel sizes"],
              ["`absolute; inset: 0; margin: auto`", "Yes", "Classic modal centering"],
              ["`margin-inline: auto`", "Width needed", "Horizontal only"]
            ]
          },
          code: [
            {
              title: "Centering",
              src: `.center-grid { display: grid; place-items: center; min-height: 100dvh; }

.center-flex { display: flex; justify-content: center; align-items: center; }

.modal {
  position: fixed;
  top: 50%; left: 50%;
  transform: translate(-50%, -50%);
}

.container { max-width: 70rem; margin-inline: auto; padding-inline: 1rem; }`
            },
            {
              title: "Holy grail + sticky footer, mobile-first",
              src: `.page {
  min-height: 100dvh;
  display: grid;
  grid-template-rows: auto auto 1fr auto auto;  /* main grows, footer sticks to bottom */
  grid-template-areas: "header" "nav" "main" "aside" "footer";
}
.page > header { grid-area: header; }
.page > main   { grid-area: main; }
.page > nav    { grid-area: nav; }
.page > aside  { grid-area: aside; }
.page > footer { grid-area: footer; }

@media (min-width: 900px) {
  .page {
    grid-template-columns: 200px minmax(0, 1fr) 200px;
    grid-template-rows: auto 1fr auto;
    grid-template-areas:
      "header header header"
      "nav    main   aside"
      "footer footer footer";
  }
}`
            },
            {
              title: "Navbar: logo left, links right",
              src: `.nav { display: flex; align-items: center; gap: 1rem; }
.nav .logo { margin-right: auto; }   /* pushes everything else right */`
            }
          ],
          tips: [
            "`vertical-align: middle` only works on inline/table-cell boxes, not on block children. Do not reach for it to center a div.",
            "Interviewers often ask for a second way. Have grid, flex and absolute + transform ready."
          ],
          qa: [
            ["How do you center a div horizontally and vertically?", "My default is **grid**: `display: grid; place-items: center;` on the parent. Flex works too: `display: flex; justify-content: center; align-items: center;`. For an overlay out of flow, I use `position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%)`, which works without knowing the size."],
            ["How do you build a sticky footer?", "Make the page container at least the viewport height (`min-height: 100dvh`) and let main content take the free space. With grid: `grid-template-rows: auto 1fr auto`. With flex: `flex-direction: column` and `flex: 1` on `main`. The footer sits at the bottom on short pages and after the content on long ones."],
            ["Build a responsive card grid with no media queries.", "`display: grid; grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr)); gap: 1rem;`. The browser fits as many 240px-minimum columns as it can and shares extra space. The `min(240px, 100%)` stops overflow on very narrow screens."]
          ]
        }
      ]
    },
    {
      g: "Flexbox & Grid",
      items: [
        {
          id: "flexbox", t: "Flexbox deep dive", level: "basic",
          tldr: "Flexbox lays items out along one axis and shares free space with `flex-grow`, `flex-shrink` and `flex-basis`.",
          points: [
            "The **main axis** follows `flex-direction` (row by default); the **cross axis** is perpendicular. `justify-content` aligns on the main axis, `align-items` on the cross axis.",
            "`flex: <grow> <shrink> <basis>`. Common values: `flex: 1` = `1 1 0%` (equal shares), `flex: auto` = `1 1 auto` (share after content size), `flex: none` = `0 0 auto` (rigid), default `0 1 auto`.",
            "`flex-wrap: wrap` allows multiple lines; then `align-content` distributes the lines. `gap` spaces items without margin hacks.",
            "Flex items have `min-width: auto`, so they **will not shrink below their content**. Long words or `pre` blocks overflow until you set `min-width: 0` (or `overflow: hidden`).",
            "`align-self` overrides alignment for one item; `order` changes visual order only, not tab or reading order.",
            "Auto margins in a flex container absorb free space, which is handy for “push to the end” patterns."
          ],
          table: {
            title: "flex shorthand values",
            head: ["Shorthand", "Expands to", "Behaviour"],
            rows: [
              ["(default)", "`0 1 auto`", "Content size, may shrink, never grows"],
              ["`flex: 1`", "`1 1 0%`", "Ignore content size, equal shares"],
              ["`flex: auto`", "`1 1 auto`", "Start at content size, share leftover"],
              ["`flex: none`", "`0 0 auto`", "Rigid, content size"],
              ["`flex: 0 0 200px`", "same", "Fixed 200px column"]
            ]
          },
          code: {
            src: `.toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1rem;            /* row-gap column-gap */
  justify-content: space-between;
  align-items: center;
}

/* Sidebar fixed, content flexible and allowed to shrink */
.layout  { display: flex; }
.sidebar { flex: 0 0 240px; }
.content { flex: 1; min-width: 0; }   /* lets long code blocks scroll */

/* Equal-width buttons regardless of label length */
.actions button { flex: 1; }`
          },
          tips: [
            "`flex-basis` beats `width` on the main axis. If both are set, basis wins (but `min/max-width` still clamp).",
            "`justify-items` does nothing in flexbox. There is no justify on single flex items; use auto margins.",
            "With `flex-direction: column`, `justify-content` becomes vertical and the container usually needs a height to see the effect."
          ],
          qa: [
            ["Explain `flex-grow`, `flex-shrink` and `flex-basis`.", "**flex-basis** is the starting size on the main axis before free space is shared. **flex-grow** is the ratio for sharing positive free space. **flex-shrink** is the ratio for taking away space when items overflow, weighted by each item's basis. The `flex` shorthand sets all three."],
            ["What does `flex: 1` mean and how is it different from `flex: auto`?", "`flex: 1` is `1 1 0%`: the basis is zero, so all the space is shared equally and items end up **the same width** regardless of content. `flex: auto` is `1 1 auto`: each item starts at its content size and only the **leftover** space is shared, so wider content stays wider."],
            ["A flex item with a long URL overflows its container. Why and how do you fix it?", "Flex items default to **`min-width: auto`**, meaning they cannot shrink below their minimum content width. Set `min-width: 0` on the item (or `overflow: hidden`) and add `overflow-wrap: anywhere` for the text. In grid, the same issue is fixed with `minmax(0, 1fr)`."],
            ["Difference between `align-items` and `align-content`?", "`align-items` aligns **items within each line** on the cross axis. `align-content` distributes **the lines themselves** when there is extra cross-axis space, so it only matters with `flex-wrap: wrap` and more than one line."],
          ],
          hood: {
            impl: "The flex algorithm computes each item's hypothetical size from its basis, finds the free space on the line, then grows or shrinks items and clamps them by min/max sizes, looping until stable.",
            diagram: `Container 600px, gap 0
items:     A basis 100  B basis 200  C basis 100   (sum 400)
free space = 600 − 400 = 200

flex-grow    A:1         B:1          C:2         (total 4)
share        200·1/4=50  200·1/4=50   200·2/4=100
final        150         250          200

┌──────150──────┬───────250────────┬─────200──────┐
│       A       │        B         │      C       │
└───────────────┴──────────────────┴──────────────┘

Shrinking is weighted by basis × flex-shrink, so big
items give up more space than small ones.`,
            points: [
              "If clamping an item by `min-width`/`max-width` changes its size, the item is frozen and the remaining free space is shared again among the others.",
              "This is why `flex: 1` (basis 0) gives equal columns but `flex-grow: 1` alone (basis auto) does not."
            ]
          }
        },
        {
          id: "grid", t: "CSS Grid deep dive", level: "mid",
          tldr: "Grid defines rows and columns on the container and places items into cells, lines or named areas.",
          points: [
            "Define tracks with `grid-template-columns` / `grid-template-rows`. The `fr` unit shares the **leftover** space after fixed tracks and gaps.",
            "`repeat(auto-fit, minmax(200px, 1fr))` makes as many columns as fit. **auto-fill** keeps empty tracks; **auto-fit** collapses empty tracks so existing items stretch to fill the row.",
            "Place items by **lines** (`grid-column: 1 / -1` spans the full width, `span 2` spans two tracks) or by **named areas** (`grid-template-areas` + `grid-area`).",
            "Items placed beyond the defined tracks create the **implicit grid**; size those tracks with `grid-auto-rows` and control flow with `grid-auto-flow` (`row`, `column`, `dense`).",
            "`1fr` is really `minmax(auto, 1fr)`, so long content can still blow out a column. Use `minmax(0, 1fr)` to allow shrinking.",
            "Alignment: `justify-items`/`align-items` align items in their cells (`place-items` sets both); `justify-content`/`align-content` align the whole grid in the container."
          ],
          table: {
            head: ["auto-fill", "auto-fit"],
            rows: [
              ["Creates as many tracks as fit, even empty ones", "Creates as many as fit, then collapses empty ones to 0"],
              ["3 items in a wide row stay at min width with gaps after", "3 items in a wide row stretch to fill the row"],
              ["Good when items should keep a consistent size", "Good when items should always fill the row"]
            ]
          },
          code: {
            src: `.grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr));
  grid-auto-rows: minmax(10rem, auto);
  gap: 1.5rem;
}
.grid .featured { grid-column: span 2; grid-row: span 2; }
.grid .full     { grid-column: 1 / -1; }      /* first to last line */

/* Dashboard with named areas */
.dash {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr);
  grid-template-rows: auto 1fr;
  grid-template-areas:
    "side top"
    "side body";
}
.dash .side { grid-area: side; }

/* Masonry-ish gap filling (changes visual order) */
.gallery { grid-auto-flow: dense; }`
          },
          tips: [
            "Negative line numbers count from the end of the **explicit** grid only.",
            "`grid-auto-flow: dense` fills holes but changes visual order versus DOM order, which hurts keyboard users.",
            "Percent tracks plus `gap` can overflow (25% × 4 + gaps > 100%). Use `fr` instead."
          ],
          qa: [
            ["What is the `fr` unit?", "A **fraction of the free space** in the grid container, calculated after fixed and content-sized tracks and gaps are subtracted. `1fr 2fr` gives the second column twice the leftover space. Unlike percentages, it accounts for gaps automatically."],
            ["Difference between `auto-fill` and `auto-fit`?", "Both create as many tracks as fit. **auto-fill** keeps the extra empty tracks, so a few items stay at their min size. **auto-fit** collapses empty tracks to zero, so the items stretch across the whole row. With a full row of items they look the same."],
            ["What is the difference between the explicit and implicit grid?", "The **explicit grid** is what you define with `grid-template-*`. When items are auto-placed beyond it, or placed on lines that do not exist, the browser adds tracks: the **implicit grid**. You size those with `grid-auto-rows`/`grid-auto-columns`."],
            ["Why does my `1fr` column grow wider than the others?", "Because `1fr` has a minimum of `auto`, the column cannot be narrower than its **min-content** (a long word, an image, a `pre` block). Use `minmax(0, 1fr)` so the track can shrink and let the content wrap or scroll."]
          ]
        },
        {
          id: "flex-vs-grid", t: "Flexbox vs Grid: when to use which", level: "mid",
          tldr: "Flexbox is content-out and one-dimensional; Grid is layout-in and two-dimensional. Real pages use both.",
          points: [
            "**Flexbox**: items decide their sizes, and the container shares leftover space along one axis. Best for nav bars, toolbars, button groups, centering, and components with unknown item counts.",
            "**Grid**: the container defines rows and columns and items snap into them. Best for page layouts, card galleries, dashboards, forms with aligned labels, and overlapping items.",
            "Wrapped flex rows do not line up with each other in columns; grid columns always align. That is the quickest way to pick.",
            "Grid can overlap items by placing them in the same cells, without absolute positioning.",
            "Both support `gap`, alignment properties and `order`, and both stop margin collapse."
          ],
          table: {
            head: ["", "Flexbox", "Grid"],
            rows: [
              ["Dimensions", "One (row or column)", "Two (rows and columns)"],
              ["Sizing driven by", "Content (content-out)", "Container tracks (layout-in)"],
              ["Wrapping", "Each line is independent", "Items stay aligned in columns"],
              ["Overlap", "Needs negative margins or position", "Place items in the same area"],
              ["Typical use", "Navbar, toolbar, centering, chips", "Page shell, galleries, dashboards, forms"],
              ["Unknown number of items in a line", "Natural fit", "Works with `auto-fit`, but less flexible per line"]
            ]
          },
          code: {
            src: `/* Grid for the page skeleton */
.app { display: grid; grid-template-columns: 16rem minmax(0, 1fr); }

/* Flex for the pieces inside */
.app header { display: flex; align-items: center; gap: 1rem; }
.tags       { display: flex; flex-wrap: wrap; gap: 0.5rem; }

/* Grid for a form where labels must line up */
.form { display: grid; grid-template-columns: max-content 1fr; gap: 0.75rem 1rem; }`
          },
          tips: [
            "If you find yourself setting widths on flex items to make wrapped rows line up, you want Grid.",
            "If you find yourself fighting grid tracks to let items size to content, you want Flexbox."
          ],
          qa: [
            ["When would you use Flexbox over Grid?", "When I have a **single row or column** and the content should decide the sizes: a navbar, a list of tags, a button group, a media object, or simply centering something. Flexbox handles an unknown number of items of different widths nicely."],
            ["When is Grid the better choice?", "When I need control over **both rows and columns** at once, or items must line up across rows: the page shell, card galleries, dashboards, forms with aligned labels, or any design that overlaps elements. Grid lets the container own the layout instead of every child."],
            ["Can you replace Flexbox entirely with Grid?", "Technically many layouts can be done with either, but it makes code harder. Grid needs a track definition; flex just distributes content. In practice I use **Grid for macro layout and Flexbox for micro layout** inside components."]
          ]
        }
      ]
    },
    {
      g: "Responsive Design",
      items: [
        {
          id: "units", t: "Units: px, em, rem, %, viewport units, ch & clamp()", level: "basic",
          tldr: "Pick units by what the value should follow: the root font, the parent, the container, the viewport, or nothing.",
          points: [
            "`px`: absolute CSS pixel (not a device pixel). Fine for borders and shadows; avoid for font sizes because it ignores the user's browser font setting.",
            "`em`: relative to the **element's own** `font-size` (for `font-size` itself, the parent's). It compounds in nested elements. `rem`: relative to the **root** (`html`) font size, so it does not compound.",
            "`%`: relative to the parent for `width`/`font-size`; for padding and margin it is the containing block's **width**; for `transform: translate()` it is the element's own size.",
            "`vw`/`vh`: 1% of the viewport. On mobile `100vh` ignores the collapsing URL bar. Use `svh` (smallest), `lvh` (largest) or `dvh` (dynamic, changes as bars show and hide).",
            "`ch`: width of the `0` glyph, great for readable line length (`max-width: 65ch`). Container units `cqi`/`cqw` follow a query container.",
            "`clamp(min, preferred, max)` = `max(min, min(preferred, max))`. Combine with `vw` or `cqi` for fluid type that never gets too small or too large."
          ],
          table: {
            head: ["Unit", "Relative to", "Good for"],
            rows: [
              ["`px`", "Nothing (CSS pixel)", "Borders, hairlines, shadows"],
              ["`rem`", "Root font size", "Font sizes, spacing scale"],
              ["`em`", "Element's font size", "Padding that scales with a button's text, media queries"],
              ["`%`", "Parent / containing block", "Fluid widths"],
              ["`vw`, `dvh`", "Viewport", "Full-screen sections, fluid type"],
              ["`ch`", "Width of “0”", "Line length of text"],
              ["`fr`", "Free space in a grid", "Grid tracks"]
            ]
          },
          code: [
            {
              title: "Fluid and accessible sizing",
              src: `html { font-size: 100%; }              /* respect the user's setting (usually 16px) */
h1   { font-size: clamp(1.75rem, 1rem + 3vw, 3rem); }
p    { max-width: 65ch; line-height: 1.5; }   /* unitless line-height inherits as a ratio */

.btn { font-size: 1rem; padding: 0.5em 1em; } /* padding follows the button's font size */

.hero { min-height: 100dvh; }          /* no jump under mobile browser bars */`
            },
            {
              title: "What clamp(1rem, 0.5rem + 2vw, 2rem) resolves to",
              lang: "js",
              src: `// font-size: clamp(1rem, 0.5rem + 2vw, 2rem) with a 16px root font size
const rem = 16;
const clamp = (min, val, max) => Math.min(Math.max(val, min), max);
for (const vw of [320, 768, 1024, 1600]) {
  const preferred = 0.5 * rem + 0.02 * vw;
  console.log(vw + 'px viewport ->', clamp(1 * rem, preferred, 2 * rem).toFixed(2) + 'px');
}`,
              out: `320px viewport -> 16.00px
768px viewport -> 23.36px
1024px viewport -> 28.48px
1600px viewport -> 32.00px`
            }
          ],
          tips: [
            "Never use only `vw` for font size: it cannot be zoomed by text-size settings. Always mix in `rem` (as `clamp` above does).",
            "`em` compounding: a `0.8em` list inside a `0.8em` list is 0.64 of the original size.",
            "Use unitless `line-height` (`1.5`); with `em` or `%` the computed pixel value is inherited and breaks for children with other font sizes."
          ],
          qa: [
            ["Difference between `em` and `rem`?", "**em** is relative to the current element's font size (and for `font-size` itself, to the parent's), so it **compounds** when nested. **rem** is always relative to the root `html` font size, so it is predictable. I use rem for type and spacing scales and em for things that should scale with local text, like button padding."],
            ["Why is `100vh` a problem on mobile and what replaces it?", "On mobile browsers `vh` is based on the **largest** viewport (URL bar hidden), so a `100vh` hero is taller than the visible screen and content hides under the bar. Use **`dvh`**, which updates as the bars show and hide, or `svh` for a size that always fits. Keep a `vh` fallback line before it for very old browsers."],
            ["How do you make font sizes fluid?", "Use **`clamp()`**: `font-size: clamp(1rem, 0.5rem + 2vw, 2rem)`. The middle value grows with the viewport, and the browser keeps it between the min and max. Mixing `rem` into the middle value keeps it responsive to user zoom and font settings."]
          ]
        },
        {
          id: "media-queries", t: "Responsive design & mobile-first media queries", level: "basic",
          tldr: "Start with a single-column mobile layout and add complexity with `min-width` media queries at content-driven breakpoints.",
          points: [
            "Responsive design = **fluid layouts + flexible media + media queries**. Add `<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">` or mobile browsers render a 980px desktop page zoomed out.",
            "**Mobile-first**: base CSS targets small screens; `@media (min-width: …)` layers on enhancements. Small devices download less override CSS and the simplest layout is the default.",
            "Choose breakpoints where **the content breaks**, not by device models. A few (around 40em, 64em, 80em) are usually enough.",
            "Modern range syntax: `@media (width >= 48em)` and `(30em <= width < 60em)`. Supported in all modern browsers.",
            "Media features beyond width: `prefers-color-scheme`, `prefers-reduced-motion`, `prefers-contrast`, `hover`, `pointer: coarse`, `orientation`, `print`.",
            "Use intrinsic layout (`flex-wrap`, `auto-fit`, `clamp`) first; many components then need no media query at all."
          ],
          table: {
            head: ["", "Mobile-first", "Desktop-first"],
            rows: [
              ["Base styles target", "Small screens", "Large screens"],
              ["Queries use", "`min-width`", "`max-width`"],
              ["Overrides", "Add features as space grows", "Undo features as space shrinks"],
              ["Mobile cost", "Lowest CSS work on weakest devices", "Parses and overrides desktop rules"]
            ]
          },
          code: {
            src: `/* Base: mobile, one column */
.products { display: grid; gap: 1rem; }

@media (width >= 40em) {            /* same as (min-width: 40em) */
  .products { grid-template-columns: repeat(2, 1fr); }
}
@media (width >= 64em) {
  .products { grid-template-columns: repeat(4, 1fr); }
}

/* Only show hover effects on devices that can hover */
@media (hover: hover) and (pointer: fine) {
  .card:hover { box-shadow: 0 4px 16px rgb(0 0 0 / 0.15); }
}

@media (prefers-color-scheme: dark) {
  :root { --bg: #111; --fg: #eee; }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
}`
          },
          tips: [
            "Use `em` in media queries: they respond to the user's browser font-size setting consistently across browsers.",
            "Do not hide important content on mobile with `display: none`. Reorganise it instead.",
            "Test with real devices or device mode, and also by zooming to 200%; zoom triggers your breakpoints too."
          ],
          qa: [
            ["What is mobile-first design and why use it?", "Writing base styles for the **smallest screen** and adding layout with `min-width` media queries as space grows. The simplest layout is the default, phones parse fewer overrides, and it forces you to prioritise content. It also matches progressive enhancement."],
            ["How do you choose breakpoints?", "By **content**, not devices. I resize the browser and add a breakpoint where the layout starts to look broken: lines too long, cards too squeezed. Device sizes change every year, so device-based breakpoints age badly. I also prefer intrinsic techniques so fewer breakpoints are needed."],
            ["What does the viewport meta tag do?", "`width=device-width, initial-scale=1` tells mobile browsers to use the device's width in CSS pixels as the layout viewport. Without it they assume a ~980px wide page and zoom out, so your media queries never match the phone size."],
            ["How do you handle hover on touch devices?", "Wrap hover-only enhancements in `@media (hover: hover)` so touch screens do not get “sticky” hover states. And never put essential actions behind hover; make them reachable by tap and keyboard (`:focus-visible`)."]
          ]
        },
        {
          id: "container-queries", t: "Container queries", level: "adv",
          tldr: "`@container` styles a component by the size of its container, so the same card works in a sidebar and in a wide grid.",
          points: [
            "Mark an ancestor as a query container: `container-type: inline-size` (width only, the usual choice) or `size` (both axes, needs an explicit height).",
            "Optionally name it: `container-name: card` or the shorthand `container: card / inline-size`. Queries then target the nearest container with that name.",
            "Query with `@container (width > 30rem) { … }` or `@container card (min-width: 30rem) { … }`. An element cannot query **itself**, only an ancestor.",
            "Container units: `cqw`, `cqh`, `cqi` (inline), `cqb` (block), `cqmin`, `cqmax`. Use `cqi` with `clamp()` for type that scales with the component.",
            "**Style queries** (`@container style(--theme: dark)`) test custom property values; support is still uneven (Chromium and Safari), so treat them as an enhancement.",
            "Size containers are supported in all modern browsers since 2023. A size container also creates a new stacking context and applies containment."
          ],
          table: {
            head: ["", "Media query", "Container query"],
            rows: [
              ["Responds to", "Viewport / device", "Nearest query container"],
              ["Best for", "Page-level layout", "Reusable components"],
              ["Setup", "None", "`container-type` on an ancestor"],
              ["Other features", "`prefers-*`, `hover`, print", "Container units, style queries"]
            ]
          },
          code: {
            src: `.card-wrap { container: card / inline-size; }

/* Base: stacked card */
.card { display: grid; gap: 0.75rem; }
.card h3 { font-size: clamp(1rem, 4cqi, 1.5rem); }

/* When the card's container is wide, go horizontal */
@container card (width > 28rem) {
  .card { grid-template-columns: 10rem 1fr; align-items: start; }
}`
          },
          tips: [
            "`container-type: size` collapses the element's height to 0 if it depends on its content, because size containment ignores children. Use `inline-size` unless you set a height.",
            "Do not put `container-type` on the element you want to restyle; put it on its wrapper."
          ],
          qa: [
            ["Difference between media queries and container queries?", "**Media queries** look at the viewport, so a component cannot know if it sits in a narrow sidebar on a wide screen. **Container queries** look at the size of a chosen ancestor, so the component adapts to the space it actually has. I use media queries for page layout and container queries for reusable components."],
            ["Why do you need `container-type` first?", "Querying a container's size from inside it could create loops: children change size, which changes the container, which changes the query. `container-type` applies **size containment** so the container's size does not depend on its children on that axis, which breaks the loop."],
            ["Why can't an element query its own size?", "Because its styles could change its own size and flip the query back and forth. The spec only lets you style **descendants** of a container. The usual fix is a wrapper element as the container."]
          ]
        },
        {
          id: "responsive-images", t: "Responsive images & media", level: "mid",
          tldr: "Let the browser choose the best file with `srcset` and `sizes`, use `<picture>` for art direction and formats, and reserve space to avoid layout shift.",
          points: [
            "`img { max-width: 100%; height: auto; }` is the base rule for fluid images.",
            "**Resolution switching**: `srcset` lists files with width descriptors (`800w`); `sizes` tells the browser how wide the image will be displayed. The browser picks the best file for screen size and pixel density.",
            "For fixed-size images (logos, avatars) use **x-descriptors**: `srcset=\"a.png 1x, a@2x.png 2x\"`.",
            "**Art direction** (different crop per breakpoint) and **format fallback** (AVIF → WebP → JPEG) use `<picture>` with `<source media>` or `<source type>`.",
            "Set `width` and `height` attributes (or CSS `aspect-ratio`) so the browser reserves space and avoids **CLS**. `object-fit: cover` crops without distortion.",
            "`loading=\"lazy\"` for below-the-fold images; never lazy-load the LCP hero image. `fetchpriority=\"high\"` can boost it."
          ],
          code: {
            lang: "html",
            src: `<!-- Resolution switching -->
<img src="photo-800.jpg"
     srcset="photo-400.jpg 400w, photo-800.jpg 800w, photo-1600.jpg 1600w"
     sizes="(min-width: 64em) 50vw, 100vw"
     width="1600" height="900" alt="Team at the offsite"
     loading="lazy" decoding="async">

<!-- Art direction + modern formats -->
<picture>
  <source media="(min-width: 48em)" srcset="hero-wide.avif" type="image/avif">
  <source media="(min-width: 48em)" srcset="hero-wide.jpg">
  <source srcset="hero-square.avif" type="image/avif">
  <img src="hero-square.jpg" width="800" height="800" alt="Product shot"
       fetchpriority="high">
</picture>

<style>
  img { max-width: 100%; height: auto; display: block; }
  .thumb { aspect-ratio: 1; object-fit: cover; }
</style>`
          },
          tips: [
            "Without `sizes`, the browser assumes the image is `100vw` wide and may download a far bigger file than needed.",
            "Background images in CSS can use `image-set()` for resolution, but `<img>` is better for content images (alt text, lazy loading, LCP).",
            "`display: block` on images removes the small gap under inline images caused by text baseline alignment."
          ],
          qa: [
            ["How do `srcset` and `sizes` work together?", "`srcset` gives the browser a list of candidate files with their real widths. `sizes` says how wide the image will be **rendered** at each media condition. The browser multiplies that slot width by the device pixel ratio and picks the smallest file that is big enough. It can also take network conditions into account."],
            ["When would you use `<picture>` instead of just `srcset`?", "For **art direction**, where you want a different crop or image at different breakpoints, or for **format fallback** like AVIF and WebP with a JPEG fallback. For the same image at different resolutions, plain `srcset` + `sizes` on `<img>` is enough and leaves more choice to the browser."],
            ["How do you prevent layout shift from images?", "Give every image `width` and `height` attributes (the browser derives an aspect ratio from them even when CSS makes it fluid) or set `aspect-ratio` in CSS. Then the space is reserved before the file loads and the page does not jump, which keeps **CLS** low."]
          ]
        }
      ]
    },
    {
      g: "Selectors, Motion & Modern CSS",
      items: [
        {
          id: "selectors", t: "Pseudo-classes vs pseudo-elements, :is, :where, :has", level: "mid",
          tldr: "Pseudo-classes (`:hover`) select elements in a state; pseudo-elements (`::before`) style a part of an element or create a virtual box.",
          points: [
            "**Pseudo-class** (one colon): matches an existing element by state or position: `:hover`, `:focus-visible`, `:checked`, `:nth-child(2n)`, `:first-of-type`, `:not()`, `:empty`.",
            "**Pseudo-element** (two colons): targets part of an element or generates one: `::before`, `::after`, `::first-line`, `::placeholder`, `::marker`, `::selection`, `::backdrop`.",
            "`::before`/`::after` need `content` (even `''`) and do not work on replaced elements like `img` or `input`. Text in `content` is not reliable for screen readers.",
            "`:is(a, b)` groups selectors and takes the **highest** specificity in the list; `:where(a, b)` does the same with **zero** specificity (great for resets and libraries).",
            "`:has()` is the “parent selector”: `.card:has(img)` styles a card that contains an image; `label:has(+ input:invalid)` looks at a following sibling. Supported in all modern browsers.",
            "`:nth-child(2 of .item)` counts only matching siblings. `:focus-visible` shows focus rings for keyboard users but not mouse clicks."
          ],
          table: {
            head: ["", "Pseudo-class", "Pseudo-element"],
            rows: [
              ["Syntax", "`:hover`", "`::before`"],
              ["Selects", "A whole element in a state", "A part of an element / a generated box"],
              ["Specificity", "Like a class (0,1,0)", "Like a type (0,0,1)"],
              ["How many per selector", "Many", "One, at the end"]
            ]
          },
          code: {
            src: `/* Required-field star without extra markup */
label.required::after { content: " *"; color: crimson; }

/* :is shortens long lists; :where keeps specificity at 0 */
:is(h1, h2, h3):hover { color: var(--accent); }
:where(ul, ol)[class] { list-style: none; padding: 0; }

/* :has as a parent and sibling selector */
.card:has(> img) { grid-template-rows: 12rem auto; }
form:has(input:invalid) button[type="submit"] { opacity: 0.5; }
.field:has(input:focus-visible) { outline: 2px solid var(--accent); }

/* Zebra rows, and the first 3 items */
tr:nth-child(even) { background: #f6f6f6; }
li:nth-child(-n + 3) { font-weight: 600; }

/* Keyboard-only focus ring */
button:focus-visible { outline: 3px solid #4c9ffe; outline-offset: 2px; }`
          },
          tips: [
            "`:nth-child` counts all siblings regardless of type; `:nth-of-type` counts only the same tag.",
            "Never remove focus outlines without a replacement. Use `:focus-visible` instead of `outline: none` on `:focus`.",
            "`:has()` can be expensive if used very broadly (like `body:has(...)` on large DOMs). Scope it to components."
          ],
          qa: [
            ["Difference between a pseudo-class and a pseudo-element?", "A **pseudo-class** selects an existing element based on state or position, like `:hover` or `:nth-child(2)`, and has class-level specificity. A **pseudo-element** styles a part of an element or creates a virtual child, like `::before` or `::first-line`, and has type-level specificity. The double colon distinguishes them, though browsers still accept `:before` for old pseudo-elements."],
            ["Difference between `:is()` and `:where()`?", "Both match if any selector in the list matches. **`:is()`** takes the specificity of its most specific argument, while **`:where()`** always has **zero specificity**. I use `:where()` in resets and library styles so users can override them with a single class."],
            ["What is `:has()` and what can it do that was impossible before?", "`:has()` matches an element if the selector inside matches relative to it: descendants, children (`> img`) or following siblings (`+ input`). It is the long-requested **parent selector**: styling a form when any input is invalid, or a card differently when it contains an image, without JavaScript or extra classes."],
            ["Why doesn't `::before` work on an `<img>` or `<input>`?", "They are **replaced elements** (or have no content box for children). `::before`/`::after` are inserted as children inside the element's content, and these elements cannot have children rendered. Wrap them in a `span` or style the wrapper instead."]
          ]
        },
        {
          id: "animations", t: "Transitions vs animations & performance", level: "mid",
          tldr: "Transitions animate between two states when a value changes; `@keyframes` animations run multi-step sequences on their own. Animate `transform` and `opacity` for speed.",
          points: [
            "**Transition**: needs a trigger (class change, `:hover`) and goes from the old value to the new value. Set `transition: transform 200ms ease-out;` on the base state.",
            "**Animation**: defined with `@keyframes`, can autoplay, loop (`infinite`), alternate, pause (`animation-play-state`) and keep its end state (`animation-fill-mode: forwards`).",
            "Rendering pipeline: **Style → Layout → Paint → Composite**. Changing `width`, `top` or `margin` re-runs layout; `color` or `background` re-runs paint; **`transform` and `opacity`** can run on the compositor only.",
            "`will-change: transform` hints the browser to promote a layer ahead of time. Use it sparingly and only just before an animation; every layer costs GPU memory.",
            "`display` was not animatable. Modern browsers support `transition-behavior: allow-discrete` with `@starting-style` to animate elements in and out of `display: none`.",
            "Always respect `@media (prefers-reduced-motion: reduce)`."
          ],
          table: {
            head: ["", "transition", "@keyframes animation"],
            rows: [
              ["Trigger", "A property value changes", "Starts when applied (can autoplay)"],
              ["Steps", "Start and end only", "Any number of keyframes"],
              ["Looping", "No", "`animation-iteration-count: infinite`"],
              ["JS events", "`transitionend`", "`animationstart`, `animationiteration`, `animationend`"],
              ["Typical use", "Hover, focus, open/close states", "Spinners, skeleton shimmer, attention cues"]
            ]
          },
          code: {
            src: `/* Transition: cheap, compositor-friendly */
.card { transition: transform 200ms ease-out, opacity 200ms; }
.card:hover { transform: translateY(-4px); }

/* Bad: animates layout every frame */
.panel.bad  { transition: height 300ms, left 300ms; }
/* Better: same visual effect with transform */
.panel      { transform: translateX(-100%); transition: transform 300ms; }
.panel.open { transform: none; }

/* Keyframe animation */
@keyframes spin { to { rotate: 1turn; } }
.spinner { animation: spin 1s linear infinite; }

/* Fade a popover in from display: none */
.popover {
  transition: opacity 200ms, display 200ms allow-discrete;
  opacity: 0;
}
.popover.open { display: block; opacity: 1; }
@starting-style { .popover.open { opacity: 0; } }

@media (prefers-reduced-motion: reduce) {
  .spinner { animation-duration: 3s; }
  .card, .panel { transition: none; }
}`
          },
          tips: [
            "`transition: all` is a performance and correctness trap: it also animates properties you did not intend. List properties explicitly.",
            "To animate height to `auto`, common options are a `grid-template-rows: 0fr → 1fr` transition or `interpolate-size: allow-keywords` (Chromium only for now).",
            "Reading layout (`offsetHeight`) right after writing styles in JS forces a synchronous layout (layout thrashing). Batch reads and writes."
          ],
          qa: [
            ["Difference between CSS transitions and animations?", "A **transition** interpolates a property between its old and new value when it changes, so it needs a trigger and has only a start and end. An **animation** uses `@keyframes` with any number of steps, can start by itself, loop, reverse and pause. Transitions for state changes, animations for self-running motion."],
            ["Which properties are cheap to animate and why?", "**`transform` and `opacity`**. Changing them does not affect layout or require repainting the element, so the browser can just move or fade an existing layer on the **compositor thread**, often on the GPU. Animating `width`, `top` or `margin` re-runs layout for the element and possibly the whole page every frame."],
            ["What does `will-change` do and what is the risk?", "It tells the browser a property is about to change so it can **promote the element to its own layer** in advance, avoiding a stutter at the start. The risks: every layer uses memory, too many can make things slower, and it creates a stacking context and a containing block for fixed children. Add it just before animating and remove it after."],
            ["How would you make a smooth slide-in sidebar?", "Keep it in place and move it with `transform: translateX(-100%)` → `translateX(0)` with a short `transition`, rather than animating `left` or `width`. Add `prefers-reduced-motion` handling, and make sure it is hidden from focus (`inert` or `visibility: hidden`) when closed."]
          ],
          hood: {
            impl: "Each frame the browser may run style recalculation, layout, paint and compositing. Which stages run depends on which property changed.",
            diagram: `            main thread                         compositor/GPU
┌────────┐   ┌────────┐   ┌────────┐       ┌───────────┐
│ Style  │──►│ Layout │──►│ Paint  │──────►│ Composite │──► screen
└────────┘   └────────┘   └────────┘       └───────────┘
 width, top, margin, font-size   → all four stages  (expensive)
 color, background, box-shadow   → style, paint, composite
 transform, opacity              → style, composite only (cheap)

Budget at 60fps: ~16.7ms per frame, shared with your JavaScript.`,
            points: [
              "Compositor-only animations keep running smoothly even when the main thread is busy with JavaScript.",
              "`box-shadow` and `filter: blur()` animations are paint-heavy. Animate the `opacity` of a pseudo-element that already has the shadow instead."
            ]
          }
        },
        {
          id: "variables", t: "CSS custom properties (variables)", level: "mid",
          tldr: "Custom properties are inherited, runtime values you can change per element, per media query or from JavaScript.",
          points: [
            "Declare with a `--` name (`--brand: #2563eb;`) and read with `var(--brand, fallback)`. Names are case-sensitive.",
            "They **cascade and inherit** like normal properties, so you can override them on a subtree: `.dark { --bg: #111; }`.",
            "They are resolved at **computed-value time**. If the substituted value is invalid for the property, the property behaves as `unset` (not as the previous valid rule).",
            "Change them from JS with `el.style.setProperty('--x', '10px')` and read with `getComputedStyle(el).getPropertyValue('--x')`.",
            "They cannot be used inside media query conditions or selectors, only in property values.",
            "`@property` registers a typed property (`syntax: '<color>'`, `inherits`, `initial-value`), which makes it **animatable** and validated."
          ],
          table: {
            head: ["", "CSS custom properties", "Sass/Less variables"],
            rows: [
              ["When resolved", "Runtime, in the browser", "Build time, compiled away"],
              ["Cascade / inherit", "Yes", "No (lexical scope in source)"],
              ["Change in media query or from JS", "Yes", "No"],
              ["Use in media query condition", "No", "Yes"]
            ]
          },
          code: {
            src: `:root {
  --space: 1rem;
  --radius: 8px;
  --bg: #fff;
  --fg: #111;
  --accent: #2563eb;
}
[data-theme="dark"] { --bg: #0f172a; --fg: #e2e8f0; }

body  { background: var(--bg); color: var(--fg); }
.card { padding: calc(var(--space) * 2); border-radius: var(--radius); }

/* Component API via variables */
.btn { background: var(--btn-bg, var(--accent)); }
.btn.danger { --btn-bg: crimson; }

/* Typed, animatable property */
@property --angle {
  syntax: "<angle>";
  inherits: false;
  initial-value: 0deg;
}
.ring { background: conic-gradient(var(--accent) var(--angle), #ddd 0);
        transition: --angle 600ms; }
.ring:hover { --angle: 270deg; }`
          },
          tips: [
            "`--gap: 10;` then `margin: var(--gap)px` does **not** work. Use `calc(var(--gap) * 1px)`.",
            "A theme switch is just changing a few variables on `:root` or a `data-theme` attribute; no class juggling on each component."
          ],
          qa: [
            ["Difference between CSS variables and Sass variables?", "**Sass variables** are replaced at build time, so the browser never sees them; they cannot change per element or at runtime. **CSS custom properties** live in the browser, follow the cascade and inheritance, can be overridden in a subtree or a media query, and can be changed from JavaScript. Sass variables can still be used in media query conditions, which CSS variables cannot."],
            ["How would you implement dark mode?", "Define color tokens as custom properties on `:root`, override them in `@media (prefers-color-scheme: dark)` and in a `[data-theme=\"dark\"]` selector for a manual toggle saved in `localStorage`. Components only use `var(--bg)` etc. Also set `color-scheme: light dark` so form controls and scrollbars match."],
            ["What happens if a variable holds an invalid value for the property?", "The declaration is **invalid at computed-value time**: the property falls back to `unset` (inherited value or initial), not to an earlier valid declaration. That is why `var()` fallbacks and `@property` with a type are useful."]
          ]
        },
        {
          id: "modern-css", t: "Modern CSS: nesting, subgrid, logical properties", level: "adv",
          tldr: "Native nesting, subgrid, logical properties and newer functions remove much of what preprocessors and JS used to do.",
          points: [
            "**Native nesting** works in all modern browsers: `.card { & h2 { … } &:hover { … } }`. A nested selector acts like it is wrapped in `:is()`, so specificity follows `:is()` rules. Plain nested selectors like `.card { h2 { } }` are allowed too.",
            "**Subgrid**: `grid-template-columns: subgrid` lets a nested grid reuse its parent's tracks, so card titles, bodies and footers line up across cards.",
            "**Logical properties** follow writing direction: `margin-inline-start` instead of `margin-left`, `padding-block`, `inset-inline-end`, `inline-size` instead of `width`. They make RTL and vertical text work automatically.",
            "Also worth knowing: `aspect-ratio`, `gap` in flexbox, `min()/max()/clamp()`, `accent-color`, `color-mix()`, `text-wrap: balance`, `:focus-visible`, `@supports`, the `<dialog>` element and the Popover API.",
            "Use `@supports (selector(:has(*)))` or `@supports (display: grid)` for feature detection and progressive enhancement."
          ],
          table: {
            head: ["Physical", "Logical (horizontal LTR writing mode)"],
            rows: [
              ["`margin-left`", "`margin-inline-start`"],
              ["`padding-top` / `padding-bottom`", "`padding-block`"],
              ["`width` / `height`", "`inline-size` / `block-size`"],
              ["`right: 0`", "`inset-inline-end: 0`"],
              ["`text-align: left`", "`text-align: start`"]
            ]
          },
          code: {
            src: `/* Native nesting */
.card {
  padding-block: 1rem;
  padding-inline: 1.25rem;
  border-inline-start: 4px solid var(--accent);

  & h2 { margin-block-end: 0.5rem; }
  &:hover { background: color-mix(in srgb, var(--accent) 8%, white); }
  .dark & { background: #1e293b; }      /* parent context */

  @media (width >= 48em) { padding-inline: 2rem; }
}

/* Subgrid: header/body/footer rows align across all cards */
.cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
  gap: 1rem;
}
.cards > .card {
  display: grid;
  grid-row: span 3;
  grid-template-rows: subgrid;
}

@supports not (grid-template-rows: subgrid) {
  .cards > .card { grid-template-rows: auto 1fr auto; }
}`
          },
          tips: [
            "Unlike Sass, native nesting does not concatenate strings: `&__title` (BEM-style) is not supported.",
            "Subgrid tracks inherit the parent's `gap` by default; you can override it on the subgrid."
          ],
          qa: [
            ["What is subgrid and what problem does it solve?", "A nested grid with `grid-template-columns` or `grid-template-rows: subgrid` **uses its parent's tracks** instead of defining its own. Classic use: a row of cards where titles have different lengths; with subgrid the titles, bodies and buttons all line up across cards. Before, you needed fixed heights or JavaScript."],
            ["Why use logical properties?", "They describe layout in terms of **inline and block direction** instead of left/right/top/bottom. For a site that supports right-to-left languages like Arabic, `margin-inline-start` flips automatically when `dir=\"rtl\"`, so you do not need a separate RTL stylesheet."],
            ["How is native CSS nesting different from Sass nesting?", "Native nesting is parsed by the browser and each nested selector behaves like `:is(parent) child`, so specificity takes the most specific parent selector. Sass does a textual expansion at build time and supports string concatenation like `&__element`, which native CSS does not."],
            ["How do you use new CSS features safely?", "**Progressive enhancement**: write a working baseline, then add the new feature inside `@supports`, or rely on the fact that browsers ignore declarations they do not understand (put the fallback line first). Check Baseline status on MDN or web.dev before relying on it."]
          ]
        },
        {
          id: "architecture", t: "CSS architecture: BEM, CSS Modules, CSS-in-JS, Tailwind", level: "adv",
          tldr: "Every approach fights the same problem, global scope and specificity in a large codebase, with different trade-offs in build cost, runtime cost and DX.",
          points: [
            "**BEM** (`block__element--modifier`): a naming convention that keeps selectors flat (one class, low specificity) and makes ownership obvious. No tooling, but relies on discipline.",
            "**CSS Modules**: the build tool rewrites class names to unique hashes per file, giving **local scope by default**. Plain CSS, zero runtime, works well with React and Next.js.",
            "**Runtime CSS-in-JS** (styled-components, Emotion): styles live in components and can use props, but inject styles at runtime, add JS cost, and fit badly with React Server Components and streaming SSR.",
            "**Zero-runtime CSS-in-JS** (vanilla-extract, Linaria, Panda CSS) writes styles in TS/JS but extracts static CSS at build time.",
            "**Tailwind** (utility-first): small single-purpose classes in markup, a design-token scale, only used classes are generated, tiny CSS that stops growing. Trade-offs: long class lists, a learning curve, and markup coupled to styling.",
            "Whatever you pick: design tokens in custom properties, a reset in a low layer, low and flat specificity, and co-located component styles."
          ],
          table: {
            head: ["Approach", "Scoping", "Runtime cost", "Main downside"],
            rows: [
              ["Global CSS + BEM", "Naming convention", "None", "Discipline; nothing enforces it"],
              ["CSS Modules", "Hashed class names (build)", "None", "Dynamic styles need classes or variables"],
              ["Runtime CSS-in-JS", "Generated classes at runtime", "Yes (JS + style injection)", "Perf, SSR/RSC friction"],
              ["Zero-runtime CSS-in-JS", "Generated at build", "None", "Extra build tooling"],
              ["Tailwind", "Utilities, no custom names", "None", "Noisy markup, team buy-in"]
            ]
          },
          code: [
            {
              title: "BEM",
              src: `/* block__element--modifier */
.card { }
.card__title { }
.card__button { }
.card__button--primary { }
.card--featured .card__title { }    /* modifier on the block */`
            },
            {
              title: "CSS Modules (Button.module.css)",
              src: `/* Button.module.css -> compiled to e.g. .Button_primary__x7Ka2 */
.primary { background: var(--accent); color: white; }
.primary:disabled { opacity: 0.5; }

/* In a component: import styles from './Button.module.css';
   <button className={styles.primary}>Save</button> */`
            },
            {
              title: "Tailwind utilities",
              lang: "html",
              src: `<button class="rounded-lg bg-blue-600 px-4 py-2 text-white
               hover:bg-blue-700 focus-visible:outline-2
               disabled:opacity-50 md:px-6">
  Save
</button>`
            }
          ],
          tips: [
            "Avoid building Tailwind class names with string concatenation (`bg-${color}-500`); the scanner only finds complete class names in source files.",
            "Mixing approaches is fine (Tailwind for layout and spacing, CSS Modules for complex components) but agree on it as a team."
          ],
          qa: [
            ["What is BEM and why use it?", "**Block, Element, Modifier**: a naming convention like `.card__title--large`. Every selector is a single class, so specificity stays flat and predictable, names show which component owns a style, and there are no accidental collisions. It needs no tooling, but nothing stops someone breaking the convention."],
            ["CSS Modules vs CSS-in-JS?", "**CSS Modules** keep plain CSS files but scope class names at build time, with no runtime cost. **CSS-in-JS** writes styles in JavaScript, which makes prop-based dynamic styles easy, but runtime libraries add bundle size, style-injection work on render, and friction with server components. If I need dynamic values with CSS Modules, I pass them through custom properties."],
            ["What are the pros and cons of Tailwind?", "Pros: **no naming**, a consistent design scale, fast iteration, styles that are local to the markup, and a small CSS bundle because only used utilities are generated. Cons: long class strings, a learning curve, harder to read for people who know CSS, and design changes may mean editing many templates unless you extract components. It works best in component-based apps where the component is the abstraction."],
            ["How would you structure CSS for a large app with many teams?", "Shared **design tokens** as custom properties; a cascade layer order such as `reset, base, components, utilities`; **scoped component styles** (CSS Modules or utilities) so teams cannot leak styles; low and flat specificity; lint rules (Stylelint) and a visual regression test suite. Global styles kept tiny and owned by one team."]
          ]
        }
      ]
    }
  ]
});
