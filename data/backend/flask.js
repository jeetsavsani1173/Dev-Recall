/* Dev Recall — Flask interview cheat sheet.
   Sources consulted: the official Flask 3.1.x docs (quickstart, application/request context,
   async-await, config, patterns, deploying, security, changelog), Werkzeug and Jinja docs,
   PEP 3333 (WSGI), Python contextvars docs, docs for Flask-SQLAlchemy, Flask-Migrate,
   Flask-Login, Flask-JWT-Extended, Flask-CORS, marshmallow and Flask-WTF, plus common interview
   question lists (GeeksforGeeks, roadmap.sh). Written in our own words. Every snippet with `out`
   is executed by tools/check.mjs and must print exactly that output.
   Flask is not installed in the check environment, so Flask code is illustrative (no `out`);
   the verified snippets use only the standard library to show how Flask works inside. */
DR.register({
  id: "flask",
  module: "backend",
  title: "Flask",
  sub: "WSGI, routing, contexts, blueprints, extensions, testing and deployment",
  lang: "py",
  intro: "Flask interviews check whether you understand **what the micro-framework gives you and what you must add yourself**. Expect questions on WSGI, the application factory, routing and `url_for`, the app and request contexts (`g`, `current_app`, `request`, `session`), blueprints, hooks and error handlers, the common extensions, testing and production deployment. The standard-library snippets rebuild small pieces of Flask so you can explain the internals. Read the 15-minute revision first, then use **Quiz** mode and answer out loud.",
  quick: [
    "Flask is a **micro-framework**: a small core (routing, request/response, contexts, Jinja2 templates, signed-cookie sessions, CLI, test client) built on **Werkzeug** and **Jinja2**. The ORM, forms, auth and migrations come from extensions.",
    "Flask is a **WSGI** app. WSGI is one callable: `app(environ, start_response)` that returns an iterable of bytes. Middleware is just a WSGI app that wraps another one.",
    "Use an **application factory** (`create_app()`) plus extensions created at module level and bound later with `ext.init_app(app)`. This avoids circular imports and lets tests build fresh apps.",
    "Built-in URL converters: `string` (default, no slash), `int`, `float`, `path` (allows slashes) and `uuid`. Build URLs with `url_for('endpoint', **values)`; extra values become the query string.",
    "A view can return a `str`, a `dict` or `list` (turned into JSON), a `Response`, a generator (streaming) or a tuple `(body, status)` / `(body, status, headers)`.",
    "The **app context** exposes `current_app` and `g`. The **request context** exposes `request` and `session`. Flask pushes both for each request and pops them at the end.",
    "Context locals are **`contextvars` + Werkzeug `LocalProxy`**. `request` is one global name that points to the current request in each thread or coroutine.",
    "`g` lives for **one app context** (normally one request). Use it for per-request data such as the DB connection or the current user, never for cross-request state.",
    "The default `session` is a **signed, not encrypted** cookie (itsdangerous HMAC with `SECRET_KEY`). Users can read it but cannot change it. Do not store secrets in it.",
    "Jinja2 **autoescapes** templates ending in `.html`, `.htm`, `.xml`, `.xhtml` and `.svg` when rendered with `render_template`. `|safe` or `Markup` turns escaping off for one value.",
    "**Blueprints** group routes, templates, static files, hooks and error handlers. Endpoints become `blueprint_name.view_name`, e.g. `url_for('auth.login')`.",
    "Hook order: `before_request` (in registration order; a non-None return skips the view) → view → `after_request` (reverse order, must return the response) → `teardown_request` / `teardown_appcontext` (always run, receive the exception).",
    "`@app.errorhandler(404)` or `@app.errorhandler(SomeException)` returns a custom response. `abort(403)` raises an `HTTPException`. Unhandled errors become a 500 unless debug mode propagates them.",
    "`async def` views need `pip install \"flask[async]\"`. Each request still **holds one worker** until it finishes; async only helps with concurrent I/O inside a request. Fully async apps should use Quart or FastAPI.",
    "Test with `app.test_client()` and pytest fixtures (`app`, `client`, `runner`). Set `TESTING=True` and use a separate database.",
    "Production: **Gunicorn** (or uWSGI/Waitress) runs the WSGI app behind **nginx**. Never use `flask run` in production. Wrap the app with `ProxyFix` when behind a proxy."
  ],
  groups: [
    {
      g: "Foundations",
      items: [
        {
          id: "philosophy", t: "Micro-framework philosophy", level: "basic",
          tldr: "Flask gives you a small, stable core and lets you choose every other piece.",
          points: [
            "**Micro** means a small core, not a small app size. Flask does not pick your database, ORM, form library or auth system for you.",
            "The core is built on two Pallets libraries: **Werkzeug** (WSGI toolkit: request/response objects, routing, debugger, dev server) and **Jinja2** (templates). It also uses **itsdangerous** (signing), **Click** (CLI) and **Blinker** (signals).",
            "Everything else comes from **extensions** that follow the `init_app` pattern: Flask-SQLAlchemy, Flask-Migrate, Flask-Login, Flask-WTF, Flask-JWT-Extended, Flask-CORS and so on.",
            "Flask is **explicit**: you create the app object, register routes with decorators and choose the project layout. There is no required folder structure beyond `templates/` and `static/`.",
            "Current line is **Flask 3.1.x** (requires Python 3.9+). Version 2.0 added `async` views and `@app.get`/`@app.post`; 2.3 removed `before_first_request` and `FLASK_ENV`."
          ],
          table: {
            title: "What is in the core vs what you add",
            head: ["Need", "Flask core", "Typical extension"],
            rows: [
              ["Routing, request/response", "Yes (Werkzeug)", "—"],
              ["Templates", "Yes (Jinja2)", "—"],
              ["Sessions", "Signed cookie", "Flask-Session (server-side)"],
              ["Database / ORM", "No", "Flask-SQLAlchemy + Flask-Migrate"],
              ["Forms and CSRF", "No", "Flask-WTF"],
              ["Login sessions", "No", "Flask-Login"],
              ["Token auth", "No", "Flask-JWT-Extended"],
              ["Validation / serialization", "No", "marshmallow / Pydantic"],
              ["Admin panel", "No", "Flask-Admin"]
            ]
          },
          code: {
            title: "The smallest Flask app",
            src: `from flask import Flask

app = Flask(__name__)          # __name__ tells Flask where to find templates/ and static/

@app.route("/")
def index():
    return "Hello, Flask!"

# Run the dev server:  flask --app hello run --debug   (default port 5000)`
          },
          tips: [
            "\"Micro\" does not mean \"only for small apps\". Large apps work fine with blueprints, a factory and good structure.",
            "`app.run()` and `flask run` start the **Werkzeug development server**. It is for local work only."
          ],
          qa: [
            ["What does \"micro-framework\" mean for Flask?", "It means Flask keeps the **core small and unopinionated**: routing, request and response objects, contexts, templates, sessions, the CLI and a test client. It does not choose a database, ORM, form or auth library.\nYou add those through **extensions**. The benefit is flexibility and less magic; the cost is that you make, and maintain, more decisions yourself."],
            ["What are Werkzeug and Jinja2, and how does Flask use them?", "**Werkzeug** is a WSGI toolkit. Flask uses it for request and response objects, URL routing, HTTP exceptions, the dev server and the debugger.\n**Jinja2** is the template engine behind `render_template`. Flask itself is mostly glue around these two, plus itsdangerous for signing and Click for the CLI."],
            ["When would you pick Flask over Django?", "Pick **Flask** for small to medium services, APIs and microservices where you want to choose your own pieces, or when you need a light layer over an existing database or library.\nPick **Django** when you want batteries included: ORM, migrations, admin, auth and forms that already work together, especially for content-heavy or CRUD-heavy apps with a big team."]
          ]
        },
        {
          id: "wsgi", t: "WSGI: the interface under Flask", level: "mid",
          tldr: "A WSGI app is a callable `app(environ, start_response)` that returns an iterable of bytes; Flask is one.",
          points: [
            "**WSGI** (PEP 3333) is the standard contract between Python web servers (Gunicorn, uWSGI, Waitress, mod_wsgi) and Python web apps.",
            "The server calls the app once per request with `environ` (a dict of CGI-style keys: `REQUEST_METHOD`, `PATH_INFO`, `QUERY_STRING`, `HTTP_*` headers, `wsgi.input`) and a `start_response(status, headers)` callback.",
            "The app calls `start_response` and returns an **iterable of bytes**, which lets the server stream the body.",
            "**Middleware** is a WSGI app that wraps another WSGI app. It can change `environ` on the way in or headers on the way out. `ProxyFix` is an example.",
            "A Flask object is callable: `Flask.__call__` calls `app.wsgi_app(environ, start_response)`. Wrap `app.wsgi_app`, not `app`, so you keep the Flask object.",
            "WSGI is **synchronous**: one request occupies one worker (process, thread or greenlet) until the response finishes. **ASGI** is the async successor used by FastAPI, Starlette, Quart and Django's async mode."
          ],
          code: {
            title: "A raw WSGI app and middleware, called the way a server would call them",
            src: `from wsgiref.util import setup_testing_defaults

def app(environ, start_response):
    # The whole WSGI contract: take environ, call start_response, return an iterable of bytes
    path = environ["PATH_INFO"]
    if path == "/hello":
        body = "Hello, " + environ.get("QUERY_STRING", "") + "!"
        status = "200 OK"
    else:
        body, status = "Not Found", "404 NOT FOUND"
    data = body.encode("utf-8")
    start_response(status, [("Content-Type", "text/plain"),
                            ("Content-Length", str(len(data)))])
    return [data]

class TimingHeader:
    """Middleware: a WSGI app that wraps another WSGI app."""
    def __init__(self, wsgi_app):
        self.wsgi_app = wsgi_app
    def __call__(self, environ, start_response):
        def sr(status, headers, exc_info=None):
            headers.append(("X-Powered-By", "raw-wsgi"))
            return start_response(status, headers, exc_info)
        return self.wsgi_app(environ, sr)

def call(wsgi_app, path, qs=""):
    environ = {"PATH_INFO": path, "QUERY_STRING": qs}
    setup_testing_defaults(environ)          # fills REQUEST_METHOD, SERVER_NAME, wsgi.* keys
    captured = {}
    def start_response(status, headers, exc_info=None):
        captured["status"], captured["headers"] = status, headers
    body = b"".join(wsgi_app(environ, start_response))
    return captured["status"], dict(captured["headers"]), body.decode()

wrapped = TimingHeader(app)
status, headers, body = call(wrapped, "/hello", "ada")
print(status, "|", body, "|", headers["X-Powered-By"])
print(call(wrapped, "/missing")[0])`,
            out: `200 OK | Hello, ada! | raw-wsgi
404 NOT FOUND`
          },
          tips: [
            "Headers must be a list of `(name, value)` string tuples, and the body must be bytes, not `str`.",
            "Write middleware as `app.wsgi_app = Middleware(app.wsgi_app)`. Writing `app = Middleware(app)` loses access to `app.route`, `app.config` and so on."
          ],
          qa: [
            ["What is WSGI and why does it exist?", "**WSGI** (Web Server Gateway Interface, PEP 3333) is a standard calling convention between web servers and Python apps. The app is a callable `app(environ, start_response)` that returns an iterable of bytes.\nIt exists so any WSGI server (Gunicorn, uWSGI, Waitress) can run any WSGI framework (Flask, Django, Pyramid) without custom glue."],
            ["What is WSGI middleware? Give an example.", "**Middleware** is a WSGI callable that wraps another one. It sees every request and response, so it can rewrite `environ`, add headers or handle errors.\nExamples: Werkzeug's `ProxyFix` (trusts `X-Forwarded-*` headers from nginx), `DispatcherMiddleware` (mounts several apps under different paths) and profilers."],
            ["WSGI vs ASGI?", "**WSGI** is synchronous: one call per request, and the worker is busy until the response is done. It has no native WebSockets.\n**ASGI** is async: `async def app(scope, receive, send)`. One event loop can serve many connections at once and supports WebSockets and long-lived streams. Flask is WSGI; Quart is Flask's ASGI twin."]
          ],
          hood: {
            impl: "The WSGI server parses HTTP, builds `environ`, calls the app, then writes the status, headers and body chunks back to the socket.",
            diagram: `Client ──HTTP──► nginx ──► Gunicorn worker
                              │  environ = {PATH_INFO, HTTP_*,
                              │             wsgi.input, ...}
                              ▼
            ┌─────────────────────────────────────┐
            │ ProxyFix(app.wsgi_app)  middleware  │
            │   └► Flask.wsgi_app(environ, sr)    │
            │       push contexts → dispatch      │
            │       → Response(environ, sr)       │
            └─────────────────┬───────────────────┘
                              │ start_response(status, headers)
                              ▼ return [b"chunk", b"chunk"]
            worker writes the bytes to the socket`,
            points: [
              "`Flask.wsgi_app` creates the request context, pushes it, runs `full_dispatch_request()`, then calls the Werkzeug `Response` object as a WSGI app.",
              "Because the response body is an iterable, a generator view can stream data. Use `stream_with_context` if the generator needs `request`."
            ]
          }
        },
        {
          id: "app-factory", t: "App creation & the application factory", level: "basic",
          tldr: "Build the app inside `create_app()` and bind extensions with `init_app` so you can make many configured instances.",
          points: [
            "`Flask(__name__)`: the import name tells Flask the **root path** used to find `templates/`, `static/` and the `instance/` folder.",
            "An **application factory** is a function that creates, configures and returns the app. Register blueprints and extensions inside it.",
            "Create extensions at module level **without** an app (`db = SQLAlchemy()`), then call `db.init_app(app)` inside the factory. Extensions read the app through `current_app`.",
            "Benefits: different configs per environment, a **fresh app per test**, several apps in one process, and **no circular imports** (blueprints import `db` from `extensions.py`, not from the app).",
            "The CLI finds a factory named `create_app` or `make_app` automatically: `flask --app myproject run`, or explicitly `flask --app \"myproject:create_app('prod')\" run`.",
            "`instance_relative_config=True` makes config files load from the `instance/` folder, which holds machine-specific secrets and is kept out of version control."
          ],
          code: {
            title: "A typical factory layout",
            src: `# myproject/extensions.py
from flask_sqlalchemy import SQLAlchemy
from flask_migrate import Migrate

db = SQLAlchemy()            # no app yet
migrate = Migrate()

# myproject/__init__.py
from flask import Flask
from .extensions import db, migrate

def create_app(config_object="myproject.config.DevConfig"):
    app = Flask(__name__, instance_relative_config=True)
    app.config.from_object(config_object)
    app.config.from_pyfile("config.py", silent=True)   # instance/config.py overrides
    app.config.from_prefixed_env()                     # FLASK_* env vars win last

    db.init_app(app)
    migrate.init_app(app, db)

    from .auth import bp as auth_bp                    # import inside to avoid cycles
    from .api import bp as api_bp
    app.register_blueprint(auth_bp)
    app.register_blueprint(api_bp, url_prefix="/api")

    @app.get("/health")
    def health():
        return {"status": "ok"}

    return app`
          },
          tips: [
            "Never do `from myproject import app` inside blueprints or models. Use `current_app` at request time instead.",
            "Code that needs the app outside a request (scripts, CLI, shell) must run inside `with app.app_context():`."
          ],
          qa: [
            ["What is the application factory pattern and why use it?", "It is a function such as `create_app(config)` that **builds and returns a new Flask app**. Extensions are created globally without an app and attached with `init_app`.\nIt lets you create apps with different configs (dev, test, prod), gives each test a clean app, and removes the circular import between `app.py`, models and views."],
            ["How do extensions work with a factory if the app does not exist at import time?", "Extensions store **per-app state on the app** (usually in `app.extensions`) during `init_app(app)`. At request time they look up the active app through `current_app`.\nSo one `db` object can serve several apps, and nothing needs the app at import time."],
            ["Why does Flask need `__name__` when you create the app?", "It uses the import name to work out the **root path** of the application package. From that it finds `templates/`, `static/` and the instance folder, and it uses the name in debugging output."]
          ]
        },
        {
          id: "routing", t: "Routing, converters & url_for", level: "basic",
          tldr: "Decorators map URL rules to view functions; converters type the variables; `url_for` builds URLs from endpoint names.",
          points: [
            "`@app.route(rule, methods=[...])` registers a rule. Shortcuts since 2.0: `@app.get`, `@app.post`, `@app.put`, `@app.patch`, `@app.delete`.",
            "Variables use `<converter:name>`: `string` (default, no `/`), `int`, `float`, `path` (allows `/`), `uuid`. A wrong type gives a **404**, not a 500.",
            "The **endpoint** defaults to the function name. With blueprints it is `blueprint.function`. `url_for` works with endpoints, so URLs can change without breaking links.",
            "`url_for('user', user_id=7, tab='posts')` gives `/users/7?tab=posts`. Add `_external=True` for an absolute URL and `_anchor` for a fragment.",
            "**Trailing slash rule**: `/projects/` also serves `/projects` with a redirect; `/about` (no slash) returns 404 for `/about/`.",
            "`HEAD` is added automatically for `GET`, and `OPTIONS` is handled automatically. A method not listed returns **405 Method Not Allowed**.",
            "Custom converters subclass `werkzeug.routing.BaseConverter` (set `regex`, `to_python`, `to_url`) and are registered in `app.url_map.converters`."
          ],
          table: {
            title: "Built-in converters",
            head: ["Converter", "Matches", "Python value"],
            rows: [
              ["`string` (default)", "Any text without `/`", "`str`"],
              ["`int`", "Positive integers", "`int`"],
              ["`float`", "Positive floats", "`float`"],
              ["`path`", "Text including `/`", "`str`"],
              ["`uuid`", "UUID strings", "`uuid.UUID`"]
            ]
          },
          code: [
            {
              title: "Flask routing",
              src: `from flask import Flask, url_for, redirect

app = Flask(__name__)

@app.get("/users/<int:user_id>")
def user_detail(user_id):           # user_id is already an int
    return {"id": user_id}

@app.route("/posts/<slug>", methods=["GET", "POST"])
def post(slug): ...

@app.get("/files/<path:subpath>")
def files(subpath): ...             # /files/a/b/c.txt -> "a/b/c.txt"

@app.get("/me")
def me():
    return redirect(url_for("user_detail", user_id=1))

with app.test_request_context():
    print(url_for("user_detail", user_id=7, tab="posts"))   # /users/7?tab=posts
    print(url_for("static", filename="app.css"))            # /static/app.css`
            },
            {
              title: "What the router does inside (a mini Werkzeug Map)",
              src: `import re

# A tiny version of what Werkzeug's Map/Rule does: rule string -> regex + converters
CONVERTERS = {
    "string": (r"[^/]+", str),
    "int":    (r"\\d+", int),
    "path":   (r".+", str),
}

class Router:
    def __init__(self):
        self.rules = []                       # (endpoint, rule, regex, converters)

    def add(self, rule, endpoint):
        convs, pattern = {}, "^"
        for static, conv, name in re.findall(r"([^<]*)(?:<(?:(\\w+):)?(\\w+)>)?", rule):
            pattern += re.escape(static)
            if name:
                regex, py = CONVERTERS[conv or "string"]
                pattern += "(?P<%s>%s)" % (name, regex)
                convs[name] = py
        self.rules.append((endpoint, rule, re.compile(pattern + "$"), convs))

    def match(self, path):
        for endpoint, _, regex, convs in self.rules:
            m = regex.match(path)
            if m:
                return endpoint, {k: convs[k](v) for k, v in m.groupdict().items()}
        return "404", {}

    def url_for(self, endpoint, **values):
        for ep, rule, _, _ in self.rules:
            if ep == endpoint:
                url = re.sub(r"<(?:\\w+:)?(\\w+)>", lambda m: str(values.pop(m.group(1))), rule)
                query = "&".join("%s=%s" % kv for kv in values.items())   # extras -> query string
                return url + ("?" + query if query else "")

r = Router()
r.add("/users/<int:user_id>", "user_detail")
r.add("/users/<username>", "user_by_name")
r.add("/files/<path:subpath>", "files")

print(r.match("/users/42"))
print(r.match("/users/ada"))
print(r.match("/files/docs/a/b.txt"))
print(r.match("/users/a/b"))
print(r.url_for("user_detail", user_id=7, tab="posts"))`,
              out: `('user_detail', {'user_id': 42})
('user_by_name', {'username': 'ada'})
('files', {'subpath': 'docs/a/b.txt'})
('404', {})
/users/7?tab=posts`
            }
          ],
          tips: [
            "Hard-coded URLs break when routes move. Always use `url_for` in views and templates.",
            "`url_for` needs an app context (and a request context or `SERVER_NAME` for `_external=True`). Outside a request, use `app.test_request_context()`."
          ],
          qa: [
            ["Why use `url_for` instead of hard-coding URLs?", "`url_for` builds URLs from **endpoint names**, so changing a route rule does not break links. It also escapes values, adds the application root when the app is mounted under a prefix, turns extra arguments into a query string and can produce absolute URLs with `_external=True`."],
            ["What happens if a request hits `/users/abc` for the rule `/users/<int:user_id>`?", "The `int` converter does not match, so no rule matches and Flask returns **404 Not Found**. The view is never called. Converters do type checking and conversion before your code runs."],
            ["What is an endpoint in Flask?", "The **endpoint** is the name of a route, used for URL building and to look up the view function. It defaults to the function name, or `blueprint_name.function_name` inside a blueprint. Two routes cannot use the same endpoint with different functions."],
            ["How do you serve a URL with a slash and without one?", "Define the rule **with** a trailing slash (`/projects/`). Flask then redirects `/projects` to `/projects/`. A rule without a slash (`/about`) gives 404 for `/about/`, which keeps URLs unique for search engines."]
          ]
        },
        {
          id: "request-response", t: "Request & response objects", level: "basic",
          tldr: "`request` gives parsed input (args, form, json, files, headers); views return values that Flask turns into a `Response`.",
          points: [
            "`request.args` = query string; `request.form` = form fields; `request.files` = uploads; `request.values` = args + form; `request.cookies`; `request.headers`.",
            "`request.get_json()` parses a JSON body. It fails with an error (415/400) when the content type or body is wrong; `get_json(silent=True)` returns `None` instead.",
            "These are **MultiDict**s: `request.args.get('page', 1, type=int)` converts safely; `getlist('tag')` returns all values for a repeated key.",
            "Return values: `str` → HTML response; `dict` or `list` → JSON (`jsonify` is called for you); tuple `(body, status, headers)`; a `Response`; or a generator for streaming.",
            "`make_response()` turns a value into a `Response` so you can set cookies or headers. `redirect()`, `abort()` and `send_file()` cover the other common cases.",
            "Limit upload size with `MAX_CONTENT_LENGTH`; larger requests get **413**. Clean filenames with `werkzeug.utils.secure_filename`."
          ],
          code: {
            title: "Reading input and shaping output",
            src: `from flask import Flask, request, make_response, abort, jsonify

app = Flask(__name__)

@app.get("/search")
def search():
    q = request.args.get("q", "")
    page = request.args.get("page", 1, type=int)   # bad value -> default 1
    tags = request.args.getlist("tag")              # ?tag=a&tag=b
    return {"q": q, "page": page, "tags": tags}     # dict -> JSON, 200

@app.post("/items")
def create_item():
    data = request.get_json(silent=True) or {}
    if "name" not in data:
        abort(400, description="name is required")
    return jsonify(id=1, name=data["name"]), 201, {"Location": "/items/1"}

@app.get("/download")
def download():
    resp = make_response("a,b\\n1,2\\n")
    resp.headers["Content-Type"] = "text/csv"
    resp.set_cookie("seen", "1", httponly=True, samesite="Lax")
    return resp`
          },
          tips: [
            "`request.form['x']` raises a `KeyError` that Flask turns into **400 Bad Request**. Use `.get()` when the field is optional.",
            "Returning a list as JSON is supported since Flask 2.2. Before that, only dicts were converted automatically."
          ],
          qa: [
            ["How do you read query params, form data, JSON and files in Flask?", "`request.args` for the query string, `request.form` for form-encoded or multipart fields, `request.get_json()` (or `request.json`) for a JSON body, and `request.files` for uploads. All come from the `request` proxy, which points to the current request."],
            ["What can a Flask view return?", "A `str` or bytes (HTML body), a `dict` or `list` (JSON), a `Response` object, a generator or iterator (streamed body), or a tuple: `(body, status)`, `(body, headers)` or `(body, status, headers)`. Flask passes the value through `make_response` to build the final `Response`."],
            ["`jsonify` vs returning a dict?", "They give the same result for dicts: Flask calls `jsonify` for you. `jsonify` is still useful for keyword arguments (`jsonify(id=1)`) and for building a `Response` you then modify. Both use the app's **JSON provider** (`app.json`), which you can customise."]
          ]
        }
      ]
    },
    {
      g: "Contexts & state",
      items: [
        {
          id: "contexts", t: "App context vs request context & context locals", level: "adv",
          tldr: "Flask pushes an app context (`current_app`, `g`) and a request context (`request`, `session`); proxies read them through `contextvars`.",
          points: [
            "**Application context**: `current_app` and `g`. It exists during a request and whenever you push it manually with `app.app_context()` (CLI commands, scripts, tests).",
            "**Request context**: `request` and `session`. Pushing it also pushes an app context if one is not already active.",
            "Both are pushed at the start of `wsgi_app` and popped at the end. Teardown functions run just before they are popped.",
            "The four names are **proxies** (`werkzeug.local.LocalProxy`). Each attribute access looks up the current object in a `ContextVar`, so each thread or coroutine sees its own request.",
            "`g` is a plain namespace on the app context: good for `g.db` or `g.user` during **one request**. It is not shared between requests or workers.",
            "Outside a context you get `RuntimeError: Working outside of application/request context`. Fix it with `with app.app_context():` or `app.test_request_context()`.",
            "Proxies do not cross threads. Pass plain data to a background thread, or use `current_app._get_current_object()` to pass the real app object."
          ],
          table: {
            title: "The context globals",
            head: ["Name", "Context", "Holds", "Lifetime"],
            rows: [
              ["`current_app`", "App", "The active Flask app", "Request, CLI command or `app_context()` block"],
              ["`g`", "App", "Scratch data (`g.db`, `g.user`)", "One app context (one request)"],
              ["`request`", "Request", "Parsed HTTP request", "One request"],
              ["`session`", "Request", "Cookie session dict", "Loaded per request, saved in the response"]
            ]
          },
          code: [
            {
              title: "Using the contexts in Flask",
              src: `from flask import Flask, g, current_app, request, has_request_context

app = Flask(__name__)

def get_db():
    if "db" not in g:                         # one connection per request
        g.db = connect(current_app.config["DATABASE_URL"])
    return g.db

@app.teardown_appcontext
def close_db(exc):
    db = g.pop("db", None)
    if db is not None:
        db.close()

# Outside a request (scripts, CLI, tests):
with app.app_context():
    get_db().execute("select 1")              # current_app and g work here

with app.test_request_context("/report?year=2025"):
    print(request.args["year"], has_request_context())   # 2025 True`
            },
            {
              title: "How a context local works: ContextVar + LocalProxy",
              src: `import contextvars, threading

_request_var = contextvars.ContextVar("request")

class LocalProxy:
    """Like werkzeug.local.LocalProxy: forwards every attribute to the *current* object."""
    def __init__(self, var):
        object.__setattr__(self, "_var", var)
    def __getattr__(self, name):
        try:
            obj = self._var.get()
        except LookupError:
            raise RuntimeError("Working outside of request context.") from None
        return getattr(obj, name)

class Request:
    def __init__(self, path):
        self.path = path

request = LocalProxy(_request_var)           # one global name, many values

def view():
    return "view sees " + request.path       # no request argument needed

def handle(path, results):
    token = _request_var.set(Request(path))  # "push" the context
    try:
        results.append(view())
    finally:
        _request_var.reset(token)            # "pop" it

results = []
threads = [threading.Thread(target=handle, args=(p, results)) for p in ("/a", "/b")]
for t in threads: t.start()
for t in threads: t.join()
print(sorted(results))

try:
    request.path
except RuntimeError as e:
    print("RuntimeError:", e)`,
              out: `['view sees /a', 'view sees /b']
RuntimeError: Working outside of request context.`
            }
          ],
          tips: [
            "`g` does **not** persist between requests. For data that must survive, use the session, a database or a cache.",
            "Do not store `request` on objects that outlive the request. Copy the values you need.",
            "In tests, `with client:` keeps the contexts alive after a request so you can inspect `request` and `session`."
          ],
          qa: [
            ["Difference between the application context and the request context?", "The **app context** tracks application-level data: `current_app` and `g`. It can exist without a request, for example in a CLI command.\nThe **request context** tracks one HTTP request: `request` and `session`. Pushing it pushes an app context too. During a normal request both are active and both are popped at the end."],
            ["How can `request` be a global if many requests run at the same time?", "`request` is a **LocalProxy**, not the request object. Each attribute access asks a `contextvars.ContextVar` for the current request. Context vars are separate per thread and per asyncio task, so every worker sees only its own request. It looks global but behaves like a per-request variable."],
            ["What is `g` and when would you use it?", "`g` is a namespace object stored on the **app context**, so it lives for one request. Use it to cache things needed several times in a request, such as a DB connection (`g.db`) or the logged-in user (`g.user`), and clean them up in `teardown_appcontext`.\nIt is not for data across requests."],
            ["You get \"Working outside of application context\" in a script. How do you fix it?", "Code that touches `current_app`, `g`, `url_for` or extensions like `db.session` needs an active app context. Wrap it: `app = create_app(); with app.app_context(): ...`. For code that needs `request`, use `app.test_request_context()`. If it is a CLI command registered with `@app.cli.command`, Flask pushes the context for you."],
            ["Why might a background thread fail with a context error?", "Context vars are not shared with a new thread, so the proxies there point at nothing. Pass the real objects and values instead: `app = current_app._get_current_object()`, then `with app.app_context():` inside the thread. For real work, prefer a task queue such as Celery or RQ."]
          ],
          hood: {
            impl: "Since Flask 2.2 the contexts are stored in `ContextVar`s; the proxies are `LocalProxy` objects that resolve the current value on every access.",
            diagram: `Thread / task A                    Thread / task B
┌──────────────────────────┐       ┌──────────────────────────┐
│ _cv_app → AppContext     │       │ _cv_app → AppContext     │
│   app, g = {db: conn1}   │       │   app, g = {db: conn2}   │
│ _cv_request → ReqContext │       │ _cv_request → ReqContext │
│   request(/a), session   │       │   request(/b), session   │
└────────────▲─────────────┘       └────────────▲─────────────┘
             │ .get()                           │ .get()
             └──────────┬───────────────────────┘
          LocalProxy objects (module globals)
          request · session · g · current_app`,
            points: [
              "`ctx.push()` sets the ContextVar and keeps the reset token; `ctx.pop()` runs teardown functions, then resets the var to its previous value.",
              "Because contexts nest like a stack, you can push another app's context temporarily, for example to call a second app from a script.",
              "`LocalProxy` forwards almost every operation (`__getattr__`, `__getitem__`, `__eq__`, ...), which is why `request.args` and `session['x']` work as if they were the real objects."
            ]
          }
        },
        {
          id: "sessions", t: "Sessions & SECRET_KEY", level: "adv",
          tldr: "Flask's default session is a signed cookie: the client stores the data, `SECRET_KEY` proves it was not changed.",
          points: [
            "`session` works like a dict. Flask serialises it to JSON, **signs** it with itsdangerous using `SECRET_KEY`, and sends it as the `session` cookie.",
            "**Signed, not encrypted**: anyone can base64-decode and read it. Changing it breaks the signature, so Flask ignores the cookie and starts an empty session.",
            "`SECRET_KEY` must be long, random and secret (`python -c 'import secrets; print(secrets.token_hex())'`). If it leaks, attackers can forge any session.",
            "Rotate keys with `SECRET_KEY_FALLBACKS` (Flask 3.1+): old keys can still verify cookies while new cookies use the new key.",
            "`session.permanent = True` uses `PERMANENT_SESSION_LIFETIME` (default 31 days); otherwise it is a browser-session cookie. In-place changes to nested values need `session.modified = True`.",
            "Cookies are limited to about 4 KB, and you cannot revoke a cookie session on the server. For large data or forced logout, use server-side sessions (**Flask-Session** with Redis or a DB)."
          ],
          table: {
            title: "Session cookie settings",
            head: ["Config", "Default", "Recommended in production"],
            rows: [
              ["`SESSION_COOKIE_HTTPONLY`", "`True`", "Keep `True` (JS cannot read it)"],
              ["`SESSION_COOKIE_SECURE`", "`False`", "`True` (HTTPS only)"],
              ["`SESSION_COOKIE_SAMESITE`", "`None`", "`'Lax'` (or `'Strict'`)"],
              ["`PERMANENT_SESSION_LIFETIME`", "31 days", "Shorter, e.g. hours to a few days"],
              ["`SESSION_COOKIE_NAME`", "`'session'`", "Any; rename to hide the stack"]
            ]
          },
          code: [
            {
              title: "Using the session",
              src: `from flask import Flask, session, redirect, url_for, request

app = Flask(__name__)
app.config.update(
    SECRET_KEY="load-from-env-not-source",
    SESSION_COOKIE_SECURE=True,
    SESSION_COOKIE_SAMESITE="Lax",
)

@app.post("/login")
def login():
    user = authenticate(request.form["email"], request.form["password"])
    session.clear()                      # avoid session fixation
    session["user_id"] = user.id
    session.permanent = True
    return redirect(url_for("index"))

@app.post("/cart/add/<int:item_id>")
def add_to_cart(item_id):
    session.setdefault("cart", []).append(item_id)
    session.modified = True              # nested list changed in place
    return {"cart": session["cart"]}`
            },
            {
              title: "Why tampering fails: an HMAC-signed cookie in plain Python",
              src: `import base64, hashlib, hmac, json

SECRET_KEY = b"change-me"

def b64(data):
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()

def unb64(text):
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))

def sign(session):
    # Same idea as itsdangerous: payload.signature, signature = HMAC(secret, payload)
    payload = b64(json.dumps(session, separators=(",", ":")).encode())
    sig = hmac.new(SECRET_KEY, payload.encode(), hashlib.sha256).digest()
    return payload + "." + b64(sig)

def load(cookie):
    payload, sig = cookie.rsplit(".", 1)
    good = hmac.new(SECRET_KEY, payload.encode(), hashlib.sha256).digest()
    if not hmac.compare_digest(unb64(sig), good):   # constant-time compare
        return {}                                     # bad signature -> empty session
    return json.loads(unb64(payload))

cookie = sign({"user_id": 7, "role": "user"})
print(load(cookie))
print("readable by anyone:", unb64(cookie.split(".")[0]).decode())

forged_payload = b64(b'{"user_id":7,"role":"admin"}')
forged = forged_payload + "." + cookie.split(".")[1]
print("forged:", load(forged))`,
              out: `{'user_id': 7, 'role': 'user'}
readable by anyone: {"user_id":7,"role":"user"}
forged: {}`
            }
          ],
          tips: [
            "Never put passwords, tokens or personal data in the default session; the user can read it.",
            "Changing `SECRET_KEY` logs everyone out because all old signatures become invalid, unless you use `SECRET_KEY_FALLBACKS`.",
            "Flask sets `Vary: Cookie` when the session is accessed, so caches do not serve one user's page to another."
          ],
          qa: [
            ["How do Flask sessions work by default?", "Flask stores the whole session **in a cookie on the client**. It serialises the dict, signs it with `SECRET_KEY` (itsdangerous HMAC with a timestamp) and sets the `session` cookie. On the next request it checks the signature and loads the data.\nThe server keeps no session state, which scales easily but means data is readable by the user and limited to about 4 KB."],
            ["Is the Flask session encrypted?", "No. It is **signed, not encrypted**. Anyone can decode the base64 and read it. The signature only proves the server created it and that it was not modified. For secret data, store it server-side (Flask-Session, a DB) and keep only an ID in the cookie."],
            ["What happens if `SECRET_KEY` leaks?", "An attacker can **forge valid sessions**, for example set `user_id` to an admin's id and log in as them. Other signed data (password reset tokens, CSRF tokens) is also at risk. Rotate the key at once, which logs out every user, and review how it leaked."],
            ["How would you log out a user from all devices with cookie sessions?", "You cannot delete a cookie the server does not store. Options: switch to **server-side sessions** and delete the records; or store a per-user `session_version` (or password-change timestamp) in the DB, put it in the session, and reject sessions whose version is older."]
          ],
          hood: {
            impl: "`SecureCookieSessionInterface` uses an itsdangerous `URLSafeTimedSerializer` with salt `cookie-session`, a tagged JSON serialiser and HMAC as the signer.",
            diagram: `Response                                  Next request
session dict                              Cookie: session=...
   │ tagged JSON                               │ split on "."
   ▼                                          ▼
payload ── HMAC(SECRET_KEY) ──► sig       recompute HMAC(payload)
   │                             │            │
   └──► "payload.timestamp.sig" ◄┘        equal? ──no──► empty session
           Set-Cookie: session=...            │yes
                                              ▼
                                   load dict, check max_age`,
            points: [
              "The timestamp lets Flask reject permanent sessions older than `PERMANENT_SESSION_LIFETIME`.",
              "The tagged JSON serialiser keeps types like `tuple`, `bytes`, `datetime` and `Markup` that plain JSON would lose.",
              "Replace the whole mechanism by setting `app.session_interface` to your own `SessionInterface` (this is what Flask-Session does)."
            ]
          }
        }
      ]
    },
    {
      g: "Building the app",
      items: [
        {
          id: "templates", t: "Templates: Jinja2 & autoescaping", level: "basic",
          tldr: "`render_template` renders Jinja2 files from `templates/` with HTML autoescaping on, which blocks most XSS.",
          points: [
            "`render_template('page.html', **context)` looks in the app's and blueprints' `templates/` folders. `render_template_string` renders a string.",
            "Syntax: `{{ expr }}` outputs, `{% stmt %}` controls (`if`, `for`, `block`, `extends`, `include`, `macro`), `{# #}` comments, `|filter` transforms.",
            "**Template inheritance**: a `base.html` defines `{% block %}`s; children `{% extends 'base.html' %}` and override blocks. `{{ super() }}` keeps the parent content.",
            "**Autoescaping** is on for `.html`, `.htm`, `.xml`, `.xhtml` and `.svg` templates: `<`, `>`, `&`, quotes become entities. `render_template_string` always autoescapes.",
            "`|safe`, `Markup(...)` and `{% autoescape false %}` turn escaping off. Use them only for trusted HTML.",
            "Available in every template: `config`, `request`, `session`, `g`, `url_for()` and `get_flashed_messages()`. Add more with `@app.context_processor`."
          ],
          code: [
            {
              title: "Inheritance, loops and filters",
              lang: "html",
              src: `<!-- templates/base.html -->
<!doctype html>
<title>{% block title %}My App{% endblock %}</title>
<link rel="stylesheet" href="{{ url_for('static', filename='app.css') }}">
{% for message in get_flashed_messages() %}<p class="flash">{{ message }}</p>{% endfor %}
{% block content %}{% endblock %}

<!-- templates/posts.html -->
{% extends "base.html" %}
{% block title %}Posts · {{ super() }}{% endblock %}
{% block content %}
  {% for post in posts %}
    <h2><a href="{{ url_for('blog.detail', slug=post.slug) }}">{{ post.title }}</a></h2>
    <p>{{ post.body | truncate(120) }}</p>      {# escaped automatically #}
  {% else %}
    <p>No posts yet.</p>
  {% endfor %}
{% endblock %}`
            },
            {
              title: "What autoescaping does (html.escape stands in for markupsafe)",
              src: `from html import escape

comment = '<script>alert("xss")</script> & more'

# What Jinja2 autoescape does to {{ comment }} in a .html template
print(escape(comment))

class Markup(str):
    """Like markupsafe.Markup: a str subclass that says 'already safe'."""

def render(value):
    return value if isinstance(value, Markup) else escape(value)

print(render("<b>bold</b>"))
print(render(Markup("<b>bold</b>")))        # same as {{ value|safe }}`,
              out: `&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; more
&lt;b&gt;bold&lt;/b&gt;
<b>bold</b>`
            }
          ],
          tips: [
            "`|safe` on user input is an **XSS hole**. Sanitise with a library such as `nh3` or `bleach` first if you must allow some HTML.",
            "Autoescaping does not protect attribute values without quotes or JavaScript contexts. Always quote attributes and use `|tojson` to put data inside `<script>`.",
            "markupsafe escapes quotes as `&#34;` and `&#39;`; the stdlib `html.escape` used in the demo writes `&quot;` and `&#x27;`. Both are safe."
          ],
          qa: [
            ["How does Flask protect templates from XSS?", "Jinja2 **autoescaping** is on for HTML-like templates. Every `{{ value }}` has `& < > \" '` replaced with entities, so user input shows as text instead of running as markup or script. You opt out per value with `|safe` or `Markup`, which you should do only for trusted content."],
            ["What is template inheritance?", "A **base template** defines the page skeleton with named `{% block %}` sections. Child templates use `{% extends 'base.html' %}` and override only the blocks they need. It removes duplicated layout code. `{{ super() }}` renders the parent's version of a block."],
            ["What is a context processor?", "A function decorated with `@app.context_processor` that returns a dict. Its keys are **injected into every template** render, for example `current_year` or `cart_count`, so you do not pass them from every view."]
          ]
        },
        {
          id: "blueprints", t: "Blueprints", level: "mid",
          tldr: "A blueprint is a recordable set of routes, hooks, templates and handlers that you register on an app, often with a URL prefix.",
          points: [
            "`bp = Blueprint('auth', __name__, url_prefix='/auth', template_folder='templates')` creates it; `app.register_blueprint(bp)` applies it.",
            "A blueprint is **not an app**. It records operations and replays them when it is registered. Setup calls after registration are an error since Flask 2.3.",
            "Endpoints are namespaced: `url_for('auth.login')`. Inside the same blueprint, `url_for('.login')` is a relative shortcut.",
            "Blueprint hooks (`bp.before_request`, `bp.errorhandler`) apply only to that blueprint's routes. `bp.before_app_request` and `bp.app_errorhandler` apply app-wide.",
            "Blueprints can be **nested** (`parent.register_blueprint(child)`, Flask 2.0+), and one blueprint can be registered twice with different `name` and `url_prefix`, for example API v1 and v2.",
            "Typical split: one blueprint per feature (`auth`, `blog`, `api`), each in its own package with views, forms and templates."
          ],
          table: {
            title: "Blueprint vs app-wide registration",
            head: ["Decorator", "Applies to"],
            rows: [
              ["`bp.before_request`", "Requests routed to this blueprint"],
              ["`bp.before_app_request`", "Every request in the app"],
              ["`bp.errorhandler(E)`", "Errors raised in this blueprint's views"],
              ["`bp.app_errorhandler(E)`", "Errors anywhere (needed for routing 404/405)"],
              ["`bp.context_processor`", "Templates rendered by this blueprint's views"],
              ["`bp.app_context_processor`", "All templates"]
            ]
          },
          code: {
            title: "A feature blueprint",
            src: `# myproject/auth/__init__.py
from flask import Blueprint, render_template, redirect, url_for, g, session

bp = Blueprint("auth", __name__, url_prefix="/auth", template_folder="templates")

@bp.before_app_request
def load_user():
    uid = session.get("user_id")
    g.user = db.session.get(User, uid) if uid else None

@bp.route("/login", methods=["GET", "POST"])
def login():
    ...
    return redirect(url_for("blog.index"))           # another blueprint's endpoint

@bp.get("/logout")
def logout():
    session.clear()
    return redirect(url_for(".login"))               # same blueprint: auth.login

# factory
app.register_blueprint(bp)
app.register_blueprint(api_v1, url_prefix="/api/v1")
app.register_blueprint(api_v1, url_prefix="/api/v2", name="api_v2")`
          },
          tips: [
            "A blueprint `errorhandler(404)` does **not** catch \"no route matched\" 404s, because routing fails before Flask knows which blueprint owns the URL. Use `app_errorhandler` or handle it on the app.",
            "Blueprint template folders have lower priority than the app's `templates/`. Put templates in a sub-folder (`templates/auth/login.html`) to avoid name clashes."
          ],
          qa: [
            ["What is a blueprint and why use one?", "A **blueprint** is a reusable group of routes, templates, static files, hooks and error handlers. It records these operations and applies them when registered on an app. Blueprints split a large app into features, give each a URL prefix and an endpoint namespace, and work naturally with the application factory."],
            ["Blueprint vs a separate Flask app?", "A blueprint shares the **same app**: one config, one set of extensions, one URL map, one session. A separate app is fully isolated and can be combined with `DispatcherMiddleware`. Use blueprints to organise one application; use separate apps for independent services."],
            ["Why does `@bp.errorhandler(404)` not catch unknown URLs?", "A 404 for an unknown URL happens during **routing**, before any blueprint is selected, so the request has no owning blueprint. Blueprint handlers only see errors raised from their own views (for example `abort(404)` in a view). Register the 404 handler on the app or use `bp.app_errorhandler(404)`."]
          ]
        },
        {
          id: "configuration", t: "Configuration", level: "basic",
          tldr: "`app.config` is a dict subclass loaded from objects, files and environment variables; only UPPERCASE keys count.",
          points: [
            "`app.config` is a `flask.Config` (a dict). Built-in keys include `SECRET_KEY`, `DEBUG`, `TESTING`, `MAX_CONTENT_LENGTH`, `SERVER_NAME` and the `SESSION_COOKIE_*` group.",
            "Loaders: `from_object` (class or module), `from_pyfile`, `from_file(path, load=json.load)` (also TOML with `tomllib`), `from_mapping`, and `from_prefixed_env()`.",
            "Only **UPPERCASE** names are loaded by `from_object` and `from_pyfile`, so helper variables do not leak in.",
            "`from_prefixed_env()` reads `FLASK_*` variables, drops the prefix and parses values as JSON when possible (`FLASK_TESTING=true` → `True`). Double underscore sets nested keys.",
            "Pattern: a base config class, subclasses per environment, secrets from the environment or the `instance/` folder. Load in order so later sources override earlier ones.",
            "Debug mode: `flask run --debug` or `DEBUG=True`. `FLASK_ENV` and `app.env` were removed in Flask 2.3."
          ],
          code: [
            {
              title: "Config classes",
              src: `import os

class Config:
    SECRET_KEY = os.environ.get("SECRET_KEY", "dev-only")
    SQLALCHEMY_DATABASE_URI = os.environ.get("DATABASE_URL", "sqlite:///dev.db")
    MAX_CONTENT_LENGTH = 16 * 1024 * 1024      # 16 MB uploads

class TestConfig(Config):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    WTF_CSRF_ENABLED = False

class ProdConfig(Config):
    SESSION_COOKIE_SECURE = True
    SESSION_COOKIE_SAMESITE = "Lax"

app.config.from_object(ProdConfig)
app.config.from_prefixed_env()                 # FLASK_SECRET_KEY=... overrides`
            },
            {
              title: "The loading rules, rebuilt",
              src: `import json

class Config(dict):
    """Mimics the loading rules of flask.Config."""
    def from_object(self, obj):
        for key in dir(obj):
            if key.isupper():                      # only UPPERCASE names are loaded
                self[key] = getattr(obj, key)

    def from_prefixed_env(self, environ, prefix="FLASK"):
        for key, value in sorted(environ.items()):
            if key.startswith(prefix + "_"):
                try:
                    value = json.loads(value)      # "true" -> True, "5" -> 5
                except ValueError:
                    pass                           # not JSON: keep the string
                self[key[len(prefix) + 1:]] = value

class BaseConfig:
    DEBUG = False
    SQLALCHEMY_DATABASE_URI = "sqlite:///dev.db"
    page_size = 20                                 # lowercase: ignored

class ProdConfig(BaseConfig):
    SQLALCHEMY_DATABASE_URI = "postgresql://db/prod"

config = Config()
config.from_object(ProdConfig)
config.from_prefixed_env({"FLASK_SECRET_KEY": "s3cr3t", "FLASK_MAX_CONTENT_LENGTH": "1048576",
                          "FLASK_TESTING": "true", "HOME": "/root"})
for key in sorted(config):
    print(key, "=", repr(config[key]))`,
              out: `DEBUG = False
MAX_CONTENT_LENGTH = 1048576
SECRET_KEY = 's3cr3t'
SQLALCHEMY_DATABASE_URI = 'postgresql://db/prod'
TESTING = True`
            }
          ],
          tips: [
            "Never commit `SECRET_KEY` or DB passwords. Read them from the environment or a secrets manager.",
            "Read config at request time with `current_app.config[...]`, not at import time, or factory-made test apps will not see their settings."
          ],
          qa: [
            ["How do you manage config for dev, test and prod in Flask?", "Use a base config class with environment subclasses and choose one in the factory: `create_app('TestConfig')`. Then override with **environment variables** (`from_prefixed_env`) or an instance-folder file for secrets. Keep secrets out of source control and keep test settings (in-memory DB, CSRF off) in the test config."],
            ["Why are only uppercase keys loaded from a config object?", "It is a convention that lets a config module contain helper code, imports and temporary variables without them becoming settings. Only **UPPERCASE** names are treated as configuration values."],
            ["What is the instance folder?", "A folder (by default `instance/` next to the package) for **deployment-specific files** that should not be in version control: local config with secrets, a SQLite file, uploads. `app.instance_path` points to it, and `instance_relative_config=True` makes `from_pyfile` load relative to it."]
          ]
        },
        {
          id: "error-handling", t: "Error handlers & abort", level: "mid",
          tldr: "Register handlers per status code or exception class; Flask picks the most specific one by walking the exception's class hierarchy.",
          points: [
            "`abort(404)` raises a Werkzeug `HTTPException` (`NotFound`). You can also raise these classes directly, e.g. `raise Forbidden()`.",
            "`@app.errorhandler(404)` or `app.register_error_handler(404, fn)` registers a handler. The handler returns a response, usually with the status code, e.g. `return render_template('404.html'), 404`.",
            "Handlers can target any exception class, such as a custom `APIError` or `ValidationError`. Flask uses the **most specific** handler in the class hierarchy (MRO).",
            "A handler for `HTTPException` catches **all** HTTP errors, which is handy for JSON APIs: return `e.code`, `e.name`, `e.description`.",
            "Unhandled exceptions become **500 Internal Server Error**. In debug mode (or with `PROPAGATE_EXCEPTIONS`) they propagate so the debugger or test sees them.",
            "Blueprint handlers take priority over app handlers for errors raised in that blueprint's views."
          ],
          code: [
            {
              title: "JSON error handling for an API",
              src: `from flask import Flask, jsonify
from werkzeug.exceptions import HTTPException

app = Flask(__name__)

class APIError(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.message, self.status = message, status

@app.errorhandler(APIError)
def handle_api_error(e):
    return {"error": e.message}, e.status

@app.errorhandler(HTTPException)              # 404, 405, 413, abort(...)...
def handle_http(e):
    return jsonify(error=e.name, message=e.description), e.code

@app.errorhandler(Exception)                  # last resort
def handle_unexpected(e):
    app.logger.exception("Unhandled error")
    return {"error": "Internal Server Error"}, 500`
            },
            {
              title: "How the nearest handler is chosen",
              src: `# How Flask picks an error handler: walk the exception's MRO, nearest class wins
class HTTPException(Exception):
    code = 500
class NotFound(HTTPException):
    code = 404
class Forbidden(HTTPException):
    code = 403
class ValidationError(ValueError):
    pass

handlers = {
    HTTPException: lambda e: ({"error": type(e).__name__}, e.code),
    NotFound: lambda e: ({"error": "no such page"}, 404),
    ValueError: lambda e: ({"error": str(e)}, 400),
}

def handle_error(e):
    for cls in type(e).__mro__:              # most specific class first
        if cls in handlers:
            return handlers[cls](e)
    return ("Internal Server Error", 500)    # unhandled -> generic 500

print(handle_error(NotFound()))
print(handle_error(Forbidden()))
print(handle_error(ValidationError("email is required")))
print(handle_error(KeyError("x")))`,
              out: `({'error': 'no such page'}, 404)
({'error': 'Forbidden'}, 403)
({'error': 'email is required'}, 400)
('Internal Server Error', 500)`
            }
          ],
          tips: [
            "An `@app.errorhandler(Exception)` also catches `HTTPException`s unless you have a more specific handler for them, which turns real 404s into 500s. Add an `HTTPException` handler or re-return `e` for HTTP errors.",
            "Do not leak stack traces or SQL errors in API responses. Log them with `app.logger.exception` and return a generic message."
          ],
          qa: [
            ["How do you create a custom 404 page in Flask?", "Register a handler on the app: `@app.errorhandler(404) def not_found(e): return render_template('404.html'), 404`. Remember to return the **status code** as well; otherwise the custom page is sent with 200."],
            ["How do you return JSON errors instead of HTML in a Flask API?", "Register a handler for `werkzeug.exceptions.HTTPException` that returns `{'error': e.name, 'message': e.description}` with `e.code`. Add handlers for your own exception classes (validation, not found in domain logic) and a final `Exception` handler that logs and returns a generic 500."],
            ["If handlers exist for both `HTTPException` and `NotFound`, which runs for a 404?", "The **`NotFound` handler**. Flask looks up handlers by code and then walks the exception's MRO from the most specific class to the most general, so the closest match wins."]
          ]
        },
        {
          id: "hooks", t: "Request hooks: before / after / teardown", level: "mid",
          tldr: "`before_request` can short-circuit, `after_request` edits the response, `teardown_*` always cleans up.",
          points: [
            "`before_request`: runs before the view in **registration order**. Returning a non-None value stops the chain and becomes the response (used for auth checks, maintenance mode).",
            "`after_request(response)`: runs in **reverse** order, must **return** a response object. Use it for headers, cookies or logging.",
            "`teardown_request(exc)` and `teardown_appcontext(exc)` always run when the context pops, even after an unhandled error. Use them to close connections; they must not raise.",
            "`after_this_request(fn)` registers an after-request function from inside a view, for one request only.",
            "`url_value_preprocessor` and `url_defaults` let you pull common URL parts (like `lang_code`) into `g` and add them back in `url_for`.",
            "`before_first_request` was **removed** in Flask 2.3. Do one-time setup in the factory instead."
          ],
          code: [
            {
              title: "Hooks in Flask",
              src: `import time
from flask import Flask, g, request, session, redirect, url_for

app = Flask(__name__)

@app.before_request
def start_timer():
    g.start = time.perf_counter()

@app.before_request
def require_login():
    if request.path.startswith("/admin") and "user_id" not in session:
        return redirect(url_for("auth.login"))   # view is skipped

@app.after_request
def security_headers(response):
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Server-Timing"] = f"app;dur={(time.perf_counter() - g.start) * 1000:.1f}"
    return response                              # forgetting this breaks every request

@app.teardown_appcontext
def close_db(exc):
    db = g.pop("db", None)
    if db is not None:
        db.close()`
            },
            {
              title: "Order of the hooks, rebuilt",
              src: `# A mini version of Flask's full_dispatch_request() to show hook order
class MiniApp:
    def __init__(self):
        self.before, self.after, self.teardown = [], [], []
    def before_request(self, f): self.before.append(f); return f
    def after_request(self, f): self.after.append(f); return f
    def teardown_request(self, f): self.teardown.append(f); return f

    def handle(self, path, view):
        exc = None
        try:
            try:
                rv = None
                for f in self.before:             # registration order
                    rv = f(path)
                    if rv is not None:            # a value short-circuits the view
                        break
                if rv is None:
                    rv = view()
            except Exception as e:                # no error handler -> generic 500
                exc, rv = e, "500 Internal Server Error"
            response = {"body": rv, "headers": {}}
            for f in reversed(self.after):        # reverse registration order
                response = f(response)            # must return the response
            return response
        finally:
            for f in reversed(self.teardown):     # always runs, gets the error
                f(exc)

app = MiniApp()

@app.before_request
def open_db(path): print("before: open db")

@app.before_request
def require_login(path):
    if path.startswith("/admin"):
        return "401 login required"

@app.after_request
def add_header(resp):
    print("after: add header"); resp["headers"]["X-Frame-Options"] = "DENY"; return resp

@app.teardown_request
def close_db(exc): print("teardown: close db, exc =", repr(exc))

print(app.handle("/home", lambda: "home page")["body"])
print(app.handle("/admin", lambda: "secret")["body"])
print(app.handle("/boom", lambda: 1 / 0)["body"])`,
              out: `before: open db
after: add header
teardown: close db, exc = None
home page
before: open db
after: add header
teardown: close db, exc = None
401 login required
before: open db
after: add header
teardown: close db, exc = ZeroDivisionError('division by zero')
500 Internal Server Error`
            }
          ],
          tips: [
            "`after_request` handlers receive the error response too when an error handler (or the default 500) produced it, but not when debug mode re-raises the exception.",
            "If an `after_request` function raises, the remaining ones are skipped. Keep them small and safe."
          ],
          qa: [
            ["Difference between `after_request` and `teardown_request`?", "`after_request` gets the **response object**, can modify it and must return it; it is skipped if the exception propagates (for example in debug mode). `teardown_request` runs when the request context is popped, **always**, gets the exception (or `None`), and its return value is ignored. Use teardown for cleanup like closing DB sessions."],
            ["How do you stop a request early in `before_request`?", "Return a value from the hook, such as `redirect(...)` or `({'error': 'unauthorized'}, 401)`. Flask treats it as the response, skips the remaining `before_request` functions and the view, and still runs `after_request` and teardown."],
            ["`before_first_request` no longer exists. What do you use instead?", "It was removed in Flask 2.3 because it was racy with multiple threads. Put one-time setup in the **application factory**, a CLI command (`flask init-db`), or a deploy step such as `flask db upgrade`."]
          ],
          hood: {
            impl: "`Flask.wsgi_app` pushes the context, then `full_dispatch_request()` runs preprocessing, the view and `finalize_request()`; popping the context runs teardown.",
            diagram: `wsgi_app(environ, start_response)
 ├─ ctx.push()  → app ctx + request ctx, session opened
 ├─ full_dispatch_request()
 │   ├─ request_started signal
 │   ├─ url_value_preprocessors, before_request* ──┐ non-None?
 │   ├─ view function  (skipped if hook returned) ◄┘
 │   │      exception? → errorhandler → response
 │   └─ finalize_request()
 │        ├─ make_response(rv)
 │        ├─ after_request* (reverse order)
 │        └─ save session cookie
 ├─ response(environ, start_response)
 └─ ctx.pop()  → teardown_request*, teardown_appcontext*`,
            points: [
              "Blueprint hooks run together with app hooks: for `before_request`, app-level ones run first, then the blueprint's.",
              "The session is saved in `finalize_request`, so changes made in a teardown function are never sent to the client."
            ]
          }
        }
      ]
    },
    {
      g: "Extensions & APIs",
      items: [
        {
          id: "ext-database", t: "Flask-SQLAlchemy & Flask-Migrate", level: "mid",
          tldr: "Flask-SQLAlchemy ties a SQLAlchemy session to the app context; Flask-Migrate wraps Alembic as `flask db` commands.",
          points: [
            "`db = SQLAlchemy()` gives you `db.Model`, `db.session` and helpers. The session is **scoped to the app context** and removed automatically at teardown.",
            "Flask-SQLAlchemy 3.x prefers SQLAlchemy 2.0 style: `db.session.execute(db.select(User).filter_by(email=e)).scalar_one_or_none()`. The old `User.query` API still works but is legacy.",
            "Helpers: `db.get_or_404(User, id)`, `db.first_or_404(stmt)`, `db.paginate(stmt, page=, per_page=)`.",
            "**Flask-Migrate** wraps **Alembic**: `flask db init` (once), `flask db migrate -m 'msg'` (autogenerate a script), `flask db upgrade` / `downgrade`.",
            "Always **review autogenerated migrations**: Alembic cannot detect renames (it sees drop + add) and misses some type or constraint changes.",
            "Avoid **N+1 queries** with `selectinload` / `joinedload` on relationships."
          ],
          code: {
            title: "Models, queries and migrations",
            src: `from flask import Flask
from flask_sqlalchemy import SQLAlchemy
from flask_migrate import Migrate
from sqlalchemy.orm import selectinload

db = SQLAlchemy()
migrate = Migrate()

class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(255), unique=True, nullable=False)
    posts = db.relationship("Post", back_populates="author")

class Post(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(200), nullable=False)
    author_id = db.Column(db.ForeignKey("user.id"), nullable=False)
    author = db.relationship("User", back_populates="posts")

def create_app():
    app = Flask(__name__)
    app.config["SQLALCHEMY_DATABASE_URI"] = "postgresql+psycopg://app@db/app"
    db.init_app(app)
    migrate.init_app(app, db)

    @app.get("/users/<int:user_id>")
    def get_user(user_id):
        user = db.get_or_404(User, user_id)
        return {"id": user.id, "email": user.email}

    @app.get("/users")
    def list_users():
        stmt = db.select(User).options(selectinload(User.posts)).order_by(User.id)
        page = db.paginate(stmt, per_page=20)          # reads ?page= from the request
        return {"items": [u.email for u in page.items], "total": page.total}

    return app

# Shell:
#   flask db init
#   flask db migrate -m "add users and posts"
#   flask db upgrade`
          },
          tips: [
            "Commit explicitly with `db.session.commit()`; on errors call `db.session.rollback()` so the session can be reused.",
            "Run `flask db upgrade` as a deploy step, not inside `create_app`, so several workers do not race to migrate."
          ],
          qa: [
            ["How does Flask-SQLAlchemy manage the DB session per request?", "It uses a **scoped session** tied to the current app context. Each request (each context) gets its own session, and Flask-SQLAlchemy registers a teardown that calls `session.remove()` when the context pops, returning the connection to the pool."],
            ["What does Flask-Migrate do?", "It integrates **Alembic** with Flask and adds `flask db` commands. `migrate` compares your models with the database and writes a versioned migration script; `upgrade` applies scripts in order and records the version in the `alembic_version` table. This gives repeatable, reviewable schema changes."],
            ["How do you find and fix N+1 queries in a Flask/SQLAlchemy app?", "Turn on SQL logging (`SQLALCHEMY_ECHO`) or use a profiler and look for one query per row. Fix with **eager loading**: `selectinload` (one extra `IN` query, good for collections) or `joinedload` (a JOIN, good for many-to-one). Also select only needed columns for big lists."]
          ]
        },
        {
          id: "ext-auth", t: "Auth & cross-origin: Flask-Login, JWT-Extended, CORS", level: "mid",
          tldr: "Flask-Login handles session-based login; Flask-JWT-Extended issues and checks JWTs; Flask-CORS adds CORS headers.",
          points: [
            "**Flask-Login**: `LoginManager`, a `@login_manager.user_loader` that loads a user by id, `UserMixin`, `login_user()`, `logout_user()`, `@login_required` and the `current_user` proxy. It stores the user id in the session.",
            "**Flask-JWT-Extended**: `JWTManager(app)`, `create_access_token(identity=...)`, `create_refresh_token`, `@jwt_required()`, `get_jwt_identity()`. Tokens can travel in headers or cookies (with CSRF protection).",
            "Use short-lived access tokens plus refresh tokens. Revoke with a **blocklist** checked in `@jwt.token_in_blocklist_loader` (Redis works well).",
            "Keep the JWT `identity` a **string** (e.g. `str(user.id)`): the `sub` claim must be a string, and recent PyJWT versions check this.",
            "**Flask-CORS**: `CORS(app, resources={r'/api/*': {'origins': [...]}})`. CORS is enforced by browsers; it is not an auth mechanism.",
            "Hash passwords with `werkzeug.security.generate_password_hash` / `check_password_hash` (or argon2/bcrypt). Never store plain text."
          ],
          table: {
            title: "Session login vs JWT",
            head: ["", "Flask-Login (cookie session)", "Flask-JWT-Extended (token)"],
            rows: [
              ["State", "User id in signed session cookie", "Self-contained signed token"],
              ["Best for", "Server-rendered web apps", "APIs, mobile, SPAs, services"],
              ["Logout / revoke", "Clear session", "Needs blocklist or short expiry"],
              ["CSRF risk", "Yes, needs CSRF tokens", "Header tokens: no; cookie tokens: yes"],
              ["XSS risk", "Low with HttpOnly cookie", "High if stored in localStorage"]
            ]
          },
          code: [
            {
              title: "Flask-Login",
              src: `from werkzeug.security import check_password_hash
from flask_login import LoginManager, UserMixin, login_user, login_required, current_user

login_manager = LoginManager()
login_manager.login_view = "auth.login"        # where @login_required redirects

class User(UserMixin, db.Model):               # gives is_authenticated, get_id(), ...
    id = db.Column(db.Integer, primary_key=True)
    password_hash = db.Column(db.String(255))

@login_manager.user_loader
def load_user(user_id):                        # user_id is the string from the session
    return db.session.get(User, int(user_id))

@bp.post("/login")
def login():
    user = db.session.execute(db.select(User).filter_by(email=request.form["email"])).scalar_one_or_none()
    if user and check_password_hash(user.password_hash, request.form["password"]):
        login_user(user, remember=True)
        return redirect(url_for("main.dashboard"))
    return render_template("login.html", error="Invalid credentials"), 401

@bp.get("/dashboard")
@login_required
def dashboard():
    return f"Hello {current_user.id}"`
            },
            {
              title: "Flask-JWT-Extended + CORS for an API",
              src: `import os
from datetime import timedelta
from flask import Flask, request
from flask_jwt_extended import (JWTManager, create_access_token, create_refresh_token,
                                jwt_required, get_jwt_identity)
from flask_cors import CORS

app = Flask(__name__)
app.config["JWT_SECRET_KEY"] = os.environ["JWT_SECRET_KEY"]
app.config["JWT_ACCESS_TOKEN_EXPIRES"] = timedelta(minutes=15)
jwt = JWTManager(app)
CORS(app, resources={r"/api/*": {"origins": ["https://app.example.com"]}})

@app.post("/api/login")
def api_login():
    user = check_credentials(request.json["email"], request.json["password"])
    if not user:
        return {"error": "bad credentials"}, 401
    return {"access_token": create_access_token(identity=str(user.id)),
            "refresh_token": create_refresh_token(identity=str(user.id))}

@app.post("/api/refresh")
@jwt_required(refresh=True)
def refresh():
    return {"access_token": create_access_token(identity=get_jwt_identity())}

@app.get("/api/me")
@jwt_required()
def me():
    return {"user_id": get_jwt_identity()}`
            }
          ],
          tips: [
            "Do not combine `CORS(origins='*')` with `supports_credentials=True`; browsers reject it and it signals a misconfiguration.",
            "Put `@app.route` **above** `@login_required` / `@jwt_required()`. Decorators apply bottom-up, and the route must register the protected function."
          ],
          qa: [
            ["How does Flask-Login know who the current user is?", "On `login_user(user)` it stores `user.get_id()` in the **session cookie**. On each request, the first access to `current_user` calls your `user_loader` with that id and caches the result. If nothing is found, `current_user` is an anonymous user with `is_authenticated = False`."],
            ["When would you use JWTs instead of Flask sessions?", "Use **JWTs** for APIs consumed by mobile apps, SPAs on another domain or other services, where cookies are awkward and stateless checks help. Use **sessions** for classic server-rendered sites: simpler, easy to revoke, and safe with HttpOnly cookies plus CSRF protection."],
            ["How do you revoke a JWT before it expires?", "JWTs are valid until `exp`, so you need **state**: store the token's `jti` in a blocklist (Redis with a TTL equal to the remaining lifetime) and check it in `token_in_blocklist_loader`. Keep access tokens short-lived so the blocklist stays small."],
            ["Your SPA gets a CORS error calling the Flask API. What do you check?", "The browser blocked the response because the API did not send matching CORS headers. Check that Flask-CORS covers that path, that the **exact origin** (scheme, host, port) is allowed, that preflight `OPTIONS` requests succeed, and, if cookies are sent, that `supports_credentials=True` is set with an explicit origin, not `*`."]
          ]
        },
        {
          id: "rest-api", t: "REST APIs with Flask & marshmallow", level: "mid",
          tldr: "Use JSON views or `MethodView` classes, validate input with a schema library, and return consistent status codes and errors.",
          points: [
            "Plain views returning dicts are enough for small APIs. `flask.views.MethodView` maps HTTP methods to `get`, `post`, `put`, `delete` methods on one class.",
            "**marshmallow** schemas **validate and deserialise** input (`schema.load`) and **serialise** output (`schema.dump`). `load` raises `ValidationError` with a dict of field messages.",
            "**flask-marshmallow** adds Flask integration; with marshmallow-sqlalchemy you get `SQLAlchemyAutoSchema` built from models. Pydantic is a popular alternative.",
            "Higher-level options: **flask-smorest** (marshmallow + OpenAPI docs), **APIFlask**, Flask-RESTX. Flask core has no built-in OpenAPI.",
            "REST basics: nouns in URLs (`/api/items/42`), correct verbs, `201` + `Location` on create, `204` on delete, `400/422` for invalid input, `404`, `409` for conflicts.",
            "Version the API with a URL prefix (`/api/v1`) via blueprints, and paginate list endpoints."
          ],
          code: {
            title: "MethodView + marshmallow validation",
            src: `from flask import Blueprint, request, url_for
from flask.views import MethodView
from marshmallow import Schema, fields, validate, ValidationError

api = Blueprint("api", __name__, url_prefix="/api/v1")

class ItemSchema(Schema):
    id = fields.Int(dump_only=True)
    name = fields.Str(required=True, validate=validate.Length(min=1, max=100))
    price = fields.Decimal(required=True, as_string=True, validate=validate.Range(min=0))

item_schema = ItemSchema()

@api.errorhandler(ValidationError)
def on_validation_error(e):
    return {"errors": e.messages}, 422

class ItemListAPI(MethodView):
    def get(self):
        items = db.session.execute(db.select(Item)).scalars()
        return item_schema.dump(items, many=True)

    def post(self):
        data = item_schema.load(request.get_json())        # raises ValidationError
        item = Item(**data)
        db.session.add(item)
        db.session.commit()
        return item_schema.dump(item), 201, {"Location": url_for(".item", item_id=item.id)}

class ItemAPI(MethodView):
    def get(self, item_id):
        return item_schema.dump(db.get_or_404(Item, item_id))

    def delete(self, item_id):
        db.session.delete(db.get_or_404(Item, item_id))
        db.session.commit()
        return "", 204

api.add_url_rule("/items", view_func=ItemListAPI.as_view("items"))
api.add_url_rule("/items/<int:item_id>", view_func=ItemAPI.as_view("item"))`
          },
          tips: [
            "Never pass `request.json` straight into a model (`Item(**request.json)`); that is **mass assignment**. Validate and whitelist fields first.",
            "Use `dump_only` for server-set fields (id, timestamps) and `load_only` for write-only fields (passwords)."
          ],
          qa: [
            ["How would you build a REST API in Flask?", "Group endpoints in a versioned **blueprint** (`/api/v1`), use `MethodView` or plain views per resource, validate input with **marshmallow** or Pydantic, serialise output with the same schemas, and add JSON error handlers. Add auth (JWT), pagination, CORS and OpenAPI docs (flask-smorest or APIFlask). Test every endpoint with the test client."],
            ["What is the difference between `schema.load` and `schema.dump` in marshmallow?", "`load` takes **untrusted input**, validates it and returns clean Python data, raising `ValidationError` on problems. `dump` takes **your objects** and turns them into JSON-ready dicts without validation. Load on the way in, dump on the way out."],
            ["`View` vs `MethodView`?", "`View` is the base class for class-based views: you implement `dispatch_request()` for all methods. `MethodView` dispatches to a method named after the HTTP verb (`get`, `post`, ...) and sets the allowed methods automatically, which fits REST resources well."]
          ]
        },
        {
          id: "async", t: "Async views: support & limits", level: "adv",
          tldr: "Flask 2.0+ runs `async def` views in an event loop per request, but the WSGI worker stays busy, so it does not raise throughput.",
          points: [
            "Install `flask[async]` (adds **asgiref**). Then views, error handlers and before/after/teardown hooks can be `async def`.",
            "For each async view Flask starts an event loop in a thread (via asgiref's `async_to_sync`), runs the coroutine to completion and returns. **One request still holds one worker.**",
            "The benefit is **concurrency inside a request**: e.g. `asyncio.gather` of several HTTP calls. It does not let one worker serve more requests.",
            "You **cannot** start background tasks with `asyncio.create_task`; they are cancelled when the view finishes. Use Celery, RQ or another task queue.",
            "Many extensions are sync-only; their decorators may not await async views. Extension authors use `current_app.ensure_sync(func)`.",
            "For WebSockets, many long connections or an async-first codebase, use **Quart** (Flask API on ASGI) or **FastAPI**. Another option is running Flask under **gevent** workers."
          ],
          table: {
            title: "Ways to get concurrency with Flask",
            head: ["Approach", "How", "Good for"],
            rows: [
              ["More workers/threads", "`gunicorn -w 4 --threads 8`", "Most apps; simple and robust"],
              ["gevent workers", "`gunicorn -k gevent`", "Many slow I/O requests with sync code"],
              ["async views", "`async def` + `flask[async]`", "Parallel I/O inside one request"],
              ["Quart", "ASGI rewrite of the Flask API", "WebSockets, streaming, async stack"],
              ["Task queue", "Celery / RQ / Dramatiq", "Slow or background jobs"]
            ]
          },
          code: [
            {
              title: "An async view",
              src: `# pip install "flask[async]" httpx
import asyncio, httpx
from flask import Flask

app = Flask(__name__)

@app.get("/dashboard")
async def dashboard():
    async with httpx.AsyncClient(timeout=5) as client:
        user, orders = await asyncio.gather(
            client.get("https://users.internal/me"),
            client.get("https://orders.internal/recent"),
        )
    return {"user": user.json(), "orders": orders.json()}`
            },
            {
              title: "What an async view buys you inside one request",
              src: `import asyncio, time

async def fetch(name, delay):
    await asyncio.sleep(delay)              # stands in for an HTTP call or DB query
    return name

async def dashboard_view():
    # Inside ONE request, three I/O calls overlap
    return await asyncio.gather(fetch("user", 0.2), fetch("orders", 0.2), fetch("stock", 0.2))

def wsgi_worker_runs(view):
    # Roughly what Flask does for an async view: run it to completion
    # in an event loop, then return a normal response. The worker is busy the whole time.
    start = time.perf_counter()
    result = asyncio.run(view())
    return result, time.perf_counter() - start

result, seconds = wsgi_worker_runs(dashboard_view)
print(result)
print("took ~0.2s, not 0.6s:", seconds < 0.5)`,
              out: `['user', 'orders', 'stock']
took ~0.2s, not 0.6s: True`
            }
          ],
          tips: [
            "Calling a blocking library (e.g. `requests`, a sync DB driver) inside an `async def` view blocks the loop and removes the benefit.",
            "Async views are slightly slower than sync views for simple work because of the event-loop overhead."
          ],
          qa: [
            ["Does making Flask views `async` make the app handle more requests?", "No. Flask is **WSGI**, so each request still occupies one worker until it finishes. Flask runs the coroutine in an event loop for that request only. Async helps when one request does **several I/O calls in parallel**. To serve more requests, add workers or threads, use gevent, or move to an ASGI framework."],
            ["Why can't you use `asyncio.create_task` for background work in a Flask view?", "The event loop Flask creates for the view **stops when the view returns**, and unfinished tasks are cancelled. Use a task queue (Celery, RQ), or serve the app through an ASGI adapter whose loop keeps running."],
            ["Flask async vs Quart vs FastAPI?", "**Flask async** is a per-request convenience on top of WSGI. **Quart** reimplements Flask's API on ASGI, so one process can handle many concurrent connections and WebSockets with familiar Flask code. **FastAPI** is ASGI-native with Pydantic validation and automatic OpenAPI docs."]
          ]
        }
      ]
    },
    {
      g: "Testing, production & comparison",
      items: [
        {
          id: "testing", t: "Testing with pytest & the test client", level: "mid",
          tldr: "Create the app per test with a fixture, then drive it with `app.test_client()` and `app.test_cli_runner()`.",
          points: [
            "`app.test_client()` sends requests without a server: `client.get('/x', query_string=...)`, `client.post('/x', json={...})`. The response has `.status_code`, `.get_json()`, `.data`, `.headers`.",
            "Standard fixtures in `conftest.py`: `app` (factory with test config and setup/teardown of the DB), `client`, and `runner` for CLI commands.",
            "Set `TESTING=True` so exceptions propagate to the test instead of becoming 500 pages, and turn off CSRF for form tests (`WTF_CSRF_ENABLED=False`).",
            "Use `with client.session_transaction() as sess:` to set session values before a request, e.g. to fake a logged-in user.",
            "`with client:` keeps the request context after a call, so you can check `request` or `session`. `app.test_request_context()` lets you unit-test helpers that need `request`.",
            "Use a separate test database (SQLite in memory or a disposable Postgres container), and wrap each test in a transaction or recreate tables."
          ],
          code: {
            title: "conftest.py and tests",
            src: `# tests/conftest.py
import pytest
from myproject import create_app
from myproject.extensions import db

@pytest.fixture
def app():
    app = create_app("myproject.config.TestConfig")   # TESTING=True, sqlite :memory:
    with app.app_context():
        db.create_all()
        yield app
        db.session.remove()
        db.drop_all()

@pytest.fixture
def client(app):
    return app.test_client()

@pytest.fixture
def runner(app):
    return app.test_cli_runner()

# tests/test_items.py
def test_create_item(client):
    resp = client.post("/api/v1/items", json={"name": "Pen", "price": "1.50"})
    assert resp.status_code == 201
    assert resp.get_json()["name"] == "Pen"

def test_validation_error(client):
    resp = client.post("/api/v1/items", json={"price": "-1"})
    assert resp.status_code == 422
    assert "name" in resp.get_json()["errors"]

def test_dashboard_requires_login(client):
    assert client.get("/dashboard").status_code == 302

def test_dashboard_logged_in(client):
    with client.session_transaction() as sess:
        sess["_user_id"] = "1"                         # Flask-Login's session key
    assert client.get("/dashboard").status_code == 200

def test_init_db_command(runner):
    result = runner.invoke(args=["init-db"])
    assert "Initialized" in result.output`
          },
          tips: [
            "If tests share one global `app`, config changes leak between tests. The factory + fixture pattern avoids this.",
            "Mock outbound HTTP (e.g. `responses`, `respx` or `unittest.mock`) so tests are fast and do not depend on other services."
          ],
          qa: [
            ["How do you test a Flask application?", "Build the app with the **factory** in a pytest fixture using a test config, create the schema, and yield it. Use `app.test_client()` to make requests and assert on status codes, JSON and headers, and `app.test_cli_runner()` for CLI commands. Add unit tests for services that do not need Flask at all."],
            ["How do you test a route that requires login?", "Either log in through the real endpoint with the client (`client.post('/login', data=...)`), or set the session directly with `client.session_transaction()`. For JWT APIs, create a token in the test with `create_access_token` inside an app context and send it in the `Authorization` header."],
            ["Why set `TESTING=True`?", "It makes **exceptions propagate** to the test instead of being turned into a 500 response, so you see the real traceback. Some extensions also read it, for example Flask-Mail suppresses real sending when testing."]
          ]
        },
        {
          id: "deployment", t: "Deployment: Gunicorn / uWSGI + nginx", level: "adv",
          tldr: "Run Flask with a production WSGI server behind a reverse proxy; never with `flask run`.",
          points: [
            "The dev server is single-process and not hardened. In production use **Gunicorn** (most common), **uWSGI**, **Waitress** (also on Windows) or mod_wsgi.",
            "Gunicorn uses a **pre-fork** model: a master process manages N workers. Start with workers ≈ `2 × CPU + 1` for sync workers and tune with load tests.",
            "Worker types: `sync` (default), `gthread` (threads per worker), `gevent`/`eventlet` (green threads for I/O-heavy apps).",
            "**nginx** in front: TLS termination, static files, buffering slow clients, gzip, rate limiting, then `proxy_pass` to Gunicorn on a local port or Unix socket.",
            "Behind a proxy, wrap the app with Werkzeug **`ProxyFix`** so `request.remote_addr`, scheme and host come from the trusted `X-Forwarded-*` headers. Set `x_for=1` etc. to the number of proxies.",
            "Also: run migrations as a deploy step, log to stdout, add a health endpoint, set `SECRET_KEY` from the environment, and use containers or systemd to supervise the process."
          ],
          code: [
            {
              title: "Gunicorn + ProxyFix",
              lang: "bash",
              src: `pip install gunicorn

# module:variable, or call the factory directly
gunicorn -w 4 -b 127.0.0.1:8000 'myproject:create_app()'

# I/O heavy with threads, with timeouts and access log to stdout
gunicorn -w 4 -k gthread --threads 8 --timeout 30 --access-logfile - 'myproject:create_app()'

# In the factory (Python):
#   from werkzeug.middleware.proxy_fix import ProxyFix
#   app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1, x_prefix=1)`
            },
            {
              title: "nginx in front of Gunicorn",
              lang: "text",
              src: `server {
    listen 443 ssl;
    server_name app.example.com;
    ssl_certificate     /etc/ssl/app.crt;
    ssl_certificate_key /etc/ssl/app.key;

    location /static/ {
        alias /srv/myproject/static/;        # nginx serves static files directly
        expires 7d;
    }

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header X-Forwarded-Prefix /;
    }
}`
            }
          ],
          tips: [
            "Never deploy with `debug=True`: the Werkzeug debugger allows running arbitrary Python code from the browser.",
            "Only use `ProxyFix` when a trusted proxy really sets those headers; otherwise clients can spoof their IP and scheme.",
            "uWSGI is in maintenance mode; Gunicorn is the common default for new Flask deployments."
          ],
          qa: [
            ["Why not use `flask run` in production?", "It starts Werkzeug's **development server**: built for convenience, not for performance, security or stability. It does not manage multiple worker processes, restart crashed workers or handle slow clients well, and debug mode exposes an interactive debugger. Use Gunicorn, uWSGI or Waitress behind nginx."],
            ["Why put nginx in front of Gunicorn?", "nginx handles what the WSGI server is bad at: **TLS**, serving **static files**, **buffering slow clients** so sync workers are not tied up, compression, rate limiting, and load balancing across several app servers. Gunicorn then only runs Python code."],
            ["How many Gunicorn workers should you run?", "A common starting point is **2 × CPU cores + 1** sync workers. Each sync worker handles one request at a time, so I/O-heavy apps may add threads (`gthread`) or use gevent. Then measure: watch latency, CPU and memory under load and adjust."],
            ["After deploying behind nginx, `url_for(..., _external=True)` gives `http://` links and all client IPs are 127.0.0.1. Why?", "Flask sees the proxied request from nginx, not the original one. Configure nginx to send `X-Forwarded-For/Proto/Host` and wrap the app with **`ProxyFix`** set to the number of trusted proxies. Flask then uses the original scheme, host and client IP."]
          ],
          hood: {
            impl: "Gunicorn's master forks workers that each import the app and run the WSGI call loop; nginx speaks HTTP to them over a local socket.",
            diagram: `            Internet (HTTPS)
                   │
          ┌────────▼────────┐  TLS, static files,
          │      nginx      │  buffering, gzip, limits
          └────────┬────────┘
                   │ proxy_pass + X-Forwarded-*
          ┌────────▼────────┐
          │ Gunicorn master │  forks, restarts, signals
          └──┬─────┬─────┬──┘
             ▼     ▼     ▼
          ┌─────┐┌─────┐┌─────┐  each worker: own Python
          │ w1  ││ w2  ││ w3  │  process, imports the app,
          └──┬──┘└──┬──┘└──┬──┘  one request at a time (sync)
             └──────┼──────┘
                    ▼
          Postgres · Redis · Celery broker`,
            points: [
              "Workers do not share memory, so in-process caches or globals differ per worker. Use Redis or the DB for shared state.",
              "With `--preload` the app is imported once in the master before forking. It saves memory but DB connections opened at import time would be shared, so open them lazily."
            ]
          }
        },
        {
          id: "security", t: "Security: CSRF, cookies & headers", level: "adv",
          tldr: "Flask gives escaping and signed cookies; you add CSRF protection, secure cookie flags, security headers and upload limits.",
          points: [
            "**CSRF**: Flask core has no CSRF protection. Use **Flask-WTF** (`CSRFProtect(app)` plus `{{ csrf_token() }}` in forms or an `X-CSRFToken` header for AJAX).",
            "Cookies: set `SESSION_COOKIE_SECURE=True`, keep `HTTPONLY=True`, and set `SAMESITE='Lax'` (blocks most cross-site POSTs). Apply the same to `REMEMBER_COOKIE_*` for Flask-Login.",
            "**XSS**: rely on Jinja autoescaping, avoid `|safe` on user data, and add a **Content-Security-Policy** (Flask-Talisman or an `after_request` hook).",
            "Headers: `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options` or CSP `frame-ancestors` against clickjacking.",
            "Limit input: `MAX_CONTENT_LENGTH`, and since 3.1 `MAX_FORM_MEMORY_SIZE` and `MAX_FORM_PARTS`. Validate uploads and use `secure_filename`. Set `TRUSTED_HOSTS` to reject unexpected `Host` headers.",
            "SQL injection: use the ORM or bound parameters, never f-strings in SQL. Open redirects: validate `next` URLs before redirecting."
          ],
          table: {
            title: "Threat → Flask defence",
            head: ["Threat", "Defence"],
            rows: [
              ["XSS", "Jinja autoescape, no `|safe` on input, CSP header"],
              ["CSRF", "Flask-WTF `CSRFProtect`, `SameSite=Lax` cookies"],
              ["Session theft", "`Secure` + `HttpOnly` cookies, HTTPS + HSTS"],
              ["Forged sessions", "Strong secret `SECRET_KEY`, rotation with fallbacks"],
              ["SQL injection", "SQLAlchemy / bound parameters"],
              ["Huge uploads (DoS)", "`MAX_CONTENT_LENGTH`, form size limits"],
              ["Remote code via debugger", "Never enable debug mode in production"]
            ]
          },
          code: {
            title: "CSRF and security headers",
            src: `from flask import Flask
from flask_wtf.csrf import CSRFProtect

app = Flask(__name__)
app.config.update(
    SECRET_KEY=os.environ["SECRET_KEY"],
    SESSION_COOKIE_SECURE=True,
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    MAX_CONTENT_LENGTH=10 * 1024 * 1024,
)
csrf = CSRFProtect(app)            # every POST/PUT/PATCH/DELETE needs a valid token

@app.after_request
def set_security_headers(resp):
    resp.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    resp.headers["X-Content-Type-Options"] = "nosniff"
    resp.headers["Content-Security-Policy"] = "default-src 'self'; frame-ancestors 'none'"
    return resp

@csrf.exempt                       # e.g. a webhook verified by its own signature
@app.post("/webhooks/payments")
def payments_webhook(): ...

# In a template form:
#   <form method="post"><input type="hidden" name="csrf_token" value="{{ csrf_token() }}"> ...`
          },
          tips: [
            "APIs that use `Authorization: Bearer` headers (not cookies) are not exposed to classic CSRF, so they are often exempted. Cookie-based APIs still need CSRF protection.",
            "With Flask-WTF forms, `{{ form.hidden_tag() }}` renders the CSRF field for you; for AJAX, read the token from a meta tag and send it as `X-CSRFToken`."
          ],
          qa: [
            ["Does Flask protect against CSRF out of the box?", "No. Flask core has **no CSRF protection**. Add Flask-WTF's `CSRFProtect`, which stores a token in the session and checks it on every unsafe method (form field `csrf_token` or `X-CSRFToken` header). `SameSite=Lax` cookies are a good extra layer, not a replacement."],
            ["How do you secure Flask cookies?", "Set `SESSION_COOKIE_SECURE=True` (HTTPS only), keep `SESSION_COOKIE_HTTPONLY=True` (no JavaScript access), use `SESSION_COOKIE_SAMESITE='Lax'`, keep a strong random `SECRET_KEY`, and use a reasonable `PERMANENT_SESSION_LIFETIME`. Apply the same flags to the remember-me cookie and serve the site only over HTTPS with HSTS."],
            ["What are the main security risks of running Flask in debug mode?", "The Werkzeug **interactive debugger** lets anyone who can trigger an error run Python code on the server; the PIN is the only barrier. Debug mode also shows source code and config in tracebacks. Never enable it in production."],
            ["How do you prevent an open redirect with a `next` parameter after login?", "Only redirect to **relative URLs on your own site**: parse `next` with `urllib.parse.urlsplit` and accept it only if it has no scheme and no netloc (and does not start with `//`). Otherwise redirect to a safe default like the dashboard."]
          ]
        },
        {
          id: "comparison", t: "Flask vs Django vs FastAPI", level: "basic",
          tldr: "Flask is a minimal WSGI toolkit, Django is batteries-included, FastAPI is async-first with type-driven validation.",
          points: [
            "**Flask**: small core, choose your own ORM, auth and validation. Great for small to medium apps, microservices, and when you want control.",
            "**Django**: ORM, migrations, admin, auth, forms and security middleware built in and integrated. Great for large CRUD or content apps and big teams.",
            "**FastAPI**: built on Starlette (ASGI) and Pydantic. Type hints drive validation, serialization and **automatic OpenAPI docs**. Great for async, I/O-heavy JSON APIs.",
            "Concurrency: Flask is WSGI (async views limited); Django supports both WSGI and ASGI with async views; FastAPI is ASGI-native.",
            "Raw speed rarely decides; the database, caching and architecture usually matter more. Pick by team skill, ecosystem and the shape of the app."
          ],
          table: {
            title: "Side-by-side",
            head: ["Aspect", "Flask", "Django", "FastAPI"],
            rows: [
              ["Style", "Micro-framework", "Full-stack, batteries included", "API-focused micro-framework"],
              ["Interface", "WSGI", "WSGI and ASGI", "ASGI"],
              ["Async", "`async def` per request (limited)", "Async views, ORM partly async", "Native async"],
              ["ORM", "None (SQLAlchemy via extension)", "Built-in Django ORM", "None (SQLAlchemy, SQLModel)"],
              ["Migrations", "Flask-Migrate (Alembic)", "Built-in", "Alembic"],
              ["Validation", "Extensions (marshmallow, WTForms)", "Forms, DRF serializers", "Pydantic via type hints"],
              ["Admin panel", "Flask-Admin (extension)", "Built-in admin", "None built-in"],
              ["API docs", "Extension (flask-smorest, APIFlask)", "DRF + extra package", "Automatic OpenAPI / Swagger UI"],
              ["Templates", "Jinja2", "Django templates (or Jinja2)", "Optional Jinja2"],
              ["Best for", "Small/medium apps, microservices", "Large CRUD and content sites", "High-concurrency JSON APIs"]
            ]
          },
          tips: [
            "A good answer names trade-offs, not a winner: \"Flask for flexibility, Django for speed of building complete apps, FastAPI for typed async APIs.\"",
            "Moving from Flask to async without rewriting? Consider **Quart**, which keeps the Flask API on ASGI."
          ],
          qa: [
            ["Flask vs Django: which would you choose and why?", "It depends on the project. **Django** if I need an admin, auth, ORM and migrations right away and the domain is CRUD-heavy, because the pieces are integrated and conventions help big teams. **Flask** for a small service or API, or when I need non-standard choices (a different ORM, an existing DB, a special auth flow) without fighting the framework."],
            ["Flask vs FastAPI for a new JSON API?", "**FastAPI** gives async I/O, Pydantic validation from type hints and automatic OpenAPI docs, which suits high-concurrency APIs. **Flask** is mature with a huge ecosystem and is simpler for sync code and server-rendered pages. If the team already knows Flask and load is moderate, Flask with marshmallow or APIFlask is fine."],
            ["Can Flask scale to large applications?", "Yes. Scaling the **codebase** uses the application factory, blueprints per feature, a service layer and tests. Scaling **traffic** uses more Gunicorn workers and machines behind a load balancer, caching (Redis), a task queue for slow jobs and a well-indexed database. Flask's statelessness (cookie sessions or Redis) makes horizontal scaling easy."]
          ]
        }
      ]
    }
  ]
});
