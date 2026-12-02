/* Dev Recall — Web Security interview cheat sheet.
   Sources consulted: MDN Web Docs (Same-origin policy, CORS, CSP, Set-Cookie, Trusted Types,
   Element.setHTML, HSTS, SRI, Clickjacking), OWASP Top 10 2021 and 2025, OWASP Cheat Sheet Series
   (XSS, CSRF, HTML5 Security, Prototype Pollution), RFC 7636 (PKCE), RFC 9700 (OAuth 2.0 Security BCP),
   IETF draft "OAuth 2.0 for Browser-Based Applications", web.dev strict CSP guide, npm docs, and common
   question lists (GeeksforGeeks, InterviewBit, roadmap.sh). Written in our own words. Every snippet
   with `out` is executed by tools/check.mjs and must print exactly that output. */
DR.register({
  id: "web-security",
  module: "frontend",
  title: "Web Security",
  sub: "Origins, CORS, XSS, CSP, CSRF, cookies, tokens, headers and supply chain",
  lang: "js",
  intro: "Frontend security interviews check that you understand **the browser's security model** (origins, cookies, CORS) and the classic attacks against it: XSS, CSRF, clickjacking, open redirects and supply-chain compromise. Expect \"how would you store tokens?\", \"why is my CORS request failing?\" and \"design a CSP for this app\". Read the 15-minute revision first, then use **Quiz** mode and explain each defence out loud, including what it does **not** protect against.",
  quick: [
    "An **origin** is `scheme + host + port`. A **site** is `scheme + registrable domain` (eTLD+1). `a.example.com` and `b.example.com` are cross-origin but same-site.",
    "The **same-origin policy** lets a page embed and send to other origins, but blocks **reading** their responses and DOM. CORS is the opt-in to relax reads.",
    "CORS is enforced by the **browser**, configured by the **server**. Simple requests (GET/HEAD/POST + safelisted headers and content types) go straight out; others need an `OPTIONS` **preflight**.",
    "With credentials, the server must echo the exact origin (never `*`), send `Access-Control-Allow-Credentials: true` and add `Vary: Origin`.",
    "**XSS** = attacker script runs in your origin. Types: stored, reflected, DOM-based. Fix: context-aware **output encoding**, sanitizing HTML (DOMPurify), safe sinks (`textContent`), CSP and Trusted Types.",
    "React escapes text by default. Danger zones: `dangerouslySetInnerHTML`, `href={userUrl}` with `javascript:`, refs plus `innerHTML`, and server-rendered state injected into `<script>`.",
    "A **strict CSP** uses nonces or hashes plus `'strict-dynamic'`, `object-src 'none'` and `base-uri 'none'`. Host allowlists are easy to bypass.",
    "**CSRF** = the browser sends your cookies on a forged cross-site request. Defences: `SameSite` cookies, synchronizer or signed double-submit tokens, checking `Origin`/`Sec-Fetch-Site`.",
    "Cookie flags: `HttpOnly` (no JS access), `Secure` (HTTPS only), `SameSite=Strict|Lax|None` (`None` needs `Secure`), `__Host-` prefix (Secure, `Path=/`, no `Domain`).",
    "Token storage: `localStorage` is readable by any XSS; **HttpOnly cookies** cannot be read but need CSRF defences; **memory** is lost on reload. The **BFF** pattern keeps tokens off the browser entirely.",
    "A JWT is **signed, not encrypted**. The frontend may decode it for UI only; the server must verify signature, `exp`, `aud` and `iss`.",
    "Clickjacking: send `Content-Security-Policy: frame-ancestors 'none'` (or `'self'`) and `X-Frame-Options: DENY` for old browsers.",
    "**HSTS** forces HTTPS for future visits; preload fixes the first visit. Mixed content: active content is blocked, passive content is auto-upgraded or blocked.",
    "**SRI** (`integrity=\"sha384-...\"` + `crossorigin`) blocks a CDN file that changed. Lockfiles + `npm ci` + `npm audit` + review of install scripts reduce supply-chain risk.",
    "Open redirects: allow only relative paths or an allowlist of origins. Prototype pollution: block `__proto__`/`constructor`/`prototype` keys, use `Object.create(null)` or `Map`.",
    "OWASP Top 10:2025 #1 is still **Broken Access Control**; Security Misconfiguration rose to #2 and **Software Supply Chain Failures** is new at #3. XSS sits under Injection."
  ],
  groups: [
    {
      g: "Browser security model",
      items: [
        {
          id: "origin-sop", t: "Origins & the same-origin policy", level: "basic",
          tldr: "Two URLs share an origin only if scheme, host and port all match, and only same-origin code may read another page's data.",
          points: [
            "**Origin** = `scheme://host:port`. Path, query and hash do not matter. Default ports are implied (`https` = 443), so `https://a.com` and `https://a.com:443` are the same origin.",
            "The **same-origin policy (SOP)** blocks a script from **reading** cross-origin responses, cookies of other origins, `localStorage`, and the DOM of cross-origin frames.",
            "SOP does **not** stop **writes and embeds**: forms can POST anywhere, and `<img>`, `<script>`, `<link>`, `<iframe>` can load cross-origin resources. That gap is why CSRF and clickjacking exist.",
            "**Site** (used by `SameSite` cookies) = scheme + registrable domain (eTLD+1, using the Public Suffix List). `app.example.com` and `api.example.com` are **same-site, cross-origin**.",
            "Safe cross-origin channels: **CORS** for HTTP reads and `postMessage` for frames and popups. Always check `event.origin` in a message listener.",
            "Opaque origins (`data:` URLs, sandboxed iframes, `file:` in many browsers) serialize as `\"null\"`. Never allowlist the string `null`."
          ],
          table: {
            title: "Compared with https://shop.example.com/cart",
            head: ["URL", "Same origin?", "Same site?", "Why"],
            rows: [
              ["`https://shop.example.com/checkout?x=1`", "Yes", "Yes", "Only path and query differ"],
              ["`http://shop.example.com/cart`", "No", "No (schemeful)", "Scheme differs"],
              ["`https://shop.example.com:8443/`", "No", "Yes", "Port differs; ports are ignored for site"],
              ["`https://api.example.com/`", "No", "Yes", "Host differs, same eTLD+1"],
              ["`https://example.org/`", "No", "No", "Different registrable domain"]
            ]
          },
          code: [
            {
              title: "Comparing origins with the URL API",
              src: `function sameOrigin(a, b) {
  return new URL(a).origin === new URL(b).origin;
}
const base = 'https://shop.example.com/cart';
const tests = [
  'https://shop.example.com/checkout?x=1',
  'http://shop.example.com/cart',
  'https://shop.example.com:8443/cart',
  'https://api.example.com/cart',
  'https://shop.example.com:443/',
];
for (const t of tests) console.log(sameOrigin(base, t), new URL(t).origin);
console.log(new URL('data:text/html,hi').origin);   // opaque origin`,
              out: `true https://shop.example.com
false http://shop.example.com
false https://shop.example.com:8443
false https://api.example.com
true https://shop.example.com
null`
            },
            {
              title: "postMessage: always check the sender's origin",
              src: `// In the parent page
iframe.contentWindow.postMessage({ type: 'theme', value: 'dark' }, 'https://widget.example.com');

// In the iframe (https://widget.example.com)
window.addEventListener('message', (event) => {
  if (event.origin !== 'https://app.example.com') return;   // exact match, no indexOf
  if (event.data?.type === 'theme') setTheme(event.data.value);
});`
            }
          ],
          tips: [
            "Never compare origins with `startsWith`, `includes` or an unanchored regex: `https://example.com.evil.io` passes all three.",
            "`postMessage(data, '*')` sends your data to whatever origin is in that window right now. Pass the exact target origin.",
            "`document.domain` relaxation is deprecated and disabled by default in modern Chrome. Use `postMessage` instead."
          ],
          qa: [
            ["What is an origin and what is the same-origin policy?", "An **origin** is the triple scheme, host and port. The **same-origin policy** says a script from one origin cannot read data that belongs to another origin: response bodies, cookies, storage or the DOM of a cross-origin frame.\nIt is the base that everything else (CORS, CSRF defences, cookie rules) builds on."],
            ["Difference between same-origin and same-site?", "**Same-origin** needs scheme, host and port to match exactly. **Same-site** only needs the same scheme and registrable domain (eTLD+1), so `app.example.com` and `api.example.com` are same-site but cross-origin.\nSameSite cookies use \"site\", while SOP, CORS and storage use \"origin\"."],
            ["If SOP exists, why can a page still load images and scripts from a CDN?", "SOP restricts **reading**, not **embedding** or **sending**. A page may execute a cross-origin script or display an image, but it cannot read the raw bytes with `fetch` unless the server allows it with CORS.\nThat is also why a malicious site can still submit a form to your bank: it is a write, so you need CSRF protection."],
            ["How do two windows on different origins talk safely?", "Use `window.postMessage` with an explicit **target origin**, and in the receiver check `event.origin` against an exact allowlist before trusting `event.data`. Treat the data as untrusted input and never pass it to `innerHTML` or `eval`."]
          ]
        },
        {
          id: "cors", t: "CORS: simple requests, preflight & credentials", level: "mid",
          tldr: "CORS lets a server tell the browser which other origins may read its responses; non-simple requests are checked first with an OPTIONS preflight.",
          points: [
            "The browser adds an `Origin` header. If the response has a matching `Access-Control-Allow-Origin`, the page can read it; otherwise the fetch rejects with a generic network error.",
            "**Simple request**: method `GET`, `HEAD` or `POST`; only safelisted headers (`Accept`, `Accept-Language`, `Content-Language`, `Content-Type`); `Content-Type` only `text/plain`, `multipart/form-data` or `application/x-www-form-urlencoded`. It is sent directly.",
            "Anything else (PUT/DELETE/PATCH, `Content-Type: application/json`, `Authorization`, custom headers) triggers a **preflight**: `OPTIONS` with `Access-Control-Request-Method` and `Access-Control-Request-Headers`.",
            "The server answers the preflight with `Access-Control-Allow-Methods`, `-Allow-Headers` and optionally `-Max-Age` to cache it. Only then is the real request sent.",
            "**Credentials** (`fetch(url, { credentials: 'include' })`): the server must return the exact origin (not `*`) plus `Access-Control-Allow-Credentials: true`. Wildcards in Allow-Headers/Methods are also not honoured then.",
            "JS can read only safelisted response headers unless the server lists others in `Access-Control-Expose-Headers`."
          ],
          table: {
            title: "Common CORS misconfigurations",
            head: ["Misconfig", "Why it is dangerous", "Fix"],
            rows: [
              ["Reflecting any `Origin` with credentials", "Any site can read logged-in users' data", "Exact allowlist lookup"],
              ["Allowlisting `null`", "Sandboxed iframes and `data:` pages send `Origin: null`", "Never allow `null`"],
              ["Unanchored regex / `endsWith('example.com')`", "`evilexample.com` or `example.com.evil.io` match", "Parse with `URL`, compare full origin"],
              ["Missing `Vary: Origin`", "CDN caches one origin's ACAO for everyone", "Always add `Vary: Origin` when dynamic"],
              ["Trusting CORS as access control", "curl and servers ignore CORS", "Authenticate and authorize on the server"]
            ]
          },
          code: [
            {
              title: "Does this fetch need a preflight? (simplified rules)",
              src: `const SIMPLE_METHODS = ['GET', 'HEAD', 'POST'];
const SAFE_HEADERS = ['accept', 'accept-language', 'content-language', 'content-type'];
const SAFE_TYPES = ['application/x-www-form-urlencoded', 'multipart/form-data', 'text/plain'];

function needsPreflight({ method = 'GET', headers = {} }) {
  if (!SIMPLE_METHODS.includes(method.toUpperCase())) return true;
  for (const [k, v] of Object.entries(headers)) {
    const name = k.toLowerCase();
    if (!SAFE_HEADERS.includes(name)) return true;
    if (name === 'content-type' && !SAFE_TYPES.includes(v.split(';')[0].trim().toLowerCase())) return true;
  }
  return false;
}

console.log(needsPreflight({ method: 'GET' }));
console.log(needsPreflight({ method: 'POST', headers: { 'Content-Type': 'text/plain' } }));
console.log(needsPreflight({ method: 'POST', headers: { 'Content-Type': 'application/json' } }));
console.log(needsPreflight({ method: 'GET', headers: { Authorization: 'Bearer x' } }));
console.log(needsPreflight({ method: 'DELETE' }));`,
              out: `false
false
true
true
true`
            },
            {
              title: "Safe CORS allowlist vs a broken regex",
              src: `const ALLOWED = new Set(['https://app.example.com', 'https://admin.example.com']);

function corsHeaders(origin) {
  const h = { Vary: 'Origin' };
  if (origin && ALLOWED.has(origin)) {
    h['Access-Control-Allow-Origin'] = origin;
    h['Access-Control-Allow-Credentials'] = 'true';
  }
  return h;
}
console.log(corsHeaders('https://app.example.com'));
console.log(corsHeaders('https://evil.io'));
console.log(corsHeaders('null'));

const badCheck = /https:\\/\\/.*example\\.com/;   // unanchored, dot-star
console.log(badCheck.test('https://evil-example.com'), badCheck.test('https://example.com.evil.io'));`,
              out: `{
  Vary: 'Origin',
  'Access-Control-Allow-Origin': 'https://app.example.com',
  'Access-Control-Allow-Credentials': 'true'
}
{ Vary: 'Origin' }
{ Vary: 'Origin' }
true true`
            }
          ],
          tips: [
            "A CORS error in the console is not proof that the request did not reach the server. **Simple requests are sent**; only the response is hidden. So CORS is not a CSRF defence.",
            "The preflight itself must return 2xx and must not require auth cookies or a bearer token, because the browser sends it without them.",
            "`mode: 'no-cors'` does not bypass CORS. It gives you an **opaque** response you cannot read.",
            "In dev, a bundler proxy (Vite `server.proxy`) makes calls same-origin and avoids CORS entirely."
          ],
          qa: [
            ["What is CORS and who enforces it?", "**Cross-Origin Resource Sharing** is a set of HTTP headers that let a server relax the same-origin policy for specific origins. The **server declares** the policy and the **browser enforces** it. Non-browser clients like curl ignore it, so CORS is never a substitute for authentication."],
            ["What triggers a preflight request?", "Any request that is not \"simple\": a method other than GET/HEAD/POST, a non-safelisted header such as `Authorization` or `X-Requested-With`, or a `Content-Type` other than form-urlencoded, multipart or text/plain. **JSON bodies** are the most common trigger.\nThe browser sends `OPTIONS` with `Access-Control-Request-Method` and `-Headers`, and only continues if the response allows them."],
            ["Why can't I use `Access-Control-Allow-Origin: *` with cookies?", "The spec forbids the wildcard when the request has **credentials**, because it would let every website read authenticated responses. The server must echo the specific allowed origin, send `Access-Control-Allow-Credentials: true` and set `Vary: Origin` so caches don't mix origins."],
            ["Scenario: the API works in Postman but fails in the browser with a CORS error. How do you debug it?", "Open the Network tab and look for the **OPTIONS preflight**. Check that it returns 2xx, that `Access-Control-Allow-Origin` matches the page origin exactly, and that Allow-Methods/Allow-Headers cover the real request. If credentials are used, check for the wildcard and the Allow-Credentials header.\nPostman works because it is not a browser and does not enforce CORS."],
            ["Senior follow-up: what are the risks of reflecting the Origin header?", "If the server copies any `Origin` into `Access-Control-Allow-Origin` **and** allows credentials, any malicious site can read a logged-in user's API responses: profile data, tokens, CSRF tokens. Use an exact allowlist, never allow `null`, and add `Vary: Origin`."]
          ],
          hood: {
            impl: "For a non-simple request the browser runs a separate **CORS-preflight fetch** and keeps the result in a preflight cache keyed by origin and URL.",
            diagram: `Browser (app.example.com)                       API (api.example.com)
        │                                                │
        │ 1. OPTIONS /items/7                            │
        │    Origin: https://app.example.com             │
        │    Access-Control-Request-Method: PUT          │
        │    Access-Control-Request-Headers: content-type│
        ├───────────────────────────────────────────────►│
        │ 2. 204  Access-Control-Allow-Origin: app...    │
        │         Access-Control-Allow-Methods: PUT      │
        │         Access-Control-Allow-Headers: ...      │
        │         Access-Control-Max-Age: 600            │
        │◄───────────────────────────────────────────────┤
        │ 3. PUT /items/7  (body + cookies)              │
        ├───────────────────────────────────────────────►│
        │ 4. 200  Allow-Origin + Allow-Credentials       │
        │◄───────────────────────────────────────────────┤
        ▼                                                ▼
5. Browser checks the headers → JS gets the body, or a TypeError`,
            points: [
              "If step 2 fails, step 3 is never sent. If step 4 lacks the headers, the server **did** process the PUT; only the response is hidden.",
              "`Access-Control-Max-Age` lets the browser skip step 1 for a while; browsers cap it (Chromium at 2 hours)."
            ]
          }
        }
      ]
    },
    {
      g: "XSS & Content Security Policy",
      items: [
        {
          id: "xss-types", t: "XSS: stored, reflected & DOM-based", level: "basic",
          tldr: "Cross-site scripting means attacker-controlled data ends up executed as script in your origin, with full access to the page and the user's session.",
          points: [
            "**Stored XSS**: payload is saved on the server (comment, profile name) and served to every viewer. Highest impact.",
            "**Reflected XSS**: payload comes in the request (query string, form) and the server echoes it into the response. The victim must click a crafted link.",
            "**DOM-based XSS**: the bug is entirely in client JS. A **source** (`location.hash`, `postMessage` data, `document.referrer`) flows into a **sink** (`innerHTML`, `eval`, `setTimeout(string)`, `location = ...`) without the server seeing it.",
            "Impact: the script runs as your origin. It can call your APIs with the user's cookies, read the DOM and non-HttpOnly storage, log keystrokes, and change what the user sees.",
            "Root fix: treat all data as data. **Encode on output** for the right context, **sanitize** when you must accept HTML, and use **safe sinks** (`textContent`, `setAttribute` for non-URL attributes).",
            "Defence in depth: framework auto-escaping, **CSP**, **Trusted Types**, HttpOnly cookies (limits theft, not the attack)."
          ],
          table: {
            title: "Dangerous sinks and safer alternatives",
            head: ["Sink", "Risk", "Safer option"],
            rows: [
              ["`el.innerHTML = s`, `outerHTML`, `insertAdjacentHTML`", "Parses HTML, runs event handlers", "`el.textContent = s` or sanitize first"],
              ["`document.write(s)`", "Parses HTML into the page", "Build DOM nodes"],
              ["`eval(s)`, `new Function(s)`, `setTimeout('code')`", "Runs a string as JS", "Pass functions, parse JSON with `JSON.parse`"],
              ["`a.href = s`, `location = s`, `iframe.src = s`", "`javascript:` URLs run code", "Validate scheme is http(s)"],
              ["jQuery `$(s)`, `.html(s)`", "Parses HTML", "`.text(s)`"]
            ]
          },
          code: {
            title: "A DOM-XSS bug and its fix (browser)",
            src: `// URL: https://app.example.com/#<img src=x onerror=alert(document.cookie)>
const name = decodeURIComponent(location.hash.slice(1));   // source

// BAD: sink parses HTML, the onerror handler runs
document.querySelector('#greeting').innerHTML = 'Hello ' + name;

// GOOD: text is never parsed as HTML
document.querySelector('#greeting').textContent = 'Hello ' + name;`
          },
          tips: [
            "`<script>` tags inserted with `innerHTML` do not run, but `<img onerror>`, `<svg onload>` and `<iframe srcdoc>` do. \"We strip script tags\" is not a defence.",
            "Input validation helps but is not the fix. The same string is safe in one context and dangerous in another; **output encoding** must match the context."
          ],
          qa: [
            ["What is XSS and what are its types?", "**Cross-site scripting** is injecting script that runs in another site's origin. **Stored** XSS is persisted on the server and served to others. **Reflected** XSS bounces off the server from the request. **DOM-based** XSS happens purely in client JS when an untrusted source reaches a dangerous sink."],
            ["Why is XSS considered so severe if cookies are HttpOnly?", "HttpOnly only stops the script from **reading** the cookie. The attacker's script still runs in your origin, so it can **send requests with that cookie** and read the responses, change passwords, scrape the page or show a fake login form. XSS is effectively a full session takeover while the page is open."],
            ["How would you find DOM XSS in a codebase?", "Search for **sinks**: `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval`, `new Function`, string `setTimeout`, assignments to `href`/`src`/`location`, and `dangerouslySetInnerHTML`. Trace each back to see if it can receive a **source** like the URL, `postMessage`, storage or API data. Then enforce Trusted Types so new sinks fail loudly."]
          ]
        },
        {
          id: "xss-escaping", t: "Output encoding & sanitizing HTML", level: "basic",
          tldr: "Escape data for the exact context it is placed in, and when users must supply HTML, run it through an allowlist sanitizer like DOMPurify.",
          points: [
            "**HTML body context**: escape `& < > \" '` into entities. This is what template engines and JSX do automatically.",
            "**Attribute context**: always quote attributes and escape quotes. Unquoted attributes can be broken by a space.",
            "**URL context** (`href`, `src`): escaping is not enough; you must also allow only `http:`/`https:` (and maybe `mailto:`). Use `encodeURIComponent` for values inside a URL.",
            "**JS and CSS contexts** are hard to escape correctly. Avoid putting user data inside `<script>` or `style`; pass it through `data-*` attributes or a JSON `<script type=\"application/json\">` block.",
            "**Sanitizing** is different from escaping: it keeps safe HTML (`<b>`, `<a href>`) and removes the rest. Use a maintained library such as **DOMPurify**; never write your own regex-based sanitizer.",
            "The HTML Sanitizer API (`el.setHTML(str)`) exists but is not yet Baseline. Check browser support before relying on it."
          ],
          table: {
            title: "Escaping vs sanitizing vs validating",
            head: ["Technique", "Input → output", "Use when"],
            rows: [
              ["Escaping / encoding", "`<b>` → `&lt;b&gt;` (shown as text)", "Displaying plain text anywhere"],
              ["Sanitizing", "`<b onclick=x>hi</b>` → `<b>hi</b>`", "Rich text from users (comments, CMS)"],
              ["Validating", "Reject if not an email / number", "Early filter; never the only XSS defence"]
            ]
          },
          code: [
            {
              title: "HTML escaping and why it doesn't fix URLs",
              src: `function escapeHtml(s) {
  const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(s).replace(/[&<>"']/g, (c) => map[c]);
}

const name = '<img src=x onerror="alert(1)">';
console.log(\`<p>Hello \${escapeHtml(name)}</p>\`);
console.log(escapeHtml(\`Tom & "Jerry's"\`));

// Escaped, but still executable when clicked: wrong context!
const url = 'javascript:alert(1)';
console.log(\`<a href="\${escapeHtml(url)}">profile</a>\`);`,
              out: `<p>Hello &lt;img src=x onerror=&quot;alert(1)&quot;&gt;</p>
Tom &amp; &quot;Jerry&#39;s&quot;
<a href="javascript:alert(1)">profile</a>`
            },
            {
              title: "Sanitizing user HTML with DOMPurify (browser)",
              src: `import DOMPurify from 'dompurify';

const dirty = '<p>Hi <b>there</b><img src=x onerror=alert(1)></p>';
const clean = DOMPurify.sanitize(dirty, {
  ALLOWED_TAGS: ['p', 'b', 'i', 'a', 'ul', 'li'],
  ALLOWED_ATTR: ['href'],
});
// clean === '<p>Hi <b>there</b></p>'
el.innerHTML = clean;`
            }
          ],
          tips: [
            "Sanitize as close to the sink as possible, right before rendering. Sanitizing on input and then modifying the string later can reintroduce bugs (mutation XSS).",
            "Double-escaping shows `&amp;lt;` to users; escape once, at output time.",
            "Embedding server state in a `<script>` block? Serialize with a function that escapes `<` (e.g. as `\\u003c`) so `</script>` in data cannot close the tag."
          ],
          qa: [
            ["What is the difference between escaping and sanitizing?", "**Escaping** converts special characters so the browser shows them as text; nothing is removed. **Sanitizing** parses HTML and removes dangerous elements and attributes while keeping an allowlist of safe markup.\nEscape when you want plain text; sanitize when you must render user-supplied HTML."],
            ["Why is \"context-aware\" encoding important?", "The same character means different things in different places. `&lt;` protects an HTML body, but inside an `href` a `javascript:` URL needs no special characters at all, and inside a JS string you need JS escaping. So you encode **for the context where the data lands**, and for URLs you also check the scheme."],
            ["Can you just strip `<script>` tags to prevent XSS?", "No. Payloads like `<img src=x onerror=...>`, `<svg onload=...>`, `javascript:` links and CSS tricks never use a script tag. Browsers also parse broken HTML in surprising ways. Use a real **allowlist sanitizer** such as DOMPurify or avoid HTML entirely."]
          ]
        },
        {
          id: "xss-react", t: "XSS in React & SPA frameworks", level: "mid",
          tldr: "React escapes text by default, so XSS in React apps comes from the escape hatches: raw HTML, unsafe URLs, direct DOM access and SSR state.",
          points: [
            "JSX `{value}` is rendered as a **text node**, so `<script>` in data shows up as text. Angular and Vue interpolation also escape.",
            "`dangerouslySetInnerHTML={{ __html: s }}` skips escaping. Only use it with **sanitized** HTML (DOMPurify) or fully trusted static content.",
            "`<a href={user.website}>` can run `javascript:alert(1)`. React only logs a warning for `javascript:` URLs; validate the scheme yourself.",
            "Refs give raw DOM nodes: `ref.current.innerHTML = s` is a normal DOM-XSS sink. Same for third-party libraries that render HTML (markdown, charts, rich-text editors).",
            "**SSR**: `window.__STATE__ = ${JSON.stringify(state)}` inside `<script>` breaks if state contains `</script>`. Escape `<` or use a library like `serialize-javascript`.",
            "Vue `v-html` and Angular `[innerHTML]` are the equivalents. Angular sanitizes `[innerHTML]` by default; `bypassSecurityTrustHtml` turns that off."
          ],
          code: [
            {
              title: "Safe vs unsafe patterns in React (illustrative)",
              lang: "js",
              src: `function Comment({ c }) {
  // SAFE: rendered as text
  return <p>{c.body}</p>;
}

function RichComment({ html }) {
  // OK only because it's sanitized first
  return <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(html) }} />;
}

function Website({ url }) {
  // BAD:  <a href={url}>   ← 'javascript:...' would run on click
  return <a href={safeHref(url)} rel="noopener noreferrer">site</a>;
}`
            },
            {
              title: "Validating a user-supplied link",
              src: `function safeHref(input, base = 'https://app.example.com') {
  try {
    const u = new URL(input, base);
    return ['http:', 'https:', 'mailto:'].includes(u.protocol) ? u.href : 'about:blank';
  } catch {
    return 'about:blank';
  }
}
console.log(safeHref('/profile/42'));
console.log(safeHref('https://docs.example.com/a b'));
console.log(safeHref('javascript:alert(1)'));
console.log(safeHref('  JaVaScRiPt:alert(1)'));
console.log(safeHref('java\\tscript:alert(1)'));
console.log(safeHref('data:text/html,<script>alert(1)</script>'));`,
              out: `https://app.example.com/profile/42
https://docs.example.com/a%20b
about:blank
about:blank
about:blank
about:blank`
            }
          ],
          tips: [
            "Do not block `javascript:` with a string check like `url.startsWith('javascript:')`. Whitespace, tabs and mixed case bypass it; parse with `URL` and allowlist the protocol.",
            "Markdown renderers often allow raw HTML by default. Disable it or sanitize the rendered output."
          ],
          qa: [
            ["Is a React app immune to XSS?", "No. React **escapes text content**, which removes the most common bug. XSS still happens through `dangerouslySetInnerHTML`, `javascript:` URLs in `href`/`src`, direct DOM writes through refs, unsafe third-party components, and server-rendered state injected into scripts."],
            ["When is `dangerouslySetInnerHTML` acceptable?", "When the HTML is either **fully trusted** (built at compile time, e.g. from your own markdown files) or **sanitized** with an allowlist sanitizer right before rendering. Ideally wrap it in one reviewed `SafeHtml` component so the rest of the code never touches it, and enforce it with a lint rule."],
            ["How do you safely pass server data into the page during SSR?", "Serialize it as JSON and **escape `<`, `>` and `&`** (for example to `\\u003c`) so a value like `</script><script>...` cannot close the tag. Alternatives: put it in a `<script type=\"application/json\">` block and read it with `JSON.parse(el.textContent)`, or fetch it from an API."]
          ]
        },
        {
          id: "csp", t: "Content Security Policy basics", level: "mid",
          tldr: "CSP is a response header that tells the browser which sources of script, style, frames and connections are allowed, so injected code fails to run.",
          points: [
            "Sent as `Content-Security-Policy` header (preferred) or `<meta http-equiv>`. `frame-ancestors`, `report-uri`/`report-to` and `sandbox` do **not** work in the meta tag.",
            "`default-src` is the fallback for fetch directives. Override with `script-src`, `style-src`, `img-src`, `connect-src` (fetch/XHR/WebSocket), `font-src`, `frame-src`, `media-src`, `worker-src`.",
            "Document and navigation directives: `base-uri` (blocks `<base>` hijacking), `form-action`, `frame-ancestors` (who may frame you), `upgrade-insecure-requests`.",
            "Inline scripts, inline event handlers (`onclick=`) and `eval` are blocked unless you allow them. `'unsafe-inline'` and `'unsafe-eval'` largely defeat CSP's XSS protection.",
            "Roll out with `Content-Security-Policy-Report-Only` plus `report-to` to collect violations without breaking the site, then enforce.",
            "CSP is **defence in depth**. It reduces the impact of an XSS bug; it does not replace output encoding."
          ],
          table: {
            title: "Key directives",
            head: ["Directive", "Controls", "Typical value"],
            rows: [
              ["`default-src`", "Fallback for all fetch directives", "`'self'`"],
              ["`script-src`", "Where scripts may load from / which inline scripts run", "`'nonce-R4nd0m' 'strict-dynamic'`"],
              ["`connect-src`", "fetch, XHR, WebSocket, EventSource", "`'self' https://api.example.com`"],
              ["`object-src`", "`<object>`, `<embed>` plugins", "`'none'`"],
              ["`base-uri`", "Allowed `<base href>`", "`'none'` or `'self'`"],
              ["`frame-ancestors`", "Who may embed this page", "`'none'` or `'self'`"],
              ["`form-action`", "Where forms may submit", "`'self'`"],
              ["`require-trusted-types-for`", "Enforce Trusted Types on DOM sinks", "`'script'`"]
            ]
          },
          code: {
            title: "A reasonable starting policy (one header, wrapped here)",
            lang: "text",
            src: `Content-Security-Policy:
  default-src 'self';
  script-src 'nonce-{RANDOM}' 'strict-dynamic';
  style-src 'self';
  img-src 'self' data: https://images.example-cdn.com;
  connect-src 'self' https://api.example.com;
  object-src 'none';
  base-uri 'none';
  frame-ancestors 'none';
  form-action 'self';
  report-to csp-endpoint`
          },
          tips: [
            "Allowlisting a big CDN (`script-src https://cdn.jsdelivr.net`) lets an attacker load **any** library from it, including ones with script gadgets. Prefer nonces.",
            "Multiple CSP headers are all enforced; a resource must pass **every** policy. You cannot loosen a policy by adding a second header.",
            "`'self'` does not include `blob:` or `data:` URLs; list them explicitly if needed (and avoid `data:` for scripts)."
          ],
          qa: [
            ["What is CSP and how does it help against XSS?", "**Content Security Policy** is a header that declares which script, style, frame and connection sources the page trusts. Injected inline scripts and event handlers are blocked unless they carry a valid nonce or hash, so even if an XSS bug exists, the payload usually cannot run. It is **defence in depth**, not a replacement for escaping."],
            ["How would you roll out CSP on an existing large app?", "Start with `Content-Security-Policy-Report-Only` and a reporting endpoint. Fix violations: move inline handlers into JS, add nonces to inline scripts, remove `eval`. When reports are quiet, switch to the enforcing header, keeping reporting on. Iterate per route if the app is very large."],
            ["Difference between `frame-src` and `frame-ancestors`?", "`frame-src` controls what **your page may embed** in iframes. `frame-ancestors` controls **which pages may embed you**, which is the clickjacking defence. `frame-ancestors` only works as an HTTP header, not in a meta tag."]
          ]
        },
        {
          id: "csp-strict", t: "Strict CSP: nonces, hashes & 'strict-dynamic'", level: "adv",
          tldr: "A strict CSP trusts scripts by nonce or hash instead of by host, and 'strict-dynamic' passes that trust to scripts those trusted scripts load.",
          points: [
            "**Nonce**: the server generates a fresh random value (at least 128 bits, base64) **per response**, puts it in the header (`'nonce-abc'`) and on each `<script nonce=\"abc\">`. Injected scripts don't know it.",
            "**Hash**: `'sha256-<base64>'` of the exact inline script text. Good for static pages and SPA shells that can't generate nonces. Any whitespace change breaks the hash.",
            "`'strict-dynamic'`: scripts added by a trusted script via `document.createElement('script')` are allowed. Host allowlists, `'self'` and `'unsafe-inline'` are **ignored** in supporting browsers.",
            "Recommended policy shape: `script-src 'nonce-R' 'strict-dynamic' https: 'unsafe-inline'; object-src 'none'; base-uri 'none'`. The `https:` and `'unsafe-inline'` are fallbacks for very old browsers only; modern ones ignore them.",
            "When a nonce or hash is present, `'unsafe-inline'` is ignored, so adding it does not weaken modern browsers.",
            "`'strict-dynamic'` does not trust parser-inserted scripts such as those added with `document.write` or `innerHTML`."
          ],
          table: {
            head: ["Approach", "Pros", "Cons"],
            rows: [
              ["Host allowlist", "Easy to write", "Bypassable via JSONP, open CDNs, script gadgets"],
              ["Nonce + strict-dynamic", "Strong, works with loaders and tag managers", "Needs server rendering a fresh nonce per response; no static HTML caching of the nonce"],
              ["Hash + strict-dynamic", "Works for static hosting / SPA shells", "Must recompute when inline script changes"]
            ]
          },
          code: [
            {
              title: "Computing a CSP hash and a nonce (Node)",
              src: `const crypto = require('crypto');

const inline = "window.APP_VERSION = '3.2.1';";
const hash = crypto.createHash('sha256').update(inline, 'utf8').digest('base64');
console.log(\`script-src 'sha256-\${hash}' 'strict-dynamic'\`);

const nonce = crypto.randomBytes(16).toString('base64');   // new value per response
console.log(nonce.length, /^[A-Za-z0-9+/]+=*$/.test(nonce));`,
              out: `script-src 'sha256-gjEwojmXBNPrqsqnEmYE3xICMzVE3zm7CMP2ZxN1uQ8=' 'strict-dynamic'
24 true`
            },
            {
              title: "Per-request nonce in an Express server (illustrative)",
              src: `app.use((req, res, next) => {
  res.locals.nonce = crypto.randomBytes(16).toString('base64');
  res.setHeader('Content-Security-Policy',
    \`script-src 'nonce-\${res.locals.nonce}' 'strict-dynamic'; object-src 'none'; base-uri 'none'\`);
  next();
});
// template: <script nonce="<%= nonce %>" src="/app.js"></script>`
            }
          ],
          tips: [
            "Never reuse a nonce across responses or cache HTML containing a fixed nonce at the CDN; an attacker who sees it once can reuse it.",
            "A nonce does not help if the attacker can inject **inside** an already-nonced script (e.g. into a JS string). Keep untrusted data out of script blocks."
          ],
          qa: [
            ["Nonce vs hash in CSP: when do you use each?", "A **nonce** is a random per-response token; it suits server-rendered pages where you can inject it into the header and every script tag. A **hash** is the digest of the exact inline script; it suits static sites and SPA shells served from a CDN. Both avoid `'unsafe-inline'`."],
            ["What does `'strict-dynamic'` do?", "It says: trust any script that a **nonce- or hash-approved script** loads programmatically. That makes loaders, bundler chunks and tag managers work without listing hosts. In supporting browsers it also makes CSP **ignore** host allowlists and `'self'`, removing the main source of CSP bypasses."],
            ["Why are host-allowlist CSPs considered weak?", "Allowed domains often host something the attacker can abuse: **JSONP** endpoints, old Angular versions with template injection, or any file on a public CDN. Research by Google found most allowlist policies could be bypassed. Nonce/hash plus `'strict-dynamic'` avoids trusting whole hosts."]
          ],
          hood: {
            impl: "For every script the browser checks the policy: does it carry the right **nonce**, match a **hash**, or was it created by an already-trusted script under `'strict-dynamic'`?",
            diagram: `Response header: script-src 'nonce-R4nd' 'strict-dynamic'
┌─────────────────────────────────────────────────────────────┐
│ <script nonce="R4nd" src="/main.js">  ──► allowed (nonce)   │
│        │ main.js: createElement('script').src = chunk.js    │
│        └──► chunk.js                  ──► allowed (trust    │
│                                           propagated)       │
│ <script src="https://cdn/x.js">       ──► BLOCKED (no nonce)│
│ <img src=x onerror="steal()">         ──► BLOCKED (inline   │
│                                           handler)          │
│ el.innerHTML = '<script>..'           ──► never runs        │
└─────────────────────────────────────────────────────────────┘`,
            points: [
              "Browsers hide the `nonce` attribute value from the DOM (`getAttribute('nonce')` returns empty) to make it harder to steal via CSS selectors.",
              "Violations fire a `securitypolicyviolation` event and are sent to the `report-to` endpoint."
            ]
          }
        },
        {
          id: "trusted-types", t: "Trusted Types", level: "adv",
          tldr: "Trusted Types make DOM sinks like innerHTML reject plain strings, so every value must pass through a reviewed policy first.",
          points: [
            "Enable with CSP: `require-trusted-types-for 'script'`. After that, `el.innerHTML = 'string'` throws a TypeError.",
            "You create **policies** with `trustedTypes.createPolicy(name, { createHTML, createScript, createScriptURL })`. Sinks accept only `TrustedHTML`, `TrustedScript` or `TrustedScriptURL` objects.",
            "Restrict which policy names may exist with `trusted-types myPolicy dompurify`. That turns DOM-XSS review into reviewing a few policy functions.",
            "A policy named `default` is called automatically for any raw string sent to a sink. Useful for migration, but it weakens the guarantee.",
            "Three sink groups: **HTML** (`innerHTML`, `document.write`), **script** (`eval`, `script.text`), **script URL** (`script.src`, worker URLs).",
            "Support: Chromium had it for years; MDN marks the API **Baseline 2026** (newly available across major browsers). Use the `trusted-types` polyfill or feature detection for older browsers."
          ],
          code: {
            title: "A sanitizing policy (browser)",
            src: `// Header: Content-Security-Policy: require-trusted-types-for 'script'; trusted-types app-html
const policy = window.trustedTypes?.createPolicy('app-html', {
  createHTML: (input) => DOMPurify.sanitize(input),
});

el.innerHTML = userHtml;                     // TypeError: requires TrustedHTML
el.innerHTML = policy.createHTML(userHtml);  // OK: went through the policy`
          },
          tips: [
            "Start with `Content-Security-Policy-Report-Only: require-trusted-types-for 'script'` to find every sink usage before enforcing.",
            "DOMPurify supports returning `TrustedHTML` directly with `RETURN_TRUSTED_TYPE: true`."
          ],
          qa: [
            ["What problem do Trusted Types solve?", "DOM-based XSS comes from strings reaching dangerous sinks across a large codebase, which is hard to audit. **Trusted Types** make those sinks refuse plain strings, so data must go through a named **policy**. Security review then focuses on a handful of policies, and new unsafe code fails at runtime instead of shipping."],
            ["How do Trusted Types relate to CSP?", "They are switched on and controlled by **CSP directives**: `require-trusted-types-for 'script'` enforces them and `trusted-types <names>` limits which policies can be created. The JavaScript API (`trustedTypes.createPolicy`) does the actual transformation."],
            ["What is the risk of a `default` policy?", "The `default` policy is applied **implicitly** to every string sent to a sink. If it just returns its input unchanged, enforcement becomes meaningless. Use it only temporarily during migration, and make it sanitize or log and reject."]
          ]
        }
      ]
    },
    {
      g: "Cookies, CSRF & auth tokens",
      items: [
        {
          id: "cookie-flags", t: "Cookie security flags & prefixes", level: "basic",
          tldr: "Session cookies should be HttpOnly, Secure, SameSite=Lax or Strict, scoped narrowly, and ideally use the __Host- prefix.",
          points: [
            "`HttpOnly`: not visible to `document.cookie`. Still **sent** with fetch/XHR. Limits cookie theft through XSS.",
            "`Secure`: sent only over HTTPS (localhost is treated as secure). Required for `SameSite=None` and `Partitioned`.",
            "`SameSite=Strict` never sends on cross-site requests. `Lax` sends on cross-site **top-level GET navigations** only. `None` always sends (third-party contexts). Some browsers (Chromium) default to `Lax` when unset.",
            "`Domain`: if omitted, the cookie is **host-only**. Setting `Domain=example.com` shares it with all subdomains, which widens the attack surface.",
            "Prefixes: `__Secure-` needs `Secure`. `__Host-` needs `Secure`, `Path=/` and **no** `Domain`, so a subdomain cannot overwrite it.",
            "`Max-Age` wins over `Expires`. Without either, it's a session cookie (until the browser decides the session ended)."
          ],
          table: {
            title: "SameSite values",
            head: ["Value", "Cross-site link click (GET)", "Cross-site form POST / fetch / iframe", "Use for"],
            rows: [
              ["`Strict`", "Not sent", "Not sent", "Very sensitive actions (banking)"],
              ["`Lax`", "Sent", "Not sent", "Normal login sessions"],
              ["`None; Secure`", "Sent", "Sent", "Embedded widgets, cross-site SSO"]
            ]
          },
          code: {
            title: "Building a hardened Set-Cookie header",
            src: `function serializeCookie(name, value, o = {}) {
  if (name.startsWith('__Host-') && (!o.secure || o.path !== '/' || o.domain)) {
    throw new Error('__Host- cookies need Secure, Path=/ and no Domain');
  }
  if (o.sameSite === 'None' && !o.secure) throw new Error('SameSite=None requires Secure');
  const parts = [\`\${name}=\${encodeURIComponent(value)}\`];
  if (o.maxAge != null) parts.push(\`Max-Age=\${o.maxAge}\`);
  if (o.domain) parts.push(\`Domain=\${o.domain}\`);
  if (o.path) parts.push(\`Path=\${o.path}\`);
  if (o.secure) parts.push('Secure');
  if (o.httpOnly) parts.push('HttpOnly');
  if (o.sameSite) parts.push(\`SameSite=\${o.sameSite}\`);
  return parts.join('; ');
}

console.log(serializeCookie('__Host-sid', 'a1b2 c3', {
  maxAge: 3600, path: '/', secure: true, httpOnly: true, sameSite: 'Lax' }));
for (const bad of [
  ['__Host-sid', { path: '/', secure: true, domain: 'example.com' }],
  ['widget', { sameSite: 'None' }],
]) {
  try { serializeCookie(bad[0], 'x', bad[1]); } catch (e) { console.log('Error:', e.message); }
}`,
            out: `__Host-sid=a1b2%20c3; Max-Age=3600; Path=/; Secure; HttpOnly; SameSite=Lax
Error: __Host- cookies need Secure, Path=/ and no Domain
Error: SameSite=None requires Secure`
          },
          tips: [
            "`SameSite` is about **site**, not origin. A compromised or user-content subdomain (`evil.example.com`) is same-site and bypasses it.",
            "`Path` is not a security boundary; pages on other paths of the same origin can still read the cookie through an iframe.",
            "Cookies set over plain HTTP cannot carry `Secure`, and since Chrome's \"Strict Secure Cookies\" they cannot overwrite an existing Secure cookie."
          ],
          qa: [
            ["Explain HttpOnly, Secure and SameSite.", "**HttpOnly** hides the cookie from JavaScript, so XSS cannot read it. **Secure** sends it only over HTTPS, so it cannot leak on the network. **SameSite** controls whether it is attached to cross-site requests: Strict never, Lax only on top-level GET navigations, None always (and requires Secure). Together they are the baseline for session cookies."],
            ["Difference between `SameSite=Lax` and `Strict`?", "With **Strict**, clicking a link from another site to yours arrives without the cookie, so the user looks logged out on that first page. **Lax** sends the cookie on top-level GET navigations, which keeps that UX but still blocks cross-site POSTs, iframes and fetches. Lax is the usual default; Strict suits high-risk apps or a second \"action\" cookie."],
            ["What does the `__Host-` prefix guarantee?", "The browser only accepts a `__Host-` cookie if it is **Secure**, has **Path=/** and **no Domain**. So it was set by this exact host over HTTPS and cannot be planted or overwritten by a sibling subdomain or a network attacker. It is a cheap win for session and CSRF cookies."]
          ]
        },
        {
          id: "csrf", t: "CSRF: attacks & defences", level: "mid",
          tldr: "CSRF tricks a logged-in browser into sending a state-changing request with its cookies; stop it with SameSite cookies plus a token or origin check that an attacker can't forge.",
          points: [
            "Needs three things: **cookie-based auth** (sent automatically), a **state-changing endpoint**, and **no unpredictable parameter**. A hidden auto-submitting form on evil.com is enough.",
            "**SameSite=Lax/Strict** blocks most cross-site POSTs, but not same-site attackers (subdomains) and not GET endpoints that change state.",
            "**Synchronizer token**: server stores a random token in the session, renders it into forms/meta tag, and checks it on every unsafe request.",
            "**Double-submit cookie**: token in a cookie and in a header/body; server checks they match. Use the **signed** variant (HMAC bound to the session) so a subdomain that can write cookies can't forge it.",
            "**Header checks**: verify `Origin` (or `Sec-Fetch-Site: same-origin`) on unsafe methods. Requiring a custom header (`X-CSRF-Token`) also forces a CORS preflight for cross-origin callers.",
            "Pure bearer-token APIs (token in `Authorization` header, not cookies) are not CSRF-prone, because the browser does not attach the token automatically."
          ],
          table: {
            title: "CSRF defences compared",
            head: ["Defence", "Stateless?", "Weakness"],
            rows: [
              ["SameSite=Lax cookies", "Yes", "Same-site subdomains; GET side-effects; older browsers"],
              ["Synchronizer token", "No (server session)", "Must be sent on every form and AJAX call"],
              ["Signed double-submit", "Yes", "Needs secret; naive (unsigned) version is forgeable via cookie injection"],
              ["Origin / Sec-Fetch-Site check", "Yes", "Some proxies strip headers; treat missing as suspicious"],
              ["Re-auth / CAPTCHA", "—", "Bad UX; only for critical actions"]
            ]
          },
          code: {
            title: "Signed double-submit token (Node)",
            src: `const crypto = require('crypto');
const SECRET = 'server-only-secret';
const sign = (sid, rand) => crypto.createHmac('sha256', SECRET).update(sid + '.' + rand).digest('hex');

function issueToken(sessionId) {
  const rand = crypto.randomBytes(16).toString('hex');
  return rand + '.' + sign(sessionId, rand);   // set as cookie AND return to the SPA
}

function verify(sessionId, cookieToken, headerToken) {
  if (!cookieToken || cookieToken !== headerToken) return false;
  const [rand, mac] = headerToken.split('.');
  const expected = Buffer.from(sign(sessionId, rand), 'hex');
  const given = Buffer.from(mac || '', 'hex');
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}

const t = issueToken('sess-42');
console.log(verify('sess-42', t, t));          // legit SPA request
console.log(verify('sess-42', t, undefined));  // forged form: no header
console.log(verify('sess-99', t, t));          // token from another session
const forged = 'aaaa.' + 'b'.repeat(64);
console.log(verify('sess-42', forged, forged)); // attacker-planted cookie`,
            out: `true
false
false
false`
          },
          tips: [
            "Never change state on GET. `SameSite=Lax` sends cookies on cross-site GET navigations, so `GET /delete?id=1` stays exploitable.",
            "Login CSRF is real: an attacker logs the victim into the **attacker's** account. Protect the login form too.",
            "Any XSS bypasses every CSRF defence, because the script can read the token from the page."
          ],
          qa: [
            ["What is CSRF and why does it work?", "**Cross-site request forgery** makes the victim's browser send a request to a site where they are logged in. It works because browsers **attach cookies automatically** to requests to that site, no matter which page started the request. The attacker cannot read the response, but the side effect (transfer, email change) still happens."],
            ["Is SameSite enough to stop CSRF?", "It is a strong first layer but not complete. It does not stop **same-site** attackers (a compromised subdomain), GET endpoints with side effects, or very old browsers, and Lax-by-default in Chromium has a short window where top-level POSTs still carry fresh cookies. OWASP recommends SameSite **plus** a token or Origin check."],
            ["Difference between CSRF and XSS?", "**XSS** runs attacker code inside your origin, so it can read data and act as the user. **CSRF** only makes the browser send a request; the attacker cannot read the response or the page. XSS defeats CSRF tokens; CSRF defences do nothing against XSS."],
            ["Why should the double-submit token be signed?", "In the naive version the server only checks cookie == header. An attacker who can **write a cookie** for your domain (a sibling subdomain, or an HTTP man-in-the-middle without `__Host-`) can set both to the same value. Signing the token with an HMAC bound to the session means the attacker cannot produce a valid one."]
          ],
          hood: {
            impl: "The browser's cookie jar attaches cookies by **destination** site, not by which page started the request; SameSite adds a check of the initiator.",
            diagram: `  Victim is logged in to bank.com (cookie sid=abc)
  ┌───────────────────────┐   1. visits    ┌──────────────────────────┐
  │ Victim's browser      │──────────────► │ evil.com                 │
  │ cookie jar: bank.com  │◄────────────── │ <form action=            │
  │   sid=abc             │  2. auto-submit│  "https://bank.com/pay"  │
  └──────────┬────────────┘     form       │  method=POST> ... </form>│
             │                             └──────────────────────────┘
             │ 3. POST /pay  Cookie: sid=abc   Origin: https://evil.com
             ▼
  ┌────────────────────────────────────────────────────────────────┐
  │ bank.com: no SameSite + no token check  → payment executed  ✗  │
  │ SameSite=Lax cookie                     → no cookie, 401    ✓  │
  │ CSRF token / Origin check               → 403               ✓  │
  └────────────────────────────────────────────────────────────────┘`,
            points: [
              "Modern browsers also send `Sec-Fetch-Site: cross-site` on step 3, which a server can reject for unsafe methods (Fetch Metadata resource isolation)."
            ]
          }
        },
        {
          id: "token-storage", t: "Token storage & JWT on the frontend", level: "mid",
          tldr: "Prefer HttpOnly cookies or a backend-for-frontend; if a SPA must hold tokens, keep short-lived access tokens in memory, and never trust a JWT you only decoded.",
          points: [
            "`localStorage`/`sessionStorage`: simple and survive reload (session storage per tab), but **any XSS** can read and exfiltrate the token to use from anywhere.",
            "**HttpOnly cookie**: JS cannot read it, sent automatically, so you need **CSRF** defences (SameSite + token). The attacker must act through the victim's open page.",
            "**In-memory** (a JS variable / closure): not persisted, so not readable by later scripts or extensions reading storage. Lost on reload, so refresh silently using an HttpOnly refresh-token cookie.",
            "A **JWT** is `base64url(header).base64url(payload).signature`. It is signed, **not encrypted**. Anyone can read the claims; never put secrets or PII in it.",
            "Frontend may **decode** a JWT to show the user's name or schedule a refresh before `exp`. Only the **server** verifies the signature, `exp`, `aud`, `iss`, and rejects `alg: none`.",
            "Use short-lived access tokens (minutes) and **refresh-token rotation** with reuse detection. Revoke by rotating; JWTs can't be \"logged out\" otherwise until they expire."
          ],
          table: {
            title: "Where to keep auth state",
            head: ["Storage", "XSS can steal it?", "CSRF risk?", "Survives reload?"],
            rows: [
              ["`localStorage`", "Yes, easily", "No", "Yes"],
              ["`sessionStorage`", "Yes", "No", "Per tab only"],
              ["JS memory", "Harder (must hook the running app)", "No", "No"],
              ["HttpOnly cookie", "No (but can be used while page open)", "Yes, needs defence", "Yes"],
              ["BFF session cookie (tokens on server)", "No token in browser at all", "Yes, needs defence", "Yes"]
            ]
          },
          code: {
            title: "Decoding (not verifying) a JWT",
            src: `const b64url = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
const token = [
  b64url({ alg: 'HS256', typ: 'JWT' }),
  b64url({ sub: '42', role: 'user', exp: 1767225600 }),
  'fake-signature',
].join('.');

function decodeJwt(t) {
  const [, payload] = t.split('.');
  return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));  // browser: atob + fix padding
}

const claims = decodeJwt(token);
console.log(claims);
console.log(new Date(claims.exp * 1000).toISOString());
console.log('expired:', Date.parse('2026-12-02T00:00:00Z') / 1000 >= claims.exp);

// Anyone can mint a token with any claims; only the server's signature check stops it.
const forged = [b64url({ alg: 'none' }), b64url({ sub: '42', role: 'admin' }), ''].join('.');
console.log(decodeJwt(forged).role);`,
            out: `{ sub: '42', role: 'user', exp: 1767225600 }
2026-01-01T00:00:00.000Z
expired: true
admin`
          },
          tips: [
            "\"HttpOnly cookies make XSS harmless\" is wrong. They stop **token theft**, not **session riding** while the page is open.",
            "Don't put tokens in URLs (query strings end up in logs, history and `Referer`).",
            "Clear in-memory tokens and call the logout endpoint on sign-out; also handle logout across tabs with `BroadcastChannel` or the `storage` event."
          ],
          qa: [
            ["Where should a SPA store its access token?", "Best: don't hold it at all; use a **BFF** that keeps tokens server-side and gives the browser an HttpOnly, Secure, SameSite session cookie. If the SPA must call APIs directly, keep a **short-lived access token in memory** and get new ones through a refresh flow using an HttpOnly cookie or rotating refresh tokens. Avoid `localStorage` for long-lived tokens because any XSS can steal them."],
            ["localStorage vs cookies for tokens: trade-offs?", "`localStorage` is **XSS-exposed** but CSRF-free, since you attach the token manually. An **HttpOnly cookie** is hidden from JS but **CSRF-exposed**, since the browser attaches it automatically, so pair it with SameSite and a CSRF token. Most security guidance prefers cookies, because CSRF is easier to fully prevent than XSS."],
            ["Can the frontend verify a JWT?", "It can decode it, but **verification on the client is meaningless** for security: the user controls the client and could skip the check. For HS256 you would also have to ship the secret. Use decoded claims only for UI, and let the server verify every request."],
            ["How do you handle JWT logout and revocation?", "JWTs are valid until `exp`, so keep access tokens **short-lived**, delete them client-side on logout, and revoke the **refresh token** on the server. For instant revocation you need server state: a denylist of token IDs (`jti`) or a per-user token version."]
          ]
        },
        {
          id: "oauth-spa", t: "OAuth/OIDC in SPAs: PKCE & the BFF pattern", level: "adv",
          tldr: "SPAs should use the authorization code flow with PKCE (never the implicit flow), and the most secure design is a backend-for-frontend that keeps tokens off the browser.",
          points: [
            "The **implicit flow** (token in the URL fragment) is deprecated by the OAuth 2.0 Security BCP (RFC 9700) and dropped in OAuth 2.1 drafts. Tokens leaked via history, referrers and extensions.",
            "**Authorization code + PKCE**: the app creates a random `code_verifier` (43–128 chars), sends `code_challenge = BASE64URL(SHA256(verifier))` with `code_challenge_method=S256`, then proves possession by sending the verifier when exchanging the code.",
            "PKCE stops **authorization code interception**: a stolen code is useless without the verifier, which never left the app.",
            "Also send `state` (ties the response to this browser, CSRF protection) and, for OIDC, `nonce` (binds the ID token to the request). Register **exact** redirect URIs.",
            "**BFF (backend-for-frontend)**: a same-site backend is the confidential OAuth client. It does the code exchange, stores tokens server-side, and gives the SPA an HttpOnly session cookie. API calls go through the BFF.",
            "The IETF \"OAuth 2.0 for Browser-Based Applications\" draft ranks BFF as the most secure option, then a token-mediating backend, then a pure browser client."
          ],
          table: {
            head: ["Architecture", "Tokens in browser?", "Main risk"],
            rows: [
              ["Implicit flow (legacy)", "Yes, in URL", "Token leakage; no refresh tokens; deprecated"],
              ["Browser-only code + PKCE", "Yes (memory)", "XSS can use or steal tokens"],
              ["Token-mediating backend", "Access token only", "XSS can still use the access token"],
              ["BFF", "No (session cookie)", "CSRF on the BFF (use SameSite + tokens); XSS can still ride the session"]
            ]
          },
          code: [
            {
              title: "PKCE challenge (RFC 7636 test vector)",
              src: `const crypto = require('crypto');

const verifier = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';   // example from RFC 7636
const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
console.log(challenge);

const fresh = crypto.randomBytes(32).toString('base64url');   // what a real client does
console.log(fresh.length, /^[A-Za-z0-9_-]+$/.test(fresh));`,
              out: `E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM
43 true`
            },
            {
              title: "Same thing in the browser with Web Crypto (illustrative)",
              src: `const b64url = (bytes) => btoa(String.fromCharCode(...bytes))
  .replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '');

const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
const challenge = b64url(new Uint8Array(digest));
sessionStorage.setItem('pkce_verifier', verifier);

location.assign('https://idp.example.com/authorize?' + new URLSearchParams({
  response_type: 'code', client_id: 'spa', redirect_uri: 'https://app.example.com/cb',
  scope: 'openid profile', state: crypto.randomUUID(),
  code_challenge: challenge, code_challenge_method: 'S256',
}));`
            }
          ],
          tips: [
            "Use `S256`, not `plain`, for `code_challenge_method`.",
            "Validate `state` on the callback before exchanging the code, and remove the `code` from the URL with `history.replaceState`.",
            "Store refresh tokens only if the IdP rotates them and detects reuse; otherwise use the BFF."
          ],
          qa: [
            ["Why is the implicit flow no longer recommended for SPAs?", "It returns the **access token in the URL fragment**, where it can leak through browser history, logs, referrers and malicious extensions, and there is no way to bind the token to the client. Since browsers support CORS for the token endpoint, SPAs can use the **authorization code flow with PKCE** instead, which RFC 9700 recommends."],
            ["Explain PKCE.", "**Proof Key for Code Exchange**. Before redirecting, the client makes a random **code_verifier** and sends only its SHA-256 hash, the **code_challenge**. When exchanging the authorization code for tokens, it sends the verifier. The server hashes it and compares. Someone who steals the code cannot redeem it without the verifier."],
            ["What is the BFF pattern and why use it?", "A **backend-for-frontend** is a small server on your own site that acts as the OAuth **confidential client**. It handles login, stores access and refresh tokens server-side and issues an **HttpOnly, Secure, SameSite** session cookie to the SPA. The browser never holds tokens, so XSS cannot steal them, and the client can use a secret. The cost is an extra hop and CSRF protection on the BFF."],
            ["`state` vs `nonce` vs PKCE: what does each protect?", "`state` links the callback to the request that **this browser** started, preventing login CSRF. OIDC `nonce` is echoed inside the **ID token** and stops token replay. **PKCE** binds the authorization code to the client that requested it, stopping code interception and injection. Modern guidance uses PKCE always, plus state or nonce."]
          ],
          hood: {
            impl: "In a BFF setup the OAuth dance happens between the BFF and the IdP; the browser only carries a session cookie.",
            diagram: `Browser (SPA)            BFF (same-site)              IdP / API
     │ 1. GET /login         │                            │
     ├──────────────────────►│ 2. redirect to /authorize  │
     │◄──────────────────────┤    + code_challenge, state │
     │ 3. user logs in at IdP, returns with ?code=…       │
     ├──────────────────────►│ 4. POST /token             │
     │                       │    code + code_verifier    │
     │                       ├───────────────────────────►│
     │                       │◄───────────────────────────┤
     │                       │    access + refresh token  │
     │ 5. Set-Cookie:        │    (kept server-side)      │
     │◄──────────────────────┤                            │
     │  __Host-sid; HttpOnly; Secure; SameSite=Lax        │
     │ 6. GET /api/orders    │ 7. Authorization: Bearer AT│
     ├──────────────────────►├───────────────────────────►│
     ▼                       ▼                            ▼`,
            points: [
              "The BFF refreshes tokens itself, so the SPA never sees refresh tokens.",
              "Because the BFF is same-site with the SPA, SameSite cookies work and no third-party cookie support is needed."
            ]
          }
        }
      ]
    },
    {
      g: "Transport, framing & headers",
      items: [
        {
          id: "clickjacking", t: "Clickjacking: frame-ancestors & X-Frame-Options", level: "basic",
          tldr: "Clickjacking hides your page in a transparent iframe so users click buttons they can't see; forbid framing with CSP frame-ancestors.",
          points: [
            "The attacker loads your page in an invisible `<iframe>` over a decoy (\"Click to win\"). The user's click lands on your real \"Delete account\" or \"Allow\" button, with their cookies.",
            "**CSP `frame-ancestors`** is the modern control: `'none'` (never frame), `'self'`, or a list of origins. It overrides `X-Frame-Options` in browsers that support both.",
            "**`X-Frame-Options`**: `DENY` or `SAMEORIGIN`. `ALLOW-FROM` is obsolete and ignored by modern browsers. Send it too for old browsers.",
            "JavaScript **frame-busting** (`if (top !== self) top.location = self.location`) is unreliable; the attacker can use `sandbox` on the iframe to block it.",
            "`SameSite=Lax/Strict` cookies help too: a cross-site iframe does not get them, so the framed page appears logged out.",
            "Variants: cursor-jacking, drag-and-drop, and double-click jacking. Sensitive actions can add confirmation steps."
          ],
          table: {
            head: ["Header", "Values", "Notes"],
            rows: [
              ["`Content-Security-Policy: frame-ancestors`", "`'none'`, `'self'`, origins", "Preferred; supports multiple origins; header only"],
              ["`X-Frame-Options`", "`DENY`, `SAMEORIGIN`", "Legacy fallback; one value only"],
              ["JS frame-buster", "—", "Bypassable; do not rely on it"]
            ]
          },
          code: {
            title: "Headers for a page that must never be framed",
            lang: "text",
            src: `Content-Security-Policy: frame-ancestors 'none'
X-Frame-Options: DENY

# A page meant to be embedded only by your own portal:
Content-Security-Policy: frame-ancestors 'self' https://portal.example.com`
          },
          tips: [
            "`frame-ancestors` in a `<meta>` CSP is ignored. It must be an HTTP header.",
            "Apply the header to every HTML response, including error pages and login pages, not just the home page."
          ],
          qa: [
            ["What is clickjacking and how do you prevent it?", "**Clickjacking** (UI redressing) frames your site invisibly over a decoy page so the user unknowingly clicks your buttons. Prevent it by forbidding framing: `Content-Security-Policy: frame-ancestors 'none'` (or a list of trusted origins) and `X-Frame-Options: DENY` for legacy browsers. SameSite cookies add a second layer."],
            ["`X-Frame-Options` vs `frame-ancestors`?", "`X-Frame-Options` is the older header with only `DENY` and `SAMEORIGIN`. **`frame-ancestors`** is the CSP directive: it supports several origins and wildcards, and modern browsers give it precedence. Send both for wide coverage."],
            ["Why not just use JavaScript frame-busting?", "The framing page controls the iframe. With `sandbox` it can disable scripts or top navigation, and older tricks like `onbeforeunload` could cancel the bust. Only a **response header** is enforced by the browser before the page renders."]
          ]
        },
        {
          id: "https-hsts", t: "HTTPS, HSTS & mixed content", level: "basic",
          tldr: "Serve everything over HTTPS, use HSTS so browsers never try HTTP again, and remove mixed content.",
          points: [
            "**TLS** gives confidentiality, integrity and server authentication (certificate chain to a trusted CA). Without it, anyone on the network can read or modify pages and cookies.",
            "**HSTS**: `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`. After seeing it over HTTPS, the browser upgrades every `http://` request to HTTPS and blocks click-through on certificate errors.",
            "HSTS is ignored if sent over plain HTTP. The very first visit is still exposed (SSL stripping), which the **preload list** fixes: browsers ship a built-in list of HSTS domains.",
            "Preload requirements (hstspreload.org): valid cert, redirect HTTP→HTTPS, `max-age` of at least one year, `includeSubDomains` and `preload`. Removal is slow, so be sure all subdomains support HTTPS.",
            "**Mixed content**: an HTTPS page loading HTTP subresources. **Active** content (scripts, iframes, fetch, CSS) is blocked. **Passive** content (images, audio, video) is auto-upgraded to HTTPS by modern browsers and blocked if that fails.",
            "`upgrade-insecure-requests` (CSP) rewrites a site's own `http://` URLs to HTTPS; useful when migrating legacy content."
          ],
          code: {
            title: "Redirect then pin to HTTPS (Express, illustrative)",
            src: `app.use((req, res, next) => {
  if (req.secure) return next();
  res.redirect(301, 'https://' + req.headers.host + req.originalUrl);
});
app.use((req, res, next) => {
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  next();
});`
          },
          tips: [
            "Roll out HSTS with a small `max-age` (minutes), then increase. A mistake with `includeSubDomains` can make internal HTTP-only subdomains unreachable for a year.",
            "Behind a load balancer `req.secure` depends on `X-Forwarded-Proto`; configure `trust proxy` or the redirect will loop.",
            "Use protocol-relative or relative URLs carefully; prefer explicit `https://`."
          ],
          qa: [
            ["What is HSTS and what attack does it stop?", "**HTTP Strict Transport Security** tells the browser to use only HTTPS for this host for `max-age` seconds. It stops **SSL stripping**, where a network attacker intercepts the first plain-HTTP request and keeps the user on HTTP. It also stops users from clicking through certificate warnings."],
            ["What is HSTS preloading?", "Browsers ship a hard-coded list of domains that are HSTS-only, so even the **first** visit uses HTTPS. You submit your domain after meeting the requirements (one-year max-age, includeSubDomains, preload token). It is hard to undo, so it is a deliberate decision."],
            ["What is mixed content and how do browsers handle it?", "An HTTPS page that loads resources over HTTP. **Active** mixed content such as scripts, iframes and XHR is **blocked**, because it could take over the page. **Passive** content such as images is upgraded to HTTPS by modern browsers and blocked if that fails. Fix it by using HTTPS URLs or `upgrade-insecure-requests`."]
          ]
        },
        {
          id: "security-headers", t: "Security headers checklist", level: "mid",
          tldr: "A handful of response headers turn on browser protections; know what each does and which legacy ones to drop.",
          points: [
            "Core set for HTML responses: **CSP**, **HSTS**, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `frame-ancestors`/`X-Frame-Options`, `Permissions-Policy`.",
            "**Cross-origin isolation**: `Cross-Origin-Opener-Policy: same-origin` puts the page in its own browsing context group (no `window.opener` access from popups). With `Cross-Origin-Embedder-Policy: require-corp` you get `crossOriginIsolated` and `SharedArrayBuffer`.",
            "`Cross-Origin-Resource-Policy: same-origin` (CORP) stops other sites from embedding your resources, which defends against Spectre-style side channels.",
            "**Fetch metadata** request headers (`Sec-Fetch-Site`, `-Mode`, `-Dest`) let the server reject unexpected cross-site requests.",
            "Legacy: `X-XSS-Protection` is deprecated; modern browsers removed the filter. Omit it or set `0`. Remove `X-Powered-By` and detailed `Server` headers.",
            "Use `Cache-Control: no-store` on pages with sensitive personal data so shared caches and back/forward cache don't keep them."
          ],
          table: {
            title: "Header reference",
            head: ["Header", "Recommended value", "Protects against"],
            rows: [
              ["`Content-Security-Policy`", "Strict nonce/hash policy", "XSS, injection, framing"],
              ["`Strict-Transport-Security`", "`max-age=31536000; includeSubDomains`", "SSL stripping, downgrade"],
              ["`X-Content-Type-Options`", "`nosniff`", "MIME sniffing a file into script/HTML"],
              ["`Referrer-Policy`", "`strict-origin-when-cross-origin` or stricter", "Leaking paths and tokens in Referer"],
              ["`X-Frame-Options`", "`DENY`", "Clickjacking (legacy browsers)"],
              ["`Permissions-Policy`", "`camera=(), microphone=(), geolocation=()`", "Abuse of powerful features by embedded content"],
              ["`Cross-Origin-Opener-Policy`", "`same-origin`", "Cross-window attacks, XS-Leaks"],
              ["`Cross-Origin-Resource-Policy`", "`same-origin` / `same-site`", "Cross-site embedding of your resources"],
              ["`X-XSS-Protection`", "omit or `0`", "Nothing today; old filter caused bugs"]
            ]
          },
          code: {
            title: "Setting headers with helmet (Express, illustrative)",
            src: `const helmet = require('helmet');

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      scriptSrc: [(req, res) => \`'nonce-\${res.locals.nonce}'\`, "'strict-dynamic'"],
      objectSrc: ["'none'"],
      baseUri: ["'none'"],
      frameAncestors: ["'none'"],
    },
  },
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
}));
app.disable('x-powered-by');`
          },
          tips: [
            "`noopener` is the default for `target=\"_blank\"` links in modern browsers, but set `rel=\"noopener noreferrer\"` for `window.open` and older browsers to prevent reverse tabnabbing.",
            "Check headers with browser DevTools or an online scanner, and test every route type (HTML, API JSON, static files, errors)."
          ],
          qa: [
            ["Which security headers would you set on a new web app?", "**CSP** (strict, with nonces), **HSTS**, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `frame-ancestors 'none'` plus `X-Frame-Options: DENY`, and a restrictive **Permissions-Policy**. Add COOP/CORP where possible, set `no-store` on sensitive pages, and remove `X-Powered-By`."],
            ["What does `X-Content-Type-Options: nosniff` do?", "It stops the browser from **guessing** a response's type. Without it, an uploaded file served as `text/plain` might be sniffed and executed as script or HTML. With `nosniff`, scripts and styles are blocked unless their `Content-Type` matches."],
            ["What are COOP and COEP for?", "**COOP** (`same-origin`) separates your window from cross-origin popups and openers, which blocks some cross-window attacks and leaks. **COEP** (`require-corp`) only lets you load cross-origin resources that opt in with CORP or CORS. Together they make the page **cross-origin isolated**, which is required for `SharedArrayBuffer` and high-resolution timers."],
            ["Is `X-XSS-Protection` still useful?", "No. The browser XSS auditors it controlled were removed (Chrome) or never existed (Firefox), and the filter itself could be abused to cause information leaks. Current advice is to **omit it or set it to 0** and rely on CSP."]
          ]
        }
      ]
    },
    {
      g: "Supply chain & JavaScript-specific bugs",
      items: [
        {
          id: "sri-supply-chain", t: "SRI, third-party scripts & npm supply chain", level: "mid",
          tldr: "Every third-party script runs with your origin's full power, so pin it with SRI or self-host it, and control your npm dependencies with lockfiles and audits.",
          points: [
            "**Subresource Integrity**: `<script src=... integrity=\"sha384-...\" crossorigin=\"anonymous\">`. If the downloaded file's hash differs, the browser refuses to run it. Works for scripts and stylesheets.",
            "SRI needs a **fixed** file version. It cannot protect \"evergreen\" scripts that change (many analytics/tag-manager loaders); for those, limit with CSP or isolate in a sandboxed iframe.",
            "Real incidents: the `event-stream` npm package was backdoored (2018), and the `polyfill.io` CDN domain changed owners and served malicious code (2024). Both bypassed source review.",
            "**Lockfiles** (`package-lock.json`, `pnpm-lock.yaml`, `yarn.lock`) pin exact versions and integrity hashes. In CI use `npm ci`, which installs exactly the lockfile and fails if it disagrees with `package.json`.",
            "`npm audit` reports known vulnerabilities; `npm audit fix` upgrades within semver ranges. `npm audit signatures` checks registry signatures and provenance attestations.",
            "Reduce risk: fewer dependencies, Dependabot/Renovate with review, `--ignore-scripts` for install scripts, watch for **typosquatting** and **dependency confusion** (scope private packages, configure the registry)."
          ],
          table: {
            head: ["Risk", "Example", "Control"],
            rows: [
              ["CDN file changed", "Compromised CDN / domain takeover", "SRI, self-hosting"],
              ["Malicious package version", "Hijacked maintainer account", "Lockfile, `npm ci`, delayed upgrades, review diffs"],
              ["Install-time scripts", "`postinstall` stealing env secrets", "`--ignore-scripts`, CI with no secrets during install"],
              ["Typosquatting", "`reacct` instead of `react`", "Review new deps, allowlists"],
              ["Dependency confusion", "Public pkg with your private name", "Scoped packages, registry config"],
              ["Known CVE in a dep", "Old lodash with prototype pollution", "`npm audit`, update policy"]
            ]
          },
          code: [
            {
              title: "Generating and checking an SRI hash (Node)",
              src: `const crypto = require('crypto');
const sri = (content) => 'sha384-' + crypto.createHash('sha384').update(content).digest('base64');

const lib = "console.log('hello from cdn');\\n";
const integrity = sri(lib);
console.log(\`<script src="https://cdn.example.com/lib@1.2.3.js" integrity="\${integrity}" crossorigin="anonymous"></script>\`);

const tampered = lib.replace('hello', 'pwned');
console.log('tampered file accepted?', sri(tampered) === integrity);`,
              out: `<script src="https://cdn.example.com/lib@1.2.3.js" integrity="sha384-4vo09bVfjB/oXKXEnHmYiVlslwIt5wvIerAoApi4F/O2CBa7zt8zi2z48svwzPhA" crossorigin="anonymous"></script>
tampered file accepted? false`
            },
            {
              title: "Supply-chain hygiene in CI",
              lang: "bash",
              src: `npm ci --ignore-scripts          # exact lockfile, no install hooks
npm audit --audit-level=high     # fail the build on high/critical advisories
npm audit signatures             # verify registry signatures / provenance
npm ls some-package              # why is this transitive dep here?
# compute SRI for a file you host on a CDN:
openssl dgst -sha384 -binary lib.js | openssl base64 -A`
            }
          ],
          tips: [
            "Without `crossorigin=\"anonymous\"` a cross-origin SRI check cannot run (the response is opaque), so the script is blocked.",
            "`npm audit` only knows **published advisories**. A freshly hijacked package will pass it; that is why lockfiles and slow, reviewed upgrades matter.",
            "Don't commit `.npmrc` tokens; use CI secrets with least privilege."
          ],
          qa: [
            ["What is Subresource Integrity?", "**SRI** is an `integrity` attribute with a hash of the expected file. The browser hashes what it downloads and refuses to run or apply it on mismatch. It protects you when a CDN or third-party host is compromised, but only for versioned, unchanging files."],
            ["How do you secure third-party scripts like analytics or chat widgets?", "Load as few as possible. Prefer **self-hosting** a pinned version with SRI. Restrict them with CSP and avoid giving them access to sensitive pages (checkout, account). For widgets, isolate them in a **sandboxed iframe** on another origin and talk via `postMessage`. Review what data they collect."],
            ["What is the purpose of a lockfile and `npm ci`?", "A **lockfile** records the exact resolved version and integrity hash of every direct and transitive dependency, so every install is reproducible. `npm ci` installs **exactly** that tree, deletes `node_modules` first, and fails if the lockfile and `package.json` disagree. That prevents a new malicious patch version from silently sneaking into a build."],
            ["Scenario: a popular dependency is reported compromised. What do you do?", "Check if you use it and which versions (`npm ls`, lockfile). Pin to a known-good version and redeploy. Assume secrets available at install or build time are leaked: **rotate them**. Check logs for suspicious network calls, and add `--ignore-scripts` and audit gates to CI to reduce the blast radius next time."]
          ]
        },
        {
          id: "open-redirect", t: "Open redirects", level: "mid",
          tldr: "An open redirect lets attackers use your trusted domain to bounce users to a phishing site or leak OAuth codes; allow only relative paths or allowlisted origins.",
          points: [
            "Pattern: `https://app.example.com/login?next=https://evil.io`. The link looks trustworthy, but after login the user lands on the attacker's site.",
            "Worse in OAuth: if a redirect URI or post-login redirect can be pointed elsewhere, **authorization codes or tokens** can leak to the attacker.",
            "Naive checks fail: `next.startsWith('/')` allows `//evil.io` (protocol-relative) and `/\\evil.io` (browsers treat `\\` as `/`). `includes('example.com')` allows `example.com.evil.io`.",
            "Correct approach: parse with `new URL(next, ownOrigin)`, require the resulting **origin** to equal yours (or be in an allowlist), and redirect using the parsed path.",
            "Even better: don't accept URLs at all. Store the return path server-side, or accept an **ID** that maps to a known route.",
            "Client-side redirects (`location.href = params.get('next')`) can also be DOM XSS via `javascript:` URLs."
          ],
          code: {
            title: "Validating a post-login redirect",
            src: `const OWN = 'https://app.example.com';

function safeRedirect(next, fallback = '/') {
  if (typeof next !== 'string' || !next.startsWith('/')) return fallback;
  try {
    const u = new URL(next, OWN);
    return u.origin === OWN ? u.pathname + u.search + u.hash : fallback;
  } catch {
    return fallback;
  }
}

for (const next of [
  '/dashboard?tab=2#top',
  'https://evil.io/login',
  '//evil.io',
  '/\\\\evil.io',
  'javascript:alert(1)',
  '/%2F%2Fevil.io',
]) console.log(JSON.stringify(next).padEnd(26), '->', safeRedirect(next));`,
            out: `"/dashboard?tab=2#top"     -> /dashboard?tab=2#top
"https://evil.io/login"    -> /
"//evil.io"                -> /
"/\\\\evil.io"               -> /
"javascript:alert(1)"      -> /
"/%2F%2Fevil.io"           -> /%2F%2Fevil.io`
          },
          tips: [
            "Validate on the **server** for server redirects and on the client for `location` assignments; both can be vulnerable.",
            "If you must allow other domains, compare against an exact set of origins, never a suffix or regex."
          ],
          qa: [
            ["What is an open redirect and why does it matter?", "An endpoint that redirects to a **user-supplied URL** without checking it. Attackers use your trusted domain in phishing links, bypass URL allowlists in other systems, and in OAuth flows can steal **authorization codes or tokens** by redirecting them to their own server."],
            ["Why is `next.startsWith('/')` not enough?", "`//evil.io` is a **protocol-relative URL** that goes to another host, and browsers normalize `/\\evil.io` the same way. Encoded and whitespace variants exist too. You need to **parse** the URL relative to your origin and compare the resulting origin."],
            ["How would you design a safe \"return to\" feature?", "Prefer storing the intended path in the **server session** before login, or pass a short **ID** that maps to known routes. If you accept a URL, parse it against your origin, require an exact origin match, and rebuild the redirect from `pathname + search + hash`."]
          ]
        },
        {
          id: "prototype-pollution", t: "Prototype pollution", level: "adv",
          tldr: "Prototype pollution is when attacker-controlled keys like __proto__ make a merge or set function write to Object.prototype, changing the behaviour of every object.",
          points: [
            "Unsafe recursive **merge**, **clone**, **set-by-path** (`set(obj, 'a.b.c', v)`) and query-string parsers that follow `__proto__`, `constructor` or `prototype` keys can write to `Object.prototype`.",
            "`JSON.parse('{\"__proto__\": {...}}')` creates an **own** property named `__proto__`. A later naive merge then does `target['__proto__']`, which is the real prototype.",
            "Impact: auth bypass (`if (user.isAdmin)`), changed options (`{}.shell`), DoS, and on the client **DOM XSS through script gadgets** (libraries reading a missing option like `options.innerHTML`).",
            "Defences: skip dangerous keys, use `Object.create(null)` or `Map` for dictionaries, check `Object.hasOwn`, validate input with a schema, and keep libraries (lodash, minimist, etc.) updated.",
            "Hardening: `Object.freeze(Object.prototype)` at startup (can break some libraries), and Node's `--disable-proto=delete` flag removes the `__proto__` accessor.",
            "Related: never use user input as a property name for method calls (`obj[userKey]()`)."
          ],
          code: {
            title: "Polluting Object.prototype and the fix",
            src: `function naiveMerge(target, src) {
  for (const key in src) {
    if (typeof src[key] === 'object' && src[key] !== null) {
      if (!target[key]) target[key] = {};
      naiveMerge(target[key], src[key]);
    } else {
      target[key] = src[key];
    }
  }
  return target;
}

const payload = JSON.parse('{"theme":"dark","__proto__":{"isAdmin":true}}');
naiveMerge({}, payload);
const user = { name: 'eve' };
console.log('polluted:', user.isAdmin, Object.hasOwn(user, 'isAdmin'));
delete Object.prototype.isAdmin;   // clean up for the demo

const BLOCKED = new Set(['__proto__', 'constructor', 'prototype']);
function safeMerge(target, src) {
  for (const key of Object.keys(src)) {
    if (BLOCKED.has(key)) continue;
    const v = src[key];
    if (typeof v === 'object' && v !== null) {
      if (!Object.hasOwn(target, key)) target[key] = {};
      safeMerge(target[key], v);
    } else {
      target[key] = v;
    }
  }
  return target;
}
console.log(safeMerge({}, payload), ({}).isAdmin);

const dict = Object.create(null);   // no prototype at all
dict['__proto__'] = 'just a key';
console.log(Object.getPrototypeOf(dict), Object.keys(dict));`,
            out: `polluted: true false
{ theme: 'dark' } undefined
null [ '__proto__' ]`
          },
          tips: [
            "`structuredClone` and `JSON.parse` alone do not pollute; the bug is in the code that **walks keys and assigns** them afterwards.",
            "`Object.assign({}, payload)` and spread copy an own `__proto__` key by **setting** `__proto__`, which only changes that new object's prototype, not the global one. Still not what you want."
          ],
          qa: [
            ["What is prototype pollution?", "A vulnerability where attacker-controlled input causes code to **write properties onto `Object.prototype`** (or another shared prototype), usually through a `__proto__` or `constructor.prototype` key in a recursive merge or path setter. Every object then inherits the injected property, which can flip security checks or trigger gadgets."],
            ["How do you prevent it?", "Reject `__proto__`, `constructor` and `prototype` keys in merge/set helpers, iterate only **own** keys, use `Object.create(null)` or `Map` for key-value data, validate JSON with a schema, and keep dependencies patched. Freezing `Object.prototype` is a strong but potentially breaking hardening step."],
            ["How can prototype pollution lead to XSS in the browser?", "Client code often reads optional config like `options.html` or `config.scriptUrl`. If an attacker pollutes `Object.prototype.html` through a URL query or hash parser, every object without its own `html` now has the attacker's value, and a library may pass it to `innerHTML` or a script `src`. These are called **script gadgets**."]
          ],
          hood: {
            impl: "Property reads walk the prototype chain, so a property added to `Object.prototype` appears on every ordinary object that lacks its own value.",
            diagram: `naiveMerge(target, { "__proto__": { isAdmin: true } })
   key = '__proto__'
   target['__proto__']  ──►  Object.prototype
                             ┌──────────────────────────┐
                             │ toString, hasOwnProperty │
                             │ isAdmin: true  ◄── added │
                             └────────────▲─────────────┘
                                          │ [[Prototype]]
                             ┌────────────┴─────────────┐
                             │ user = { name: 'eve' }   │
                             └──────────────────────────┘
   user.isAdmin → not own → walk the chain → true`,
            points: [
              "The `__proto__` accessor lives on `Object.prototype`; objects from `Object.create(null)` don't have it, so the key is just a normal string there."
            ]
          }
        }
      ]
    },
    {
      g: "The big picture",
      items: [
        {
          id: "owasp-top10", t: "OWASP Top 10 mapped to the frontend", level: "basic",
          tldr: "The OWASP Top 10 is the industry list of the most critical web app risks; know the 2021 list, the 2025 update, and where the frontend fits.",
          points: [
            "**2021**: A01 Broken Access Control, A02 Cryptographic Failures, A03 Injection (XSS joined it), A04 Insecure Design, A05 Security Misconfiguration, A06 Vulnerable and Outdated Components, A07 Identification and Authentication Failures, A08 Software and Data Integrity Failures, A09 Security Logging and Monitoring Failures, A10 SSRF.",
            "**2025** (released by OWASP): Broken Access Control stays #1 and absorbs SSRF; Security Misconfiguration rises to #2; **Software Supply Chain Failures** (#3) expands \"Vulnerable and Outdated Components\"; **Mishandling of Exceptional Conditions** is new at #10.",
            "The frontend is **never** an access-control boundary. Hiding a button is UX; the server must check permissions on every request.",
            "Most frontend-owned risks: XSS (Injection), misconfigured headers/CORS (Misconfiguration), npm and CDN dependencies (Supply Chain), token handling (Authentication), missing SRI (Integrity).",
            "Use it as a checklist in design reviews, alongside the OWASP ASVS for detailed requirements and the OWASP Cheat Sheet Series for fixes."
          ],
          table: {
            title: "2021 → 2025 and a frontend example",
            head: ["2021", "2025", "Frontend example"],
            rows: [
              ["A01 Broken Access Control", "A01 Broken Access Control", "Admin route hidden in UI but API not checked; IDOR via `/orders/123`"],
              ["A02 Cryptographic Failures", "A04 Cryptographic Failures", "No HTTPS/HSTS; tokens in URLs; secrets in the JS bundle"],
              ["A03 Injection", "A05 Injection", "XSS via `innerHTML` or `dangerouslySetInnerHTML`"],
              ["A04 Insecure Design", "A06 Insecure Design", "Trusting client-side validation or prices"],
              ["A05 Security Misconfiguration", "A02 Security Misconfiguration", "`Access-Control-Allow-Origin` reflection, no CSP, source maps with secrets"],
              ["A06 Vulnerable & Outdated Components", "A03 Software Supply Chain Failures", "Compromised npm package or CDN script"],
              ["A07 Identification & Authentication Failures", "A07 Authentication Failures", "Long-lived tokens in `localStorage`, no MFA, weak session handling"],
              ["A08 Software & Data Integrity Failures", "A08 Software or Data Integrity Failures", "Third-party script without SRI; unsigned auto-updates"],
              ["A09 Security Logging & Monitoring Failures", "A09 Security Logging & Alerting Failures", "No CSP violation reports or client error monitoring"],
              ["A10 Server-Side Request Forgery", "Merged into A01", "\"Preview this URL\" feature fetching internal IPs"],
              ["—", "A10 Mishandling of Exceptional Conditions", "Failing open on errors; stack traces shown to users"]
            ]
          },
          tips: [
            "Anything shipped to the browser is public: API keys in the bundle, feature flags, hidden routes and source maps. Only ship **publishable** keys.",
            "Interviewers like \"which of these does the frontend own?\" Name concrete controls, not just categories."
          ],
          qa: [
            ["What is the OWASP Top 10 and what is #1?", "It is OWASP's awareness list of the **most critical web application security risks**, updated every few years from industry data and a community survey. In both 2021 and 2025, **Broken Access Control** is #1: users can act outside their permissions, for example by changing an ID in the URL."],
            ["What changed in the OWASP Top 10:2025?", "Broken Access Control stays first and now includes **SSRF**. **Security Misconfiguration** moved up to #2. **Software Supply Chain Failures** is a new, broader #3 that replaces Vulnerable and Outdated Components. **Mishandling of Exceptional Conditions** is new at #10, and Cryptographic Failures, Injection and Insecure Design each moved down two places."],
            ["Which OWASP risks are most relevant to a frontend engineer?", "**Injection** (XSS), **Security Misconfiguration** (CSP, CORS, headers), **Supply Chain** (npm, CDNs), **Authentication** (token storage, session handling) and **Integrity** (SRI, build pipeline). And understanding that **Broken Access Control** cannot be fixed in the UI."],
            ["Can you enforce authorization in the frontend?", "No. The client is fully controlled by the user: they can edit JS, call the API with curl, or change requests in DevTools. The frontend only **reflects** permissions for UX. Every API endpoint must check authentication and authorization on the server."]
          ]
        }
      ]
    }
  ]
});
