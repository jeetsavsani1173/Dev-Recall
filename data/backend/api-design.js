/* Dev Recall — API Design: REST, GraphQL, gRPC interview cheat sheet.
   Sources consulted: RFC 9110 (HTTP Semantics), RFC 9457 (Problem Details), RFC 5789, RFC 6902,
   RFC 7396, RFC 6455, IETF httpapi drafts (Idempotency-Key, RateLimit headers), Roy Fielding's
   dissertation, Martin Fowler on the Richardson Maturity Model, OpenAPI 3.1/3.2 spec, graphql.org,
   GraphQL DataLoader docs, grpc.io and protobuf.dev, MDN (SSE, WebSockets, HTTP status codes),
   Standard Webhooks, and common question lists (GeeksforGeeks, InterviewBit, roadmap.sh).
   Written in our own words. Every snippet with `out` is executed by tools/check.mjs and must print
   exactly that output. */
DR.register({
  id: "api-design",
  module: "backend",
  title: "API Design: REST, GraphQL, gRPC",
  sub: "Resources, status codes, pagination, errors, idempotency, GraphQL, gRPC, real-time and evolution",
  lang: "json",
  intro: "API design rounds check whether you can build an interface **other teams can use safely for years**. Expect questions on REST basics (methods, status codes, naming), then practical design: pagination, errors, idempotency, versioning and rate limits. Senior rounds add GraphQL and gRPC trade-offs, real-time options, webhooks and how to change an API without breaking clients. Read the 15-minute revision first, then use **Quiz** mode and answer out loud.",
  quick: [
    "REST = an architectural style (Fielding, 2000): client-server, **stateless**, cacheable, uniform interface, layered system, optional code-on-demand.",
    "Richardson Maturity Model: L0 one endpoint (RPC over HTTP) → L1 resources → L2 HTTP verbs + status codes → L3 hypermedia (HATEOAS). Most \"REST\" APIs are L2.",
    "URLs name **resources with plural nouns** (`/orders/42/items`); the HTTP method is the verb. Use kebab-case paths and keep nesting shallow.",
    "**Safe** = no state change (GET, HEAD, OPTIONS). **Idempotent** = same effect if repeated (safe ones + PUT, DELETE). POST and PATCH are not guaranteed idempotent.",
    "Key codes: 200 OK, 201 Created + `Location`, 202 Accepted, 204 No Content, 400, 401 (who are you?), 403 (not allowed), 404, 409 Conflict, 412, 422, 429, 500, 502, 503, 504.",
    "**PUT replaces** the whole resource; **PATCH changes part** of it (JSON Merge Patch RFC 7396 or JSON Patch RFC 6902).",
    "Versioning: URI (`/v1`) is most common and simplest; header/media-type versioning keeps URLs clean. Avoid breaking changes so you rarely need a new version.",
    "**Offset** pagination is simple but slow on deep pages and skips or repeats rows when data changes. **Cursor (keyset)** is stable and uses an index: `WHERE (created_at, id) < (?, ?)`.",
    "Errors: use **RFC 9457 Problem Details** (`application/problem+json` with `type`, `title`, `status`, `detail`, `instance`) plus your own fields like `errors[]`.",
    "**Idempotency-Key** header on POST: the server stores key → response, replays it on retry, returns 422 if the key is reused with a different body and 409 if the first call is still running.",
    "Rate limits: reply **429 Too Many Requests** with `Retry-After`. Common headers are `X-RateLimit-Limit/Remaining/Reset`; the IETF `RateLimit` / `RateLimit-Policy` fields are still a draft.",
    "GraphQL: one endpoint, typed **schema**, client picks fields. Query = read, Mutation = write, Subscription = server push. Watch out for **N+1** (fix with DataLoader) and query cost.",
    "gRPC: **Protocol Buffers over HTTP/2**, generated clients, deadlines, 4 call types (unary, server-stream, client-stream, bidi). Great for service-to-service, needs gRPC-Web/Connect in browsers.",
    "Real-time: **long polling** (simple, works everywhere), **SSE** (server → client text over HTTP, auto-reconnect), **WebSockets** (full duplex, binary, more ops work).",
    "Webhooks: sign the raw body with **HMAC-SHA256** plus a timestamp, verify with a constant-time compare, retry with exponential backoff, and make receivers idempotent by event id.",
    "Backward compatible = **add, don't change or remove**: new optional fields and endpoints are safe; renaming, removing, retyping or making a field required is breaking. Clients must ignore unknown fields."
  ],
  groups: [
    {
      g: "REST Foundations",
      items: [
        {
          id: "rest-constraints", t: "REST constraints & Richardson maturity", level: "basic",
          tldr: "REST is a set of constraints, not a protocol. The Richardson model measures how far an HTTP API follows them.",
          points: [
            "Roy Fielding defined REST in his 2000 dissertation. It describes how the web scales: **client-server, stateless, cacheable, uniform interface, layered system** and optional **code on demand**.",
            "**Stateless** means each request carries everything needed to handle it (auth token, ids, paging info). The server keeps no client session, so any instance can serve any request.",
            "**Uniform interface** has four parts: resources are identified by URIs, you change them through representations (JSON), messages are self-descriptive (method, headers, media type), and hypermedia drives state (HATEOAS).",
            "**Cacheable**: responses say whether they can be cached (`Cache-Control`, `ETag`). **Layered**: clients cannot tell if they talk to the origin, a CDN, a proxy or a gateway.",
            "The **Richardson Maturity Model** (described by Martin Fowler) has 4 levels. Level 2 (resources + verbs + status codes) is what most teams mean by REST. Level 3 adds links.",
            "REST is not tied to JSON or even HTTP in theory, but in practice it means resource-oriented JSON over HTTP."
          ],
          table: {
            title: "Richardson Maturity Model",
            head: ["Level", "Name", "What it looks like"],
            rows: [
              ["0", "Swamp of POX", "One URL, everything is `POST /api` with an action in the body (like SOAP or JSON-RPC)"],
              ["1", "Resources", "Separate URLs (`/orders/42`) but still one verb for everything"],
              ["2", "HTTP verbs", "GET/POST/PUT/PATCH/DELETE used correctly, real status codes, caching works"],
              ["3", "Hypermedia controls", "Responses include links to the next allowed actions (HATEOAS)"]
            ]
          },
          code: {
            title: "Level 0 vs Level 2",
            lang: "text",
            src: `# Level 0: RPC style, one endpoint, verb hidden in the body
POST /api        {"action": "getOrder",    "id": 42}
POST /api        {"action": "cancelOrder", "id": 42}
→ 200 OK         {"error": "not found"}     # status code tells you nothing

# Level 2: resources + HTTP verbs + status codes
GET    /orders/42          → 200 OK  (or 404 Not Found)
POST   /orders             → 201 Created, Location: /orders/43
PATCH  /orders/42          → 200 OK  {"status": "CANCELLED"}
DELETE /orders/42          → 204 No Content`
          },
          tips: [
            "Do not claim an API is \"RESTful\" just because it uses JSON over HTTP. If every call is `POST /doSomething`, that is RPC.",
            "Statelessness is about **application session state**. A database is still stateful; that is fine."
          ],
          qa: [
            ["What is REST and what are its constraints?", "**REST** (Representational State Transfer) is an architectural style from Roy Fielding's 2000 dissertation. Its constraints are client-server, statelessness, cacheability, a uniform interface, a layered system and optional code on demand.\nFollowing them gives you scalability (any server can handle any request), visibility (proxies and caches understand the traffic) and independent evolution of client and server."],
            ["What does \"stateless\" mean in REST, and why does it matter?", "**Stateless** means the server does not remember anything about the client between requests. Each request carries its own auth token and context.\nIt matters because any instance behind a load balancer can serve any request, so you can scale horizontally and restart servers freely. Sticky sessions are not needed."],
            ["Explain the Richardson Maturity Model.", "It grades HTTP APIs in four levels. **Level 0**: one endpoint, everything is POST (RPC). **Level 1**: individual resources with their own URLs. **Level 2**: correct HTTP verbs and status codes. **Level 3**: hypermedia controls, where responses include links to the next actions.\nMost production APIs stop at Level 2, which already gives caching and clear semantics."],
            ["REST vs SOAP?", "**SOAP** is a protocol with a strict XML envelope, WSDL contracts and WS-* standards (security, transactions). It is usually RPC over POST.\n**REST** is a lighter style that uses HTTP itself (methods, status codes, caching) and usually JSON. REST is the default for public web APIs; SOAP remains in older enterprise and banking systems."]
          ],
          hood: {
            impl: "Each Richardson level reuses more of HTTP: first URLs, then methods and status codes, then links. Each step lets generic infrastructure (caches, proxies, clients) understand more.",
            diagram: `            ┌───────────────────────────────────────┐
 Level 3    │ Hypermedia: _links tell client what's │  ← discoverable
            │ next (cancel, pay, track)             │
            ├───────────────────────────────────────┤
 Level 2    │ HTTP verbs + status codes             │  ← cacheable GETs,
            │ GET /orders/42 → 200 / 404            │    safe retries
            ├───────────────────────────────────────┤
 Level 1    │ Resources: /orders/42, /users/7       │  ← addressable
            ├───────────────────────────────────────┤
 Level 0    │ POST /api {"action": "..."}           │  ← HTTP as a tunnel
            └───────────────────────────────────────┘`,
            points: [
              "At Level 0, a CDN cannot cache anything because every call is a POST to the same URL.",
              "At Level 2, a GET can be cached by URL and an idempotent PUT or DELETE can be retried by a proxy or client library safely.",
              "Level 3 moves workflow knowledge to the server; clients follow links instead of building URLs."
            ]
          }
        },
        {
          id: "resource-naming", t: "Resource naming & URL design", level: "basic",
          tldr: "URLs are nouns for resources, HTTP methods are the verbs, and query strings filter collections.",
          points: [
            "Use **plural nouns** for collections and an id for one item: `/users`, `/users/7`. Keep the same plural form everywhere.",
            "Show relationships with **one level of nesting**: `/users/7/orders`. Deeper chains (`/a/1/b/2/c/3`) are fragile; give sub-resources their own top-level URL when they have a global id.",
            "Use **lowercase kebab-case** paths (`/payment-methods`), no trailing slash, no file extensions. JSON field names should follow one style (camelCase or snake_case) consistently.",
            "Do not put verbs in paths (`/getUser`, `/createOrder`). For real actions that are not CRUD, model them as a **sub-resource** or a controller resource: `POST /orders/42/cancellation` or `POST /orders/42:cancel` (Google AIP style).",
            "Use query parameters for **filtering, sorting, paging and field selection**, not for identifying the resource.",
            "Never expose internal details like database table names or auto-increment ids if they leak business data; UUIDs or prefixed ids (`ord_8fK2`) are common."
          ],
          table: {
            title: "Good vs bad URLs",
            head: ["Bad", "Better", "Why"],
            rows: [
              ["`GET /getAllUsers`", "`GET /users`", "The method is already the verb"],
              ["`POST /user/create`", "`POST /users`", "Plural collection, POST creates"],
              ["`GET /users/7/orders/9/items/3/notes`", "`GET /order-items/3/notes`", "Shallow nesting is easier to evolve"],
              ["`POST /orders/42/delete`", "`DELETE /orders/42`", "Use the matching HTTP method"],
              ["`GET /users?id=7`", "`GET /users/7`", "Identity goes in the path, filters in the query"]
            ]
          },
          code: {
            title: "A typical resource layout",
            lang: "text",
            src: `GET    /users                      list users (filters, paging in query)
POST   /users                      create a user
GET    /users/{userId}             read one user
PUT    /users/{userId}             replace a user
PATCH  /users/{userId}             partially update a user
DELETE /users/{userId}             delete a user
GET    /users/{userId}/orders      orders that belong to the user
POST   /orders/{orderId}/refunds   action modelled as a sub-resource
GET    /search?q=shoes&type=product   cross-resource search endpoint`
          },
          tips: [
            "Singleton sub-resources are fine in singular: `/users/7/profile`, `/me`.",
            "Pick one casing for JSON fields and enforce it with a linter (for example Spectral on your OpenAPI file)."
          ],
          qa: [
            ["How do you name REST endpoints?", "Use **plural nouns** for collections and an id for an item (`/products/12`). Let the HTTP method express the action. Use kebab-case, keep nesting to one level for ownership (`/users/7/orders`), and use query parameters for filtering, sorting and paging.\nThe goal is that a developer can guess the URL without reading docs."],
            ["How would you model an action like \"cancel order\" or \"send email\" in REST?", "First try to see it as a **state change**: `PATCH /orders/42 {\"status\": \"CANCELLED\"}`. If the action has its own data or lifecycle, model it as a **sub-resource**: `POST /orders/42/cancellations` returns 201 and you can GET it later.\nSome style guides (Google AIP-136) allow custom methods like `POST /orders/42:cancel`. What matters is being consistent."],
            ["Should you nest resources deeply, like `/customers/1/orders/2/items/3`?", "No. **Deep nesting** couples URLs to one access path and becomes painful when relationships change. Nest one level to show ownership, and expose items with a global id at the top level (`/order-items/3`)."]
          ]
        },
        {
          id: "methods-status", t: "HTTP methods & status code mapping", level: "basic",
          tldr: "Pick the method for its safety and idempotency guarantees, and return the status code that tells the client exactly what happened.",
          points: [
            "**Safe** methods (GET, HEAD, OPTIONS) must not change server state, so crawlers, caches and prefetchers can call them freely.",
            "**Idempotent** methods (safe ones plus PUT and DELETE) have the same effect whether called once or ten times. Clients and proxies may retry them after a timeout.",
            "**POST** creates or triggers processing and is not idempotent. **PATCH** is not guaranteed idempotent (for example `{\"op\": \"increment\"}`).",
            "Creation returns **201 Created** with a `Location` header. Async work returns **202 Accepted** with a status URL. Success with no body is **204 No Content**.",
            "**401** means not authenticated (missing or bad credentials, send `WWW-Authenticate`). **403** means authenticated but not allowed. Some APIs return 404 instead of 403 to hide that a resource exists.",
            "**400** is malformed input (bad JSON, wrong type). **422 Unprocessable Content** is well-formed but fails business validation. **409 Conflict** is a clash with current state (duplicate, version mismatch).",
            "5xx means the server failed: **500** bug, **502** bad upstream response, **503** overloaded or in maintenance (add `Retry-After`), **504** upstream timeout."
          ],
          table: {
              title: "Method properties",
              head: ["Method", "Safe", "Idempotent", "Body", "Typical success"],
              rows: [
                ["GET", "Yes", "Yes", "No", "200"],
                ["HEAD", "Yes", "Yes", "No", "200 (headers only)"],
                ["POST", "No", "No", "Yes", "201 + Location, 200, 202"],
                ["PUT", "No", "Yes", "Yes", "200, 204 (201 if it created)"],
                ["PATCH", "No", "Not guaranteed", "Yes", "200, 204"],
                ["DELETE", "No", "Yes", "Rare", "204, 200, 202"],
                ["OPTIONS", "Yes", "Yes", "No", "204 / 200 (CORS preflight)"]
              ]
          },
          code: {
            title: "Status code cheat sheet",
            lang: "text",
            src: `2xx success     200 OK · 201 Created · 202 Accepted · 204 No Content
3xx redirect    301/308 moved permanently · 302/307 temporary · 304 Not Modified
4xx client      400 Bad Request        malformed syntax / wrong types
                401 Unauthorized       not authenticated
                403 Forbidden          authenticated, not allowed
                404 Not Found          no such resource
                405 Method Not Allowed send an Allow header
                409 Conflict           duplicate, state or version clash
                412 Precondition Failed If-Match ETag did not match
                415 Unsupported Media Type
                422 Unprocessable Content  valid JSON, fails business rules
                429 Too Many Requests  rate limited, send Retry-After
5xx server      500 Internal · 502 Bad Gateway · 503 Unavailable · 504 Gateway Timeout`
          },
          tips: [
            "Never return **200 with `{\"error\": ...}`**. Clients, monitors and retries all rely on the status code.",
            "307/308 keep the method and body on redirect; 301/302 may turn a POST into a GET in older clients.",
            "Idempotent is about **server state**, not the response: a second DELETE may return 404, and that is still idempotent."
          ],
          qa: [
            ["What is the difference between safe and idempotent methods?", "A **safe** method does not change server state (GET, HEAD, OPTIONS). An **idempotent** method can be repeated with the same final state as calling it once (all safe methods plus PUT and DELETE).\nSo every safe method is idempotent, but DELETE is idempotent without being safe. This is what lets clients retry PUT and DELETE after a network error, but not POST."],
            ["401 vs 403?", "**401 Unauthorized** really means unauthenticated: no token, expired token or bad signature. The client should log in or refresh and try again.\n**403 Forbidden** means the server knows who you are, but you lack permission. Retrying with the same credentials will not help."],
            ["400 vs 422 vs 409?", "**400** is for requests the server cannot even parse or that have the wrong types. **422** is for well-formed requests that break business rules, like a negative quantity or end date before start date. **409** is a conflict with the current state of the resource, like a duplicate username or a stale version on update."],
            ["What should POST return after creating a resource?", "**201 Created** with a `Location` header pointing at the new resource (`/orders/43`), and usually the created representation in the body so the client does not need another GET. If creation is async, return **202 Accepted** and a URL to poll."]
          ]
        },
        {
          id: "put-vs-patch", t: "PUT vs PATCH (and partial updates)", level: "mid",
          tldr: "PUT sends the full new state and replaces the resource; PATCH sends only the changes in a defined patch format.",
          points: [
            "**PUT** means \"store this representation at this URL\". Fields you leave out are cleared or reset to defaults. It is idempotent.",
            "**PATCH** (RFC 5789) applies a set of changes. The body format defines how: **JSON Merge Patch** (RFC 7396, `application/merge-patch+json`) or **JSON Patch** (RFC 6902, `application/json-patch+json`).",
            "Merge Patch is a partial document: keys you send are set, `null` **deletes** a key, nested objects merge, but **arrays are replaced** whole.",
            "JSON Patch is a list of operations (`add`, `remove`, `replace`, `move`, `copy`, `test`). It can edit array elements and has a `test` op for safe checks, but it is harder to write by hand.",
            "PUT can also **create** at a client-chosen URL (`PUT /configs/eu-west`) and return 201; POST creates at a server-chosen URL.",
            "To stop **lost updates**, use optimistic locking: GET returns an `ETag`, the client sends `If-Match` on PUT/PATCH, and the server returns **412 Precondition Failed** if it changed."
          ],
          table: {
            head: ["", "PUT", "PATCH (merge patch)", "PATCH (JSON Patch)"],
            rows: [
              ["Body", "Full resource", "Partial document", "List of operations"],
              ["Missing field", "Removed/reset", "Unchanged", "Unchanged"],
              ["Delete a field", "Leave it out", "Send `null`", "`{\"op\":\"remove\"}`"],
              ["Arrays", "Replaced", "Replaced", "Edit by index"],
              ["Idempotent", "Yes", "Usually (not guaranteed)", "Depends on ops (`add` to `-` is not)"]
            ]
          },
          code: [
            {
              title: "PUT replaces, Merge Patch merges (RFC 7396 algorithm)",
              lang: "js",
              src: `function mergePatch(target, patch) {
  if (patch === null || typeof patch !== 'object' || Array.isArray(patch)) return patch;
  const isObj = target && typeof target === 'object' && !Array.isArray(target);
  const out = isObj ? { ...target } : {};
  for (const [key, value] of Object.entries(patch)) {
    if (value === null) delete out[key];          // null means "remove this field"
    else out[key] = mergePatch(out[key], value);  // objects merge, everything else replaces
  }
  return out;
}

const user = { name: 'Asha', email: 'a@x.io', address: { city: 'Pune', zip: '411001' }, tags: ['a', 'b'] };

const putBody = { name: 'Asha K', email: 'a@x.io' };  // PUT: this IS the new resource
console.log('PUT  ', JSON.stringify(putBody));

const patch = { name: 'Asha K', email: null, address: { city: 'Mumbai' }, tags: ['c'] };
console.log('PATCH', JSON.stringify(mergePatch(user, patch)));`,
              out: `PUT   {"name":"Asha K","email":"a@x.io"}
PATCH {"name":"Asha K","address":{"city":"Mumbai","zip":"411001"},"tags":["c"]}`
            },
            {
              title: "JSON Patch request with optimistic locking",
              lang: "text",
              src: `PATCH /users/7 HTTP/1.1
Content-Type: application/json-patch+json
If-Match: "v12"

[
  { "op": "test",    "path": "/status",   "value": "ACTIVE" },
  { "op": "replace", "path": "/name",     "value": "Asha K" },
  { "op": "remove",  "path": "/tags/0" },
  { "op": "add",     "path": "/tags/-",   "value": "vip" }
]

→ 200 OK, ETag: "v13"     (or 412 Precondition Failed if someone else saved first)`
            }
          ],
          tips: [
            "With Merge Patch you **cannot set a field to null** as a value, because null means delete. Use JSON Patch if null is a real value.",
            "Never implement PATCH by blindly copying every JSON key onto your entity. Validate which fields are patchable (no `id`, `role`, `balance`)."
          ],
          qa: [
            ["PUT vs PATCH?", "**PUT** replaces the entire resource with the body you send; missing fields are cleared. It is idempotent. **PATCH** applies a partial change described by a patch format, so missing fields stay as they are.\nUse PATCH for edits from a form with a few fields; use PUT when the client owns the full document, like a config blob."],
            ["Is PATCH idempotent?", "**Not guaranteed.** A merge patch that sets `name` is idempotent in practice, but a JSON Patch that does `add` to the end of an array (`/tags/-`) or a custom `increment` op changes state each time. If clients may retry, use an `If-Match` precondition or an Idempotency-Key."],
            ["JSON Merge Patch vs JSON Patch?", "**Merge Patch** (RFC 7396) is a partial JSON document: simple, readable, `null` removes a key, arrays are replaced whole. **JSON Patch** (RFC 6902) is an ordered list of operations with JSON Pointer paths: it can edit array items, move and copy values, and `test` a value first, and the whole patch is applied atomically.\nMerge Patch fits most CRUD APIs; JSON Patch fits fine-grained or conflict-sensitive edits."],
            ["How do you prevent two users overwriting each other's update?", "Use **optimistic concurrency** with ETags. The GET returns `ETag: \"v12\"`. The update sends `If-Match: \"v12\"`. If the stored version has changed, the server returns **412 Precondition Failed** and the client refetches and merges. A server can require this with **428 Precondition Required**."]
          ]
        },
        {
          id: "versioning", t: "API versioning strategies", level: "mid",
          tldr: "Version only for breaking changes, pick one visible scheme, and give clients a deprecation timeline.",
          points: [
            "**URI versioning** (`/v1/orders`) is the most common: obvious, easy to route and cache, easy to test in a browser. Critics say the URL should identify the resource, not its version.",
            "**Header versioning** (`Api-Version: 2`) or **media-type versioning** (`Accept: application/vnd.acme.v2+json`) keeps URLs stable but is harder to see, test and cache (needs `Vary`).",
            "**Query parameter** (`?api-version=2024-10-01`) is used by Azure. **Date-based versions** pinned per account are used by Stripe: each account is pinned to the version it first used and upgrades when it chooses.",
            "Use a major version only for **breaking changes**. Additive changes (new optional fields, new endpoints) ship without a version bump.",
            "Run old and new versions side by side, often by translating old requests to the new model in a thin adapter layer.",
            "Announce retirement with `Deprecation` and `Sunset` headers (RFC 8594 for Sunset), docs and emails, and track who still calls the old version."
          ],
          table: {
            head: ["Strategy", "Example", "Pros", "Cons"],
            rows: [
              ["URI path", "`/v2/orders`", "Visible, simple routing, cache friendly", "Many URLs for one resource; big-bang bumps"],
              ["Header", "`Api-Version: 2`", "Clean URLs", "Hidden, needs `Vary`, harder to try in a browser"],
              ["Media type", "`Accept: application/vnd.acme.v2+json`", "Most \"pure\" REST, per-resource versions", "Complex for clients and tooling"],
              ["Query param", "`?api-version=2024-10-01`", "Easy to add, visible", "Mixes with filters; caching keys vary"],
              ["Date-pinned", "Account pinned to `2025-01-15`", "Smooth upgrades, small changes", "Server must keep many transformations"]
            ]
          },
          code: {
            title: "Deprecating a version",
            lang: "text",
            src: `GET /v1/orders/42 HTTP/1.1
Host: api.example.com

HTTP/1.1 200 OK
Deprecation: @1767225600
Sunset: Wed, 30 Jun 2027 00:00:00 GMT
Link: <https://api.example.com/v2/orders/42>; rel="successor-version"
Content-Type: application/json`
          },
          tips: [
            "Version the **whole API surface**, not individual endpoints, unless you use media types. Mixed `/v1` and `/v3` calls in one client get confusing.",
            "GraphQL usually avoids versions entirely: add fields, mark old ones `@deprecated`, remove them when usage reaches zero."
          ],
          qa: [
            ["How do you version a REST API? Which approach do you prefer?", "Common options are **URI path** (`/v1`), a **custom header**, the **Accept media type**, a **query parameter**, or **date-pinned** versions.\nI default to URI major versions because they are explicit, simple to route at the gateway and easy to debug. Inside a major version I only make additive changes, so a new major is rare."],
            ["When do you actually need a new version?", "Only for a **breaking change**: removing or renaming a field, changing a type or meaning, making an optional input required, changing error codes or auth. Additive changes such as new optional fields or new endpoints do not need a new version, as long as clients ignore unknown fields."],
            ["How do you retire an old version?", "Announce early, send `Deprecation` and `Sunset` headers plus a `Link` to the successor, monitor traffic per client key, contact the remaining callers, and only then turn it off. Some teams do **brownouts** (short planned outages) to flush out forgotten clients before the final date."]
          ]
        }
      ]
    },
    {
      g: "Designing REST Endpoints",
      items: [
        {
          id: "pagination", t: "Pagination: offset vs cursor", level: "mid",
          tldr: "Offset is simple but drifts and slows down on deep pages; cursor (keyset) pagination is stable and fast.",
          points: [
            "**Offset/limit** (`?offset=40&limit=20` or `?page=3`): easy, allows jumping to page N, but the database still reads and throws away the first 40 rows, so deep pages get slow.",
            "Offset **drifts** when data changes: a new row at the top pushes items down and the next page repeats one; a delete makes you skip one.",
            "**Cursor (keyset)** pagination remembers the last row's sort key and asks for rows after it: `WHERE (created_at, id) < (:ts, :id) ORDER BY created_at DESC, id DESC LIMIT 21`. It uses an index, so every page costs the same.",
            "The sort key must be **unique and stable**. Add the primary key as a tiebreaker to non-unique columns like `created_at`.",
            "Make cursors **opaque** (base64 of JSON, optionally signed) so clients cannot build them and you can change the format later.",
            "Fetch `limit + 1` rows to know if there is a next page without a `COUNT(*)`. Total counts on big tables are expensive; make them optional.",
            "Return paging info in the body (`next_cursor`, `has_more`) or as `Link` headers (`rel=\"next\"`), which GitHub uses."
          ],
          table: {
            head: ["", "Offset / page number", "Cursor / keyset"],
            rows: [
              ["Request", "`?page=3&size=20`", "`?limit=20&after=eyJpZCI6NTB9`"],
              ["Jump to page N", "Yes", "No (next/prev only)"],
              ["Deep page cost", "Grows with offset (O(offset + limit))", "Constant with an index"],
              ["Inserts/deletes during paging", "Duplicates or skipped rows", "Stable"],
              ["Total count", "Often shown", "Usually omitted"],
              ["Good for", "Admin tables, small data", "Feeds, infinite scroll, sync, large tables"]
            ]
          },
          code: [
            {
              title: "Offset drifts, cursor does not",
              lang: "js",
              src: `const db = [70, 60, 50, 40, 30, 20, 10].map(id => ({ id })); // newest first
const ids = rows => rows.map(r => r.id).join(',');

const offsetPage = (limit, offset) => db.slice(offset, offset + limit);

const encode = obj => Buffer.from(JSON.stringify(obj)).toString('base64url');
const decode = cur => JSON.parse(Buffer.from(cur, 'base64url').toString());

function cursorPage(limit, cursor) {
  const after = cursor ? decode(cursor).id : Infinity;
  const rows = db.filter(r => r.id < after).slice(0, limit + 1); // one extra row
  const items = rows.slice(0, limit);
  const hasMore = rows.length > limit;
  return { items, nextCursor: hasMore ? encode({ id: items[items.length - 1].id }) : null };
}

const o1 = offsetPage(3, 0);
const c1 = cursorPage(3, null);
db.unshift({ id: 80 });                    // a new row arrives between requests
const o2 = offsetPage(3, 3);
const c2 = cursorPage(3, c1.nextCursor);

console.log('offset:', ids(o1), '|', ids(o2));
console.log('cursor:', ids(c1.items), '|', ids(c2.items));
console.log('next cursor', c1.nextCursor, '=', decode(c1.nextCursor));`,
              out: `offset: 70,60,50 | 50,40,30
cursor: 70,60,50 | 40,30,20
next cursor eyJpZCI6NTB9 = { id: 50 }`
            },
            {
              title: "Keyset pagination in SQL with a tiebreaker",
              lang: "py",
              src: `import base64, json, sqlite3

db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE posts (id INTEGER PRIMARY KEY, created_at TEXT)")
db.executemany("INSERT INTO posts VALUES (?, ?)", [
    (1, "2026-01-01"), (2, "2026-01-02"), (3, "2026-01-02"),
    (4, "2026-01-03"), (5, "2026-01-04")])
db.execute("CREATE INDEX idx_posts_feed ON posts (created_at DESC, id DESC)")

def enc(key): return base64.urlsafe_b64encode(json.dumps(key).encode()).decode()
def dec(cur): return json.loads(base64.urlsafe_b64decode(cur))

def page(limit, cursor=None):
    sql, args = "SELECT created_at, id FROM posts", []
    if cursor:
        sql += " WHERE (created_at, id) < (?, ?)"   # row-value comparison
        args = dec(cursor)
    sql += " ORDER BY created_at DESC, id DESC LIMIT ?"
    rows = db.execute(sql, args + [limit + 1]).fetchall()
    more = len(rows) > limit
    rows = rows[:limit]
    return [r[1] for r in rows], (enc(list(rows[-1])) if more else None)

cursor = None
while True:
    ids, cursor = page(2, cursor)
    print(ids, "next:", cursor)
    if cursor is None:
        break`,
              out: `[5, 4] next: WyIyMDI2LTAxLTAzIiwgNF0=
[3, 2] next: WyIyMDI2LTAxLTAyIiwgMl0=
[1] next: None`
            }
          ],
          tips: [
            "A cursor is tied to its sort order and filters. If the client changes `sort` or a filter, start from the first page again.",
            "Cap `limit` on the server (for example max 100) or someone will ask for a million rows."
          ],
          qa: [
            ["Offset vs cursor pagination?", "**Offset** pagination skips N rows: simple and supports jumping to any page, but the database still scans the skipped rows and results drift when rows are inserted or deleted.\n**Cursor (keyset)** pagination passes the last seen sort key and queries rows after it using an index. Each page has the same cost and no duplicates or gaps, but you can only go next/previous. I use cursors for feeds and large tables, offset for small admin lists."],
            ["Why is `OFFSET 1000000` slow?", "The database must **produce and discard** the first million rows in sort order before returning the page, even with an index. Cost grows linearly with the offset. Keyset pagination jumps straight to the right place in the index with a range condition, so cost stays constant."],
            ["How do you build a cursor when the sort column is not unique?", "Add a **unique tiebreaker**, usually the primary key: sort by `(created_at DESC, id DESC)` and filter with `(created_at, id) < (?, ?)`. Encode both values in the opaque cursor. Without the tiebreaker, rows with equal timestamps can be skipped or repeated."],
            ["How do you tell the client there are more pages without `COUNT(*)`?", "Fetch **limit + 1** rows. If you get the extra row, there is a next page: drop it and return `has_more: true` and a cursor from the last row you return. Exact totals on large tables are costly, so offer them only as an optional, possibly approximate, field."]
          ],
          hood: {
            impl: "A B-tree index is sorted by the key, so keyset pagination is an index seek plus a short range scan. Offset has to walk past every skipped entry.",
            diagram: `Index on (created_at DESC, id DESC)
┌──────────────────────────┬────────────────┬──────┐
│ r1  r2  r3  …  r1000000  │ next 20 rows   │ …    │
└──────────────────────────┴────────────────┴──────┘
OFFSET 1000000 LIMIT 20:
├ walk & discard 1,000,000 ┤├── 20 rows ───┤

WHERE (created_at, id) < (:ts, :id) LIMIT 20:
                    seek ──►├── 20 rows ───┤  O(log n) + 20`,
            points: [
              "The row-value comparison `(a, b) < (x, y)` matches the composite index order, so the planner can use one range seek.",
              "Writing it as `a < x OR (a = x AND b < y)` is equivalent; some databases plan it less well.",
              "Search engines like Elasticsearch use the same idea (`search_after`) for deep paging."
            ]
          }
        },
        {
          id: "filtering-sorting", t: "Filtering, sorting & field selection", level: "basic",
          tldr: "Expose filters and sorts through query parameters, but only for an allowlist of fields that are indexed.",
          points: [
            "Simple equality filters: `?status=active&category=shoes`. Multiple values: `?status=active,draft`.",
            "Ranges need an operator syntax. Popular choices: `?price[gte]=10&price[lt]=50`, `?price_min=10`, or a small expression language like `?filter=price ge 10` (OData style).",
            "Sorting: `?sort=-price,name` means price descending, then name ascending. JSON:API uses this convention.",
            "**Sparse fieldsets** (`?fields=id,name,price`) and **expansion** (`?expand=customer`) reduce over-fetching and extra calls.",
            "Always use an **allowlist** of filterable and sortable fields. Map them to columns in code and pass values as bind parameters. Never paste user input into SQL.",
            "Each allowed filter or sort should be backed by an index, or one curious client can run full table scans."
          ],
          table: {
            head: ["Need", "Common syntax", "Example"],
            rows: [
              ["Equality", "`field=value`", "`?status=shipped`"],
              ["In list", "comma separated", "`?status=shipped,delivered`"],
              ["Range", "bracket operators", "`?created_at[gte]=2026-01-01`"],
              ["Sort", "`sort` with `-` for desc", "`?sort=-created_at,id`"],
              ["Fields", "`fields`", "`?fields=id,total,status`"],
              ["Search", "`q`", "`?q=running+shoes`"]
            ]
          },
          code: {
            title: "Safe query builder with allowlists",
            lang: "py",
            src: `from urllib.parse import parse_qs

FILTERS = {"status", "category"}
SORTABLE = {"price", "created_at", "name"}

def build_query(query_string):
    params = parse_qs(query_string)
    where, args = [], []
    for field in sorted(FILTERS & params.keys()):
        values = params[field][0].split(",")
        where.append(field + " IN (" + ",".join("?" * len(values)) + ")")
        args += values
    if "price[gte]" in params:
        where.append("price >= ?")
        args.append(float(params["price[gte]"][0]))
    order = []
    for key in params.get("sort", [""])[0].split(","):
        if not key:
            continue
        name = key.lstrip("-")
        if name not in SORTABLE:
            raise ValueError("cannot sort by " + name)
        order.append(name + (" DESC" if key.startswith("-") else " ASC"))
    sql = "SELECT * FROM products"
    if where:
        sql += " WHERE " + " AND ".join(where)
    if order:
        sql += " ORDER BY " + ", ".join(order)
    return sql, args

sql, args = build_query("status=active,draft&price[gte]=10&sort=-price,name")
print(sql)
print(args)
try:
    build_query("sort=password_hash")
except ValueError as e:
    print("400 Bad Request:", e)`,
            out: `SELECT * FROM products WHERE status IN (?,?) AND price >= ? ORDER BY price DESC, name ASC
['active', 'draft', 10.0]
400 Bad Request: cannot sort by password_hash`
          },
          tips: [
            "Reject unknown parameters with 400 instead of silently ignoring them; typos like `?stauts=` otherwise return everything.",
            "If clients need arbitrary queries across many fields, that is a hint to offer a search endpoint (backed by a search engine) or GraphQL."
          ],
          qa: [
            ["How would you design filtering and sorting for a list endpoint?", "Use query parameters: equality filters like `?status=active`, range operators like `?price[gte]=10`, and `?sort=-created_at,id`. Keep an **allowlist** of fields, map each to a column, bind values as parameters, make sure each is indexed, and return 400 for unknown fields. Combine with cursor pagination and a max page size."],
            ["What are sparse fieldsets and when would you use them?", "**Sparse fieldsets** let the client ask for only some fields: `?fields=id,name`. They cut payload size for mobile clients and list views. They are a lightweight answer to over-fetching when GraphQL would be overkill. The trade-off is lower cache hit rates, because each field combination is a different URL."],
            ["How do you stop filters from being a SQL injection or performance risk?", "Never build SQL from raw parameter names or values. Map **allowed names to known columns**, pass values as **bind parameters**, validate types, cap page size, and only allow filters and sorts that have supporting indexes. Add a query timeout as a safety net."]
          ]
        },
        {
          id: "error-format", t: "Error format: RFC 9457 Problem Details", level: "mid",
          tldr: "Return errors as `application/problem+json` with a stable `type`, a human `title`, the `status`, and extra fields for details.",
          points: [
            "**RFC 9457** (2023) replaces RFC 7807 and defines a standard JSON error body with media type `application/problem+json`.",
            "Standard members: **`type`** (a URI that identifies the error kind, default `about:blank`), **`title`** (short summary of the type), **`status`** (HTTP status, advisory), **`detail`** (this occurrence, for humans), **`instance`** (URI for this occurrence).",
            "You may add **extension members**, such as `errors` for field-level validation, `balance`, or a `traceId`. Clients must ignore extensions they do not understand.",
            "Clients should branch on **`type`**, not on the `title` or `detail` text, which may change or be translated.",
            "RFC 9457 adds a shared registry of common problem types and shows how to report **multiple validation errors** with a JSON Pointer to each field.",
            "Never leak stack traces, SQL or internal hostnames in `detail`. Log them server-side and return a correlation id."
          ],
          table: {
            head: ["Member", "Meaning", "Example"],
            rows: [
              ["`type`", "URI that names the problem kind (stable)", "`https://api.example.com/problems/out-of-stock`"],
              ["`title`", "Short, same for every occurrence of the type", "`Item is out of stock`"],
              ["`status`", "HTTP status code repeated in the body", "`409`"],
              ["`detail`", "Explanation for this occurrence", "`Only 2 of SKU-9 left, you asked for 5`"],
              ["`instance`", "URI of this specific occurrence", "`/orders/requests/7f3a`"],
              ["extensions", "Anything else the client needs", "`errors`, `traceId`, `available`"]
            ]
          },
          code: {
            title: "Building a validation problem",
            lang: "js",
            src: `function problem(status, slug, title, extra) {
  return { type: 'https://api.example.com/problems/' + slug, title, status, ...extra };
}

function validateOrder(body) {
  const errors = [];
  if (!Number.isInteger(body.quantity) || body.quantity < 1)
    errors.push({ pointer: '#/quantity', detail: 'must be a positive integer' });
  if (!['card', 'upi'].includes(body.payment))
    errors.push({ pointer: '#/payment', detail: "must be 'card' or 'upi'" });
  return errors;
}

const errors = validateOrder({ quantity: 0, payment: 'cash' });
const body = problem(422, 'validation-error', 'Your request is not valid.', {
  detail: errors.length + ' field(s) failed validation',
  instance: '/orders/requests/7f3a',
  errors,
});
console.log('HTTP/1.1 422 Unprocessable Content');
console.log('Content-Type: application/problem+json');
console.log(JSON.stringify(body, null, 2));`,
            out: `HTTP/1.1 422 Unprocessable Content
Content-Type: application/problem+json
{
  "type": "https://api.example.com/problems/validation-error",
  "title": "Your request is not valid.",
  "status": 422,
  "detail": "2 field(s) failed validation",
  "instance": "/orders/requests/7f3a",
  "errors": [
    {
      "pointer": "#/quantity",
      "detail": "must be a positive integer"
    },
    {
      "pointer": "#/payment",
      "detail": "must be 'card' or 'upi'"
    }
  ]
}`
          },
          tips: [
            "The `type` URI does not have to resolve, but pointing it at a docs page is a nice touch.",
            "Spring Boot 3 (`ProblemDetail`) and ASP.NET Core (`ProblemDetails`) support this format out of the box."
          ],
          qa: [
            ["How should a REST API return errors?", "Use the right **HTTP status code** and a consistent body. I use **RFC 9457 Problem Details**: `application/problem+json` with `type`, `title`, `status`, `detail` and `instance`, plus extensions like an `errors` array for field validation and a `traceId`.\nClients branch on `type` and status; humans read `detail`."],
            ["What is RFC 9457 and how is it different from RFC 7807?", "**RFC 9457** is the current Problem Details for HTTP APIs standard; it obsoletes **RFC 7807** with the same core format. It clarifies how to use it, adds an IANA registry of common problem types, and shows how to represent several errors of the same type, such as multiple validation failures."],
            ["Should validation return one error or all of them?", "Return **all field errors at once** so the user can fix the form in one go, each with a JSON Pointer to the field and a message. If the problems are of different kinds (auth and validation), return the most important one, because one status code must describe the response."]
          ]
        },
        {
          id: "idempotency-keys", t: "Idempotency keys & safe retries", level: "adv",
          tldr: "The client sends a unique `Idempotency-Key` with a POST; the server stores the result and replays it on retry, so the action happens once.",
          points: [
            "Networks fail **after** the server did the work but before the client got the response. Without protection, a retry of `POST /payments` charges twice.",
            "The client generates a **unique key** (UUID v4) per logical operation and sends `Idempotency-Key: <key>`. Retries reuse the same key.",
            "The server stores `key → request fingerprint, status, response` (scoped per client) with a TTL like 24 hours. A repeat with the same key returns the **saved response** without redoing the work.",
            "The IETF draft (`draft-ietf-httpapi-idempotency-key-header`) suggests **400** if a required key is missing, **422** if the key is reused with a different body, and **409** if the first request is still being processed.",
            "Insert the key with a **unique constraint** (or `SETNX` in Redis) before doing work, so two concurrent retries cannot both proceed.",
            "Ideally store the key and the business change in the **same database transaction**. If the side effect is external (a card network), pass the key downstream too."
          ],
          table: {
            head: ["Situation", "Server response"],
            rows: [
              ["New key", "Process the request, store and return the result"],
              ["Same key, same body, finished", "Return the stored status and body (often with a replay marker header)"],
              ["Same key, still processing", "409 Conflict, client retries later"],
              ["Same key, different body", "422 Unprocessable Content"],
              ["Key missing on a required endpoint", "400 Bad Request"]
            ]
          },
          code: {
            title: "Idempotent payment handler",
            lang: "js",
            src: `const crypto = require('crypto');
const store = new Map();   // in production: DB table or Redis with TTL, unique on key
let charges = 0;

function handlePayment(key, body) {
  const fingerprint = crypto.createHash('sha256').update(JSON.stringify(body)).digest('hex');
  const saved = store.get(key);
  if (saved) {
    if (saved.fingerprint !== fingerprint) return { status: 422, body: 'key reused with a different body' };
    if (saved.state === 'processing') return { status: 409, body: 'original request still running' };
    return { ...saved.response, replayed: true };
  }
  store.set(key, { fingerprint, state: 'processing' });  // claim the key first
  charges++;                                              // the real side effect
  const response = { status: 201, body: 'charge ch_' + charges + ' for ' + body.amount };
  store.set(key, { fingerprint, state: 'done', response });
  return response;
}

const key = crypto.randomUUID();
console.log(handlePayment(key, { amount: 500 }));
console.log(handlePayment(key, { amount: 500 }));  // client retried after a timeout
console.log(handlePayment(key, { amount: 900 }));  // buggy client reused the key
console.log('charges made:', charges);`,
            out: `{ status: 201, body: 'charge ch_1 for 500' }
{ status: 201, body: 'charge ch_1 for 500', replayed: true }
{ status: 422, body: 'key reused with a different body' }
charges made: 1`
          },
          tips: [
            "Do not cache **5xx** results forever under a key; if the work did not happen, let the retry try again.",
            "Retries must use **exponential backoff with jitter**, or thousands of clients retry in lockstep after an outage."
          ],
          qa: [
            ["How do you make a POST endpoint like \"create payment\" safe to retry?", "Require an **Idempotency-Key** header. On the first request, atomically insert the key with a fingerprint of the body and mark it processing, do the work, then save the response. On a retry with the same key, return the saved response instead of charging again.\nReturn 409 if the first call is still running and 422 if the key comes with a different body. Expire keys after about a day."],
            ["Where do you store idempotency keys and what about race conditions?", "In the same **database** as the business data when possible, with a **unique constraint** on (client, key), ideally in the same transaction as the side effect. Redis with `SET key value NX EX 86400` also works. The unique insert is what makes two simultaneous retries safe: only one wins, the other gets 409 or waits."],
            ["Difference between an idempotent method and an idempotency key?", "**Idempotent methods** (PUT, DELETE) are idempotent by definition: repeating them sets the same state. **Idempotency keys** add that guarantee to non-idempotent operations like POST by letting the server recognise a repeat of the same logical request."]
          ],
          hood: {
            impl: "The key is a lock plus a cached response. The first request claims it; later ones read the result or wait.",
            diagram: `Client                     API server                    Store
  │ POST /payments            │                              │
  │ Idempotency-Key: k1 ─────►│ INSERT k1 (processing) ─────►│ ok (new)
  │                           │── charge card ──► PSP        │
  │                           │ UPDATE k1 = 201 + body ─────►│
  │   ✗ response lost         │                              │
  │ retry, same k1 ──────────►│ INSERT k1 ──────────────────►│ duplicate!
  │                           │ SELECT k1 ◄──────────────────│ 201 + body
  │◄──── 201 (replayed) ──────│   no second charge           │`,
            points: [
              "If the server crashes between the charge and saving the response, recovery code must check the downstream system (also called with the key) before retrying.",
              "Stripe-style APIs scope keys per account and expire them after 24 hours.",
              "The same pattern protects message consumers: store processed message ids in the same transaction as the effect."
            ]
          }
        },
        {
          id: "hateoas-openapi", t: "HATEOAS & OpenAPI contracts", level: "mid",
          tldr: "HATEOAS puts next-step links in responses; OpenAPI describes the API in a machine-readable file for docs, codegen and validation.",
          points: [
            "**HATEOAS** (Hypermedia as the Engine of Application State) means the response tells the client what it can do next through links, like a web page does with buttons.",
            "Formats include **HAL** (`_links`), **JSON:API** (`links`), Siren and plain `Link` headers. A cancelled order simply has no `cancel` link.",
            "In practice few public APIs are full HATEOAS, because clients are usually written against docs, not discovered at runtime. Links for **pagination** and **related resources** are the common useful subset.",
            "**OpenAPI** (formerly Swagger) describes paths, parameters, request and response schemas, auth and examples in YAML or JSON. Current versions are **3.1** (full JSON Schema alignment) and **3.2** (released September 2025).",
            "**Design-first**: write the OpenAPI file, review it, generate mocks and clients, then implement. **Code-first**: annotate code and generate the spec. Design-first catches design mistakes earlier.",
            "Use the spec in CI: lint it (Spectral), detect breaking changes between versions (oasdiff), and validate requests and responses against it in contract tests."
          ],
          table: {
            head: ["", "Design-first", "Code-first"],
            rows: [
              ["Source of truth", "OpenAPI file", "Code annotations"],
              ["Review", "Before any code exists", "After implementation"],
              ["Parallel work", "Frontend uses mocks immediately", "Waits for backend"],
              ["Drift risk", "Code may diverge unless validated in tests", "Low, spec is generated"],
              ["Tools", "Stoplight, Swagger Editor, openapi-generator", "springdoc-openapi, FastAPI, NestJS swagger"]
            ]
          },
          code: [
            {
              title: "HAL-style hypermedia response",
              src: `{
  "id": 42,
  "status": "PENDING_PAYMENT",
  "total": { "amount": 1999, "currency": "INR" },
  "_links": {
    "self":    { "href": "/orders/42" },
    "pay":     { "href": "/orders/42/payments", "method": "POST" },
    "cancel":  { "href": "/orders/42/cancellation", "method": "POST" },
    "customer":{ "href": "/customers/7" }
  }
}`
            },
            {
              title: "Minimal OpenAPI 3.1 description",
              lang: "yaml",
              src: `openapi: 3.1.0
info: { title: Orders API, version: 1.4.0 }
paths:
  /orders/{orderId}:
    get:
      operationId: getOrder
      parameters:
        - { name: orderId, in: path, required: true, schema: { type: string } }
      responses:
        "200":
          description: The order
          content:
            application/json:
              schema: { $ref: "#/components/schemas/Order" }
        "404":
          description: Not found
          content:
            application/problem+json:
              schema: { $ref: "#/components/schemas/Problem" }
components:
  schemas:
    Order:
      type: object
      required: [id, status]
      properties:
        id: { type: string }
        status: { type: string, enum: [PENDING_PAYMENT, PAID, CANCELLED] }
    Problem:
      type: object
      properties:
        type: { type: string, format: uri }
        title: { type: string }
        status: { type: integer }`
            }
          ],
          tips: [
            "Adding a new value to a response `enum` can break clients that switch over it. Document that clients must handle unknown values.",
            "Swagger is now the name of the tool family (Swagger UI, Editor); the spec itself is **OpenAPI**."
          ],
          qa: [
            ["What is HATEOAS? Have you used it?", "**HATEOAS** means responses include hypermedia links to related resources and allowed next actions, so clients follow links instead of hard-coding URLs and rules. For example, an unpaid order has a `pay` link and a shipped order does not have `cancel`.\nIn practice I use the useful parts, such as pagination links and `self` links, but most clients are still built from documentation."],
            ["Swagger vs OpenAPI?", "**OpenAPI** is the specification (owned by the OpenAPI Initiative since 2015). **Swagger** was the original name of the spec up to 2.0 and is now SmartBear's set of tools around it, like Swagger UI and Swagger Editor."],
            ["Design-first or code-first?", "For public or cross-team APIs I prefer **design-first**: the contract is reviewed before coding, frontends work against mocks, and clients are generated from the spec. Code-first is quicker for internal services. Either way, the spec should be checked in CI for lint errors and breaking changes."],
            ["How do you catch breaking changes before they ship?", "Keep the OpenAPI (or protobuf/GraphQL schema) in the repo and run a **diff tool** in CI that compares it with the last released version, such as oasdiff, `buf breaking` or GraphQL Inspector. Add consumer-driven contract tests (Pact) for important clients."]
          ]
        },
        {
          id: "rate-limits", t: "Rate limiting & rate limit headers", level: "mid",
          tldr: "Limit requests per client with a token bucket or window, reply 429 with `Retry-After`, and tell clients their remaining quota in headers.",
          points: [
            "Rate limits protect the service from abuse and noisy neighbours and enforce plan tiers. Limit by **API key, user or IP**, and sometimes by endpoint cost.",
            "**Token bucket**: tokens refill at a steady rate up to a capacity; each request takes one. Allows short bursts. **Leaky bucket** smooths output to a fixed rate. **Fixed window** counters are simple but allow double bursts at window edges; **sliding window** fixes that.",
            "On limit, return **429 Too Many Requests** with `Retry-After` (seconds or an HTTP date). `503` + `Retry-After` is for server overload, not per-client quotas.",
            "De facto headers: `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset` (GitHub and many others). Reset is epoch seconds for some APIs and seconds-until-reset for others, so document it.",
            "The IETF **RateLimit** and **RateLimit-Policy** header fields are still an **Internet-Draft**, and their parameter names have changed between revisions. Check the latest draft before adopting them.",
            "In a cluster, keep counters in a shared store like **Redis** (atomic `INCR` + `EXPIRE` or a Lua script) or enforce limits at the API gateway."
          ],
          table: {
            head: ["Algorithm", "Bursts", "Memory", "Note"],
            rows: [
              ["Fixed window", "Up to 2x at edges", "1 counter", "Simplest"],
              ["Sliding window log", "No", "1 timestamp per request", "Exact but costly"],
              ["Sliding window counter", "Small", "2 counters", "Good approximation"],
              ["Token bucket", "Yes, up to capacity", "Tokens + timestamp", "Most common in APIs and gateways"],
              ["Leaky bucket", "No, constant outflow", "Queue", "Smooths traffic to a fixed rate"]
            ]
          },
          code: [
            {
              title: "Token bucket that produces rate limit headers",
              lang: "js",
              src: `class TokenBucket {
  constructor(capacity, refillPerSec) {
    this.capacity = capacity; this.tokens = capacity; this.rate = refillPerSec; this.last = 0;
  }
  take(nowSec) {
    this.tokens = Math.min(this.capacity, this.tokens + (nowSec - this.last) * this.rate);
    this.last = nowSec;
    if (this.tokens >= 1) {
      this.tokens -= 1;
      return { status: 200, header: 'X-RateLimit-Remaining: ' + Math.floor(this.tokens) };
    }
    return { status: 429, header: 'Retry-After: ' + Math.ceil((1 - this.tokens) / this.rate) };
  }
}

const bucket = new TokenBucket(3, 0.5);   // burst of 3, then 1 request per 2 seconds
for (const t of [0, 0, 0, 0, 1, 2, 2]) {
  const r = bucket.take(t);
  console.log('t=' + t + 's', r.status, r.header);
}`,
              out: `t=0s 200 X-RateLimit-Remaining: 2
t=0s 200 X-RateLimit-Remaining: 1
t=0s 200 X-RateLimit-Remaining: 0
t=0s 429 Retry-After: 2
t=1s 429 Retry-After: 1
t=2s 200 X-RateLimit-Remaining: 0
t=2s 429 Retry-After: 2`
            },
            {
              title: "What the client sees",
              lang: "text",
              src: `HTTP/1.1 429 Too Many Requests
Retry-After: 2
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 0
X-RateLimit-Reset: 1767225660
Content-Type: application/problem+json

{"type": "https://api.example.com/problems/rate-limited",
 "title": "Too many requests", "status": 429,
 "detail": "Limit is 100 requests per minute for this API key"}`
            }
          ],
          tips: [
            "Rate limit **before** expensive work such as auth database lookups when you can, for example at the gateway by IP.",
            "Clients should honour `Retry-After` and back off with jitter instead of hammering the API."
          ],
          qa: [
            ["How would you implement rate limiting for an API?", "Pick a key (API key, user or IP) and an algorithm, usually a **token bucket** for burst tolerance. Store counters in **Redis** with atomic operations so all instances share them, or enforce at the gateway. Over the limit, return **429** with `Retry-After` and expose remaining quota in headers so well-behaved clients slow down on their own."],
            ["Token bucket vs leaky bucket vs fixed window?", "**Token bucket** allows bursts up to its capacity and then a steady refill rate. **Leaky bucket** processes requests at a fixed outflow rate, smoothing bursts by queueing or dropping. **Fixed window** counts per clock window; it is cheap but lets a client send twice the limit around a window boundary. **Sliding window** variants fix that edge effect."],
            ["Which headers do you return for rate limits?", "Always **429 + `Retry-After`** when blocking. For visibility, the widely used `X-RateLimit-Limit`, `X-RateLimit-Remaining` and `X-RateLimit-Reset`. The IETF is standardising `RateLimit` and `RateLimit-Policy` fields, but that is still a draft, so I would follow it only if the gateway already supports it."]
          ]
        }
      ]
    },
    {
      g: "GraphQL",
      items: [
        {
          id: "graphql-basics", t: "GraphQL schema, queries, mutations & subscriptions", level: "basic",
          tldr: "GraphQL exposes a typed schema at one endpoint; clients send a query that names exactly the fields they want.",
          points: [
            "The **schema** (SDL) defines types, fields and their nullability. `String!` means non-null; `[Post!]!` is a non-null list of non-null posts.",
            "Three root operation types: **Query** (read), **Mutation** (write, top-level fields run in order) and **Subscription** (a stream of events pushed by the server).",
            "Clients choose fields, so there is **no over-fetching** (extra fields) or **under-fetching** (many round trips). One request can fetch a user, their posts and comment counts.",
            "Usually served as `POST /graphql` with `{query, variables, operationName}`. Responses have `data` and an optional `errors` array, so **partial success** is possible.",
            "**Introspection** lets tools (GraphiQL, codegen) read the schema. Many teams disable it in production for public APIs.",
            "**Subscriptions** typically run over WebSockets (the `graphql-ws` protocol) or SSE. Other building blocks: **fragments** (reusable field sets), **variables**, **directives** like `@include` and `@deprecated`, interfaces, unions and input types."
          ],
          table: {
            head: ["Operation", "Purpose", "Transport", "Execution"],
            rows: [
              ["Query", "Read data", "HTTP GET or POST", "Fields resolved in parallel"],
              ["Mutation", "Change data", "HTTP POST", "Top-level fields run one after another"],
              ["Subscription", "Receive events", "WebSocket or SSE", "One result per event"]
            ]
          },
          code: [
            {
              title: "Schema (SDL)",
              lang: "text",
              src: `type User {
  id: ID!
  name: String!
  posts(first: Int = 10, after: String): PostConnection!
}

type Post {
  id: ID!
  title: String!
  author: User!
  legacyScore: Int @deprecated(reason: "Use rating")
  rating: Float
}

type PostConnection { edges: [PostEdge!]!  pageInfo: PageInfo! }
type PostEdge { node: Post!  cursor: String! }
type PageInfo { hasNextPage: Boolean!  endCursor: String }

input CreatePostInput { title: String!  body: String! }

type Query        { user(id: ID!): User }
type Mutation     { createPost(input: CreatePostInput!): Post! }
type Subscription { postAdded(authorId: ID!): Post! }`
            },
            {
              title: "Query with variables and the response",
              lang: "text",
              src: `query UserWithPosts($id: ID!) {
  user(id: $id) {
    name
    posts(first: 2) {
      edges { node { title rating } }
      pageInfo { hasNextPage endCursor }
    }
  }
}

# variables: { "id": "u7" }

{
  "data": {
    "user": {
      "name": "Asha",
      "posts": {
        "edges": [
          { "node": { "title": "Keyset paging", "rating": 4.8 } },
          { "node": { "title": "gRPC basics", "rating": 4.5 } }
        ],
        "pageInfo": { "hasNextPage": true, "endCursor": "Y3Vyc29yOjI=" }
      }
    }
  }
}`
            }
          ],
          tips: [
            "Design the schema around **client use cases**, not database tables.",
            "The Relay **connection** pattern (`edges`, `node`, `pageInfo`) is the common standard for cursor pagination in GraphQL."
          ],
          qa: [
            ["What is GraphQL and what problem does it solve?", "**GraphQL** is a query language and runtime for APIs with a strongly typed schema. The client asks for exactly the fields it needs, across related objects, in one request.\nIt solves **over-fetching** and **under-fetching** that REST clients hit, especially mobile apps and pages that combine many resources."],
            ["Query vs mutation vs subscription?", "A **query** reads data and its fields may be resolved in parallel. A **mutation** changes data; its top-level fields execute in order, and it returns the changed object so the client can update its cache. A **subscription** keeps a connection open, usually WebSocket, and pushes a result each time a matching event happens."],
            ["How does GraphQL handle errors?", "The response can contain both `data` and an `errors` array, each error with `message`, `path` and `locations`, plus optional `extensions` like a code. A failed nullable field becomes `null` and the rest of the data still returns.\nMany servers return 200 even with errors; with the newer `application/graphql-response+json` media type, request-level failures use 4xx codes. Some teams model expected errors as union result types instead."]
          ]
        },
        {
          id: "graphql-resolvers-n1", t: "Resolvers, the N+1 problem & DataLoader", level: "adv",
          tldr: "Each field has a resolver; naive nested resolvers run one query per parent item, and DataLoader batches them into one.",
          points: [
            "A **resolver** is a function `(parent, args, context, info)` that returns the value of one field. If no resolver is given, the default returns `parent[fieldName]`.",
            "Execution walks the query tree: resolve `posts`, then for **each** post resolve `author`. With 100 posts that is 1 + 100 database calls: the **N+1 problem**.",
            "**DataLoader** collects all `load(id)` calls made in the same tick of the event loop, then calls your **batch function** once with all ids (`WHERE id IN (...)`).",
            "The batch function must return results **in the same order** as the keys, with `null` or an error for missing ones.",
            "DataLoader also **caches per request**. Create new loaders for every request (put them in `context`) so users never see each other's data.",
            "Other fixes: join or prefetch based on the requested fields (`info`), or tools like Hibernate batch fetching on the Java side."
          ],
          code: {
            title: "N+1 vs a tiny DataLoader",
            lang: "js",
            src: `let queries = 0;
const usersTable = { 1: 'Asha', 2: 'Ben', 3: 'Chen' };
async function usersByIds(ids) {
  queries++;
  console.log('SQL: SELECT * FROM users WHERE id IN (' + ids.join(',') + ')');
  return ids.map(id => ({ id, name: usersTable[id] }));
}

class MiniLoader {
  constructor(batchFn) { this.batchFn = batchFn; this.cache = new Map(); this.queue = []; }
  load(key) {
    if (this.cache.has(key)) return this.cache.get(key);      // per-request cache
    const promise = new Promise(resolve => {
      this.queue.push({ key, resolve });
      if (this.queue.length === 1) process.nextTick(() => this.dispatch());
    });
    this.cache.set(key, promise);
    return promise;
  }
  async dispatch() {
    const batch = this.queue;
    this.queue = [];
    const rows = await this.batchFn(batch.map(b => b.key));
    batch.forEach((b, i) => b.resolve(rows[i]));             // same order as keys
  }
}

const posts = [{ id: 10, authorId: 1 }, { id: 11, authorId: 2 }, { id: 12, authorId: 1 }, { id: 13, authorId: 3 }];

async function main() {
  for (const p of posts) await usersByIds([p.authorId]);     // naive Post.author resolver
  console.log('naive queries:', queries);

  queries = 0;
  const userLoader = new MiniLoader(usersByIds);             // new loader per request
  const authors = await Promise.all(posts.map(p => userLoader.load(p.authorId)));
  console.log(authors.map(a => a.name).join(', '), '| batched queries:', queries);
}
main();`,
            out: `SQL: SELECT * FROM users WHERE id IN (1)
SQL: SELECT * FROM users WHERE id IN (2)
SQL: SELECT * FROM users WHERE id IN (1)
SQL: SELECT * FROM users WHERE id IN (3)
naive queries: 4
SQL: SELECT * FROM users WHERE id IN (1,2,3)
Asha, Ben, Asha, Chen | batched queries: 1`
          },
          tips: [
            "A shared, long-lived DataLoader is a data leak and a stale-cache bug. One per request.",
            "N+1 also happens in REST and ORMs (lazy loading in a loop). The fix is the same idea: batch or join."
          ],
          qa: [
            ["What is the N+1 problem in GraphQL?", "When a list field returns N items and each item has a nested field with its own resolver, the server runs **1 query for the list plus N queries** for the nested field. For `posts { author { name } }` with 100 posts, that is 101 queries. It happens because resolvers run independently per object."],
            ["How does DataLoader solve N+1?", "**DataLoader** defers each `load(id)` call until the current tick of the event loop finishes, collects all the ids, removes duplicates and calls one **batch function** with them, so you run `SELECT ... WHERE id IN (...)` once. It then hands each caller its result. It also memoizes per request, so the same id is loaded once."],
            ["Why must DataLoader instances be per request?", "Its cache has no expiry and is not aware of permissions. A global loader would serve **stale data** after updates and could return one user's data to another user who is not allowed to see it. Creating loaders in the per-request `context` scopes both batching and caching to a single request."],
            ["What do the four resolver arguments mean?", "`parent` is the result of the parent field, `args` are the field arguments, `context` is per-request shared state such as the authenticated user, loaders and database handles, and `info` holds the AST and schema details, which you can use to see which subfields were requested."]
          ],
          hood: {
            impl: "DataLoader queues keys during one event-loop tick and flushes them in a single batch call when the tick ends.",
            diagram: `Tick 1: resolvers run for every post
  Post#10.author → load(1) ─┐
  Post#11.author → load(2) ─┤   queue: [1, 2, 3]
  Post#12.author → load(1) ─┤   (1 is cached → same promise)
  Post#13.author → load(3) ─┘
                             │ process.nextTick / microtask
                             ▼
              ┌─────────────────────────────────┐
              │ batchFn([1,2,3])                │
              │ SELECT * FROM users             │
              │ WHERE id IN (1,2,3)             │
              └───────────────┬─────────────────┘
                              ▼
  resolve(1)→Asha  resolve(2)→Ben  resolve(3)→Chen`,
            points: [
              "The JavaScript reference implementation schedules the batch after the current promise jobs, so all sibling resolvers get a chance to enqueue keys first.",
              "A `maxBatchSize` option splits very large batches to keep `IN` lists reasonable.",
              "Java has a port (java-dataloader) used by graphql-java and Spring for GraphQL (`@BatchMapping`)."
            ]
          }
        },
        {
          id: "graphql-tradeoffs", t: "GraphQL pros, cons & production concerns", level: "mid",
          tldr: "GraphQL gives clients flexibility and a typed contract, but makes caching, security and performance control harder on the server.",
          points: [
            "**Pros**: exact data per screen, one round trip, a strong typed schema with great tooling, evolution without versions (add fields, deprecate old ones), and a natural fit for a **BFF** or for federating many services.",
            "**HTTP caching is harder**: most queries are POSTs to one URL. Use client caches (Apollo, Relay normalized cache), **persisted queries** sent as GET, or field-level caching.",
            "**Query cost**: clients can ask for deep or wide queries. Protect with **depth limits, complexity/cost analysis, timeouts, pagination limits** and rate limiting by cost.",
            "**Persisted queries / allowlists**: the client sends a hash of a pre-registered query. Smaller requests, GET caching, and only known queries can run.",
            "Authorization belongs in the **business layer** (or per field), not only at the endpoint, because one request touches many types.",
            "Other costs: file uploads are not in the spec, monitoring needs per-operation metrics (every call is `POST /graphql`), and error handling differs from HTTP status codes."
          ],
          table: {
            head: ["Concern", "REST answer", "GraphQL answer"],
            rows: [
              ["Over/under-fetching", "Sparse fieldsets, expand, BFF", "Built in: client selects fields"],
              ["HTTP caching", "Natural per URL", "Persisted queries + GET, client caches"],
              ["Versioning", "/v1, /v2", "Evolve schema, `@deprecated`"],
              ["Abuse control", "Rate limit per endpoint", "Depth/cost limits + rate limit by cost"],
              ["Monitoring", "Per route and status", "Per operation name and resolver"],
              ["File upload", "multipart/form-data", "Not in spec; use signed URLs or multipart extension"]
            ]
          },
          code: {
            title: "A malicious nested query that cost limits must stop",
            lang: "text",
            src: `query Evil {
  user(id: "1") {
    friends(first: 100) {
      friends(first: 100) {
        friends(first: 100) {      # 100 × 100 × 100 = 1,000,000 nodes
          name
        }
      }
    }
  }
}
# Defences: max depth (e.g. 7), cost analysis (first × child cost),
# max page size, query timeout, persisted-query allowlist.`
          },
          tips: [
            "\"GraphQL replaces REST\" is the wrong framing. Many companies run GraphQL as a gateway or BFF on top of REST or gRPC services.",
            "Federation (Apollo Federation, GraphQL Fusion) composes one graph from many team-owned subgraphs."
          ],
          qa: [
            ["When would you choose GraphQL over REST?", "When **many different clients** (web, iOS, Android) need different shapes of the same data, screens combine many resources, and the frontend team wants to move without backend changes for each view. It is also good as an aggregation layer over microservices.\nFor simple CRUD, public APIs that rely on HTTP caching, or file-heavy APIs, REST is simpler."],
            ["What are the main drawbacks of GraphQL?", "Harder **HTTP caching** because queries are POSTs to one URL, **expensive queries** that need depth and cost limits, the **N+1 problem** in resolvers, more complex authorization per field, less useful status codes for monitoring, and more server complexity overall."],
            ["How do you secure a public GraphQL API against expensive queries?", "Limit **query depth** and **complexity** (assign a cost per field, multiply by page sizes), cap page sizes, set execution **timeouts**, rate limit by computed cost rather than request count, and ideally accept only **persisted queries** from known clients. Disable or restrict introspection in production."],
            ["How do you cache GraphQL responses?", "On the client, a **normalized cache** keyed by `__typename` + `id` (Apollo, Relay). On the network, **persisted queries over GET** let CDNs cache by URL. On the server, cache inside resolvers or data sources (DataLoader per request, Redis across requests), and use cache hints per field to compute `Cache-Control`."]
          ]
        }
      ]
    },
    {
      g: "gRPC & Choosing a Style",
      items: [
        {
          id: "grpc", t: "gRPC: protobuf, HTTP/2 & streaming", level: "mid",
          tldr: "gRPC is a contract-first RPC framework that sends Protocol Buffers over HTTP/2, with generated clients and four call types.",
          points: [
            "You define services and messages in a **`.proto`** file. `protoc` (or `buf`) generates typed client stubs and server interfaces for many languages.",
            "**Protocol Buffers** is a compact binary format. Each field is sent as a field number plus value, not a name, so messages are smaller and faster to parse than JSON.",
            "gRPC runs on **HTTP/2**: many concurrent calls multiplexed over one TCP connection, header compression (HPACK), and full-duplex streams.",
            "Four call types: **unary**, **server streaming**, **client streaming** and **bidirectional streaming**.",
            "Built-in **deadlines** propagate across services, plus cancellation, metadata (headers), interceptors and its own **status codes** (`OK`, `INVALID_ARGUMENT`, `NOT_FOUND`, `DEADLINE_EXCEEDED`, `UNAVAILABLE`, …).",
            "Browsers cannot speak raw gRPC (they lack the needed control over HTTP/2 frames and trailers), so web clients use **gRPC-Web** via a proxy, **Connect**, or a REST gateway (grpc-gateway, JSON transcoding).",
            "Long-lived HTTP/2 connections break simple L4 load balancing: one connection pins to one backend. Use **L7 (request-level) load balancing**, a service mesh, or client-side balancing."
          ],
          table: {
            head: ["Call type", "Proto signature", "Example use"],
            rows: [
              ["Unary", "`rpc Get(Req) returns (Res)`", "Fetch one order"],
              ["Server streaming", "`rpc Watch(Req) returns (stream Ev)`", "Live price feed, large result sets"],
              ["Client streaming", "`rpc Upload(stream Chunk) returns (Res)`", "File or metrics upload, then one summary"],
              ["Bidirectional", "`rpc Chat(stream Msg) returns (stream Msg)`", "Chat, real-time collaboration"]
            ]
          },
          code: {
            title: "orders.proto",
            lang: "text",
            src: `syntax = "proto3";
package shop.orders.v1;

service OrderService {
  rpc GetOrder(GetOrderRequest) returns (Order);                       // unary
  rpc WatchOrder(GetOrderRequest) returns (stream OrderEvent);         // server stream
  rpc ImportOrders(stream Order) returns (ImportSummary);              // client stream
  rpc Support(stream ChatMessage) returns (stream ChatMessage);         // bidi
}

message GetOrderRequest { string order_id = 1; }

message Order {
  string id = 1;
  Status status = 2;
  int64 total_cents = 3;
  repeated LineItem items = 4;
  reserved 5;                 // old field removed: never reuse the number
  reserved "coupon_code";
}

enum Status { STATUS_UNSPECIFIED = 0; PENDING = 1; PAID = 2; SHIPPED = 3; }

message LineItem { string sku = 1; int32 qty = 2; }
message OrderEvent { string order_id = 1; Status status = 2; }
message ImportSummary { int32 imported = 1; }
message ChatMessage { string text = 1; }`
          },
          tips: [
            "Always set a **deadline** on client calls. Without one, a stuck call can hold resources forever.",
            "Field numbers 1–15 take one byte to encode, so give them to the most frequent fields."
          ],
          qa: [
            ["What is gRPC and why is it fast?", "**gRPC** is an open-source RPC framework, originally from Google, where you define services in Protocol Buffers and get generated clients and servers. It is fast because **protobuf** is a compact binary format that is cheap to parse, and **HTTP/2** multiplexes many calls over one long-lived connection with compressed headers."],
            ["Explain the four gRPC streaming types.", "**Unary**: one request, one response. **Server streaming**: one request, a stream of responses (a live feed). **Client streaming**: a stream of requests, one response (upload, then a summary). **Bidirectional**: both sides stream independently over the same HTTP/2 stream (chat). All are declared with the `stream` keyword in the proto."],
            ["When would you use gRPC instead of REST?", "For **internal service-to-service** calls where performance, strict contracts and generated clients in many languages matter, and for streaming. I would avoid it for public or browser-facing APIs, where REST/JSON is easier to consume, debug with curl and cache. Many systems use gRPC inside and REST or GraphQL at the edge."],
            ["What are the challenges of running gRPC in production?", "**Load balancing**: HTTP/2 keeps one long connection, so an L4 balancer sends all calls to one pod; you need L7 or client-side balancing. **Browser support** needs gRPC-Web or Connect. Binary payloads are harder to debug (use grpcurl, reflection). You must also manage proto evolution and set deadlines everywhere."]
          ],
          hood: {
            impl: "A gRPC call is one HTTP/2 stream: a HEADERS frame (path = /package.Service/Method), DATA frames with length-prefixed protobuf messages, and trailers carrying grpc-status.",
            diagram: `One TCP connection (HTTP/2), many concurrent streams
┌─────────────────────────────────────────────────────────┐
│ stream 1: HEADERS :path=/shop.orders.v1.OrderService/   │
│                  GetOrder  content-type=application/grpc│
│           DATA [0|len|protobuf GetOrderRequest]         │
│           ◄ DATA [0|len|protobuf Order]                 │
│           ◄ HEADERS (trailers) grpc-status: 0           │
├─────────────────────────────────────────────────────────┤
│ stream 3: WatchOrder  ◄ DATA ◄ DATA ◄ DATA …  (server)  │
├─────────────────────────────────────────────────────────┤
│ stream 5: Support     DATA ⇄ DATA ⇄ DATA …   (bidi)     │
└─────────────────────────────────────────────────────────┘
Message frame: 1 byte compressed flag | 4 byte length | bytes`,
            points: [
              "The status lives in **trailers**, sent after the body. That is the main reason plain browser fetch cannot implement gRPC.",
              "Protobuf encodes each field as a tag (field number + wire type) then the value; unknown tags are skipped, which is what makes adding fields safe.",
              "HTTP/2 flow control works per stream and per connection, so one slow stream does not block the others at the HTTP layer (TCP head-of-line blocking still exists; HTTP/3 removes it)."
            ]
          }
        },
        {
          id: "rest-graphql-grpc", t: "REST vs GraphQL vs gRPC", level: "basic",
          tldr: "REST for public resource APIs, GraphQL for flexible client-driven reads, gRPC for fast typed service-to-service calls.",
          points: [
            "**REST**: resource-oriented, uses HTTP fully (methods, status, caching), human-readable JSON, universal tooling. Weak at aggregating many resources per screen.",
            "**GraphQL**: one endpoint with a typed schema, client selects fields, great for varied frontends. Harder caching, cost control and N+1 issues.",
            "**gRPC**: contract-first, binary protobuf over HTTP/2, streaming, deadlines. Best inside the data center; poor native browser support.",
            "They are often **combined**: gRPC between microservices, a GraphQL or REST BFF at the edge, and REST webhooks to partners.",
            "Choose based on **consumers** (public, browser, internal), **data shape** (graphs vs resources vs RPC actions), performance needs and team skills."
          ],
          table: {
            head: ["Aspect", "REST", "GraphQL", "gRPC"],
            rows: [
              ["Style", "Resources + HTTP verbs", "Query language over a schema", "Remote procedure calls"],
              ["Transport", "HTTP/1.1, 2 or 3", "Usually HTTP POST (WS for subscriptions)", "HTTP/2"],
              ["Payload", "JSON (any media type)", "JSON", "Protobuf (binary)"],
              ["Contract", "OpenAPI (optional)", "Schema (required)", ".proto (required)"],
              ["Fetching", "Fixed per endpoint", "Client chooses fields", "Fixed per method"],
              ["HTTP caching", "Excellent", "Hard (persisted queries)", "None built in"],
              ["Streaming", "SSE / WebSocket alongside", "Subscriptions", "Native, 4 modes"],
              ["Browser support", "Native", "Native", "Needs gRPC-Web / Connect"],
              ["Errors", "HTTP status + problem+json", "`errors` array, often 200", "gRPC status codes"],
              ["Best for", "Public APIs, CRUD, partners", "Rich UIs, many clients, aggregation", "Internal microservices, low latency, streaming"]
            ]
          },
          code: {
            title: "Same request, three styles",
            lang: "text",
            src: `REST     GET /users/7?fields=name&expand=orders
GraphQL  POST /graphql  { "query": "{ user(id: 7) { name orders { id total } } }" }
gRPC     UserService.GetUser(GetUserRequest{ id: 7 })  → User{ name, orders }`
          },
          tips: [
            "In an interview, avoid \"X is always better\". Give the deciding factors and a hybrid example.",
            "tRPC and Connect are newer options for TypeScript and protobuf-based stacks; mention them only if asked."
          ],
          qa: [
            ["Compare REST, GraphQL and gRPC.", "**REST** models resources over plain HTTP: simple, cacheable, universal, best for public and CRUD APIs. **GraphQL** exposes a typed graph where clients select fields: ideal for varied UIs and aggregation, but harder to cache and protect. **gRPC** uses protobuf over HTTP/2 with generated clients and streaming: fastest and strictly typed, best for internal services.\nA common architecture uses all three at different layers."],
            ["You are designing APIs for a mobile app backed by 20 microservices. What do you choose?", "Internally, **gRPC** between services for speed, strict contracts and deadlines. At the edge, a **BFF** for the mobile app, either GraphQL (if screens need flexible combinations and several client teams) or a REST BFF shaped per screen. Partners and third parties get a documented **REST** API with OpenAPI and webhooks."],
            ["Why not use gRPC for a public API?", "Public consumers expect to call an API with curl or any HTTP library and read JSON. gRPC needs code generation, does not run natively in browsers, cannot be cached by CDNs, and is harder to debug. You can still offer both by **transcoding** gRPC to REST/JSON at a gateway."]
          ]
        }
      ]
    },
    {
      g: "Real-time, Integration & Evolution",
      items: [
        {
          id: "realtime", t: "WebSockets vs SSE vs long polling", level: "basic",
          tldr: "Long polling fakes push with held requests, SSE streams text one way from the server, and WebSockets give a full-duplex channel.",
          points: [
            "**Short polling**: the client asks every N seconds. Simple but wasteful and laggy.",
            "**Long polling**: the server holds the request open until there is data or a timeout, then the client immediately asks again. Works everywhere, but each message costs a new request.",
            "**Server-Sent Events (SSE)**: one long HTTP response with `Content-Type: text/event-stream`. Server → client only, UTF-8 text, browser `EventSource` **auto-reconnects** and sends `Last-Event-ID` so the server can resume.",
            "**WebSockets** (RFC 6455): start as an HTTP request with `Upgrade: websocket`, server replies **101 Switching Protocols**, then both sides send text or binary frames at any time.",
            "SSE works with normal HTTP infrastructure (auth headers, proxies, HTTP/2 multiplexing). Over HTTP/1.1, browsers allow only about **6 connections per domain**, which limits SSE tabs.",
            "WebSockets need sticky or stateful infrastructure: connection-aware load balancing, heartbeats (ping/pong), your own reconnect and resume logic, and a pub/sub backplane (Redis, Kafka) to fan out across servers."
          ],
          table: {
            head: ["", "Long polling", "SSE", "WebSockets"],
            rows: [
              ["Direction", "Server → client (simulated)", "Server → client", "Both ways"],
              ["Protocol", "Plain HTTP requests", "HTTP, `text/event-stream`", "`ws://` / `wss://` after HTTP Upgrade"],
              ["Data", "Any", "UTF-8 text", "Text and binary"],
              ["Reconnect/resume", "Manual", "Built in (`retry`, `Last-Event-ID`)", "Manual"],
              ["Overhead per message", "Full HTTP request", "A few bytes", "2–14 byte frame header"],
              ["Typical use", "Fallback, rare updates", "Notifications, feeds, LLM token streaming", "Chat, games, collaborative editing"]
            ]
          },
          code: {
            title: "SSE wire format",
            lang: "js",
            src: `function sseFrame({ id, event, data, retry }) {
  let s = '';
  if (retry) s += 'retry: ' + retry + '\\n';      // reconnect delay in ms
  if (id) s += 'id: ' + id + '\\n';               // sent back as Last-Event-ID
  if (event) s += 'event: ' + event + '\\n';      // default event type is "message"
  for (const line of String(data).split('\\n')) s += 'data: ' + line + '\\n';
  return s + '\\n';                                // blank line ends the event
}

process.stdout.write(sseFrame({ retry: 5000, id: '41', event: 'price', data: JSON.stringify({ sym: 'ACME', px: 101.5 }) }));
process.stdout.write(sseFrame({ id: '42', data: 'line one\\nline two' }));`,
            out: `retry: 5000
id: 41
event: price
data: {"sym":"ACME","px":101.5}

id: 42
data: line one
data: line two`
          },
          tips: [
            "Proxies may buffer or time out idle streams. Send a comment line (`: ping`) every 15–30 seconds and disable proxy buffering for SSE routes.",
            "Native `EventSource` cannot set custom headers like `Authorization`; use cookies, a short-lived token in the URL, or a fetch-based SSE client."
          ],
          qa: [
            ["WebSockets vs SSE vs long polling: how do you choose?", "If only the server pushes and the data is text (notifications, dashboards, streaming LLM output), use **SSE**: plain HTTP, auto-reconnect with resume, easy to scale. If the client also sends frequent low-latency messages or binary data (chat, games, collaborative editing), use **WebSockets**. Use **long polling** as a fallback or for rare updates where you cannot keep streams open."],
            ["How does a WebSocket connection start?", "The client sends a normal HTTP/1.1 GET with `Upgrade: websocket`, `Connection: Upgrade` and a random `Sec-WebSocket-Key`. The server answers **101 Switching Protocols** with `Sec-WebSocket-Accept` (a hash of the key). After that the TCP connection carries WebSocket frames, not HTTP."],
            ["How do you scale WebSockets to millions of connections?", "Use servers built for many idle connections (event loops), load balancers that support long-lived connections, and a **pub/sub backplane** (Redis, Kafka, NATS) so a message published on one node reaches users connected to another. Add heartbeats, connection limits per node, graceful draining on deploy, and client reconnect with backoff and resume from the last event id."]
          ]
        },
        {
          id: "webhooks", t: "Webhooks: signing, retries & delivery", level: "adv",
          tldr: "Webhooks POST events to a URL the customer registers; sign them, retry with backoff, and expect receivers to dedupe.",
          points: [
            "A **webhook** is a reverse API: when an event happens, your server sends an HTTP POST to the subscriber's URL. It replaces polling.",
            "**Sign every delivery**: compute `HMAC-SHA256(secret, timestamp + '.' + rawBody)` and send it in a header. The receiver recomputes it over the **raw bytes** and compares in **constant time**.",
            "Include a **timestamp** in the signed data and reject old ones (for example older than 5 minutes) to block **replay attacks**. Support **secret rotation** by allowing two valid signatures.",
            "Delivery is **at-least-once**: retry on timeouts and non-2xx responses with exponential backoff (and jitter) for hours or days, then mark the endpoint as failing and alert the owner.",
            "Receivers should return **2xx fast** and process asynchronously (queue), and **dedupe by event id**, because duplicates and out-of-order delivery happen.",
            "Send a **thin payload** (event type + id) or a full snapshot. Thin events plus a fetch avoid stale or out-of-order data issues. The **Standard Webhooks** spec defines common headers (`webhook-id`, `webhook-timestamp`, `webhook-signature`)."
          ],
          table: {
            head: ["Concern", "Sender does", "Receiver does"],
            rows: [
              ["Authenticity", "HMAC sign raw body + timestamp", "Verify with constant-time compare"],
              ["Replay", "Sign the timestamp", "Reject old timestamps, store seen ids"],
              ["Reliability", "Retry with backoff, dead-letter, replay UI", "Return 2xx quickly, queue work"],
              ["Duplicates", "Stable event id across retries", "Idempotent processing by id"],
              ["Ordering", "Include `created_at` / sequence", "Do not assume order; refetch if needed"],
              ["Security", "Only HTTPS, block private IPs (SSRF)", "Keep secret safe, rotate it"]
            ]
          },
          code: [
            {
              title: "Signing and verifying (HMAC-SHA256 + timestamp)",
              lang: "js",
              src: `const crypto = require('crypto');
const secret = 'whsec_test_123';

function sign(rawBody, ts) {
  const mac = crypto.createHmac('sha256', secret).update(ts + '.' + rawBody).digest('hex');
  return 't=' + ts + ',v1=' + mac;
}

function verify(rawBody, header, nowSec, toleranceSec = 300) {
  const parts = Object.fromEntries(header.split(',').map(kv => kv.split('=')));
  if (Math.abs(nowSec - Number(parts.t)) > toleranceSec) return 'rejected: timestamp too old';
  const expected = crypto.createHmac('sha256', secret).update(parts.t + '.' + rawBody).digest();
  const given = Buffer.from(parts.v1, 'hex');
  const ok = given.length === expected.length && crypto.timingSafeEqual(given, expected);
  return ok ? 'ok' : 'rejected: bad signature';
}

const body = JSON.stringify({ id: 'evt_1', type: 'payment.succeeded' });
const header = sign(body, 1767225600);
console.log(verify(body, header, 1767225660));                              // 60 s later
console.log(verify(body.replace('succeeded', 'failed'), header, 1767225660)); // tampered
console.log(verify(body, header, 1767229999));                              // replayed later`,
              out: `ok
rejected: bad signature
rejected: timestamp too old`
            },
            {
              title: "Retry schedule and idempotent receiver",
              lang: "py",
              src: `def retry_delays(attempts, base=30, cap=6 * 3600):
    # exponential backoff in seconds; add random jitter in real code
    return [min(cap, base * 2 ** n) for n in range(attempts)]

print(retry_delays(10))

processed = set()   # in production: a table with a unique event_id column

def handle(event):
    if event["id"] in processed:
        return 200, "duplicate " + event["id"] + " ignored"
    processed.add(event["id"])
    return 200, "processed " + event["type"]

for e in [{"id": "evt_1", "type": "order.paid"}, {"id": "evt_1", "type": "order.paid"}]:
    print(handle(e))`,
              out: `[30, 60, 120, 240, 480, 960, 1920, 3840, 7680, 15360]
(200, 'processed order.paid')
(200, 'duplicate evt_1 ignored')`
            }
          ],
          tips: [
            "Frameworks often parse JSON before your handler runs. Verify the signature on the **raw body**; re-serialised JSON will not match.",
            "Webhook URLs are user input: validate them and block internal addresses, or you have built an **SSRF** tool."
          ],
          qa: [
            ["How would you design a reliable webhook system?", "Store each event in an **outbox** table in the same transaction as the business change. A dispatcher reads it and POSTs to subscriber URLs with an HMAC signature, event id and timestamp. On failure it retries with **exponential backoff and jitter** for a day or more, then moves the event to a dead-letter list, disables endpoints that keep failing and alerts the owner. Provide a UI or API to replay events."],
            ["How does a receiver verify a webhook is genuine?", "Recompute **HMAC-SHA256** over the signed content (timestamp + raw body) with the shared secret, compare it to the header using a **constant-time** comparison, and reject timestamps outside a small tolerance window. Then dedupe by event id so replays within the window are harmless."],
            ["Why should a webhook receiver respond quickly?", "Senders use short timeouts (often a few seconds) and treat a timeout as failure, so slow processing causes **retries and duplicates**. Verify the signature, store or enqueue the event, return 2xx, and do the real work asynchronously."],
            ["Webhooks vs polling vs a streaming connection?", "**Polling** is simple but wasteful and slow to notice changes. **Webhooks** push events to a server-side URL: efficient for server-to-server integration, but the receiver needs a public endpoint and must handle retries and duplicates. **Streaming** (SSE, WebSockets, gRPC streams) suits live clients that stay connected."]
          ]
        },
        {
          id: "gateway-bff", t: "API gateway & Backend for Frontend (BFF)", level: "adv",
          tldr: "A gateway is one shared entry point for cross-cutting concerns; a BFF is a client-specific backend that shapes data for one frontend.",
          points: [
            "An **API gateway** sits in front of services and handles **routing, TLS termination, authentication (JWT/OAuth validation), rate limiting, CORS, request logging, metrics** and sometimes caching and protocol translation (REST ↔ gRPC).",
            "Examples: Kong, AWS API Gateway, Azure API Management, Apigee, Envoy-based gateways, Spring Cloud Gateway, NGINX.",
            "Keep the gateway **thin**. Business logic in the gateway creates a distributed monolith that every team must change.",
            "A **BFF** (Backend for Frontend) is a separate backend per client type (web, iOS, partner). It aggregates calls to many services and returns exactly what that UI needs, owned by the frontend team.",
            "BFFs reduce chattiness on mobile networks and let each client evolve independently. The cost is duplicated logic across BFFs; push shared rules down into services.",
            "A GraphQL server is often used as a single flexible BFF. A **service mesh** (Istio, Linkerd) handles east-west (service-to-service) traffic, while the gateway handles north-south (client-to-system) traffic."
          ],
          table: {
            head: ["", "API gateway", "BFF", "Service mesh"],
            rows: [
              ["Traffic", "North-south (clients in)", "North-south, per client", "East-west (service to service)"],
              ["Owner", "Platform team", "Frontend/product team", "Platform team"],
              ["Main job", "Auth, rate limits, routing, TLS", "Aggregation, shaping data for one UI", "mTLS, retries, traffic shifting, telemetry"],
              ["Business logic", "No", "Presentation logic only", "No"],
              ["Instances", "Usually one shared", "One per client type", "Sidecar or node proxy per service"]
            ]
          },
          code: {
            title: "Gateway route config (illustrative, Kong-style declarative YAML)",
            lang: "yaml",
            src: `services:
  - name: orders
    url: http://orders.internal:8080
    routes:
      - name: orders-v1
        paths: ["/v1/orders"]
    plugins:
      - name: jwt                 # validate tokens once, at the edge
      - name: rate-limiting
        config: { minute: 100, policy: redis, redis_host: redis.internal }
      - name: cors
        config: { origins: ["https://app.example.com"] }`
          },
          tips: [
            "The gateway is a single point of failure and a latency hop: run it redundantly and keep its plugins few and fast.",
            "Even if the gateway validates tokens, services should still check **authorization** for each resource (zero trust)."
          ],
          qa: [
            ["What is an API gateway and what should it do?", "An **API gateway** is the single entry point for external clients. It routes requests to services and handles **cross-cutting concerns**: TLS, authentication, rate limiting, quotas, CORS, request/response logging, metrics and sometimes caching or REST-to-gRPC translation. It should not contain business logic."],
            ["What is the BFF pattern and when would you use it?", "A **Backend for Frontend** is a small backend built for one client type. It calls several services, combines and trims the data, and exposes endpoints shaped for that UI. Use it when web and mobile need very different data, when mobile round trips are costly, or when frontend teams need to ship without waiting for core service changes."],
            ["API gateway vs BFF vs service mesh?", "The **gateway** is a shared, generic edge for all clients, focused on policies. A **BFF** is client-specific and does aggregation and shaping. A **service mesh** manages service-to-service traffic inside the cluster with sidecars: mTLS, retries, timeouts and telemetry. A system often has all three."]
          ]
        },
        {
          id: "backward-compat", t: "Backward compatibility & API evolution", level: "adv",
          tldr: "Evolve APIs by adding, never by changing or removing; clients must tolerate unknown data, and breaking changes need a new version and a migration path.",
          points: [
            "**Backward compatible** means existing clients keep working without changes. Assume every field you ever returned is used by someone (Hyrum's law).",
            "Safe changes: **add** an endpoint, add an optional request field, add a response field, add an optional query parameter, relax a validation.",
            "Breaking changes: remove or rename a field, change a type or format, make an optional input **required**, tighten validation, change default behaviour, change status or error codes, change URL or auth.",
            "Clients must follow the **tolerant reader** rule: ignore unknown fields and handle unknown enum values. Servers follow Postel's idea carefully: be strict about what you send.",
            "For renames, use **expand and contract**: add the new field, write both, migrate clients, watch usage drop to zero, then remove the old one.",
            "Protobuf: never change or reuse a **field number**; mark removed ones `reserved`. GraphQL: add fields, mark old ones `@deprecated`, and remove them only when usage metrics show zero."
          ],
          table: {
            head: ["Change", "REST/JSON", "GraphQL", "gRPC/protobuf"],
            rows: [
              ["Add response field", "Safe (tolerant clients)", "Safe", "Safe (unknown fields skipped)"],
              ["Add required input", "Breaking", "Breaking (non-null arg without default)", "No \"required\" in proto3; validate in code"],
              ["Rename field", "Breaking", "Breaking: add new + deprecate old", "Wire-safe (number unchanged), breaks JSON and code"],
              ["Change type", "Breaking", "Breaking", "Breaking unless wire-compatible"],
              ["Remove field", "Breaking", "Breaking: deprecate first", "Breaking for users; `reserved` the number"],
              ["Add enum value", "Risky for strict clients", "Risky", "Safe on the wire, handle UNSPECIFIED/unknown"]
            ]
          },
          code: {
            title: "Expand and contract for a field rename",
            src: `// Step 1 (expand): return both, accept both
{ "id": "u7", "name": "Asha K", "fullName": "Asha K" }

// Step 2: docs + Deprecation header say "name" is deprecated, SDKs switch to fullName,
//         log which API keys still read or send "name"

// Step 3 (contract, after usage hits zero or in the next major version)
{ "id": "u7", "fullName": "Asha K" }`
          },
          tips: [
            "Changing an error from 400 to 422 or a field from `\"10\"` to `10` is still a breaking change.",
            "Run schema diff checks in CI (oasdiff, `buf breaking`, GraphQL Inspector) so breaking changes need an explicit approval."
          ],
          qa: [
            ["What makes a change backward compatible?", "An existing client, unchanged, still works with the new server. In practice: **adding** endpoints, optional inputs and response fields is safe; **removing, renaming, retyping**, making inputs required, tightening validation or changing semantics and error codes is breaking. This only holds if clients ignore unknown fields, so I document that rule."],
            ["How do you rename a field in a live API used by mobile apps?", "Use **expand and contract**. Add the new field and keep returning the old one, accept both on input, mark the old one deprecated in the spec and headers, and update SDKs. Mobile apps update slowly, so track usage per app version and remove the old field only when usage is near zero or in the next major version."],
            ["How do you evolve protobuf messages safely?", "Never change the **field number** or wire type of an existing field. Add new fields with new numbers. When removing a field, mark its number and name as `reserved` so they are never reused, because an old client would decode new data into the wrong field. Start enums with an `UNSPECIFIED = 0` value and handle unknown values."]
          ]
        }
      ]
    }
  ]
});
