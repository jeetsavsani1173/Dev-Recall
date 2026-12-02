/* Dev Recall — Express.js interview cheat sheet.
   Sources consulted: expressjs.com (5.x API reference, routing, middleware, error handling,
   "Migrating to Express 5", behind proxies, production security and performance best practices),
   Node.js docs (http, cluster, querystring), docs for helmet, cors, express-rate-limit,
   express-session, Passport, zod, joi, express-validator, morgan, pino, supertest, Fastify and
   NestJS, plus common question lists (GeeksforGeeks, InterviewBit, roadmap.sh).
   Written in our own words. Every snippet with `out` is executed by tools/check.mjs and must
   print exactly that output. Express itself is not installed here, so Express code is shown
   without `out`; the runnable snippets re-implement the same ideas in plain Node. */
DR.register({
  id: "express",
  module: "backend",
  title: "Express.js",
  sub: "Routing, the middleware chain, errors, Express 5, auth, security and production",
  lang: "js",
  intro: "Express questions are really questions about **the middleware chain**: what `next()` does, why order matters, how errors travel to a 4-argument handler, and what changed for async code in **Express 5**. After that, interviewers move to real-app concerns: validation, JWT vs sessions, helmet/CORS/rate limiting, project layering, testing with supertest and running behind a reverse proxy. Read the 15-minute revision first, then use **Quiz** mode and answer out loud.",
  quick: [
    "Express is a **minimal, unopinionated** web framework on top of Node's `http` module. An app is just a `(req, res)` function plus a router and a **stack of middleware**.",
    "Middleware signature is `(req, res, next)`. Each one must **end the response or call `next()`**, otherwise the request hangs.",
    "Middleware and routes run **in the order they are registered**. Body parsers, CORS and auth go before routes; the 404 handler and error handler go last.",
    "An **error handler has 4 parameters** `(err, req, res, next)`. Express detects it by `fn.length`, so you must keep all four even if `next` is unused.",
    "`next()` goes to the next matching layer, `next('route')` skips the remaining handlers of the current route, `next('router')` leaves the router, and `next(err)` jumps to error handlers.",
    "**Express 4** does not catch rejected promises from async handlers; you need `try/catch` + `next(err)` or a wrapper. **Express 5** forwards a rejected promise to the error handler automatically.",
    "`req.params` = path segments (`/users/:id`), `req.query` = query string, `req.body` = parsed body (needs `express.json()` or `express.urlencoded()`). All values arrive as **strings** (except a JSON body).",
    "`express.Router()` is a mini-app with its own middleware and routes. Mount it with `app.use('/api/users', router)`. Use `mergeParams: true` to see parent params.",
    "Express 5 path syntax (path-to-regexp v8): wildcards need a name (`/*splat`), optional parts use braces (`/:file{.:ext}`), and regex characters in strings are not allowed.",
    "Express 5 removed `app.del`, `req.param()`, `res.send(status)`, `res.json(obj, status)`, `res.sendfile` and `res.redirect('back')`. It needs **Node 18+**.",
    "Validate every input at the edge (zod, joi or express-validator) and pass only the **validated, whitelisted** data on to services.",
    "**JWT** = stateless signed token, hard to revoke. **Session** = server-side state + cookie id, easy to revoke but needs a shared store (Redis) when you scale out.",
    "Security baseline: `helmet()`, a strict `cors()` allow-list, `express-rate-limit`, body size limits, `app.disable('x-powered-by')` (helmet already removes it), and parameterised DB queries.",
    "Production: `NODE_ENV=production`, a structured logger (pino), a reverse proxy for TLS/gzip, `app.set('trust proxy', 1)` so `req.ip` and `req.secure` are correct, and one process per core (cluster/PM2/containers).",
    "Test with **supertest**: export the `app` without calling `listen()`, then `request(app).get('/users').expect(200)`.",
    "Express = minimal and flexible; **Fastify** = faster, schema-based validation and serialisation, plugin encapsulation; **NestJS** = opinionated TypeScript framework with DI that runs on Express or Fastify."
  ],
  groups: [
    {
      g: "Express basics & routing",
      items: [
        {
          id: "what-is-express", t: "What Express is (and isn't)", level: "basic",
          tldr: "A thin layer over Node's `http` server that adds routing, middleware and helper methods on `req`/`res`.",
          points: [
            "Node's `http.createServer((req, res) => ...)` gives you one callback for **every** request. You have to parse URLs, bodies and route by hand.",
            "Express adds a **router** (method + path matching), a **middleware pipeline**, and helpers like `res.json()`, `res.status()` and `req.query`.",
            "It is **unopinionated**: no ORM, no folder layout, no DI and no validation built in. You choose the libraries.",
            "`const app = express()` returns a function `(req, res, next)`. `app.listen(port)` is just `http.createServer(app).listen(port)`, so you can also pass `app` to an `https` server.",
            "Current major version is **Express 5** (needs Node 18+). Express 4 is still everywhere in existing code, so know both."
          ],
          code: [
            {
              title: "The same endpoint without Express (plain node:http, runnable)",
              src: `const http = require('node:http');

// Express is a (req, res) handler; app.listen() wraps http.createServer
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (req.method === 'GET' && url.pathname === '/hello') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ msg: 'hi ' + url.searchParams.get('name') }));
  }
  res.writeHead(404).end('Not Found');
});

server.listen(0, async () => {
  const base = 'http://localhost:' + server.address().port;
  const a = await fetch(base + '/hello?name=Asha');
  console.log(a.status, a.headers.get('content-type'), await a.json());
  const b = await fetch(base + '/nope');
  console.log(b.status, await b.text());
  server.close();
});`,
              out: `200 application/json { msg: 'hi Asha' }
404 Not Found`
            },
            {
              title: "With Express",
              src: `const express = require('express');
const app = express();

app.get('/hello', (req, res) => {
  res.json({ msg: 'hi ' + req.query.name });   // sets status 200 + Content-Type
});
// unmatched routes fall through to Express's built-in 404 handler

const server = app.listen(3000, (err) => {     // Express 5: listen errors go to the callback
  if (err) throw err;
  console.log('listening on', server.address().port);
});`
            }
          ],
          tips: [
            "Don't say Express is \"a server\". Node's `http` module is the server; Express is the request handler you plug into it.",
            "`app.listen()` returns the Node `http.Server`. Keep the reference so you can call `server.close()` for graceful shutdown."
          ],
          qa: [
            ["What is Express.js and why use it over plain Node `http`?", "**Express** is a minimal web framework that sits on Node's `http` module. Plain `http` gives you one callback per request, so you must parse URLs, bodies, cookies and do routing yourself.\nExpress adds a **router**, a **middleware pipeline** and response helpers like `res.json()`. It stays small and unopinionated, so you pick the rest of the stack."],
            ["What does `express()` return?", "A **function** with the signature `(req, res, next)` that also has methods like `get`, `use` and `listen`. Because it is a plain request handler, you can pass it to `http.createServer(app)` or `https.createServer(opts, app)`, or mount one app inside another with `app.use()`."],
            ["Is Express opinionated? What does that mean for a project?", "No, it is **unopinionated**. There is no required folder structure, ORM, validation or DI. That is flexible but means the team must agree on conventions (layers, error format, validation library). Frameworks like NestJS add those opinions on top."]
          ],
          hood: {
            impl: "`express()` creates an `app` function. When Node's `http.Server` emits `request`, it calls `app(req, res)`, which hands the request to the app's router.",
            diagram: `TCP socket
   │
   ▼
┌──────────────────────┐  'request' event   ┌─────────────────────────┐
│ Node http.Server     │ ─────────────────► │ app(req, res)           │
│ (parses HTTP, makes  │                    │  • extends req / res    │
│  IncomingMessage +   │                    │    with Express helpers │
│  ServerResponse)     │                    │  • router.handle(...)   │
└──────────────────────┘                    └───────────┬─────────────┘
                                                        ▼
                         layer 1 → layer 2 → … → route handler → res.end()
                         (no layer responds) → final handler → 404`,
            points: [
              "`req` and `res` are Node's own `IncomingMessage` and `ServerResponse` objects. Express sets their prototypes to its own objects, which add `req.query`, `res.json()` and so on.",
              "Since Express 5 the routing engine lives in the separate `router` package maintained by the Express team, and `app.router` is back as a reference to the base router.",
              "If no layer sends a response, the **final handler** (the `finalhandler` package) sends a 404, or a 500 if an error was passed along."
            ]
          }
        },
        {
          id: "routing", t: "Routing: methods, params, query & route chaining", level: "basic",
          tldr: "A route is method + path + one or more handlers; params come from the path and query values from the URL.",
          points: [
            "`app.get/post/put/patch/delete(path, ...handlers)`. `app.all()` matches every method. A route matches only if **both** method and path match.",
            "**Route params**: `/users/:id` puts the segment in `req.params.id`. Values are always **strings**, so convert and validate them.",
            "**Query string**: `/search?q=js&page=2` gives `req.query.q` and `req.query.page`, again as strings (or arrays for repeated keys).",
            "**Route chaining**: `app.route('/books').get(list).post(create)` keeps all methods for one path together and avoids typos.",
            "A route can take **several handlers** (`app.get('/x', auth, load, send)`); they behave like middleware for that route only.",
            "Routes are checked in order, so put specific paths (`/users/me`) **before** generic ones (`/users/:id`)."
          ],
          table: {
            title: "Where request data lives",
            head: ["Source", "Example URL / body", "Read with", "Notes"],
            rows: [
              ["Path params", "`/users/42`", "`req.params.id`", "Always strings; part of the resource identity"],
              ["Query string", "`/users?page=2&sort=name`", "`req.query.page`", "Strings or arrays; for filters, sorting, paging"],
              ["Body", "JSON `{ \"name\": \"Asha\" }`", "`req.body.name`", "Needs a body parser; for create/update payloads"],
              ["Headers", "`Authorization: Bearer …`", "`req.get('authorization')`", "Case-insensitive lookup"],
              ["Cookies", "`Cookie: sid=abc`", "`req.cookies.sid`", "Needs `cookie-parser`"]
            ]
          },
          code: [
            {
              title: "Routing in Express",
              src: `const express = require('express');
const app = express();

app.get('/users/me', (req, res) => res.json(req.user));          // specific first
app.get('/users/:id', (req, res) => {
  const id = Number(req.params.id);                                // params are strings
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'bad id' });
  res.json({ id });
});

app.get('/search', (req, res) => {
  const { q = '', page = '1' } = req.query;                        // ?q=js&page=2
  res.json({ q, page: Number(page) });
});

app.route('/books')                                                // route chaining
  .get((req, res) => res.json([]))
  .post((req, res) => res.status(201).json(req.body));

app.get('/files/:name{.:ext}', (req, res) => res.json(req.params)); // Express 5 optional part
app.get('/assets/*splat', (req, res) => res.json(req.params.splat)); // Express 5 named wildcard`
            },
            {
              title: "How '/users/:id' becomes req.params (runnable model)",
              src: `// How '/users/:id' style paths become params (simplified path-to-regexp)
function compile(path) {
  const keys = [];
  const pattern = path.replace(/:(\\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; });
  const re = new RegExp('^' + pattern + '/?$', 'i');
  return url => {
    const m = re.exec(url);
    if (!m) return null;
    const params = Object.create(null);                 // Express 5: null prototype
    keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
    return params;
  };
}

const match = compile('/users/:userId/books/:bookId');
console.log(match('/users/42/books/7'));
console.log(match('/users/42/books/'));
console.log(match('/USERS/a%20b/books/9/'));

const qs = require('node:querystring');                 // Express 5 "simple" parser
console.log(qs.parse('page=2&tag=js&tag=node&filter[age]=30'));
const sp = new URLSearchParams('page=2&tag=js&tag=node');
console.log(sp.get('page'), sp.getAll('tag'), typeof sp.get('page'));`,
              out: `[Object: null prototype] { userId: '42', bookId: '7' }
null
[Object: null prototype] { userId: 'a b', bookId: '9' }
[Object: null prototype] {
  page: '2',
  tag: [ 'js', 'node' ],
  'filter[age]': '30'
}
2 [ 'js', 'node' ] string`
            }
          ],
          tips: [
            "By default routing is **case-insensitive** and ignores a trailing slash (`/Users/42/` matches `/users/:id`). `app.set('case sensitive routing', true)` and `'strict routing'` change that.",
            "Express 5 uses the **simple** query parser by default, so `?filter[age]=30` is **not** turned into a nested object. Set `app.set('query parser', 'extended')` if you need that (it uses `qs`).",
            "A repeated key (`?tag=a&tag=b`) gives an **array**. Code that assumes a string (`req.query.tag.toLowerCase()`) can crash, so validate query input too."
          ],
          qa: [
            ["Difference between `req.params`, `req.query` and `req.body`?", "**`req.params`** holds named path segments (`/users/:id`) and identifies the resource. **`req.query`** holds the parsed query string (`?page=2`) and is used for filters, sorting and paging. **`req.body`** holds the parsed request body and needs a body-parsing middleware.\nParams and query values are always strings, so convert and validate them."],
            ["What is route chaining with `app.route()`?", "`app.route('/books')` returns a single **Route** object on which you chain `.get()`, `.post()`, `.put()` and so on. It groups all methods for one path, avoids repeating the path string and is a little cheaper because the path is matched once."],
            ["Why does `GET /users/me` return \"user not found\" in my app?", "Probably `/users/:id` is registered **before** `/users/me`, so `me` is captured as an id. Routes match in **registration order**. Register the specific route first, or constrain the param in validation."]
          ]
        },
        {
          id: "router", t: "express.Router & modular routes", level: "basic",
          tldr: "`express.Router()` is a mini-app you mount under a path prefix to split routes by feature.",
          points: [
            "A **Router** has its own `use()`, `get()`, `param()` and so on, but no `listen()` or settings. It is \"middleware and routes only\".",
            "Mount it with `app.use('/api/users', usersRouter)`. Inside, paths are **relative** to the mount point (`router.get('/:id')`).",
            "Router-level middleware (`router.use(auth)`) runs only for requests that reach that router.",
            "Params from the mount path are hidden by default. Create the router with `express.Router({ mergeParams: true })` to read `req.params` of the parent.",
            "Inside a mounted router, `req.baseUrl` is the mount path, `req.path` is the rest, and `req.originalUrl` is the full original URL."
          ],
          code: {
            src: `// routes/users.routes.js
const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/users.controller');
const { requireAuth } = require('../middleware/auth');

router.use(requireAuth);                     // only for /api/users/*
router.get('/', ctrl.list);
router.get('/:id', ctrl.getById);
router.post('/', ctrl.create);
module.exports = router;

// routes/posts.routes.js — nested under /api/users/:userId/posts
const posts = express.Router({ mergeParams: true });
posts.get('/', (req, res) => res.json({ userId: req.params.userId }));

// app.js
const app = express();
app.use(express.json());
app.use('/api/users', router);
app.use('/api/users/:userId/posts', posts);`
          },
          tips: [
            "Forgetting `mergeParams: true` is a classic bug: `req.params.userId` is `undefined` inside the child router.",
            "`next('router')` exits the current router and continues with whatever comes after it in the parent. Handy for a router that should only handle some requests."
          ],
          qa: [
            ["What is `express.Router` and why use it?", "**`express.Router()`** creates an isolated instance of middleware and routes, a \"mini-app\". You use it to split routes by feature (users, orders), apply middleware such as auth to one group only, and mount the group under a prefix. It keeps `app.js` small and features independent."],
            ["Difference between `app` and a `Router`?", "Both have `use()` and the HTTP methods. Only the **app** has settings (`app.set`), `app.listen()`, `app.locals` and view rendering. A Router is just a mountable piece of middleware with no server or settings of its own."],
            ["What does `mergeParams` do?", "By default a child router does not see params defined in its **mount path**. With `express.Router({ mergeParams: true })` the parent's `req.params` are merged in, so a router mounted at `/users/:userId/posts` can read `req.params.userId`. If names clash, the child's value wins."]
          ]
        },
        {
          id: "req-res", t: "Request & response objects", level: "basic",
          tldr: "`req` and `res` are Node's objects extended with helpers; send exactly one response per request.",
          points: [
            "Useful `req` fields: `params`, `query`, `body`, `headers`, `get(name)`, `method`, `path`, `originalUrl`, `ip`, `hostname`, `protocol`, `secure`, `cookies` (with cookie-parser).",
            "Useful `res` methods: `status()`, `json()`, `send()`, `sendStatus()`, `set()`, `cookie()`, `clearCookie()`, `redirect()`, `sendFile()`, `download()`, `render()`, `end()`.",
            "`res.status()` and `res.set()` return `res`, so you can **chain**: `res.status(201).json(user)`.",
            "`res.json()` serialises with `JSON.stringify` and sets `Content-Type: application/json`. `res.send()` guesses the type from its argument.",
            "`res.locals` holds data for the **current request only** (e.g. the logged-in user for views). `app.locals` lives for the whole app.",
            "Send **one** response. A second `res.json()` throws `ERR_HTTP_HEADERS_SENT`. Check `res.headersSent` when unsure."
          ],
          table: {
            title: "Response helpers",
            head: ["Method", "What it does", "Typical use"],
            rows: [
              ["`res.json(obj)`", "JSON body + JSON content type", "REST APIs"],
              ["`res.send(body)`", "String/Buffer/object; sets type and ETag", "HTML or text"],
              ["`res.sendStatus(204)`", "Sets status and sends its text", "Empty replies"],
              ["`res.status(code)`", "Sets status only, returns `res`", "Chaining"],
              ["`res.redirect(301, url)`", "Sets `Location` and 3xx (302 default)", "Moved pages, OAuth"],
              ["`res.sendFile(path, opts)`", "Streams a file with the right type", "Downloads, SPA index"],
              ["`res.end()`", "Ends with no Express processing", "Raw Node response"]
            ]
          },
          code: {
            src: `app.post('/users', async (req, res) => {
  const user = await usersService.create(req.body);
  res
    .status(201)
    .location('/users/' + user.id)
    .json(user);
});

app.get('/download/:name', (req, res) => {
  res.download(req.params.name, { root: '/srv/files' });  // root blocks ../ escapes
});

app.post('/logout', (req, res) => {
  res.clearCookie('sid').sendStatus(204);
});

app.use((req, res, next) => {          // per-request data for later handlers/views
  res.locals.requestId = req.get('x-request-id') || crypto.randomUUID();
  next();
});`
          },
          tips: [
            "Always `return` after sending inside an `if` (`return res.status(400).json(...)`). Without `return`, the code below runs and tries to send a second response.",
            "Express 5 removed `res.send(200)` and `res.json(obj, 201)`. Use `res.sendStatus(200)` and `res.status(201).json(obj)`."
          ],
          qa: [
            ["Difference between `res.send()`, `res.json()` and `res.end()`?", "**`res.json()`** always serialises to JSON and sets the JSON content type. **`res.send()`** accepts a string, Buffer or object, picks a content type and adds an ETag. **`res.end()`** is Node's raw method: it ends the response with no Express processing, mainly for empty bodies."],
            ["What causes \"Cannot set headers after they are sent to the client\"?", "Sending **two responses** for one request, for example a missing `return` after an early `res.status(400).json()`, calling `next()` after responding, or an error handler that responds after the route already did. Fix it by returning after each send and by checking `res.headersSent` in error handlers."],
            ["Difference between `res.locals` and `app.locals`?", "**`res.locals`** is scoped to one request and reset for every request, so it is safe for per-request data like the current user. **`app.locals`** lives for the app's lifetime and is shared by all requests, so use it only for constants like the site name."]
          ]
        }
      ]
    },
    {
      g: "Middleware",
      items: [
        {
          id: "middleware-basics", t: "Middleware & the next() chain", level: "basic",
          tldr: "Middleware is a function `(req, res, next)` that runs in registration order and either responds or calls `next()`.",
          points: [
            "Middleware can **run code**, **change `req`/`res`** (e.g. set `req.user`), **end the cycle** by responding, or **call `next()`**.",
            "If it does neither, the request **hangs** until the client times out.",
            "`app.use(fn)` runs for every method and every path; `app.use('/api', fn)` runs for paths that **start with** `/api` (prefix match).",
            "Order is everything: a logger registered after a route never sees requests that route answered.",
            "Calling `next(err)` (any argument except `'route'` or `'router'`) skips all normal middleware and goes to the **error handlers**.",
            "A sync `throw` inside middleware is caught by Express and treated like `next(err)`."
          ],
          code: {
            title: "A tiny Express-style middleware engine (runnable)",
            src: `// A tiny Express-style app: a stack of layers, run in order by next()
function createApp() {
  const stack = [];
  const app = (req, res) => {
    let i = 0;
    function next(err) {
      const layer = stack[i++];
      if (!layer) return console.log(err ? 'final handler: 500 ' + err.message : 'final handler: 404');
      if (!req.url.startsWith(layer.path)) return next(err);
      const isErrorMw = layer.fn.length === 4;          // arity decides the type
      try {
        if (err && isErrorMw) layer.fn(err, req, res, next);
        else if (!err && !isErrorMw) layer.fn(req, res, next);
        else next(err);                                  // skip non-matching kind
      } catch (e) { next(e); }                           // sync throw -> next(err)
    }
    next();
  };
  app.use = (path, fn) => typeof path === 'function'
    ? stack.push({ path: '/', fn: path }) : stack.push({ path, fn });
  return app;
}

const app = createApp();
app.use((req, res, next) => { console.log('logger', req.url); next(); });
app.use('/admin', (req, res, next) => { if (!req.user) throw new Error('no user'); next(); });
app.use('/hello', (req, res) => console.log('handler: hello'));
app.use((err, req, res, next) => console.log('error mw caught:', err.message));

app({ url: '/hello' }, {});
app({ url: '/admin/panel' }, {});
app({ url: '/missing' }, {});`,
            out: `logger /hello
handler: hello
logger /admin/panel
error mw caught: no user
logger /missing
final handler: 404`
          },
          tips: [
            "Calling `next()` **and** sending a response in the same middleware is a bug; later handlers will try to respond again.",
            "Code after `next()` still runs when the downstream call returns, but Express does not wait for async downstream work. Don't use it like Koa's `await next()` for timing; listen to `res.on('finish')` instead."
          ],
          qa: [
            ["What is middleware in Express?", "**Middleware** is a function with access to `req`, `res` and `next`, placed in the request pipeline. It can run code, modify the request or response, end the request by sending a response, or pass control on with `next()`. Logging, body parsing, auth and CORS are all middleware."],
            ["What happens if a middleware neither responds nor calls `next()`?", "The request is **left hanging**. Express has nothing more to run, the socket stays open and the client eventually times out. It is a common bug in conditional branches and in async code that forgets `next` in a `catch`."],
            ["Why does middleware order matter? Give an example.", "Express runs layers **in registration order** and stops at the first one that responds. If `express.json()` is registered after a route, `req.body` is undefined in that route. If auth is registered after `/admin` routes, those routes are unprotected. If the 404 handler comes before routes, everything 404s."],
            ["How would you measure how long each request takes?", "Record `process.hrtime.bigint()` in an early middleware and log in a `res.on('finish', ...)` listener, which fires after the response is fully sent. Don't log right after `next()`, because async handlers have not finished yet. In practice `morgan` or `pino-http` already do this."]
          ],
          hood: {
            impl: "Each `app.use`/`app.METHOD` call pushes a **Layer** (path matcher + handler) onto the router's stack. `next()` is a closure that walks that array with an index.",
            diagram: `router.stack (registration order)
┌──────────────┬──────────────┬──────────────┬──────────────┬──────────────┐
│ Layer        │ Layer        │ Layer(route) │ Layer(route) │ Layer        │
│ use /        │ use /api     │ GET /users   │ POST /users  │ use / (4 arg)│
│ logger       │ json parser  │ list()       │ create()     │ errorHandler │
└──────┬───────┴──────┬───────┴──────┬───────┴──────────────┴──────▲───────┘
       │ next()       │ next()       │ res.json() → done            │
       └──────────────┴──────────────┘                              │
             any next(err) / throw / rejected promise (v5) ─────────┘
             (normal layers are skipped until a 4-arg layer)`,
            points: [
              "For each layer, the router checks the path (prefix match for `use`, full match for routes) and, for routes, the method.",
              "A Route layer has its **own** inner stack of handlers. `next('route')` jumps out of that inner stack to the next layer in the outer stack.",
              "Error handlers are normal layers whose function has `length === 4`. In normal flow they are skipped; in error flow only they run."
            ]
          }
        },
        {
          id: "middleware-types", t: "Middleware types & next('route') / next(err)", level: "mid",
          tldr: "Five kinds: application-level, router-level, error-handling, built-in and third-party. `next` has four forms.",
          points: [
            "**Application-level**: bound to `app` with `app.use()` or `app.METHOD()`.",
            "**Router-level**: same, but bound to an `express.Router()` instance, so it only runs for that router.",
            "**Error-handling**: four arguments `(err, req, res, next)`, registered **after** routes.",
            "**Built-in**: `express.json()`, `express.urlencoded()`, `express.static()`, `express.raw()` and `express.text()`.",
            "**Third-party**: from npm, e.g. `helmet`, `cors`, `morgan`, `cookie-parser`, `express-session`, `compression`.",
            "**Configurable middleware** is just a factory that returns middleware: `const requireRole = role => (req, res, next) => ...`."
          ],
          table: {
            title: "The four ways to call next",
            head: ["Call", "Effect", "Where it works"],
            rows: [
              ["`next()`", "Go to the next matching layer", "Everywhere"],
              ["`next('route')`", "Skip the rest of this route's handlers, try the next matching route", "Only in `app.METHOD` / `router.METHOD` handlers"],
              ["`next('router')`", "Leave the current router, continue in the parent", "Inside a Router"],
              ["`next(err)`", "Skip normal layers, run error handlers", "Everywhere"]
            ]
          },
          code: {
            src: `// configurable middleware (factory)
const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) return res.sendStatus(401);
  if (!roles.includes(req.user.role)) return res.sendStatus(403);
  next();
};
app.delete('/users/:id', requireAuth, requireRole('admin'), usersCtrl.remove);

// next('route'): use a different route for a special case
app.get('/users/:id',
  (req, res, next) => (req.params.id === 'me' ? next('route') : next()),
  (req, res) => res.json({ id: req.params.id }));      // skipped for 'me'
app.get('/users/:id', (req, res) => res.json(req.user)); // handles /users/me

// next(err): hand off to the error handler
app.get('/orders/:id', async (req, res, next) => {
  const order = await orders.find(req.params.id);
  if (!order) return next(new NotFoundError('order'));
  res.json(order);
});`
          },
          tips: [
            "`next('route')` inside `app.use()` middleware does nothing special; it only works in route handlers.",
            "Express 5 also treats a middleware that returns a **rejected promise** as `next(err)`. A resolved promise does **not** call `next()` for you."
          ],
          qa: [
            ["What are the types of middleware in Express?", "**Application-level** (`app.use`, `app.get`), **router-level** (`router.use`), **error-handling** (4 arguments), **built-in** (`express.json`, `express.urlencoded`, `express.static`, `express.raw`, `express.text`) and **third-party** (helmet, cors, morgan, cookie-parser and so on)."],
            ["Difference between `next()`, `next('route')` and `next(err)`?", "**`next()`** moves to the next matching layer. **`next('route')`** skips the remaining handlers of the current route and moves to the next route that matches; it only works in `app.METHOD`/`router.METHOD` handlers. **`next(err)`** skips every normal handler and goes to error-handling middleware. There is also `next('router')` to leave a router."],
            ["Difference between `app.use('/api', fn)` and `app.get('/api', fn)`?", "**`app.use`** matches any HTTP method and any path that **starts with** `/api` (`/api/users` too), and inside it `req.path` has the prefix removed. **`app.get`** matches only `GET` and the **exact** path pattern. Use `use` for middleware and mounting, and methods for endpoints."],
            ["How would you apply middleware to all routes except a few?", "Options: mount the protected routes on a router that uses the middleware; register public routes **before** the middleware; or write a wrapper `unless(paths, mw)` that calls `next()` early for listed paths. The router approach is the clearest."]
          ]
        },
        {
          id: "body-static", t: "Body parsing & static files", level: "basic",
          tldr: "`express.json()` and `express.urlencoded()` fill `req.body`; `express.static()` serves files from a folder.",
          points: [
            "`express.json()` parses bodies whose `Content-Type` is JSON. Other types are skipped, so `req.body` stays **`undefined` in Express 5** (it was `{}` in Express 4).",
            "`express.urlencoded()` parses HTML form posts. In Express 5 `extended` defaults to **false** (simple `querystring`); set `extended: true` for nested objects via `qs`.",
            "Both have a `limit` option (default **100kb**). Bodies above it get **413 Payload Too Large**; invalid JSON gives **400**.",
            "File uploads (`multipart/form-data`) are **not** handled by Express; use `multer` or `busboy`.",
            "`express.static('public', opts)` serves files with correct type, ETag and `Cache-Control` (`maxAge`). It calls `next()` if the file isn't found.",
            "Express 5 static: `dotfiles` defaults to `'ignore'`, which also hides **dot-directories** like `.well-known` unless you allow them."
          ],
          code: {
            src: `const path = require('node:path');

app.use(express.json({ limit: '1mb' }));                  // application/json
app.use(express.urlencoded({ extended: false }));         // HTML forms
app.post('/webhooks/stripe',
  express.raw({ type: 'application/json' }),             // raw Buffer for signature checks
  stripeWebhookHandler);

app.use('/static', express.static(path.join(__dirname, 'public'), {
  maxAge: '1d',                    // Cache-Control for browsers/CDNs
  index: false
}));
app.use('/.well-known',
  express.static(path.join(__dirname, 'public/.well-known'), { dotfiles: 'allow' }));

// SPA fallback (Express 5 wildcard syntax)
app.get('/{*splat}', (req, res) =>
  res.sendFile('index.html', { root: path.join(__dirname, 'dist') }));`
          },
          tips: [
            "Use an absolute path (`path.join(__dirname, 'public')`) for `express.static`. A relative path is resolved from the folder where you **start** Node.",
            "Webhook signature checks need the **raw** body. Mount `express.raw()` on that route before (or instead of) the global `express.json()`."
          ],
          qa: [
            ["Why is `req.body` undefined in my POST route?", "Either no body parser is registered (or it is registered **after** the route), or the client did not send a matching `Content-Type` (e.g. missing `application/json`), so `express.json()` skipped it. In Express 5 an unparsed body is `undefined`; in Express 4 it was `{}`."],
            ["Difference between `express.json()` and `express.urlencoded()`?", "**`express.json()`** parses JSON bodies (`application/json`), as sent by fetch/axios. **`express.urlencoded()`** parses `application/x-www-form-urlencoded`, as sent by classic HTML forms. `extended: true` uses the `qs` library for nested objects; `false` (default in Express 5) uses the simple parser."],
            ["How do you handle file uploads in Express?", "Express has no multipart parser. Use **multer** (built on busboy) as route middleware, e.g. `upload.single('avatar')`, with size limits and file-type checks. For large files, stream straight to object storage (S3) or use pre-signed URLs so files don't go through the Node process at all."],
            ["How does `express.static` work and how would you serve a React build?", "It maps the URL path to a file under the root folder, guards against `../` traversal, and streams the file with type, ETag and cache headers. If nothing matches it calls `next()`. For an SPA, serve the build folder with `express.static`, then add a catch-all that sends `index.html` for client-side routes, after the API routes."]
          ]
        }
      ]
    },
    {
      g: "Errors & Express 5",
      items: [
        {
          id: "error-handling", t: "Error-handling middleware", level: "mid",
          tldr: "Errors go to middleware with four parameters, registered last; one central handler formats every error.",
          points: [
            "Signature `(err, req, res, next)`. Express checks the **function's arity** (`fn.length === 4`), so you must declare all four parameters.",
            "Register error handlers **after** all routes and the 404 handler. You can chain several (log, then respond).",
            "Errors reach it via `next(err)`, a sync `throw`, or (Express 5) a rejected promise from a handler.",
            "A **404 is not an error** to Express: if no route matches, add a normal catch-all middleware at the end that returns 404.",
            "If `res.headersSent` is true (e.g. a stream failed halfway), call `next(err)` so the **default handler** closes the connection.",
            "The default handler returns 500 with the stack trace in development, and hides the stack when `NODE_ENV=production`."
          ],
          code: [
            {
              title: "Central error handling",
              src: `class AppError extends Error {
  constructor(status, message, code) { super(message); this.status = status; this.code = code; }
}

// ...routes above...

app.use((req, res, next) => next(new AppError(404, 'Route not found', 'NOT_FOUND')));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);          // let Express close the socket
  const status = err.status || err.statusCode || 500;
  req.log?.error({ err }, 'request failed');      // pino-http logger
  res.status(status).json({
    error: {
      code: err.code || 'INTERNAL',
      message: status < 500 ? err.message : 'Something went wrong'  // don't leak internals
    }
  });
});`
            },
            {
              title: "Why arity matters (runnable)",
              src: `const handlers = [
  function errorHandler(err, req, res, next) {},
  function looksLikeOne(err, req, res) {},        // 3 params: treated as normal middleware!
  (err, req, res, next = () => {}) => {}          // default param: length is 3
];
for (const fn of handlers) {
  console.log((fn.name || 'arrow').padEnd(13), fn.length, fn.length === 4 ? 'error handler' : 'normal middleware');
}`,
              out: `errorHandler  4 error handler
looksLikeOne  3 normal middleware
arrow         3 normal middleware`
            }
          ],
          tips: [
            "Linters flag the unused `next` and people delete it; the handler then silently stops being an error handler. Keep it and disable the rule for that line.",
            "Body-parser errors carry `err.status` (400, 413) and `err.type` (`'entity.parse.failed'`, `'entity.too.large'`), so a central handler can map them to clean 4xx responses."
          ],
          qa: [
            ["How do you define error-handling middleware in Express?", "Define a function with **exactly four parameters** `(err, req, res, next)` and register it with `app.use()` **after** all routes. Express recognises it by its arity. Any `next(err)`, sync throw, or (Express 5) rejected promise jumps straight to it, skipping normal middleware."],
            ["How do you handle 404s in Express?", "A 404 is **not** an error in Express, it just means no layer responded. Add a normal middleware at the very end (`app.use((req, res) => res.status(404).json(...))`) or have it call `next(new NotFoundError())` so the central error handler formats it."],
            ["Why check `res.headersSent` in an error handler?", "If part of the response was already sent (for example, while streaming a file), you can't change the status or send JSON. Calling `next(err)` hands it to Express's **default handler**, which closes the connection so the client sees a failed response instead of a hang or a crash."],
            ["How do you design a consistent API error format?", "Throw typed errors (`AppError` with `status` and a stable `code`) from services, and map them in **one central error handler** to a fixed shape like `{ error: { code, message, details } }`. Log the full error with a request id, but return generic messages for 5xx so you don't leak stack traces or SQL. Many teams follow **RFC 9457 problem details**."]
          ]
        },
        {
          id: "async-errors", t: "Async errors: Express 4 vs Express 5", level: "mid",
          tldr: "Express 4 ignores rejected promises from handlers; Express 5 forwards them to the error handler.",
          points: [
            "In **Express 4**, a sync `throw` is caught, but an error thrown **inside an async function** becomes a rejected promise that Express never looks at.",
            "Result in Express 4: no response (the request hangs) and an **unhandledRejection**, which crashes the process on modern Node by default.",
            "Express 4 fixes: `try/catch` + `next(err)` in every handler, a wrapper like `asyncHandler(fn)`, or the `express-async-errors` patch package.",
            "In **Express 5**, if a handler or middleware **returns a rejected promise**, Express calls `next(err)` with the rejection value for you.",
            "Express 5 still cannot see errors in **callbacks that aren't returned** (`setTimeout`, old-style `fs.readFile(cb)`, event emitters). Pass those to `next(err)` yourself.",
            "Errors raised in a stream's `'error'` event must also be forwarded manually, or use `stream.pipeline` with a callback that calls `next`."
          ],
          code: [
            {
              title: "asyncHandler: what Express 5 does for you (runnable)",
              src: `// Express 4 needs a wrapper so async errors reach next(err).
// Express 5 does this itself: if a handler returns a rejected promise, it calls next(err).
const asyncHandler = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const findUser = async id => { if (id !== '1') throw new Error('User ' + id + ' not found'); return { id, name: 'Asha' }; };

const getUser = asyncHandler(async (req, res) => {
  const user = await findUser(req.params.id);
  res.json(user);
});

const res = { json: body => console.log('200', body) };
const next = err => console.log('next(err) ->', err.message);

getUser({ params: { id: '1' } }, res, next);
getUser({ params: { id: '9' } }, res, next);

// Without the wrapper, the rejection escapes the chain:
process.on('unhandledRejection', e => console.log('unhandledRejection:', e.message));
(async (req, res) => { await findUser(req.params.id); })({ params: { id: '5' } }, res);`,
              out: `200 { id: '1', name: 'Asha' }
next(err) -> User 9 not found
unhandledRejection: User 5 not found`
            },
            {
              title: "Express 5 vs Express 4 handler",
              src: `// Express 5: just await; a rejection goes to the error handler
app.get('/users/:id', async (req, res) => {
  const user = await usersService.get(req.params.id);   // may throw NotFoundError
  res.json(user);
});

// Express 4: must catch and forward
app.get('/users/:id', async (req, res, next) => {
  try {
    res.json(await usersService.get(req.params.id));
  } catch (err) {
    next(err);
  }
});

// Both versions: callback APIs are invisible to Express, forward manually
app.get('/legacy', (req, res, next) => {
  fs.readFile('/data.txt', 'utf8', (err, text) => {
    if (err) return next(err);
    res.send(text);
  });
});`
            }
          ],
          tips: [
            "Don't add `.catch(next)` **and** keep `async` handlers on Express 5 out of habit; it works, but it's noise. Do keep it if the code must also run on Express 4.",
            "Express 5 calls `next(err)` only for the **promise returned** by the handler. A floating promise you didn't `await` or `return` is still unhandled."
          ],
          qa: [
            ["What happens when an async route handler throws in Express 4?", "The `throw` turns into a **rejected promise**. Express 4 ignores the return value of handlers, so the error never reaches `next`. The client gets **no response** and hangs, and Node reports an `unhandledRejection`, which by default **crashes the process** on Node 15+."],
            ["How did Express 5 change async error handling?", "Express 5 checks whether a middleware or handler **returns a promise**. If it rejects, Express calls `next(err)` with the rejection value, so `async` handlers can just `await` and let errors bubble to the central error handler. No wrapper or `express-async-errors` needed."],
            ["Write an `asyncHandler` wrapper and explain it.", "`const asyncHandler = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);`\nIt returns a normal middleware that calls the original function, wraps the result in a promise (so sync functions work too) and forwards any rejection to **`next`**, which sends it to the error middleware."],
            ["In Express 5, are there errors that still won't reach the error handler?", "Yes. Errors in **callbacks or timers** that aren't part of the returned promise (`setTimeout`, `fs.readFile(cb)`), errors in **event emitters/streams**, and promises you start but don't `await`. Forward these with `next(err)`, use `stream.pipeline`, and keep a `process.on('unhandledRejection')` logger as a last resort."]
          ],
          hood: {
            impl: "In Express 5 the router's Layer calls your function, checks if the result is a promise-like value, and attaches a rejection handler that calls `next(err)`.",
            diagram: `router layer runs your handler
        │
        ▼
  ret = fn(req, res, next)   ── sync throw ─────────────► next(err)
        │
        ├── ret is a Promise?  (Express 5 only)
        │        │
        │        ├── rejects(e) ──────────────────────► next(e || Error)
        │        └── resolves   → nothing (you must respond or call next)
        │
        └── Express 4: return value ignored
                 └── rejects(e) → unhandledRejection → process crash`,
            points: [
              "A rejection with a falsy value (e.g. `Promise.reject()`) is still forwarded, as a generic `Error`, so the chain never silently continues.",
              "The check is on the **return value**, which is why `async` functions work: they always return a promise.",
              "Error-handling middleware may itself be `async`; a rejection there is passed on to the next error handler."
            ]
          }
        },
        {
          id: "express-5", t: "Express 5 changes", level: "adv",
          tldr: "Express 5 keeps the same API but modernises path syntax, async errors and defaults, and removes old signatures.",
          points: [
            "Requires **Node 18+**. Stable since late 2024; `npm install express` now installs v5.",
            "Uses **path-to-regexp v8**: named wildcards (`/*splat`, or `/{*splat}` to also match `/`), braces for optional parts (`/:file{.:ext}`), no `?`, `+`, `*` or `()` regex syntax inside string paths.",
            "Reserved characters `()[]?+!` must be escaped with `\\` in paths. Use an **array of paths** or a real RegExp object instead of inline regex.",
            "`req.params` has a **null prototype** for string paths, wildcard values are **arrays** of segments, and unmatched optional params are **omitted**.",
            "`req.query` is now a **getter** (not writable) and uses the **simple** parser by default; `req.body` is `undefined` when not parsed; `urlencoded` `extended` defaults to `false`.",
            "`res.status()` only accepts integers 100–999; `app.listen` passes server errors (like `EADDRINUSE`) to its callback; body parsers support Brotli."
          ],
          table: {
            title: "Removed or changed in Express 5",
            head: ["Express 4", "Express 5"],
            rows: [
              ["`app.get('/*', ...)`", "`app.get('/*splat', ...)` or `'/{*splat}'`"],
              ["`'/:file.:ext?'`", "`'/:file{.:ext}'`"],
              ["`app.del(path, fn)`", "`app.delete(path, fn)`"],
              ["`req.param('id')`", "`req.params.id`, `req.body.id` or `req.query.id`"],
              ["`res.send(404)`", "`res.sendStatus(404)`"],
              ["`res.json(obj, 201)` / `res.send(body, 201)`", "`res.status(201).json(obj)`"],
              ["`res.redirect(url, 301)`", "`res.redirect(301, url)`"],
              ["`res.redirect('back')`", "`res.redirect(req.get('Referrer') || '/')`"],
              ["`res.sendfile()`", "`res.sendFile()`"],
              ["`req.acceptsCharset()` etc.", "Plural: `req.acceptsCharsets()`, `acceptsEncodings()`, `acceptsLanguages()`"],
              ["Async rejection ignored", "Rejection forwarded to `next(err)`"],
              ["`req.body` default `{}`", "`req.body` is `undefined` if not parsed"]
            ]
          },
          code: {
            src: `// Express 5 path patterns
app.get('/files/*splat', (req, res) => {
  // GET /files/a/b.txt -> req.params.splat is ['a', 'b.txt']
  res.send(req.params.splat.join('/'));
});

app.get('/{*splat}', spaFallback);                    // also matches '/'
app.get('/:file{.:ext}', (req, res) => res.json(req.params));  // /image -> { file: 'image' }
app.get(['/discussion/:slug', '/page/:slug'], showPage);       // instead of '/(discussion|page)/:slug'
app.get(/^\\/v\\d+\\/status$/, status);                   // a RegExp object is still allowed

// Express 5 upgrade helper
// npx codemod@latest @expressjs/v5-migration-recipe`
          },
          tips: [
            "The new path rules exist partly for **security**: the old regex-like strings could create patterns vulnerable to ReDoS.",
            "Express 5 code that mutates `req.query` (e.g. `req.query.page = 1` in a validator) breaks. Store cleaned values in `res.locals` or `req.validated` instead.",
            "The dotfiles default means `/.well-known/...` returns 404 after upgrading unless you add `dotfiles: 'allow'` for that folder."
          ],
          qa: [
            ["What are the main changes in Express 5?", "**Async errors**: rejected promises from handlers go to the error handler. **Path syntax**: path-to-regexp v8, so named wildcards (`/*splat`), braces for optional segments, and no inline regex. **Removed APIs**: `app.del`, `req.param`, `res.send(status)`, `res.json(obj, status)`, `res.sendfile`, `redirect('back')`. **Defaults**: `req.body` undefined when unparsed, simple query parser, `urlencoded` extended false, static `dotfiles: 'ignore'`. It needs Node 18+."],
            ["How do you write a catch-all route in Express 5?", "Wildcards must be named: `app.get('/*splat', fn)` matches any path **below** `/`, and `app.get('/{*splat}', fn)` also matches `/` itself. `req.params.splat` is an **array** of path segments. The old `'*'` string throws at startup."],
            ["How would you migrate a large Express 4 app to Express 5?", "Upgrade Node to 18+, run the official **codemods** (`@expressjs/v5-migration-recipe`), then run the tests. Manually fix **route strings** (wildcards, `?`, regex groups), code that writes to `req.query` or relies on `req.body` being `{}`, `urlencoded` extended defaults, and static dotfiles. Remove `express-async-errors`/wrappers once the async behaviour is verified. Roll out behind a canary."],
            ["Why is `req.params` a null-prototype object in Express 5?", "Params come from user input. A **null prototype** means names like `__proto__` or `constructor` are plain keys and can't reach `Object.prototype`, which reduces prototype-pollution risk. The side effect is that `req.params.hasOwnProperty()` no longer exists; use `Object.hasOwn(req.params, 'id')`."]
          ]
        }
      ]
    },
    {
      g: "Validation, auth & security",
      items: [
        {
          id: "validation", t: "Input validation (zod, joi, express-validator)", level: "mid",
          tldr: "Validate body, params and query at the edge, reject with 400, and pass only parsed, whitelisted data on.",
          points: [
            "Never trust `req.body`, `req.params` or `req.query`. Check **types, required fields, formats and ranges** before business logic runs.",
            "Build a reusable **`validate(schema)` middleware** so routes stay clean and errors have one shape.",
            "**Whitelist**: keep only known fields (`zod` strips unknown keys by default), which blocks mass assignment like `isAdmin: true`.",
            "**Coerce** strings from params and query (`z.coerce.number()`), because they never arrive as numbers.",
            "Validation (shape) is separate from **authorization** (may this user do it) and **business rules** (is the email already taken).",
            "Return **400** (or 422) with a list of field errors; never a 500."
          ],
          table: {
            title: "Popular validation libraries",
            head: ["Library", "Style", "TypeScript types", "Notes"],
            rows: [
              ["zod", "Schema objects, `safeParse`", "Inferred with `z.infer`", "Very popular in TS stacks; reuse schemas on the frontend"],
              ["joi", "Schema objects, `validate`", "Separate typing needed", "Mature, rich rules, from the hapi ecosystem"],
              ["express-validator", "Middleware chains `body('email').isEmail()`", "Partial", "Wraps validator.js; also sanitizers like `trim`, `escape`"],
              ["ajv", "JSON Schema", "Via JSON Schema types", "Very fast; same schema format Fastify uses"]
            ]
          },
          code: [
            {
              title: "zod + a validate() middleware",
              src: `const { z } = require('zod');

const createUser = z.object({
  name: z.string().trim().min(1),
  email: z.string().email(),
  age: z.coerce.number().int().min(13).optional()
});

const validate = (schema, source = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    return res.status(400).json({ error: 'VALIDATION', issues: result.error.issues });
  }
  req.validated = { ...req.validated, [source]: result.data };  // req.query is read-only in v5
  next();
};

app.post('/users', validate(createUser), async (req, res) => {
  res.status(201).json(await users.create(req.validated.body));
});

// express-validator equivalent
const { body, validationResult, matchedData } = require('express-validator');
app.post('/signup',
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 12 }),
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    res.json(matchedData(req));
  });`
            },
            {
              title: "The same idea in plain JS (runnable)",
              src: `// A validate(schema) middleware factory, the same shape you build around zod/joi
const rules = {
  string: v => typeof v === 'string' && v.trim() !== '',
  email: v => typeof v === 'string' && /^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(v),
  int: v => Number.isInteger(v) && v >= 0
};

const validate = schema => (req, res, next) => {
  const issues = [];
  const data = {};
  for (const [field, type] of Object.entries(schema)) {
    if (!rules[type](req.body[field])) issues.push(field + ': expected ' + type);
    else data[field] = req.body[field];
  }
  if (issues.length) return res.status(400).json({ issues });
  req.body = data;                    // keep only known fields (drops isAdmin)
  next();
};

const createUser = validate({ name: 'string', email: 'email', age: 'int' });
const res = { status(c) { this.code = c; return this; }, json(b) { console.log(this.code, b); } };

const good = { body: { name: 'Asha', email: 'a@x.io', age: 30, isAdmin: true } };
createUser(good, res, () => console.log('next() with', good.body));

const bad = { body: { name: ' ', email: 'nope', age: '30' } };
createUser(bad, res, () => console.log('never runs'));`,
              out: `next() with { name: 'Asha', email: 'a@x.io', age: 30 }
400 {
  issues: [
    'name: expected string',
    'email: expected email',
    'age: expected int'
  ]
}`
            }
          ],
          tips: [
            "Validate `req.params` and `req.query` too, not just the body. An unvalidated `?limit=1000000` is a cheap DoS.",
            "Passing `req.body` straight into an ORM `create()` or a Mongo query is how **mass assignment** and **NoSQL injection** (`{ \"$gt\": \"\" }`) happen."
          ],
          qa: [
            ["How do you validate requests in Express?", "Use a schema library (**zod**, **joi** or **express-validator**) inside a reusable middleware that validates `body`, `params` and `query`. On failure it returns **400** with field-level errors; on success it passes the **parsed, whitelisted** data to the handler. Services then never see raw input."],
            ["zod vs joi vs express-validator?", "**zod** defines schemas in code and infers TypeScript types, so it suits TS projects and can be shared with the frontend. **joi** is a mature schema library from hapi with very rich rules but no type inference. **express-validator** is a set of middleware chains over validator.js, field by field, with built-in sanitizers. All three work; pick one and standardise."],
            ["What is mass assignment and how do you prevent it?", "**Mass assignment** is when the server copies all client fields into a model, so a user can send `role: 'admin'` or `isVerified: true`. Prevent it by **whitelisting** fields with a schema (zod strips unknown keys by default), using DTOs, and never passing `req.body` straight to the ORM."]
          ]
        },
        {
          id: "jwt-auth", t: "JWT authentication middleware", level: "mid",
          tldr: "Verify a signed token from the `Authorization` header in middleware, put the claims on `req.user`, then authorize per route.",
          points: [
            "A **JWT** is `header.payload.signature`, each part base64url-encoded. The signature proves the token was issued by someone with the key; the payload is **readable by anyone**.",
            "Login flow: check credentials, `jwt.sign({ sub, role }, secret, { expiresIn: '15m' })`, return the token. Client sends `Authorization: Bearer <token>`.",
            "Middleware: read the header, `jwt.verify(token, secret, { algorithms: ['HS256'] })`, set `req.user`, else **401**.",
            "**401 Unauthorized** = not authenticated (no or bad token). **403 Forbidden** = authenticated but not allowed.",
            "Use **short-lived access tokens** plus a **refresh token** (httpOnly cookie, rotated, stored server-side so it can be revoked).",
            "Pin the algorithm list and use a strong secret, or RS256/ES256 key pairs when other services must verify tokens."
          ],
          code: [
            {
              title: "JWT middleware with jsonwebtoken",
              src: `const jwt = require('jsonwebtoken');

function requireAuth(req, res, next) {
  const header = req.get('authorization') || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return res.status(401).json({ error: 'missing token' });
  try {
    const claims = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    req.user = { id: claims.sub, role: claims.role };
    next();
  } catch (err) {                                   // TokenExpiredError, JsonWebTokenError
    res.status(401).json({ error: err.name === 'TokenExpiredError' ? 'token expired' : 'invalid token' });
  }
}

app.post('/auth/login', validate(loginSchema), async (req, res) => {
  const user = await auth.checkPassword(req.validated.body);     // bcrypt/argon2 compare
  if (!user) return res.status(401).json({ error: 'invalid credentials' });
  const accessToken = jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET,
    { expiresIn: '15m', algorithm: 'HS256' });
  res.json({ accessToken });
});

app.get('/me', requireAuth, (req, res) => res.json(req.user));`
            },
            {
              title: "What sign/verify actually do (runnable, node:crypto)",
              src: `// What jwt.sign / jwt.verify do for HS256, using only node:crypto
const crypto = require('node:crypto');
const b64url = obj => Buffer.from(JSON.stringify(obj)).toString('base64url');
const hmac = (data, secret) => crypto.createHmac('sha256', secret).update(data).digest('base64url');

function sign(payload, secret) {
  const head = b64url({ alg: 'HS256', typ: 'JWT' });
  const body = b64url(payload);
  return head + '.' + body + '.' + hmac(head + '.' + body, secret);
}

function verify(token, secret, now) {
  const [head, body, sig] = token.split('.');
  const expected = hmac(head + '.' + body, secret);
  if (sig.length !== expected.length ||
      !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) throw new Error('invalid signature');
  const claims = JSON.parse(Buffer.from(body, 'base64url').toString());
  if (claims.exp && now >= claims.exp) throw new Error('jwt expired');
  return claims;
}

const token = sign({ sub: 'u1', role: 'admin', exp: 1000 }, 'secret');
console.log(token.split('.').length, 'parts');
console.log(verify(token, 'secret', 900));
for (const [tok, now] of [[token, 1000], [token.slice(0, -2) + 'xx', 900]]) {
  try { verify(tok, 'secret', now); } catch (e) { console.log('401:', e.message); }
}
// The payload is only encoded, not encrypted:
console.log(JSON.parse(Buffer.from(token.split('.')[1], 'base64url')).role);`,
              out: `3 parts
{ sub: 'u1', role: 'admin', exp: 1000 }
401: jwt expired
401: invalid signature
admin`
            }
          ],
          tips: [
            "Never put secrets or personal data in the payload. It is **base64url, not encryption**.",
            "Use `jwt.verify`, never `jwt.decode`, for auth. `decode` does not check the signature.",
            "Storing tokens in `localStorage` exposes them to XSS. An httpOnly, Secure, SameSite cookie is safer, but then you must think about CSRF."
          ],
          qa: [
            ["How do you implement JWT authentication in Express?", "On login, verify the password hash and **sign** a short-lived token with the user id and role. The client sends it as `Authorization: Bearer <token>`. An **auth middleware** verifies the signature, expiry and algorithm, sets `req.user`, or returns 401. Role checks are a second middleware that returns 403."],
            ["How do you log out or revoke a JWT?", "A JWT stays valid until it expires, since the server keeps no state. Options: keep access tokens **short-lived** (5–15 min) and revoke the **refresh token** in the DB; keep a **denylist** of token ids (`jti`) in Redis until expiry; or bump a per-user `tokenVersion` that the middleware checks. Each adds some server state back."],
            ["Difference between 401 and 403?", "**401 Unauthorized** means the request is not authenticated: no credentials or invalid/expired ones. The client should log in. **403 Forbidden** means the server knows who you are, but you don't have permission. Logging in again won't help."],
            ["HS256 vs RS256 for JWTs?", "**HS256** uses one shared secret to sign and verify, so every verifier can also mint tokens. Fine for a single service. **RS256/ES256** sign with a **private key** and verify with a public key (often published as a JWKS), so many services can verify without being able to issue tokens. Use it for microservices and third-party identity providers."]
          ],
          hood: {
            impl: "Verification recomputes the signature over `header.payload` with the key and compares it in constant time, then checks claims like `exp`, `nbf`, `aud` and `iss`.",
            diagram: `eyJhbGciOi...  .  eyJzdWIiOi...  .  SflKxwRJSM...
└── header ───┘    └── payload ──┘    └── signature ──┘
 {alg, typ}         {sub, role, exp}   HMAC-SHA256(header.payload, key)

Client ──Authorization: Bearer <jwt>──► requireAuth
                                          │ 1. split, base64url-decode
                                          │ 2. alg in allow-list?
                                          │ 3. signature matches?   ✗ → 401
                                          │ 4. exp / nbf / aud ok?  ✗ → 401
                                          ▼
                                   req.user = claims → next()`,
            points: [
              "Pinning `algorithms` blocks the classic **alg confusion** attacks (`alg: none`, or treating an RSA public key as an HMAC secret).",
              "Comparing signatures with a normal `===` can leak timing information; libraries use constant-time comparison.",
              "Because no DB lookup happens, a JWT check is cheap, but a changed role or banned user isn't seen until the token expires."
            ]
          }
        },
        {
          id: "sessions-passport", t: "Sessions (express-session) & Passport", level: "adv",
          tldr: "Sessions keep auth state on the server keyed by a cookie id; Passport plugs login strategies into that flow.",
          points: [
            "`express-session` sets a signed cookie holding only a **session id**; the data lives in a **store**. Since v1.5 it doesn't need `cookie-parser`.",
            "The default **MemoryStore** leaks memory and isn't shared between processes. Use Redis (`connect-redis`) or a DB store in production.",
            "Key options: `secret`, `resave: false`, `saveUninitialized: false`, `cookie: { httpOnly, secure, sameSite, maxAge }`, `store`, `name`.",
            "Call `req.session.regenerate()` on login to prevent **session fixation**, and `req.session.destroy()` on logout.",
            "**Passport** is auth middleware with 500+ **strategies** (local, JWT, Google, GitHub OAuth). `serializeUser` stores the user id in the session; `deserializeUser` loads the user into `req.user` on each request.",
            "Behind a TLS-terminating proxy, `cookie.secure: true` needs `app.set('trust proxy', 1)`, otherwise the cookie is never set."
          ],
          table: {
            title: "Sessions vs JWT",
            head: ["Aspect", "Server session + cookie", "JWT (stateless)"],
            rows: [
              ["State", "On server (Redis/DB)", "Inside the token"],
              ["Revocation", "Easy: delete the session", "Hard: wait for expiry or keep a denylist"],
              ["Scaling", "Needs a shared store", "Any instance can verify"],
              ["Per-request cost", "Store lookup", "Signature check only"],
              ["Main browser risk", "CSRF (cookie auto-sent)", "XSS if kept in localStorage; CSRF if kept in a cookie"],
              ["Best fit", "Server-rendered apps, first-party web", "APIs, mobile, service-to-service"]
            ]
          },
          code: {
            src: `const session = require('express-session');
const { RedisStore } = require('connect-redis');
const passport = require('passport');
const LocalStrategy = require('passport-local').Strategy;

app.set('trust proxy', 1);                     // TLS ends at the load balancer
app.use(session({
  store: new RedisStore({ client: redisClient }),
  name: 'sid',
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, secure: true, sameSite: 'lax', maxAge: 1000 * 60 * 60 * 8 }
}));

passport.use(new LocalStrategy({ usernameField: 'email' }, async (email, password, done) => {
  try {
    const user = await users.verifyPassword(email, password);
    return done(null, user || false);          // false -> authentication failed
  } catch (err) { return done(err); }
}));
passport.serializeUser((user, done) => done(null, user.id));
passport.deserializeUser((id, done) => users.findById(id).then(u => done(null, u), done));

app.use(passport.initialize());
app.use(passport.session());

app.post('/login', passport.authenticate('local', { failureRedirect: '/login' }),
  (req, res) => res.redirect('/dashboard'));
app.post('/logout', (req, res, next) => {
  req.logout(err => (err ? next(err) : res.redirect('/')));   // callback required in 0.6+
});`
          },
          tips: [
            "`saveUninitialized: false` avoids creating a session (and a store write) for every anonymous visitor; it also helps with cookie-consent rules.",
            "Recent Passport versions regenerate the session on `req.login()` to stop fixation. If you roll your own login, call `req.session.regenerate()` yourself."
          ],
          qa: [
            ["How does `express-session` work?", "On the first write to `req.session`, it creates a random **session id**, saves the data in a **store**, and sends the id in a **signed cookie**. On later requests it reads the cookie, checks the signature, loads the data from the store into `req.session`, and saves it back at the end if it changed."],
            ["Why shouldn't you use the default MemoryStore in production?", "It keeps sessions in the process's memory, so it **leaks** (no proper cleanup), is **lost on restart**, and isn't **shared** across cluster workers or pods, so users get logged out when the load balancer picks another instance. Use Redis or a DB-backed store."],
            ["Sessions or JWT for a new web app?", "For a **first-party browser app**, server sessions with an httpOnly, Secure, SameSite cookie are usually simpler and safer: easy revocation, nothing readable by JS. **JWTs** suit APIs consumed by mobile apps, third parties or many services that need to verify identity without a shared store. Many systems combine them: a session or refresh cookie plus short-lived access JWTs."],
            ["What do `serializeUser` and `deserializeUser` do in Passport?", "**`serializeUser`** runs at login and decides what to store in the session, usually just the user id. **`deserializeUser`** runs on every later request, takes that id and loads the user, which Passport puts on **`req.user`**. Keeping only the id keeps the session small and the user data fresh."],
            ["What is session fixation and how do you prevent it?", "An attacker gets a victim to use a session id the attacker knows, then waits for the victim to log in with it. Prevent it by **issuing a new session id on login** (`req.session.regenerate()`), using httpOnly/Secure cookies and never accepting session ids from URLs."]
          ]
        },
        {
          id: "security", t: "Security: helmet, CORS, rate limiting & sanitisation", level: "mid",
          tldr: "Layer defences: secure headers, a strict CORS allow-list, rate limits, size limits, validated input and parameterised queries.",
          points: [
            "**helmet()** sets secure headers: Content-Security-Policy, Strict-Transport-Security, `X-Content-Type-Options: nosniff`, `X-Frame-Options`, Referrer-Policy, and removes `X-Powered-By`.",
            "**cors()** controls which **browser origins** may read responses. Use an allow-list; `origin: '*'` can't be combined with credentials (browsers reject it).",
            "CORS is enforced by **browsers only**. It is not access control: curl and servers ignore it, so you still need auth.",
            "**express-rate-limit** caps requests per IP/key per window (stricter on `/login`). Use a Redis store when running many instances.",
            "**Sanitise/limit input**: body `limit`, validation, parameterised SQL / ORM, reject keys starting with `$` for Mongo, escape output in templates to stop XSS.",
            "Also: keep dependencies patched (`npm audit`), store secrets in env/secret managers, use HTTPS everywhere, and use CSRF protection for cookie-based auth."
          ],
          table: {
            title: "Threat → Express defence",
            head: ["Threat", "Defence"],
            rows: [
              ["XSS", "Escape output, CSP via helmet, httpOnly cookies"],
              ["CSRF (cookie auth)", "`SameSite` cookies, CSRF tokens, check `Origin`"],
              ["SQL / NoSQL injection", "Parameterised queries, schema validation, strip `$` keys"],
              ["Brute force / scraping", "Rate limiting, account lockout, CAPTCHA"],
              ["Large payload DoS", "`express.json({ limit })`, timeouts, proxy limits"],
              ["Clickjacking", "`X-Frame-Options` / CSP `frame-ancestors` (helmet)"],
              ["Info leakage", "No `X-Powered-By`, generic 5xx messages, no stack traces in prod"]
            ]
          },
          code: [
            {
              title: "Security middleware setup",
              src: `const helmet = require('helmet');
const cors = require('cors');
const { rateLimit } = require('express-rate-limit');

app.use(helmet());
app.use(cors({
  origin: ['https://app.example.com', 'https://admin.example.com'],
  credentials: true,                       // allow cookies; origin must not be '*'
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']
}));
app.use(express.json({ limit: '100kb' }));

const apiLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 300,
  standardHeaders: 'draft-7', legacyHeaders: false });
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10 });
app.use('/api', apiLimiter);
app.post('/auth/login', loginLimiter, login);

// parameterised query, never string concatenation
const { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [req.validated.body.email]);`
            },
            {
              title: "How a fixed-window rate limiter works (runnable)",
              src: `// Fixed-window rate limiter, the idea behind express-rate-limit's default store
function rateLimit({ windowMs, limit }) {
  const hits = new Map();                       // key -> { count, resetAt }
  return (req, res, next, now) => {
    const key = req.ip;
    let entry = hits.get(key);
    if (!entry || now >= entry.resetAt) entry = { count: 0, resetAt: now + windowMs };
    entry.count++;
    hits.set(key, entry);
    if (entry.count > limit) {
      const retry = Math.ceil((entry.resetAt - now) / 1000);
      return res.status(429, 'Retry-After ' + retry + 's');
    }
    next();
  };
}

const limiter = rateLimit({ windowMs: 60_000, limit: 3 });
const res = { status: (code, note) => console.log(code, note) };
const times = [0, 10_000, 20_000, 30_000, 61_000];
for (const t of times) limiter({ ip: '1.2.3.4' }, res, () => console.log('200 at', t / 1000 + 's'), t);
limiter({ ip: '5.6.7.8' }, res, () => console.log('200 other ip'), 30_000);`,
              out: `200 at 0s
200 at 10s
200 at 20s
429 Retry-After 30s
200 at 61s
200 other ip`
            }
          ],
          tips: [
            "Behind a proxy without `trust proxy`, `req.ip` is the **proxy's** IP, so the rate limiter puts every user in one bucket.",
            "The default in-memory rate-limit store is **per process**: with 4 workers a user effectively gets 4× the limit. Use a shared store (Redis)."
          ],
          qa: [
            ["What does helmet do?", "**helmet** is middleware that sets security-related HTTP **response headers**: a Content-Security-Policy, HSTS, `nosniff`, frame protection, a strict Referrer-Policy and cross-origin policies, and it removes `X-Powered-By`. It hardens the browser side against XSS, clickjacking and MIME sniffing. It does not validate input or authenticate anyone."],
            ["What is CORS and how do you configure it in Express?", "**CORS** is a browser mechanism that blocks a page from reading responses from another origin unless the server allows it with `Access-Control-Allow-*` headers. For non-simple requests the browser sends a **preflight** `OPTIONS` first. In Express use the `cors` package with an explicit `origin` allow-list, and `credentials: true` only if you need cookies (then the origin can't be `*`)."],
            ["Does CORS protect my API from unauthorised clients?", "No. CORS is **enforced by browsers** to protect users, not servers. Any non-browser client (curl, Postman, another server) ignores it. You still need authentication, authorization and rate limiting on the API."],
            ["How would you rate limit an API running on 10 instances?", "Use `express-rate-limit` (or a gateway/proxy limit) with a **shared store** like Redis so counts are global. Key by user id or API key when authenticated, and by IP otherwise, with `trust proxy` set so `req.ip` is real. Use tighter limits on login and expensive endpoints, return **429** with `Retry-After`, and consider a sliding window or token bucket to avoid bursts at window edges."],
            ["How do you prevent NoSQL injection in an Express + MongoDB app?", "Attackers send objects instead of strings, e.g. `{ \"password\": { \"$ne\": null } }`. Validate that fields are **strings** with a schema, reject or strip keys starting with `$` or containing `.`, and enable the driver/ODM's query sanitising options (e.g. Mongoose `sanitizeFilter`)."]
          ]
        }
      ]
    },
    {
      g: "Architecture, logging & testing",
      items: [
        {
          id: "logging", t: "Logging: morgan & pino", level: "basic",
          tldr: "morgan writes one access-log line per request; pino is a fast structured JSON logger for app and request logs.",
          points: [
            "**morgan** is HTTP access logging: method, URL, status, response time. Presets: `dev` (coloured), `combined` (Apache style), `common`, `short`, `tiny`.",
            "**pino** writes **JSON logs** with levels and is very fast because it does little work in the main thread. `pino-http` logs each request and adds `req.log`.",
            "Structured JSON logs are easy to search in ELK, Loki, Datadog or CloudWatch. Use `pino-pretty` only for local development.",
            "Add a **request id** (from `X-Request-Id` or generated) to every log line so you can trace one request across services.",
            "Never log passwords, tokens or full card numbers; use pino's `redact` option.",
            "Don't use `console.log` in production code: it has no levels, no structure and is synchronous when writing to a terminal or file."
          ],
          code: {
            src: `const morgan = require('morgan');
const pinoHttp = require('pino-http');
const crypto = require('node:crypto');

if (process.env.NODE_ENV !== 'production') app.use(morgan('dev'));

app.use(pinoHttp({
  genReqId: (req, res) => {
    const id = req.get('x-request-id') || crypto.randomUUID();
    res.setHeader('x-request-id', id);
    return id;
  },
  redact: ['req.headers.authorization', 'req.headers.cookie', 'req.body.password'],
  level: process.env.LOG_LEVEL || 'info'
}));

app.get('/orders/:id', async (req, res) => {
  req.log.info({ orderId: req.params.id }, 'loading order');   // child logger with reqId
  res.json(await orders.get(req.params.id));
});`
          },
          tips: [
            "Logging the full request body on every request is slow and a privacy risk. Log ids and sizes, not payloads.",
            "Write logs to **stdout** and let the platform (Docker, Kubernetes, systemd) collect them, as the twelve-factor app suggests."
          ],
          qa: [
            ["morgan vs pino (or winston)?", "**morgan** only does HTTP **access logs**: one line per request. **pino** and **winston** are general **application loggers** with levels, structured fields and transports. pino focuses on speed and JSON output; winston is more configurable. A common setup is `pino-http` for both request and app logs."],
            ["How would you trace a single request through logs?", "Generate or accept a **correlation/request id** in the first middleware, return it in a response header, attach it to a **child logger** (`req.log`) so every line has it, and forward it in headers to downstream services. With OpenTelemetry you get trace ids and spans for the same purpose."],
            ["Why structured (JSON) logs?", "Log tools can **index and query fields** (`status:500 AND route:/orders`), build dashboards and alerts, and nobody has to write regexes for free-text lines. It also keeps context like user id and request id as real fields."]
          ]
        },
        {
          id: "project-structure", t: "Project structure: routes, controllers, services", level: "mid",
          tldr: "Keep HTTP code thin: routes wire URLs, controllers translate HTTP, services hold business logic, repositories talk to the DB.",
          points: [
            "**Routes**: map method + path to middleware and a controller. No logic.",
            "**Controllers**: read validated input from `req`, call a service, choose status and response shape. Only layer that knows `req`/`res`.",
            "**Services**: business rules and transactions, framework-free. Throw domain errors (`NotFoundError`), never call `res`.",
            "**Repositories/models**: data access (SQL, Prisma, Mongoose). Swappable and mockable in tests.",
            "Split `app.js` (build and export the app) from `server.js` (`listen`, signals). Tests import `app` without opening a port.",
            "Feature folders (`src/users/{routes,controller,service,repo}.js`) scale better than one folder per layer in large apps. Centralise config in one validated module."
          ],
          code: [
            {
              title: "Typical layout",
              lang: "text",
              src: `src/
  app.js              # builds app: middleware, routes, error handler; exports app
  server.js           # app.listen(), graceful shutdown
  config/index.js     # reads + validates env vars once
  middleware/         # auth, validate, requestId, errorHandler
  modules/
    users/
      users.routes.js       # router.get('/:id', validate(...), ctrl.getById)
      users.controller.js   # req/res <-> service
      users.service.js      # business rules, throws AppError
      users.repository.js   # SQL / ORM
      users.schema.js       # zod schemas
  lib/errors.js
tests/
  users.e2e.test.js         # supertest against app`
            },
            {
              title: "Thin controller, testable service (runnable)",
              src: `// Layered design: the service has no req/res, so it is easy to unit test
const assert = require('node:assert/strict');

class NotFoundError extends Error { constructor(m) { super(m); this.status = 404; } }

const makeUserService = repo => ({
  async getUser(id) {
    const user = await repo.findById(id);
    if (!user) throw new NotFoundError('user ' + id + ' not found');
    const { passwordHash, ...safe } = user;     // never leak the hash
    return safe;
  }
});

// controller: HTTP in, HTTP out (in Express 5 a rejection goes to next(err))
const makeUserController = service => ({
  getUser: async (req, res) => res.status(200).json(await service.getUser(req.params.id))
});

(async () => {
  const fakeRepo = { findById: async id => (id === '1' ? { id, name: 'Asha', passwordHash: 'x' } : null) };
  const service = makeUserService(fakeRepo);

  assert.deepEqual(await service.getUser('1'), { id: '1', name: 'Asha' });
  await assert.rejects(service.getUser('2'), { status: 404 });
  console.log('service tests passed');

  const res = { status(c) { this.c = c; return this; }, json(b) { console.log(this.c, b); } };
  await makeUserController(service).getUser({ params: { id: '1' } }, res);
})();`,
              out: `service tests passed
200 { id: '1', name: 'Asha' }`
            }
          ],
          tips: [
            "A \"fat controller\" that runs SQL and business rules inside the route handler is the most common Express code-review comment.",
            "Factory functions (`makeUserService(repo)`) give you lightweight **dependency injection** without a DI container."
          ],
          qa: [
            ["How do you structure a large Express application?", "Separate **routes → controllers → services → repositories**, grouped by **feature module**. Put cross-cutting concerns (auth, validation, logging, error handling) in `middleware/`, config in one validated module, and split `app.js` from `server.js`. Services stay framework-free, which makes them testable and reusable from jobs or queues."],
            ["Why keep `req` and `res` out of the service layer?", "It keeps business logic **independent of HTTP**. The same service can be called from a cron job, a queue consumer or a GraphQL resolver, and it can be unit tested with plain objects. It also stops the service from deciding status codes, which is a transport concern."],
            ["Why separate `app.js` from `server.js`?", "`app.js` builds and exports a configured app; `server.js` calls `listen()` and handles signals. Tests (supertest) import the app **without binding a port**, and you can reuse the app in serverless handlers or with `https.createServer`."]
          ]
        },
        {
          id: "testing", t: "Testing with supertest", level: "mid",
          tldr: "supertest sends real HTTP requests to your exported app on an ephemeral port and asserts status, headers and body.",
          points: [
            "`request(app)` starts the app on a random free port for the test and closes it after, so you don't call `listen()`.",
            "Chain `.get()/.post()`, `.set()` headers, `.send()` a body, then `.expect(status)`, `.expect('Content-Type', /json/)` or read `res.body`.",
            "Works with Jest, Vitest, Mocha or the built-in `node:test` runner.",
            "**Unit tests**: services with fake repositories. **Integration tests**: routes + middleware + a real test DB (Docker/Testcontainers). Mock only external services.",
            "Use `request.agent(app)` to keep cookies across requests (session login flows).",
            "Test the unhappy paths: validation 400s, 401/403, 404, and that the error handler hides internals."
          ],
          code: {
            src: `// tests/users.e2e.test.js (Jest or Vitest)
const request = require('supertest');
const app = require('../src/app');          // app, not server: no listen()

describe('GET /api/users/:id', () => {
  it('returns the user', async () => {
    const res = await request(app)
      .get('/api/users/1')
      .set('Authorization', 'Bearer ' + testToken)
      .expect('Content-Type', /json/)
      .expect(200);
    expect(res.body).toMatchObject({ id: '1', name: 'Asha' });
    expect(res.body).not.toHaveProperty('passwordHash');
  });

  it('401 without a token', () => request(app).get('/api/users/1').expect(401));

  it('400 on invalid body', async () => {
    const res = await request(app).post('/api/users').send({ email: 'nope' }).expect(400);
    expect(res.body.error).toBe('VALIDATION');
  });
});

// session flow keeps cookies
it('logs in and reads profile', async () => {
  const agent = request.agent(app);
  await agent.post('/login').send({ email: 'a@x.io', password: 'secret123456' }).expect(302);
  await agent.get('/me').expect(200);
});`
          },
          tips: [
            "If tests hang after finishing, something is still open: a DB pool, Redis client or a server you started with `listen()`. Close them in `afterAll`.",
            "Avoid asserting on full error messages from libraries; assert on your own stable error `code`."
          ],
          qa: [
            ["How do you test an Express API?", "Export the `app` without `listen()`, and use **supertest** to send real HTTP requests to it from Jest/Vitest/node:test. Assert status, headers and body. Unit test services separately with fake repositories, and run integration tests against a real test database for the data layer."],
            ["Why export `app` instead of the server for tests?", "If the module calls `listen()` on a fixed port, tests clash on the port, run in parallel badly and leave open handles. With the app exported, supertest binds an **ephemeral port** per request chain and closes it, so tests are isolated."],
            ["What would you mock and what would you keep real in integration tests?", "Keep **your own code real**: routes, middleware, validation, services and ideally the database (a container or test schema), because most bugs live in those seams. **Mock external** systems you don't own: payment providers, email, third-party APIs, often with `nock` or MSW, and the clock if needed."]
          ]
        }
      ]
    },
    {
      g: "Production & ecosystem",
      items: [
        {
          id: "production", t: "Performance & production: NODE_ENV, compression, cluster, proxies", level: "adv",
          tldr: "Run in production mode, behind a reverse proxy, one process per core, with correct `trust proxy` and graceful shutdown.",
          points: [
            "**`NODE_ENV=production`**: Express caches view templates and hides stack traces in error responses; many libraries also skip dev-only work.",
            "**Never block the event loop**: avoid sync APIs (`fs.readFileSync`, `crypto.pbkdf2Sync`) and heavy CPU work in handlers. Move CPU work to worker threads or a queue.",
            "**Compression**: `compression()` middleware gzips responses, but in production it is usually better done by the **reverse proxy/CDN** (Nginx, ALB, Cloudflare).",
            "**Use all cores**: Node runs JS on one thread. Run several processes with `node:cluster`, PM2 cluster mode, or more containers/pods behind a load balancer. Keep the app **stateless** (sessions in Redis).",
            "**Reverse proxy** (Nginx, ALB, Envoy): TLS termination, gzip, static/CDN caching, request size limits, buffering slow clients.",
            "**`app.set('trust proxy', 1)`** trusts one hop of `X-Forwarded-*`, so `req.ip`, `req.protocol` and `req.secure` show the client's real values. Set `true` only if the last proxy overwrites those headers.",
            "**Graceful shutdown**: on `SIGTERM`, stop accepting (`server.close()`), finish in-flight requests, close DB pools, then exit. Add `/health` and `/ready` endpoints for the orchestrator."
          ],
          table: {
            title: "Scaling options",
            head: ["Option", "How", "Notes"],
            rows: [
              ["node:cluster", "Primary forks N workers sharing one port", "Built in; restart dead workers yourself"],
              ["PM2 cluster mode", "`pm2 start app.js -i max`", "Restarts, zero-downtime reloads, logs"],
              ["Containers", "1 process per container, many replicas", "Kubernetes/ECS do restarts and scaling"],
              ["worker_threads", "Offload CPU tasks inside one process", "For CPU work, not for more HTTP throughput"]
            ]
          },
          code: {
            src: `// server.js
const app = require('./app');

app.set('trust proxy', 1);                 // exactly one proxy (e.g. ALB / Nginx) in front
app.disable('x-powered-by');

const server = app.listen(process.env.PORT || 3000, (err) => {
  if (err) throw err;                      // Express 5: EADDRINUSE etc. arrive here
});
server.keepAliveTimeout = 65_000;          // longer than the load balancer's idle timeout
server.headersTimeout = 66_000;

function shutdown(signal) {
  console.log(signal + ' received, draining');
  server.close(async () => {               // stop new connections, wait for in-flight
    await db.end();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();   // hard stop
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

// cluster (if not using PM2/containers)
// const cluster = require('node:cluster'); const os = require('node:os');
// if (cluster.isPrimary) { for (let i = 0; i < os.availableParallelism(); i++) cluster.fork();
//   cluster.on('exit', () => cluster.fork()); } else { require('./server'); }`
          },
          tips: [
            "Setting `trust proxy` to `true` while the app is **directly reachable** lets clients spoof `X-Forwarded-For`, which breaks IP rate limits and audit logs.",
            "If the Node keep-alive timeout is shorter than the load balancer's idle timeout, you get random **502s**. Make Node's longer.",
            "Load test (autocannon, k6) and profile (`--cpu-prof`, clinic.js) before tuning; the bottleneck is usually the DB or a sync call, not Express."
          ],
          qa: [
            ["What does setting `NODE_ENV=production` do for Express?", "Express **caches view templates**, and the default error handler stops sending **stack traces**. Many libraries also turn off dev-only checks and verbose logging. Express's own docs point to it as one of the simplest performance wins. It should be set by the deployment environment, not hard-coded."],
            ["Why and how do you use `trust proxy`?", "Behind a load balancer, the TCP peer is the **proxy**, so `req.ip` shows the proxy's IP and `req.protocol` shows `http` even when the client used HTTPS. Setting **`trust proxy`** makes Express read `X-Forwarded-For`/`-Proto`/`-Host`. Set it to the number of hops or the proxy's IPs/subnet; only use `true` if the last proxy overwrites those headers, otherwise clients can spoof them."],
            ["Node is single-threaded. How do you use all CPU cores with Express?", "Run **several processes**: `node:cluster` or PM2 cluster mode on a VM, or several container replicas behind a load balancer in Kubernetes/ECS. The app must be **stateless** (sessions, rate-limit counters and caches in Redis). For CPU-heavy work inside a request, use `worker_threads` or a job queue so the event loop stays free."],
            ["Should compression be done in Express or in Nginx?", "Prefer the **reverse proxy or CDN**: it is native code, frees the Node event loop and can cache compressed results. Use the `compression` middleware when there is no proxy that can do it. Never compress twice, and skip already-compressed content like images."],
            ["Your Express API's p99 latency spikes under load. How do you investigate?", "Check **event loop lag** first (`perf_hooks.monitorEventLoopDelay`): sync code, big `JSON.stringify`, regex or bcrypt with high cost on the main thread. Then check the **DB** (slow queries, pool exhaustion), downstream calls without timeouts, and GC pauses. Use tracing (OpenTelemetry) and a CPU profile under a load test, fix the hot path, and scale out once the per-process cost is reasonable."]
          ],
          hood: {
            impl: "In production the Node process is one of many identical workers behind a proxy that terminates TLS and forwards the client's details in `X-Forwarded-*` headers.",
            diagram: `Client ──HTTPS──► CDN / Load balancer / Nginx
                   │  TLS ends here, gzip, size limits
                   │  adds X-Forwarded-For: <client ip>
                   │       X-Forwarded-Proto: https
                   ▼ HTTP
   ┌───────────────┬───────────────┬───────────────┐
   │ Node worker 1 │ Node worker 2 │ Node worker N │  cluster / PM2 / pods
   │ Express app   │ Express app   │ Express app   │  trust proxy = 1
   └───────┬───────┴───────┬───────┴───────┬───────┘
           └───────────────┼───────────────┘
                           ▼
              Redis (sessions, rate limits) + DB`,
            points: [
              "With `node:cluster`, the primary process accepts connections and hands them to workers (round-robin by default on Linux).",
              "Every worker has its own memory, so anything kept in a module-level variable (caches, counters, MemoryStore sessions) is **not shared**.",
              "`trust proxy = 1` means \"take the client address from the right-most `X-Forwarded-For` entry added by the one trusted hop\"; anything further left could be forged by the client."
            ]
          }
        },
        {
          id: "express-vs-others", t: "Express vs Fastify vs NestJS", level: "adv",
          tldr: "Express is minimal and universal; Fastify is faster with built-in schemas and plugins; NestJS is a structured TypeScript framework on top of either.",
          points: [
            "**Express**: tiny core, huge middleware ecosystem, almost every Node developer knows it. You add structure, validation and typing yourself.",
            "**Fastify**: designed for low overhead. JSON Schema **validation and serialisation** per route, built-in **pino** logging, an **encapsulated plugin** system, hooks, and first-class async/await.",
            "**NestJS**: opinionated, TypeScript-first, Angular-style **modules, controllers, providers and DI**, plus guards, pipes and interceptors. Uses Express by default and can switch to Fastify via an adapter.",
            "Express performance is fine for most apps; the database is usually the bottleneck. Fastify wins when per-request overhead matters at high RPS.",
            "Express middleware can run in Fastify via `@fastify/express` or `@fastify/middie`, which helps gradual migration."
          ],
          table: {
            title: "Framework comparison",
            head: ["Aspect", "Express", "Fastify", "NestJS"],
            rows: [
              ["Style", "Minimal, unopinionated", "Minimal core + plugins", "Opinionated, layered"],
              ["Language", "JS (types via @types/express)", "JS/TS, good built-in types", "TypeScript first"],
              ["Validation", "Bring your own (zod/joi)", "JSON Schema built in (ajv)", "Pipes + class-validator or zod"],
              ["Serialisation", "`JSON.stringify`", "Schema-based fast serializer", "Depends on adapter"],
              ["Logging", "Bring your own", "pino built in", "Built-in Logger, pluggable"],
              ["Extensibility", "Linear middleware chain", "Encapsulated plugins + lifecycle hooks", "Modules, DI, guards, interceptors"],
              ["Async errors", "Handled in v5, not v4", "Handled", "Handled (exception filters)"],
              ["Raw speed", "Good", "Usually the fastest of the three", "Adapter speed + small overhead"],
              ["Best for", "Small/medium APIs, prototypes, max flexibility", "High-throughput APIs, microservices", "Large teams, enterprise, long-lived codebases"]
            ]
          },
          code: {
            title: "Same route in Fastify (for comparison)",
            src: `const fastify = require('fastify')({ logger: true });     // pino built in

fastify.get('/users/:id', {
  schema: {
    params: { type: 'object', properties: { id: { type: 'integer' } }, required: ['id'] },
    response: { 200: { type: 'object', properties: { id: { type: 'integer' }, name: { type: 'string' } } } }
  }
}, async (request) => {
  return usersService.get(request.params.id);   // returned value is serialised by schema
});

fastify.listen({ port: 3000 });`
          },
          tips: [
            "Don't claim \"Express is slow\" as a reason to switch. Ask what the bottleneck is; usually it is I/O, not the framework.",
            "Fastify's response schema also acts as a **whitelist**: fields not in the schema (like `passwordHash`) are not sent."
          ],
          qa: [
            ["Express vs Fastify?", "Both are minimal Node frameworks. **Fastify** has lower overhead, built-in JSON Schema validation and fast serialisation, pino logging, encapsulated plugins and lifecycle hooks. **Express** has the bigger ecosystem and familiarity, and a simpler linear middleware model. Choose Fastify for high-throughput services, Express when ecosystem and team familiarity matter more."],
            ["Express vs NestJS?", "**Express** is a small library: you decide structure, DI and validation. **NestJS** is a full framework built **on top of** Express (or Fastify) that gives TypeScript, modules, DI, guards, pipes, interceptors and testing utilities out of the box. Nest suits big teams that want consistency; Express suits small services and teams that want control."],
            ["Your team is starting a new Node API. Which framework would you pick and why?", "It depends on the team and scale. For a **small service** or a team fluent in Express, Express 5 with zod, pino and a clear layered structure is quick and well understood. For **high RPS** or many microservices, Fastify for its schema validation and speed. For a **large, long-lived** codebase with many developers, NestJS for enforced structure and DI. I'd justify the choice with team skills, ecosystem needs and non-functional requirements, not benchmarks alone."]
          ]
        }
      ]
    }
  ]
});
