/* Dev Recall — Backend & HTTP Fundamentals interview cheat sheet.
   Sources consulted: MDN Web Docs (HTTP methods, status codes, caching, CORS, cookies, HTTP/2 and HTTP/3),
   RFC 9110 (HTTP Semantics), RFC 9111 (HTTP Caching), RFC 9112/9113/9114 (HTTP/1.1, /2, /3), RFC 6585 (429),
   the IETF Idempotency-Key and RateLimit header drafts, Stripe API docs (idempotent requests), the AWS
   Architecture Blog (exponential backoff and jitter), Martin Fowler (CircuitBreaker, Microservices),
   12factor.net, roadmap.sh backend roadmap, and common question lists (GeeksforGeeks, InterviewBit).
   Written in our own words. Every snippet with `out` is executed by tools/check.mjs and must print
   exactly that output. */
DR.register({
  id: "backend-fundamentals",
  module: "backend",
  title: "Backend & HTTP Fundamentals",
  sub: "HTTP, caching, load balancing, rate limiting, resilience and service design",
  lang: "text",
  intro: "This is the language-agnostic core of every backend interview. Interviewers check that you **understand HTTP properly** (methods, status codes, headers, caching, cookies), know what sits between the client and your code (DNS, TLS, CDN, load balancer, reverse proxy), and can **keep a service healthy under load and failure** (rate limiting, idempotency, retries, timeouts, circuit breakers). Read the 15-minute revision first, then work through the groups in order and answer the Q&As out loud.",
  quick: [
    "HTTP is a **stateless request/response** protocol. A request is a start line (`METHOD target version`), headers, a blank line and an optional body. A response has a status line, headers and a body.",
    "**Safe** methods do not change server state (`GET HEAD OPTIONS TRACE`). **Idempotent** = repeating the request has the same effect as doing it once: safe methods plus `PUT` and `DELETE`. `POST` and `PATCH` are neither by default.",
    "Status classes: 1xx info, 2xx success, 3xx redirect, 4xx client error, 5xx server error. Know `200 201 204 301 302 304 307 308 400 401 403 404 409 422 429 500 502 503 504`.",
    "`401` = not authenticated (who are you?). `403` = authenticated but not allowed. `502` = bad answer from upstream. `504` = upstream too slow. `503` = overloaded or down, often with `Retry-After`.",
    "Content negotiation: client sends `Accept`, `Accept-Encoding`, `Accept-Language`; server answers with `Content-Type`, `Content-Encoding` and `Vary` so caches key on those headers.",
    "**CORS** is enforced by the browser, not the server. Non-simple requests get an `OPTIONS` **preflight**; `Access-Control-Allow-Origin: *` cannot be used with credentials.",
    "HTTP/1.1 = text, one request at a time per connection, keep-alive by default. HTTP/2 = binary frames, **multiplexed streams** on one TCP connection, HPACK. HTTP/3 = HTTP over **QUIC (UDP)**, no TCP head-of-line blocking, built-in TLS 1.3.",
    "Cookies carry state over a stateless protocol. Session cookies should be `HttpOnly; Secure; SameSite=Lax` (or `Strict`). Server sessions = id in cookie, data on server; tokens (JWT) = data in the token.",
    "`Cache-Control: no-cache` means **store but revalidate**; `no-store` means never store. `max-age` for browsers, `s-maxage` for shared caches. `ETag` + `If-None-Match` gives `304 Not Modified`.",
    "A **reverse proxy** sits in front of servers (TLS termination, caching, compression, routing). A **CDN** is a geo-distributed reverse-proxy cache. A **load balancer** spreads traffic across healthy instances.",
    "**L4** load balancers route by IP/port (fast, content-blind). **L7** load balancers read HTTP (path, host, header and cookie routing). Algorithms: round robin, weighted, least connections, IP hash, consistent hashing.",
    "Rate limiting: **token bucket** allows bursts up to capacity, **leaky bucket** smooths output to a fixed rate, **fixed window** is simple but bursts at edges, **sliding window** fixes that. Reply `429` + `Retry-After`.",
    "**Idempotency keys** make `POST` safe to retry: the server stores key → result and replays the result for duplicates. Retry only idempotent work, with **exponential backoff + jitter** and a retry budget.",
    "Every remote call needs a **timeout**. A **circuit breaker** (closed → open → half-open) stops calling a failing dependency so failures do not cascade.",
    "Monolith first for small teams; microservices buy independent deploys and scaling at the cost of network calls, distributed data and ops. Use **queues** for slow or spiky work and return `202 Accepted`.",
    "12-factor highlights: config in **env vars**, **stateless processes**, backing services as attached resources, logs to stdout, fast startup and graceful shutdown, dev/prod parity."
  ],
  groups: [
    {
      g: "HTTP Foundations",
      items: [
        {
          id: "client-server", t: "Client–server model & the web stack", level: "basic",
          tldr: "Clients send requests, servers own the data and logic and send responses, all over TCP/IP (or QUIC) with HTTP on top.",
          points: [
            "**Client–server**: the client (browser, mobile app, another service) starts every exchange; the server listens on a port and answers. The server never pushes on plain HTTP unless the client opened a channel (SSE, WebSocket).",
            "Layers you should name: **DNS** (name → IP), **TCP** or **QUIC** (reliable transport), **TLS** (encryption and server identity), **HTTP** (request/response semantics).",
            "A **backend** usually means: an HTTP layer (routing, validation, auth), business logic, and data access (database, cache, queue, other services).",
            "Servers are **concurrent**: thread-per-request (classic Java/Spring MVC), an event loop with non-blocking I/O (Node.js), or async workers (Python ASGI, Go goroutines).",
            "**Scale vertically** (bigger machine) until it hurts, then **horizontally** (more instances behind a load balancer). Horizontal scale needs stateless app servers.",
            "Other models exist: **peer-to-peer** (no central server), **pub/sub** (producers and consumers via a broker) and **RPC** styles like gRPC, which still runs over HTTP/2."
          ],
          code: {
            title: "A tiny HTTP server and client in one Node script",
            lang: "js",
            src: `const http = require('http');

const server = http.createServer((req, res) => {
  let body = '';
  req.on('data', chunk => (body += chunk));
  req.on('end', () => {
    console.log('server got:', req.method, req.url, req.headers['content-type']);
    res.writeHead(201, { 'Content-Type': 'application/json', Location: '/users/42' });
    res.end(JSON.stringify({ id: 42, name: JSON.parse(body).name }));
  });
});

server.listen(0, () => {
  const { port } = server.address();             // port 0 = pick any free port
  const req = http.request(
    { port, method: 'POST', path: '/users', headers: { 'Content-Type': 'application/json' } },
    res => {
      let data = '';
      res.on('data', chunk => (data += chunk));
      res.on('end', () => {
        console.log('client got:', res.statusCode, res.statusMessage);
        console.log('location:', res.headers.location);
        console.log('body:', data);
        server.close();
      });
    }
  );
  req.end(JSON.stringify({ name: 'Asha' }));
});`,
            out: `server got: POST /users application/json
client got: 201 Created
location: /users/42
body: {"id":42,"name":"Asha"}`
          },
          tips: [
            "Do not say 'HTTP is a TCP protocol'. HTTP/1.1 and HTTP/2 run on TCP, but HTTP/3 runs on QUIC over UDP.",
            "When asked 'how would you scale this?', start with the simple answer: stateless app servers behind a load balancer, a cache, and a database with read replicas."
          ],
          qa: [
            ["What is the client–server model?", "A **client** sends a request and a **server** processes it and sends back a response. The server owns the shared data and business rules, so many clients see one consistent source of truth.\nThe client always starts the exchange in plain HTTP. For server-initiated updates you need long polling, **Server-Sent Events** or **WebSockets**."],
            ["What is the difference between a web server and an application server?", "A **web server** (Nginx, Apache, Caddy) is good at HTTP plumbing: static files, TLS, compression, proxying and caching. An **application server** runs your code (Spring Boot with embedded Tomcat, Gunicorn/Uvicorn, a Node process).\nIn production you usually put a web server or load balancer **in front of** the application server as a reverse proxy."],
            ["How do servers handle many requests at once?", "Two main models. **Thread-per-request**: each request gets a thread that can block on I/O; simple, but threads cost memory, so pools cap concurrency. **Event loop / async I/O**: a few threads handle many sockets and never block; great for I/O-heavy work, bad for CPU-heavy work.\nModern runtimes blur this: Go goroutines and Java 21 **virtual threads** give blocking-style code with event-loop-like scalability."]
          ]
        },
        {
          id: "http-anatomy", t: "HTTP request & response anatomy", level: "basic",
          tldr: "A message is a start line, headers, a blank line, and an optional body.",
          points: [
            "Request start line: `METHOD request-target HTTP-version`, e.g. `GET /api/users?page=2 HTTP/1.1`. The **Host** header is required in HTTP/1.1.",
            "Response status line: `HTTP/1.1 200 OK`. The reason phrase is informational only; HTTP/2 and HTTP/3 drop it and send only the code.",
            "**Headers** are case-insensitive `Name: value` pairs. Split them into request headers (`Accept`, `Authorization`, `User-Agent`), response headers (`Server`, `Set-Cookie`, `Location`) and content headers (`Content-Type`, `Content-Length`, `Content-Encoding`).",
            "The **body** length is given by `Content-Length` or by `Transfer-Encoding: chunked` (HTTP/1.1). HTTP/2 and HTTP/3 use frames instead.",
            "URL parts: `scheme://host:port/path?query#fragment`. The **fragment** is never sent to the server.",
            "In HTTP/2 and HTTP/3 the start line becomes **pseudo-headers**: `:method`, `:scheme`, `:authority`, `:path` and `:status`."
          ],
          code: [
            {
              title: "Raw HTTP/1.1 exchange on the wire",
              src: `POST /api/orders?expand=items HTTP/1.1
Host: shop.example.com
Content-Type: application/json
Content-Length: 25
Authorization: Bearer eyJhbGciOi...
Accept: application/json

{"sku":"A1","quantity":2}

HTTP/1.1 201 Created
Content-Type: application/json
Location: /api/orders/981
Cache-Control: no-store
Content-Length: 38

{"id":981,"sku":"A1","status":"NEW"}`
            },
            {
              title: "Parsing a raw request by hand",
              lang: "js",
              src: `const body = '{"sku":"A1","quantity":2}';
const raw =
  'POST /api/orders?expand=items HTTP/1.1\\r\\n' +
  'Host: shop.example.com\\r\\n' +
  'Content-Type: application/json\\r\\n' +
  'Content-Length: ' + Buffer.byteLength(body) + '\\r\\n' +
  '\\r\\n' + body;

const [head, payload] = raw.split('\\r\\n\\r\\n');
const [startLine, ...headerLines] = head.split('\\r\\n');
const [method, target, version] = startLine.split(' ');
const url = new URL(target, 'http://placeholder');

const headers = {};
for (const line of headerLines) {
  const i = line.indexOf(':');
  headers[line.slice(0, i).toLowerCase()] = line.slice(i + 1).trim();
}
console.log(method, url.pathname, url.searchParams.get('expand'), version);
console.log(headers['content-length'], headers.host);
console.log(JSON.parse(payload));`,
              out: `POST /api/orders items HTTP/1.1
25 shop.example.com
{ sku: 'A1', quantity: 2 }`
            }
          ],
          tips: [
            "`Content-Length` counts **bytes**, not characters. Non-ASCII text makes them differ.",
            "Header names are case-insensitive; HTTP/2 requires them in lowercase on the wire. Most frameworks normalise them for you."
          ],
          qa: [
            ["What does an HTTP request contain?", "A **start line** (method, target, version), **headers** (metadata such as Host, Accept, Authorization, Content-Type), an **empty line**, and an optional **body**.\nThe response mirrors it: a **status line** (version, code, reason), headers, empty line, body."],
            ["What is the difference between query parameters, path parameters and the body?", "**Path parameters** identify the resource (`/users/42`). **Query parameters** filter, sort or page it (`?page=2&sort=name`) and are often logged and cached. The **body** carries the payload for writes (`POST`, `PUT`, `PATCH`).\nNever put secrets in the URL: it ends up in logs, browser history and Referer headers."],
            ["What is chunked transfer encoding?", "In HTTP/1.1, `Transfer-Encoding: chunked` lets the server stream a body of unknown length as size-prefixed chunks, ending with a zero-length chunk. It is used for streaming and server-rendered pages.\nHTTP/2 and HTTP/3 do not use it; they stream with DATA frames natively."]
          ]
        },
        {
          id: "http-methods", t: "Methods, safety & idempotency", level: "basic",
          tldr: "Safe means read-only; idempotent means repeating it has the same effect as doing it once.",
          points: [
            "**GET** reads, **HEAD** is GET without a body, **POST** creates or triggers processing, **PUT** replaces the whole resource, **PATCH** changes part of it, **DELETE** removes it, **OPTIONS** asks what is allowed (used by CORS preflight).",
            "**Safe** = the client does not ask for any state change. Servers may still log or count, but crawlers and prefetchers assume safe methods are harmless.",
            "**Idempotent** is about the **effect on the server**, not the response. A second `DELETE /users/1` may return `404`, but the state is the same, so it is idempotent.",
            "Idempotency matters for **retries**: proxies and clients may automatically retry idempotent requests after a network error. Retrying `POST` can create duplicates.",
            "`PATCH` can be made idempotent (e.g. set a field) or not (e.g. increment a counter). `PUT` to a known URL is idempotent; `POST` to a collection is not.",
            "**QUERY** is a newer method (IETF draft) for safe, idempotent queries with a request body, for search requests too large or complex for a URL."
          ],
          table: {
            title: "Method properties (RFC 9110)",
            head: ["Method", "Safe", "Idempotent", "Cacheable", "Body?"],
            rows: [
              ["GET", "Yes", "Yes", "Yes", "No defined meaning"],
              ["HEAD", "Yes", "Yes", "Yes", "No"],
              ["OPTIONS", "Yes", "Yes", "No", "Optional"],
              ["POST", "No", "No", "Only with explicit freshness info (rare)", "Yes"],
              ["PUT", "No", "Yes", "No", "Yes (full resource)"],
              ["PATCH", "No", "No (by default)", "No", "Yes (partial change)"],
              ["DELETE", "No", "Yes", "No", "Not usually"]
            ]
          },
          code: {
            title: "Why PUT is idempotent and POST is not",
            lang: "py",
            src: `store = {}
next_id = 1

def post(data):
    global next_id
    store[next_id] = dict(data)
    next_id += 1

def put(rid, data):
    store[rid] = dict(data)

def delete(rid):
    existed = store.pop(rid, None) is not None
    return 204 if existed else 404

for _ in range(3):
    post({"name": "Asha"})
print("after 3 POSTs:", len(store), "resources")

store.clear()
for _ in range(3):
    put(7, {"name": "Asha"})
print("after 3 PUTs:", len(store), "resource", store)

print("DELETE twice:", delete(7), delete(7), "state:", store)`,
            out: `after 3 POSTs: 3 resources
after 3 PUTs: 1 resource {7: {'name': 'Asha'}}
DELETE twice: 204 404 state: {}`
          },
          tips: [
            "Never change state on `GET` (e.g. `GET /delete?id=1`). Link prefetchers, crawlers and caches will trigger it.",
            "`PUT` replaces the whole resource: fields you leave out are reset. Use `PATCH` for partial updates (JSON Merge Patch or JSON Patch)."
          ],
          qa: [
            ["What is the difference between safe and idempotent methods?", "**Safe** methods (`GET`, `HEAD`, `OPTIONS`, `TRACE`) do not ask the server to change anything. **Idempotent** methods give the same server state whether you send them once or many times.\nAll safe methods are idempotent, but not the other way round: `PUT` and `DELETE` change state yet are idempotent."],
            ["Difference between PUT and PATCH?", "**PUT** sends the full new representation and replaces the resource at that URL; it is idempotent and can also create the resource if the client chooses the id. **PATCH** sends only the changes.\nPATCH is not guaranteed idempotent: `{\"op\":\"increment\"}` gives a different result each time."],
            ["Difference between PUT and POST?", "**POST** sends data to a collection or a processing endpoint, and the **server** picks the new resource's URL (returns `201` + `Location`). **PUT** targets an exact URL that the **client** knows.\nPOST is not idempotent, so a retry can create duplicates unless you add an **idempotency key**."],
            ["Is DELETE idempotent if the second call returns 404?", "Yes. Idempotency is about **server state**, not the response code. After the first call the resource is gone; after the second it is still gone. Many APIs return `204` both times to keep clients simple; returning `404` the second time is also valid."]
          ]
        },
        {
          id: "status-codes", t: "Status codes you must know", level: "basic",
          tldr: "The first digit gives the class; pick the most specific code so clients and proxies can react correctly.",
          points: [
            "**2xx**: `200 OK`, `201 Created` (+ `Location`), `202 Accepted` (queued for later), `204 No Content`, `206 Partial Content` (range requests).",
            "**3xx**: `301`/`308` permanent, `302`/`307` temporary, `303 See Other` (go GET this after a POST), `304 Not Modified` (cache revalidation). `307` and `308` **keep the method and body**; `301`/`302` may be turned into GET by clients.",
            "**4xx**: `400` malformed, `401` unauthenticated, `403` forbidden, `404` not found, `405` method not allowed (+ `Allow`), `409` conflict, `410` gone, `412` precondition failed, `413` body too large, `415` unsupported media type, `422` validation failed, `429` too many requests.",
            "**5xx**: `500` bug, `501` not implemented, `502` bad gateway (upstream sent garbage or refused), `503` unavailable (overload or maintenance), `504` gateway timeout.",
            "Gateways and load balancers produce most `502`/`504` responses. Seeing them tells you which hop failed.",
            "Clients should treat unknown codes as the `x00` of their class (an unknown `4xx` is handled like `400`)."
          ],
          table: {
            title: "Commonly confused pairs",
            head: ["Pair", "Use the first when…", "Use the second when…"],
            rows: [
              ["401 vs 403", "No or invalid credentials (send `WWW-Authenticate`)", "Known user, but no permission"],
              ["400 vs 422", "Syntax broken: bad JSON, wrong types", "Well-formed but fails business validation"],
              ["404 vs 410", "Not found (maybe never existed)", "Existed and was removed on purpose"],
              ["301 vs 308", "Permanent move; method may change to GET", "Permanent move; method and body kept"],
              ["302 vs 307", "Temporary; method may change to GET", "Temporary; method and body kept"],
              ["502 vs 504", "Upstream sent an invalid response or reset", "Upstream did not answer in time"],
              ["500 vs 503", "Unexpected server bug", "Temporarily overloaded or down; retry later"]
            ]
          },
          code: {
            title: "Node ships the standard reason phrases",
            lang: "js",
            src: `const { STATUS_CODES } = require('http');
for (const code of [201, 202, 204, 304, 308, 401, 403, 409, 422, 429, 502, 503, 504]) {
  console.log(code, STATUS_CODES[code]);
}`,
            out: `201 Created
202 Accepted
204 No Content
304 Not Modified
308 Permanent Redirect
401 Unauthorized
403 Forbidden
409 Conflict
422 Unprocessable Entity
429 Too Many Requests
502 Bad Gateway
503 Service Unavailable
504 Gateway Timeout`
          },
          tips: [
            "Do not return `200` with `{\"error\": ...}` in the body. Monitoring, retries and caches all rely on the status code.",
            "RFC 9110 renamed some phrases (`413 Content Too Large`, `422 Unprocessable Content`). Codes did not change; libraries may still print the old names.",
            "`401` is misnamed 'Unauthorized' but really means **unauthenticated**."
          ],
          qa: [
            ["Difference between 401 and 403?", "**401 Unauthorized** means the request has no valid credentials, so the client should log in; the server sends `WWW-Authenticate`. **403 Forbidden** means the server knows who you are, but you are not allowed.\nSome APIs return **404** instead of 403 to hide that a resource exists."],
            ["What is the difference between 502, 503 and 504?", "All come from the server side. **502 Bad Gateway**: a proxy got an invalid response from upstream (crash, connection reset). **503 Service Unavailable**: the server is overloaded or in maintenance, often with `Retry-After`. **504 Gateway Timeout**: a proxy waited too long for the upstream.\n502 and 504 point at the hop behind the proxy; 503 is usually deliberate load shedding."],
            ["Which status code for a validation error?", "Use **400** for malformed requests (invalid JSON, wrong types) and **422** for well-formed requests that break business rules (email taken, end date before start date). Many teams use 400 for both; just be consistent and return a structured error body, e.g. RFC 9457 **Problem Details** (`application/problem+json`)."],
            ["What should an async endpoint return?", "**202 Accepted** with a way to track the work: a `Location` header pointing to a status resource (`/jobs/123`). The client polls it, or gets a webhook when done. When the job finishes, the status resource can return `303 See Other` to the result."],
            ["Why do 307 and 308 exist when we have 302 and 301?", "Historically browsers changed `POST` to `GET` when following 301/302. **307** (temporary) and **308** (permanent) forbid that: the client must repeat the **same method and body**. Use them for API redirects; use **303** when you deliberately want a GET after a POST (Post/Redirect/Get)."]
          ]
        },
        {
          id: "http-headers", t: "Headers: negotiation, CORS & friends", level: "mid",
          tldr: "Headers carry metadata: content format, auth, caching, cookies, CORS and tracing.",
          points: [
            "**Content negotiation**: client sends `Accept` (with `q` weights), `Accept-Encoding` (`gzip, br, zstd`), `Accept-Language`. Server picks and replies with `Content-Type`, `Content-Encoding`, `Content-Language`, or `406 Not Acceptable`.",
            "`Vary: Accept-Encoding` tells caches the response depends on that request header, so they store a separate copy per value.",
            "**CORS** relaxes the browser's same-origin policy. Origin = scheme + host + port. The server opts in with `Access-Control-Allow-Origin`, `-Allow-Methods`, `-Allow-Headers`, `-Allow-Credentials`, `-Max-Age`.",
            "**Simple requests** (GET/HEAD/POST with safe headers and form or text content types) go straight through. Others (PUT, DELETE, `Content-Type: application/json`, custom headers) trigger an `OPTIONS` **preflight** first.",
            "Useful others: `Authorization`, `Location`, `Retry-After`, `X-Request-ID` / `traceparent` (tracing), `Forwarded` / `X-Forwarded-For` (client IP behind proxies), `Strict-Transport-Security`.",
            "Custom headers no longer need an `X-` prefix (RFC 6648), but many existing ones keep it."
          ],
          code: [
            {
              title: "CORS preflight",
              src: `OPTIONS /api/orders HTTP/1.1
Origin: https://app.example.com
Access-Control-Request-Method: PUT
Access-Control-Request-Headers: content-type, authorization

HTTP/1.1 204 No Content
Access-Control-Allow-Origin: https://app.example.com
Access-Control-Allow-Methods: GET, POST, PUT, DELETE
Access-Control-Allow-Headers: content-type, authorization
Access-Control-Allow-Credentials: true
Access-Control-Max-Age: 600
Vary: Origin`
            },
            {
              title: "Picking a response type from Accept with q-values",
              lang: "js",
              src: `function negotiate(accept, available) {
  const prefs = accept.split(',').map(part => {
    const [type, ...params] = part.trim().split(';');
    const q = params.find(p => p.trim().startsWith('q='));
    return { type: type.trim(), q: q ? parseFloat(q.split('=')[1]) : 1 };
  }).sort((a, b) => b.q - a.q);

  for (const { type, q } of prefs) {
    if (q === 0) continue;
    const match = available.find(a =>
      type === '*/*' || type === a || (type.endsWith('/*') && a.startsWith(type.slice(0, -1))));
    if (match) return match;
  }
  return null;                                  // -> 406 Not Acceptable
}

const offers = ['application/json', 'text/csv'];
console.log(negotiate('text/csv;q=0.9, application/json', offers));
console.log(negotiate('application/xml, text/*;q=0.5', offers));
console.log(negotiate('image/png', offers));`,
              out: `application/json
text/csv
null`
            }
          ],
          tips: [
            "CORS is **not** a security control for your API. Any non-browser client (curl, a server) ignores it. Protect the API with auth.",
            "With credentials (cookies), `Access-Control-Allow-Origin` must echo the exact origin, not `*`, and you should add `Vary: Origin`.",
            "Behind a proxy, only trust `X-Forwarded-For` values added by **your own** proxies; clients can forge the header."
          ],
          qa: [
            ["What is CORS and why does it exist?", "Browsers apply the **same-origin policy**: a script from origin A cannot read responses from origin B. **CORS** (Cross-Origin Resource Sharing) is how server B opts in, using `Access-Control-Allow-*` headers.\nIt protects users (their cookies for B can't be used by A's script to read B's data). It is enforced **by the browser only**."],
            ["When does a browser send a preflight request?", "When the request is not 'simple': a method other than GET/HEAD/POST, a `Content-Type` other than `application/x-www-form-urlencoded`, `multipart/form-data` or `text/plain` (so JSON triggers it), or custom headers like `Authorization`.\nThe browser sends `OPTIONS` with `Access-Control-Request-Method/Headers`; if the response allows it, the real request follows. `Access-Control-Max-Age` caches the answer."],
            ["What is content negotiation?", "The client says what it can handle (`Accept`, `Accept-Encoding`, `Accept-Language`, optionally with `q` weights) and the server picks the best representation, stating it in `Content-Type` etc. If nothing fits it returns **406**.\nThe server should send `Vary` with the headers it used, so caches don't serve gzip to a client that asked for plain text."],
            ["How do you get the real client IP behind a load balancer?", "The proxy adds `X-Forwarded-For` (or the standard `Forwarded` header). Take the right-most address that was **not** added by your trusted proxies; the left part is client-supplied and can be faked.\nAt L4 you can use the **PROXY protocol** instead, since no HTTP headers are touched."]
          ]
        }
      ]
    },
    {
      g: "Connections, Protocols & State",
      items: [
        {
          id: "http-versions", t: "HTTP/1.1 vs HTTP/2 vs HTTP/3 & keep-alive", level: "adv",
          tldr: "Same semantics, different wire formats: text over TCP, binary multiplexed frames over TCP, then frames over QUIC/UDP.",
          points: [
            "**Keep-alive** (persistent connections) is the default in HTTP/1.1: one TCP + TLS handshake serves many requests. `Connection: close` ends it. HTTP/1.0 needed `Connection: keep-alive`.",
            "HTTP/1.1 sends **one request at a time per connection**. Pipelining existed but was broken in practice, so browsers open ~6 connections per host.",
            "**HTTP/2** (RFC 9113): binary framing, many **streams multiplexed** on one connection, **HPACK** header compression, stream priorities. Server push was dropped by browsers (Chrome removed it in 2022); use `103 Early Hints` instead.",
            "HTTP/2 fixes HTTP-level head-of-line blocking but not **TCP** head-of-line blocking: one lost packet stalls every stream on that connection.",
            "**HTTP/3** (RFC 9114) runs on **QUIC** over UDP: per-stream loss recovery, TLS 1.3 built in, 1-RTT setup (0-RTT on resumption), **QPACK** compression, and **connection migration** (Wi-Fi → mobile keeps the connection).",
            "Browsers learn about HTTP/3 through the `Alt-Svc` header or DNS `HTTPS` records, then switch. HTTP/2 is negotiated during TLS with **ALPN** (`h2`)."
          ],
          table: {
            head: ["", "HTTP/1.1", "HTTP/2", "HTTP/3"],
            rows: [
              ["Transport", "TCP (+TLS optional)", "TCP + TLS (in practice)", "QUIC over UDP (TLS 1.3 built in)"],
              ["Format", "Text", "Binary frames", "Binary frames"],
              ["Concurrency", "1 in-flight request per connection", "Multiplexed streams on 1 connection", "Multiplexed independent streams"],
              ["Head-of-line blocking", "HTTP and TCP level", "TCP level only", "None at transport level"],
              ["Header compression", "None", "HPACK", "QPACK"],
              ["New connection cost", "TCP + TLS (2–3 RTT)", "TCP + TLS (2–3 RTT)", "1 RTT, 0-RTT on resume"]
            ]
          },
          hood: {
            impl: "HTTP/2 interleaves frames of many streams on one TCP byte stream, so TCP loss blocks all; QUIC tracks loss per stream.",
            diagram: `HTTP/1.1  (one request at a time per connection)
conn1 │ req A ──▶ resp A ──▶ req B ──▶ resp B
conn2 │ req C ──▶ resp C        (browser opens ~6)

HTTP/2  (one TCP connection, interleaved frames)
TCP   │ A1 B1 C1 A2 ✗ B2 C2 A3   ✗ = lost packet
      │          └─ B2, C2, A3 wait for the resend
      │             (TCP delivers bytes in order)

HTTP/3  (QUIC over UDP, independent streams)
QUIC  │ stream A: A1 A2 ✗ ...A3 waits (only A)
      │ stream B: B1 B2 B3 ✔  keeps flowing
      │ stream C: C1 C2 C3 ✔  keeps flowing`,
            points: [
              "Multiplexing removes the need for HTTP/1.1 hacks like domain sharding, sprite sheets and file concatenation.",
              "QUIC lives in user space, so it can evolve faster than kernel TCP, but UDP is sometimes blocked, so clients fall back to HTTP/2.",
              "Connection IDs (not the IP/port 4-tuple) identify a QUIC connection, which is what makes migration work."
            ]
          },
          tips: [
            "Inside the data center, many services still speak HTTP/1.1 or HTTP/2 (gRPC requires HTTP/2). HTTP/3 matters most on lossy mobile networks.",
            "Keep-alive needs tuned idle timeouts: the load balancer's idle timeout should be **shorter** than the backend's, or the LB may reuse a socket the backend just closed (random 502s)."
          ],
          qa: [
            ["What are the main differences between HTTP/1.1, HTTP/2 and HTTP/3?", "**HTTP/1.1** is text, one outstanding request per connection, so browsers open several connections. **HTTP/2** is binary and **multiplexes** many streams on one TCP connection with HPACK header compression. **HTTP/3** keeps the HTTP/2 ideas but runs over **QUIC on UDP**, which removes TCP head-of-line blocking, builds in TLS 1.3, and speeds up connection setup.\nThe semantics (methods, status codes, headers) are the same in all three."],
            ["What is head-of-line blocking?", "When one slow or lost item blocks everything queued behind it. In **HTTP/1.1** a slow response blocks later requests on that connection. **HTTP/2** fixes that at the HTTP layer, but a lost **TCP** packet still stalls all streams until it is resent. **HTTP/3/QUIC** handles loss per stream, so only the affected stream waits."],
            ["What is HTTP keep-alive and why does it matter?", "A **persistent connection** reused for many requests instead of opening a new TCP (and TLS) connection each time. It saves handshake round trips and CPU, and lets TCP congestion windows warm up.\nIt is the default in HTTP/1.1. Servers close idle connections after a timeout, and clients use **connection pools** to reuse them."],
            ["Why was HTTP/2 server push abandoned?", "It was hard to use well: servers pushed resources the browser already had cached, wasting bandwidth, and measured gains were small. Chrome removed it in 2022. **`103 Early Hints`** with `Link: rel=preload` is the replacement: the server hints, and the browser decides what to fetch."]
          ]
        },
        {
          id: "cookies-sessions", t: "Cookies, sessions & tokens", level: "basic",
          tldr: "Cookies let a stateless protocol remember a client; the session data lives either on the server or inside a signed token.",
          points: [
            "The server sets a cookie with `Set-Cookie`; the browser sends it back in `Cookie` on matching requests (domain, path, secure, SameSite rules).",
            "Attributes: `HttpOnly` (no JS access, limits XSS theft), `Secure` (HTTPS only), `SameSite=Strict|Lax|None` (CSRF defence), `Max-Age`/`Expires` (persistent vs session cookie), `Domain`, `Path`. The `__Host-` prefix forces Secure, no Domain, and `Path=/`.",
            "Browsers treat a cookie with no SameSite as **Lax** (Chrome and others); `SameSite=None` requires `Secure`.",
            "**Server-side session**: cookie holds a random id, data lives in memory/Redis/DB. Easy to revoke; needs a shared store when you have many instances.",
            "**Token (e.g. JWT)**: signed claims sent in a cookie or the `Authorization: Bearer` header. Stateless to verify, but hard to revoke before expiry, so keep access tokens short-lived with refresh tokens.",
            "Regenerate the session id at login to prevent **session fixation**."
          ],
          table: {
            head: ["", "Server session (id in cookie)", "Self-contained token (JWT)"],
            rows: [
              ["Where data lives", "Server store (Redis, DB)", "Inside the signed token"],
              ["Revocation", "Delete the session: instant", "Hard; wait for expiry or keep a denylist"],
              ["Scaling", "Needs shared store or sticky sessions", "Any instance can verify with the key"],
              ["Size per request", "Small id", "Larger; grows with claims"],
              ["Typical use", "Browser web apps", "APIs, mobile, service-to-service"]
            ]
          },
          code: [
            {
              title: "A secure session cookie",
              src: `HTTP/1.1 200 OK
Set-Cookie: __Host-sid=k3f9Qx...; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=3600

GET /account HTTP/1.1
Host: app.example.com
Cookie: __Host-sid=k3f9Qx...`
            },
            {
              title: "Signing a cookie value so the client cannot tamper with it",
              lang: "py",
              src: `import hashlib, hmac

SECRET = b"server-side-secret"

def sign(value):
    mac = hmac.new(SECRET, value.encode(), hashlib.sha256).hexdigest()[:16]
    return value + "." + mac

def verify(cookie):
    value, _, mac = cookie.rpartition(".")
    expected = hmac.new(SECRET, value.encode(), hashlib.sha256).hexdigest()[:16]
    return value if hmac.compare_digest(mac, expected) else None

cookie = sign("user=42")
print("valid:   ", verify(cookie))
forged = cookie.replace("user=42", "user=1")
print("tampered:", verify(forged))`,
              out: `valid:    user=42
tampered: None`
            }
          ],
          tips: [
            "Signing stops tampering but does **not** hide the value. Encrypt it, or store only an opaque id, if the data is sensitive.",
            "Storing tokens in `localStorage` exposes them to any XSS. An `HttpOnly` cookie is safer, but then you need CSRF protection (SameSite plus a CSRF token for risky actions)."
          ],
          qa: [
            ["What is the difference between cookies and sessions?", "A **cookie** is a small piece of data the browser stores and sends back automatically. A **session** is server-side state about a user. They work together: the cookie carries a **session id**, and the server looks up the session data with it.\nA session can also live entirely in a signed cookie or token, but then it is visible to the client and harder to revoke."],
            ["Session-based auth vs JWT: which would you choose?", "For a classic browser app on one domain I'd pick **server sessions** in an HttpOnly cookie backed by Redis: simple, instantly revocable. For APIs used by mobile apps or other services, **short-lived JWT access tokens + refresh tokens** avoid a session lookup on every call.\nThe real trade-off is **revocation vs statelessness**."],
            ["What do HttpOnly, Secure and SameSite do?", "**HttpOnly** hides the cookie from JavaScript (`document.cookie`), so XSS can't read it. **Secure** sends it only over HTTPS. **SameSite** controls cross-site sending: `Strict` never, `Lax` only on top-level GET navigations, `None` always (needs Secure). SameSite is the main built-in **CSRF** defence."]
          ]
        },
        {
          id: "statelessness", t: "Statelessness & horizontal scaling", level: "mid",
          tldr: "Each request carries everything needed to handle it, so any instance can serve it.",
          points: [
            "HTTP is stateless: the protocol does not remember earlier requests. **Stateless services** keep no per-client data in process memory between requests.",
            "State still exists; it moves to **shared backing services**: database, Redis, object storage, or into the client (tokens).",
            "Benefits: add or remove instances freely, roll deploys without losing users, recover from crashes, and any load balancer algorithm works.",
            "**Sticky sessions** (session affinity) pin a user to one instance. They are a stopgap: uneven load, and users lose state when that instance dies.",
            "In-memory caches per instance are fine as long as they are only an optimisation and can be rebuilt; they must not be the source of truth.",
            "Stateful components (databases, brokers, WebSocket gateways) scale differently: sharding, replication, or connection-aware routing."
          ],
          code: {
            title: "Stateful vs stateless handler",
            lang: "js",
            src: `// Stateful: the cart lives in this process. Breaks with 2+ instances.
const carts = new Map();
function addItemStateful(userId, sku) {
  const cart = carts.get(userId) || [];
  cart.push(sku);
  carts.set(userId, cart);
  return cart;
}

// Stateless: state lives in a shared store passed in (Redis, DB...).
function makeStore() {
  const data = new Map();
  return { get: k => data.get(k) || [], set: (k, v) => data.set(k, v) };
}
const shared = makeStore();
function addItemStateless(store, userId, sku) {
  const cart = [...store.get(userId), sku];
  store.set(userId, cart);
  return cart;
}

// Two "instances" handling alternate requests from the same user:
addItemStateless(shared, 'u1', 'A');          // instance 1
console.log(addItemStateless(shared, 'u1', 'B')); // instance 2 still sees A
console.log(addItemStateful('u1', 'A'));          // only this process knows`,
            out: `[ 'A', 'B' ]
[ 'A' ]`
          },
          tips: [
            "If an interviewer asks how to scale WebSockets, mention a pub/sub layer (e.g. Redis pub/sub) so any instance can deliver a message to a user connected elsewhere.",
            "File uploads written to local disk are hidden state too. Use object storage (S3, GCS)."
          ],
          qa: [
            ["What does it mean for a service to be stateless?", "The service keeps **no client-specific data in its own memory or disk between requests**. Everything it needs comes from the request (token, ids) or from shared stores.\nSo any instance can handle any request, and instances can be added, killed or replaced freely."],
            ["What are sticky sessions and why are they usually avoided?", "The load balancer sends a user's requests to the **same instance**, usually via a cookie or IP hash, so in-memory sessions keep working. Downsides: **uneven load**, lost sessions when that instance dies or is redeployed, and harder autoscaling.\nBetter: move sessions to Redis or use tokens."],
            ["Is REST stateless? Then how do logged-in users work?", "Yes: REST requires that each request carries all the context the server needs. A logged-in user sends a **credential on every request** (a session cookie or a bearer token). The server may look up session data in a shared store, but no instance relies on remembering the previous request."]
          ]
        }
      ]
    },
    {
      g: "Caching, Proxies & Load Balancing",
      items: [
        {
          id: "http-caching", t: "HTTP caching: Cache-Control & ETag", level: "mid",
          tldr: "Freshness (`max-age`) decides when to reuse without asking; validation (`ETag`, `Last-Modified`) makes asking cheap.",
          points: [
            "Caches: the **browser** (private), plus **shared** caches (CDN, reverse proxy). `private` keeps a response out of shared caches; `public` allows it.",
            "**Freshness**: `max-age=N` (seconds), `s-maxage=N` (shared caches only, overrides max-age). While fresh, the cache answers without contacting the origin.",
            "**Validation**: when stale, the cache sends `If-None-Match: <etag>` or `If-Modified-Since: <date>`. If unchanged, the server returns **`304 Not Modified`** with no body.",
            "`no-cache` = may store, but **must revalidate** before every use. `no-store` = never store (sensitive data). `must-revalidate` = do not serve stale after expiry.",
            "`immutable` + long `max-age` for fingerprinted assets (`app.3f9a1c.js`). `stale-while-revalidate=N` serves stale while refreshing in the background.",
            "**Strong** ETags (`\"abc\"`) mean byte-identical; **weak** ETags (`W/\"abc\"`) mean semantically equal. ETags also enable optimistic locking with `If-Match` → `412 Precondition Failed`."
          ],
          table: {
            title: "Typical policies",
            head: ["Content", "Cache-Control", "Why"],
            rows: [
              ["Fingerprinted JS/CSS", "`public, max-age=31536000, immutable`", "Name changes when content changes"],
              ["HTML entry page", "`no-cache` (with ETag)", "Always check, but 304 is cheap"],
              ["Public API list", "`public, max-age=60, stale-while-revalidate=30`", "Short TTL, smooth refresh"],
              ["User dashboard data", "`private, max-age=0, must-revalidate`", "Per-user; not in a CDN"],
              ["Bank statement", "`no-store`", "Never written to any cache"]
            ]
          },
          code: {
            title: "ETag revalidation end to end",
            lang: "js",
            src: `const http = require('http');
const crypto = require('crypto');

const body = JSON.stringify({ products: ['A1', 'B2'] });
const etag = '"' + crypto.createHash('sha1').update(body).digest('hex').slice(0, 8) + '"';

const server = http.createServer((req, res) => {
  res.setHeader('ETag', etag);
  res.setHeader('Cache-Control', 'no-cache');
  if (req.headers['if-none-match'] === etag) {
    res.statusCode = 304;                        // no body sent
    return res.end();
  }
  res.setHeader('Content-Type', 'application/json');
  res.end(body);
});

function get(port, headers) {
  return new Promise(resolve => {
    http.get({ port, path: '/products', headers }, res => {
      let data = '';
      res.on('data', c => (data += c));
      res.on('end', () => resolve({ status: res.statusCode, etag: res.headers.etag, bytes: data.length }));
    });
  });
}

server.listen(0, async () => {
  const { port } = server.address();
  const first = await get(port, {});
  console.log('first: ', first.status, 'bytes=' + first.bytes, 'etag matches:', first.etag === etag);
  const second = await get(port, { 'If-None-Match': first.etag });
  console.log('second:', second.status, 'bytes=' + second.bytes);
  server.close();
});`,
            out: `first:  200 bytes=24 etag matches: true
second: 304 bytes=0`
          },
          tips: [
            "`no-cache` does **not** mean 'do not cache'. That is `no-store`. This is a favourite trick question.",
            "Never let a shared cache store per-user responses: mark them `private`, or include the auth identity in the cache key, or you will leak data between users.",
            "Use `Vary` carefully. `Vary: Cookie` or `Vary: User-Agent` explodes the number of cache entries."
          ],
          qa: [
            ["What is the difference between no-cache and no-store?", "**no-cache** lets caches store the response but requires them to **revalidate with the origin** (ETag/Last-Modified) before each reuse; a 304 makes that cheap. **no-store** forbids storing it anywhere; use it for sensitive data."],
            ["How do ETags work?", "The server sends an **ETag**, a version identifier for the representation (often a content hash). Later the client sends `If-None-Match` with that value. If the resource is unchanged the server replies **304 Not Modified** with no body, saving bandwidth.\nWith `If-Match` on a write, ETags give **optimistic concurrency**: if someone else changed the resource, the server returns 412."],
            ["How would you cache static assets so users always get new versions after a deploy?", "**Fingerprint** file names with a content hash (`app.3f9a1c.js`) and serve them with `max-age=31536000, immutable`. Serve the HTML that references them with `no-cache` so it is revalidated every time. A deploy changes the HTML, which points at new file names, so there is no stale mix and no CDN purge needed."],
            ["What is the difference between max-age and s-maxage?", "`max-age` applies to every cache, including the browser. `s-maxage` applies only to **shared caches** (CDN, proxies) and overrides `max-age` there. So `max-age=0, s-maxage=300` makes the CDN cache for 5 minutes while browsers always revalidate."]
          ]
        },
        {
          id: "cdn-reverse-proxy", t: "Reverse proxies, API gateways & CDNs", level: "mid",
          tldr: "A reverse proxy fronts your servers; a CDN is a worldwide network of caching reverse proxies.",
          points: [
            "**Forward proxy** acts for clients (corporate proxy, hides the client). **Reverse proxy** acts for servers (Nginx, Envoy, HAProxy, Caddy), and clients think they are talking to the origin.",
            "Reverse proxy jobs: **TLS termination**, load balancing, caching, compression, request buffering (protects slow app servers from slow clients), rate limiting, routing by path or host, and hiding internal topology.",
            "**API gateway** = reverse proxy plus API concerns: auth, API keys, quotas, request transformation, routing to microservices, versioning.",
            "**CDN** (Cloudflare, CloudFront, Fastly, Akamai): edge servers (PoPs) near users cache content, cut latency and absorb DDoS. Cache misses go to the origin, often via a shield tier.",
            "CDNs can cache API responses too, if they are public and have a sensible `s-maxage`. Invalidation is by purge (URL, tag/surrogate key) or by changing URLs.",
            "Edge compute (Workers, Lambda@Edge) runs small pieces of logic at the PoP: redirects, auth checks, A/B routing."
          ],
          table: {
            head: ["", "Forward proxy", "Reverse proxy", "CDN"],
            rows: [
              ["Acts for", "Clients", "Servers", "Servers (globally)"],
              ["Who configures it", "Client side / network admin", "Service owner", "Service owner via provider"],
              ["Main uses", "Filtering, anonymity, egress control", "TLS, LB, caching, routing", "Edge caching, latency, DDoS absorb"],
              ["Example", "Squid, corporate proxy", "Nginx, Envoy, HAProxy", "Cloudflare, CloudFront, Fastly"]
            ]
          },
          code: {
            title: "Nginx as a reverse proxy with caching (illustrative)",
            src: `proxy_cache_path /var/cache/nginx keys_zone=api:10m max_size=1g inactive=10m;

upstream app {
    least_conn;
    server 10.0.1.11:8080;
    server 10.0.1.12:8080;
    keepalive 32;                       # reuse upstream connections
}

server {
    listen 443 ssl;
    http2 on;
    server_name api.example.com;

    location /static/ {
        root /srv;
        expires 1y;
    }
    location /api/ {
        proxy_pass http://app;
        proxy_http_version 1.1;
        proxy_set_header Connection "";
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_cache api;                # honours Cache-Control from the app
        proxy_read_timeout 5s;
    }
}`
          },
          tips: [
            "Terminating TLS at the proxy means traffic behind it is plain HTTP unless you re-encrypt (mTLS between services). Zero-trust setups re-encrypt.",
            "A CDN in front of an API can serve stale content after a write. Use short TTLs, purges, or bypass the cache for personalised routes."
          ],
          qa: [
            ["What is the difference between a forward proxy and a reverse proxy?", "A **forward proxy** sits in front of **clients** and makes requests on their behalf (company egress filtering, anonymity). A **reverse proxy** sits in front of **servers** and receives requests on their behalf (TLS termination, load balancing, caching).\nThe client knows it uses a forward proxy; it usually doesn't know a reverse proxy is there."],
            ["How does a CDN speed up a site?", "It caches content on **edge servers close to users**, so most requests never cross the ocean to your origin. It also reuses warm connections to the origin, terminates TLS near the user, compresses, and absorbs traffic spikes and DDoS.\nHit ratio is the key metric: tune `Cache-Control`, cache keys and `Vary` to keep it high."],
            ["What is an API gateway and how is it different from a load balancer?", "A **load balancer** spreads traffic across instances of a service. An **API gateway** is an L7 entry point for many services that also handles **cross-cutting API concerns**: authentication, rate limits and quotas, routing by path to different services, request/response transformation and analytics.\nGateways often sit behind or include a load balancer."]
          ]
        },
        {
          id: "load-balancers", t: "Load balancers: L4 vs L7 & algorithms", level: "mid",
          tldr: "L4 routes connections by IP and port; L7 routes requests by HTTP content. The algorithm decides which healthy backend gets the next one.",
          points: [
            "**L4 (transport)**: sees TCP/UDP 4-tuples, forwards packets or connections. Very fast, protocol-agnostic, cannot route by URL. Examples: AWS NLB, LVS, HAProxy in TCP mode.",
            "**L7 (application)**: terminates HTTP, can route by host, path, header or cookie, rewrite, retry, add headers, do TLS termination and gRPC per-request balancing. Examples: AWS ALB, Nginx, Envoy.",
            "**Health checks** (active probes and passive error tracking) remove bad backends. **Connection draining** lets in-flight requests finish before an instance leaves.",
            "Algorithms: **round robin**, **weighted round robin**, **least connections**, **least response time**, **IP/hash-based** (affinity), **consistent hashing** (cache-friendly, minimal remapping), **power of two choices** (pick 2 random, take the less loaded).",
            "Avoid the LB itself being a single point of failure: run it as a pair (active/passive with a floating IP) or use a managed, multi-zone LB. DNS and anycast spread load across regions.",
            "Long-lived connections (HTTP/2, gRPC, WebSockets) defeat per-connection L4 balancing; use L7 or client-side balancing."
          ],
          table: {
            head: ["Algorithm", "How it picks", "Good for"],
            rows: [
              ["Round robin", "Next server in order", "Identical servers, similar requests"],
              ["Weighted round robin", "In proportion to weights", "Mixed instance sizes, canaries"],
              ["Least connections", "Fewest active connections", "Varying request durations"],
              ["IP hash", "hash(client IP) mod N", "Simple affinity (breaks when N changes)"],
              ["Consistent hashing", "Nearest node clockwise on a hash ring", "Caches, sharding; few keys move on resize"],
              ["Power of two choices", "2 random servers, less loaded wins", "Large fleets, avoids herding"]
            ]
          },
          code: {
            title: "Round robin, least connections and consistent hashing",
            lang: "py",
            src: `import bisect, hashlib, itertools

servers = ["s1", "s2", "s3"]

rr = itertools.cycle(servers)
print("round robin:", [next(rr) for _ in range(5)])

active = {"s1": 4, "s2": 1, "s3": 2}
pick = min(active, key=active.get)
print("least connections:", pick)

def h(key):
    return int(hashlib.md5(key.encode()).hexdigest(), 16)

class Ring:
    def __init__(self, nodes, vnodes=50):
        self.ring = sorted((h(n + "#" + str(i)), n) for n in nodes for i in range(vnodes))
        self.keys = [k for k, _ in self.ring]
    def node(self, key):
        i = bisect.bisect(self.keys, h(key)) % len(self.ring)
        return self.ring[i][1]

users = ["user" + str(i) for i in range(1000)]
before = Ring(servers)
after = Ring(servers + ["s4"])
moved = sum(before.node(u) != after.node(u) for u in users)
mod_moved = sum(h(u) % 3 != h(u) % 4 for u in users)
print("consistent hash keys moved:", moved, "of 1000")
print("hash mod N keys moved:     ", mod_moved, "of 1000")`,
            out: `round robin: ['s1', 's2', 's3', 's1', 's2']
least connections: s2
consistent hash keys moved: 244 of 1000
hash mod N keys moved:      743 of 1000`
          },
          hood: {
            impl: "An L4 balancer forwards a whole connection; an L7 balancer terminates it, parses each request, and opens its own pooled connections to backends.",
            diagram: `L4 (connection level)
client ══TCP══▶ ┌──────────┐ ══same TCP flow══▶ ┌────────┐
                │ L4 LB    │  (NAT / DSR,        │ app 1  │
                │ IP:port  │   bytes untouched)  └────────┘
                └──────────┘

L7 (request level)
client ══TLS══▶ ┌──────────────┐  /api/*   ──▶ ┌────────────┐
                │ L7 LB        │               │ api pool   │
                │ terminates   │  /static/* ──▶ ┌────────────┐
                │ TLS, parses  │               │ static pool│
                │ HTTP         │  Header       └────────────┘
                └──────────────┘  canary=1 ──▶ ┌────────────┐
                                               │ canary pool│
                                               └────────────┘`,
            points: [
              "L4 can use **Direct Server Return**: replies go straight from the backend to the client, so the LB only handles the small inbound side.",
              "L7 holds two connections per request path (client ↔ LB, LB ↔ backend), costing more CPU but enabling retries, header-based routing and observability.",
              "gRPC multiplexes calls on one HTTP/2 connection, so an L4 LB pins all calls to one backend; L7 balances each call."
            ]
          },
          tips: [
            "Health checks should test real dependencies lightly. A check that always returns 200 hides a broken database; a check that fails on every slow dependency can take the whole fleet out at once.",
            "When a new instance joins with 'least connections', it can be flooded. Use slow start / warm-up if the LB supports it."
          ],
          qa: [
            ["What is the difference between an L4 and an L7 load balancer?", "An **L4** load balancer works at the transport layer: it sees IPs and ports and forwards TCP/UDP connections without reading them. It is fast and protocol-agnostic. An **L7** load balancer understands HTTP: it terminates TLS and can route by host, path, headers or cookies, retry failed requests, and balance each request on a shared connection.\nUse L4 for raw throughput or non-HTTP protocols; L7 for web and microservice routing."],
            ["Which load balancing algorithm would you choose?", "**Round robin** if servers and requests are uniform. **Least connections** (or least response time) when request durations vary a lot. **Weighted** variants for mixed hardware or canaries. **Consistent hashing** when the same key should hit the same node, as with caches, so adding a node moves only about 1/N of keys."],
            ["Why consistent hashing instead of hash mod N?", "With `hash(key) % N`, changing N remaps **most keys** (in the demo, ~75% when going from 3 to 4 nodes), which wipes out cache hit rates. With a **hash ring**, a new node takes over only the arc next to it, so roughly 1/N of keys move. **Virtual nodes** (many points per server) even out the load."],
            ["How does a load balancer know a server is unhealthy?", "**Active health checks**: it calls an endpoint like `/healthz` every few seconds and removes the server after N failures. **Passive checks**: it watches real traffic for errors and timeouts (outlier detection). Kubernetes splits this into **liveness** (restart me) and **readiness** (send me traffic) probes."]
          ]
        }
      ]
    },
    {
      g: "Reliability: Limits, Retries & Failures",
      items: [
        {
          id: "rate-limiting", t: "Rate limiting algorithms", level: "adv",
          tldr: "Token bucket allows controlled bursts, leaky bucket smooths output, and sliding windows fix fixed-window edge bursts.",
          points: [
            "Why: protect capacity, ensure fairness between tenants, stop abuse (brute force, scraping) and control cost. Limit by API key, user, IP or route.",
            "**Token bucket**: tokens refill at rate `r` up to capacity `b`; each request takes one. Allows bursts up to `b`, average rate `r`. Used by AWS API Gateway, Stripe-style limiters, Nginx `burst`.",
            "**Leaky bucket**: requests enter a queue that drains at a fixed rate; if the queue is full, drop. Output is perfectly smooth (traffic shaping), but bursts wait.",
            "**Fixed window counter**: count per clock window (e.g. per minute). Cheap, but a client can send `2×limit` across a window boundary.",
            "**Sliding window log**: keep timestamps of recent requests; exact but uses memory per request. **Sliding window counter**: weight the previous window's count by overlap; close to exact with two counters.",
            "Distributed: keep counters in **Redis** with atomic ops (`INCR` + `EXPIRE`, or a Lua script) so all instances share limits. Respond with **`429 Too Many Requests`** and `Retry-After`."
          ],
          table: {
            head: ["Algorithm", "Bursts", "Memory", "Accuracy", "Notes"],
            rows: [
              ["Token bucket", "Up to capacity", "2 numbers per key", "Good", "Most common for APIs"],
              ["Leaky bucket", "Queued, output smooth", "Queue per key", "Good", "Shaping; adds latency"],
              ["Fixed window", "2× at boundary", "1 counter per key", "Rough", "Simplest"],
              ["Sliding window log", "None beyond limit", "1 timestamp per request", "Exact", "Costly at high volume"],
              ["Sliding window counter", "Small error", "2 counters per key", "Approximate", "Good trade-off"]
            ]
          },
          code: [
            {
              title: "Token bucket and leaky bucket with a fake clock",
              lang: "py",
              src: `class TokenBucket:
    def __init__(self, capacity, refill_per_sec):
        self.capacity, self.rate = capacity, refill_per_sec
        self.tokens, self.last = capacity, 0.0

    def allow(self, now):
        self.tokens = min(self.capacity, self.tokens + (now - self.last) * self.rate)
        self.last = now
        if self.tokens >= 1:
            self.tokens -= 1
            return True
        return False


class LeakyBucket:
    """Queue that drains at a fixed rate; full queue -> reject."""
    def __init__(self, size, leak_per_sec):
        self.size, self.rate = size, leak_per_sec
        self.water, self.last = 0.0, 0.0

    def allow(self, now):
        self.water = max(0.0, self.water - (now - self.last) * self.rate)
        self.last = now
        if self.water + 1 <= self.size:
            self.water += 1
            return True
        return False


times = [0, 0, 0, 0, 0, 0.5, 1.0, 1.0, 1.0, 3.0]
tb, lb = TokenBucket(capacity=3, refill_per_sec=2), LeakyBucket(size=3, leak_per_sec=1)
print("t    token leaky")
for t in times:
    print(f"{t:<4} {'ok' if tb.allow(t) else '429':<5} {'ok' if lb.allow(t) else '429'}")`,
              out: `t    token leaky
0    ok    ok
0    ok    ok
0    ok    ok
0    429   429
0    429   429
0.5  ok    429
1.0  ok    ok
1.0  429   429
1.0  429   429
3.0  ok    ok`
            },
            {
              title: "Fixed window vs sliding window log",
              lang: "js",
              src: `function fixedWindow(limit, windowMs) {
  const counts = new Map();
  return (key, now) => {
    const k = key + ':' + Math.floor(now / windowMs);
    const n = (counts.get(k) || 0) + 1;
    counts.set(k, n);
    return n <= limit;
  };
}

function slidingLog(limit, windowMs) {
  const logs = new Map();
  return (key, now) => {
    const log = (logs.get(key) || []).filter(t => t > now - windowMs);
    const ok = log.length < limit;
    if (ok) log.push(now);
    logs.set(key, log);
    return ok;
  };
}

// limit 3 per 1000 ms; burst right before and right after the boundary
const times = [900, 950, 990, 1000, 1010, 1020];
const fw = fixedWindow(3, 1000), sw = slidingLog(3, 1000);
console.log('fixed  :', times.map(t => (fw('ip1', t) ? 'ok' : '429')).join(' '));
console.log('sliding:', times.map(t => (sw('ip1', t) ? 'ok' : '429')).join(' '));`,
              out: `fixed  : ok ok ok ok ok ok
sliding: ok ok ok 429 429 429`
            },
            {
              title: "429 response with standard hints",
              src: `HTTP/1.1 429 Too Many Requests
Retry-After: 30
Content-Type: application/problem+json

{"type":"about:blank","title":"Too Many Requests","detail":"Limit is 100 requests per minute"}`
            }
          ],
          tips: [
            "A per-instance in-memory limiter with N instances allows N× the limit. Use a shared store or divide the limit by N.",
            "Do the read-modify-write **atomically** in Redis (Lua script or `INCR`). A `GET` then `SET` from two instances races.",
            "Limit on the cheapest layer you can (edge/gateway) so rejected requests cost almost nothing. Fail **open** or **closed** if the limiter store is down; decide deliberately."
          ],
          qa: [
            ["Explain the token bucket algorithm.", "Each client has a bucket holding up to **b** tokens, refilled at **r** tokens per second. Each request removes one token; if the bucket is empty the request gets **429**. A quiet client builds up tokens, so it can **burst** up to b requests, but the long-run average can't exceed r.\nYou don't need a timer: store `tokens` and `lastRefill`, and top up lazily on each request."],
            ["Token bucket vs leaky bucket?", "**Token bucket** limits the average rate but **allows bursts** up to the bucket size; requests are served immediately or rejected. **Leaky bucket** puts requests in a queue that drains at a **constant rate**, so output is smooth and bursts are delayed or dropped.\nToken bucket suits APIs; leaky bucket suits traffic shaping toward a fragile downstream."],
            ["What is the problem with a fixed window counter?", "Counts reset at window boundaries, so a client can send the full limit at the end of one window and again at the start of the next: **2× the limit** in a short time. **Sliding window log** or **sliding window counter** fix this by looking back over the last N seconds instead of the clock window."],
            ["How would you design a distributed rate limiter?", "Put it at the **API gateway** or as middleware. Key by API key/user/IP plus route. Store state in **Redis**: a token bucket or sliding window counter updated by a **Lua script** so it's atomic. Return **429** with `Retry-After` (and optionally RateLimit headers).\nFor very high scale, use local token buckets that sync with Redis periodically, accepting small inaccuracy. Decide whether to fail open if Redis is down."],
            ["Rate limiting vs throttling vs load shedding?", "**Rate limiting** rejects a client that exceeds its quota (per-client fairness). **Throttling** usually means slowing or queueing requests instead of rejecting them. **Load shedding** is server-driven: when the whole service is overloaded it drops low-priority work (`503`) regardless of who sent it, to protect itself."]
          ]
        },
        {
          id: "idempotency-keys", t: "Idempotency keys & exactly-once effects", level: "adv",
          tldr: "The client sends a unique key with a non-idempotent request; the server stores the outcome and replays it for duplicates.",
          points: [
            "Problem: a `POST /payments` times out. Did it succeed? Retrying might **charge twice**; not retrying might lose the payment.",
            "Fix: the client generates a **unique key** (UUID v4) per logical operation and sends `Idempotency-Key: <key>`. Retries reuse the same key.",
            "Server: look up the key. Not seen → process and save (key, request hash, status, response). Seen and finished → **return the saved response**. Seen and in progress → `409 Conflict` (or wait).",
            "Store the key **atomically with the business write** (same DB transaction, or a unique constraint) so a crash can't leave the effect without the record.",
            "Reject a reused key with a **different payload** (`422`) to catch client bugs. Expire keys after a period (Stripe keeps them about 24 hours).",
            "Networks deliver **at least once**; 'exactly once' really means **at-least-once delivery + idempotent processing** (dedupe by id). The same idea applies to queue consumers and webhooks."
          ],
          code: [
            {
              title: "Client side",
              src: `POST /v1/payments HTTP/1.1
Host: api.example.com
Idempotency-Key: 4f9c2d1e-7a3b-4c55-9e1f-2b8d6a0c9e77
Content-Type: application/json

{"amount": 5000, "currency": "INR", "customer": "c_42"}`
            },
            {
              title: "Server-side idempotency middleware (in-memory version)",
              lang: "js",
              src: `const crypto = require('crypto');
const keys = new Map();          // in production: DB table with a unique key
let charges = 0;

function hash(body) {
  return crypto.createHash('sha256').update(JSON.stringify(body)).digest('hex');
}

function createPayment(key, body) {
  const fingerprint = hash(body);
  const saved = keys.get(key);
  if (saved) {
    if (saved.fingerprint !== fingerprint) return { status: 422, body: 'key reused with different body' };
    if (saved.inProgress) return { status: 409, body: 'request in progress' };
    return { ...saved.response, replayed: true };
  }
  keys.set(key, { fingerprint, inProgress: true });
  charges += 1;                                  // the side effect
  const response = { status: 201, body: { id: 'pay_' + charges, amount: body.amount } };
  keys.set(key, { fingerprint, inProgress: false, response });
  return response;
}

const body = { amount: 5000, currency: 'INR' };
console.log(createPayment('k-1', body));
console.log(createPayment('k-1', body));                 // network retry
console.log(createPayment('k-1', { amount: 9999 }));     // buggy client
console.log('charges made:', charges);`,
              out: `{ status: 201, body: { id: 'pay_1', amount: 5000 } }
{ status: 201, body: { id: 'pay_1', amount: 5000 }, replayed: true }
{ status: 422, body: 'key reused with different body' }
charges made: 1`
            }
          ],
          tips: [
            "Generate the key **once per user action** (e.g. when the checkout form loads), not per HTTP attempt, or retries will look like new requests.",
            "Scope keys per client/account so one tenant's key can't collide with another's.",
            "An `Idempotency-Key` header is being standardised by the IETF (still a draft); Stripe, PayPal and others already use the pattern."
          ],
          qa: [
            ["What is an idempotency key and why is it needed?", "A unique id the client attaches to a **non-idempotent** request such as a payment. The server records the key with the result; if the same key comes again (because of a timeout and retry), it **returns the stored result** instead of doing the work again.\nIt turns an unsafe `POST` into something you can **retry safely**."],
            ["How do you implement idempotency keys safely under concurrency?", "Insert the key into a table with a **unique constraint** before doing the work, marking it `in_progress`. A concurrent duplicate fails the insert and gets **409** or waits. Do the business write and save the response **in the same transaction** where possible. On success, store status and body; on a retryable failure, delete the key so the client can retry.\nAlso store a hash of the request to reject the same key with a different payload."],
            ["Can you get exactly-once delivery in a distributed system?", "Not at the transport level: with failures you choose **at-most-once** (may lose) or **at-least-once** (may duplicate). What systems call 'exactly once' is **at-least-once delivery plus idempotent or deduplicated processing**, e.g. idempotency keys, unique message ids, or upserts. Kafka's exactly-once works this way inside Kafka (idempotent producers plus transactions)."]
          ]
        },
        {
          id: "retries-backoff", t: "Retries, exponential backoff & jitter", level: "mid",
          tldr: "Retry only transient failures on idempotent calls, wait exponentially longer each time, add randomness, and cap the total.",
          points: [
            "Retry **transient** errors: connection resets, timeouts, `502`, `503`, `504`, `429`. Do **not** retry `400`, `401`, `403`, `404`, `422`: they will fail again.",
            "**Exponential backoff**: wait `base × 2^attempt`, capped at a maximum. Gives the dependency room to recover.",
            "**Jitter** spreads retries in time so thousands of clients don't hit the server at the same moment (**thundering herd**). AWS's analysis recommends **full jitter**: `sleep = random(0, min(cap, base × 2^attempt))`.",
            "Honour `Retry-After` when the server sends it (`429`, `503`).",
            "Cap retries (3–5) and use a **retry budget** (e.g. retries ≤ 10% of requests). Retry at **one layer** only: 3 retries at each of 3 layers is 27× load (**retry storm**).",
            "Only retry **idempotent** operations, or non-idempotent ones protected by an idempotency key."
          ],
          table: {
            head: ["Strategy", "Delay for attempt n", "Effect"],
            rows: [
              ["Constant", "`d`", "Simple; synchronised clients collide"],
              ["Exponential", "`min(cap, base·2^n)`", "Backs off, but clients still move in lockstep"],
              ["Full jitter", "`rand(0, min(cap, base·2^n))`", "Spreads load best; sometimes very short waits"],
              ["Equal jitter", "`x/2 + rand(0, x/2)`, x = exp delay", "Guaranteed minimum wait plus spread"],
              ["Decorrelated jitter", "`min(cap, rand(base, prev·3))`", "Grows from the previous sleep; also spreads well"]
            ]
          },
          code: {
            title: "Retry loop with full jitter (seeded so the output is stable)",
            lang: "py",
            src: `import random

random.seed(7)
BASE, CAP = 0.1, 2.0
RETRYABLE = {429, 502, 503, 504}

def backoff(attempt):
    return random.uniform(0, min(CAP, BASE * 2 ** attempt))

def call_with_retry(call, max_attempts=5):
    for attempt in range(max_attempts):
        status = call()
        if status < 400:
            return status, attempt + 1
        if status not in RETRYABLE or attempt == max_attempts - 1:
            return status, attempt + 1
        delay = backoff(attempt)
        print(f"  attempt {attempt + 1} got {status}, sleeping {delay:.3f}s")
        # time.sleep(delay) in real code
    return status, max_attempts

responses = iter([503, 503, 502, 200])
print("flaky service ->", call_with_retry(lambda: next(responses)))
print("bad request   ->", call_with_retry(lambda: 400))
print("caps without jitter:", [min(CAP, BASE * 2 ** n) for n in range(6)])`,
            out: `  attempt 1 got 503, sleeping 0.032s
  attempt 2 got 503, sleeping 0.030s
  attempt 3 got 502, sleeping 0.260s
flaky service -> (200, 4)
bad request   -> (400, 1)
caps without jitter: [0.1, 0.2, 0.4, 0.8, 1.6, 2.0]`
          },
          tips: [
            "Put the **overall deadline** above the retry loop: retries must stop when the caller's deadline is near, not just after N attempts.",
            "Retries hide problems. Emit a metric per retry so you notice a dependency degrading."
          ],
          qa: [
            ["Why add jitter to exponential backoff?", "Without jitter, all clients that failed at the same moment retry at exactly the same moments (1s, 2s, 4s...), creating synchronized **spikes** that can keep the server down. **Jitter** randomises each wait so retries spread out evenly. AWS's study showed **full jitter** cuts total work and completion time compared with plain exponential backoff."],
            ["Which errors should you retry?", "Retry **transient** failures: timeouts, connection errors, `429`, `502`, `503`, `504`, sometimes `500` for idempotent reads. Don't retry **client errors** (`400`, `401`, `403`, `404`, `409`, `422`): the same request will fail again. And only retry non-idempotent calls if they carry an **idempotency key**."],
            ["What is a retry storm and how do you prevent it?", "When a dependency slows down, every caller retries, multiplying the load exactly when the dependency is weakest. With retries at several layers, the effect multiplies (3 layers × 3 retries = 27 calls).\nPrevent it with **retries at one layer only**, **retry budgets**, backoff with jitter, honouring `Retry-After`, and **circuit breakers** that stop calls entirely."]
          ]
        },
        {
          id: "timeouts-circuit-breaker", t: "Timeouts, circuit breakers & bulkheads", level: "adv",
          tldr: "Never wait forever: bound every call with a timeout, stop calling broken dependencies, and isolate resources so one failure can't sink everything.",
          points: [
            "Without timeouts, a slow dependency ties up threads and connections until the caller runs out and fails too: a **cascading failure**.",
            "Set **connect** and **read/request** timeouts on every HTTP client, DB driver and pool. Base them on the dependency's p99 latency, not on guesses.",
            "**Deadline propagation**: pass the remaining time budget downstream (gRPC deadlines, a header) so inner calls don't keep working after the caller gave up.",
            "**Circuit breaker**: **closed** (calls pass, failures counted) → **open** after a failure threshold (calls fail fast, no network) → **half-open** after a cool-down (a few trial calls) → closed on success, open again on failure.",
            "**Bulkheads**: separate thread/connection pools per dependency, so a slow payment service can't eat the pool used for search.",
            "**Fallbacks** when open: cached data, defaults, a degraded feature, or a clear error. Libraries: Resilience4j (Java), Polly (.NET), opossum (Node); service meshes (Envoy/Istio) do outlier detection at the proxy."
          ],
          code: {
            title: "Circuit breaker state machine with a fake clock",
            lang: "js",
            src: `class CircuitBreaker {
  constructor({ failureThreshold = 3, coolDownMs = 1000 } = {}) {
    Object.assign(this, { failureThreshold, coolDownMs });
    this.state = 'CLOSED'; this.failures = 0; this.openedAt = 0;
  }
  call(fn, now) {
    if (this.state === 'OPEN') {
      if (now - this.openedAt < this.coolDownMs) return 'fast-fail';
      this.state = 'HALF_OPEN';                 // let one trial call through
    }
    try {
      const result = fn();
      this.state = 'CLOSED'; this.failures = 0;
      return result;
    } catch (e) {
      this.failures += 1;
      if (this.state === 'HALF_OPEN' || this.failures >= this.failureThreshold) {
        this.state = 'OPEN'; this.openedAt = now;
      }
      return 'error';
    }
  }
}

const cb = new CircuitBreaker({ failureThreshold: 3, coolDownMs: 1000 });
const down = () => { throw new Error('timeout'); };
const up = () => 'ok';
const plan = [[0, down], [10, down], [20, down], [30, down], [500, up],
              [1100, down], [1200, up], [2200, up], [2300, up]];
for (const [t, fn] of plan) {
  const r = cb.call(fn, t);
  console.log(String(t).padStart(4), r.padEnd(9), cb.state);
}`,
            out: `   0 error     CLOSED
  10 error     CLOSED
  20 error     OPEN
  30 fast-fail OPEN
 500 fast-fail OPEN
1100 error     OPEN
1200 fast-fail OPEN
2200 ok        CLOSED
2300 ok        CLOSED`
          },
          hood: {
            impl: "A breaker is a small state machine wrapped around a remote call, usually tracking a sliding window of results.",
            diagram: `            failures ≥ threshold
   ┌────────┐ ─────────────────────▶ ┌────────┐
   │ CLOSED │                        │  OPEN  │ calls fail fast
   └────────┘ ◀──────┐               └────────┘
        ▲            │                   │
        │ trial      │                   │ cool-down elapsed
        │ succeeds   │                   ▼
        │            │  trial fails ┌───────────┐
        └────────────┴───────────── │ HALF-OPEN │
                     (back to OPEN) └───────────┘
                                   few trial calls`,
            points: [
              "Production breakers (e.g. Resilience4j) use a **failure-rate threshold** over a sliding window with a minimum number of calls, plus a **slow-call** threshold, instead of a simple count.",
              "Fail-fast responses are cheap, so the caller keeps its threads free and the struggling dependency gets breathing room.",
              "Emit metrics on state changes; an open breaker is a strong alert signal."
            ]
          },
          tips: [
            "Timeouts must shrink going inward: edge 10s > service A 5s > service B 2s. If an inner timeout is longer than the outer one, the inner work is wasted.",
            "A breaker per **dependency** (or per host), not one global breaker for everything."
          ],
          qa: [
            ["What is the circuit breaker pattern?", "A wrapper around calls to a dependency that tracks failures. **Closed**: calls go through. When failures pass a threshold it goes **open** and fails fast without calling. After a cool-down it goes **half-open** and lets a few trial calls through; success closes it, failure opens it again.\nIt prevents **cascading failures** and gives the dependency time to recover."],
            ["Why are timeouts so important in a microservice architecture?", "Every request holds resources (a thread, a connection, memory) while it waits. Without a **timeout**, a slow dependency makes callers pile up waiting until they exhaust their pools and start failing too, and the failure spreads upstream. Timeouts bound the damage, and with retries and breakers they let the system degrade gracefully."],
            ["What is the bulkhead pattern?", "Named after ship compartments: **isolate resources per dependency or per workload** (separate thread pools, connection pools, or even separate instances) so if one part floods, the others keep working. E.g. a 20-thread pool for the slow reports service can't starve the checkout path."],
            ["Your service's p99 latency spikes when a downstream dependency slows. What do you do?", "Short term: check **timeouts** are set and lower than the caller's, add a **circuit breaker** with a fallback (cached or default data), and make sure retries have backoff and a budget. Isolate the dependency with a **bulkhead**.\nLonger term: cache its responses, call it asynchronously if the user doesn't need the result immediately, or use **hedged requests** for idempotent reads."]
          ]
        }
      ]
    },
    {
      g: "Architecture & Processing",
      items: [
        {
          id: "monolith-microservices", t: "Monolith vs microservices", level: "mid",
          tldr: "Microservices trade in-process simplicity for independent deploys and scaling; choose them for organisational scale, not fashion.",
          points: [
            "**Monolith**: one deployable unit, one process, usually one database. Simple to build, test, debug and deploy; in-process calls are fast and transactional.",
            "**Modular monolith**: one deployable, but strict module boundaries inside. A good default and an easy path to extracting services later.",
            "**Microservices**: small services around business capabilities, each owning **its own data**, deployed independently, talking over the network (REST, gRPC, events).",
            "Costs: network latency and failures, **distributed transactions** (sagas instead of ACID across services), eventual consistency, tracing and ops overhead, versioned contracts.",
            "Conway's law: system structure mirrors team structure. Microservices pay off when many teams need to ship independently.",
            "Anti-patterns: a **distributed monolith** (services must deploy together), shared databases between services, chatty synchronous call chains."
          ],
          table: {
            head: ["Aspect", "Monolith", "Microservices"],
            rows: [
              ["Deployment", "One unit, all or nothing", "Per service, independent"],
              ["Scaling", "Scale the whole app", "Scale hot services only"],
              ["Data", "One DB, ACID transactions", "DB per service, sagas, eventual consistency"],
              ["Failure", "One bug can crash everything", "Partial failures; needs resilience patterns"],
              ["Debugging", "Stack traces, one log", "Distributed tracing, correlation ids"],
              ["Team fit", "Small team, early product", "Many teams, clear domain boundaries"],
              ["Tech stack", "One stack", "Per-service choice (but costs standardisation)"]
            ]
          },
          tips: [
            "Say 'start with a modular monolith and extract services where there is a clear scaling or team reason'. Interviewers like pragmatic answers.",
            "Use the **strangler fig** pattern to migrate: put a proxy in front, route one capability at a time to a new service."
          ],
          qa: [
            ["Monolith vs microservices: when would you choose each?", "**Monolith** (ideally modular) for a small team or a new product: faster to build, simpler ops, real transactions. **Microservices** when several teams must deploy independently, parts of the system have very different scaling needs, or fault isolation matters.\nThe cost is distributed-systems complexity: network failures, data consistency, tracing, platform work."],
            ["How do you handle a transaction that spans multiple services?", "Avoid two-phase commit; use a **saga**: a sequence of local transactions, each publishing an event or called by an orchestrator, with **compensating actions** to undo earlier steps on failure (refund the payment if inventory fails).\nUse the **transactional outbox** pattern so the DB write and the event publish can't diverge."],
            ["What is a distributed monolith?", "A system split into services that are still **tightly coupled**: they share a database, must be deployed together, or call each other synchronously in long chains. You get the network costs of microservices with none of the independence. Signs: lockstep releases and one service's outage taking down all others."],
            ["How do services find and talk to each other?", "**Service discovery**: a registry (Consul, Eureka) or platform DNS (Kubernetes Services) maps names to healthy instances. Communication is **sync** (REST, gRPC) for queries that need an answer now, or **async** (Kafka, RabbitMQ, SQS) for events and commands that can happen later. A service mesh (Istio, Linkerd) can add mTLS, retries and metrics without code changes."]
          ]
        },
        {
          id: "sync-async", t: "Synchronous vs asynchronous processing", level: "mid",
          tldr: "Do the minimum in the request; push slow, spiky or failure-prone work to a queue and process it in the background.",
          points: [
            "**Synchronous**: the client waits while the server does all the work. Simple, consistent, immediate errors, but latency adds up and failures propagate.",
            "**Asynchronous**: the server validates, stores a job or publishes an event, returns **`202 Accepted`** (or `201` for the record), and **workers** do the rest.",
            "Good async candidates: emails, image/video processing, reports, webhooks to third parties, search indexing, anything slow or rate-limited downstream.",
            "Queues (RabbitMQ, SQS) **buffer spikes** (load levelling), decouple producers from consumers, and allow retries with a **dead-letter queue** (DLQ) for poison messages.",
            "Delivery is usually **at-least-once**, so consumers must be **idempotent**. Ordering is often only per partition/key.",
            "Clients learn the result by **polling** a status URL, **webhooks**, WebSockets or SSE."
          ],
          table: {
            head: ["", "Synchronous", "Asynchronous (queue)"],
            rows: [
              ["Client waits for", "The full result", "An acknowledgement"],
              ["Latency seen by user", "Sum of all work", "Just accept + enqueue"],
              ["Coupling", "Caller needs callee up now", "Producer and consumer decoupled in time"],
              ["Spikes", "Hit the backend directly", "Absorbed by the queue"],
              ["Consistency", "Immediate", "Eventual"],
              ["Debugging", "Simple call stack", "Need correlation ids and queue metrics"]
            ]
          },
          code: {
            title: "Accept fast, process in a background worker",
            lang: "js",
            src: `const queue = [];
const jobs = new Map();
let nextId = 1;

function handleUpload(file) {                // the HTTP handler
  const id = 'job-' + nextId++;
  jobs.set(id, { status: 'queued' });
  queue.push({ id, file });
  return { status: 202, location: '/jobs/' + id };
}

async function worker() {
  while (queue.length) {
    const { id, file } = queue.shift();
    jobs.get(id).status = 'processing';
    await new Promise(r => setTimeout(r, 10));   // slow work (resize video...)
    Object.assign(jobs.get(id), { status: 'done', result: file + '.mp4' });
  }
}

console.log(handleUpload('talk'));
console.log(handleUpload('demo'));
console.log('right after accept:', jobs.get('job-1'));
worker().then(() => {
  console.log('later:', jobs.get('job-1'), jobs.get('job-2').status);
});`,
            out: `{ status: 202, location: '/jobs/job-1' }
{ status: 202, location: '/jobs/job-2' }
right after accept: { status: 'queued' }
later: { status: 'done', result: 'talk.mp4' } done`
          },
          tips: [
            "Writing to the DB and then publishing to the queue can half-fail. Use the **transactional outbox**: write the event into an outbox table in the same transaction, and a relay publishes it.",
            "Watch **queue depth and age of oldest message**; they are the best signals for scaling workers."
          ],
          qa: [
            ["When would you make an operation asynchronous?", "When it is **slow** (seconds or more), **spiky**, depends on an **unreliable or rate-limited** third party, or the user doesn't need the result to continue: sending emails, generating reports, transcoding, webhooks. Return **202** with a status URL, process with workers, and notify by polling, webhook or push."],
            ["What happens if a message is processed twice?", "With **at-least-once** delivery it will happen eventually (worker crashes after doing the work but before acking). Make consumers **idempotent**: dedupe by message id in a processed-messages table, use upserts, or make operations naturally idempotent (set status = PAID instead of increment)."],
            ["What is a dead-letter queue?", "A separate queue where messages go after failing processing **N times**. It stops a **poison message** from blocking or endlessly retrying in the main queue, and keeps it for inspection and replay after a fix. Alert on DLQ size."],
            ["Message queue vs event stream (RabbitMQ vs Kafka)?", "A **queue** (RabbitMQ, SQS) delivers each message to **one consumer** and deletes it after ack; good for task distribution. An **event log** (Kafka) keeps an ordered, retained log per partition; many consumer groups read it independently and can **replay** it. Use queues for jobs, logs for event-driven architectures and streaming."]
          ]
        },
        {
          id: "twelve-factor", t: "The Twelve-Factor App", level: "basic",
          tldr: "A checklist for building portable, scalable, cloud-friendly services: config in env, stateless processes, disposable instances.",
          points: [
            "I **Codebase**: one repo per app, many deploys. II **Dependencies**: declare and isolate them (lock files, no system-wide installs).",
            "III **Config**: anything that varies per environment goes in **environment variables**, never in code. IV **Backing services**: DBs, caches, queues are attached resources swapped by changing config.",
            "V **Build, release, run**: separate stages; a release = build + config, immutable and versioned. VI **Processes**: stateless, share-nothing; state in backing services.",
            "VII **Port binding**: the app is self-contained and exports HTTP by binding a port. VIII **Concurrency**: scale out by running more processes.",
            "IX **Disposability**: fast startup, **graceful shutdown** on `SIGTERM`. X **Dev/prod parity**: keep environments similar (same backing services).",
            "XI **Logs**: write to **stdout** as an event stream; the platform collects them. XII **Admin processes**: run one-off tasks (migrations) as separate processes with the same code and config."
          ],
          code: {
            title: "Config from env and graceful shutdown (illustrative Node)",
            src: `const http = require('http');

const config = {
  port: Number(process.env.PORT || 8080),
  databaseUrl: process.env.DATABASE_URL,          // III: config in env
  logLevel: process.env.LOG_LEVEL || 'info',
};
if (!config.databaseUrl) throw new Error('DATABASE_URL is required');

const server = http.createServer(handler).listen(config.port);  // VII
console.log(JSON.stringify({ msg: 'started', port: config.port })); // XI

process.on('SIGTERM', () => {                     // IX: disposability
  console.log(JSON.stringify({ msg: 'draining' }));
  server.close(() => process.exit(0));            // finish in-flight requests
  setTimeout(() => process.exit(1), 10000).unref();
});`
          },
          tips: [
            "Secrets in env vars are a 12-factor idea, but in practice inject them from a secret manager (Vault, AWS Secrets Manager, Kubernetes Secrets) instead of hardcoding them in deployment files.",
            "Graceful shutdown order: fail readiness → stop accepting → finish in-flight requests → close DB pools → exit."
          ],
          qa: [
            ["What is the Twelve-Factor App?", "A methodology from Heroku engineers for building **SaaS apps that are portable and easy to scale**: one codebase, explicit dependencies, **config in the environment**, backing services as attached resources, separate build/release/run, **stateless processes**, port binding, scale by processes, disposability, dev/prod parity, **logs as event streams**, and admin tasks as one-off processes.\nIt maps closely to how containers and Kubernetes work."],
            ["Why should config be stored in environment variables?", "So the **same build artifact** runs in every environment; only config changes. It keeps secrets out of the repo and makes it impossible to accidentally ship dev settings to prod. The test: could you open-source the code right now without leaking credentials?"],
            ["What does 'disposability' mean and how do you implement it?", "Processes can be **started or stopped at any moment**: fast boot, and graceful shutdown on `SIGTERM`. Implement it by stopping new work, finishing in-flight requests within a deadline, returning unfinished jobs to the queue, and closing connections. Kubernetes sends SIGTERM, waits `terminationGracePeriodSeconds` (30s by default), then SIGKILLs."]
          ]
        },
        {
          id: "request-journey", t: "What happens when a request hits your server", level: "adv",
          tldr: "DNS, TCP/QUIC and TLS, edge/CDN, load balancer, reverse proxy, the app's middleware and handler, data stores, then the response travels back.",
          points: [
            "**DNS**: browser/OS cache, then a recursive resolver, then root → TLD → authoritative servers. Result: an IP (often an anycast CDN or LB address).",
            "**Connection**: TCP 3-way handshake + TLS 1.3 handshake (1 RTT; cert checked, ALPN picks `h2`) — or one QUIC handshake for HTTP/3.",
            "**Edge**: CDN/WAF checks cache, blocks attacks, may serve the response. On a miss it forwards to the origin **load balancer**, which picks a healthy instance.",
            "**Server**: the kernel accepts the socket into a backlog; the runtime (thread pool / event loop) reads it; the framework parses HTTP and runs **middleware** (logging, request id, auth, rate limit, body parsing, validation) then the **router** finds the handler.",
            "**Handler**: business logic, cache lookups, DB queries over a **connection pool**, calls to other services (with timeouts). Then serialise, set headers (status, caching, cookies), compress, write.",
            "Response goes back through the same chain; access logs, metrics and traces are recorded at each hop. Keep-alive keeps the connection open for the next request."
          ],
          code: {
            title: "Seeing the phases with curl",
            lang: "bash",
            src: `curl -sv -o /dev/null https://api.example.com/health 2>&1 | grep -E '^\\*|^>|^<' | head -20

# Timing breakdown per phase
curl -s -o /dev/null https://api.example.com/health -w '
dns:        %{time_namelookup}s
tcp:        %{time_connect}s
tls:        %{time_appconnect}s
first byte: %{time_starttransfer}s
total:      %{time_total}s
'`
          },
          hood: {
            impl: "Each hop adds latency and a place to fail; good answers name the hops and what each one can do.",
            diagram: `Browser
  │ 1. DNS lookup: api.example.com → 203.0.113.10
  │ 2. TCP + TLS (or QUIC) handshake, ALPN picks h2
  ▼
┌──────────────┐  3. cache hit? return. WAF, DDoS shield
│ CDN / edge   │
└──────┬───────┘  miss
       ▼
┌──────────────┐  4. TLS termination, health-checked
│ Load balancer│     backend picked (L7: by path/host)
└──────┬───────┘
       ▼
┌──────────────┐  5. reverse proxy (nginx/envoy): buffering,
│ App instance │     then runtime → framework
│ ┌──────────┐ │  6. middleware: request id, logging, auth,
│ │middleware│ │     rate limit, body parse, validation
│ ├──────────┤ │  7. router → controller/handler
│ │ handler  │─┼──▶ cache (Redis) / DB pool / other services
│ └──────────┘ │  8. serialise, headers, compress
└──────────────┘
       │ 9. response flows back; logs, metrics, traces`,
            points: [
              "Latency budget: DNS and handshakes are paid once per connection, which is why keep-alive, connection pools and CDNs matter so much.",
              "The **request id / trace id** created at the edge should be passed to every hop and every log line.",
              "Most slow requests are slow in step 7: N+1 queries, missing indexes, pool exhaustion, or a slow downstream without a timeout."
            ]
          },
          tips: [
            "In an interview, go layer by layer and pause to ask how deep they want each layer. Then mention caching and failure handling at each hop.",
            "Know what a `502` or `504` at the LB means in this chain: the hop behind it crashed or was too slow."
          ],
          qa: [
            ["What happens when you type a URL and press Enter?", "The browser parses the URL and checks HSTS and its caches. **DNS** resolves the host to an IP. It opens a **TCP connection and does a TLS handshake** (or QUIC for HTTP/3), verifying the certificate. It sends an **HTTP request**; it hits a CDN, then a load balancer, then an app server that runs middleware and a handler, which may query caches and databases. The **response** comes back with status, headers and body; the browser parses HTML, fetches CSS/JS/images (reusing connections), builds the DOM and CSSOM, lays out and paints."],
            ["Walk through what happens inside the server when a request arrives.", "The OS accepts the TCP connection and queues it. The runtime's **thread pool or event loop** reads bytes; the HTTP parser builds a request object. A **middleware chain** runs: request id and logging, auth, rate limits, body parsing, validation. The **router** matches the path and method to a handler, which runs business logic using a **DB connection pool**, caches and other services. The result is serialised, headers set, the response written, and metrics/logs/traces emitted."],
            ["A user says the API is slow. How do you find out where the time goes?", "Measure per hop. On the client, `curl -w` shows DNS, connect, TLS and time-to-first-byte. On the server, **distributed tracing** (OpenTelemetry) shows time per span: middleware, DB queries, downstream calls. Check LB and proxy logs for upstream response time vs total. Then look at usual suspects: slow queries/N+1, pool waits, GC pauses, a slow dependency, or cold caches."],
            ["How would you design an API to handle 10× traffic tomorrow?", "Make app servers **stateless** and autoscale behind a **load balancer**. Put a **CDN** and HTTP caching in front of cacheable reads, and Redis behind them. Add **rate limits** and **load shedding** to protect the core. Move slow work to **queues**. Scale the database with read replicas, connection pooling and indexes. Set **timeouts, retries with jitter and circuit breakers** on every dependency. Then load test to find the next bottleneck."]
          ]
        }
      ]
    }
  ]
});
