/* Dev Recall — HTML & Accessibility interview cheat sheet.
   Sources consulted: MDN Web Docs (HTML elements, attributes, ARIA, Web APIs), W3C WAI
   (WCAG 2.2, What's New in WCAG 2.2, ARIA Authoring Practices Guide, Using ARIA), web.dev,
   and common question lists (GeeksforGeeks, InterviewBit, roadmap.sh). Written in our own
   words. Every snippet with `out` is executed by tools/check.mjs and must print exactly that output. */
DR.register({
  id: "html-accessibility",
  module: "frontend",
  title: "HTML & Accessibility",
  sub: "Semantic markup, forms, media, loading, SEO, WCAG, ARIA and keyboard support",
  lang: "html",
  intro: "HTML questions look easy, but interviewers use them to see whether you **write markup that browsers, search engines and assistive tech understand**. Expect questions on semantic elements, forms, images, `async` vs `defer`, then a deeper accessibility round: WCAG, ARIA rules, accessible names, focus management, live regions and modals. Read the 15-minute revision first, then switch to **Quiz** mode and answer out loud.",
  quick: [
    "Always start with `<!DOCTYPE html>`. Without it the browser falls back to **quirks mode** and old layout rules.",
    "Put `<meta charset=\"utf-8\">` first in `<head>`, add `<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">`, and set `<html lang=\"en\">` so screen readers use the right voice.",
    "Use **semantic elements** (`header nav main article section aside footer`) instead of `div` soup. They give free landmarks, better SEO and keyboard behaviour.",
    "Every form control needs a **label**: `<label for=\"id\">` or a wrapping label. A placeholder is not a label.",
    "`<button>` inside a form defaults to `type=\"submit\"`. Set `type=\"button\"` for non-submit buttons.",
    "`alt` text: describe the purpose of meaningful images; use `alt=\"\"` for decorative ones. Never leave `alt` out.",
    "`srcset` + `sizes` let the browser pick a resolution; `<picture>` is for art direction or new formats (AVIF/WebP). Do not lazy-load the LCP image.",
    "`defer` runs scripts in order after parsing; `async` runs each one as soon as it downloads, in any order. `type=\"module\"` is deferred by default.",
    "WCAG = **POUR** (Perceivable, Operable, Understandable, Robust) with levels A, AA, AAA. Current version is **2.2**; **AA** is the usual legal target.",
    "First rule of ARIA: **use a native element** if one exists. No ARIA is better than bad ARIA.",
    "`aria-labelledby` beats `aria-label` beats native label in the name calculation. `aria-describedby` adds extra help text, not the name.",
    "`tabindex=\"0\"` adds an element to tab order, `-1` makes it focusable only by script, positive values break the natural order: avoid them.",
    "Contrast: **4.5:1** for normal text, **3:1** for large text and for UI parts and focus indicators (AA).",
    "Live regions (`aria-live=\"polite\"`, `role=\"status\"`, `role=\"alert\"`) announce dynamic updates. The region must exist before you change its text.",
    "Modals: use `<dialog>` with `showModal()`. It traps focus, makes the page inert and closes on Esc. Return focus to the opener.",
    "Automated tools (axe, Lighthouse) find only part of the problems. Always add a keyboard-only pass and a screen-reader pass."
  ],
  groups: [
    {
      g: "Document & core HTML",
      items: [
        {
          id: "doc-structure", t: "Document structure & doctype", level: "basic",
          tldr: "A valid page is a doctype, then `<html lang>` with one `<head>` (metadata) and one `<body>` (content).",
          points: [
            "`<!DOCTYPE html>` is not a tag. It tells the browser to use **standards mode**. Missing it triggers **quirks mode**, which emulates old browser bugs (for example the box model).",
            "`<html lang=\"en\">` sets the page language. Screen readers pick pronunciation from it, and browsers use it for hyphenation and translation. Use `lang` on parts in another language.",
            "`<head>` holds metadata that is not shown: charset, title, meta tags, links to CSS, scripts, icons.",
            "`<body>` holds the visible content. There is exactly one of each.",
            "The browser is forgiving: it fixes bad markup while building the **DOM**. Valid HTML still matters because error recovery can produce a tree you did not expect.",
            "HTML is a **living standard** maintained by WHATWG. There is no \"HTML6\"; \"HTML5\" today just means modern HTML."
          ],
          code: {
            title: "Minimal modern page",
            src: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Orders – Acme Shop</title>
  <link rel="stylesheet" href="/app.css">
  <script src="/app.js" defer></script>
</head>
<body>
  <a class="skip-link" href="#main">Skip to main content</a>
  <header>…</header>
  <main id="main">…</main>
  <footer>…</footer>
</body>
</html>`
          },
          tips: [
            "The doctype is case-insensitive, but `<!DOCTYPE html>` is the convention.",
            "A missing `lang` is one of the most common automated accessibility failures (WCAG 3.1.1 Language of Page)."
          ],
          qa: [
            ["What does `<!DOCTYPE html>` do?", "It is a **document type declaration** that switches the browser into **standards mode**. Without it the browser uses **quirks mode**, which copies old browser behaviour such as a different box model, so layouts can break in strange ways. It is not an HTML element and has no closing tag."],
            ["Why set the `lang` attribute?", "**`lang`** tells screen readers which language and voice to use, so words are pronounced correctly. It also helps browser translation, spell-check, hyphenation and search engines. Set it on `<html>`, and on any element whose content is in a different language."],
            ["What happens when the browser meets invalid HTML?", "The HTML parser has **defined error recovery**: it closes open tags, moves misplaced elements and keeps going. It never shows an error to the user. The problem is that the resulting **DOM** may differ from what you meant, which breaks CSS, scripts and accessibility. So run a validator."]
          ],
          hood: {
            impl: "The browser turns bytes into a **DOM** and CSS into a **CSSOM**, combines them into a render tree, then lays out and paints. The DOM also feeds the **accessibility tree**.",
            diagram: `bytes ─► tokenizer ─► tree builder ─► DOM ─────┐
                              ▲                 ├─► render tree ─► layout/paint
  <script> (classic, no       │   CSS ─► CSSOM ─┘
  async/defer) pauses parser ─┘
                                DOM + ARIA ─► accessibility tree ─► screen reader`,
            points: [
              "A classic `<script>` without `async`/`defer` stops the tree builder until it downloads and runs, because it might call `document.write`.",
              "A **preload scanner** looks ahead in the raw HTML and starts downloading images, CSS and scripts early, even while the parser is blocked.",
              "CSS blocks rendering (and blocks scripts that come after it), but not parsing."
            ]
          }
        },
        {
          id: "head-meta", t: "Head & meta tags (charset, viewport, OG)", level: "basic",
          tldr: "The head controls encoding, mobile scaling, the tab title, search snippets and social share cards.",
          points: [
            "`<meta charset=\"utf-8\">` must appear within the **first 1024 bytes** so the parser decodes text correctly from the start.",
            "`<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">` makes mobile browsers use the device width instead of a ~980px fake desktop width.",
            "Do not add `user-scalable=no` or `maximum-scale=1`. Blocking zoom fails WCAG 1.4.4 (Resize Text).",
            "`<title>` is shown in tabs, bookmarks and search results, and it is the first thing a screen reader announces. Make it unique per page.",
            "**Open Graph** (`og:title`, `og:description`, `og:image`, `og:url`, `og:type`) controls link previews on social apps and chat tools. `twitter:card` sets the X/Twitter card style.",
            "Resource hints: `rel=\"preload\"` (fetch this now), `rel=\"preconnect\"` (open the connection early), `rel=\"prefetch\"` (likely needed for the next page), `rel=\"canonical\"` (the preferred URL)."
          ],
          table: {
            title: "Common head tags",
            head: ["Tag", "Purpose", "Note"],
            rows: [
              ["`<meta charset=\"utf-8\">`", "Text encoding", "First thing in head"],
              ["`<meta name=\"viewport\">`", "Responsive scaling on mobile", "Never disable zoom"],
              ["`<title>`", "Tab title, search title", "Unique, specific first"],
              ["`<meta name=\"description\">`", "Search result snippet", "Not a direct ranking factor"],
              ["`<meta property=\"og:*\">`", "Social share preview", "Uses `property`, not `name`"],
              ["`<link rel=\"canonical\">`", "Preferred URL for duplicates", "Absolute URL"],
              ["`<meta name=\"robots\">`", "`noindex`, `nofollow`", "Page must be crawlable to be read"]
            ]
          },
          code: {
            src: `<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Blue Running Shoes – Acme</title>
  <meta name="description" content="Lightweight running shoes with free returns.">
  <link rel="canonical" href="https://acme.example/shoes/blue-runner">

  <!-- Social cards -->
  <meta property="og:type" content="product">
  <meta property="og:title" content="Blue Running Shoes">
  <meta property="og:description" content="Lightweight, free returns.">
  <meta property="og:image" content="https://acme.example/img/blue-runner-1200x630.jpg">
  <meta property="og:url" content="https://acme.example/shoes/blue-runner">
  <meta name="twitter:card" content="summary_large_image">

  <link rel="preconnect" href="https://cdn.acme.example">
  <link rel="preload" href="/fonts/inter.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
</head>`
          },
          tips: [
            "OG images should use an absolute URL. About 1200×630 is the common size for large cards.",
            "Font preloads need `crossorigin` even on the same origin, or the font is fetched twice."
          ],
          qa: [
            ["What does the viewport meta tag do?", "Without it, mobile browsers render the page at a wide virtual width (around 980px) and shrink it. **`width=device-width, initial-scale=1`** makes the layout viewport match the device width, so media queries and responsive CSS work as expected.\nDo not disable zoom with `user-scalable=no`; low-vision users need it."],
            ["What is Open Graph?", "**Open Graph** is a set of `<meta property=\"og:…\">` tags, first made by Facebook, that tell social apps, Slack, WhatsApp and others what title, description and image to show when someone shares your link. They do not affect Google ranking directly but improve click-through."],
            ["Difference between `preload`, `prefetch` and `preconnect`?", "**`preload`** fetches a resource the current page will certainly need, at high priority (fonts, hero image, critical CSS). **`prefetch`** fetches something likely needed for a future navigation, at low priority. **`preconnect`** only opens DNS + TCP + TLS to an origin early, so later requests to it start faster."]
          ]
        },
        {
          id: "semantic-elements", t: "Semantic elements, block vs inline", level: "basic",
          tldr: "Pick elements by **meaning**, not looks. Meaning gives landmarks, keyboard behaviour and SEO for free; CSS decides the looks.",
          points: [
            "Landmarks: `<header>` (banner when top-level), `<nav>`, `<main>` (one visible per page), `<aside>` (complementary), `<footer>` (contentinfo when top-level), `<form>` and `<section>` when they have a name.",
            "`<article>` is self-contained content that makes sense on its own (post, card, comment). `<section>` is a themed part of a page and should have a heading. `<div>` has no meaning: use it only for styling hooks.",
            "Text semantics: `<strong>` (importance) vs `<b>` (just bold), `<em>` (stress) vs `<i>` (alternate voice, terms). Also `<time datetime>`, `<abbr>`, `<mark>`, `<code>`, `<blockquote>`, `<figure>` + `<figcaption>`, `<address>`.",
            "Headings `<h1>`–`<h6>` form the page outline. Screen-reader users jump by headings, so do not skip levels just for size.",
            "Interactive: `<button>` for actions, `<a href>` for navigation, `<details>`/`<summary>` for disclosure, `<dialog>` for modals.",
            "**Block** elements start on a new line and take full width (`div p h1 ul section`). **Inline** elements flow inside text and ignore width/height (`span a strong em`). This is just the default CSS `display`, which you can change."
          ],
          table: {
            title: "Block vs inline vs inline-block (default display)",
            head: ["", "block", "inline", "inline-block"],
            rows: [
              ["Starts on new line", "Yes", "No", "No"],
              ["width / height apply", "Yes", "No", "Yes"],
              ["Vertical margin/padding pushes others", "Yes", "Padding paints but does not push lines", "Yes"],
              ["Examples", "`div p h1 ul li section`", "`span a em strong code`", "`button input select img*`"]
            ]
          },
          code: {
            title: "Div soup vs semantic layout",
            src: `<!-- Bad: no landmarks, no headings, a fake button -->
<div class="top"><div class="menu">…</div></div>
<div class="content">
  <div class="title">Release notes</div>
  <div class="btn" onclick="save()">Save</div>
</div>

<!-- Good -->
<header>
  <nav aria-label="Primary">…</nav>
</header>
<main>
  <article>
    <h1>Release notes</h1>
    <p>Published <time datetime="2026-11-30">30 Nov 2026</time></p>
    <figure>
      <img src="chart.png" alt="Bug count fell from 40 to 12 in November">
      <figcaption>Open bugs per month</figcaption>
    </figure>
    <button type="button">Save</button>
  </article>
  <aside aria-label="Related posts">…</aside>
</main>
<footer>© 2026 Acme</footer>`
          },
          tips: [
            "`img`, `input`, `button` and `select` are **replaced** or form elements: they are inline-level but can take width/height. That is the `img*` in the table.",
            "If you use two `<nav>` elements, give each an `aria-label` so screen-reader users can tell them apart.",
            "Click handlers on a `<div>` give no focus, no Enter/Space support and no role. Use `<button>`."
          ],
          qa: [
            ["What is semantic HTML and why does it matter?", "**Semantic HTML** means choosing elements by what the content is, such as `<nav>`, `<article>` or `<button>`, rather than generic `<div>`s. Benefits: screen readers get landmarks and roles, keyboard support comes built in, search engines understand the structure, and code is easier to read."],
            ["Difference between `<section>`, `<article>` and `<div>`?", "**`<article>`** is complete on its own and could be reused elsewhere: a blog post, a product card, a comment. **`<section>`** groups related content inside a page and normally has a heading. **`<div>`** has no meaning at all and is only a styling or scripting hook."],
            ["`<b>` vs `<strong>`, `<i>` vs `<em>`?", "**`<strong>`** marks strong importance and **`<em>`** marks stress emphasis, which can change meaning. `<b>` and `<i>` only set a style convention (keywords, a foreign phrase, a ship name) without extra importance. Most screen readers do not change voice for either, so the main value is correct meaning."],
            ["Difference between block and inline elements?", "**Block** elements start on a new line and fill the available width; width, height and vertical margins work. **Inline** elements sit inside a line of text, are only as wide as their content, and ignore width/height and vertical margins. **inline-block** flows inline but accepts box sizing. These are default `display` values, not fixed rules."],
            ["How many `<h1>` should a page have?", "There is no hard rule in the spec, but **one `<h1>`** describing the page is the accepted best practice. The old \"outline algorithm\" that would reset heading levels inside sections was never implemented by browsers and has been removed from the spec, so use real heading levels in order."]
          ]
        }
      ]
    },
    {
      g: "Forms, tables & media",
      items: [
        {
          id: "forms", t: "Forms, input types & labels", level: "basic",
          tldr: "Use the right input type, a real label for every control, and group related controls with `fieldset`/`legend`.",
          points: [
            "Link a label with `<label for=\"email\">` + `id=\"email\"`, or wrap the input inside the label. Clicking the label focuses the input, and screen readers read it as the name.",
            "Input types give the right mobile keyboard and free validation: `email`, `tel`, `url`, `number`, `search`, `password`, `date`, `time`, `datetime-local`, `month`, `week`, `color`, `range`, `file`, `checkbox`, `radio`, `hidden`.",
            "`name` is the key sent to the server; `id` is for the label and scripts. Radios with the same `name` form one group.",
            "`autocomplete` tokens (`email`, `given-name`, `street-address`, `one-time-code`, `new-password`) enable autofill and are required by WCAG 1.3.5 for personal data.",
            "`<fieldset>` + `<legend>` group radios or checkboxes so the question (\"Delivery speed\") is read with each option.",
            "`method=\"get\"` puts data in the URL (searches, filters). `method=\"post\"` sends it in the body (anything that changes data or is sensitive)."
          ],
          code: {
            src: `<form action="/signup" method="post">
  <label for="email">Email</label>
  <input id="email" name="email" type="email" autocomplete="email" required>

  <label>
    Phone (optional)
    <input name="phone" type="tel" autocomplete="tel" inputmode="tel">
  </label>

  <fieldset>
    <legend>Delivery speed</legend>
    <label><input type="radio" name="speed" value="std" checked> Standard</label>
    <label><input type="radio" name="speed" value="exp"> Express</label>
  </fieldset>

  <label for="plan">Plan</label>
  <select id="plan" name="plan">
    <option value="free">Free</option>
    <option value="pro">Pro</option>
  </select>

  <button type="submit">Create account</button>
  <button type="button" id="cancel">Cancel</button>
</form>`
          },
          tips: [
            "A **placeholder is not a label**: it disappears on typing, often has low contrast and is not reliably announced.",
            "`disabled` fields are not submitted and cannot be focused. `readonly` fields are submitted and can be focused.",
            "`type=\"number\"` is for real quantities. For card numbers, PINs and ZIP codes use `type=\"text\"` with `inputmode=\"numeric\"`."
          ],
          qa: [
            ["How do you associate a label with an input?", "Two ways: an **explicit** label with `for` matching the input's `id`, or an **implicit** label that wraps the input. Both give the input its accessible name and make the label clickable. Explicit is more robust across tools. `aria-label` works too, but only as a fallback when there is no visible text."],
            ["Difference between `disabled` and `readonly`?", "**`readonly`** inputs cannot be edited but can be focused, selected and are **sent** with the form. **`disabled`** inputs cannot be focused, are skipped in tab order, and are **not sent**. `readonly` only applies to text-like inputs."],
            ["Why should a `<button>` in a form have an explicit type?", "Inside a form, a button's **default type is `submit`**. A \"Cancel\" or \"Show password\" button without `type=\"button\"` will submit the form by accident. Always set the type explicitly."]
          ]
        },
        {
          id: "validation", t: "Validation & accessible form errors", level: "adv",
          tldr: "Use built-in constraints first, the Constraint Validation API for custom rules, and make errors visible, specific and announced.",
          points: [
            "Built-in constraints: `required`, `type`, `min`/`max`/`step`, `minlength`/`maxlength`, `pattern` (implicitly anchored to the whole value). The form will not submit while any fails.",
            "Each control has a `validity` object (`valueMissing`, `typeMismatch`, `patternMismatch`, `tooShort`, `rangeOverflow`, `customError` …) plus `checkValidity()`, `reportValidity()` and `setCustomValidity(msg)`.",
            "`novalidate` on the form turns off the browser's bubbles so you can show your own messages, while still using the API.",
            "`:invalid` matches immediately on page load; `:user-invalid` only matches after the user has interacted, which is what you usually want to style.",
            "Accessible errors: set `aria-invalid=\"true\"`, link the message with `aria-describedby`, say what is wrong and how to fix it, and do not rely on red color alone (WCAG 3.3.1, 3.3.3).",
            "On submit with many errors, move focus to an **error summary** at the top with links to each field, or focus the first invalid field.",
            "Client validation is for UX only. **Always validate again on the server.**"
          ],
          code: [
            {
              title: "Markup for an accessible error",
              src: `<form id="signup" novalidate>
  <div id="error-summary" role="alert" tabindex="-1" hidden></div>

  <label for="pwd">Password</label>
  <p id="pwd-hint">At least 12 characters.</p>
  <input id="pwd" name="pwd" type="password" autocomplete="new-password"
         minlength="12" required aria-describedby="pwd-hint pwd-error">
  <p id="pwd-error" class="error" hidden></p>

  <button>Sign up</button>
</form>`
            },
            {
              title: "Wiring it with the Constraint Validation API (browser only)",
              lang: "js",
              src: `const form = document.getElementById('signup');
form.addEventListener('submit', (e) => {
  const pwd = form.elements.pwd;
  const err = document.getElementById('pwd-error');
  if (pwd.validity.valid) {
    pwd.removeAttribute('aria-invalid');
    err.hidden = true;
    return;
  }
  e.preventDefault();
  err.textContent = pwd.validity.valueMissing
    ? 'Enter a password.'
    : 'Password must be at least 12 characters.';
  err.hidden = false;
  pwd.setAttribute('aria-invalid', 'true');
  pwd.focus();                  // focus lands on the field, its error is read
});`
            }
          ],
          tips: [
            "Do not validate on every keystroke and shout errors at people still typing. Validate on blur or submit.",
            "`pattern` is compiled with the `v` flag in modern browsers, so some characters such as `-` inside a character class must be escaped.",
            "Keep error text next to the field and in the DOM order a screen reader will reach."
          ],
          qa: [
            ["What is the Constraint Validation API?", "It is the browser API behind built-in validation. Each control exposes **`validity`** (a `ValidityState` with flags like `valueMissing` or `patternMismatch`), `validationMessage`, `checkValidity()` (returns a boolean and fires `invalid`), `reportValidity()` (also shows the message) and `setCustomValidity()` for your own rules. An empty string passed to `setCustomValidity` clears the custom error."],
            ["How do you make form errors accessible?", "Show a **text message** next to the field, not just a red border. Mark the field with `aria-invalid=\"true\"` and link the message with **`aria-describedby`** so it is read when the field gets focus. On submit, move focus to the first error or an error summary. Messages should say how to fix the problem."],
            ["Why validate on the server if the browser already does it?", "Client validation is **trivial to bypass**: devtools, `novalidate`, curl or a modified request. It exists for fast feedback. The server is the only place you can trust, so every rule must be enforced there too."],
            ["`:invalid` vs `:user-invalid`?", "**`:invalid`** matches any control that fails its constraints, even before the user touches it, so required fields look red on page load. **`:user-invalid`** only matches after the user has changed the value or tried to submit, which is the better default for styling errors."]
          ]
        },
        {
          id: "tables", t: "Tables", level: "basic",
          tldr: "Tables are for **tabular data** only. Use `caption`, `th` and `scope` so each cell can be read with its headers.",
          points: [
            "Structure: `<table>` > `<caption>` > `<thead>` / `<tbody>` / `<tfoot>` > `<tr>` > `<th>` / `<td>`.",
            "`<caption>` is the table's accessible name and visible title.",
            "`<th scope=\"col\">` and `<th scope=\"row\">` tell screen readers which header applies, so moving cell by cell reads \"Q2, Revenue, 1.4M\".",
            "For complex tables with multi-level headers, give headers `id`s and list them in each cell's `headers` attribute.",
            "`colspan` and `rowspan` merge cells. Keep them simple; heavy merging is hard to navigate by ear.",
            "Never use tables for page layout. If you must keep an old layout table, add `role=\"presentation\"`."
          ],
          code: {
            src: `<table>
  <caption>Revenue by quarter (USD)</caption>
  <thead>
    <tr>
      <th scope="col">Quarter</th>
      <th scope="col">Revenue</th>
      <th scope="col">Growth</th>
    </tr>
  </thead>
  <tbody>
    <tr><th scope="row">Q1</th><td>1.2M</td><td>4%</td></tr>
    <tr><th scope="row">Q2</th><td>1.4M</td><td>17%</td></tr>
  </tbody>
  <tfoot>
    <tr><th scope="row">Total</th><td colspan="2">2.6M</td></tr>
  </tfoot>
</table>`
          },
          tips: [
            "Setting `display: block` or `grid` on table elements can strip table semantics in some browsers. Re-add roles or avoid it.",
            "Wide tables on mobile: wrap them in a scroll container with a label and `tabindex=\"0\"` so keyboard users can scroll it."
          ],
          qa: [
            ["How do you make a data table accessible?", "Use real `<table>` markup with a **`<caption>`**, `<th>` for header cells with **`scope`** set to `col` or `row`, and `thead`/`tbody`. For complex tables, connect cells to headers with `id` and `headers`. Then a screen reader announces the matching headers as the user moves between cells."],
            ["Why not use tables for layout?", "Screen readers announce tables as data with row and column counts, which confuses users. Layout tables are also hard to make responsive and mix structure with presentation. **CSS Grid and Flexbox** do layout properly today."]
          ]
        },
        {
          id: "images", t: "Images: alt, srcset, sizes, picture, lazy loading", level: "mid",
          tldr: "Give every image a correct `alt`, let the browser choose the right file with `srcset`/`sizes`, and reserve space with width/height.",
          points: [
            "`alt` describes the **purpose** of the image in context. Decorative images get `alt=\"\"` so screen readers skip them. If an image is a link, the alt should describe the destination.",
            "`srcset` with **`w` descriptors** + `sizes` lets the browser pick by layout width and pixel density. `srcset` with **`x` descriptors** (`1x`, `2x`) is for fixed-size images.",
            "`sizes` tells the browser how wide the image will be **before CSS loads**, for example `(min-width: 800px) 50vw, 100vw`. Without it, the browser assumes `100vw`.",
            "`<picture>` + `<source>`: use `type` to offer new formats (AVIF, WebP) with a fallback, or `media` for **art direction** (a different crop on mobile). The inner `<img>` is required; it carries `alt` and is what actually renders.",
            "`loading=\"lazy\"` delays offscreen images. Never lazy-load the **LCP** hero image; give it `fetchpriority=\"high\"` instead.",
            "Always set `width` and `height` (or CSS `aspect-ratio`) so the browser reserves space and avoids layout shift (**CLS**)."
          ],
          table: {
            title: "Which tool to use",
            head: ["Need", "Use", "Browser has a choice?"],
            rows: [
              ["Same image, different resolutions", "`srcset` (`w`) + `sizes`", "Yes, it may pick any candidate"],
              ["Fixed-size image on retina screens", "`srcset` with `1x, 2x`", "Yes"],
              ["Newer format with fallback", "`<picture>` + `<source type>`", "No, first supported source wins"],
              ["Different crop per screen size", "`<picture>` + `<source media>`", "No, first matching source wins"],
              ["Below-the-fold image", "`loading=\"lazy\"`", "Browser decides when to fetch"]
            ]
          },
          code: [
            {
              src: `<!-- Responsive resolution switching -->
<img src="shoe-800.jpg"
     srcset="shoe-400.jpg 400w, shoe-800.jpg 800w, shoe-1600.jpg 1600w"
     sizes="(min-width: 1000px) 50vw, 100vw"
     width="800" height="600"
     alt="Blue running shoe, side view"
     loading="lazy" decoding="async">

<!-- Format fallback + art direction; the hero is NOT lazy -->
<picture>
  <source media="(max-width: 600px)" srcset="hero-square.avif" type="image/avif">
  <source srcset="hero-wide.avif" type="image/avif">
  <source srcset="hero-wide.webp" type="image/webp">
  <img src="hero-wide.jpg" width="1600" height="600"
       alt="Runners crossing a bridge at sunrise" fetchpriority="high">
</picture>

<!-- Decorative image: empty alt, not missing alt -->
<img src="divider.svg" alt="">`
            },
            {
              title: "Simplified model of how a browser picks from srcset",
              lang: "js",
              src: `// Real browsers may also weigh cache and network; this is the basic rule.
function pick(candidates, slotCssPx, dpr) {
  const needed = slotCssPx * dpr;                        // device pixels needed
  const sorted = [...candidates].sort((a, b) => a.w - b.w);
  return (sorted.find(c => c.w >= needed) || sorted[sorted.length - 1]).url;
}

const srcset = [
  { url: 'shoe-400.jpg', w: 400 },
  { url: 'shoe-800.jpg', w: 800 },
  { url: 'shoe-1600.jpg', w: 1600 }
];
console.log(pick(srcset, 375, 1));   // phone, 100vw, 1x
console.log(pick(srcset, 375, 3));   // phone, 100vw, 3x
console.log(pick(srcset, 600, 2));   // desktop, 50vw of 1200px, 2x
console.log(pick(srcset, 2000, 2));  // huge slot: largest available`,
              out: `shoe-400.jpg
shoe-1600.jpg
shoe-1600.jpg
shoe-1600.jpg`
            }
          ],
          tips: [
            "Do not start alt text with \"Image of\". Screen readers already say \"image\".",
            "Complex images (charts) need a short alt plus a longer description nearby or in a `figcaption`.",
            "If you omit `alt` entirely, many screen readers read the file name, like \"IMG underscore 4032 dot jpg\"."
          ],
          qa: [
            ["What makes good alt text?", "Good **alt text** gives the same information or function the image gives sighted users, in context, briefly. A logo link says \"Acme home\". A chart states the key finding. A purely decorative image gets `alt=\"\"`. The alt should not repeat nearby text or start with \"picture of\"."],
            ["Difference between `alt=\"\"` and no `alt`?", "**`alt=\"\"`** tells assistive tech the image is decorative, so it is skipped. **No `alt`** means the information is missing; screen readers often fall back to reading the file name, and validators flag it as an error."],
            ["When do you use `<picture>` instead of `srcset`?", "Use **`srcset` + `sizes`** when it is the same image at different resolutions; the browser is free to pick the best one. Use **`<picture>`** when you need control: serving AVIF/WebP with a JPEG fallback, or **art direction** where small screens get a different crop. In `<picture>`, the first matching `<source>` wins."],
            ["Why set width and height on images in responsive design?", "Browsers use the two attributes to compute an **aspect ratio** and reserve the box before the image loads. CSS like `width: 100%; height: auto` still makes it responsive. Without them, content jumps down when the image arrives, which hurts **CLS** and is annoying to users."],
            ["Should you lazy-load every image?", "No. Lazy-load images **below the fold**. The hero or **LCP** image should load immediately, ideally with `fetchpriority=\"high\"`, otherwise the browser waits for layout before fetching it and LCP gets worse."]
          ],
          hood: {
            impl: "The **preload scanner** sees `<img srcset sizes>` before CSS loads, so it uses `sizes` and the device pixel ratio to choose a file early.",
            diagram: `sizes="(min-width:1000px) 50vw, 100vw"   viewport = 1200px, DPR = 2
            │
            ▼
   first media query that matches ─► slot = 50vw = 600 CSS px
            │
            ▼
   needed = 600 × 2 = 1200 device px
            │
   ┌────────┴─────────────────────────────────┐
   │ 400w   800w   [1600w] ◄─ smallest ≥ 1200 │
   └──────────────────────────────────────────┘`,
            points: [
              "The spec lets the browser choose any candidate, so it may pick a smaller file on slow networks or reuse a larger cached one.",
              "This is why `sizes` must roughly match your CSS: the browser cannot wait for layout to know the real width."
            ]
          }
        }
      ]
    },
    {
      g: "Loading, APIs & SEO",
      items: [
        {
          id: "script-loading", t: "Script loading: async vs defer vs module", level: "mid",
          tldr: "`defer` = download in parallel, run in order after parsing. `async` = download in parallel, run as soon as ready. Modules defer by default.",
          points: [
            "A plain `<script src>` **blocks parsing** while it downloads and runs. That is why old advice put scripts at the end of `<body>`.",
            "`defer`: downloads in parallel, runs **after the document is parsed**, in **document order**, before `DOMContentLoaded`. Best default for app code.",
            "`async`: downloads in parallel, runs **as soon as it arrives**, pausing the parser at that moment. Order is not guaranteed. Good for independent scripts like analytics.",
            "`type=\"module\"`: deferred by default, strict mode, its own scope, supports `import`, fetched with CORS, and runs only once even if included twice. `async` works on modules; `defer` has no extra effect.",
            "`defer` and `async` are ignored on **inline** classic scripts (no `src`). Inline module scripts can use `async`.",
            "`nomodule` scripts run only in browsers without module support, a legacy fallback pattern."
          ],
          table: {
            head: ["Attribute", "Blocks parser?", "Runs when", "Keeps order?"],
            rows: [
              ["none", "Yes (download + run)", "Immediately", "Yes"],
              ["`async`", "Only while running", "As soon as downloaded", "No"],
              ["`defer`", "No", "After parsing, before `DOMContentLoaded`", "Yes"],
              ["`type=\"module\"`", "No", "Like `defer`", "Yes"],
              ["`type=\"module\" async`", "Only while running", "When it and its imports are ready", "No"]
            ]
          },
          code: {
            src: `<head>
  <!-- App code that needs the DOM and runs in order -->
  <script src="/vendor.js" defer></script>
  <script src="/app.js" defer></script>      <!-- always runs after vendor.js -->

  <!-- Independent, order does not matter -->
  <script src="https://analytics.example/a.js" async></script>

  <!-- ES module: deferred automatically -->
  <script type="module" src="/main.mjs"></script>

  <!-- JSON data for scripts; never executed -->
  <script type="application/json" id="boot">{"user":"jeet"}</script>
</head>`
          },
          tips: [
            "`DOMContentLoaded` waits for `defer` scripts, but not necessarily for `async` ones.",
            "Dynamically inserted scripts (`document.createElement('script')`) behave as `async` by default. Set `script.async = false` to keep order.",
            "`<script>` in the head with `defer` is better than at the end of body: the download starts earlier."
          ],
          qa: [
            ["Difference between `async` and `defer`?", "Both download the script **without blocking the parser**. **`defer`** waits until the HTML is fully parsed and runs scripts in the order they appear, before `DOMContentLoaded`. **`async`** runs each script the moment it finishes downloading, in any order, which can interrupt parsing. Use `defer` for app code with dependencies, `async` for independent third-party scripts."],
            ["Why does a normal script block HTML parsing?", "A classic script can call **`document.write`** or read the DOM built so far, so the parser has to stop, fetch and run it before continuing. `async`, `defer` and modules promise not to need that, so the parser keeps going."],
            ["How do module scripts differ from classic scripts?", "**Modules** are deferred by default, run in strict mode, have their own top-level scope (no globals from `var`), can use `import`/`export` and top-level `await`, are fetched with CORS, and execute once per URL. `this` at the top level is `undefined`."],
            ["Where should you put script tags today?", "In the **`<head>` with `defer`** (or as modules). The browser discovers them early and downloads them in parallel, but runs them only after parsing. Putting scripts at the end of `<body>` was the old workaround and starts the download later."]
          ],
          hood: {
            impl: "The parser and the network run in parallel; the attributes only decide **when execution is allowed** to interrupt parsing.",
            diagram: `            parse HTML ───────────────────────────────►
<script>    ████ parse ──┤ fetch ├┤ run ├── parse ████
async       ████████ parse ███┤run├████ parse ███████
               └─ fetch ─┘
defer       ██████████████ parse ██████████████┤run├ DOMContentLoaded
               └─ fetch ─┘                    (in order)
module      same as defer (async allowed)`,
            points: [
              "With `async`, whichever script finishes downloading first runs first, which is why order is not guaranteed.",
              "Deferred scripts run in a queue after the parser reaches the end of the document."
            ]
          }
        },
        {
          id: "data-attributes", t: "data-* attributes", level: "basic",
          tldr: "`data-*` attributes store custom values on elements. JS reads them through `element.dataset` with camelCase keys.",
          points: [
            "Any attribute starting with `data-` is valid HTML: `data-user-id=\"42\"`.",
            "In JS, `el.dataset.userId` reads and writes it. Dashes become camelCase; the `data-` prefix is dropped.",
            "Values are **always strings**. Convert with `Number()` or `JSON.parse` when needed.",
            "CSS can select and show them: `[data-state=\"open\"]` and `content: attr(data-label)`.",
            "Do not store secrets or large data in them; everything is visible in the page source.",
            "They are not for accessibility. Screen readers ignore `data-*`; use ARIA or real text for that."
          ],
          code: [
            {
              src: `<button type="button" class="tab" data-tab-id="billing" data-state="inactive">
  Billing
</button>

<style>
  .tab[data-state="active"] { border-bottom: 2px solid currentColor; }
</style>

<script>
  const tab = document.querySelector('.tab');
  console.log(tab.dataset.tabId);     // "billing"
  tab.dataset.state = 'active';       // sets data-state="active"
</script>`
            },
            {
              title: "How attribute names map to dataset keys",
              lang: "js",
              src: `const toKey = attr => attr.replace(/^data-/, '').replace(/-([a-z])/g, (_, c) => c.toUpperCase());
const toAttr = key => 'data-' + key.replace(/[A-Z]/g, c => '-' + c.toLowerCase());

console.log(toKey('data-user-id'), toKey('data-tab-index'));
console.log(toAttr('orderTotal'), toAttr('x'));

// dataset values are strings
const dataset = { count: '5' };
console.log(dataset.count + 1, Number(dataset.count) + 1);`,
              out: `userId tabIndex
data-order-total data-x
51 6`
            }
          ],
          tips: [
            "Removing a value: `delete el.dataset.state` removes the attribute.",
            "Test frameworks often use `data-testid` hooks so tests do not break when classes change."
          ],
          qa: [
            ["What are `data-*` attributes used for?", "They store **custom data** on an element without inventing invalid attributes, for example an id that a click handler needs or a state that CSS styles. JS reads them through **`dataset`** with camelCase names, and CSS can select them with attribute selectors."],
            ["What type is `el.dataset.count`?", "Always a **string** (or `undefined` if missing). `data-count=\"5\"` gives `'5'`, so `dataset.count + 1` is `'51'`. Convert with `Number()` first."]
          ]
        },
        {
          id: "iframes", t: "iframes & sandbox", level: "adv",
          tldr: "An iframe embeds another page. Restrict it with `sandbox` and `allow`, and protect your own pages from being framed.",
          points: [
            "`<iframe src>` loads a separate document with its own window, JS and DOM. Cross-origin frames cannot read the parent and vice versa (same-origin policy).",
            "`sandbox` with **no value** applies all restrictions: no scripts, no forms, no popups, unique opaque origin, no top navigation. Add tokens to relax: `allow-scripts`, `allow-forms`, `allow-popups`, `allow-same-origin`, `allow-modals`, `allow-downloads`, `allow-top-navigation-by-user-activation`.",
            "Never combine `allow-scripts` + `allow-same-origin` for **same-origin** content: the frame can then remove its own sandbox attribute.",
            "`allow` sets **Permissions Policy** for the frame: `allow=\"camera; fullscreen; geolocation 'src'\"`.",
            "Parent and frame talk through `postMessage`. Always check `event.origin` and send to a specific target origin, not `'*'`.",
            "Accessibility: give each iframe a `title` describing its content. Performance: `loading=\"lazy\"` for offscreen embeds."
          ],
          table: {
            title: "Embedding vs being embedded",
            head: ["Concern", "Tool", "Set by"],
            rows: [
              ["Limit what an embedded page can do", "`sandbox`, `allow`", "Parent page (iframe attributes)"],
              ["Stop others framing my site (clickjacking)", "CSP `frame-ancestors` (or legacy `X-Frame-Options`)", "Framed site (response header)"],
              ["Safe cross-window messages", "`postMessage` + origin check", "Both sides"],
              ["Inline HTML without a URL", "`srcdoc` (usually with `sandbox`)", "Parent page"]
            ]
          },
          code: {
            src: `<!-- Third-party widget: scripts allowed, but its own opaque origin -->
<iframe src="https://widgets.example/chat"
        title="Support chat"
        sandbox="allow-scripts allow-forms allow-popups"
        allow="clipboard-write"
        referrerpolicy="strict-origin-when-cross-origin"
        loading="lazy" width="380" height="520"></iframe>

<!-- User-generated HTML preview: fully locked down -->
<iframe title="Preview" sandbox srcdoc="<p>Hello <b>world</b></p>"></iframe>

<script>
  window.addEventListener('message', (e) => {
    if (e.origin !== 'https://widgets.example') return;   // ignore everyone else
    console.log('chat says', e.data);
  });
</script>`
          },
          tips: [
            "Frames are heavy: each has its own document and often its own process. Prefer a facade (a static preview image) for YouTube or map embeds and load the real iframe on click.",
            "Response header to forbid framing: `Content-Security-Policy: frame-ancestors 'self'`."
          ],
          qa: [
            ["What does the `sandbox` attribute do?", "**`sandbox`** puts the framed page in a restricted mode. Empty `sandbox` blocks scripts, forms, popups, plugins, top-level navigation and gives it a unique opaque origin. Each `allow-*` token turns one capability back on. It is how you safely show untrusted content like user HTML or ads."],
            ["Why is `allow-scripts allow-same-origin` dangerous?", "If the framed content is from **your own origin**, those two tokens let its script reach the parent's DOM and **remove the sandbox attribute** from its own iframe, then reload unrestricted. So the sandbox becomes useless. Only combine them for content from a different origin you trust."],
            ["How do you prevent clickjacking?", "**Clickjacking** is when an attacker frames your page invisibly and tricks users into clicking it. You prevent it on the server with **`Content-Security-Policy: frame-ancestors 'self'`** (or `'none'`), or the older `X-Frame-Options: DENY/SAMEORIGIN`. JS frame-busting is unreliable."],
            ["How do a page and its iframe communicate across origins?", "With **`window.postMessage(data, targetOrigin)`**. The receiver listens for `message` events and must **check `event.origin`** before trusting `event.data`. The sender should pass an exact target origin instead of `'*'` so data is not leaked if the frame navigates elsewhere."]
          ]
        },
        {
          id: "html5-apis", t: "HTML5 APIs: storage, canvas vs SVG, workers, geolocation", level: "mid",
          tldr: "Know when to use each browser storage, canvas vs SVG, why workers exist, and that powerful APIs need HTTPS and permission.",
          points: [
            "`localStorage`: per origin, survives restarts, synchronous, strings only, roughly 5 MB. `sessionStorage`: same API but per tab and cleared when the tab closes.",
            "**IndexedDB**: async, stores structured objects and blobs, large quotas, transactions and indexes. Use it for offline data.",
            "**Cookies**: about 4 KB, sent with every matching request. Use `HttpOnly`, `Secure`, `SameSite` for session tokens; JS cannot read `HttpOnly` cookies.",
            "**Canvas** is an immediate-mode bitmap you draw on with JS. **SVG** is vector markup that lives in the DOM, scales cleanly and can be styled, clicked and made accessible.",
            "**Web Workers** run JS on a background thread with no DOM access. They talk via `postMessage` (data is structured-cloned or transferred). Service Workers are a special worker that proxies network requests for offline and push.",
            "**Geolocation** (`navigator.geolocation.getCurrentPosition`) needs a **secure context** (HTTPS) and user permission. Same for camera, mic, clipboard read and notifications."
          ],
          table: {
            title: "Canvas vs SVG",
            head: ["", "Canvas", "SVG"],
            rows: [
              ["Model", "Pixels (bitmap), draw and forget", "Vector shapes in the DOM"],
              ["Scaling", "Blurs unless redrawn at new size", "Sharp at any size"],
              ["Many objects (10k+)", "Fast", "Slows down (many DOM nodes)"],
              ["Events per shape", "Manual hit-testing", "Built in"],
              ["Accessibility", "Needs fallback content / ARIA", "Can use `<title>`, `role`, text"],
              ["Good for", "Games, charts with huge data, image editing", "Icons, logos, diagrams, interactive charts"]
            ]
          },
          code: [
            {
              title: "Storage comparison in practice (browser only)",
              lang: "js",
              src: `localStorage.setItem('theme', 'dark');                 // string in, string out
const prefs = JSON.parse(localStorage.getItem('prefs') ?? '{}');

sessionStorage.setItem('wizardStep', '2');              // this tab only

// Other tabs of the same origin get a 'storage' event
window.addEventListener('storage', (e) => console.log(e.key, e.newValue));

// Worker: heavy work off the main thread
const worker = new Worker('/hash-worker.js');
worker.postMessage(fileBuffer, [fileBuffer]);           // transfer, no copy
worker.onmessage = (e) => console.log('hash', e.data);

navigator.geolocation.getCurrentPosition(
  (pos) => console.log(pos.coords.latitude, pos.coords.longitude),
  (err) => console.warn(err.message)                    // denied, timeout…
);`
            },
            {
              title: "Accessible inline SVG icon vs canvas fallback",
              src: `<svg role="img" aria-labelledby="t1" viewBox="0 0 24 24" width="24" height="24">
  <title id="t1">Warning</title>
  <path d="M12 2 1 21h22L12 2z"/>
</svg>

<canvas id="chart" width="600" height="300">
  Sales rose from 10k in January to 25k in June.   <!-- fallback text -->
</canvas>`
            }
          ],
          tips: [
            "Never store auth tokens in `localStorage` if you can avoid it: any XSS can read it. Prefer `HttpOnly` cookies.",
            "`localStorage` calls block the main thread; avoid big reads in hot paths.",
            "Workers cannot touch the DOM, but they can use `fetch`, timers, IndexedDB and `OffscreenCanvas`."
          ],
          qa: [
            ["Difference between localStorage, sessionStorage and cookies?", "**localStorage** persists per origin until cleared. **sessionStorage** is per tab and is cleared when the tab closes. Both are about 5 MB, synchronous, string-only and never sent to the server. **Cookies** are tiny (about 4 KB), have expiry and flags, and are **sent with every request**, so they suit sessions, ideally `HttpOnly` + `Secure` + `SameSite`."],
            ["When would you choose canvas over SVG?", "**Canvas** when you draw a lot of objects or pixels that change every frame: games, heat maps, charts with tens of thousands of points, image filters. **SVG** when you have a moderate number of shapes that need to be crisp, styled with CSS, clickable and accessible: icons, logos, diagrams."],
            ["What are Web Workers and what can't they do?", "**Web Workers** run scripts on a background thread so heavy work (parsing, hashing, image processing) does not freeze the UI. They **cannot access the DOM** or `window`; they communicate with the page via `postMessage`. Large buffers can be **transferred** instead of copied."],
            ["Why does geolocation fail on an HTTP site?", "Geolocation is a **powerful feature** limited to **secure contexts**: HTTPS or localhost. On plain HTTP the API is not available or errors out. Even on HTTPS, the user must grant permission, and you must handle denial."]
          ]
        },
        {
          id: "seo", t: "SEO basics for developers", level: "mid",
          tldr: "Search engines need crawlable URLs, meaningful HTML, unique titles and descriptions, and fast pages.",
          points: [
            "**Crawlable**: real `<a href>` links (not click handlers), a `sitemap.xml`, and a `robots.txt` that does not block important pages.",
            "**Indexable**: content in the HTML (SSR or static rendering is safest; Google can render JS but later and with limits), and no accidental `noindex`.",
            "**On-page**: a unique `<title>` and meta description per page, one clear `<h1>`, logical headings, descriptive link text, image alt text.",
            "`rel=\"canonical\"` picks the main URL when the same content lives at several URLs (tracking params, sorting).",
            "**Structured data** (JSON-LD with schema.org types like `Product`, `Article`, `FAQPage`) can enable rich results.",
            "**Core Web Vitals** (LCP, INP, CLS) are a ranking signal. INP replaced FID in March 2024.",
            "`robots.txt` blocks **crawling**, not indexing. To keep a page out of results, use `noindex` and let it be crawled."
          ],
          code: {
            src: `<head>
  <title>Blue Runner – Lightweight Running Shoe | Acme</title>
  <meta name="description" content="230 g running shoe with free 30-day returns.">
  <link rel="canonical" href="https://acme.example/shoes/blue-runner">
  <link rel="alternate" hreflang="de" href="https://acme.example/de/schuhe/blue-runner">
  <meta name="robots" content="index, follow">

  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "Product",
    "name": "Blue Runner",
    "offers": { "@type": "Offer", "price": "89.00", "priceCurrency": "USD" }
  }
  </script>
</head>
<body>
  <!-- Good link text; not "click here" -->
  <a href="/shoes/blue-runner/reviews">Read 120 reviews of Blue Runner</a>
</body>`
          },
          tips: [
            "`<meta name=\"keywords\">` is ignored by Google.",
            "Accessibility and SEO overlap a lot: headings, alt text, link text and semantic structure help both."
          ],
          qa: [
            ["What HTML matters most for SEO?", "A unique, descriptive **`<title>`**, a meta description for the snippet, one **`<h1>`** with logical headings, real `<a href>` links with descriptive text, alt text on images, a canonical URL and **structured data**. Underneath that, the page must be crawlable, indexable and fast."],
            ["How does client-side rendering affect SEO?", "With **CSR**, the first HTML is nearly empty. Google can render JS, but it happens in a later queue, with resource limits, and other crawlers and social bots often do not run JS at all. **SSR, static generation or prerendering** put the content in the initial HTML, which is safer for indexing and also faster for LCP."],
            ["`robots.txt` vs `noindex`?", "**`robots.txt`** tells crawlers which URLs not to **fetch**. A blocked page can still be indexed from external links, just without content. **`noindex`** (meta tag or `X-Robots-Tag` header) tells search engines not to **show** the page, but they must be able to crawl it to see the tag. Do not combine them on the same URL."]
          ]
        }
      ]
    },
    {
      g: "Accessibility foundations",
      items: [
        {
          id: "wcag", t: "WCAG: POUR & conformance levels", level: "basic",
          tldr: "WCAG is the W3C standard for web accessibility: 4 principles (POUR), testable success criteria, and levels A, AA and AAA.",
          points: [
            "**Perceivable**: users can sense the content (alt text, captions, contrast, text that resizes).",
            "**Operable**: users can use the UI (keyboard access, enough time, no seizure triggers, clear navigation, target size).",
            "**Understandable**: content and behaviour are predictable (language set, consistent navigation, helpful error messages).",
            "**Robust**: works with current and future assistive tech (valid semantics, correct name/role/value).",
            "Levels: **A** (minimum), **AA** (the usual target in laws and contracts), **AAA** (enhanced; not required for whole sites).",
            "**WCAG 2.2** (October 2023) is current. It added 9 criteria, including Focus Not Obscured (AA), Dragging Movements (AA), Target Size Minimum 24×24 CSS px (AA), Consistent Help (A), Redundant Entry (A) and Accessible Authentication (AA). It removed 4.1.1 Parsing.",
            "Laws reference it: ADA (US, enforced through courts), Section 508 (US federal), EN 301 549 and the **European Accessibility Act** (applies since 28 June 2025)."
          ],
          table: {
            title: "Examples of criteria by principle",
            head: ["Principle", "Example criterion", "Level"],
            rows: [
              ["Perceivable", "1.1.1 Non-text content (alt text)", "A"],
              ["Perceivable", "1.4.3 Contrast (Minimum) 4.5:1", "AA"],
              ["Operable", "2.1.1 Keyboard", "A"],
              ["Operable", "2.4.7 Focus Visible", "AA"],
              ["Operable", "2.5.8 Target Size (Minimum)", "AA"],
              ["Understandable", "3.3.1 Error Identification", "A"],
              ["Robust", "4.1.2 Name, Role, Value", "A"]
            ]
          },
          tips: [
            "Accessibility helps everyone: captions in noisy places, keyboard power users, people with a broken arm, older users.",
            "WCAG 3 is still a working draft. Do not claim compliance with it."
          ],
          qa: [
            ["What does POUR stand for?", "The four WCAG principles: **Perceivable** (users can see or hear the content), **Operable** (they can use it with keyboard, mouse, voice), **Understandable** (content and behaviour make sense) and **Robust** (it works with assistive technologies). Every success criterion sits under one of them."],
            ["What are WCAG conformance levels and which one do you target?", "**A** is the minimum, **AA** includes A plus stronger rules like 4.5:1 contrast and visible focus, **AAA** is the highest and not practical for every page. Most laws and companies target **WCAG 2.1 or 2.2 AA**, so that is my default."],
            ["What changed in WCAG 2.2?", "It added **9 new criteria**, mainly for keyboard, mobile and cognitive users: focus must not be hidden behind sticky headers, drag actions need a single-pointer alternative, targets need at least 24×24 CSS px (or enough spacing), help must be in a consistent place, users should not re-enter the same data, and login must not depend on a cognitive test like remembering a password without paste. It also **removed 4.1.1 Parsing**."]
          ]
        },
        {
          id: "aria", t: "ARIA: rules, roles, states & properties", level: "mid",
          tldr: "ARIA changes only what assistive tech is told, never behaviour. Use native HTML first and ARIA to fill real gaps.",
          points: [
            "**Rule 1**: if a native element has the semantics and behaviour you need, use it (`<button>`, not `<div role=\"button\">`).",
            "**Rule 2**: do not change native semantics unless you must (no `<h2 role=\"tab\">`; wrap instead).",
            "**Rule 3**: every interactive ARIA control must be **keyboard operable**. ARIA adds no keyboard support.",
            "**Rule 4**: never put `role=\"presentation\"` or `aria-hidden=\"true\"` on a **focusable** element.",
            "**Rule 5**: every interactive element needs an **accessible name**.",
            "**Roles** say what it is (`dialog`, `tab`, `tablist`, `menu`, `switch`, `alert`, landmarks). **States** change often (`aria-expanded`, `aria-checked`, `aria-pressed`, `aria-selected`, `aria-disabled`, `aria-current`). **Properties** are mostly stable (`aria-label`, `aria-controls`, `aria-describedby`, `aria-haspopup`, `aria-required`).",
            "`aria-hidden=\"true\"` removes an element and its children from the accessibility tree, but it stays visible and clickable."
          ],
          table: {
            title: "Native element vs ARIA rebuild",
            head: ["Need", "Native", "ARIA version must add"],
            rows: [
              ["Button", "`<button>`", "`role=button`, `tabindex=0`, Enter + Space handlers, disabled state"],
              ["Link", "`<a href>`", "`role=link`, `tabindex=0`, Enter handler, no middle-click/open-in-tab"],
              ["Checkbox", "`<input type=checkbox>`", "`role=checkbox`, `aria-checked`, Space handler, label"],
              ["Disclosure", "`<details><summary>`", "`aria-expanded`, `aria-controls`, toggle logic"],
              ["Modal", "`<dialog>` + `showModal()`", "`role=dialog`, `aria-modal`, focus trap, Esc, inert background"]
            ]
          },
          code: {
            title: "A disclosure button and a toggle button",
            src: `<!-- State lives in ARIA; JS must keep it in sync -->
<button type="button" aria-expanded="false" aria-controls="filters">
  Filters
</button>
<div id="filters" hidden>…</div>

<button type="button" aria-pressed="true">Mute</button>

<!-- Current page in a nav -->
<nav aria-label="Breadcrumb">
  <ol>
    <li><a href="/">Home</a></li>
    <li><a href="/shoes" aria-current="page">Shoes</a></li>
  </ol>
</nav>

<!-- Decorative icon hidden from screen readers; button still has a name -->
<button type="button">
  <svg aria-hidden="true" focusable="false">…</svg> Delete
</button>`
          },
          tips: [
            "Do not add redundant roles: `<nav role=\"navigation\">` and `<button role=\"button\">` are noise.",
            "A wrong ARIA role is worse than none: it promises behaviour that is not there.",
            "Follow the WAI-ARIA Authoring Practices Guide (APG) for keyboard patterns of tabs, menus, comboboxes and grids."
          ],
          qa: [
            ["What is ARIA and when should you use it?", "**WAI-ARIA** is a set of attributes (roles, states, properties) that describe UI to assistive technology when HTML alone cannot, for example tabs, comboboxes, live updates or the expanded state of a custom menu. It **only changes semantics**, not behaviour or looks. Use it after native HTML, to fill gaps."],
            ["What is the first rule of ARIA?", "**If you can use a native HTML element** with the semantics and behaviour you need, use it instead of adding ARIA to something else. A `<button>` gives focus, Enter/Space, disabled handling and the right role for free. Rebuilding that on a `<div>` is extra work and easy to get wrong."],
            ["Difference between ARIA states and properties?", "Both are `aria-*` attributes. **States** are expected to change with user interaction, like `aria-expanded`, `aria-checked`, `aria-selected` or `aria-pressed`. **Properties** describe more stable traits and relationships, like `aria-label`, `aria-controls`, `aria-haspopup` or `aria-required`. Your JS must update states when the UI changes."],
            ["`aria-hidden=\"true\"` vs `hidden` vs `display:none`?", "**`hidden`** and **`display:none`** hide the element from everyone, including the accessibility tree. **`aria-hidden=\"true\"`** hides it **only from assistive tech**; it stays visible and clickable. Use it for decorative icons or duplicates, never on focusable content, or keyboard users land on something the screen reader cannot describe."]
          ],
          hood: {
            impl: "The browser builds an **accessibility tree** from the DOM. Each node has a **role, name, state and description**, and platform APIs expose it to screen readers.",
            diagram: `DOM                                   Accessibility tree
<nav aria-label="Main">        ──►    navigation "Main"
  <a href="/" aria-current=     ──►      link "Home" (current page)
     "page">Home</a>
<button aria-expanded="false"> ──►    button "Filters" collapsed
  <svg aria-hidden="true">      ──►      (pruned)
  Filters
<div class="wrap">              ──►    (generic, often ignored)
            │
            ▼
  Platform API (UIA / AX API / ATK) ──► NVDA · JAWS · VoiceOver · TalkBack`,
            points: [
              "Chrome and Firefox DevTools have an Accessibility panel that shows this tree and the computed name for any element.",
              "ARIA attributes only edit this tree. They never add focus, key handlers or styles to the DOM."
            ]
          }
        },
        {
          id: "accessible-names", t: "aria-label vs aria-labelledby vs aria-describedby", level: "adv",
          tldr: "The **name** says what a control is; the **description** adds extra help. `aria-labelledby` > `aria-label` > native label in priority.",
          points: [
            "**Accessible name** order (simplified): `aria-labelledby` → `aria-label` → native source (`<label>`, `alt`, `<caption>`, `<legend>`, `<title>` in SVG) → element text content (for roles like button and link) → `title` / `placeholder` as last resort.",
            "`aria-labelledby` points to one or more ids of **visible text** on the page. It works even if the referenced element is hidden, and you can join several ids.",
            "`aria-label` is an invisible string. Use it when there is no visible text, like an icon-only button.",
            "`aria-describedby` points to **extra info** (hints, errors, format rules). Screen readers read it after the name and role, often after a pause.",
            "Names should be short. Put instructions in the description, not the name.",
            "WCAG 2.5.3 **Label in Name**: the accessible name must contain the visible label text, so voice users can say \"click Submit\"."
          ],
          table: {
            head: ["Attribute", "Value", "Role", "Use when"],
            rows: [
              ["`aria-label`", "Text string", "Name", "No visible label (icon button, search landmark)"],
              ["`aria-labelledby`", "ID list", "Name (wins)", "Visible text already exists elsewhere"],
              ["`aria-describedby`", "ID list", "Description", "Hints, errors, extra context"],
              ["`<label for>`", "Element", "Name", "Any form control: always first choice"]
            ]
          },
          code: {
            src: `<!-- Icon-only button: aria-label -->
<button type="button" aria-label="Close dialog">
  <svg aria-hidden="true" focusable="false">…</svg>
</button>

<!-- Visible heading names the region: aria-labelledby -->
<section aria-labelledby="billing-h">
  <h2 id="billing-h">Billing</h2>
  …
</section>

<!-- Combine ids: name becomes "Delete Invoice 1042" -->
<span id="inv-1042">Invoice 1042</span>
<button type="button" id="del-1042" aria-labelledby="del-1042 inv-1042">Delete</button>

<!-- Name from label, extra help from describedby -->
<label for="dob">Date of birth</label>
<input id="dob" type="text" inputmode="numeric" aria-describedby="dob-format">
<p id="dob-format">Format: DD/MM/YYYY</p>
<!-- Read as: "Date of birth, edit text, Format: DD/MM/YYYY" -->`
          },
          tips: [
            "`aria-label` on a `<div>` or `<span>` with no role is ignored by many screen readers. Names belong on interactive elements, landmarks and widgets.",
            "Automatic page translation tools often skip `aria-label`, while `aria-labelledby` points to real text that does get translated.",
            "Do not put `aria-label` on a link or button that already has good visible text; it **replaces** that text for screen-reader users."
          ],
          qa: [
            ["Difference between `aria-label`, `aria-labelledby` and `aria-describedby`?", "**`aria-label`** gives a name as a hidden string. **`aria-labelledby`** gives a name by referencing visible text through ids, and it wins over everything else. **`aria-describedby`** does not name the element; it adds a **description** such as a hint or error that is read after the name. Prefer visible text, so `labelledby` or a real `<label>` over `aria-label`."],
            ["What is the accessible name and how is it computed?", "The **accessible name** is what assistive tech announces for an element, like \"Search, button\". The browser follows the Accessible Name and Description Computation: first `aria-labelledby`, then `aria-label`, then native labeling (`<label>`, `alt`, `legend`, `caption`), then the element's own text for roles that allow it, and finally `title` or `placeholder`. The first non-empty result wins."],
            ["Why might `aria-label` be the wrong choice even if it works?", "It is **invisible**, so sighted users and voice-control users may see different words than the screen reader hears, which can break **Label in Name**. It is often not translated by browser translation. And it overrides visible content. Use it only when no visible text exists."]
          ]
        },
        {
          id: "color-contrast", t: "Color contrast & use of color", level: "basic",
          tldr: "AA needs 4.5:1 for normal text, 3:1 for large text and for UI parts, and color must never be the only signal.",
          points: [
            "**1.4.3 Contrast (Minimum, AA)**: 4.5:1 for normal text, 3:1 for large text (at least 18pt / 24px, or 14pt / ~18.66px bold).",
            "**1.4.6 Contrast (Enhanced, AAA)**: 7:1 normal, 4.5:1 large.",
            "**1.4.11 Non-text Contrast (AA)**: 3:1 for UI component boundaries, icons that carry meaning, and focus indicators against neighbouring colors.",
            "**1.4.1 Use of Color (A)**: do not show meaning with color alone. Add text, icons or underlines (red error border + an error message; links underlined in body text).",
            "Disabled controls and pure decoration are exempt from contrast rules. Logos are exempt too.",
            "Respect user settings: `prefers-color-scheme`, `prefers-contrast`, `forced-colors` (Windows High Contrast) and `prefers-reduced-motion`."
          ],
          code: [
            {
              title: "WCAG contrast ratio formula",
              lang: "js",
              src: `function channel(v) {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}
function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}
function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
function grade(r, large) {
  const [aa, aaa] = large ? [3, 4.5] : [4.5, 7];
  return r >= aaa ? 'AAA' : r >= aa ? 'AA' : 'fail';
}

for (const [fg, bg] of [['#000000', '#ffffff'], ['#767676', '#ffffff'], ['#777777', '#ffffff'], ['#0066cc', '#ffffff']]) {
  const r = ratio(fg, bg);
  console.log(fg, 'on', bg, r.toFixed(2) + ':1', 'normal=' + grade(r, false), 'large=' + grade(r, true));
}`,
              out: `#000000 on #ffffff 21.00:1 normal=AAA large=AAA
#767676 on #ffffff 4.54:1 normal=AA large=AAA
#777777 on #ffffff 4.48:1 normal=fail large=AA
#0066cc on #ffffff 5.57:1 normal=AA large=AAA`
            },
            {
              title: "Do not rely on color alone; respect user preferences",
              lang: "css",
              src: `/* Links in body text keep an underline, not just a color */
main a { text-decoration: underline; }

/* Error: color + icon + text, not just a red border */
.field[aria-invalid="true"] { border-color: #b00020; }
.error::before { content: "⚠ "; }

/* Visible focus with at least 3:1 contrast */
:focus-visible { outline: 3px solid #1a73e8; outline-offset: 2px; }

@media (forced-colors: active) {
  .btn { border: 1px solid ButtonText; }
}
@media (prefers-reduced-motion: reduce) {
  * { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
}`
            }
          ],
          tips: [
            "`#767676` on white is the lightest gray that passes AA for normal text. `#777777` just fails.",
            "Text over images needs contrast at every point. Add a solid or gradient overlay behind the text.",
            "Placeholder text must also meet 4.5:1 if it carries information."
          ],
          qa: [
            ["What are the WCAG contrast requirements?", "At **AA**: **4.5:1** for normal text, **3:1** for large text (24px regular or about 18.66px bold), and **3:1** for meaningful UI graphics like input borders, icons and focus rings. At **AAA**: 7:1 and 4.5:1 for text. The ratio goes from 1:1 (same color) to 21:1 (black on white)."],
            ["How is the contrast ratio calculated?", "Convert each color to **relative luminance**: linearize each sRGB channel, then weight it (0.2126 R + 0.7152 G + 0.0722 B). The ratio is **(L1 + 0.05) / (L2 + 0.05)** with L1 the lighter color. In practice I use DevTools, the axe extension or a contrast checker."],
            ["What does \"don't use color alone\" mean in practice?", "Information shown by color must also be available another way. Examples: an error field gets a **text message and icon**, not just a red border; required fields say \"required\"; chart lines use different patterns or direct labels; links inside paragraphs are underlined. About 1 in 12 men has some color vision deficiency."]
          ]
        }
      ]
    },
    {
      g: "Keyboard, screen readers & testing",
      items: [
        {
          id: "keyboard-focus", t: "Keyboard navigation, focus, tabindex & skip links", level: "mid",
          tldr: "Everything must work with Tab, Shift+Tab, Enter, Space, Esc and arrows, with a visible focus ring and a logical order.",
          points: [
            "Natively focusable: `a[href]`, `button`, `input`, `select`, `textarea`, `summary`, elements with `contenteditable` or `tabindex`. Use these and you get keyboard support for free.",
            "`tabindex=\"0\"`: add to the tab order at its DOM position. `tabindex=\"-1\"`: focusable only by `el.focus()`, used for headings, error summaries and dialog containers. Positive values jump ahead of everything; **avoid them**.",
            "Focus order follows DOM order. If CSS (flex `order`, grid placement, absolute positioning) moves things visually, the tab order no longer matches what users see (WCAG 2.4.3).",
            "Never remove the outline without a replacement. Use `:focus-visible` to show rings for keyboard users but not on mouse clicks (2.4.7).",
            "**Skip link**: the first focusable element, \"Skip to main content\", jumping to `<main id=\"main\">`. It satisfies 2.4.1 Bypass Blocks. It can be hidden until focused.",
            "Composite widgets (tabs, menus, listboxes, grids) use **one tab stop** plus arrow keys inside. Implement with **roving tabindex** or `aria-activedescendant`.",
            "No keyboard traps (2.1.2): users must always be able to Tab or Esc out. Modals trap on purpose but must close with Esc."
          ],
          table: {
            title: "Expected keys",
            head: ["Widget", "Keys"],
            rows: [
              ["Link", "Enter"],
              ["Button", "Enter and Space"],
              ["Checkbox", "Space"],
              ["Radio group / tabs / menu", "Arrow keys move; Tab leaves the group"],
              ["Dialog / menu / combobox popup", "Esc closes and returns focus"],
              ["Listbox / grid", "Arrows, Home, End, type-ahead"]
            ]
          },
          code: [
            {
              src: `<style>
  .skip-link { position: absolute; left: -9999px; }
  .skip-link:focus { left: 1rem; top: 1rem; z-index: 100; }
  :focus-visible { outline: 3px solid #1a73e8; outline-offset: 2px; }
</style>

<a class="skip-link" href="#main">Skip to main content</a>
<header>… long navigation …</header>
<main id="main" tabindex="-1">…</main>

<!-- Tabs with roving tabindex: only the active tab is in the tab order -->
<div role="tablist" aria-label="Account">
  <button role="tab" id="t1" aria-selected="true"  aria-controls="p1" tabindex="0">Profile</button>
  <button role="tab" id="t2" aria-selected="false" aria-controls="p2" tabindex="-1">Billing</button>
  <button role="tab" id="t3" aria-selected="false" aria-controls="p3" tabindex="-1">Security</button>
</div>
<div role="tabpanel" id="p1" aria-labelledby="t1">…</div>`
            },
            {
              title: "Roving tabindex: which item gets focus next",
              lang: "js",
              src: `function nextIndex(current, key, length) {
  switch (key) {
    case 'ArrowRight': return (current + 1) % length;          // wrap to start
    case 'ArrowLeft':  return (current - 1 + length) % length;  // wrap to end
    case 'Home':       return 0;
    case 'End':        return length - 1;
    default:           return current;                          // Tab etc.: leave it alone
  }
}

// In the browser: set tabindex=-1 on the old tab, 0 on the new one, then .focus() it.
const tabs = ['Profile', 'Billing', 'Security'];
let i = 0;
for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft', 'End', 'Home', 'Tab']) {
  i = nextIndex(i, key, tabs.length);
  console.log(key.padEnd(10), '->', tabs[i]);
}`,
              out: `ArrowRight -> Billing
ArrowRight -> Security
ArrowRight -> Profile
ArrowLeft  -> Security
End        -> Security
Home       -> Profile
Tab        -> Profile`
            }
          ],
          tips: [
            "Test by unplugging the mouse: can you reach, see and operate everything, and get out of everything?",
            "On macOS Safari, Tab skips links by default until the user enables \"Press Tab to highlight each item\". Do not mistake that for a bug in your page.",
            "In a single-page app, after a route change move focus to the new page's `<h1>` (with `tabindex=\"-1\"`) or announce the new title."
          ],
          qa: [
            ["Explain `tabindex` values.", "**`0`** puts an element in the natural tab order where it sits in the DOM; use it for custom widgets. **`-1`** makes it focusable only from script, not by Tab; use it for focus targets like headings, error summaries or inactive items in a roving group. **Positive values** force elements ahead of everything else in numeric order, which creates a confusing order and is a maintenance trap, so avoid them."],
            ["What is a skip link and why is it needed?", "A **skip link** is the first focusable link on the page that jumps to the main content. Without it, keyboard and screen-reader users must Tab through the whole header and navigation on every page. It meets WCAG **2.4.1 Bypass Blocks**. It can be visually hidden until it receives focus."],
            ["`:focus` vs `:focus-visible`?", "**`:focus`** matches whenever the element has focus, including after a mouse click. **`:focus-visible`** matches only when the browser decides a focus ring is useful, mainly keyboard navigation. Style `:focus-visible` so keyboard users get a strong ring without mouse users seeing rings on every click. Never just set `outline: none`."],
            ["What is roving tabindex?", "A pattern for **composite widgets** like tabs, toolbars or menus. Only one item has `tabindex=\"0\"`; the rest have `-1`. Tab enters and leaves the whole group in one step, and arrow keys move focus by swapping the `0` to the next item and calling `focus()`. The alternative is `aria-activedescendant`, where focus stays on the container."]
          ]
        },
        {
          id: "screen-readers-live", t: "Screen readers & live regions", level: "adv",
          tldr: "Screen readers read the accessibility tree. Content that changes without focus moving must be announced through a live region.",
          points: [
            "Main screen readers: **NVDA** (free, Windows), **JAWS** (Windows), **VoiceOver** (macOS, iOS), **TalkBack** (Android), Narrator (Windows).",
            "Users navigate by **headings, landmarks, links and form fields**, not only top to bottom. Good structure is the biggest win.",
            "Windows screen readers have **browse mode** (arrow keys read the page) and **focus/forms mode** (keys go to the control). Custom widgets with the right roles switch modes correctly.",
            "`aria-live=\"polite\"` waits until the user is idle; `\"assertive\"` interrupts. `role=\"status\"` is polite, `role=\"alert\"` is assertive. Also `role=\"log\"`, `role=\"timer\"`, `role=\"marquee\"`.",
            "The live region must **already be in the DOM** (it can be empty) before you change its text. Inserting a new region with text often is not announced.",
            "`aria-atomic=\"true\"` reads the whole region instead of only the changed part. `aria-busy=\"true\"` asks to wait until a batch of updates is done.",
            "Hide text visually but keep it for screen readers with a **visually-hidden** class, not `display:none`."
          ],
          table: {
            head: ["Technique", "Visible?", "In a11y tree?", "Focusable?"],
            rows: [
              ["`display:none` / `hidden`", "No", "No", "No"],
              ["`visibility:hidden`", "No (space kept)", "No", "No"],
              ["`.visually-hidden` (clip)", "No", "Yes", "Yes if focusable"],
              ["`aria-hidden=\"true\"`", "Yes", "No", "Yes (that is the danger)"],
              ["`inert`", "Yes", "No", "No"]
            ]
          },
          code: {
            src: `<style>
  .visually-hidden {
    position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
    overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0;
  }
</style>

<!-- Present from page load, empty -->
<div id="cart-status" role="status" class="visually-hidden"></div>
<div id="form-alert" role="alert"></div>

<button type="button" id="add">Add to cart</button>

<script>
  document.getElementById('add').addEventListener('click', () => {
    // … update cart …
    document.getElementById('cart-status').textContent = 'Added. Cart has 3 items.';
  });
</script>

<!-- Search results count, announced politely -->
<p aria-live="polite" aria-atomic="true"><span id="count">24</span> results</p>`
          },
          tips: [
            "Use `assertive` / `role=\"alert\"` sparingly: it interrupts whatever the user is hearing.",
            "Setting the same text twice may not be re-announced. Clear it first, or add a changing suffix.",
            "Toasts that disappear after a few seconds can fail WCAG 2.2.1 (Timing). Keep important messages until dismissed."
          ],
          qa: [
            ["What is a live region?", "A **live region** is an element marked with `aria-live` (or roles like `status`, `alert`, `log`) whose content changes are **announced automatically** by screen readers, even though focus stays where it is. It is used for toasts, form status, search counts, chat messages and loading states."],
            ["Difference between `aria-live=\"polite\"` and `\"assertive\"`?", "**`polite`** queues the announcement until the screen reader finishes its current speech. **`assertive`** interrupts immediately. Use polite for almost everything (\"Saved\", \"12 results\"), and assertive only for urgent problems like session expiry or a failed payment. `role=\"status\"` is polite and `role=\"alert\"` is assertive."],
            ["Why is my live region not announced?", "Common causes: the region was **added to the DOM at the same time** as its text, so the screen reader never registered it; it is inside `display:none` or `aria-hidden`; the same text was set again; or an assertive message from somewhere else interrupted it. Render the empty region on load, then update its text."],
            ["How do you hide something visually but keep it for screen readers?", "Use a **visually-hidden** (sr-only) class: 1px size, `clip`, `overflow:hidden`, absolute position. `display:none`, `visibility:hidden` and `hidden` remove it from the accessibility tree too. If the hidden item is focusable, like a skip link, show it on focus."]
          ]
        },
        {
          id: "accessible-modals", t: "Accessible modals & dialogs", level: "adv",
          tldr: "A modal must move focus in, keep it in, close on Esc, hide the background from assistive tech, and return focus when it closes.",
          points: [
            "Native `<dialog>` + `showModal()` gives most of it for free: top layer, `::backdrop`, the rest of the page made **inert**, focus moved inside, and Esc fires `cancel` and closes it.",
            "`dialog.show()` opens a **non-modal** dialog (no inertness, no Esc by default). `dialog.close(value)` closes and sets `returnValue`.",
            "Name the dialog with `aria-labelledby` pointing at its heading. Add `aria-describedby` for a short message if helpful.",
            "Initial focus: the first sensible control, or `autofocus` on a specific element. For destructive confirmations, focus the safe option (Cancel).",
            "On close, focus must go **back to the element that opened it**. Browsers do this for `<dialog>`, but custom modals must store and restore it.",
            "Custom modal checklist: `role=\"dialog\"` + `aria-modal=\"true\"`, focus trap (Tab wraps), Esc closes, background `inert`, scroll lock, restore focus."
          ],
          code: [
            {
              src: `<button type="button" id="open-delete">Delete project</button>

<dialog id="confirm" aria-labelledby="confirm-title" aria-describedby="confirm-desc">
  <h2 id="confirm-title">Delete project?</h2>
  <p id="confirm-desc">This removes all 42 files. You cannot undo this.</p>
  <form method="dialog">
    <button value="cancel" autofocus>Cancel</button>
    <button value="delete">Delete</button>
  </form>
</dialog>`
            },
            {
              title: "Opening it and reading the result (browser only)",
              lang: "js",
              src: `const dlg = document.getElementById('confirm');
document.getElementById('open-delete').addEventListener('click', () => dlg.showModal());

// form method="dialog" closes the dialog and sets returnValue to the button's value
dlg.addEventListener('close', () => {
  if (dlg.returnValue === 'delete') deleteProject();
});

// Custom (non-<dialog>) modal: make the background inert yourself
// document.querySelector('#app').inert = true;   // remove on close, then opener.focus()`
            }
          ],
          tips: [
            "Do not open modals on page load or without user action; it disorients screen-reader users.",
            "Long modals need a scrollable body while the heading and close button stay reachable.",
            "Toast notifications are not dialogs. Do not move focus to them; announce them with a live region."
          ],
          qa: [
            ["How do you build an accessible modal?", "Prefer **`<dialog>` with `showModal()`**. Give it a name with `aria-labelledby`. On open, move focus inside, usually to the first control or the safe action. Keep focus inside (background is **inert**), close on **Esc** and with a visible close button, and when it closes **return focus to the trigger**. For a custom modal, add `role=\"dialog\"`, `aria-modal=\"true\"`, a focus trap and `inert` on the rest of the page."],
            ["What does the `inert` attribute do?", "**`inert`** makes an element and its subtree **unfocusable, unclickable and hidden from the accessibility tree**, while still visible. It replaces the old trick of setting `aria-hidden` plus `tabindex=-1` on everything behind a modal. `showModal()` makes the rest of the page inert automatically."],
            ["Why must focus return to the trigger after closing?", "If focus is lost, it usually falls back to `<body>`, so a keyboard user is thrown to the **top of the page** and a screen-reader user hears nothing useful. Returning focus to the button that opened the dialog keeps their place, which is required for a logical focus order."],
            ["Difference between `show()` and `showModal()`?", "**`showModal()`** opens the dialog in the top layer with a `::backdrop`, makes everything else inert, and supports Esc to close. **`show()`** opens it **non-modally**: the page stays interactive and there is no backdrop. Use `show()` for things like a non-blocking side panel."]
          ],
          hood: {
            impl: "`showModal()` moves the dialog into the browser's **top layer** and marks the rest of the document as blocked by a modal, which works like `inert`.",
            diagram: `  trigger button ──click──► showModal()
        ▲                        │
        │                        ▼
        │            ┌───────────────────────────┐
        │            │ top layer: <dialog>       │  ◄─ focus moves in
        │            │  Tab / Shift+Tab cycle    │
        │            │  Esc ─► 'cancel' ─► close │
        │            └─────────────┬─────────────┘
        │   rest of page: inert    │ close()
        └──── focus restored ◄─────┘   'close' event, returnValue set`,
            points: [
              "Being in the top layer means no `z-index` fights: the dialog always paints above the page.",
              "`<form method=\"dialog\">` submits by closing the dialog instead of sending a request."
            ]
          }
        },
        {
          id: "a11y-testing", t: "Accessibility testing tools & process", level: "mid",
          tldr: "Combine automated checks (axe, Lighthouse) with manual keyboard, screen-reader and zoom testing. Automation alone is not enough.",
          points: [
            "**axe-core** (Deque) is the engine behind the axe DevTools extension and integrations like `jest-axe`, `@axe-core/playwright` and Cypress plugins. Run it in CI.",
            "**Lighthouse** (in Chrome DevTools) gives an accessibility score using a subset of axe rules. A 100 score does not mean the page is accessible.",
            "Other tools: **WAVE** (visual overlay), Accessibility Insights (guided manual checks), `eslint-plugin-jsx-a11y` for React, Pa11y for CLI, and the DevTools accessibility tree and contrast picker.",
            "Automated tools catch things like missing alt, missing labels, low contrast, bad ARIA attributes and duplicate ids. They **cannot judge** whether alt text is meaningful, focus order is logical or a custom widget works with the keyboard.",
            "Manual checks: keyboard only (Tab, Shift+Tab, Enter, Space, Esc, arrows), screen reader (NVDA + Firefox/Chrome, VoiceOver + Safari), zoom to 200% and reflow at 320 CSS px wide (1.4.10), reduced motion, Windows High Contrast.",
            "Best: test with **real disabled users**, and shift left: design reviews, component library with accessibility built in, CI gates."
          ],
          table: {
            head: ["Tool", "Type", "Best at"],
            rows: [
              ["axe DevTools / axe-core", "Automated", "Rule-based checks, CI integration"],
              ["Lighthouse", "Automated", "Quick score next to performance and SEO"],
              ["WAVE", "Automated + visual", "Seeing problems in context on the page"],
              ["eslint-plugin-jsx-a11y", "Static lint", "Catching JSX mistakes while coding"],
              ["NVDA / JAWS / VoiceOver / TalkBack", "Manual", "Real announcement and navigation"],
              ["Keyboard only", "Manual", "Focus order, traps, visible focus"]
            ]
          },
          code: {
            title: "axe in a Playwright test (runs in a project with @axe-core/playwright)",
            lang: "js",
            src: `const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;

test('checkout page has no detectable a11y violations', async ({ page }) => {
  await page.goto('/checkout');
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(results.violations).toEqual([]);
});`
          },
          tips: [
            "Run automated checks on every state: open menus, error states and modals, not only the initial page load.",
            "Accessibility overlays (one-line JS widgets that promise compliance) do not fix the underlying markup and are widely criticized by disabled users."
          ],
          qa: [
            ["How do you test a page for accessibility?", "Three layers. **Automated**: axe or Lighthouse in the browser and axe in CI to catch the obvious, rule-based problems. **Manual**: keyboard-only pass, screen-reader pass with NVDA or VoiceOver, 200% zoom and 320px reflow, contrast checks on custom states. **User testing** with people with disabilities for the important flows. Then track issues against WCAG criteria."],
            ["Lighthouse gives 100 for accessibility. Is the site accessible?", "Not necessarily. Lighthouse runs a **subset of automated rules**. It cannot tell if alt text is accurate, if focus order makes sense, if a custom dropdown works with arrows, or if errors are announced. A 100 only means none of the checked rules failed."],
            ["How would you bring accessibility into a team's process?", "**Shift left**: include it in design (contrast, focus states, target sizes), build an accessible **component library** so fixes happen once, add `eslint-plugin-jsx-a11y` and axe checks in CI, add keyboard and screen-reader checks to the definition of done, and run periodic audits with real users. Track issues like any other bug, with severity."]
          ]
        }
      ]
    }
  ]
});
